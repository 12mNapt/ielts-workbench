# IELTS Workbench · 雅思学习工作台

本地优先的雅思备考工作台：**阅读、听力、词汇、写作、口语**五个模块 + 错题本 + 学习报告。做练习、限时交卷、看 Band、复盘定位，数据只存本机浏览器（IndexedDB）；无账号、无服务器，可选自带 Key 的 AI 批改。

> **在线使用**：<https://12mnapt.github.io/ielts-workbench/> · [GitHub 仓库](https://github.com/12mNapt/ielts-workbench)
> **Windows 安装包**：[Releases](https://github.com/12mNapt/ielts-workbench/releases/latest) 下载 `IELTS.Workbench_0.9.1_x64-setup.exe`
> 浏览器打开即用，Edge/Chrome 可「安装到电脑」，断网也能继续练习。

![今日页与学习报告](docs/screenshots/dashboard-report.png)
![词汇与背诵模式](docs/screenshots/vocab-spelling.png)
![写作 AI 批改](docs/screenshots/writing-ai.png)

## 功能

| 模块 | 说明 |
|---|---|
| 今日 | 练习量、正确率、最好 Band、待攻克错题、最近练习、7 天学习报告与建议 |
| 阅读 / 听力 | 内置原创套题；分栏阅读器、倒计时、已答进度；听力走浏览器 TTS，支持变速、逐句高亮与精听 |
| 词汇 | 内置 148 词 / 7 主题；六档 SRS（4h→15d）复习、翻卡自评、**盲拼背诵模式**、前缀搜索；支持导入自定义词库 |
| 写作 | 6 道内置题；计时、字数统计、自动草稿、四项 rubric 自评；可选 **AI 批改**（结构化分数 + 逐句修改建议） |
| 口语 | 16 个话题；分 Part 计时（P2 含 1 分钟准备 + 2 分钟作答）、录音回放、四项自评；可选 **AI 评分**（转写后按内容评分，配置音频模型可加评分） |
| 复盘 / 错题本 | Band 摘要、逐题对照、中文解析与原文高亮；错题自动收集，支持错因标注、备注、已攻克 |
| 应用形态 | 可安装 PWA，离线缓存；新版本就绪时提示更新；Windows 桌面安装包（Tauri 2，GitHub Releases 分发） |

## 快速开始

要求 **Node.js ≥ 20**。无需环境变量或密钥。

```bash
git clone https://github.com/12mNapt/ielts-workbench.git
cd ielts-workbench
npm ci
npm run dev        # http://localhost:5173
```

首次打开自动写入内置数据，可直接开始做题。全部功能离线可用（AI 批改除外）。

## 安装到电脑（PWA）

1. 用 Edge/Chrome 打开 <https://12mnapt.github.io/ielts-workbench/>；
2. 点地址栏的**安装**图标（或菜单 → 应用 → 安装此站点）；
3. 从开始菜单独立启动，断网可用。数据存在浏览器 Profile 的 IndexedDB 中，**卸载应用不会删除数据**，但「清除浏览数据」会——请定期备份。

## 下载 Windows 安装包

从 [Releases](https://github.com/12mNapt/ielts-workbench/releases/latest) 下载 `IELTS.Workbench_0.9.1_x64-setup.exe`（约 1.8 MB，SHA256 见 Release 页）。

- 要求：Windows 10 1809+ / Windows 11，x64；依赖系统 WebView2 Runtime（Win11 自带；Win10 若缺失，安装器会引导安装）。
- 安装：双击运行 → 若首次被 SmartScreen 拦截，点「更多信息 → 仍要运行」→ 按向导完成。安装到当前用户，无需管理员权限。
- 安装后从开始菜单启动，独立窗口运行，功能与在线版一致，断网可用。
- **桌面版与浏览器版数据相互独立**（各自本地 IndexedDB）：两端迁移用 设置 →「备份与恢复」导出/导入 JSON。
- 安装包未做代码签名，SmartScreen 提示属预期；后续成熟再补签名证书。

## 内置内容

| 内容 | 数量 |
|---|---|
| 阅读 / 听力 | 2 套 × 13 题 / 2 套 × 10 题（TTS） |
| 词汇 | 148 词 / 7 主题 |
| 写作 / 口语 | 6 道 / 16 个话题 |
| 模板 | `public/ielts-pack-template.json`、`public/vocab-pack-template.{json,csv}` |

## AI 批改（可选）

设置 →「AI 批改 · 写作与口语」。不配置也能完整使用；失败自动回落自评并显示原因。

| 预设 | 协议 | 默认模型 |
|---|---|---|
| OpenAI | OpenAI | `gpt-5.2` |
| Anthropic | Messages | `claude-opus-4-5` |
| Gemini | generateContent | `gemini-3-pro-preview` |
| DeepSeek | OpenAI 兼容 | `deepseek-v4-pro` |
| Kimi | OpenAI 兼容 | `kimi-k2.6` |
| Qwen | OpenAI 兼容 | `qwen3.7-max` |
| 智谱 GLM | OpenAI 兼容 | `glm-5.4` |
| MiniMax | OpenAI 兼容 | `MiniMax-M3` |
| OpenRouter | OpenAI 兼容 | `openai/gpt-5.2` |
| 自定义 | 三选一 | 手填任意中转站 / 自部署端点 |

- Base URL、协议、模型名、单价均可改；**保存前可「测试连接」**，显示模型名、token 用量与预估费用；
- 可调推理强度（无/低/中/高/自定义思考预算），按协议真实映射；可保存多套配置随时切换；
- Key 只存本机 IndexedDB，音频仅内存中转；浏览器直连接口需支持 CORS；
- 批改 prompt 按雅思官方四项标准编写，输出结构化 JSON。

## 导入自定义内容

- **题库**：设置 → 题库 → 下载模板 → 导入 JSON；同 id 重新导入保留练习记录与错题。
- **词库**：设置 → 词库 → 下载 JSON/CSV 模板 → 导入；自动进入 SRS 与背诵队列，复习进度保留。

格式见 [内容格式](docs/04-content-schema.md)。

## 数据与备份

- 数据存于 IndexedDB（库名 `ielts-workbench`）；在设置里**导出 JSON 备份**即可迁移或备份；
- 判分：填空题做归一化并支持多答案，判断题兼容 `T/F/NG/YES/NO` 等写法；Band 按 40 题制换算表（题量不足按原始分落表）；
- 写作/口语为 rubric 自评换算，AI 分数仅供参考；
- 备份当前 `schemaVersion: 4`，兼容导入旧版。

## 部署与更新

已上线：**<https://12mnapt.github.io/ielts-workbench/>**。推送到 `main` 后，GitHub Actions 自动构建并发布（自动处理 Pages 子路径与 `404.html` 兜底）。本地验证：`VITE_BASE=/ielts-workbench/ npm run build && npm run preview`。

```bash
npm run dev       # 开发
npm run build     # 构建 dist/
npm run test      # 单测（105 例）
```

## 文档

| 文档 | 内容 |
|---|---|
| [需求分析](docs/01-requirements.md) | 场景、范围、设计原则、验收 |
| [页面结构](docs/02-pages.md) | 导航、路由、页面交互 |
| [数据模型](docs/03-data-model.md) | 实体、表与索引、迁移 |
| [内容格式](docs/04-content-schema.md) | 题库/词库 schema、判分与换算 |
| [技术架构](docs/05-architecture.md) | 分层、核心算法、AI 集成 |
| [桌面路线](docs/06-desktop-plan.md) | PWA 现状、Tauri 2 方案 |

## 技术栈

React 19 · TypeScript · Vite · Tailwind CSS 4 · Dexie (IndexedDB) · TanStack Router · Vitest · vite-plugin-pwa

## 路线图

- [x] 阅读 / 听力闭环、词汇 SRS 与背诵、写作/口语自评、错题本、学习报告
- [x] 题库/词库导入、十家 AI 预设与三协议适配、多配置与成本估算
- [x] 可安装 PWA、GitHub Pages 上线
- [x] Tauri 2 Windows 桌面版，GitHub Releases 分发安装包
- [ ] 40 题整卷模式、更多原创套题
- [ ] 桌面版系统凭据库存 Key、自动更新器、代码签名

## 说明

内置题库、词库与范文均为本项目原创，仅用于练习流程演示；Band 换算为通行参考表，不等同官方评分。正式备考请使用官方授权材料。

## License

代码以 MIT 协议开源（见 [LICENSE](LICENSE)）；内置内容版权归本项目所有。
