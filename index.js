require('dotenv').config();

const { Client, GatewayIntentBits } = require('discord.js');
const {
  joinVoiceChannel,
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  VoiceConnectionStatus,
  entersState
} = require('@discordjs/voice');
const play = require('play-dl');

const DISCORD_TOKEN = process.env.DISCORD_TOKEN;
const GUILD_ID = process.env.GUILD_ID;
const VOICE_CHANNEL_ID = process.env.VOICE_CHANNEL_ID;

const LIVE_STREAM_URL = 'https://www.youtube.com/watch?v=GwpBkoIRfRA'; // Lo-fi en vivo

if (!DISCORD_TOKEN || !GUILD_ID || !VOICE_CHANNEL_ID) {
  console.error('❌ Faltan variables en .env');
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates
  ]
});

let reproductor = null;
let conexionVoz = null;
let streamActivo = true;

async function reproducirStreamEnVivo() {
  if (!streamActivo) return;

  try {
    const canal = await client.channels.fetch(VOICE_CHANNEL_ID);
    const info = await play.video_info(LIVE_STREAM_URL);
    const isLive = info.video_details.live;

    const stream = await play.stream(LIVE_STREAM_URL, { quality: 2 });

    const resource = createAudioResource(stream.stream, {
      inputType: stream.type ?? play.StreamType.Opus
    });

    const connection = joinVoiceChannel({
      channelId: VOICE_CHANNEL_ID,
      guildId: GUILD_ID,
      adapterCreator: canal.guild.voiceAdapterCreator,
      selfDeaf: false
    });

    await entersState(connection, VoiceConnectionStatus.Ready, 30_000);
    console.log('🔊 Conectado al canal de voz');

    const player = createAudioPlayer();
    player.play(resource);
    connection.subscribe(player);

    reproductor = player;
    conexionVoz = connection;

    console.log(`📡 Reproduciendo stream ${isLive ? '🔴 EN VIVO' : '🎶'}`);

    player.on(AudioPlayerStatus.Idle, () => {
      console.log('🔁 Reiniciando stream en vivo...');
      setTimeout(() => reproducirStreamEnVivo(), 5000);
    });

    player.on('error', error => {
      console.error('❌ Error en el stream:', error.message);
      setTimeout(() => reproducirStreamEnVivo(), 5000);
    });

  } catch (error) {
    console.error('❌ Error al reproducir stream:', error.message);
    setTimeout(() => reproducirStreamEnVivo(), 5000);
  }
}

client.once('ready', () => {
  console.log(`✅ Bot conectado como ${client.user.tag}`);
  reproducirStreamEnVivo();
});

client.on('messageCreate', async message => {
  if (message.author.bot) return;
  const content = message.content.toLowerCase().trim();

  if (content === '!stream on') {
    streamActivo = true;
    message.channel.send('✅ Stream activado.');
    reproducirStreamEnVivo();
  }

  if (content === '!stream off') {
    streamActivo = false;
    if (reproductor) reproductor.stop();
    if (conexionVoz) conexionVoz.destroy();
    reproductor = null;
    conexionVoz = null;
    message.channel.send('🛑 Stream desactivado y desconectado.');
  }

  if (content === '!estado') {
    message.channel.send(`📡 Estado del stream: ${streamActivo ? '🟢 Activo' : '🔴 Inactivo'}`);
  }
});

client.login(DISCORD_TOKEN);
