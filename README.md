# Favela Archive Discord Bot

Bot do Discord para indexar clips automaticamente.

## Configuracao

1. Crie um bot no Discord Developer Portal:
   - Acesse https://discord.com/developers/applications
   - Crie uma nova aplicacao
   - Va em "Bot" e copie o token
   - Va em "OAuth2" > "URL Generator"
   - Selecione scopes: `bot`, `applications.commands`
   - Selecione permissions: `Send Messages`, `Add Reactions`, `Read Message History`
   - Use o URL gerado pra adicionar o bot no servidor

2. Crie um canal para clips no Discord (ex: `#clips`)

3. Configure o arquivo `.env`:
   ```
   DISCORD_BOT_TOKEN=seu_token_aqui
   DISCORD_CLIPS_CHANNEL_ID=id_do_canal
   API_URL=http://localhost:3000
   MAX_CLIP_DURATION=30
   ```

4. Instale as dependencias:
   ```bash
   npm install
   ```

5. Execute o bot:
   ```bash
   npm start
   ```

## Comandos

- `/clip [url] [titulo]` — Adiciona clip manualmente
- `/stats` — Mostra estatisticas do sistema
- `/sync` — Sincroniza membros do Discord

## Como Funciona

1. Usuario envia video no canal de clips
2. Bot detecta o video
3. Bot envia dados pra API do Favela Archive
4. Clip fica pendente de aprovacao
5. Admin aprova no painel web
6. Clip aparece na biblioteca

## Limites

- Duração maxima: 30 segundos
- Formatos aceitos: .mp4, .webm, .mov, .avi, .mkv
- Clip duplicado (mesmo message ID) nao e criado
