# 04 · 题库格式与判分规则

## 1. 题库包结构

一个题库包是一个目录 / ZIP，入口为 `manifest.json`：

```json
{
  "id": "pack-demo-v1",
  "name": "内置示例题库",
  "version": "1.0.0",
  "schemaVersion": 1,
  "license": "CC-BY-4.0",
  "subjects": {
    "reading": 3,
    "listening": 2,
    "writing": 4,
    "speaking": 6,
    "vocab": 200
  },
  "files": {
    "reading": "reading.json",
    "listening": "listening.json",
    "writing": "writing.json",
    "speaking": "speaking.json",
    "vocab": "vocab.csv"
  }
}
```

导入器必须校验：`schemaVersion` ≤ 当前支持版本、`subjects` 计数与文件实际条数一致、题目 `id` 全局唯一、每题必须有可判分的 `answer`。**任一条不通过则整包拒绝，不写入半份数据。**

### 1.1 已实现的导入器（v0.2，单文件 JSON）

上面的多文件 manifest 是长期设计；当前实现先支持**单文件 JSON 包**，逻辑在 `src/lib/content/pack.ts`，UI 在「设置 → 题库」：

> v0.3 状态：单文件包目前只承载 `reading` / `listening` 套题；`vocab` / `writing` / `speaking` 字段是长期设计，导入器暂不读取。词汇模块当前使用内置 36 词（`src/content/vocabulary.ts`）。

```json
{
  "app": "ielts-workbench-pack",
  "schemaVersion": 1,
  "id": "my-pack-v1",
  "name": "我的题库",
  "version": "1.0.0",
  "description": "可选",
  "license": "CC-BY-4.0（可选）",
  "tests": [
    { "test": { "id": "r1", "subject": "reading", "title": "...", "difficulty": 3, "durationSec": 1200, "passage": [], "tags": [] },
      "questions": [ { "id": "r1-q1", "order": 1, "type": "tfng", "prompt": "...", "answer": "true" } ] }
  ]
}
```

- 模板文件：`public/ielts-pack-template.json`；设置页可直接下载。
- 校验规则：`app` 必须等于 `ielts-workbench-pack`；支持版本 1；包 id / 套题 id / 题目 id 均全局唯一；阅读必须有 `passage`，听力必须有 `audio.src`（`tts:<id>` 表示用浏览器合成）与 `transcript`；每题 `answer` 必填；同一包内阅读题号与听力题号都要求 1 起连续。
- 包 id `pack-builtin-v1` 为内置题库保留，导入时会被拒绝。
- 导入成功后题目写入 Dexie v2 的 `tests / listeningTests / questions / listeningQuestions` 表，套题带 `packId`；重新导入同 id 会替换题目内容、**保留已有练习记录与错题**（题目 id 不变时复盘照常可看；指向已删除题目的错题会被自动清理）。
- 删除题库包会连带删除其套题、题目、练习记录与错题（`errors` 无 `testId` 索引，按 `questionId` 清理）。


## 2. 阅读

```json
{
  "id": "r-demo-01",
  "subject": "reading",
  "title": "The Return of the Urban Bee",
  "difficulty": 3,
  "durationSec": 1200,
  "tags": ["environment", "urban"],
  "passage": [
    { "index": 0, "text": "In the last decade, ..." },
    { "index": 1, "text": "..." }
  ],
  "questions": [
    {
      "id": "r-demo-01-q01",
      "order": 1,
      "type": "tfng",
      "prompt": "Urban beekeeping was illegal in the 1990s.",
      "answer": "false",
      "explanation": "第一段说 1990s 已被允许，只是缺乏规范。",
      "evidence": { "paragraphIndex": 0, "quote": "was already permitted, though barely regulated" }
    },
    {
      "id": "r-demo-01-q02",
      "order": 2,
      "type": "mcq",
      "prompt": "What is the main reason for the decline?",
      "options": [
        { "key": "A", "text": "Pesticide use" },
        { "key": "B", "text": "Loss of habitat" },
        { "key": "C", "text": "Climate change" },
        { "key": "D", "text": "Disease" }
      ],
      "answer": "B",
      "explanation": "第二段明确指出 habitat fragmentation 是主因。",
      "evidence": { "paragraphIndex": 1, "quote": "fragmentation, not chemicals, is the dominant driver" }
    },
    {
      "id": "r-demo-01-q03",
      "order": 3,
      "type": "gapfill",
      "prompt": "The group monitors hives using ______ sensors.",
      "answer": "temperature",
      "acceptable": ["temperature", "thermal"],
      "explanation": "原文 'thermal sensors'，题目中 temperature 与 thermal 同义。"
    }
  ]
}
```

## 3. 听力

```json
{
  "id": "l-demo-01",
  "subject": "listening",
  "title": "Section 1 · Booking a Cycling Tour",
  "difficulty": 2,
  "durationSec": 1800,
  "audio": {
    "src": "tts:l-demo-01.transcript",
    "transcript": [
      { "speaker": "AGENT", "text": "Good morning, Riverside Cycling." },
      { "speaker": "CUSTOMER", "text": "Hi, I'd like to book a tour for four people." }
    ]
  },
  "questions": [
    {
      "id": "l-demo-01-q01",
      "order": 1,
      "type": "gapfill",
      "prompt": "Number of people: ______",
      "answer": "4",
      "acceptable": ["4", "four"],
      "audioStart": 2,
      "audioEnd": 6
    }
  ]
}
```

`audio.src` 支持两种来源：

| 前缀 | 含义 |
|---|---|
| `tts:` | 用浏览器 SpeechSynthesis 逐句朗读 `transcript`，零素材、可离线。用于内置示例 |
| 相对路径 / URL | 真实音频文件，用于用户导入的套题 |

## 4. 写作 / 口语

```json
{
  "prompts": [
    {
      "id": "w-t2-01",
      "task": 2,
      "topic": "environment",
      "prompt": "Some people believe individuals can do little to improve the environment...",
      "minWords": 250,
      "suggestedMinutes": 40,
      "modelEssay": "…",
      "usefulLanguage": [
        { "type": "linking", "items": ["while it is true that", "a more effective approach would be"] },
        { "type": "lexis", "items": ["carbon footprint", "collective action"] }
      ],
      "outline": ["立场", "让步段", "主论点 1", "主论点 2", "结论"]
    }
  ]
}
```

口语题目额外带 `part`（1/2/3）、`cueCard`（Part 2 的四条提示）、`prepSec`（1 min）、`speakSec`（2 min）、`followUps`（Part 3 追问）。

## 5. 判分规则

### 5.1 通用归一化（`normalizeAnswer`）

```
1. 去首尾空白
2. 全角转半角，统一弯引号
3. 转小写
4. 合并连续空格
5. 去掉句末标点，保留词内 - 和 '（well-known、don't）
```

### 5.2 各题型判定

| 题型 | 判定 |
|---|---|
| `tfng` | 归一后映射：true/t/yes/y → true；false/f/no/n → false；not given/ng/notgiven/nil → notgiven |
| `mcq` | 归一后与 `answer` 严格相等 |
| `matching` | 同 `mcq`，`answer` 为选项 key |
| `heading` | 同 `mcq` |
| `gapfill` | 归一后 ∈ `{answer} ∪ acceptable`；不做自动同义词联想，同义必须在 `acceptable` 里显式声明 |

**拼写容错**：长度 > 5 且编辑距离 = 1 时，判错但在复盘页标注"疑似拼写错误：你写的是 `temprature`"。雅思拼写错误算错，不悄悄给分。

**每题 1 分，无部分分。**

### 5.3 分数换算

`lib/scoring/bands.ts` 内置下表，允许在设置中被覆盖（不同来源的换算表略有差异）。

**Listening（40 题）**

| 原始分 | Band | 原始分 | Band |
|---|---|---|---|
| 39–40 | 9.0 | 23–25 | 6.0 |
| 37–38 | 8.5 | 18–22 | 5.5 |
| 35–36 | 8.0 | 16–17 | 5.0 |
| 32–34 | 7.5 | 13–15 | 4.5 |
| 30–31 | 7.0 | 11–12 | 4.0 |
| 26–29 | 6.5 | ≤10 | 3.5 及以下 |

**Reading (Academic)（40 题）**

| 原始分 | Band | 原始分 | Band |
|---|---|---|---|
| 39–40 | 9.0 | 23–26 | 6.0 |
| 37–38 | 8.5 | 19–22 | 5.5 |
| 35–36 | 8.0 | 15–18 | 5.0 |
| 33–34 | 7.5 | 13–14 | 4.5 |
| 30–32 | 7.0 | 10–12 | 4.0 |
| 27–29 | 6.5 | ≤9 | 3.5 及以下 |

**写作 / 口语**：四项评分各 0–9，按 0.5 取整，总分 = 四项平均后按官方规则进位到 0.5。

**总分**：四科平均，按官方规则四舍五入到最近的 0.5（`.25 → .5`，`.75 → 下一个整数`）。

## 6. 内置示例题库的内容清单

| 类型 | 数量 | 说明 |
|---|---|---|
| 阅读 | 3 篇 | 每篇 600–800 词，配 13 题，覆盖 TFNG / MCQ / Matching / Gapfill |
| 听力 | 2 套 | Section 1（生活场景）+ Section 4（学术讲座），各 10 题，用 TTS 朗读 |
| 写作 | 4 题 | Task 1 ×1（图表描述）、Task 2 ×3，各配范文与表达库 |
| 口语 | 6 题 | Part 1 ×2、Part 2 ×2（含 cue card）、Part 3 ×2 |
| 词汇 | 200 词 | 雅思高频 + 同义替换，含例句与音标 |

全部为原创内容，随仓库以 CC-BY-4.0 分发。

## 8. 词库包格式（v0.4）

词库包与雅思题库包**完全独立**：题库用于阅读/听力练习，词库只进入词汇 SRS 队列。

### 8.1 JSON 格式

```json
{
  "app": "ielts-workbench-vocab",
  "id": "pack-my-vocab",
  "name": "我的雅思核心词",
  "version": "1.0.0",
  "description": "可选",
  "words": [
    {
      "term": "serendipity",
      "meaning": "意外发现美好事物的运气",
      "phonetic": "/ˌserənˈdɪpəti/",
      "pos": "n.",
      "example": "Meeting her was pure serendipity.",
      "exampleCn": "遇见她纯属意外之喜。",
      "synonyms": ["chance"],
      "tags": ["环境"]
    }
  ]
}
```

- `app` 必须为 `ielts-workbench-vocab`；`id` 只允许字母、数字、`-`、`_`；单个包最多 2000 词。
- `term`、`meaning` 必填；其余字段可选。包内重复词条会给出警告并去重。
- 词条 id 由词库 id + 规范化 term 生成，因此**同 id 重新导入只更新内容，不丢复习进度**。

### 8.2 CSV 格式

首行为表头，支持字段：`term,meaning,phonetic,pos,example,exampleCn,synonyms,tags`（大小写不敏感，常见中文表头如「单词/释义/例句/例句翻译/近义词/标签」也可识别）。支持 BOM、引号包裹与字段内逗号；`synonyms` / `tags` 用 `|` 或 `;` 分隔。
