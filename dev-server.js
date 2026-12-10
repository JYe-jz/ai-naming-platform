// 本地预览服务器：不装 vercel CLI 也能测
// 用法： node dev-server.js   →   http://localhost:3000
// 会复用 api/name.js、api/history.js 里的正式代码，逻辑与线上一致

import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));

// 加载 .env（Node 20.12+ 内置，无需 dotenv）
try {
  process.loadEnvFile(join(root, '.env'));
  console.log('[env] 已加载 .env');
} catch {
  console.log('[env] 未找到 .env，将只读取系统环境变量');
}

const nameHandler = (await import('./api/name.js')).default;
const historyHandler = (await import('./api/history.js')).default;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  req.query = Object.fromEntries(url.searchParams.entries());

  try {
    if (pathname === '/api/name') return await nameHandler(req, res);
    if (pathname === '/api/history') return await historyHandler(req, res);

    const filePath = normalize(join(root, pathname === '/' ? 'index.html' : pathname));
    if (!filePath.startsWith(root)) {
      res.statusCode = 403;
      return res.end('Forbidden');
    }
    const content = await readFile(filePath);
    res.setHeader('Content-Type', MIME[extname(filePath)] || 'application/octet-stream');
    res.end(content);
  } catch (err) {
    if (err.code === 'ENOENT') {
      res.statusCode = 404;
      return res.end('Not Found');
    }
    console.error('[server error]', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: String(err.message || err) }));
    } else {
      res.end();
    }
  }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`[dev] http://localhost:${PORT}`));
