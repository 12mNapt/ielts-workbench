# IELTS Workbench · 雅思学习工作台

一个**完全本地运行**的雅思备考工作台：做一篇阅读或一套听力、限时交卷、立刻看到 Band、把每道错题连同错因一起收进错题本，还可以导入自己整理的 JSON 题库包。
不需要注册、不需要联网、数据只存在你自己的浏览器里（IndexedDB），换设备靠一个 JSON 文件搬走。

> Local-first · 离线可用 · 无账号 · 一键备份

![今日页](docs/screenshots/dashboard.png)
![阅读练习](docs/screenshots/practice.png)
![复盘](docs/screenshots/review.png)
![错题本](docs/screenshots/errors.png)

## 当前状态：v0.2 · 阅读 + 听力双闭环

已实现并经过端到端验证的完整链路：

**选题源 → 限时作答 → 自动判分 → 复盘定位 → 错题入本 → 标错因 → 今日页统计**

| 模块 | 内容 |
|---|---|
| 今日 | 累计练习、平均正确率、最好 Band、待攻克错题、最近练习记录（按科目跳转对应复盘） |
| 阅读 | 两篇内置原创学术阅读（各 13 题，20 分钟），分栏阅读器 + 倒计时 + 已答进度 |
| 听力 | 两套内置原创听力（各 10 题），浏览器 TTS 英式朗读；0.85/1/1.15 倍速、播放/暂停、上句/下句、逐句高亮、展开原文点句精听；倒计时自动交卷 |
| 判分 | 判断题（含 NG/N、YES/NO 别名）、单选题、填空题（大小写/空格/全角/acceptable 容错），阅读与听力按官方口径分别换算 Band |
| 复盘 | Band / 正确率摘要、逐题「我的答案 vs 正确答案」、中文解析、可展开原文依据并高亮原句；听力显示时间戳并支持「听这句」；拼写近似提示 |
| 错题本 | 自动收录答错题（含听力，带科目标记），5 类错因标注、备注、标记已攻克、按错因分布统计 |
| 题库 | 设置页导入 / 导出 / 删除 JSON 题库包；内置模板 `public/ielts-pack-template.json`；重新导入同 id 即更新，不动既有练习记录 |
| 设置 | 本机数据用量、导出/导入 JSON 备份、题库包管理、清空数据 |

规划中（页面与数据模型已设计，见 `docs/`）：词汇 SRS、写作（rubric 自评 + 可选 AI 批改）、口语（录音回放）、完整模考、40 题整卷换算。

## 快速开始

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # 产物在 dist/，可部署到任意静态托管
npm run preview  # 本地预览构建产物
npm run test     # 判分 + 题库校验单元测试（vitest，29 例）
```

首次打开会自动加载内置原创示例题库（阅读 2 套 + 听力 2 套），直接就能走完整个流程。

## 导入自定义题库

1. 打开「设置 → 题库」；
2. 下载模板（或直接改 `public/ielts-pack-template.json`），按格式整理题目；
3. 点「导入题库包」选择 JSON 文件；
4. 导入成功后即可在「阅读 / 听力」列表里看到新套题；同 id 再次导入会覆盖更新。

格式说明见 [题库格式](docs/04-content-schema.md)。内置题库 id（`pack-builtin-v1`）不允许被覆盖。

## 技术栈

React 19 · TypeScript · Vite · Tailwind CSS 4 · Dexie (IndexedDB) · TanStack Router · Vitest

## 目录结构

```
src/
├─ app/                 # 外壳：路由、侧边导航、图标
├─ content/             # 内置题库（原创示例，TypeScript 常量；阅读 + 听力）
├─ features/            # 按页面组织：dashboard / reading / listening / errors / settings / practice / review
├─ lib/
│  ├─ db/               # Dexie schema + repository（所有读写都走这里）
│  ├─ content/          # 题库包解析与校验（pack.ts）
│  ├─ scoring/          # 答案归一化、判分、Band 换算（含单元测试）
│  └─ format.ts         # 时间/百分比格式化
└─ index.css            # 设计变量（纸感配色、版心、字号）
```

关键约定：**页面组件不直接碰 Dexie**，统一经由 `src/lib/db/repository.ts`；判分与题库校验是纯函数，方便单测和日后接 AI 批改。

## 数据与判分

- 所有数据存于浏览器 IndexedDB（库名 `ielts-workbench`），删浏览器数据即清空，请定期在「设置」导出备份。
- 填空题比较会做 NFKC、大小写、连续空格、尾部标点归一，并支持每题 `acceptable` 多答案；**不做同义词联想**，拼写近似只提示不判对。
- 判断题兼容 `T / F / NG / N / NOT GIVEN / YES / NO` 等常见写法。
- Band 换算采用阅读/听力 40 题制标准表，题量不足 40 时按原始分直接落表（内置阅读 13 题、听力 10 题，故 Band 偏低属正常，正式卷请导入 40 题套题）。
- 听力音频由浏览器 SpeechSynthesis 合成，不同系统音色略有差异，但完全离线；导入套题也可以填真实音频地址。

## 部署到 GitHub Pages

仓库已带工作流 `.github/workflows/deploy.yml`：推送到 `main` 后自动构建并发布。

1. 在 GitHub 新建仓库并推送（见下）；
2. 仓库 **Settings → Pages → Build and deployment → Source** 选 **GitHub Actions**；
3. 工作流会自动把 `VITE_BASE` 设为 `/<仓库名>/`，并生成 `404.html` 兜底深层路由刷新；
4. 首次部署完成后访问 `https://<用户名>.github.io/<仓库名>/`。

本地验证 Pages 子路径构建：

```bash
VITE_BASE=/ielts-workbench/ npm run build && npm run preview
```

## 推送到 GitHub

```bash
git init
git add .
git commit -m "feat: 雅思学习工作台 v0.2（阅读 + 听力闭环，题库导入）"
git branch -M main
git remote add origin https://github.com/<用户名>/<仓库名>.git
git push -u origin main
```

## 文档

| 文档 | 内容 |
|---|---|
| [需求分析](docs/01-requirements.md) | 用户、场景、痛点、设计原则、范围、验收标准 |
| [页面结构](docs/02-pages.md) | 导航、路由表、每页信息架构与交互、快捷键 |
| [数据模型](docs/03-data-model.md) | 实体、字段、IndexedDB 表与索引、迁移策略 |
| [题库格式](docs/04-content-schema.md) | 题库包 schema、导入校验规则、判分规则、分数换算表 |
| [技术架构](docs/05-architecture.md) | 目录结构、分层、核心算法、AI 集成、部署 |

## 路线图

- [x] M0 需求与架构设计
- [x] M0 脚手架 + 数据层 + AppShell
- [x] M1 阅读练习与判分 + 错题本 + 今日页统计
- [x] M2a 听力练习（TTS / 变速 / 逐句精听 / 复盘）
- [x] M4a 题库导入器（JSON 包 + 模板 + 导出 + 删除）
- [ ] M2b 词汇 SRS
- [ ] M3 写作 / 口语 + 模考
- [ ] M4b 更多原创套题、40 题整卷换算
- [ ] M5 Pages 正式上线（工作流已就绪）

## 版权与免责

仓库内置的文章、题目、解析**均为本项目原创示例内容**，仅用于演示数据格式与流程。
剑桥雅思真题、官方题库与音频等受版权保护的材料**不随仓库分发**，请自行导入合法获得的材料。
导入功能只提供格式解析能力，不对导入内容的合法性作任何背书。

## License

MIT
