# ModAVD-NuxtUI

面向 [ModAVD/ModAVD#388](https://github.com/ModAVD/ModAVD/issues/388) 的桌面管理器新版前端原型与独立构建工程，基于 **Vue 3 + TypeScript + Nuxt UI v4 + Inspira UI** 实现，提供**普通版（`v1`）**与**液态玻璃版（`v1-glass`）**两种表面材质风格（均支持浅色 / 深色模式与 100% 不透明弹窗）。

在 `internal/ui/ModAVD-NuxtUI` 用 PowerShell 7 运行以下命令（构建使用 Node.js 和 `package.json` 指定的 pnpm）：

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

打开 [本地预览](http://127.0.0.1:5177/dev/nuxtui/)。支持通过 URL 参数控制视图与风格：
- `?design=v1`（普通版）或 `?design=v1-glass`（液态玻璃版）
- `?theme=light` / `?theme=dark`
- `?view=instances` / `diagnostics` / `activity`
- `?mock=1`：在本地开发/静态预览下加载演示数据（生产模式默认 0 假数据，直接读取 Go 后端真实接口）

```powershell
pnpm typecheck
pnpm test
```

`pnpm typecheck` 通过 `vue-tsc --noEmit` 执行严格 TypeScript 类型检查；测试用本机 Microsoft Edge 检查生产静态资源、表单交互、严格 CSP（`style-src 'self'`）和 0 外部请求。`pnpm build` 输出到 `../web/dev/nuxtui/`；以 `--dev` 启动管理器后，可在 Go 服务的 `/dev/nuxtui/` 打开页面。给 `MODAVD_UI_TEST_URL` 设置该地址即可让测试直接访问 Go 服务。

Vite 将 Nuxt UI 4.13.1 的运行时配色插件替换为静态 CSS（`src/static-theme.ts` + `src/theme.css`），兼容管理器现有的 `style-src 'self'`，所有图标内联打包离线可用。

## 独立版 EXE 构建

`pnpm build:standalone` 输出根路径 `/` 资源到 `dist-standalone/`，可直接替换干净构建副本的 `internal/ui/web/`（保留原 `assets/` 图标文件），再在副本根目录运行 `pwsh -NoProfile -File build.ps1` 生成可运行于真实环境的独立版 `ModAVD.exe`（不改动仓库跟踪的 `internal/ui/web/`）。

## 原版页面渐进装配（manager 模式）

```powershell
pnpm build:manager
node assemble-manager.ts '<干净构建副本的 internal\ui\web 目录>'
```

在该构建副本的根目录运行 `pwsh -NoProfile -File build.ps1`，用隔离 AVD 根目录与 `--dev --no-window` 启动后可运行 `pnpm test:manager`。
