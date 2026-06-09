import { Client, GatewayIntentBits, Events, AttachmentBuilder } from 'discord.js';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: join(__dirname, '.env') });

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

const CLIPS_CHANNEL_ID = process.env.DISCORD_CLIPS_CHANNEL_ID;
const API_URL = process.env.API_URL || 'http://localhost:3000';
const MAX_DURATION = parseInt(process.env.MAX_CLIP_DURATION || '30');

// Video file extensions
const VIDEO_EXTENSIONS = ['.mp4', '.webm', '.mov', '.avi', '.mkv'];

function isVideoAttachment(attachment) {
  const name = attachment.name.toLowerCase();
  return VIDEO_EXTENSIONS.some(ext => name.endsWith(ext));
}

async function getVideoDuration(url) {
  // For Discord attachments, we can't directly get duration without downloading
  // We'll rely on the user to mention duration or we'll assume it's valid
  // In production, you might want to use ffprobe or similar
  return null;
}

async function sendClipToAPI(clipData) {
  try {
    const response = await fetch(`${API_URL}/api/clips/index`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(clipData),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('Failed to send clip to API:', error);
      return false;
    }

    const result = await response.json();
    console.log('Clip indexed successfully:', result.id);
    return true;
  } catch (error) {
    console.error('Error sending clip to API:', error);
    return false;
  }
}

client.once(Events.ClientReady, (readyClient) => {
  console.log(`✅ Bot pronto! Logado como ${readyClient.user.tag}`);
  console.log(`📁 Monitorando canal: ${CLIPS_CHANNEL_ID || 'Nenhum canal configurado'}`);
  console.log(`⏱️ Duração máxima: ${MAX_DURATION}s`);
});

client.on(Events.MessageCreate, async (message) => {
  // Ignore messages from bots
  if (message.author.bot) return;

  // Check if message is in the clips channel
  if (CLIPS_CHANNEL_ID && message.channel.id !== CLIPS_CHANNEL_ID) return;

  // Check for video attachments
  const videoAttachments = message.attachments.filter(att => isVideoAttachment(att));

  if (videoAttachments.size === 0) return;

  console.log(`🎥 Novo clip detectado de ${message.author.username}`);

  for (const [, attachment] of videoAttachments) {
    // Extract title from message content or use filename
    const title = message.content || attachment.name.replace(/\.[^/.]+$/, '');

    // Extract description from message (if more than just the title)
    const description = message.content !== title ? message.content : null;

    const clipData = {
      discordMessageId: message.id,
      discordChannelId: message.channel.id,
      title: title.substring(0, 200), // Limit title length
      description: description?.substring(0, 1000) || null,
      discordUserId: message.author.id,
      discordUserName: message.author.username,
      discordUserAvatar: message.author.displayAvatarURL({ extension: 'png' }),
      videoUrl: attachment.url,
      thumbnailUrl: attachment.url,
      duration: null, // Will be null unless we can detect it
      category: 'OTHER',
      tags: [],
    };

    const success = await sendClipToAPI(clipData);

    if (success) {
      // Add reaction to confirm
      await message.react('✅');
      
      // Send confirmation message
      const reply = await message.reply({
        content: `✅ Clip indexado com sucesso!\n\n**Título:** ${title}\n**Autor:** ${message.author.username}`,
        allowedMentions: { repliedUser: false },
      });

      // Delete confirmation after 5 seconds
      setTimeout(async () => {
        try {
          await reply.delete();
        } catch {
          // Message might already be deleted
        }
      }, 5000);
    } else {
      await message.react('❌');
      await message.reply({
        content: '❌ Erro ao indexar clip. Verifique se a API está rodando.',
        allowedMentions: { repliedUser: false },
      });
    }
  }
});

// Handle slash commands
client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const { commandName } = interaction;

  if (commandName === 'clip') {
    const url = interaction.options.getString('url');
    const title = interaction.options.getString('titulo') || 'Clip manual';

    await interaction.deferReply();

    try {
      // Create clip from URL
      const clipData = {
        discordMessageId: `manual-${Date.now()}`,
        discordChannelId: interaction.channel.id,
        title: title.substring(0, 200),
        description: null,
        discordUserId: interaction.user.id,
        discordUserName: interaction.user.username,
        discordUserAvatar: interaction.user.displayAvatarURL({ extension: 'png' }),
        videoUrl: url,
        thumbnailUrl: null,
        duration: null,
        category: 'OTHER',
        tags: [],
      };

      const response = await fetch(`${API_URL}/api/clips/index`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(clipData),
      });

      if (response.ok) {
        const result = await response.json();
        await interaction.editReply(`✅ Clip indexado: **${title}**\n\nAguardando aprovação de um admin.`);
      } else {
        await interaction.editReply('❌ Erro ao indexar clip. Verifique a URL.');
      }
    } catch (error) {
      console.error('Error with /clip command:', error);
      await interaction.editReply('❌ Erro ao processar comando.');
    }
  }

  if (commandName === 'stats') {
    try {
      const response = await fetch(`${API_URL}/api/clips/stats`);
      const stats = await response.json();

      await interaction.reply({
        embeds: [{
          title: '📊 Estatísticas do Favela Archive',
          color: 0xdc2626,
          fields: [
            { name: 'Clips Totais', value: String(stats.total || 0), inline: true },
            { name: 'Clips Aprovados', value: String(stats.approved || 0), inline: true },
            { name: 'Clips Pendentes', value: String(stats.pending || 0), inline: true },
          ],
          timestamp: new Date().toISOString(),
        }],
      });
    } catch (error) {
      console.error('Error with /stats command:', error);
      await interaction.reply('❌ Erro ao buscar estatísticas.');
    }
  }

  if (commandName === 'sync') {
    await interaction.deferReply();

    try {
      // Sync members from Discord
      const guild = interaction.guild;
      if (!guild) {
        await interaction.editReply('❌ Comando só pode ser usado em servidores.');
        return;
      }

      const members = await guild.members.fetch();
      let synced = 0;

      for (const [, member] of members) {
        if (member.user.bot) continue;

        try {
          await fetch(`${API_URL}/api/members/sync`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              discordId: member.user.id,
              username: member.user.username,
              displayName: member.displayName,
              avatarUrl: member.user.displayAvatarURL({ extension: 'png' }),
            }),
          });
          synced++;
        } catch {
          // Continue with next member
        }
      }

      await interaction.editReply(`✅ ${synced} membros sincronizados.`);
    } catch (error) {
      console.error('Error with /sync command:', error);
      await interaction.editReply('❌ Erro ao sincronizar membros.');
    }
  }
});

// Login
client.login(process.env.DISCORD_BOT_TOKEN);
