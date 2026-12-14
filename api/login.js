const { configurado, iguais, criarSessao, encerrarSessao, sessaoValida, mesmaOrigem, json } = require('./_lib');

module.exports = async (req, res) => {
  if (!configurado()) return json(res, 503, { erro: 'Admin ainda não configurado na Vercel (faltam ADMIN_PASSWORD e/ou GITHUB_TOKEN).' });
  if (req.method === 'GET') return json(res, 200, { logado: sessaoValida(req) });
  if (!mesmaOrigem(req)) return json(res, 403, { erro: 'Origem não permitida.' });
  if (req.method === 'DELETE') { encerrarSessao(res); return json(res, 200, { ok: true }); }
  if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });

  const senha = req.body && typeof req.body.senha === 'string' ? req.body.senha : '';
  if (!senha || !iguais(senha, process.env.ADMIN_PASSWORD)) {
    await new Promise(r => setTimeout(r, 900)); // atrasa tentativas de adivinhar a senha
    return json(res, 401, { erro: 'Senha incorreta.' });
  }
  criarSessao(res);
  return json(res, 200, { ok: true });
};
