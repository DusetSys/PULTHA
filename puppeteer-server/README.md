# WhatsApp Puppeteer Server

Servidor Node.js com Puppeteer para automação do WhatsApp Web.

## Deploy no Render.com

### Passo a Passo:

1. **Crie uma conta no Render.com**
   - Acesse https://render.com e faça login com GitHub

2. **Crie um novo repositório no GitHub**
   - Crie um repositório chamado `whatsapp-puppeteer-server`
   - Faça upload dos arquivos desta pasta (package.json, server.js, Dockerfile)

3. **Deploy no Render**
   - No Render Dashboard, clique em "New +" → "Web Service"
   - Conecte seu repositório GitHub
   - Configure:
     - **Name**: whatsapp-puppeteer
     - **Environment**: Docker
     - **Instance Type**: Starter ($7/mês) ou maior
     - **Region**: Ohio (US East) ou mais próximo
   - Clique em "Create Web Service"

4. **Aguarde o deploy**
   - O Render vai buildar e deployar automaticamente
   - Você receberá uma URL tipo: `https://whatsapp-puppeteer-xxxx.onrender.com`

5. **Configure no Lovable**
   - Copie a URL do seu serviço
   - Adicione como secret no Lovable: `PUPPETEER_SERVER_URL`

## Endpoints

### GET /health
Verifica se o servidor está rodando.

### POST /session/create
Cria uma nova sessão e retorna o QR Code.
```json
{ "sessionId": "opcional-id" }
```

### POST /session/status
Verifica o status da sessão.
```json
{ "sessionId": "seu-session-id" }
```

### POST /session/screenshot
Tira screenshot da página atual.
```json
{ "sessionId": "seu-session-id" }
```

### POST /session/close
Fecha uma sessão específica.
```json
{ "sessionId": "seu-session-id" }
```

## Custos no Render

- **Starter**: $7/mês (512MB RAM, 0.5 CPU) - Suficiente para 1-2 sessões
- **Standard**: $25/mês (2GB RAM, 1 CPU) - Recomendado para múltiplas sessões
- **Pro**: $85/mês (4GB RAM, 2 CPU) - Para uso intensivo

## Importante

- O plano Starter pode ser lento para iniciar o Chromium
- Use Standard ou maior para melhor performance
- Sessões são mantidas em memória (reiniciar o servidor = perder sessões)
