import { listHistory } from '../lib/supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end(JSON.stringify({ error: '只支持 GET' }));
  }

  const limitParam = Number.parseInt(req.query?.limit ?? '20', 10);
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 50) : 20;

  const pick = (v) => (Array.isArray(v) ? v[0] : String(v || '')).trim();
  const sb = { url: pick(req.headers['x-sb-url']), key: pick(req.headers['x-sb-key']) };

  const result = await listHistory(limit, sb);

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(result));
}
