import { computed, reactive } from 'vue'

async function apiJson(method, url, body) {
  const init = { method, credentials: 'same-origin', cache: 'no-store', headers: {} }
  if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json'
    init.body = JSON.stringify(body)
  }
  const res = await fetch(url, init)
  if (!res.ok) {
    let msg = `HTTP ${res.status}`
    try {
      const err = await res.json()
      if (err?.error?.message) msg = err.error.message
    } catch { /* ignore */ }
    throw new Error(msg)
  }
  const ct = res.headers.get('Content-Type') || ''
  return ct.includes('json') ? res.json() : res.text()
}

function mapInstance(raw, existingShot = '', existingProxyMark = null) {
  const cfg = raw.config || {}
  const ds = raw.data_space || {}
  const totalGb = ds.total_bytes ? +(ds.total_bytes / 2 ** 30).toFixed(1) : (cfg.data_partition_gb || 256)
  const hostGb = ds.host_bytes ? +(ds.host_bytes / 2 ** 30).toFixed(1) : 0
  const freeGb = ds.free_bytes ? +(ds.free_bytes / 2 ** 30).toFixed(1) : Math.max(0, +(totalGb - hostGb).toFixed(1))
  const startedMs = raw.started_at ? Date.parse(raw.started_at) : 0
  const uptimeMin = raw.status === 'online' && startedMs > 0 ? Math.max(1, (Date.now() - startedMs) / 60000) : 0
  const proxy = raw.app_proxy
  const port = raw.ports?.adb || Number((raw.adb_address || '').split(':')[1]) || (20001 + raw.index * 10)
  const proxyHealth = existingProxyMark
    ? (existingProxyMark.tone === 'err' ? 'err' : 'ok')
    : (proxy?.enabled ? 'ok' : 'off')
  const proxySummary = existingProxyMark?.text
    || (proxy?.enabled ? `已启用 · ${proxy.apps || 0} 个应用 → ${proxy.server || ''}` : '')
  return {
    index: raw.index,
    name: raw.name || `mas_${raw.index}`,
    title: raw.title || raw.name || `mas_${raw.index}`,
    gameTag: '',
    scene: '',
    sceneHud: '',
    status: raw.busy === 'starting' ? 'starting' : (raw.status || 'offline'),
    headless: false,
    diagMode: !!cfg.diagnostics,
    bootProgress: raw.status === 'starting' || raw.busy === 'starting' ? 45 : 0,
    bootStep: raw.busy === 'starting' ? '正在启动模拟器…' : '',
    uptimeMin,
    pid: raw.pid || 0,
    serial: raw.serial || `emulator-${20000 + raw.index * 10}`,
    adb: raw.adb_address || `127.0.0.1:${port}`,
    adbPort: port,
    grpcPort: raw.ports?.grpc || (20002 + raw.index * 10),
    shmReady: !!raw.screencap?.shm_ready,
    shotUrl: existingShot,
    config: {
      memoryMb: cfg.memory_mb || 6144,
      cpu: cfg.cpu || 6,
      fps: cfg.fps || 60,
      resolution: cfg.resolution || 720,
      width: cfg.width || (cfg.resolution === 1080 ? 1920 : 1280),
      height: cfg.height || (cfg.resolution === 1080 ? 1080 : 720),
      dpiSetting: cfg.dpi_setting || 0,
      orientation: cfg.orientation || 'landscape',
      diskMode: cfg.data_disk_mode || 'auto',
      diskGb: cfg.data_partition_gb || 256,
      appKeepalive: !!cfg.app_keepalive,
      sound: cfg.sound === true ? 'always' : (typeof cfg.sound === 'string' ? cfg.sound : 'off'),
    },
    renderer: raw.renderer || '',
    bridge: raw.bridge || '',
    playStore: !!raw.play_store,
    gles32: !!raw.gles32,
    proxy: {
      enabled: !!proxy?.enabled,
      server: proxy?.server || '',
      apps: Array.isArray(proxy?.apps) ? proxy.apps : (proxy?.apps ? Array(proxy.apps).fill('app') : []),
      health: proxyHealth,
      summary: proxySummary,
    },
    disk: {
      usedGb: hostGb,
      freeGb,
      totalGb,
      low: !!ds.low || ds.state === 'low' || ds.state === 'host_low',
      warning: ds.message || '',
    },
  }
}

function demoFixture() {
  return {
    root: 'X:\\ModAVD',
    version: '0.44.1',
    buildId: '0.44.0',
    adbPort: 20050,
    hostFreeGb: 412.6,
    vulkanSummary: '可用显卡：NVIDIA GeForce RTX 3060',
    diskCheckSummary: '实例所在盘 E:\\ 剩余 412.6 GB',
    instances: [
      {
        index: 0, name: 'mas_0', title: '明日方舟 · 主号', gameTag: 'Arknights', scene: 'arknights',
        status: 'online', headless: false, diagMode: false, uptimeMin: 133, pid: 9012,
        serial: 'emulator-20000', adb: '127.0.0.1:20001', adbPort: 20001, grpcPort: 20002,
        shmReady: true, shotUrl: '',
        config: { memoryMb: 6144, cpu: 6, fps: 60, resolution: 720, width: 1280, height: 720, dpiSetting: 0, orientation: 'landscape', diskMode: 'auto', diskGb: 256, appKeepalive: true, sound: 'off' },
        renderer: 'NVIDIA GeForce RTX 3060 · OpenGL ES 3.0', bridge: 'installed', playStore: true, gles32: false,
        proxy: { enabled: true, server: 'socks5://10.0.2.2:7890', apps: ['com.hypergryph.arknights', 'com.google.android.gms'], health: 'ok', summary: '已生效 · 2 个应用 → socks5://10.0.2.2:7890' },
        disk: { usedGb: 24.8, freeGb: 231.2, totalGb: 256, low: false, warning: '' },
      },
      {
        index: 1, name: 'mas_1', title: 'NIKKE · 竖屏日常', gameTag: 'Portrait Game', scene: 'portrait_game',
        status: 'online', headless: false, diagMode: false, uptimeMin: 58, pid: 10384,
        serial: 'emulator-20010', adb: '127.0.0.1:20011', adbPort: 20011, grpcPort: 20012,
        shmReady: true, shotUrl: '',
        config: { memoryMb: 6144, cpu: 6, fps: 60, resolution: 1080, width: 1080, height: 1920, dpiSetting: 0, orientation: 'portrait', diskMode: 'auto', diskGb: 256, appKeepalive: true, sound: 'window' },
        renderer: 'NVIDIA GeForce RTX 3060 · Vulkan', bridge: 'installed', playStore: true, gles32: true,
        proxy: { enabled: true, server: 'socks5://10.0.2.2:7890', apps: ['com.proximabeta.nikke'], health: 'ok', summary: '已生效 · 1 个应用 → socks5://10.0.2.2:7890' },
        disk: { usedGb: 36.4, freeGb: 219.6, totalGb: 256, low: false, warning: '' },
      },
      {
        index: 2, name: 'mas_2', title: '重返未来 1999', gameTag: 'Reverse: 1999', scene: 'reverse1999',
        status: 'starting', headless: true, diagMode: false, bootProgress: 68,
        bootStep: '正在做开机后调优 · 注入 Vulkan 与 ARM 转译层（已 22 秒）', uptimeMin: 0.4, pid: 11754,
        serial: 'emulator-20020', adb: '127.0.0.1:20021', adbPort: 20021, grpcPort: 20022,
        shmReady: false, shotUrl: '',
        config: { memoryMb: 6144, cpu: 4, fps: 60, resolution: 720, width: 1280, height: 720, dpiSetting: 0, orientation: 'landscape', diskMode: 'auto', diskGb: 256, appKeepalive: false, sound: 'off' },
        renderer: 'NVIDIA GeForce RTX 3060 · OpenGL ES 3.0', bridge: 'installed', playStore: false, gles32: false,
        proxy: { enabled: false, server: '', apps: [], health: 'off', summary: '' },
        disk: { usedGb: 18.6, freeGb: 237.4, totalGb: 256, low: false, warning: '' },
      },
      {
        index: 3, name: 'mas_3', title: '星穹铁道 · 日常挂机', gameTag: 'Star Rail', scene: 'starrail',
        status: 'online', headless: true, diagMode: false, uptimeMin: 19, pid: 13125,
        serial: 'emulator-20030', adb: '127.0.0.1:20031', adbPort: 20031, grpcPort: 20032,
        shmReady: true, shotUrl: '',
        config: { memoryMb: 8192, cpu: 6, fps: 60, resolution: 1080, width: 1920, height: 1080, dpiSetting: 280, orientation: 'landscape', diskMode: 'auto', diskGb: 256, appKeepalive: true, sound: 'off' },
        renderer: 'NVIDIA GeForce RTX 3060 · Vulkan', bridge: 'installed', playStore: true, gles32: false,
        proxy: { enabled: true, server: 'socks5://10.0.2.2:7890', apps: ['com.miHoYo.hkrpg', 'com.google.android.gms'], health: 'err', summary: '代理端口 127.0.0.1:7890 未响应（名单内应用已断网保护）' },
        disk: { usedGb: 41.2, freeGb: 214.8, totalGb: 256, low: false, warning: '' },
      },
      {
        index: 4, name: 'mas_4', title: '碧蓝航线 · 活动捞船', gameTag: 'Azur Lane', scene: 'azurlane',
        status: 'offline', headless: false, diagMode: false, uptimeMin: 0, pid: 0,
        serial: 'emulator-20040', adb: '127.0.0.1:20041', adbPort: 20041, grpcPort: 20042,
        shmReady: false, shotUrl: '',
        config: { memoryMb: 4096, cpu: 4, fps: 30, resolution: 720, width: 1280, height: 720, dpiSetting: 0, orientation: 'landscape', diskMode: 'manual', diskGb: 48, appKeepalive: false, sound: 'off' },
        renderer: 'NVIDIA GeForce RTX 3060 · OpenGL ES 3.0', bridge: 'installed', playStore: false, gles32: false,
        proxy: { enabled: false, server: '', apps: [], health: 'off', summary: '' },
        disk: { usedGb: 45.2, freeGb: 1.8, totalGb: 47, low: true, warning: '数据盘仅剩 1.8 GB（共 47.0 GB），建议切换自动扩盘或整理磁盘' },
      },
      {
        index: 6, name: 'mas_6', title: '终末地 · 竖屏调试', gameTag: 'Endfield', scene: 'endfield',
        status: 'offline', headless: false, diagMode: true, uptimeMin: 0, pid: 0,
        serial: 'emulator-20060', adb: '127.0.0.1:20061', adbPort: 20061, grpcPort: 20062,
        shmReady: false, shotUrl: '',
        config: { memoryMb: 8192, cpu: 6, fps: 60, resolution: 720, width: 720, height: 1280, dpiSetting: 0, orientation: 'portrait', diskMode: 'auto', diskGb: 256, appKeepalive: false, sound: 'always' },
        renderer: 'NVIDIA GeForce RTX 3060 · Vulkan', bridge: 'pending', playStore: false, gles32: true,
        proxy: { enabled: false, server: '', apps: [], health: 'off', summary: '' },
        disk: { usedGb: 12.1, freeGb: 243.9, totalGb: 256, low: false, warning: '' },
      },
    ],
    diagnostics: [
      { id: 'path', title: '目录路径', ok: true, blocking: true, detail: 'X:\\ModAVD（ASCII 路径合规，读写权限正常）', advice: '' },
      { id: 'components', title: '核心组件', ok: true, blocking: true, detail: '平台工具 (adb 36.0.0)、Android 14 Google APIs x86_64 镜像就绪', advice: '' },
      { id: 'emulator', title: '模拟器版本', ok: true, blocking: true, detail: 'ModAVD 0.44.1（Android Emulator 37.2.10）', advice: '' },
      { id: 'acceleration', title: '硬件虚拟化', ok: true, blocking: true, detail: 'Windows 虚拟机监控程序平台（WHPX）已启用且可用', advice: '' },
      { id: 'vulkan', title: '显卡 Vulkan', ok: true, blocking: false, detail: '可用显卡：NVIDIA GeForce RTX 3060', advice: '' },
      { id: 'disk', title: '宿主磁盘空间', ok: true, blocking: true, detail: '实例所在盘 E:\\ 剩余 412.6 GB', advice: '' },
    ],
    components: [
      { id: 'platform-tools', name: '平台工具（ADB / Fastboot）', version: '36.0.0', installed: true, optional: false, detail: '必需组件' },
      { id: 'emulator', name: 'Android 模拟器核心', version: '37.2.10', installed: true, optional: false, detail: '必需组件' },
      { id: 'system-image', name: 'Android 14 Google APIs x86_64', version: 'API 34 · r07', installed: true, optional: false, detail: '必需组件' },
      { id: 'launcher', name: '轻量桌面 µLauncher', version: '0.6.1', installed: true, optional: true, detail: '可选组件' },
      { id: 'playstore', name: 'Google Play 商店服务', version: '已就绪', installed: true, optional: true, detail: '可选组件' },
      { id: 'kernelsu', name: 'KernelSU 模块组件', version: '未安装', installed: false, optional: true, detail: '可选组件' },
    ],
    jobs: [
      { id: 'j-48', kind: 'start', kindLabel: '开机启动', instanceIndex: 2, instanceTitle: '重返未来 1999', state: 'running', progress: 68, message: '正在做开机后调优 · 注入 Vulkan 驱动与 ARM 转译层', createdAt: '14:38:12', duration: '22s' },
      { id: 'j-47', kind: 'install', kindLabel: '安装 APK', instanceIndex: 0, instanceTitle: '明日方舟 · 主号', state: 'running', progress: 42, message: '正在推送并校验 arknights-helper-v2.8.apk（18.4 MB）', createdAt: '14:38:28', duration: '6s' },
      { id: 'j-46', kind: 'start', kindLabel: '开机启动', instanceIndex: 1, instanceTitle: 'NIKKE · 竖屏日常', state: 'done', progress: 100, message: '实例 1 已就绪（竖屏 1080×1920）', createdAt: '13:41:05', duration: '34.8s' },
      { id: 'j-45', kind: 'proxy', kindLabel: '应用代理检查', instanceIndex: 3, instanceTitle: '星穹铁道 · 日常挂机', state: 'failed', progress: 100, message: '代理连不上：127.0.0.1:7890 无程序监听', advice: '请检查宿主机代理客户端是否已开启 Mixed/SOCKS5 端口 7890。', createdAt: '14:21:10', duration: '1.2s' },
    ],
    logs: [
      { time: '14:38:34', level: 'info', jobId: 'j-48', text: '[mas_2] 安卓内核已就绪（18.7s），开始执行开机后调优' },
      { time: '14:21:11', level: 'error', jobId: 'j-45', text: '[mas_3] modavd-proxyd: dial tcp 10.0.2.2:7890: connection refused' },
    ],
  }
}

export function createModAVDStore() {
  const params = new URLSearchParams(window.location.search)
  const forceMock = params.get('mock') === '1' || params.get('chrome') === 'clean'

  // Start 100% clean (zero mock data in production); only seed fixtures when explicitly in mock mode.
  const state = reactive({
    liveMode: false,
    mockMode: false,
    loaded: false,
    loadError: '',
    sseConnected: false,
    checkLoaded: false,
    componentsLoaded: false,
    notice: '',
    root: '',
    version: '',
    buildId: '',
    adbPort: null,
    hostFreeGb: null,
    vulkanSummary: '',
    vulkanOk: null,
    diskCheckSummary: '',
    searchQuery: '',
    statusFilter: 'all',
    managerSettings: {
      loaded: false,
      updateSource: 'github',
      cdk: '',
      cdkSet: false,
      cdkSaved: false,
      checked: false,
      checking: false,
      hasUpdate: false,
      latestVersion: '',
      latestSource: '',
      canInstall: false,
      updatable: true,
      notUpdatableReason: '',
      lastUpdateError: '',
      message: '',
      language: 'auto',
      systemLanguage: '',
      languages: [],
    },
    instances: [],
    diagnostics: [],
    components: [],
    jobs: [],
    logs: [],
  })

  const proxyMarks = new Map()

  function loadMockData() {
    const f = demoFixture()
    state.mockMode = true
    state.loaded = true
    state.checkLoaded = true
    state.componentsLoaded = true
    state.root = f.root
    state.version = f.version
    state.buildId = f.buildId
    state.adbPort = f.adbPort
    state.hostFreeGb = f.hostFreeGb
    state.vulkanSummary = f.vulkanSummary
    state.vulkanOk = true
    state.diskCheckSummary = f.diskCheckSummary
    state.instances = f.instances
    state.diagnostics = f.diagnostics
    state.components = f.components
    state.jobs = f.jobs
    state.logs = f.logs
    state.managerSettings.loaded = true
    state.managerSettings.checked = true
    state.managerSettings.hasUpdate = true
    state.managerSettings.latestVersion = '0.45.0'
    state.managerSettings.canInstall = true
    state.managerSettings.languages = [
      { code: 'zh-CN', name: '简体中文' },
      { code: 'en', name: 'English' },
    ]
  }

  if (forceMock) loadMockData()

  function flashNotice(text) {
    state.notice = text
    setTimeout(() => {
      if (state.notice === text) state.notice = ''
    }, 4500)
  }

  function applyLiveList(payload) {
    if (!payload || !Array.isArray(payload.instances)) return
    state.liveMode = true
    state.loaded = true
    state.loadError = ''
    if (payload.root !== undefined) state.root = payload.root
    if (payload.version !== undefined) state.version = payload.version
    if (payload.build_id !== undefined) state.buildId = payload.build_id
    if (payload.adb_server_port) state.adbPort = payload.adb_server_port
    const prevShots = new Map(state.instances.map((i) => [i.index, i.shotUrl]))
    state.instances = payload.instances.map((raw) =>
      mapInstance(raw, prevShots.get(raw.index) || '', proxyMarks.get(raw.index) || null),
    )
    const firstWithHostFree = payload.instances.find((i) => i.data_space?.host_free_bytes > 0)
    if (firstWithHostFree) {
      state.hostFreeGb = +(firstWithHostFree.data_space.host_free_bytes / 2 ** 30).toFixed(1)
    }
  }

  function applyCheck(chk) {
    state.checkLoaded = true
    if (Array.isArray(chk?.items)) {
      state.diagnostics = chk.items.map((it) => ({
        id: it.id,
        title: it.title,
        ok: it.ok === true,
        unknown: it.ok === null || it.ok === undefined,
        blocking: !!it.blocking,
        detail: it.reason || '',
        advice: it.advice || '',
      }))
      const vk = chk.items.find((it) => it.id === 'vulkan')
      if (vk) {
        state.vulkanOk = vk.ok === true
        state.vulkanSummary = vk.reason || ''
      }
      const dk = chk.items.find((it) => it.id === 'disk')
      if (dk) {
        state.diskCheckSummary = dk.reason || ''
        if (state.hostFreeGb === null && dk.reason) {
          const m = dk.reason.match(/([\d.]+)\s*GB/i)
          if (m) state.hostFreeGb = Number(m[1])
        }
      }
    }
  }

  function applyComponents(res) {
    state.componentsLoaded = true
    const list = Array.isArray(res?.components) ? res.components : (Array.isArray(res) ? res : [])
    state.components = list.map((c) => ({
      id: c.id,
      name: c.name,
      version: c.version ? (c.build ? `${c.version} (${c.build})` : c.version) : (c.installed ? '已安装' : '未安装'),
      installed: !!c.installed,
      optional: !!c.optional,
      detail: c.optional ? '可选组件' : '必需组件',
    }))
  }

  function applyUpdate(u) {
    if (!u) return
    const ms = state.managerSettings
    ms.loaded = true
    if (u.current_version && !state.version) state.version = String(u.current_version).replace(/^v/, '')
    if (u.current_build && !state.buildId) state.buildId = String(u.current_build)
    ms.updateSource = u.source || 'github'
    ms.cdkSet = !!u.cdk_set
    ms.checked = !!u.checked
    ms.checking = !!u.checking
    ms.hasUpdate = !!u.update_available
    ms.latestVersion = u.latest_version ? String(u.latest_version).replace(/^v/, '') : ''
    ms.latestSource = u.latest_source || ''
    ms.canInstall = !!u.can_install
    ms.updatable = u.updatable !== false
    ms.notUpdatableReason = u.not_updatable_reason || ''
    ms.message = u.message || ''
    if (u.error?.message) {
      ms.lastUpdateError = u.error.message
    } else if (u.last_result && u.last_result.action && !u.last_result.ok) {
      ms.lastUpdateError = u.last_result.error || '更新未成功'
    } else {
      ms.lastUpdateError = ''
    }
  }

  function mapJob(raw) {
    const kindLabels = {
      start: '开机启动', stop: '关机', create: '新建实例', install: '安装 APK',
      'disk-trim': '回收磁盘空间', 'disk-compact': '整理磁盘', clone: '复制实例',
      'collect-info': '收集问题信息', components: '补全组件', update: '整包更新',
      'playstore-install': '补全 Play 商店', 'playstore-uninstall': '移除 Play 商店',
    }
    const inst = state.instances.find((i) => i.index === raw.index)
    const pct = raw.progress?.total ? Math.round((raw.progress.done / raw.progress.total) * 100) : (raw.state === 'done' ? 100 : 0)
    return {
      id: raw.id,
      kind: raw.kind,
      kindLabel: kindLabels[raw.kind] || raw.kind,
      instanceIndex: raw.index,
      instanceTitle: inst ? inst.title : (raw.index >= 0 ? `实例 ${raw.index}` : '管理器'),
      state: raw.state,
      progress: pct,
      message: raw.error?.message || raw.progress?.message || (raw.state === 'done' ? '已完成' : '执行中…'),
      advice: raw.error?.advice || '',
      createdAt: (raw.created_at || '').slice(11, 19) || '',
      duration: '',
    }
  }

  async function refreshCheck(force = false) {
    if (!state.liveMode) return
    try {
      const chk = await apiJson('GET', force ? '/api/check?refresh=1' : '/api/check')
      applyCheck(chk)
      const comps = await apiJson('GET', '/api/components').catch(() => null)
      if (comps) applyComponents(comps)
    } catch (e) {
      flashNotice(`电脑检查失败：${e.message}`)
    }
  }

  async function initLiveBackend() {
    if (forceMock) return
    try {
      const list = await apiJson('GET', '/api/instances')
      applyLiveList(list)
    } catch {
      // Only fall back to mock data when served from Vite dev/preview (/dev/nuxtui/) without Go backend
      if (window.location.pathname.startsWith('/dev/')) {
        loadMockData()
      } else {
        state.loaded = true
        state.loadError = '无法连接到 ModAVD 后台服务（/api/instances）'
      }
      return
    }

    // Read all real backend endpoints in parallel
    apiJson('GET', '/api/info').then((info) => {
      if (!info) return
      if (info.version && !state.version) state.version = String(info.version).replace(/^v/, '')
      if (info.root?.path && !state.root) state.root = info.root.path
      if (info.root?.emulator_version && !state.buildId) state.buildId = String(info.root.emulator_version)
    }).catch(() => {})
    apiJson('GET', '/api/check').then(applyCheck).catch(() => { state.checkLoaded = true })
    apiJson('GET', '/api/components').then(applyComponents).catch(() => { state.componentsLoaded = true })
    apiJson('GET', '/api/jobs').then((res) => {
      const list = Array.isArray(res) ? res : (res?.jobs || [])
      state.jobs = list.map(mapJob)
    }).catch(() => {})
    apiJson('GET', '/api/update').then(applyUpdate).catch(() => { state.managerSettings.loaded = true })
    apiJson('GET', '/api/locale').then((loc) => {
      if (!loc) return
      state.managerSettings.language = loc.preference || 'auto'
      state.managerSettings.systemLanguage = loc.system || ''
      state.managerSettings.languages = Array.isArray(loc.languages) ? loc.languages : []
    }).catch(() => {})

    // Live SSE event stream
    try {
      const es = new EventSource('/api/events')
      es.onopen = () => { state.sseConnected = true }
      es.onerror = () => { state.sseConnected = false }
      es.addEventListener('instances', (ev) => {
        try { applyLiveList(JSON.parse(ev.data)) } catch { /* ignore */ }
      })
      es.addEventListener('proxy', (ev) => {
        try {
          const data = JSON.parse(ev.data)
          proxyMarks.clear()
          for (const mk of (data?.marks || [])) {
            proxyMarks.set(mk.index, mk)
          }
          for (const inst of state.instances) {
            const mk = proxyMarks.get(inst.index)
            if (mk) {
              inst.proxy.health = mk.tone === 'err' ? 'err' : 'ok'
              inst.proxy.summary = mk.text || inst.proxy.summary
            }
          }
        } catch { /* ignore */ }
      })
      es.addEventListener('update', (ev) => {
        try { applyUpdate(JSON.parse(ev.data)) } catch { /* ignore */ }
      })
      es.addEventListener('job', (ev) => {
        try {
          const j = mapJob(JSON.parse(ev.data))
          const idx = state.jobs.findIndex((x) => x.id === j.id)
          if (idx >= 0) state.jobs[idx] = j
          else state.jobs.unshift(j)
          const inst = state.instances.find((x) => x.index === j.instanceIndex)
          if (inst && j.kind === 'start' && j.state === 'running') {
            inst.status = 'starting'
            inst.bootProgress = j.progress
            inst.bootStep = j.message
          }
        } catch { /* ignore */ }
      })
      es.addEventListener('log', (ev) => {
        try {
          const l = JSON.parse(ev.data)
          state.logs.unshift({
            time: (l.time || '').slice(11, 19) || '',
            level: l.level || 'info',
            jobId: l.job_id || '',
            text: l.message || '',
          })
          if (state.logs.length > 80) state.logs.length = 80
        } catch { /* ignore */ }
      })
    } catch { /* ignore */ }

    // Live screenshot refresher (~1.5s for online instances, #361)
    setInterval(() => {
      if (document.hidden || !state.liveMode) return
      const ts = Date.now()
      for (const inst of state.instances) {
        if (inst.status === 'online') {
          inst.shotUrl = `/api/instances/${inst.index}/screenshot?t=${ts}`
        } else {
          inst.shotUrl = ''
        }
      }
    }, 1500)
  }

  const stats = computed(() => {
    const total = state.instances.length
    const online = state.instances.filter((i) => i.status === 'online').length
    const starting = state.instances.filter((i) => i.status === 'starting').length
    const activeMemGb = Math.round(
      state.instances
        .filter((i) => i.status !== 'offline')
        .reduce((acc, i) => acc + i.config.memoryMb, 0) / 1024,
    )
    const runningJobs = state.jobs.filter((j) => j.state === 'running').length
    const failedJobs = state.jobs.filter((j) => j.state === 'failed').length
    const lowDiskCount = state.instances.filter((i) => i.disk.low).length
    const proxyErrorCount = state.instances.filter((i) => i.proxy.health === 'err').length
    const passedChecks = state.diagnostics.filter((d) => d.ok).length
    const totalChecks = state.diagnostics.length
    const allChecksPass = totalChecks > 0 && passedChecks === totalChecks
    const missingOptional = state.components.filter((c) => !c.installed).length
    const used = new Set(state.instances.map((i) => i.index))
    let nextFreeIndex = 0
    while (used.has(nextFreeIndex)) nextFreeIndex++
    const nextAdbPort = 20001 + nextFreeIndex * 10
    return {
      total, online, starting, activeMemGb, runningJobs, failedJobs,
      lowDiskCount, proxyErrorCount, passedChecks, totalChecks,
      allChecksPass, missingOptional, nextFreeIndex, nextAdbPort,
    }
  })

  const filteredInstances = computed(() => {
    const q = state.searchQuery.trim().toLowerCase()
    return state.instances.filter((inst) => {
      if (state.statusFilter === 'online' && inst.status !== 'online') return false
      if (state.statusFilter === 'busy' && inst.status !== 'starting') return false
      if (state.statusFilter === 'offline' && inst.status !== 'offline') return false
      if (!q) return true
      return (
        inst.title.toLowerCase().includes(q)
        || inst.name.toLowerCase().includes(q)
        || inst.adb.includes(q)
      )
    })
  })

  async function togglePower(inst, force = false) {
    if (state.liveMode) {
      try {
        if (inst.status === 'online' || force) {
          await apiJson('POST', `/api/instances/${inst.index}/stop`, { force })
          flashNotice(`${inst.title} 已发起${force ? '强制' : ''}关机`)
        } else if (inst.status === 'offline') {
          inst.status = 'starting'
          inst.bootProgress = 12
          inst.bootStep = '正在拉起模拟器…'
          await apiJson('POST', `/api/instances/${inst.index}/start`, {})
          flashNotice(`${inst.title} 正在开机`)
        }
      } catch (e) {
        flashNotice(`操作失败：${e.message}`)
      }
      return
    }
    if (inst.status === 'online' || force) {
      inst.status = 'offline'
      inst.pid = 0
      inst.uptimeMin = 0
      inst.shmReady = false
    } else if (inst.status === 'offline') {
      inst.status = 'online'
      inst.pid = 14000 + inst.index * 137
      inst.uptimeMin = 1
      inst.shmReady = true
    }
  }

  async function createInstance(payload) {
    if (state.liveMode) {
      try {
        const body = {
          title: payload.title.trim(),
          memory_mb: payload.memoryMb,
          cpu: payload.cpu,
          fps: payload.fps,
          resolution: payload.resolution,
          dpi: payload.dpiSetting || 0,
          orientation: payload.orientation,
        }
        if (payload.diskMode === 'manual') body.data_partition_gb = payload.diskGb
        await apiJson('POST', '/api/instances', body)
        flashNotice(`已开始创建实例「${body.title || `实例 ${stats.value.nextFreeIndex}`}」`)
      } catch (e) {
        flashNotice(`新建实例失败：${e.message}`)
      }
      return
    }
    const nextIdx = stats.value.nextFreeIndex
    const consolePort = 20000 + nextIdx * 10
    const isPortrait = payload.orientation === 'portrait'
    const shortSide = payload.resolution === 1080 ? 1080 : 720
    const longSide = payload.resolution === 1080 ? 1920 : 1280
    state.instances.push({
      index: nextIdx, name: `mas_${nextIdx}`, title: payload.title.trim() || `新实例 ${nextIdx}`,
      gameTag: '', scene: isPortrait ? 'portrait_game' : 'arknights', status: 'offline',
      headless: false, diagMode: false, uptimeMin: 0, pid: 0,
      serial: `emulator-${consolePort}`, adb: `127.0.0.1:${consolePort + 1}`,
      adbPort: consolePort + 1, grpcPort: consolePort + 2, shmReady: false, shotUrl: '',
      config: {
        memoryMb: payload.memoryMb, cpu: payload.cpu, fps: payload.fps,
        resolution: payload.resolution, width: isPortrait ? shortSide : longSide,
        height: isPortrait ? longSide : shortSide, dpiSetting: payload.dpiSetting,
        orientation: payload.orientation, diskMode: payload.diskMode,
        diskGb: payload.diskMode === 'auto' ? 256 : payload.diskGb,
        appKeepalive: payload.appKeepalive, sound: payload.sound,
      },
      renderer: '', bridge: 'installed', playStore: payload.playStore, gles32: false,
      proxy: { enabled: false, server: '', apps: [], health: 'off', summary: '' },
      disk: { usedGb: 0, freeGb: 256, totalGb: 256, low: false, warning: '' },
    })
  }

  async function saveInstanceSettings(inst) {
    if (!state.liveMode) return
    try {
      await apiJson('PATCH', `/api/instances/${inst.index}`, {
        title: inst.title,
        memory_mb: inst.config.memoryMb,
        cpu: inst.config.cpu,
        fps: inst.config.fps,
        resolution: inst.config.resolution,
        dpi: inst.config.dpiSetting || 0,
        orientation: inst.config.orientation,
        app_keepalive: inst.config.appKeepalive,
        sound: inst.config.sound !== 'off',
      })
      flashNotice(`已保存「${inst.title}」的设置`)
    } catch (e) {
      flashNotice(`保存设置失败：${e.message}`)
    }
  }

  // #378: Silent save on update source switch (only toast on error)
  async function setUpdateSource(source) {
    const prev = state.managerSettings.updateSource
    state.managerSettings.updateSource = source
    if (!state.liveMode) return
    try {
      const res = await apiJson('POST', '/api/update/settings', { source })
      applyUpdate(res)
    } catch (e) {
      state.managerSettings.updateSource = prev
      flashNotice(`保存更新源失败：${e.message}`)
    }
  }

  async function saveCdk(value) {
    const trimmed = value.trim()
    if (!state.liveMode) {
      state.managerSettings.cdkSet = !!trimmed
      state.managerSettings.cdkSaved = !!trimmed
      state.managerSettings.cdk = ''
      return
    }
    try {
      const res = await apiJson('POST', '/api/update/settings', { cdk: trimmed })
      applyUpdate(res)
      state.managerSettings.cdk = ''
      state.managerSettings.cdkSaved = !!trimmed
    } catch (e) {
      flashNotice(`保存 CDK 失败：${e.message}`)
    }
  }

  async function checkUpdate() {
    if (!state.liveMode) return
    state.managerSettings.checking = true
    try {
      const res = await apiJson('POST', '/api/update/check', {})
      applyUpdate(res)
    } catch (e) {
      state.managerSettings.checking = false
      flashNotice(`检查更新失败：${e.message}`)
    }
  }

  async function applyUpdateNow() {
    if (!state.liveMode) {
      flashNotice('演示模式：生产环境将调用 /api/update/apply')
      return
    }
    try {
      await apiJson('POST', '/api/update/apply', {})
      flashNotice('已开始下载并准备更新，可在活动日志查看进度')
    } catch (e) {
      flashNotice(`启动更新失败：${e.message}`)
    }
  }

  async function togglePlayStore(inst) {
    if (!state.liveMode) {
      inst.playStore = !inst.playStore
      return
    }
    try {
      const path = inst.playStore ? 'playstore-uninstall' : 'playstore-install'
      await apiJson('POST', `/api/instances/${inst.index}/${path}`, {})
      flashNotice(inst.playStore ? `已开始从「${inst.title}」移除 Google Play` : `已开始为「${inst.title}」补全 Google Play`)
    } catch (e) {
      flashNotice(`Play 商店操作失败：${e.message}`)
    }
  }

  async function setLocalePreference(pref) {
    state.managerSettings.language = pref
    if (!state.liveMode) return
    try {
      await apiJson('PUT', '/api/locale', { preference: pref })
      window.location.reload()
    } catch (e) {
      flashNotice(`切换语言失败：${e.message}`)
    }
  }

  async function openRootFolder() {
    if (!state.liveMode) return
    try { await apiJson('POST', '/api/open', { what: 'root' }) } catch { /* ignore */ }
  }

  async function collectDiagnostics() {
    if (!state.liveMode) {
      flashNotice('演示模式：生产环境将调用 /api/diag/collect')
      return
    }
    try {
      await apiJson('POST', '/api/diag/collect', {})
      flashNotice('已开始收集问题诊断包，可在活动日志查看进度')
    } catch (e) {
      flashNotice(`收集失败：${e.message}`)
    }
  }

  async function copyReportConfig() {
    if (!state.liveMode) {
      flashNotice('演示模式：已复制配置摘要')
      return
    }
    try {
      const res = await apiJson('GET', '/api/diag/report-config')
      const text = typeof res === 'string' ? res : (res?.text || JSON.stringify(res, null, 2))
      await navigator.clipboard?.writeText(text)
      flashNotice('配置信息已复制到剪贴板')
    } catch (e) {
      flashNotice(`复制配置失败：${e.message}`)
    }
  }

  async function trimDisk(inst) {
    if (!state.liveMode) return
    try {
      await apiJson('POST', `/api/instances/${inst.index}/disk-trim`, {})
      flashNotice(`已对「${inst.title}」触发磁盘空间回收`)
    } catch (e) {
      flashNotice(`回收失败：${e.message}`)
    }
  }

  function formatUptime(mins) {
    if (!mins || mins <= 0) return '已关机'
    if (mins < 1) return `${Math.round(mins * 60)} 秒`
    const h = Math.floor(mins / 60)
    const m = Math.round(mins % 60)
    return h > 0 ? `${h}h ${m}m` : `${m}m`
  }

  return {
    state,
    stats,
    filteredInstances,
    initLiveBackend,
    refreshCheck,
    togglePower,
    createInstance,
    saveInstanceSettings,
    setUpdateSource,
    saveCdk,
    checkUpdate,
    applyUpdateNow,
    togglePlayStore,
    setLocalePreference,
    openRootFolder,
    collectDiagnostics,
    copyReportConfig,
    trimDisk,
    formatUptime,
  }
}
