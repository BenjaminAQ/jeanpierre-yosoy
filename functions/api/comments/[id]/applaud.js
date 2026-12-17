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

export async function onRequestPost(context) {
  const { request, env, params } = context;
  if (!env || !env.COMMENTS_KV) {
    return jsonResponse({ error: 'COMMENTS_KV no configurado.' }, 503);
  }

  const id = String(params.id || '');
  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const delta = body.action === 'remove' ? -1 : 1;
  const raw = await env.COMMENTS_KV.get(KV_KEY);
  let comments = [];
  try {
    const parsed = raw ? JSON.parse(raw) : [];
    comments = Array.isArray(parsed) ? parsed : [];
  } catch {
    comments = [];
  }

  const item = comments.find((c) => c.id === id);
  if (!item) {
    return jsonResponse({ error: 'Comentario no encontrado.' }, 404);
  }

  item.applause = Math.max(0, (Number(item.applause) || 0) + delta);
  await env.COMMENTS_KV.put(KV_KEY, JSON.stringify(comments));
  return jsonResponse({ comment: item }, 200);
}
