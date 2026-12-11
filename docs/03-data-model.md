# 03 · 数据模型

## 1. 设计原则

1. **Attempt 是不可变事实表。** 一次提交就是一条记录，之后只读不改。所有统计从 Attempt 派生，保证历史可追溯。
2. **错误不复制答案，只引用。** 错题本存的是 `attemptId + questionId`，题目改了不影响历史。
3. **内容与记录分表。** 题库（只读、可整体替换）与练习记录（用户数据、只增）物理隔离。
4. **删除是软删除。** 用户删除题库包时标记 `deletedAt`，不影响已产生的 Attempt。

## 2. 实体关系

```
ContentPack ─< Test(阅读/听力) ─< Question
ContentPack ─< WritingPrompt ─< Essay ─< Feedback
ContentPack ─< SpeakingTopic ─< Recording
Deck ─< Card ─< ReviewLog

Test ─< Attempt ─< AttemptAnswer ─→ Question
Attempt ─< ErrorItem ─→ Question
MockSession ─< Attempt (分科引用)

Plan ─< DailyTask ─< CheckIn
Settings (单例)
```

## 3. 核心表

### 3.1 `packs` 题库包

| 字段 | 类型 | 说明 |
|---|---|---|
| id | string | `pack-demo-v1` |
| name / version | string | 展示名与语义化版本 |
| schemaVersion | number | 结构版本，导入时校验 |
| installedAt / deletedAt | number | 软删除 |

### 3.2 `tests` 套题（阅读 / 听力）

| 字段 | 类型 | 说明 |
|---|---|---|
| id | string | `r-demo-01` |
| subject | `'reading' \| 'listening'` | |
| title | string | |
| source | `'builtin' \| 'imported'` | |
| difficulty | 1–5 | |
| durationSec | number | 阅读 1200 / 听力 1800 |
| passage | `{index, text}[]` | 阅读分段；听力为空 |
| audio | `{src, transcript}` | 听力音频；内置样例用 `tts:` 协议走浏览器朗读 |
| tags | string[] | 话题标签 |

### 3.3 `questions` 题目

| 字段 | 类型 | 说明 |
|---|---|---|
| id | string | 全局唯一 |
| testId | string | |
| order | number | 题号 |
| type | `tfng \| mcq \| matching \| gapfill \| heading` | |
| prompt | string | 题干 |
| options | `{key, text}[]` | 选择类使用 |
| answer | string | 标准答案 |
| acceptable | string[] | 可接受的等价答案 |
| explanation | string | 解析 |
| evidence | `{paragraphIndex, quote}` | 定位句，复盘时高亮 |
| audioStart / audioEnd | number | 听力题对应音频区间 |

### 3.4 `attempts` 练习记录

| 字段 | 类型 | 说明 |
|---|---|---|
| id | string | |
| testId / mockSessionId | string | 二选一 |
| mode | `'practice' \| 'mock'` | |
| startedAt / submittedAt | number | |
| durationSec | number | |
| rawScore / band | number | |
| answers | `AttemptAnswer[]` | 内嵌数组，一次写入 |

```ts
type AttemptAnswer = {
  questionId: string
  value: string
  correct: boolean
  timeSpentMs: number
  errorReason?: 'vocab' | 'locate' | 'paraphrase' | 'time' | 'careless'
}
```

### 3.5 `decks` / `cards` / `reviewLogs` 词汇

| 表 | 关键字段 |
|---|---|
| decks | `id, name, source, builtin` |
| cards | `id, deckId, word, phonetic, meaning, example, synonyms[], tags[], state` |
| reviewLogs | `id, cardId, rating(1–3), reviewedAt, elapsedMs, prevState, nextState` |

`state` 用 FSRS 简化参数：

```ts
type CardState = {
  due: number          // 下次复习时间戳
  stability: number    // 记忆稳定度（天）
  difficulty: number   // 1–10
  reps: number         // 总复习次数
  lapses: number       // 遗忘次数
  lastReview: number
}
```

### 3.6 `essays` / `feedbacks` 写作

| 表 | 关键字段 |
|---|---|
| essays | `id, promptId, draft, wordCount, durationSec, createdAt, updatedAt` |
| feedbacks | `id, essayId, source('self'\|'ai'), rubric{ta,cc,lr,gra}, overall, comments[], model, createdAt` |

`comments` 统一结构：`{paragraphIndex, quote, type('grammar'|'lexis'|'coherence'|'task'), message, suggestion}`，自评与 AI 共用同一渲染层。

### 3.7 `errors` 错题

| 字段 | 类型 | 说明 |
|---|---|---|
| id | string | |
| subject | `'reading' \| 'listening'` | |
| questionId / attemptId | string | 引用，不复制 |
| value / answer | string | 我的答案 / 正确答案 |
| errorReason | enum | 同 AttemptAnswer |
| note | string | 复盘笔记 |
| reviewCount | number | 重做次数 |
| mastered | boolean | 连续答对 2 次后置 true |
| nextReviewAt | number | 错题重做排期 |

### 3.8 `mockSessions` 模考

| 字段 | 类型 | 说明 |
|---|---|---|
| id | string | |
| paperId | string | 套题组 |
| state | `'running' \| 'finished' \| 'aborted'` | |
| sections | `{subject, attemptId, startedAt, finishedAt}[]` | |
| strict | boolean | 严格模式（不可回退） |
| scores | `{listening, reading, writing, speaking, overall}` | 成绩单 |

### 3.9 `plans` / `dailyTasks` / `checkIns`

- `plans`：`examDate, targetBand, dailyMinutes, active`
- `dailyTasks`：`date, kind, target, current, done`（由 plan 生成，可手改）
- `checkIns`：`date, minutes, streak`（打卡与连续天数）

### 3.10 `settings`（单例，主键 `'app'`）

```ts
type Settings = {
  examDate?: string
  targetBand?: number
  theme: 'light' | 'dark' | 'system'
  fontSize: number
  ai: {
    enabled: boolean
    provider: 'openai-compatible'
    baseUrl: string        // 允许自定义，便于本地代理
    apiKey: string         // 仅存本机，明文存储并在 UI 明确警告
    model: string
    consentAt?: number     // 用户确认过 Key 存储风险的时间
  }
  onboardingDone: boolean
}
```

## 4. IndexedDB 与索引（Dexie）

| store | 主键 | 索引 |
|---|---|---|
| packs | id | — |
| tests | id | `subject`, `source`, `[subject+difficulty]` |
| questions | id | `testId`, `[testId+order]` |
| attempts | id | `testId`, `submittedAt`, `mode` |
| decks | id | — |
| cards | id | `deckId`, `state.due`, `[deckId+state.due]` |
| reviewLogs | id | `cardId`, `reviewedAt` |
| essays | id | `promptId`, `updatedAt` |
| feedbacks | id | `essayId`, `createdAt` |
| errors | id | `subject`, `errorReason`, `mastered`, `nextReviewAt` |
| mockSessions | id | `state`, `startedAt` |
| plans / dailyTasks / checkIns | id | 各自日期字段 |
| settings | 固定键 `'app'` | — |

## 5. 迁移策略

- 用 Dexie 的 `version(n).stores({...}).upgrade(...)` 声明式迁移，每个版本一段，永不修改已发布的历史版本。
- 数据类型变化（如 `CardState` 加字段）在 `upgrade` 中批量补齐默认值，不做"读取时兜底"，避免状态分叉。
- 导入旧备份时：先按 `schemaVersion` 走迁移链，再写入；迁移失败整包回滚，不动现有数据。

## 6. 备份格式

```json
{
  "app": "ielts-workbench",
  "schemaVersion": 3,
  "exportedAt": "2026-12-11T10:00:00.000Z",
  "counts": { "attempts": 42, "cards": 1200, "errors": 18 },
  "data": { "packs": [], "tests": [], "questions": [], "attempts": [] }
}
```

导出时按 store 全量读取；导入时校验 `app` 与 `schemaVersion`，再按表替换或合并（默认替换，合并需二次确认，避免主键冲突静默覆盖）。

## 7. v0.3 实际 schema（以 `src/lib/db/schema.ts` 为准）

v0.3 已落地的 Dexie v3 表（与上文"规划表"的差异一并标注）：

```ts
db.version(3).stores({
  packs: 'id',
  tests: 'id, subject, source',
  questions: 'id, testId, [testId+order]',
  attempts: 'id, testId, submittedAt, subject',
  errors: 'id, questionId, attemptId, subject, errorReason, mastered',
  settings: 'key',
  vocabProgress: 'wordId, dueAt, box',   // 每个词一条进度；词条本身在 content/vocabulary.ts
  essays: 'id, promptId, submittedAt',   // rubric 直接内嵌在 essay 上（暂无 feedbacks 表）
  speakingSessions: 'id, topicId, part, createdAt', // 只存自评/备注/用时，不存音频
  drafts: 'promptId, updatedAt',         // 写作草稿自动保存
})
```

| 差异 | 说明 |
|---|---|
| 词库不落库 | `decks/cards/reviewLogs` 由 `vocabProgress` 取代：内置词条为代码常量，进度按 `wordId` 增量存 |
| 写作评分内嵌 | `essays` 自带 `rubric: {ta, cc, lr, gra}` 与 `band`，不再单列 feedbacks |
| 口语不存录音 | 录音仅内存回放；`speakingSessions` 保存 `durationSec / ratings / note / band` |
| `settings` 仍未开放 UI | 表已建，v0.3 未做 AI/外观配置页 |

全量备份（`schemaVersion: 3`，`exportBackup()` 生成）包含：

```json
{
  "app": "ielts-workbench",
  "schemaVersion": 3,
  "exportedAt": 1765468800000,
  "counts": { "tests": 4, "attempts": 0, "errors": 0, "essays": 0, "speakingSessions": 0, "vocabProgress": 0 },
  "data": {
    "packs": [], "tests": [], "questions": [], "attempts": [], "errors": [],
    "vocabProgress": [], "essays": [], "speakingSessions": [], "drafts": [], "settings": []
  }
}
```

导入兼容 v1 备份（仅 attempts/errors/settings）、v2（含 packs/tests/questions）、v3 全量；按主键 `bulkPut`，不删除导出侧不存在的记录。

## 8. v0.4 数据模型增量（schema version 4）

新增三张表与两个备份数组：

| 表 | 主键 / 索引 | 说明 |
|---|---|---|
| vocabPacks | id（主键）+ importedAt | 用户导入的词库包元数据 |
| vocabWords | id（主键）+ packId + term | 导入词条；id = `w-<packId>-<slug(term)>`，保证重导入 id 稳定、复习进度不丢 |
| feedbacks | id（主键）+ essayId + createdAt | AI 批改结果（按 essay 保留一条，重新批改覆盖） |

- 复习进度仍保存在 `vocabProgress`（wordId 主键），因此删除词库包时会按 packId 一并清理其进度。
- 备份 JSON 的 `schemaVersion` 升至 **4**，新增 `vocabPacks`、`vocabWords`、`feedbacks` 数组；导入 v1–v3 旧备份仍兼容（缺省数组按空处理）。
- Dexie 升级通过版本声明自动迁移，无需手写迁移脚本；v3 → v4 仅新增表，不影响既有数据。


## 9. v0.5 / v0.6 数据说明（无新表）

- 背诵模式复用现有表：内置词来自 content/vocabulary.ts，进度仍写 vocabProgress；词库总数 = 内置 148 + 导入词。
- 学习报告不落库：由 attempts、errors、vocabProgress、essays、speakingSessions、drafts 在读取时汇总（lib/report.ts 纯函数）。
- SpeakingSession 新增可选字段：transcript、aiFeedback（含 criteria / suggestions / notices）；旧记录无需迁移。
- 备份 schemaVersion 仍为 4：口语 AI 结果包含在 speakingSessions 内，导入旧备份缺字段时按默认值处理。
- 词形匹配 helper（lib/vocab/inflections.ts）只影响遮词与校验提示，不改变作答判分。
