# 桌面应用路线（PWA → Tauri）

## 1. 决策记录（2026-12-11）

| 问题 | 决定 |
|---|---|
| 先支持哪个平台 | **只做 Windows**；其他平台等应用相对成熟后再评估 |
| 安装包怎么分发 | **GitHub Releases**，用户自行下载安装包 |
| AI Key 存哪里 | **系统凭据库**（Windows Credential Manager），不再明文放 IndexedDB |
| 技术路线 | **先 PWA（已落地），后续再上 Tauri 2** |

不在本阶段考虑：移动端、应用商店上架、账号与云同步、代码签名证书（先接受 SmartScreen 提示，成熟后再买）。

## 2. 为什么先 PWA

工作台是纯前端 SPA（React + Vite）＋ IndexedDB，天生适合先做 PWA：

- 零安装包、零签名、零额外分发渠道，GitHub Pages 直接可用；
- 安装后是独立窗口、开始菜单入口，体验接近桌面应用；
- Service Worker 预缓存全部资源，断网可完整做题；
- 未来 Tauri 复用同一份 `dist/`，PWA 阶段的成果不浪费。

PWA 的边界：数据仍在该浏览器 Profile 的 IndexedDB 里；卸载浏览器数据会清空，需要靠「设置 → 备份」导出；没有系统级文件关联/开机自启/自动更新器（刷新页面即更新）。

## 3. PWA 现状（v0.9 已实现）

- 依赖：`vite-plugin-pwa`（generateSW 模式，`registerType: 'autoUpdate'`）。
- 产物：`dist/manifest.webmanifest`、`dist/sw.js`、`dist/workbox-*.js`；构建时预缓存 13 个入口（约 727 KiB）。
- Manifest：`standalone`、`start_url/scope` 用相对 `.`，因此 GitHub Pages 子路径 `/ielts-workbench/` 下同样正确；`theme_color #1f6f5c`、`background_color #f7f5f0`，图标 192/512 + maskable。
- 图标：`public/icon.svg` 源文件，`public/icons/icon-{32,180,192,512}.png` 由 headless Edge 渲染生成。
- 更新策略：`skipWaiting + clientsClaim`，新版在下次进入时接管；`cleanupOutdatedCaches` 清理旧缓存。
- 安装入口：设置 → 关于 → 「安装到电脑」（监听 `beforeinstallprompt`，不满足条件时给出地址栏安装说明）；已安装窗口内显示「当前已在应用窗口中运行」。
- 无障碍/兜底：`index.html` 带 `theme-color`、`apple-touch-icon`、`icon.svg` favicon；深层路由仍由 `404.html` 兜底。

### 验证结果

- 单测 105/105 通过；`npm run build` 通过。
- PWA 探针 9/9：页面渲染、manifest 识别与解析、`Page.getInstallabilityErrors` 为空、SW 注册并控制页面、刷新、**断网后刷新仍完整渲染**。
- GitHub Pages 子路径探针 8/8：首页、manifest 链接、assets 路径、`sw.js`、`manifest` 的 `start_url/scope`、图标相对路径、图标可访问。

## 4. Tauri 2 目标方案（下一步）

### 4.1 总体结构

```
src/                     # 现有前端，几乎不改
src-tauri/
├─ tauri.conf.json       # 应用标识、窗口、更新器、打包配置
├─ capabilities/         # 权限（HTTP、对话、单实例等）
├─ Cargo.toml
└─ src/
   ├─ lib.rs             # 启动、协议回退、单实例、窗口
   ├─ ai.rs              # AI 代理命令：三协议请求 + Key 读取（系统凭据库）
   ├─ keychain.rs        # Windows Credential Manager 读写
   └─ main.rs
```

- WebView 使用系统 **WebView2**（Windows 10/11 通常已随 Edge 安装；缺失时安装器引导安装 Evergreen Runtime）。
- 前端沿用现有构建产物，`vite build` 输出进 `src-tauri/frontend`。
- 目标安装包：**MSI / NSIS（per-user，无需管理员）**，体积约 5–15 MB。

### 4.2 必须处理的技术点

1. **路由与协议**：Tauri 用 `app://` 自定义协议，需把「非静态资源请求」统一回退到 `index.html`，保证 `/reading/xxx` 刷新可用；否则 TanStack Router 的 history 路由会 404。
2. **AI 请求与 Key**：
   - 新增 Rust 命令 `ai_request(kind, payload)`，按 `provider.protocol`（openai / anthropic / gemini）在 Rust 侧发请求，绕开 WebView 的 CORS 限制；
   - Key 存 Windows Credential Manager（`keyring` crate），前端永不落盘明文；设置页只显示「已保存/未保存」与掩码；
   - 迁移：首次启动若 IndexedDB 里有旧 Key，提示「迁移到系统凭据库」并删除明文记录；不迁移也能继续用浏览器版。
   - 失败语义保持现有中文错误映射（401/403/429/5xx/CORS/超时）。
3. **听力 TTS**：WebView2 的 `speechSynthesis` 一般可用，但必须实测离线音色。兜底：预生成音频文件（Edge TTS / Piper）放 `public/audio/`，题库继续用现有的真实音频 `src` 字段。
4. **口语录音**：WebView2 支持 `MediaRecorder` + 麦克风，但需要处理权限弹窗与首次拒绝后的引导；录音只在内存回放，不上传。
5. **数据目录**：桌面版 IndexedDB 位于应用数据目录（如 `%APPDATA%/com.ielts.workbench/WebView2`）；与浏览器版互相独立，用现有 JSON 备份在两端之间搬家。
6. **自动更新**：`tauri-plugin-updater` + GitHub Releases 的 `latest.json`；更新器签名密钥用 `tauri signer generate` 生成，私钥只放 GitHub Secrets。
7. **单实例与窗口**：`tauri-plugin-single-instance`，二次启动聚焦已有窗口；记忆窗口尺寸。
8. **打包**：GitHub Actions `windows-latest` 矩阵：安装 Rust、Node、WebView2 bootstrapper；`tauri build` → 上传 `.msi`/`.exe` 到 Release。

### 4.3 建议排期（Windows-first）

| 阶段 | 内容 | 预估 |
|---|---|---|
| M8.1 | Tauri 壳跑通：窗口、`app://` 回退、路由刷新、打包本地产物 | 1 天 |
| M8.2 | 系统能力验证：TTS 音色/离线、麦克风录音、文件导入导出 | 1 天 |
| M8.3 | AI 代理 + 系统凭据库 + 设置页适配（Key 掩码/迁移提示） | 1–2 天 |
| M8.4 | GitHub Actions 出包、updater 清单、README 安装说明 | 1 天 |

### 4.4 验收清单

- [ ] 安装后从开始菜单启动，独立窗口，无浏览器地址栏
- [ ] 深层路由（如 `/reading/r-...`）刷新、直接打开都正常
- [ ] 断网可完成阅读/听力/词汇/写作自评/口语自评/备份
- [ ] 听力 TTS 在目标 Windows 版本有可用英文音色；无音色时回落预生成音频
- [ ] 口语可录音、回放、AI 评分（转写走 Rust 代理）
- [ ] AI Key 只存在 Windows 凭据库；卸载后凭据可清理
- [ ] 设置页「测试连接」显示模型与 token/费用
- [ ] 旧浏览器数据通过 JSON 备份导入桌面版成功
- [ ] Release 页可下载 `.exe/.msi`，updater 能检测到新版本

## 5. 风险与兜底

| 风险 | 兜底 |
|---|---|
| 用户机器缺 WebView2 | 安装器检测并引导安装 Evergreen Runtime |
| WebView2 无离线英文音色 | 预生成音频文件随包分发，题库用真实音频地址 |
| 未签名安装包触发 SmartScreen | README 说明「更多信息 → 仍要运行」；成熟后买 OV 证书 |
| Rust 工具链与 CI 成本 | 只做 Windows 单平台矩阵；本地开发仍用 `npm run dev` |
| Key 迁移丢失 | 迁移前提示先导出备份；Key 本身可重新填写 |
| 桌面/浏览器数据不一致 | 明确「两端独立」，用备份文件迁移 |

## 6. 发布状态（2026-12-12，v0.9.1）

已完成从 PWA 到 Windows 桌面安装包的第一阶段，走 GitHub Actions 免本机 Rust 构建：

| 项 | 内容 |
|---|---|
| 壳 | Tauri 2（`src-tauri/`），`frontendDist: ../dist`，窗口 1280×860 / 最小 1024×700 |
| 路由 | Tauri 环境检测 `__TAURI_INTERNALS__`，自动切 `createHashHistory`；PWA 仍用 history 路由 |
| SW | Tauri 下跳过 Service Worker 注册（自定义协议不支持），PWA 保持 |
| 出包 | `.github/workflows/release-windows.yml`，tag `v*` 触发 `tauri-action` 生成 NSIS |
| 产物 | `IELTS.Workbench_0.9.1_x64-setup.exe`，1,817,094 bytes，SHA256 `2B15EE6E…C54`，发布在 Releases |
| 数据 | 桌面版自带独立 IndexedDB（WebView2 Profile），与浏览器版互不影响，用备份 JSON 迁移 |
| 已知限制 | 安装包未签名，SmartScreen 首次运行需「更多信息 → 仍要运行」 |

本地验证边界：CI 构建成功、安装包结构与二进制元数据（ProductVersion 0.9.1）已核对；当前较新的 Windows 构建机在无交互会话下被 SmartScreen 挂起，装包/首启的自动化点验需在有桌面交互的机器上补做。下一步优先级：系统凭据库存 Key（M8.3）→ 自动更新器 → 代码签名。
