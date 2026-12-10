# AI 起名平台

多模型可切换 · SSE 流式输出 · 起名历史自动入库 · Vercel 部署

一句话流程：先跑通单模型起名 → 重构成 modelConfigMap 多模型版 → 建表 → 推送 GitHub → Vercel 上线。

## 项目结构

```
.
├── api/
│   ├── name.js            # 核心接口：POST 起名（流式）、GET 模型清单
│   └── history.js         # GET 历史记录
├── lib/
│   ├── modelConfig.js     # modelConfigMap 模型配置表（加模型只改这里）
│   └── supabase.js        # 建库客户端、写入与查询
├── index.html             # 前端：需求输入、模型下拉、流式渲染、历史列表
├── supabase/schema.sql    # 建表 SQL（含 RLS 权限说明）
├── scripts/mock-upstream.mjs  # 本地假上游，零成本验证流式效果
├── dev-server.js          # 本地预览服务器（不装 vercel CLI 也能跑）
├── .env.example           # 环境变量模板
└── package.json
```

## 一、本地跑起来

```bash
npm install
cp .env.example .env      # 然后把密钥填进 .env
npm run dev               # 打开 http://localhost:3000
```

只要填了任意一个模型的 key，就能用它起名；其余模型在下拉框里会标"未配置密钥"。

想先不花钱看效果：

```bash
node scripts/mock-upstream.mjs                  # 终端 1
DOUBAO_BASE_URL=http://127.0.0.1:4999/v1 DOUBAO_API_KEY=any npm run dev   # 终端 2
```

## 二、四个模型的密钥去哪拿

| 模型 | 控制台 | 接口地址（已内置） |
|---|---|---|
| 豆包 · 火山方舟 | console.volcengine.com/ark | https://ark.cn-beijing.volces.com/api/v1 |
| DeepSeek | platform.deepseek.com | https://api.deepseek.com/v1 |
| 通义千问 | bailian.console.aliyun.com | https://dashscope.aliyuncs.com/compatible-mode/v1 |
| Kimi | platform.moonshot.cn | https://api.moonshot.cn/v1 |

注意两点：
- 千问必须用 `compatible-mode` 这个兼容地址，普通地址不兼容 OpenAI 协议；
- 火山方舟调用时要填你控制台里的模型名或推理接入点 ID，填错会报 404。

## 三、建表

Supabase 新建项目 → SQL Editor → 粘贴执行 `supabase/schema.sql`。
然后把 `Settings → API` 里的 Project URL 和 key 填进 `.env`。

## 四、部署

```bash
# 1. 推 GitHub（先确认 .env 已被 .gitignore 忽略）
git init && git add -A && git commit -m "feat: AI 起名平台"
git remote add origin https://github.com/<你的用户名>/ai-naming-platform.git
git push -u origin main

# 2. Vercel 导入仓库 → Settings → Environment Variables 把 .env 里的变量全部填一遍
# 3. Deploy，拿到公网域名即可访问
```

Vercel 上**一定要**把环境变量配全，否则线上会报"未配置密钥"。

## 五、代码为什么能"一套逻辑跑四个模型"

四家都提供了 OpenAI 兼容网关，`POST {baseURL}/chat/completions` 的入参（`messages`、`stream: true`）、
SSE 分片格式、`choices[0].delta.content` 结构、`Authorization: Bearer xxx` 鉴权头完全对齐。

所以后端只有一段 `fetch` 请求逻辑，循环读配置字典；新增模型 = 在 `modelConfigMap` 里加一条配置，
主调用代码一个字都不用改。这也是阶段 2 重构的意义所在。

## 六、常见问题

| 现象 | 原因 |
|---|---|
| 报"未配置密钥" | 该模型的环境变量没填，或填了但没重启服务 |
| 上游 401 | key 错了 / 过期 / 该平台要求用别的鉴权头 |
| 上游 404 | baseURL 或模型名不对，尤其千问漏了 compatible-mode |
| 页面不流式、一次全出来 | 中间有代理做了缓冲，检查 `Cache-Control: no-transform`、`X-Accel-Buffering: no` |
| 生成成功但历史为空 | SQL 没执行成功，或 RLS 把 anon 的写权限挡了 |
| GitHub 推送提示 Password authentication is not supported | Git 操作不能用账号密码，要用 Personal Access Token 当密码 |

## 七、思考题参考答案

**1. 流式输出和一次性返回全部文字有什么区别？**

一次性返回要等模型把整段话生成完才响应，用户会盯着空白页等十几秒，首字节时间等于总耗时；流式输出用 SSE 边生成边推送，首字节几百毫秒就到，用户能立刻看到内容在长，感知等待时间大幅缩短，还能中途判断方向不对就停止。代价是要处理分片拼装、半截 JSON、断线重连这些细节。

**2. 使用 modelConfigMap 统一配置模型有什么好处？**

把"接口地址、密钥、模型名"这三样会变的东西收敛到一张表，调用逻辑只写一份。加模型是加配置而不是加代码分支，不会出现四份几乎相同的请求函数各自维护、改一处漏三处；切换模型变成改一个 key，测试、回滚、灰度都更简单，代码量也显著减少。

**3. 平台文档里有 curl 和 OpenAI SDK 两种示例，本次实验为什么优先选 curl？**

curl 把请求地址、请求头、请求体的每个字段都摊开写，学的是底层协议本身：怎么鉴权、怎么开流、返回长什么样。SDK 把这些封装掉，写起来快但看不到细节，出错时无从判断是参数问题还是封装问题。入门阶段先看清底层，后面用 SDK 才知道它在替我们做什么。

**4. 这个项目中 AI 起到了什么赋能作用？**

AI 承担了从需求到可运行系统的翻译工作：读懂 curl 示例后生成项目骨架、流式解析代码、Supabase 写入逻辑和建表 SQL，把原本要查文档、试错半天的环节压缩到几分钟。人的角色变成提需求、定约束（密钥走环境变量）、验收结果和排查异常，一个人就能独立完成过去需要前端加后端配合的小型全栈项目。

## 八、安全底线

- 所有密钥只放环境变量，`.env` 永远在 `.gitignore` 里；
- 前端（index.html）里不出现任何 key；
- 上线前把 RLS 打开，服务端用 service_role key；
- 密钥一旦进过 Git 历史，就要立刻在平台侧作废重置。
