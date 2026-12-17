const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3080;
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const COMMENTS_FILE = path.join(DATA_DIR, 'comments.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

// Connected Server-Sent Events clients for real-time fan comment broadcast
const sseClients = new Set();

function broadcastEvent(eventName, payload) {
  const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(frame);
    } catch {
      sseClients.delete(res);
    }
  }
}

// Keep SSE connections alive cleanly
setInterval(() => {
  for (const res of sseClients) {
    try {
      res.write(': keepalive\n\n');
    } catch {
      sseClients.delete(res);
    }
  }
}, 25000);

function readComments() {
  try {
    if (!fs.existsSync(COMMENTS_FILE)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(COMMENTS_FILE, '[]', 'utf8');
      return [];
    }
    const raw = fs.readFileSync(COMMENTS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Error reading comments:', err);
    return [];
  }
}

function writeComments(comments) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempPath = COMMENTS_FILE + '.tmp';
  fs.writeFileSync(tempPath, JSON.stringify(comments, null, 2), 'utf8');
  fs.renameSync(tempPath, COMMENTS_FILE);
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function collectJsonBody(req, maxBytes = 16384) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function cleanText(value) {
  return String(value || '')
    .replace(/\r\n/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;

  // API: Live SSE Stream for real-time shared comments across all visitors
  if (pathname === '/api/comments/stream' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no'
    });
    res.write(`event: init\ndata: ${JSON.stringify({ comments: readComments() })}\n\n`);
    sseClients.add(res);
    req.on('close', () => {
      sseClients.delete(res);
    });
    return;
  }

  // API: GET /api/comments
  if (pathname === '/api/comments' && req.method === 'GET') {
    const comments = readComments();
    return sendJson(res, 200, { comments });
  }

  // API: POST /api/comments
  if (pathname === '/api/comments' && req.method === 'POST') {
    try {
      const body = await collectJsonBody(req);
      const name = cleanText(body.name).replace(/\n+/g, ' ');
      const message = cleanText(body.message);

      if (!name || name.length < 2 || name.length > 40) {
        return sendJson(res, 400, {
          error: 'Escribe un nombre entre 2 y 40 caracteres.'
        });
      }

      if (!message || message.length < 2 || message.length > 500) {
        return sendJson(res, 400, {
          error: 'Tu mensaje debe tener entre 2 y 500 caracteres.'
        });
      }

      const comments = readComments();
      const entry = {
        id: 'msg-' + crypto.randomBytes(6).toString('hex'),
        name,
        message,
        createdAt: new Date().toISOString(),
        applause: 0
      };

      comments.unshift(entry);
      if (comments.length > 500) {
        comments.length = 500;
      }
      writeComments(comments);

      // Push live to all connected visitors immediately
      broadcastEvent('comment_created', { comment: entry });

      return sendJson(res, 201, { comment: entry });
    } catch (err) {
      if (err.message === 'PAYLOAD_TOO_LARGE') {
        return sendJson(res, 413, { error: 'El mensaje enviado es demasiado grande.' });
      }
      return sendJson(res, 400, { error: 'No se pudo procesar tu mensaje.' });
    }
  }

  // API: POST /api/comments/:id/applaud
  const applaudMatch = pathname.match(/^\/api\/comments\/([a-zA-Z0-9_-]+)\/applaud$/);
  if (applaudMatch && req.method === 'POST') {
    const id = applaudMatch[1];
    try {
      const body = await collectJsonBody(req);
      const delta = body.action === 'remove' ? -1 : 1;
      const comments = readComments();
      const item = comments.find((c) => c.id === id);
      if (!item) {
        return sendJson(res, 404, { error: 'Comentario no encontrado.' });
      }
      item.applause = Math.max(0, (Number(item.applause) || 0) + delta);
      writeComments(comments);

      broadcastEvent('comment_updated', { comment: item });

      return sendJson(res, 200, { comment: item });
    } catch {
      return sendJson(res, 400, { error: 'Solicitud inválida.' });
    }
  }

  // Static file serving
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Method Not Allowed');
  }

  const safePath = path.normalize(pathname === '/' ? '/index.html' : pathname).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(PUBLIC_DIR, safePath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Forbidden');
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not Found');
    }

    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    const isAsset = filePath.includes(path.sep + 'assets' + path.sep);

    res.writeHead(200, {
      'Content-Type': mime,
      'Cache-Control': isAsset ? 'public, max-age=3600' : 'no-cache'
    });

    if (req.method === 'HEAD') {
      return res.end();
    }

    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Jean Pierre Fansite activo en http://localhost:${PORT}`);
});
