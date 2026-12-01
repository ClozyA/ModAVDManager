# ModAVD-NuxtUI

在 `internal/ui/ModAVD-NuxtUI` 用 PowerShell 7 运行以下命令。构建使用 Node.js 和 `package.json` 指定的 pnpm。

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

打开 [本地预览](http://127.0.0.1:5177/dev/nuxtui/)。新建实例弹窗只演示校验、取消和提交反馈。

```powershell
pnpm test
```

测试用本机 Microsoft Edge 检查生产静态资源、表单交互、CSP 和外部请求。`pnpm build` 输出到 `../web/dev/nuxtui/`。再编译管理器并以 `--dev` 启动后，可在当前 Go 服务的 `/dev/nuxtui/` 打开同一页面。给 `MODAVD_UI_TEST_URL` 设置该地址即可让测试直接访问 Go 服务。

Vite 将 Nuxt UI 4.13.1 的运行时配色插件替换为静态 CSS，兼容管理器现有的 `style-src 'self'`。升级 Nuxt UI 后运行浏览器测试以核对该配置。

## 功能版 EXE

功能版在原管理器页面加载 Nuxt UI，并将首页的新建、批量删除、设置和活动入口接入现有控制器。原版的实例卡片、表单、任务和 API 继续负责功能。

```powershell
pnpm build:manager
node assemble-manager.mjs '<干净构建副本的 internal\ui\web 目录>'
```

在该构建副本的根目录运行 `pwsh -NoProfile -File build.ps1`。用隔离 AVD 根目录和 `--dev --no-window` 启动生成的 EXE，把 `MODAVD_MANAGER_URL` 设为它的本机服务地址，然后运行 `pnpm test:manager`。该测试使用原管理器的 mock 记录开关机和实例改动。
