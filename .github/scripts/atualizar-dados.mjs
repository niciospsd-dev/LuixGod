// Atualiza dados.json com os números públicos do YouTube e da Twitch.
// Roda no GitHub Actions (ver .github/workflows/atualizar-dados.yml). As chaves vêm dos "secrets" do repositório.
import { readFile, writeFile } from 'node:fs/promises';

const ARQ = 'dados.json';
const YT_HANDLE = process.env.YT_HANDLE || '@luixgod';
const TWITCH_LOGIN = process.env.TWITCH_LOGIN || 'luixxgod';

const dados = JSON.parse(await readFile(ARQ, 'utf8'));
// Compara só os números (ignora as datas), para não gerar commit/deploy quando nada mudou.
const semDatas = d => JSON.stringify({ ...d, atualizadoEm: null, automatico: Object.fromEntries(Object.entries(d.automatico || {}).map(([k, v]) => [k, v && { ...v, em: null }])) });
const antes = semDatas(dados);
dados.seguidores ??= {};
dados.automatico ??= {};
const agora = new Date().toISOString();
const falhas = [];

async function pegar(url, opts) {
  const r = await fetch(url, opts);
  if (!r.ok) throw new Error(`${r.status} ${r.statusText} em ${url.split('?')[0]}`);
  return r.json();
}

async function youtube() {
  const key = process.env.YT_API_KEY;
  if (!key) return console.log('YouTube: sem YT_API_KEY, pulando.');
  const j = await pegar(`https://www.googleapis.com/youtube/v3/channels?part=statistics&forHandle=${encodeURIComponent(YT_HANDLE)}&key=${key}`);
  const st = j.items?.[0]?.statistics;
  if (!st) throw new Error(`canal ${YT_HANDLE} não encontrado`);
  if (st.hiddenSubscriberCount) throw new Error('o canal esconde o número de inscritos');
  const inscritos = Number(st.subscriberCount);
  dados.seguidores.youtube = inscritos;
  dados.automatico.youtube = { inscritos, visualizacoesTotais: Number(st.viewCount), videos: Number(st.videoCount), em: agora };
  console.log(`YouTube: ${inscritos} inscritos, ${st.viewCount} visualizações no total.`);
}

async function twitch() {
  const id = process.env.TWITCH_CLIENT_ID, segredo = process.env.TWITCH_CLIENT_SECRET;
  if (!id || !segredo) return console.log('Twitch: sem TWITCH_CLIENT_ID/TWITCH_CLIENT_SECRET, pulando.');
  const tok = await pegar('https://id.twitch.tv/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: id, client_secret: segredo, grant_type: 'client_credentials' }),
  });
  const h = { 'Client-Id': id, Authorization: `Bearer ${tok.access_token}` };
  const u = await pegar(`https://api.twitch.tv/helix/users?login=${encodeURIComponent(TWITCH_LOGIN)}`, { headers: h });
  const user = u.data?.[0];
  if (!user) throw new Error(`usuário ${TWITCH_LOGIN} não encontrado`);
  const f = await pegar(`https://api.twitch.tv/helix/channels/followers?broadcaster_id=${user.id}`, { headers: h });
  dados.seguidores.twitch = f.total;
  dados.automatico.twitch = { seguidores: f.total, em: agora };
  console.log(`Twitch: ${f.total} seguidores.`);
}

for (const [nome, fn] of [['YouTube', youtube], ['Twitch', twitch]]) {
  try { await fn(); } catch (e) { falhas.push(nome); console.error(`${nome}: falhou — ${e.message}`); }
}

if (semDatas(dados) !== antes) {
  dados.atualizadoEm = agora;
  await writeFile(ARQ, JSON.stringify(dados, null, 2) + '\n');
  console.log('dados.json atualizado.');
} else {
  console.log('Nenhum número mudou.');
}
if (falhas.length) process.exitCode = 1;
