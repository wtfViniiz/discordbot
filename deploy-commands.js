import { REST, Routes } from 'discord.js';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: join(__dirname, '.env') });

const commands = [
  {
    name: 'clip',
    description: 'Adiciona um clip manualmente',
    options: [
      {
        name: 'url',
        description: 'URL do video',
        type: 3,
        required: true,
      },
      {
        name: 'titulo',
        description: 'Titulo do clip',
        type: 3,
        required: false,
      },
    ],
  },
  {
    name: 'stats',
    description: 'Mostra estatisticas do sistema',
  },
  {
    name: 'sync',
    description: 'Sincroniza membros do Discord',
  },
];

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_BOT_TOKEN);

async function deployCommands() {
  try {
    console.log('🔄 Registrando comandos...');

    await rest.put(
      Routes.applicationCommands(process.env.DISCORD_CLIENT_ID),
      { body: commands }
    );

    console.log('✅ Comandos registrados com sucesso!');
  } catch (error) {
    console.error('❌ Erro ao registrar comandos:', error);
  }
}

deployCommands();
