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

- 路由用 `browser history`；构建后把 `index.html` 复制为 `404.html`，利用 Pages 的 404 兜底实现 SPA 直达链接。
- `.github/workflows/deploy.yml`：`pnpm i → pnpm build → upload-pages-artifact → deploy-pages`。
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
