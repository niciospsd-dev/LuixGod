# Admin e números automáticos do mídia kit

Todas as métricas do site (seguidores, visualizações, Instagram, TikTok, Twitch, YouTube e dias ativos) ficam em **`dados.json`**. Ele pode ser alterado de três jeitos:

1. **Admin com senha** em `/admin` (ex.: `https://luixgod.vercel.app/admin`): o cliente entra, muda os números e clica em salvar.
2. **Robô diário** do GitHub: todo dia às 06:00 (horário de Brasília) busca os seguidores do **YouTube** e da **Twitch**.
3. **À mão** no GitHub: abrir o `dados.json`, clicar no lápis, mudar e clicar em **Commit changes**.

Em todos os casos, o site atualiza sozinho em cerca de 1 minuto.

## Como o total de seguidores é calculado

O site soma os seguidores das quatro redes (Instagram, TikTok, Twitch e YouTube). Enquanto **alguma** estiver vazia, mostra o **total manual**. O admin mostra, antes de salvar, qual total vai aparecer no site.

---

## Ligar o admin (uma vez só)

### 1. Token do GitHub (é o que deixa o admin salvar no repositório)

1. No GitHub: foto do perfil → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Preencha:
   - **Token name:** `luixgod-admin`
   - **Expiration:** o maior prazo que fizer sentido (ex.: 1 ano). Anote a data: quando vencer, o admin avisa que não conseguiu salvar e é só gerar outro.
   - **Repository access:** *Only select repositories* → **LuixGod**
   - **Permissions → Repository permissions → Contents:** **Read and write** (só essa).
3. Clique em **Generate token** e copie (ele só aparece uma vez).

### 2. Variáveis na Vercel

No projeto **luixgod** na Vercel: **Settings → Environment Variables**. Crie duas (ambiente **Production**):

| Key | Value |
|---|---|
| `ADMIN_PASSWORD` | a senha que o cliente vai usar (longa, ex.: 4 palavras aleatórias) |
| `GITHUB_TOKEN` | o token do passo 1 |

Depois vá em **Deployments**, clique nos três pontinhos do deploy mais recente → **Redeploy**. As variáveis só valem para deploys novos.

### 3. Usar

Abra `https://SEU-ENDERECO.vercel.app/admin`, digite a senha e pronto. O login dura 8 horas.

- **Trocar a senha:** mude `ADMIN_PASSWORD` na Vercel e faça Redeploy. Todo mundo que estava logado é desconectado.
- Os campos de Twitch e YouTube em "Seguidores" mostram a etiqueta *Atualizado pelo robô diário* quando o robô estiver ligado. Dá para mudar no admin, mas o robô sobrescreve no dia seguinte.
- Cada vez que alguém salva, a Vercel faz um deploy novo (o plano grátis permite 100 por dia, bem mais que o necessário).
- **Período:** no bloco "Período" escolha o trimestre e o ano. O site mostra "Dados do trimestre outubro-dezembro de 2026" e o selo "Q4".

### 4. Leitura automática das prints (opcional)

No bloco "Ler prints" o cliente envia as prints dos painéis (até 8 por vez). O Claude lê os números, e os que correspondem a métricas do mídia kit entram nos campos, marcados com *Lido da print*, junto com o trimestre. **Nada é salvo sozinho:** a pessoa confere e clica em Salvar.

Para ligar:

1. Crie uma conta em **console.anthropic.com**, adicione créditos (Billing) e crie uma chave em **API Keys**.
2. Na Vercel, crie a variável `ANTHROPIC_API_KEY` com essa chave e faça **Redeploy**.

Custo: cada leitura de até 8 prints custa poucos centavos de dólar (modelo Claude Opus 5.5). Dá para definir um limite de gasto mensal no console da Anthropic (Settings → Limits).

Sem essa variável, o resto do admin funciona normalmente; só o botão "Ler prints" avisa que a leitura não está ligada.

---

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
