// Funções compartilhadas do admin. Arquivos que começam com "_" não viram rotas na Vercel.
const crypto = require('crypto');

const REPO = process.env.GITHUB_REPO || 'niciospsd-dev/LuixGod';
const BRANCH = process.env.GITHUB_BRANCH || 'main';
const ARQ = 'dados.json';
const COOKIE = 'lx_admin';
const VALIDADE = 8 * 60 * 60; // 8 horas

// Campos que o admin pode alterar (o resto do dados.json é preservado).
const CAMPOS = {
  seguidores: ['instagram', 'tiktok', 'twitch', 'youtube', 'totalManual'],
  geral: ['visualizacoes', 'diasAtivos'],
  instagram: ['visualizacoes', 'alcance', 'interacoes'],
  tiktok: ['visualizacoes', 'curtidas', 'compartilhamentos', 'visitasPerfil', 'comentarios'],
  twitch: ['horasStreamadas', 'minutosAssistidos', 'espectadoresUnicos', 'espectadoresEngajados'],
  youtube: ['visualizacoes', 'interacoes'],
};

function configurado() {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.GITHUB_TOKEN);
}

// Chave de assinatura derivada dos segredos: trocar a senha derruba todas as sessões.
function chave() {
  return crypto.createHash('sha256').update('lx-admin|' + process.env.ADMIN_PASSWORD + '|' + process.env.GITHUB_TOKEN).digest();
}

function assinar(valor) {
  return crypto.createHmac('sha256', chave()).update(valor).digest('base64url');
}

function iguais(a, b) {
  const x = crypto.createHash('sha256').update(String(a)).digest();
  const y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
}

function criarSessao(res) {
  const exp = String(Math.floor(Date.now() / 1000) + VALIDADE);
  res.setHeader('Set-Cookie', `${COOKIE}=${exp}.${assinar(exp)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${VALIDADE}`);
}

function encerrarSessao(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`);
}

function sessaoValida(req) {
  if (!configurado()) return false;
  const bruto = (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='));
  if (!bruto) return false;
  const [exp, sig] = bruto.slice(COOKIE.length + 1).split('.');
  if (!exp || !sig || !iguais(sig, assinar(exp))) return false;
  return Number(exp) > Date.now() / 1000;
}

// Bloqueia pedidos vindos de outros sites (além do SameSite=Strict do cookie).
function mesmaOrigem(req) {
  const o = req.headers.origin;
  if (!o) return true;
  try { return new URL(o).host === req.headers.host; } catch { return false; }
}

function json(res, status, corpo) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json(corpo);
}

async function github(caminho, opcoes = {}) {
  const r = await fetch(`https://api.github.com/repos/${REPO}/${caminho}`, {
    ...opcoes,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'luixgod-admin',
      ...(opcoes.headers || {}),
    },
  });
  const corpo = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error(corpo.message || `GitHub respondeu ${r.status}`);
    e.status = r.status;
    throw e;
  }
  return corpo;
}

async function lerDados() {
  const f = await github(`contents/${ARQ}?ref=${BRANCH}`);
  return { dados: JSON.parse(Buffer.from(f.content, 'base64').toString('utf8')), sha: f.sha };
}

async function gravarDados(dados, sha, mensagem) {
  const conteudo = Buffer.from(JSON.stringify(dados, null, 2) + '\n', 'utf8').toString('base64');
  return github(`contents/${ARQ}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: mensagem, content: conteudo, sha, branch: BRANCH }),
  });
}

// Aceita só os campos da lista, como número inteiro >= 0 (ou vazio = null nas redes).
function validar(entrada) {
  const limpo = {};
  const erros = [];
  for (const [grupo, campos] of Object.entries(CAMPOS)) {
    const g = (entrada && entrada[grupo]) || {};
    limpo[grupo] = {};
    for (const c of campos) {
      if (!(c in g)) continue;
      const v = g[c];
      if (v === null || v === '') {
        if (grupo === 'seguidores' && c !== 'totalManual') { limpo[grupo][c] = null; continue; }
        erros.push(`${grupo}.${c} não pode ficar vazio`);
        continue;
      }
      const n = Number(v);
      if (!Number.isInteger(n) || n < 0 || n > 1e11) { erros.push(`${grupo}.${c} precisa ser um número inteiro`); continue; }
      limpo[grupo][c] = n;
    }
  }
  // Período (trimestre 1-4 e ano) dos números.
  const p = entrada && entrada.periodo;
  if (p) {
    const tri = Number(p.trimestre), ano = Number(p.ano);
    if (![1, 2, 3, 4].includes(tri)) erros.push('periodo.trimestre precisa ser 1, 2, 3 ou 4');
    else if (!Number.isInteger(ano) || ano < 2020 || ano > 2100) erros.push('periodo.ano inválido');
    else limpo.periodo = { trimestre: tri, ano };
  }
  return { limpo, erros };
}

module.exports = { CAMPOS, configurado, iguais, criarSessao, encerrarSessao, sessaoValida, mesmaOrigem, json, lerDados, gravarDados, validar };
