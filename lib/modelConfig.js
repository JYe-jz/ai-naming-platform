// ============================================================
// modelConfigMap：模型配置表
// 以后要加新模型，只在这里加一条配置，主调用代码一个字都不用改
// 密钥一律从环境变量读取，绝不写死在代码里，也绝不提交到 Git
//
// 同一个 baseURL 下可以挂多个 model，所以硅基流动一个 key
// 就能在下拉框里提供好几个不同厂商的模型，正好用来演示切换
// ============================================================

const SILICONFLOW_BASE = process.env.SILICONFLOW_BASE_URL || 'https://api.siliconflow.cn/v1';

export const modelConfigMap = {
  'sf-deepseek': {
    label: 'DeepSeek V3.2 · 硅基流动',
    baseURL: SILICONFLOW_BASE,
    apiKey: process.env.SILICONFLOW_API_KEY || '',
    model: process.env.SF_DEEPSEEK_MODEL || 'deepseek-ai/DeepSeek-V3.2',
  },
  'sf-glm': {
    label: 'GLM-4.5-Air · 硅基流动',
    baseURL: SILICONFLOW_BASE,
    apiKey: process.env.SILICONFLOW_API_KEY || '',
    model: process.env.SF_GLM_MODEL || 'zai-org/GLM-4.5-Air',
  },
  'sf-qwen': {
    label: 'Qwen2.5-7B · 硅基流动',
    baseURL: SILICONFLOW_BASE,
    apiKey: process.env.SILICONFLOW_API_KEY || '',
    model: process.env.SF_QWEN_MODEL || 'Qwen/Qwen2.5-7B-Instruct',
  },

  // ---- 以下四家是实验文档里的官方平台，拿到各自 key 后自动可用 ----
  doubao: {
    label: '豆包 · 火山方舟',
    baseURL: process.env.DOUBAO_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v1',
    apiKey: process.env.DOUBAO_API_KEY || '',
    model: process.env.DOUBAO_MODEL || 'doubao-seed-1-6-250615',
  },
  deepseek: {
    label: 'DeepSeek 官方',
    baseURL: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/v1',
    apiKey: process.env.DEEPSEEK_API_KEY || '',
    model: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
  },
  qwen: {
    label: '通义千问 · DashScope',
    // 注意：千问必须用 compatible-mode 这个兼容地址，普通地址调不通
    baseURL: process.env.QWEN_BASE_URL || 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    apiKey: process.env.QWEN_API_KEY || '',
    model: process.env.QWEN_MODEL || 'qwen-plus',
  },
  kimi: {
    label: 'Kimi · 月之暗面',
    baseURL: process.env.KIMI_BASE_URL || 'https://api.moonshot.cn/v1',
    apiKey: process.env.KIMI_API_KEY || '',
    model: process.env.KIMI_MODEL || 'moonshot-v1-8k',
  },
};

/** 默认模型：优先用第一个配了密钥的，保证页面一打开就是能用的那个 */
export const DEFAULT_MODEL =
  Object.keys(modelConfigMap).find((key) => modelConfigMap[key].apiKey) || 'sf-deepseek';

/** 取配置，非法 key 回退到默认模型 */
export function getModelConfig(key) {
  const modelKey = modelConfigMap[key] ? key : DEFAULT_MODEL;
  return { modelKey, config: modelConfigMap[modelKey] };
}

/**
 * 给前端用的模型清单，不暴露任何密钥。
 * 优先只返回配好密钥的（下拉框干净、点了就能用）；
 * 一个都没配时全列出来，方便看出还缺哪家的 key。
 */
export function listModels() {
  const all = Object.entries(modelConfigMap).map(([key, cfg]) => ({
    key,
    label: cfg.label,
    model: cfg.model,
    ready: Boolean(cfg.apiKey),
  }));
  // 已配服务端 Key 的排前面；其余也列出来，方便在页面里临时填自己的 Key
  return [...all.filter((m) => m.ready), ...all.filter((m) => !m.ready)];
}
