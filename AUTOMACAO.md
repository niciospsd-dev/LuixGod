# Números automáticos do mídia kit

Os números do site (seguidores agregados, visualizações, contas alcançadas e interações) ficam em **`dados.json`**.
Um robô do GitHub roda **todo dia às 06:00** (horário de Brasília), busca os números públicos do **YouTube** e da **Twitch**, atualiza o `dados.json` e a Vercel publica o site sozinha.

## Como o total de seguidores é calculado

Em `dados.json`, o bloco `seguidores` tem uma linha por rede:

```json
"seguidores": {
  "twitch": null,      ← o robô preenche
  "youtube": null,     ← o robô preenche
  "instagram": null,   ← preencha à mão
  "tiktok": null,      ← preencha à mão
  "totalManual": 17000
}
```

- Enquanto **alguma** rede estiver `null`, o site mostra o `totalManual`.
- Quando as **quatro** estiverem preenchidas, o site passa a mostrar a **soma** delas.
- Então: depois de ligar o robô, preencha `instagram` e `tiktok` com os números atuais. A partir daí YouTube e Twitch se atualizam sozinhos. Instagram e TikTok você atualiza de vez em quando, editando só esse arquivo.

`visualizacoes`, `alcance` e `interacoes` continuam manuais por enquanto (são números de período, que vêm dos insights do Instagram).

Para editar à mão: abra o `dados.json` no GitHub, clique no lápis, mude o número e clique em **Commit changes**. Em cerca de um minuto o site atualiza.

## Ligar o robô (uma vez só)

As chaves abaixo leem só **números públicos**, então podem ser criadas na sua própria conta. Não precisa ser a conta do Luis.

### 1. Chave do YouTube

1. Entre em <https://console.cloud.google.com/> e crie um projeto (ex.: `luixgod-midiakit`).
2. Vá em **APIs e serviços → Biblioteca**, procure **YouTube Data API v3** e clique em **Ativar**.
3. Vá em **APIs e serviços → Credenciais → Criar credenciais → Chave de API**.
4. (Recomendado) Clique na chave criada → **Restrições de API** → marque só **YouTube Data API v3** → Salvar.
5. Copie a chave.

É gratuito: o robô usa 1 de 10.000 consultas diárias.

### 2. App da Twitch

1. Entre em <https://dev.twitch.tv/console> (a conta precisa ter verificação em duas etapas ligada).
2. **Register Your Application**:
   - Name: `luixgod-midiakit` (precisa ser um nome único)
   - OAuth Redirect URLs: `http://localhost`
   - Category: **Website Integration**
   - Client Type: **Confidential**
3. Clique em **Create**, depois em **Manage** no app criado.
4. Copie o **Client ID** e clique em **New Secret** para gerar e copiar o **Client Secret**.

### 3. Guardar as chaves no GitHub

No repositório **LuixGod** no GitHub: **Settings → Secrets and variables → Actions → New repository secret**. Crie três:

| Name | Valor |
|---|---|
| `YT_API_KEY` | a chave do YouTube |
| `TWITCH_CLIENT_ID` | o Client ID da Twitch |
| `TWITCH_CLIENT_SECRET` | o Client Secret da Twitch |

As chaves ficam guardadas em segredo: não aparecem no site nem no código.

### 4. Testar

No GitHub: aba **Actions → Atualizar números do mídia kit → Run workflow**.

- **Verde:** funcionou. Abra o `dados.json` para ver os números novos.
- **Vermelho:** abra a execução e veja a mensagem (ex.: chave errada ou canal não encontrado).

## Contas consultadas

- YouTube: `@luixgod`
- Twitch: `luixxgod`

Para trocar, edite `YT_HANDLE` / `TWITCH_LOGIN` no topo de `.github/scripts/atualizar-dados.mjs`.
