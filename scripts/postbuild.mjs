/* eslint-disable no-console */
import { copyFile } from 'node:fs/promises'

// GitHub Pages 等静态托管在刷新深层路由（如 /reading/r-demo-01）时会 404。
// 复制一份 index.html 作为 404.html，让托管方回退到 SPA 入口。
await copyFile('dist/index.html', 'dist/404.html')
console.log('postbuild: dist/404.html created')
