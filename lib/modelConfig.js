// ============================================================
// modelConfigMap：模型配置表
// 以后要加新模型，只在这里加一条配置，主调用代码一个字都不用改
// 密钥一律从环境变量读取，绝不写死在代码里，也绝不提交到 Git
// ============================================================

export const modelConfigMap = {
  doubao: {
    label: '豆包 · 火山方舟',
    baseURL: process.env.DOUBAO_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v1',
    apiKey: process.env.DOUBAO_API_KEY || '',
    model: process.env.DOUBAO_MODEL || 'doubao-seed-1-6-250615',
  },
  deepseek: {
    label: 'DeepSeek',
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

export const DEFAULT_MODEL = 'doubao';

/** 取配置，非法 key 回退到默认模型 */
export function getModelConfig(key) {
  const modelKey = modelConfigMap[key] ? key : DEFAULT_MODEL;
  return { modelKey, config: modelConfigMap[modelKey] };
}

/** 给前端用的模型清单，不暴露任何密钥 */
export function listModels() {
  return Object.entries(modelConfigMap).map(([key, cfg]) => ({
    key,
    label: cfg.label,
    model: cfg.model,
    ready: Boolean(cfg.apiKey), // 前端可据此标出"未配置密钥"
  }));
}
