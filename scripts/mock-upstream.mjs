// 本地假上游：模拟 OpenAI 兼容接口的 SSE 流式返回
// 作用：不花钱、不配密钥，也能验证前端"一个字一个字冒出来"的流式效果和整条链路
//
// 用法：node scripts/mock-upstream.mjs
// 另开终端：DOUBAO_BASE_URL=http://127.0.0.1:4999/v1 DOUBAO_API_KEY=any node dev-server.js

import http from 'node:http';

const pieces = [
  '方案一：《沈砚清》\n',
  '寓意：砚取自文房四宝，主沉静好学；清为澄澈、清正，两字相合见书卷气与君子风骨。\n\n',
  '方案二：《顾知白》\n',
  '寓意：知白守黑，语出《道德经》，取明白事理而不张扬之意，气质温润。\n\n',
  '方案三：《江叙川》\n',
  '寓意：叙为陈述、条理，川为江河，寓胸怀开阔、言谈有序。\n\n',
  '综合建议：若偏好文雅书卷气首选《沈砚清》，若偏好大格局可选《江叙川》。',
];

http
  .createServer(async (req, res) => {
    if (!req.url.includes('/chat/completions')) {
      res.statusCode = 404;
      return res.end('only /chat/completions');
    }
    for await (const _ of req) { /* 丢弃请求体 */ }

    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
    for (const piece of pieces) {
      const chunk = { choices: [{ index: 0, delta: { content: piece } }] };
      res.write(`data: ${JSON.stringify(chunk)}\n\n`);
      await new Promise((r) => setTimeout(r, 80));
    }
    res.write('data: [DONE]\n\n');
    res.end();
  })
  .listen(4999, () => console.log('[mock] http://127.0.0.1:4999'));
