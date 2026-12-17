const KV_KEY = 'comments_list_v1';

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

function cleanText(value) {
  return String(value || '')
    .replace(/\r\n/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

async function readComments(env) {
  if (!env || !env.COMMENTS_KV) return [];
  const raw = await env.COMMENTS_KV.get(KV_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function onRequestGet(context) {
  const { env } = context;
  if (!env || !env.COMMENTS_KV) {
    return jsonResponse({ comments: [], storage: 'unconfigured' }, 503);
  }
  const comments = await readComments(env);
  return jsonResponse({ comments }, 200);
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env || !env.COMMENTS_KV) {
    return jsonResponse(
      { error: 'Configura el binding KV COMMENTS_KV en Cloudflare Pages para guardar mensajes compartidos.' },
      503
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'No se pudo procesar tu mensaje.' }, 400);
  }

  const name = cleanText(body.name).replace(/\n+/g, ' ');
  const message = cleanText(body.message);

  if (!name || name.length < 2 || name.length > 40) {
    return jsonResponse({ error: 'Escribe un nombre entre 2 y 40 caracteres.' }, 400);
  }

  if (!message || message.length < 2 || message.length > 500) {
    return jsonResponse({ error: 'Tu mensaje debe tener entre 2 y 500 caracteres.' }, 400);
  }

  const comments = await readComments(env);
  const entry = {
    id: 'msg-' + crypto.randomUUID().slice(0, 12),
    name,
    message,
    createdAt: new Date().toISOString(),
    applause: 0
  };

  comments.unshift(entry);
  if (comments.length > 500) {
    comments.length = 500;
  }

  await env.COMMENTS_KV.put(KV_KEY, JSON.stringify(comments));
  return jsonResponse({ comment: entry }, 201);
}
