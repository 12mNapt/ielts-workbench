# 05 · 技术架构

## 1. 技术栈（已锁定）

| 层 | 选型 | 理由 |
|---|---|---|
| 框架 | React 19 + TypeScript | 生态成熟，招聘/维护成本低 |
| 构建 | Vite | 快，产物是纯静态文件 |
| 路由 | TanStack Router | 类型安全路由，支持 search params 强类型 |
| 样式 | Tailwind CSS + shadcn/ui | 组件可控可改，不被 UI 库绑架 |
| 状态 | Zustand（UI 态） + TanStack Query 风格的 repository hooks（数据态） | 本地数据也要有缓存与失效语义 |
| 存储 | Dexie（IndexedDB） | 事务、索引、版本迁移 |
| 图表 | Recharts | 够用、体积可控 |
| 测试 | Vitest + Testing Library | 判分与 SRS 必须单测 |

## 2. 目录结构

```
src/
├─ app/                 # 路由树、三种布局、全局 Provider、主题
├─ components/
│  ├─ ui/               # shadcn 生成的原子组件
│  └─ shared/           # Timer、AudioPlayer、AnswerSheet、ScoreBadge、ImportWizard
├─ features/
│  ├─ dashboard/
│  ├─ reading/          # pages / components / hooks
│  ├─ listening/
│  ├─ vocab/
│  ├─ writing/
│  ├─ speaking/
│  ├─ mock/
│  ├─ errors/
│  ├─ stats/
│  └─ settings/
├─ lib/
│  ├─ db/               # schema.ts（Dexie 表定义）、migrations/、repository.ts
│  ├─ scoring/          # normalize.ts、score.ts、bands.ts
│  ├─ srs/              # fsrs.ts
│  ├─ audio/            # player.ts、tts.ts
│  ├─ ai/               # client.ts、prompts.ts、schema.ts
│  ├─ import-export/    # pack.ts、backup.ts
│  └─ utils/
└─ content/             # 内置示例题库 JSON（构建时静态引入）
```

**分层铁律**：`features → hooks → repository → db`。任何 feature 不得直接 `import { db }`，否则换存储（未来接 Tauri/SQLite）要改遍全站。

## 3. 核心算法模块

### 3.1 判分引擎（`lib/scoring`）

全部是纯函数，输入 `Question[] + AnswerMap`，输出 `AttemptAnswer[] + rawScore + band`。不依赖 React、不依赖数据库，便于单测与未来做"离线判题服务"。

必须覆盖的测试用例：大小写、全角空格、弯引号、TFNG 的 t/f/ng 简写、填空 acceptable 多答案、拼写容错只提示不判对、边界分数换算。

### 3.2 SRS（`lib/srs`）

FSRS-4.5 的简化三档实现（忘记 / 模糊 / 认识）。核心是维护 `stability`、`difficulty`，按公式算出 `due`。

- 初始 stability 按评分给定（忘记 1 天、模糊 3 天、认识 7 天）。
- 复习时：`S' = S × (1 + k(1 - D/10) × f(rating))`，`D` 随"忘记"上调、随"认识"下调，钳制在 1–10。
- 遗忘（lapses）时 stability 打折并重新进入学习队列。
- 参数集中在 `fsrs.ts` 顶部常量，方便日后替换成完整 FSRS 或 SM-2。

### 3.3 音频（`lib/audio`）

统一 `AudioSource` 接口，两种实现：

| 实现 | 用途 | 能力 |
|---|---|---|
| `FileAudio` | 用户导入的真实音频 | 变速、AB 循环、精确 seek、`currentTime` |
| `TtsAudio` | 内置示例的 `tts:` 源 | 逐句朗读，用 `utterance.onend` 推进句子游标，得到**近似的句子级时间戳** |

`TtsAudio` 的取舍要写进 UI：它只支持"按句前进/后退"，不支持秒级拖拽；逐句精听以句子为单位。这是零素材条件下的可接受折中，**不要假装它有真实时间戳**。

播放器对外只暴露：`play / pause / seekSentence / setRate / setLoop(a,b) / onSentenceChange`。

### 3.4 AI 批改（`lib/ai`，BYOK）

- 协议：OpenAI 兼容的 `POST {baseUrl}/chat/completions`，`stream: true`。
- Key 存 `localStorage`（经 `settings` 表），UI 首次填写时明确警告"明文存储在本机浏览器"。
- `baseUrl` 可自定义 → 用户可用本地代理绕过 CORS，或接第三方兼容端点。
- 请求只包含：题目 + 作文正文 + rubric 定义。**不发历史、不发其他用户数据**。
- 输出强制 JSON（`response_format` 或提示词约束），解析失败重试 1 次，再失败走降级。
- 超时 60s，`AbortController` 可取消；失败不影响自评结果的保存。
- 隐私默认：AI 功能关闭，需用户主动开启并同意。

Prompt 设计要点：把官方四项 rubric 的**锚点描述**（band 6 / 7 / 8 各是什么样）放进 system prompt，要求模型先引用证据句再给分，输出 `{rubric, evidence[], comments[]}`。

## 4. 路由与代码分割

- 每个 feature 一个路由组，路由级 `lazy`，练习页与统计页分属不同 chunk。
- 内置题库 JSON 独立 chunk，首屏不加载，进入对应模块时才拉。
- 大列表（题源库、错题本）用 `@tanstack/react-virtual`。

## 5. 部署（GitHub Pages）

```ts
// vite.config.ts
export default defineConfig({ base: '/ielts-workbench/' })
```

- 路由用 `browser history`；构建后把 `index.html` 复制为 `404.html`，利用 Pages 的 404 兜底实现 SPA 直达链接（`scripts/postbuild.mjs`）。
- `.github/workflows/deploy.yml`：`npm ci → npm run build`（`VITE_BASE=/<仓库名>/`）→ `upload-pages-artifact → deploy-pages`，Node 22。
- 所有资源用相对路径，确保 fork 后改名也能直接用。

## 6. 测试与质量

| 层级 | 范围 | 要求 |
|---|---|---|
| 单测（必须） | `scoring`、`bands`、`srs`、`normalize`、备份导入校验 | 覆盖率 > 80% |
| 组件测试 | 答题卡、计时器、判分后复盘渲染 | 关键交互 |
| 手工验收 | 断网全流程、导入导出往返、三浏览器兼容 | 每次发版 |

## 7. 风险与对策

| 风险 | 影响 | 对策 |
|---|---|---|
| 浏览器直连第三方 API 的 CORS 限制 | AI 批改不可用 | 支持自定义 `baseUrl`；文档给本地代理方案；失败时明确提示而非静默 |
| IndexedDB 配额与清理 | 数据丢失 | 启动检查 `navigator.storage.estimate()`；提供导出提醒；不做自动清理 |
| 无痕模式 / 清理缓存 | 数据全丢 | 首屏提示 + 定期"备份提醒" |
| 内置题库内容量不足 | 体验单薄 | 题库格式优先做稳，示例够跑通全流程即可；后续可发独立题库包仓库 |
| 版权 | 仓库风险 | 只分发原创内容；导入功能只做解析，不做内容背书 |
| 单人开发范围膨胀 | 做不完 | 严格按 P0→P3，M1 结束前不碰写作/口语 |

## 8. v0.3 实际实现（以代码为准）

### 8.1 技术栈的实际取舍

| 规划 | 实际 | 原因 |
|---|---|---|
| shadcn/ui 组件库 | 未引入，手写 Tailwind 组件 | 页面少、样式统一，少一层依赖 |
| Zustand + TanStack Query | `useAsync` 自定义 hook + 页面内 state | 数据规模小，避免额外抽象 |
| Recharts | 未引入，统计用文字与条形块 | 首屏体积优先 |
| `@tanstack/react-virtual` | 未引入 | 内置数据量小，列表未到需要虚拟化 |
| FSRS-4.5 | 盒式间隔（box 0–5） | 先跑通复习闭环，`src/lib/vocab/srs.ts` 只需替换调度函数 |
| 路由级 lazy | 未做，单 chunk 约 567KB（gzip ~150KB） | 简化，后续可拆 |

### 8.2 模块清单

```
src/lib/
├─ scoring/        normalize / bands / score（18 个单测）
├─ content/        pack.ts（题库包校验，11 个单测）
├─ vocab/srs.ts    box 0–5 间隔 [4h,12h,24h,72h,168h,360h]（5 个单测）
├─ assessment/     band.ts：四项均值取 0.5 档（5 个单测）
├─ text.ts         countWords（3 个单测）
└─ db/
   ├─ schema.ts    Dexie v3 十张表
   ├─ repository.ts 套题/练习/错题/备份（v1–v3 兼容）
   ├─ vocab.ts     统计 / 到期队列 / 评级推进
   ├─ writing.ts   草稿自动保存 / 作文提交
   └─ speaking.ts  口语会话记录
```

### 8.3 音频与录音

- 听力：`tts:` 前缀走 `SpeechSynthesisUtterance` 逐句朗读（每句一个 utterance，`onend` 推进游标），实现逐句高亮、上/下句、点句精听；非 `tts:` 源直接渲染 `<audio controls>`，导入真实音频即可用。
- 口语：`MediaRecorder` 录音，`URL.createObjectURL` 内存回放，**不写 IndexedDB**；页面卸载即释放。

### 8.4 验证基线

- `npm run test`：7 个文件 58 例全过（v0.4 新增词库包 8 例、AI prompt 8 例）。
- `npm run build`：tsc 无错，产物 `dist/`（含 `404.html`）。
- E2E（CDP 驱动真实 Edge，`http://localhost:5199`）：v0.3 28 项 + v0.4 26 项（含 mock OpenAI 服务验证 AI 成功/失败回落、词库导入/重导入/删除），控制台 0 运行时错误。
- fresh clone 验证：临时目录 `git clone` → `npm ci` → `npm run build` → `vite preview`，首页与五模块路由全部渲染、外部请求 0（详见 README「开箱即用」）。

## 9. v0.4 AI 批改与词库模块

- `src/lib/ai/prompt.ts`：雅思写作考官 system prompt（四项标准、0–9 分带锚点、JSON 返回契约）、`buildGradeMessages`（题面 + 要求 + 作文 + 字数提醒）、`parseAiFeedback`（去围栏、clamp/round、缺失 overall 取均值、建议过滤与 type 回退）。
- `src/lib/ai/client.ts`：浏览器直连 OpenAI 兼容 `POST {baseUrl}/chat/completions`；90 秒超时；兼容 `response_format` 不被支持时自动重试；把 401/403/404/429/5xx 与网络/CORS 错误翻译成可读中文；`testAiConnection` 用于设置页连通性测试。
- 配置保存在 `settings` 表 `aiConfig`（IndexedDB，明文，仅本机）；页面只经 `src/lib/db/settings.ts` 读写。
- 批改失败不改变自评数据；AI 结果单独存 `feedbacks`，可与自评对照。
- 词库：`src/lib/content/vocab-pack.ts`（JSON/CSV 解析与校验）、`src/lib/db/vocab.ts`（导入/删除/导出/SRS）、`src/lib/vocab/srs.ts`（六档间隔 4h/12h/24h/72h/168h/360h）。
- 新增单元测试：词库包 8 例 + AI prompt 8 例；E2E 增加 mock OpenAI 服务验证成功与失败回落路径。


## 10. v0.5 / v0.6 模块更新

### 10.1 口语 AI 评分

- lib/audio/wav.ts：AudioBuffer → 16-bit PCM WAV；lib/audio/metrics.ts：从采样计算时长、RMS、语速（按词数 / 时长）。
- lib/ai/speaking-prompt.ts：口语考官 prompt；parseSpeakingFeedback 对总体分做 clamp 与 0.5 取整；parsePronunciationScore 只取发音分。
- SpeakingPracticePage 三档：内容（转写 + 文本批改）→ 发音（音频模型，可失败降级为「未评估」）→ 自评回落。
- 音频仅内存流转；API Key 仍只存本机 IndexedDB。

### 10.2 词库与背诵

- content/vocabulary.ts：148 词，字段含音标、词性、例句、中文例句、近义词、主题标签。
- lib/vocab/inflections.ts：规则化词形变化（复数/过去式/ing/双写辅音），用于例句遮词与「拼写近似」提示。
- VocabSpellingPage：盲拼队列复用 getDueWords，评分复用 reviewVocab，不新增状态表。

### 10.3 学习报告

- lib/report.ts：buildStudyReport(input, now) 纯函数，7 天窗口按提交时间归天；输出 totals、days、modules、errorReasons、advice。
- lib/db/report.ts：从 Dexie 读取并组装输入，页面不直接查库。

### 10.4 验证基线（2026-12-11）

- 单元测试 82 例：判分 18、题库校验 11、词库包 8、AI 解析 17、口语 prompt、SRS 12、Band 换算、报告 4、内置词汇 5、CSV 等。
- 端到端（真实 Edge/CDP）：v0.6 词库/背诵/学习报告 18 项断言全部通过；历史流程覆盖阅读、听力、题库导入/删除、写作 AI、口语 AI。
- 克隆验证：本地 clone → npm ci → build → preview，6 条主路由可访问、0 外部依赖。

## 11. v0.7 多协议 AI 适配

- `src/lib/ai/providers.ts`：内置 6 个预设（OpenAI / Anthropic / Gemini / DeepSeek / OpenRouter / 自定义），每个预设声明 `baseUrl`、`defaultModel`、`protocol` 与可选的 `transcribeModel`、`audioModel`；`applyPreset` 切换预设时整体填充，之后仍可逐项覆盖。
- `src/lib/ai/client.ts` 按 `protocol` 分发：
  - `openai`：`POST {base}/chat/completions`，`Authorization: Bearer`，可选 `response_format`（不支持时自动重试一次不带该字段）；
  - `anthropic`：`POST {base}/messages`，`x-api-key` + `anthropic-version: 2023-06-01`，system 与消息分离；
  - `gemini`：`POST {base}/models/{model}:generateContent?key=`，`contents` + `systemInstruction` + `generationConfig.responseMimeType`。
  - 三种协议共用 `ChatOptions`（model / maxTokens / temperature / json），统一错误映射：401/403→鉴权、429→限流、5xx→服务异常、网络/CORS→连接、超时→超时、解析失败→格式。
- 能力分流：`supportsTranscription` / `supportsAudioGrade` 在 UI 层禁用不可用按钮；`transcribeAudio` 走 OpenAI `/audio/transcriptions` 或 Gemini `inline_data`（WAV 由 `lib/audio/wav.ts` 编码），Anthropic 明确抛错；`requestPronunciationFeedback` 同理（OpenAI `input_audio` / Gemini `inline_data`）。
- 设置页「测试连接（不保存）」直接调用 `testAiConnection(config)`，不写 IndexedDB；保存才持久化，Key 明文仅本机。
- 验证（2026-12-11）：单测 90 例（新增 `client.test.ts` 8 例，覆盖三协议请求体、鉴权/限流错误、JSON 抽取、Anthropic 转写拒斥、Gemini inline 转写）；E2E 25 项断言覆盖三种预设 + 自定义端点 + 测试连接不落盘 + bad-key 401 + 刷新持久化。

## 12. v0.8 十家预设、推理参数与成本预估

- `src/lib/ai/providers.ts` 扩为 **10 个预设**：OpenAI、Anthropic、Gemini、DeepSeek、Kimi、Qwen、智谱、MiniMax、OpenRouter、自定义。每个预设含 `baseUrl`、`defaultModel`（随各家最新版本维护）、`protocol`、`pricing {inputPerM,outputPerM}`、`reasoning` 能力标记与 `docs` 链接；`applyPreset` 整体填充并重置推理参数与单价，之后可逐项覆盖。
- `src/lib/ai/cost.ts`：`estimateCost(tokens, pricing)`、`formatTokens`（1.2k 风格）、`formatCost`、`usageSummary(usage)`；所有 `AiUsage` 在客户端计算 `costUsd`（估算值，不参与计费逻辑）。
- `src/lib/ai/client.ts` 返回结构化结果 `{ payload, model, usage }` 或 `{ text, durationSec, model }`；usage 解析逐协议：OpenAI `usage.prompt_tokens/completion_tokens`、Anthropic `usage.input_tokens/output_tokens`、Gemini `usageMetadata.promptTokenCount/candidatesTokenCount`。
- 推理参数真实映射：`reasoning` 为 `none|low|medium|high|custom`，`thinkingBudget` 自定义预算；OpenAI 发 `reasoning_effort`（custom→high），Anthropic 发 `thinking: {type:'enabled', budget_tokens}` 且 `max_tokens` 自动上浮、省略 `temperature`，Gemini 发 `generationConfig.thinkingConfig.thinkingBudget`；被选中但不支持的预设只显示「不支持」。
- 多套配置：settings 表键 `aiProfiles`（JSON 数组）与 `aiProfile`（当前 id）；`handleSaveProfile` 存快照，切换走 `handleLoadProfile` 覆盖整张表单，删除只移除档案。
- 测试连接：`testAiConnection(config)` 允许 `enabled=false`，返回模型名、回复文本与 `usage`，UI 显示 `连接成功：… · 约 X tokens · ≈$Y`；不写 IndexedDB。
- 设置页 AI 卡新增：服务提供方、协议、推理强度（custom 显示预算输入）、输入/输出单价、已保存配置行；「关于」卡只保留版本号；各页大标题下的说明性副标题与免责声明移除（中标题下的提示保留）。
- 验证（v0.8）：`tsc` + `vite build` 通过；单测 **105 例**（14 文件，新增 client 13 / providers 6 / cost 4）；真实浏览器 E2E **13/13**：三协议测试连接（mock 5302）、配置档案保存/切换、请求体携带 `reasoning_effort` 与 thinking 预算、写作 AI 批改显示 token/费用、文案清理与关于卡版本号、0 运行时错误。

## 13. v0.9 PWA 实现（vite-plugin-pwa）

- `vite.config.ts` 接入 `VitePWA`：`registerType: 'prompt'`（新版本就绪后由界面提示用户更新）、`includeAssets: ['icon.svg']`；manifest 含名称/短名、`start_url: '.'`、`scope: '.'`、`display: 'standalone'`、`theme_color #1f6f5c`、`background_color #f7f5f0`、`lang: 'zh-CN'`、192/512 图标与 maskable 512；Workbox `generateSW` 预缓存 js/css/html/svg/png/woff2，`navigateFallback: 'index.html'`，`cleanupOutdatedCaches`（不再使用 `skipWaiting`/`clientsClaim`，由用户确认后再接管）。
- `src/main.tsx` 调用 `registerSW({ immediate: true, onNeedRefresh, onOfflineReady, onRegisteredSW, onRegisterError })`，把注册结果与更新函数交给 `src/lib/pwa.ts` 单例；`src/vite-env.d.ts` 提供 `virtual:pwa-register` 类型与 `__APP_VERSION__` 声明。
- 图标：`public/icon.svg` 为源文件，`public/icons/icon-{32,180,192,512}.png` 由 headless Edge 渲染生成；`index.html` 补 `theme-color`、`apple-touch-icon`、favicon 与 iOS meta。
- 验证（v0.9）：单测 105 例 + `npm run build` 通过；PWA 探针 9/9（页面渲染、manifest 识别、`getInstallabilityErrors` 为空、SW 注册并控制页面、刷新、断网刷新仍完整渲染）；GitHub Pages 子路径探针 8/8（首页、manifest 链接、assets 子路径、sw.js、start_url/scope、图标相对路径、图标可访问）。
- 桌面化路线（Windows 安装包、系统凭据库、Tauri）见 `docs/06-desktop-plan.md`。

## 14. v0.9.1 更新提示与手动检查

- 更新模式改为 **prompt**：新 Service Worker 安装后停在 waiting，不再静默接管。
- 状态单例 `src/lib/pwa.ts`：`PwaSnapshot { needRefresh, offlineReady, status, registration }`；`subscribePwa` 订阅、`checkForUpdate()`（`reg.update()` + 最多约 6 秒等待 waiting）、`applyUpdate()`（`updateSW(true)`）、`dismissUpdateBanner()`。
- 全局组件 `src/app/UpdateBanner.tsx`（挂在 AppShell）：发现新版本时底部居中提示「工作台有新版本」，提供「稍后 / 立即更新」；首次缓存完成时短暂提示「本页已缓存，断网后仍可使用」；每 30 分钟与窗口重新可见时静默调用 `checkForUpdate()`。
- 设置 → 关于：`UpdateCheck` 组件提供「检查更新」按钮与状态文案（检查中 / 已是最新（含版本号）/ 发现新版本 / 不支持 / 失败），发现新版本时直接出现「立即更新」；版本号改为构建注入的 `__APP_VERSION__`（来自 package.json）。
- `vite.config.ts` 通过 `define: { __APP_VERSION__ }` 注入版本；构建配置由 autoUpdate 改为 prompt 并移除 `skipWaiting`/`clientsClaim`。
- 验证（v0.9.1）：单测 105 例 + build 通过；真实浏览器更新 E2E **10/10**：首访受控、无更新提示「已是最新版本（v0.9.1）」、重建 dist 后「检查更新」弹出横幅、点「立即更新」自动重载、新版本文案生效、0 运行时错误。
