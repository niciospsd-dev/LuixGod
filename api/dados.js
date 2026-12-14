const { sessaoValida, mesmaOrigem, json, lerDados, gravarDados, validar } = require('./_lib');

module.exports = async (req, res) => {
  if (!sessaoValida(req)) return json(res, 401, { erro: 'Faça login de novo.' });
  try {
    if (req.method === 'GET') {
      const { dados } = await lerDados();
      return json(res, 200, { dados });
    }
    if (req.method === 'PUT') {
      if (!mesmaOrigem(req)) return json(res, 403, { erro: 'Origem não permitida.' });
      const { limpo, erros } = validar(req.body && req.body.dados);
      if (erros.length) return json(res, 400, { erro: erros.join('; ') });
      // Lê a versão mais nova (o robô diário pode ter mudado algo) e aplica só os campos do admin.
      const { dados, sha } = await lerDados();
      for (const [grupo, campos] of Object.entries(limpo)) dados[grupo] = { ...(dados[grupo] || {}), ...campos };
      dados.atualizadoEm = new Date().toISOString();
      await gravarDados(dados, sha, 'Métricas atualizadas pelo admin');
      return json(res, 200, { ok: true, dados });
    }
    return json(res, 405, { erro: 'Método não permitido.' });
  } catch (e) {
    console.error(e);
    const msg = e.status === 401 || e.status === 403 || e.status === 404
      ? 'O GitHub recusou o acesso. Confira o GITHUB_TOKEN na Vercel (precisa de permissão Contents: Read and write no repositório LuixGod).'
      : e.status === 409 ? 'Os dados mudaram ao mesmo tempo em outro lugar. Tente salvar de novo.' : 'Não foi possível salvar agora. Tente de novo em instantes.';
    return json(res, 502, { erro: msg });
  }
};
