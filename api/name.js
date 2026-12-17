import { getModelConfig, listModels, DEFAULT_MODEL } from '../lib/modelConfig.js';
import { saveHistory } from '../lib/supabase.js';

// ============================================================
// 一套共用的调用代码，通过 modelConfigMap 循环适配所有模型
// 所有平台都提供 OpenAI 兼容网关：POST {baseURL}/chat/completions
// 入参 messages / stream:true、SSE 分片、delta.content、Bearer 鉴权全部一致
// ============================================================

const SYSTEM_PROMPT = `你是中文起名助手。请根据用户的需求（性别、风格、字数、寓意偏好等）给出 3 组名字方案。
输出格式要求：
1. 每个方案单独一行标题，形如：方案一：《名字》
2. 每个方案下面用 2-3 句话解释寓意、用字和风格依据
3. 最后一行写：综合建议：……（一句话说明哪个方案最贴合需求）
不要输出与起名无关的内容，不要输出 Markdown 表格。`;

/** 兼容 Vercel 已解析的 body 与原生 Node 请求流 */
async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body || '{}');
    } catch {
      return {};
    }
  }
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  try {
    return JSON.parse(raw || '{}');
  } catch {
    return {};
  }
}

function firstHeader(value) {
  if (!value) return '';
  return (Array.isArray(value) ? value[0] : String(value)).trim();
}

function json(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

/**
 * 调用任意 OpenAI 兼容模型，流式读取 SSE，逐片回调
 * 返回完整文本
 */
async function streamChat(config, requirement, onDelta, signal) {
  const url = `${config.baseURL.replace(/\/+$/, '')}/chat/completions`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      stream: true,
      temperature: 0.8,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: requirement },
      ],
    }),
    signal,
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`上游接口返回 ${response.status}：${detail.slice(0, 300)}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let fullText = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;

      try {
        const chunk = JSON.parse(payload);
        const delta = chunk?.choices?.[0]?.delta?.content ?? '';
        if (delta) {
          fullText += delta;
          onDelta(delta);
        }
      } catch {
        // 半截 JSON 或心跳包，忽略
      }
    }
  }

  return fullText;
}

export default async function handler(req, res) {
  // 前端用它拉模型下拉框
  if (req.method === 'GET') {
    return json(res, 200, { models: listModels(), defaultModel: DEFAULT_MODEL });
  }

  if (req.method !== 'POST') {
    return json(res, 405, { error: '只支持 GET / POST' });
  }

  const body = await readBody(req);
  const requirement = String(body.requirement ?? '').trim();
  const { modelKey, config } = getModelConfig(body.model);

  // 允许前端用自己的 Key 覆盖服务端 Key（课堂演示 / 临时换额度用）
  // 只替换密钥，baseURL 仍取自白名单配置，不会变成任意地址代理
  const userKey = firstHeader(req.headers['x-api-key']) || String(body.apiKey ?? '').trim();
  if (userKey) config.apiKey = userKey;

  const sb = {
    url: firstHeader(req.headers['x-sb-url']) || '',
    key: firstHeader(req.headers['x-sb-key']) || '',
  };

  if (!requirement) {
    return json(res, 400, { error: '请先填写起名需求，例如：男孩、国风、简约' });
  }
  if (!config.apiKey) {
    return json(res, 400, {
      error: `模型「${modelKey}」还没有配置密钥，请在页面右上角「用自己的 Key」里填入，或写进 .env / Vercel 环境变量`,
      modelKey,
    });
  }

  // 开启 SSE 流式响应
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');

  const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);

  // 客户端断开就中断上游请求，别白烧 token
  const controller = new AbortController();
  req.on('close', () => controller.abort());

  send({ type: 'start', model: modelKey, modelLabel: config.label, upstreamModel: config.model });

  try {
    const fullText = await streamChat(
      config,
      requirement,
      (delta) => send({ type: 'delta', content: delta }),
      controller.signal,
    );

    if (!fullText.trim()) throw new Error('模型没有返回内容，请检查模型名是否正确');

    // 落库：需求 + 方案 + 模型
    const saved = await saveHistory({ requirement, result: fullText, modelName: modelKey, sb });

    send({
      type: 'done',
      model: modelKey,
      saved: Boolean(saved.id),
      id: saved.id ?? null,
      warning: saved.error || saved.reason || null,
      length: fullText.length,
    });
  } catch (error) {
    send({ type: 'error', message: error?.message || String(error) });
  } finally {
    res.end();
  }
}
