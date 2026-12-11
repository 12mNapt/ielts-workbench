# IELTS Workbench · 雅思学习工作台

一个**完全本地运行**的雅思备考工作台：阅读、听力、词汇、写作、口语五个模块 + 错题本 + 学习报告，做练习、限时交卷、看 Band、复盘定位、逐题标错因，数据只存在你自己的浏览器里（IndexedDB）。
不需要注册、不需要服务器；克隆下来 `npm ci && npm run dev` 即可使用，**内置原创题库、148 词词库、写作题与口语话题，开箱即完整**。

> Local-first · 离线可用 · 无账号 · 一键备份 · 可选自带 Key 的 AI 批改 · 可安装为桌面应用（PWA）

> **在线体验**：<https://12mnapt.github.io/ielts-workbench/> · [GitHub 仓库](https://github.com/12mnapt/ielts-workbench)
> 浏览器打开即用；Edge/Chrome 可「安装到电脑」，断网也能继续练习。桌面安装包路线见 [桌面应用路线](docs/06-desktop-plan.md)。

![今日页与学习报告](docs/screenshots/dashboard-report.png)
![阅读练习](docs/screenshots/practice.png)
![词汇与背诵模式](docs/screenshots/vocab-spelling.png)
![写作 AI 批改](docs/screenshots/writing-ai.png)
![多协议 AI 配置](docs/screenshots/ai-providers.png)
![口语](docs/screenshots/speaking.png)

## 当前状态：v0.9.1 · 五模块完整 + 十家 AI 预设 / 多协议 / 多配置（含推理参数与成本预估）+ 学习报告 + 可安装 PWA（带更新提示）

| 模块 | 内容 |
|---|---|
| 今日 | 累计练习、平均正确率、最好 Band、待攻克错题、最近练习（按科目跳转复盘）、**7 天学习报告**（每日练习柱状图、模块强度、错因分布、下一步建议）、其他模块快捷入口 |
| 阅读 | 两篇内置原创学术阅读（各 13 题，20 分钟），分栏阅读器 + 倒计时 + 已答进度 |
| 听力 | 两套内置原创听力（各 10 题），浏览器 TTS 英式朗读；0.85/1/1.15 倍速、播放/暂停、上句/下句、逐句高亮、展开原文点句精听；倒计时自动交卷 |
| 词汇 | **内置 148 词 / 7 主题**（环境、教育、科技、社会、健康、经济、传媒）+ 可导入自定义词库；六档 SRS（4h→15d）复习队列、翻卡自评、**盲拼背诵模式**（看释义拼写、错后提示、答案发音、自评三档）、到期/待学习/熟练统计、**单词前缀搜索**、重导入保留进度 |
| 写作 | 6 道内置题（Task 1×2 + Task 2×4）；计时 + 字数统计 + 自动草稿；四项 rubric 自评 Band；可选 AI 批改（内置 OpenAI / Anthropic / Gemini / DeepSeek / Kimi / Qwen / 智谱 / MiniMax / OpenRouter / 自定义十种预设，支持任意协议与中转/自部署端点） |
| 口语 | 16 个话题（Part 1×5 / Part 2×6 / Part 3×5）；分 Part 计时（P2 含 1 分钟准备 + 2 分钟作答）；可选麦克风录音内存回放；四项 1–9 自评换算 Band；**可选 AI 评分**（转写后按内容批改；配置音频模型后额外评估发音） |
| 判分 | 判断题（含 NG/N、YES/NO 别名）、单选题、填空题（大小写/空格/全角/acceptable 容错），阅读与听力按官方口径分别换算 Band |
| 复盘 | Band / 正确率摘要、逐题「我的答案 vs 正确答案」、中文解析、可展开原文依据并高亮原句；听力显示时间戳并支持「听这句」；拼写近似提示 |
| 错题本 | 自动收录答错题（含听力，带科目标记），5 类错因标注、备注、标记已攻克、按错因分布统计 |
| 题库 / 词库 | 设置页导入 / 导出 / 删除 JSON 题库包与 JSON/CSV 词库包；内置模板；重新导入保留练习记录与复习进度 |
| AI 批改 | 设置里选服务提供方（十种预设 + 自定义）或改协议与 Base URL，**保存前可测试连接并显示 token 用量与预估费用**；可调推理强度（含自定义思考预算）；支持多套配置保存/切换；写作复盘可请求批改；口语练习可「转写 + AI 评分」。失败自动回落自评并展示原因 |
| 设置 | 本机数据用量、词库管理、十家 AI 预设（多配置档案 / 推理参数 / 单价估算 / 连通性测试）、导出/导入 JSON 备份、清空数据 |
| 应用形态 | 浏览器直接使用；可安装为独立窗口应用（PWA），离线缓存；新版本就绪时底部提示更新（可稍后），设置页可手动「检查更新」与一键安装 |

## 开箱即用

要求：**Node.js ≥ 20**（npm 随附）。无需配置任何环境变量或密钥。

```bash
git clone <仓库地址> ielts-workbench
cd ielts-workbench
npm ci          # 或 npm install
npm run dev     # http://localhost:5173
```

首次打开时应用会自动写入内置数据，直接可以：

1. 在「阅读 / 听力」做一套限时练习并交卷；
2. 在「词汇」开始 SRS 复习，或进入「背诵模式」盲拼 10 个词；
3. 在「写作」写一篇并提交 rubric 自评；
4. 在「口语」完成一次计时作答并自评；
5. 在「错题本」「今日」查看统计与 7 天学习报告。

没有隐藏的下载步骤、没有远程字体/图标/示例数据；`npm ci` 装的就是全部依赖。

| 能力 | 是否需联网 |
|---|---|
| 阅读 / 听力 / 词汇 / 背诵 / 错题本 / 复盘 / 学习报告 / 备份 | 完全离线 |
| 写作 / 口语 rubric 自评 | 完全离线 |
| 写作 AI 批改、口语 AI 评分 | 需要网络 + 任一兼容 OpenAI / Anthropic / Gemini 协议的服务（官方、中转站或自部署，可选） |
| 题库 / 词库导入 | 完全离线 |
| 安装为应用（PWA）并离线使用 | 首次安装需联网，之后完全离线 |

### 验收「克隆即完整」

```bash
git clone <仓库地址> /tmp/ielts-check && cd /tmp/ielts-check
npm ci && npm run build && npm run preview   # 打开提示的地址走一遍上面 5 步
```

## 安装到电脑（PWA，Windows 优先）

工作台可以像普通桌面应用一样装到 Windows（以及 Edge/Chrome 支持的平台），不必装 Node：

![更新提示](docs/screenshots/pwa-update.png)

1. 用 **Edge 或 Chrome** 打开部署好的地址（或本地 `npm run preview` 的地址）；
2. 点地址栏右侧的**安装**图标（或 `…` 菜单 → 应用 → 安装此站点）；也可以打开 **设置 → 关于 → 安装到电脑**；
3. 安装后从开始菜单独立启动，没有地址栏；首次打开后资源已缓存，**断网也能完整做题**。

要点：

- **数据仍在浏览器 Profile 的 IndexedDB 里**。应用窗口和浏览器窗口共享同一份数据；卸载应用不会删除数据，但「清除浏览数据」会，请定期用 设置 → 备份；
- **更新提示**：新版发布后，下次打开或回到窗口时会检查更新，底部出现「工作台有新版本」，可「稍后」或「立即更新」；设置 → 关于也有「检查更新」按钮（显示当前版本与结果），不会在后台静默替换你正在做的练习；
- 图标、启动色、独立窗口已配置好（`manifest.webmanifest` + `sw.js`），GitHub Pages 子路径下同样可用；
- 后续桌面化路线（Windows 安装包、系统凭据库存 Key、Tauri）见 [桌面应用路线](docs/06-desktop-plan.md)。

## 内置内容

| 内容 | 数量 |
|---|---|
| 阅读套题 | 2 套 × 13 题 |
| 听力套题 | 2 套 × 10 题（TTS 音频） |
| 词汇 | **148 词 / 7 主题**（环境 20、教育 22、科技 24、社会 24、健康 20、经济 20、传媒 18） |
| 写作题 | 6 道（Task 1×2 + Task 2×4） |
| 口语话题 | 16 个（Part 1×5 / Part 2×6 / Part 3×5） |
| 题库包模板 | `public/ielts-pack-template.json` |
| 词库包模板 | `public/vocab-pack-template.json`、`public/vocab-pack-template.csv` |

## AI 批改（可选，写作 + 口语）

设置 → 「AI 批改 · 写作与口语」卡片。AI 是**可选增强**，不配置也能完整使用；批改失败会自动回落 rubric 自评并显示原因。

### 十家内置预设（默认即各家最新模型）

| 预设 | 协议 | 默认端点 | 默认模型 |
|---|---|---|---|
| OpenAI | OpenAI `chat/completions` | `https://api.openai.com/v1` | `gpt-5.2` |
| Anthropic | Messages API | `https://api.anthropic.com/v1` | `claude-opus-4-5` |
| Gemini | `generateContent` | `https://generativelanguage.googleapis.com/v1beta` | `gemini-3-pro-preview` |
| DeepSeek | OpenAI 兼容 | `https://api.deepseek.com/v1` | `deepseek-v4-pro` |
| Kimi（月之暗面） | OpenAI 兼容 | `https://api.moonshot.cn/v1` | `kimi-k2.6` |
| 通义千问 Qwen | OpenAI 兼容 | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen3.7-max` |
| 智谱 GLM | OpenAI 兼容 | `https://open.bigmodel.cn/api/paas/v4` | `glm-5.4` |
| MiniMax | OpenAI 兼容 | `https://api.minimax.cn/v1` | `MiniMax-M3` |
| OpenRouter（聚合） | OpenAI 兼容 | `https://openrouter.ai/api/v1` | `openai/gpt-5.2` |
| 自定义 | 三选一 | 手填任意中转站 / 自部署服务 | 手填 |

- 预设只是**起点**：Base URL、协议、模型名、单价都可逐项手改，中转站、自部署服务、私有模型都能接；
- 默认模型随各家最新版本更新（集中维护在 `src/lib/ai/providers.ts`），实际可用模型以服务商后台为准；
- 「测试连接（不保存）」直接用当前表单值请求一次 `pong`，并显示**模型名、token 用量与预估费用**；不会写入配置，通过后再点「保存配置」；
- 可填可选的**转写模型**（OpenAI 协议默认 `whisper-1`，Gemini 协议默认 `gemini-2.5-flash`）与**音频评估模型**（如 `gpt-4o-audio-preview`、`gemini-3-flash-preview`；留空则口语不做发音评估）。Anthropic 协议不支持音频，会明确提示改为手填文本评分。

### 推理参数与成本预估

- **推理强度**：无 / 低 / 中 / 高 / 自定义预算。会按协议真实映射——OpenAI 用 `reasoning_effort`，Anthropic 用 `thinking.budget_tokens`（≥1024 且小于 max_tokens），Gemini 用 `thinkingConfig.thinkingBudget`；不支持该参数的预设会明确标注；
- **费用估算**：每个预设内置参考单价（美元 / 百万 tokens），也可按你的中转站实际价格改「输入 / 输出单价」；测试连接、写作批改、口语评分后都会显示 `约 X tokens · ≈ $Y（按单价估算）`，仅为估算，以服务商账单为准；
- 这些参数在真正请求时发送，E2E 中已校验 OpenAI 的 `reasoning_effort` 与 Anthropic 的 thinking 预算确实出现在请求体里。

### 多套配置

- 填好一套服务后，在「配置名称」里起个名字，点「保存为配置」；
- 顶部「已保存的配置」下拉可随时切换或删除；切换会立即替换整张表单，适合同时保留「官方写作」「中转站口语」「自部署」几套；
- 配置以 JSON 存在本机 IndexedDB 的 settings 表，不随备份以外的方式离开本机。

### 怎么用

写作：已提交作文的复盘页 → 「请求 AI 批改」→ Band、四项分数、保持/提升建议、逐句修改建议（引用原文）。
口语：完成一次作答后 → 「转写并 AI 评分」→ 自动转写（仅内存中转，可手改文字）→ 按内容四项批改；若配置了音频模型，额外请求发音分并计入总分；没有音频模型时明确标注「发音未评估（自评 …）」。

### 说明与边界

- **Key 只存本机**（IndexedDB，明文），音频仅内存中转，不经过任何本项目服务器；换电脑需重新填写。
- 浏览器直连第三方接口，**接口必须允许跨域（CORS）**。官方 API、常见中转站一般支持；自部署服务请自行加 `Access-Control-Allow-Origin`。
- 批改结果按作文/口语记录保存，可重新批改；超时（90 秒）、401/403、404、429、5xx、CORS 与网络错误都会翻译成可读中文，**自评结果不受影响**。
- 批改 prompt 按雅思官方四项标准编写（严格带锚点），要求结构化 JSON；模型不遵循 JSON 时给出明确错误而不是崩溃。
- 转写/音频能力取决于所选模型，配置后先「测试连接」验证端点，再分别验证转写/音频模型 ID。

## 导入自定义题库

1. 设置 → 题库 → 下载模板（或改 `public/ielts-pack-template.json`）；
2. 按格式整理阅读/听力套题；
3. 导入 JSON，成功后出现在「阅读 / 听力」列表；同 id 再次导入为更新，**已有练习记录与错题保留**。

格式见 [题库格式](docs/04-content-schema.md)。

## 导入自定义词库

1. 设置 → 词库 → 下载 JSON 或 CSV 模板；
2. 每行至少包含 `term`（单词）与 `meaning`（释义），可带音标、词性、例句、近义词、标签；
3. 导入后在「词汇」页看到自定义词，并自动进入 SRS 与背诵队列；同 id 重新导入只更新内容，**复习进度保留**；删除词库会同时清理其复习进度。

格式见 [词库包格式](docs/04-content-schema.md#8-词库包格式v04)。

## 判分、数据与备份

- 所有数据存于 IndexedDB（库名 `ielts-workbench`），删浏览器数据即清空；请定期在「设置」导出备份。
- 填空题比较会做 NFKC、大小写、连续空格、尾部标点归一，并支持每题 `acceptable` 多答案；**不做同义词联想**，拼写近似只提示不判对。
- 判断题兼容 `T / F / NG / N / NOT GIVEN / YES / NO` 等写法。
- Band 换算采用阅读/听力 40 题制标准表，题量不足 40 时按原始分直接落表（内置阅读 13 题、听力 10 题，故 Band 偏低属正常，正式卷请导入 40 题套题）。
- 写作/口语为 rubric 自评换算（四项均值取最近 0.5）；AI 分数仅作参考，官方考试以真实评分为准。
- 听力音频由浏览器 SpeechSynthesis 合成，不同系统音色略有差异，但完全离线；导入套题也可以填真实音频地址。
- 备份文件当前为 `schemaVersion: 4`（含练习、错题、词汇进度、题库、写作 AI 结果、口语记录与 AI 结果），兼容导入旧版备份。

## 技术栈

React 19 · TypeScript · Vite · Tailwind CSS 4 · Dexie (IndexedDB) · TanStack Router · Vitest · PWA（vite-plugin-pwa / Workbox）· 十家 AI 预设 + 多协议适配（OpenAI / Anthropic / Gemini）+ 推理参数与 token 成本估算

## 目录结构

```
src/
├─ app/                 # 外壳：路由、侧边导航、图标
├─ content/             # 内置内容（原创示例：阅读/听力/词汇/写作/口语）
├─ features/            # 按页面组织：dashboard / reading / listening / vocab / writing / speaking / errors / settings / practice / review
├─ lib/
│  ├─ db/               # Dexie schema + 各模块 repository（所有读写都走这里）
│  ├─ content/          # 题库包、词库包解析与校验
│  ├─ ai/               # 多协议客户端（OpenAI / Anthropic / Gemini）+ 考官 prompt + 口语评分
│  ├─ scoring/          # 答案归一化、判分、Band 换算
│  ├─ vocab/            # SRS 调度 + 词形变化匹配
│  ├─ assessment/       # rubric → Band 换算
│  └─ report.ts         # 7 天学习报告纯函数
└─ index.css            # 设计变量（纸感配色、版心、字号）
```

关键约定：**页面组件不直接碰 Dexie**，统一经由 `src/lib/db/*`；判分、SRS、Band 换算、报告汇总、题库/词库校验与 AI 解析都是纯函数，方便单测。

## 开发与测试

```bash
npm run dev       # 本地开发
npm run build     # tsc + vite build，产物 dist/（含 404.html）
npm run preview   # 预览构建产物
npm run test      # 单元测试（当前 105 例）
```

真实浏览器端到端（Playwright 风格 CDP 脚本，不在仓库内分发）覆盖：阅读/听力闭环、题库导入与删除、写作自评、口语录音与 AI 评分、词库导入、背诵模式、学习报告、十家 AI 预设（OpenAI / Anthropic / Gemini / 自建端点 + 测试连接 + 坏 Key 401）、多配置档案切换、推理参数真实发送、token/费用提示、页面文案清理、PWA 安装与断网刷新。

PWA 与 Pages 子路径另有探针验证：安装条件（`getInstallabilityErrors` 为空）、Service Worker 激活、断网刷新、`/ielts-workbench/` 子路径下的 manifest / 图标 / 资源路径；更新流程 E2E **10/10**（检查更新 → 发现新版本横幅 → 立即更新 → 自动重载 → 新文案生效）。

## 部署到 GitHub Pages

已部署：**<https://12mnapt.github.io/ielts-workbench/>**，由 `.github/workflows/deploy.yml` 自动构建发布。

- 推送 `main` → `npm ci` → `npm run build`（自动设 `VITE_BASE=/<仓库名>/`）→ 上传 `dist` → GitHub Pages；
- 首次启用：仓库 **Settings → Pages → Build and deployment → Source** 选 **GitHub Actions**（本仓库已配置）；
- 深层路由刷新由构建时生成的 `404.html` 兜底；

本地验证 Pages 子路径构建：

```bash
VITE_BASE=/ielts-workbench/ npm run build && npm run preview
```

## 仓库与日常更新

仓库已建好：<https://github.com/12mnapt/ielts-workbench>（`main` 分支，推送即自动部署）。

全新克隆：

```bash
git clone https://github.com/12mnapt/ielts-workbench.git
cd ielts-workbench
```

日常更新：

```bash
git add .
git commit -m "feat: ..."
git push
```

## 文档

| 文档 | 内容 |
|---|---|
| [需求分析](docs/01-requirements.md) | 用户、场景、痛点、设计原则、范围、验收标准 |
| [页面结构](docs/02-pages.md) | 导航、路由表、每页信息架构与交互、快捷键 |
| [数据模型](docs/03-data-model.md) | 实体、字段、IndexedDB 表与索引、迁移策略 |
| [内容格式](docs/04-content-schema.md) | 题库/词库包 schema、导入校验规则、判分规则、分数换算表 |
| [技术架构](docs/05-architecture.md) | 目录结构、分层、核心算法、AI 集成、部署 |
| [桌面应用路线](docs/06-desktop-plan.md) | PWA 现状与验证、Tauri 2（Windows 优先）方案、分发与凭据库计划、风险兜底 |

## 路线图

- [x] M0 需求与架构设计
- [x] M1 阅读闭环（练习/判分/复盘/错题本/今日页）
- [x] M2a 听力闭环（TTS / 变速 / 逐句精听）
- [x] M2b 词汇 SRS + 自定义词库导入 + 148 词内置词库 + 背诵模式
- [x] M3 写作（rubric 自评 + AI 批改）、口语（计时/录音/自评 + AI 评分）
- [x] M4a 题库导入器
- [x] M4c 7 天学习报告（趋势 / 模块强度 / 错因 / 建议）
- [x] M4d 十家 AI 预设（OpenAI / Anthropic / Gemini / DeepSeek / Kimi / Qwen / 智谱 / MiniMax / OpenRouter / 自定义）+ 三协议适配 + 测试连接
- [x] M4e 多配置档案、推理强度与思考预算、输入输出单价与 token 费用预估、页面副标题与免责声明精简
- [x] M4b 词汇前缀搜索（只匹配单词开头，不再全文模糊）
- [ ] M4b2 更多原创套题、40 题整卷换算
- [x] M7 可安装 PWA（离线缓存 / 自动更新 / 安装入口 / Pages 子路径验证）
- [ ] M8 Tauri 桌面版（Windows 优先、GitHub Releases 安装包、系统凭据库存 Key）
- [ ] M5 GitHub Pages 正式上线
- [ ] M6 完整模考模式、更细的统计趋势、导入音频自动转写

## 版权与免责

仓库内置的文章、题目、词条、写作题与口语话题**均为本项目原创示例内容**，仅用于演示数据格式与流程。
剑桥雅思真题、官方题库、音频等受版权保护的材料**不随仓库分发**，请自行导入合法获得的材料。
导入功能只提供格式解析能力，不对导入内容的合法性作任何背书。

## License

MIT
