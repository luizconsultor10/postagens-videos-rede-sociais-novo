const fs = require('fs');
const axios = require('axios');
const { getConfig } = require('../config');

function isConfigured() {
  const cfg = getConfig();
  return Boolean(cfg.tiktokAccessToken);
}

async function uploadToTikTok(post) {
  if (!isConfigured()) {
    throw new Error('Token do TikTok não configurado');
  }

  const cfg = getConfig();
  const token = cfg.tiktokAccessToken;
  const stat = fs.statSync(post.videoPath);
  const fileSize = stat.size;

  const tagsText = Array.isArray(post.tags) && post.tags.length > 0
    ? ' ' + post.tags.map((t) => (t.startsWith('#') ? t : `#${t.replace(/\s+/g, '')}`)).join(' ')
    : '';

  const title = `${post.title}${tagsText}`.slice(0, 150);

  // 1. Inicializar upload direto (FILE_UPLOAD)
  const initRes = await axios.post(
    'https://open.tiktokapis.com/v2/post/publish/video/init/',
    {
      post_info: {
        title,
        privacy_level: 'SELF_ONLY',
        disable_duet: false,
        disable_comment: false,
        disable_stitch: false,
      },
      source_info: {
        source: 'FILE_UPLOAD',
        video_size: fileSize,
        chunk_size: fileSize,
        total_chunk_count: 1,
      },
    },
    {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
    }
  );

  const { publish_id, upload_url } = initRes.data.data;

  // 2. Enviar bytes do vídeo
  const videoBuffer = fs.readFileSync(post.videoPath);
  await axios.put(upload_url, videoBuffer, {
    headers: {
      'Content-Type': 'video/mp4',
      'Content-Range': `bytes 0-${fileSize - 1}/${fileSize}`,
    },
    maxBodyLength: Infinity,
    maxContentLength: Infinity,
  });

  return {
    platform: 'tiktok',
    id: publish_id,
  };
}

module.exports = {
  isConfigured,
  uploadToTikTok,
};
