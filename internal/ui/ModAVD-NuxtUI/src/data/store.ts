import { computed, reactive, type ComputedRef } from 'vue'
import { openExternalURL } from '../utils/windowHost'

export type DesignVariant = 'v1' | 'v1-glass'
export type ActiveView = 'instances' | 'diagnostics' | 'activity'
export type ViewMode = 'card' | 'list'
export type InstanceStatus = 'online' | 'starting' | 'offline' | 'creating' | 'create_failed'
export type StatusFilter = 'all' | 'online' | 'busy' | 'offline'
export type Orientation = 'landscape' | 'portrait'
export type DiskMode = 'auto' | 'manual'
export type SoundMode = 'off' | 'window' | 'always'
export type UpdateSource = 'github' | 'mirrorchyan'
export type ComponentSource = 'auto' | 'googledownloads_cn' | 'tencent' | 'google' | 'custom'
export type ProxyHealth = 'ok' | 'err' | 'off'
export type JobState = 'running' | 'done' | 'failed' | 'canceled' | string
export type SceneKey = '' | 'arknights' | 'starrail' | 'portrait_game' | 'reverse1999' | 'azurlane' | 'endfield'
export type ShotSource = '' | 'shm' | 'adb'

export interface InstanceConfig {
  memoryMb: number
  cpu: number
  fps: number
  resolution: number
  width: number
  height: number
  dpiSetting: number
  orientation: Orientation
  diskMode: DiskMode
  diskGb: number
  appKeepalive: boolean
  sound: SoundMode
}

export interface ProxyInfo {
  enabled: boolean
  server: string
  apps: string[]
  health: ProxyHealth
  summary: string
}

export interface DiskInfo {
  usedGb: number
  freeGb: number
  totalGb: number
  low: boolean
  warning: string
}

export interface Instance {
  index: number
  name: string
  title: string
  gameTag: string
  scene: SceneKey
  sceneHud: string
  status: InstanceStatus
  headless: boolean
  diagMode: boolean
  bootProgress: number
  bootStep: string
  uptimeMin: number
  pid: number
  serial: string
  adb: string
  adbPort: number
  grpcPort: number
  shmReady: boolean
  shotUrl: string
  shotSource: ShotSource
  config: InstanceConfig
  renderer: string
  bridge: string
  playStore: boolean
  playStorePartial: boolean
  kernelsu: boolean
  kernelsuPartial: boolean
  gles32: boolean
  proxy: ProxyInfo
  disk: DiskInfo
}

export interface PlayStoreFile {
  name: string
  guest?: string
  size: number
  present: boolean
}

export interface PlayStoreComponentStatus {
  dir: string
  ready: boolean
  source: string
  version: string
  archive: string
  downloadBytes: number
  installSupported: boolean
  files: PlayStoreFile[]
}

export interface KernelSUFile {
  name: string
  aliases?: string[]
  size: number
  present: boolean
  isLkm?: boolean
  downloadUrl?: string
}

export interface KernelSUComponentStatus {
  dir: string
  ready: boolean
  source: string
  version: string
  kernelVersion: string
  lkmVerMagic: string
  lkmSha256: string
  lkmVerification: string
  files: KernelSUFile[]
  downloadAvailable: boolean
  installSupported: boolean
}

export interface KernelSUModule {
  id: string
  name: string
  version: string
  versionCode?: string
  author?: string
  description?: string
  enabled: boolean
  update?: boolean
  remove?: boolean
  metamodule?: boolean
}

export interface ActionResult {
  ok: boolean
  missingFiles?: boolean
  error?: string
  advice?: string
}

export type KernelSUActionResult = ActionResult

export interface DiagnosticItem {
  id: string
  title: string
  ok: boolean
  unknown?: boolean
  blocking: boolean
  detail: string
  advice: string
}

export interface ComponentItem {
  id: string
  name: string
  version: string
  installed: boolean
  optional: boolean
  detail: string
}

export interface ComponentSourceState {
  source: ComponentSource
  mirrorUrls: string[]
  configured: boolean
}

export interface ComponentLicenseInfo {
  text: string
  source: string
  sha256: string
}

export interface CollectResultInfo {
  jobId: string
  zipPath: string
  zipBytes: number
  zipSize: string
  privacyNote: string
  over25Mb: boolean
}

export interface JobItem {
  id: string
  kind: string
  kindLabel: string
  instanceIndex: number
  instanceTitle: string
  state: JobState
  progress: number
  message: string
  advice: string
  createdAt: string
  duration: string
}

export interface LogEntry {
  time: string
  level: string
  jobId: string
  text: string
}

export interface LanguageOption {
  code: string
  name: string
}

export interface ManagerSettings {
  loaded: boolean
  updateSource: UpdateSource
  cdk: string
  cdkSet: boolean
  cdkSaved: boolean
  checked: boolean
  checking: boolean
  submitting: boolean
  hasUpdate: boolean
  latestVersion: string
  latestSource: string
  preparedVersion: string
  canInstall: boolean
  updatable: boolean
  notUpdatableReason: string
  lastUpdateError: string
  lastUpdateAdvice: string
  actionError: string
  actionAdvice: string
  message: string
  language: string
  systemLanguage: string
  languages: LanguageOption[]
}

export interface CreateInstancePayload {
  title: string
  memoryMb: number
  cpu: number
  fps: number
  resolution: number
  dpiSetting: number
  orientation: Orientation
  diskMode: DiskMode
  diskGb: number
}

export interface FetchComponentsPayload {
  source: ComponentSource
  mirrorUrls: string[]
  licenseSha256: string
  playStore: boolean
}

export interface ModAVDState {
  liveMode: boolean
  mockMode: boolean
  loaded: boolean
  loadError: string
  sseConnected: boolean
  checkLoaded: boolean
  componentsLoaded: boolean
  notice: string
  root: string
  version: string
  buildId: string
  adbPort: number | null
  hostFreeGb: number | null
  vulkanSummary: string
  vulkanOk: boolean | null
  diskCheckSummary: string
  searchQuery: string
  statusFilter: StatusFilter
  viewMode: ViewMode
  selectedIndex: number | null
  lastCollect: CollectResultInfo | null
  managerSettings: ManagerSettings
  instances: Instance[]
  diagnostics: DiagnosticItem[]
  components: ComponentItem[]
  playStore: PlayStoreComponentStatus | null
  kernelsu: KernelSUComponentStatus | null
  jobs: JobItem[]
  logs: LogEntry[]
}

export interface ModAVDStats {
  total: number
  online: number
  starting: number
  activeMemGb: number
  runningJobs: number
  failedJobs: number
  lowDiskCount: number
  proxyErrorCount: number
  passedChecks: number
  totalChecks: number
  blockingFailedCount: number
  allChecksPass: boolean
  missingRequired: number
  missingOptional: number
  nextFreeIndex: number
  nextAdbPort: number
}

export interface ModAVDStore {
  state: ModAVDState
  stats: ComputedRef<ModAVDStats>
  filteredInstances: ComputedRef<Instance[]>
  flashNotice: (text: string) => void
  setShotsPaused: (paused: boolean) => void
  setViewMode: (mode: ViewMode) => void
  initLiveBackend: () => Promise<void>
  refreshCheck: (force?: boolean) => Promise<void>
  togglePower: (inst: Instance, force?: boolean) => Promise<void>
  createInstance: (payload: CreateInstancePayload) => Promise<ActionResult>
  saveInstanceSettings: (inst: Instance) => Promise<ActionResult>
  setUpdateSource: (source: UpdateSource) => Promise<void>
  saveCdk: (value: string) => Promise<void>
  checkUpdate: () => Promise<void>
  applyUpdateNow: (confirmed?: number[]) => Promise<boolean>
  cancelJob: (id: string) => Promise<void>
  togglePlayStore: (inst: Instance) => Promise<void>
  importPlayStore: (files: File[]) => Promise<boolean>
  installPlayStore: (inst: Instance) => Promise<KernelSUActionResult>
  uninstallPlayStore: (inst: Instance) => Promise<ActionResult>
  copyGsfId: (inst: Instance) => Promise<void>
  fetchKernelSU: () => Promise<boolean>
  importKernelSU: (files: File[]) => Promise<boolean>
  installKernelSU: (inst: Instance) => Promise<KernelSUActionResult>
  uninstallKernelSU: (inst: Instance, purge: boolean) => Promise<ActionResult>
  listKernelSUModules: (inst: Instance) => Promise<KernelSUModule[]>
  installKernelSUModules: (inst: Instance, files: File[]) => Promise<ActionResult>
  removeKernelSUModule: (inst: Instance, id: string) => Promise<ActionResult>
  setLocalePreference: (pref: string) => Promise<void>
  openRootFolder: () => Promise<void>
  openHomepage: () => Promise<void>
  openCollectFolder: (jobId: string) => Promise<void>
  collectDiagnostics: (selectedIndexes?: number[]) => Promise<ActionResult>
  copyReportConfig: () => Promise<void>
  trimDisk: (inst: Instance) => Promise<void>
  compactDisk: (inst: Instance) => Promise<void>
  sendInputTap: (inst: Instance, x: number, y: number) => Promise<void>
  sendInputKey: (inst: Instance, key: 'back' | 'home' | 'recents') => Promise<void>
  getComponentSource: () => Promise<ComponentSourceState>
  saveComponentSource: (source: ComponentSource, mirrorUrls: string[]) => Promise<ComponentSourceState>
  getComponentLicense: (source: ComponentSource, mirrorUrls: string[]) => Promise<ComponentLicenseInfo>
  fetchComponents: (payload: FetchComponentsPayload) => Promise<void>
  formatUptime: (mins: number) => string
}

interface RawProxyMark {
  index: number
  tone?: string
  text?: string
}

interface RawInstance {
  index: number
  name?: string
  title?: string
  status?: InstanceStatus
  running?: boolean
  window?: boolean
  busy?: string
  diagnostics?: boolean
  creation?: string
  creation_progress?: number
  setup_step?: string
  setup_progress?: number
  boot_progress?: number
  started_at?: string
  started_at_ms?: number
  pid?: number
  serial?: string
  adb_address?: string
  ports?: { adb?: number; grpc?: number }
  screencap?: { shm_ready?: boolean }
  renderer?: string
  bridge?: string
  play_store?: boolean
  play_store_partial?: boolean
  kernelsu?: boolean
  kernelsu_partial?: boolean
  gles32?: boolean
  config?: {
    memory_mb?: number
    cpu?: number
    fps?: number
    resolution?: number
    width?: number
    height?: number
    dpi_setting?: number
    orientation?: Orientation
    data_disk_mode?: DiskMode
    data_partition_gb?: number
    app_keepalive?: boolean
    sound?: boolean | SoundMode
  }
  data_space?: {
    total_bytes?: number
    host_bytes?: number
    free_bytes?: number
    host_free_bytes?: number
    low?: boolean
    state?: string
    message?: string
  }
  app_proxy?: {
    enabled?: boolean
    server?: string
    apps?: string[] | number
  }
}

interface RawListPayload {
  root?: string
  version?: string
  build_id?: string
  adb_server_port?: number
  instances?: RawInstance[]
}

interface RawInfoPayload {
  version?: string
  root?: {
    root?: string
    path?: string
    version?: string
    build_id?: string
    emulator_version?: string
  }
}

interface RawCheckItem {
  id: string
  title: string
  ok?: boolean | null
  blocking?: boolean
  reason?: string
  advice?: string
}

interface RawCheckPayload {
  items?: RawCheckItem[]
}

interface RawComponentItem {
  id: string
  name: string
  version?: string
  build?: string
  installed?: boolean
  optional?: boolean
}

interface RawPlayStoreFile {
  name: string
  guest?: string
  size?: number
  present?: boolean
}

interface RawPlayStoreStatus {
  dir?: string
  ready?: boolean
  source?: string
  version?: string
  archive?: string
  download_bytes?: number
  install_supported?: boolean
  files?: RawPlayStoreFile[]
}

interface RawKernelSUFile {
  name: string
  aliases?: string[]
  size?: number
  present?: boolean
  is_lkm?: boolean
  download_url?: string
}

interface RawKernelSUStatus {
  dir?: string
  ready?: boolean
  source?: string
  version?: string
  kernel_version?: string
  lkm_vermagic?: string
  lkm_sha256?: string
  lkm_verification?: string
  files?: RawKernelSUFile[]
  download_available?: boolean
  install_supported?: boolean
}

interface RawComponentsPayload {
  components?: RawComponentItem[]
  play_store?: RawPlayStoreStatus
  kernelsu?: RawKernelSUStatus
}

interface RawUpdatePayload {
  current_version?: string
  current_build?: string
  source?: UpdateSource
  cdk_set?: boolean
  checked?: boolean
  checking?: boolean
  update_available?: boolean
  latest_version?: string
  latest_source?: string
  prepared_version?: string
  can_install?: boolean
  updatable?: boolean
  not_updatable_reason?: string
  message?: string
  error?: { message?: string; advice?: string }
  last_update_failure?: { message?: string; advice?: string }
  last_result?: { action?: string; ok?: boolean; error?: string; advice?: string }
}

interface RawLocalePayload {
  preference?: string
  system?: string
  languages?: LanguageOption[]
}

interface RawCollectResult {
  zip_path?: string
  zip_bytes?: number
  zip_size?: string
  privacy_note?: string
}

interface RawJob {
  id: string
  kind: string
  index: number
  state: JobState
  created_at?: string
  progress?: { done?: number; total?: number; message?: string }
  error?: { message?: string; advice?: string }
  result?: RawCollectResult
}

interface RawLogEvent {
  time?: string
  level?: string
  job_id?: string
  message?: string
}

const SETUP_STEP_LABELS: Record<string, string> = {
  boot: '正在准备开机后调优…',
  vulkan_fix: '正在配置图形与 Vulkan 环境…',
  tune: '正在执行开机后性能调优…',
  ime: '正在同步宿主输入法…',
  first_boot: '正在完成首次初始化…',
  sdcard: '正在等待存储空间就绪…',
}

class ApiError extends Error {
  code?: string
  advice?: string
  details?: Record<string, unknown>
  constructor(message: string, code?: string, advice?: string, details?: Record<string, unknown>) {
    super(message)
    this.code = code
    this.advice = advice
    this.details = details
  }
}

async function apiJson<T = unknown>(method: string, url: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {}
  const init: RequestInit = { method, credentials: 'same-origin', cache: 'no-store', headers }
  if (body instanceof FormData) {
    init.body = body
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    init.body = JSON.stringify(body)
  }
  const res = await fetch(url, init)
  if (!res.ok) {
    let msg = `HTTP ${res.status}`
    let code: string | undefined
    let advice: string | undefined
    let details: Record<string, unknown> | undefined
    try {
      const err = (await res.json()) as {
        error?: { code?: string; message?: string; advice?: string; details?: Record<string, unknown> }
      }
      if (err?.error?.message) msg = err.error.message
      code = err?.error?.code
      advice = err?.error?.advice
      details = err?.error?.details
    } catch { /* ignore */ }
    throw new ApiError(msg, code, advice, details)
  }
  const ct = res.headers.get('Content-Type') || ''
  return (ct.includes('json') ? res.json() : res.text()) as Promise<T>
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

function mapInstance(
  raw: RawInstance,
  existingShot = '',
  existingShotSource: ShotSource = '',
  existingProxyMark: RawProxyMark | null = null,
): Instance {
  const cfg = raw.config || {}
  const ds = raw.data_space || {}
  const totalGb = ds.total_bytes ? +(ds.total_bytes / 2 ** 30).toFixed(1) : (cfg.data_partition_gb || 256)
  const hostGb = ds.host_bytes ? +(ds.host_bytes / 2 ** 30).toFixed(1) : 0
  const freeGb = ds.free_bytes ? +(ds.free_bytes / 2 ** 30).toFixed(1) : Math.max(0, +(totalGb - hostGb).toFixed(1))
  const startedMs = raw.started_at_ms && raw.started_at_ms > 0
    ? raw.started_at_ms
    : (raw.started_at ? Date.parse(raw.started_at) : 0)
  const uptimeMin = raw.status === 'online' && startedMs > 0 ? Math.max(1, (Date.now() - startedMs) / 60000) : 0
  const proxy = raw.app_proxy
  const notReady = raw.creation === 'creating' || raw.status === 'creating'
  const rawPort = raw.ports?.adb || Number((raw.adb_address || '').split(':')[1]) || 0
  const port = notReady ? 0 : rawPort
  const proxyHealth: ProxyHealth = existingProxyMark
    ? (existingProxyMark.tone === 'err' ? 'err' : 'ok')
    : (proxy?.enabled ? 'ok' : 'off')
  const proxySummary = existingProxyMark?.text
    || (proxy?.enabled ? `已启用 · ${Array.isArray(proxy.apps) ? proxy.apps.length : (proxy.apps || 0)} 个应用 → ${proxy.server || ''}` : '')
  const sound: SoundMode = cfg.sound === true ? 'always' : (typeof cfg.sound === 'string' ? cfg.sound : 'off')
  const status: InstanceStatus = raw.busy === 'starting' ? 'starting' : (raw.status || 'offline')

  // #383: Real progress from backend (never hardcoded 45%)
  const realProgress = typeof raw.boot_progress === 'number' && raw.boot_progress > 0
    ? raw.boot_progress
    : (typeof raw.setup_progress === 'number' && raw.setup_progress > 0
      ? raw.setup_progress
      : (typeof raw.creation_progress === 'number' && raw.creation_progress > 0 ? raw.creation_progress : 0))
  const bootStep = raw.setup_step
    ? (SETUP_STEP_LABELS[raw.setup_step] || raw.setup_step)
    : (status === 'creating' ? '正在初始化新实例…' : (status === 'starting' ? '正在启动模拟器…' : ''))

  return {
    index: raw.index,
    name: raw.name || `mas_${raw.index}`,
    title: raw.title || raw.name || `mas_${raw.index}`,
    gameTag: '',
    scene: '',
    sceneHud: '',
    status,
    headless: Boolean(raw.running && raw.window === false),
    diagMode: !!raw.diagnostics,
    bootProgress: realProgress,
    bootStep,
    uptimeMin,
    pid: raw.pid || 0,
    serial: raw.serial || `emulator-${20000 + raw.index * 10}`,
    adb: port > 0 ? (raw.adb_address || `127.0.0.1:${port}`) : '',
    adbPort: port,
    grpcPort: raw.ports?.grpc || 0,
    shmReady: !!raw.screencap?.shm_ready,
    shotUrl: existingShot,
    shotSource: existingShotSource || (raw.screencap?.shm_ready ? 'shm' : ''),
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
      sound,
    },
    renderer: raw.renderer || '',
    bridge: raw.bridge || '',
    playStore: !!raw.play_store,
    playStorePartial: !!raw.play_store_partial,
    kernelsu: !!raw.kernelsu,
    kernelsuPartial: !!raw.kernelsu_partial,
    gles32: !!raw.gles32,
    proxy: {
      enabled: !!proxy?.enabled,
      server: proxy?.server || '',
      apps: Array.isArray(proxy?.apps) ? proxy.apps : (typeof proxy?.apps === 'number' ? Array<string>(proxy.apps).fill('app') : []),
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
        index: 0, name: 'mas_0', title: '明日方舟 · 主号', gameTag: 'Arknights', scene: 'arknights' as SceneKey, sceneHud: 'PRTS AUTO · 1-7',
        status: 'online' as InstanceStatus, headless: false, diagMode: false, bootProgress: 0, bootStep: '', uptimeMin: 133, pid: 9012,
        serial: 'emulator-20000', adb: '127.0.0.1:20001', adbPort: 20001, grpcPort: 20002,
        shmReady: true, shotUrl: '', shotSource: 'shm' as ShotSource,
        config: { memoryMb: 6144, cpu: 6, fps: 60, resolution: 720, width: 1280, height: 720, dpiSetting: 0, orientation: 'landscape' as Orientation, diskMode: 'auto' as DiskMode, diskGb: 256, appKeepalive: true, sound: 'off' as SoundMode },
        renderer: 'NVIDIA GeForce RTX 3060 · OpenGL ES 3.0', bridge: 'installed', playStore: true, playStorePartial: false, kernelsu: true, kernelsuPartial: false, gles32: false,
        proxy: { enabled: true, server: 'socks5://10.0.2.2:7890', apps: ['com.hypergryph.arknights', 'com.google.android.gms'], health: 'ok' as ProxyHealth, summary: '已生效 · 2 个应用 → socks5://10.0.2.2:7890' },
        disk: { usedGb: 24.8, freeGb: 231.2, totalGb: 256, low: false, warning: '' },
      },
      {
        index: 1, name: 'mas_1', title: 'NIKKE · 竖屏日常', gameTag: 'Portrait Game', scene: 'portrait_game' as SceneKey, sceneHud: 'STAGE 14-8',
        status: 'online' as InstanceStatus, headless: false, diagMode: false, bootProgress: 0, bootStep: '', uptimeMin: 58, pid: 10384,
        serial: 'emulator-20010', adb: '127.0.0.1:20011', adbPort: 20011, grpcPort: 20012,
        shmReady: true, shotUrl: '', shotSource: 'shm' as ShotSource,
        config: { memoryMb: 6144, cpu: 6, fps: 60, resolution: 1080, width: 1080, height: 1920, dpiSetting: 0, orientation: 'portrait' as Orientation, diskMode: 'auto' as DiskMode, diskGb: 256, appKeepalive: true, sound: 'window' as SoundMode },
        renderer: 'NVIDIA GeForce RTX 3060 · Vulkan', bridge: 'installed', playStore: true, playStorePartial: false, kernelsu: false, kernelsuPartial: false, gles32: true,
        proxy: { enabled: true, server: 'socks5://10.0.2.2:7890', apps: ['com.proximabeta.nikke'], health: 'ok' as ProxyHealth, summary: '已生效 · 1 个应用 → socks5://10.0.2.2:7890' },
        disk: { usedGb: 36.4, freeGb: 219.6, totalGb: 256, low: false, warning: '' },
      },
      {
        index: 2, name: 'mas_2', title: '重返未来 1999', gameTag: 'Reverse: 1999', scene: 'reverse1999' as SceneKey, sceneHud: 'STORM SYNC',
        status: 'starting' as InstanceStatus, headless: true, diagMode: false, bootProgress: 68,
        bootStep: '正在做开机后调优 · 注入 Vulkan 与 ARM 转译层（已 22 秒）', uptimeMin: 0.4, pid: 11754,
        serial: 'emulator-20020', adb: '127.0.0.1:20021', adbPort: 20021, grpcPort: 20022,
        shmReady: false, shotUrl: '', shotSource: '' as ShotSource,
        config: { memoryMb: 6144, cpu: 4, fps: 60, resolution: 720, width: 1280, height: 720, dpiSetting: 0, orientation: 'landscape' as Orientation, diskMode: 'auto' as DiskMode, diskGb: 256, appKeepalive: false, sound: 'off' as SoundMode },
        renderer: 'NVIDIA GeForce RTX 3060 · OpenGL ES 3.0', bridge: 'installed', playStore: false, playStorePartial: false, kernelsu: false, kernelsuPartial: false, gles32: false,
        proxy: { enabled: false, server: '', apps: [], health: 'off' as ProxyHealth, summary: '' },
        disk: { usedGb: 18.6, freeGb: 237.4, totalGb: 256, low: false, warning: '' },
      },
      {
        index: 3, name: 'mas_3', title: '星穹铁道 · 日常挂机', gameTag: 'Star Rail', scene: 'starrail' as SceneKey, sceneHud: 'AUTO BATTLE · x2',
        status: 'online' as InstanceStatus, headless: true, diagMode: false, bootProgress: 0, bootStep: '', uptimeMin: 19, pid: 13125,
        serial: 'emulator-20030', adb: '127.0.0.1:20031', adbPort: 20031, grpcPort: 20032,
        shmReady: true, shotUrl: '', shotSource: 'shm' as ShotSource,
        config: { memoryMb: 8192, cpu: 6, fps: 60, resolution: 1080, width: 1920, height: 1080, dpiSetting: 280, orientation: 'landscape' as Orientation, diskMode: 'auto' as DiskMode, diskGb: 256, appKeepalive: true, sound: 'off' as SoundMode },
        renderer: 'NVIDIA GeForce RTX 3060 · Vulkan', bridge: 'installed', playStore: true, playStorePartial: false, kernelsu: false, kernelsuPartial: false, gles32: false,
        proxy: { enabled: true, server: 'socks5://10.0.2.2:7890', apps: ['com.miHoYo.hkrpg', 'com.google.android.gms'], health: 'err' as ProxyHealth, summary: '代理端口 127.0.0.1:7890 未响应（名单内应用已断网保护）' },
        disk: { usedGb: 41.2, freeGb: 214.8, totalGb: 256, low: false, warning: '' },
      },
      {
        index: 4, name: 'mas_4', title: '碧蓝航线 · 活动捞船', gameTag: 'Azur Lane', scene: 'azurlane' as SceneKey, sceneHud: 'STANDBY',
        status: 'offline' as InstanceStatus, headless: false, diagMode: false, bootProgress: 0, bootStep: '', uptimeMin: 0, pid: 0,
        serial: 'emulator-20040', adb: '127.0.0.1:20041', adbPort: 20041, grpcPort: 20042,
        shmReady: false, shotUrl: '', shotSource: '' as ShotSource,
        config: { memoryMb: 4096, cpu: 4, fps: 30, resolution: 720, width: 1280, height: 720, dpiSetting: 0, orientation: 'landscape' as Orientation, diskMode: 'manual' as DiskMode, diskGb: 48, appKeepalive: false, sound: 'off' as SoundMode },
        renderer: 'NVIDIA GeForce RTX 3060 · OpenGL ES 3.0', bridge: 'installed', playStore: false, playStorePartial: false, kernelsu: false, kernelsuPartial: false, gles32: false,
        proxy: { enabled: false, server: '', apps: [], health: 'off' as ProxyHealth, summary: '' },
        disk: { usedGb: 45.2, freeGb: 1.8, totalGb: 47, low: true, warning: '数据盘仅剩 1.8 GB（共 47.0 GB），建议切换自动扩盘或整理磁盘' },
      },
      {
        index: 6, name: 'mas_6', title: '终末地 · 竖屏调试', gameTag: 'Endfield', scene: 'endfield' as SceneKey, sceneHud: 'AIC PROTOCOL',
        status: 'offline' as InstanceStatus, headless: false, diagMode: true, bootProgress: 0, bootStep: '', uptimeMin: 0, pid: 0,
        serial: 'emulator-20060', adb: '127.0.0.1:20061', adbPort: 20061, grpcPort: 20062,
        shmReady: false, shotUrl: '', shotSource: '' as ShotSource,
        config: { memoryMb: 8192, cpu: 6, fps: 60, resolution: 720, width: 720, height: 1280, dpiSetting: 0, orientation: 'portrait' as Orientation, diskMode: 'auto' as DiskMode, diskGb: 256, appKeepalive: false, sound: 'always' as SoundMode },
        renderer: 'NVIDIA GeForce RTX 3060 · Vulkan', bridge: 'pending', playStore: false, playStorePartial: false, kernelsu: false, kernelsuPartial: false, gles32: true,
        proxy: { enabled: false, server: '', apps: [], health: 'off' as ProxyHealth, summary: '' },
        disk: { usedGb: 12.1, freeGb: 243.9, totalGb: 256, low: false, warning: '' },
      },
    ] satisfies Instance[],
    diagnostics: [
      { id: 'path', title: '目录路径', ok: true, blocking: true, detail: 'X:\\ModAVD（ASCII 路径合规，读写权限正常）', advice: '' },
      { id: 'components', title: '核心组件', ok: true, blocking: true, detail: '平台工具 (adb 36.0.0)、Android 14 Google APIs x86_64 镜像就绪', advice: '' },
      { id: 'emulator', title: '模拟器版本', ok: true, blocking: true, detail: 'ModAVD 0.44.1（Android Emulator 37.2.10）', advice: '' },
      { id: 'acceleration', title: '硬件虚拟化', ok: true, blocking: true, detail: 'Windows 虚拟机监控程序平台（WHPX）已启用且可用', advice: '' },
      { id: 'vulkan', title: '显卡 Vulkan', ok: true, blocking: false, detail: '可用显卡：NVIDIA GeForce RTX 3060', advice: '' },
      { id: 'disk', title: '宿主磁盘空间', ok: true, blocking: true, detail: '实例所在盘 E:\\ 剩余 412.6 GB', advice: '' },
    ] satisfies DiagnosticItem[],
    components: [
      { id: 'platform-tools', name: '平台工具（ADB / Fastboot）', version: '36.0.0', installed: true, optional: false, detail: '必需组件' },
      { id: 'emulator', name: 'Android 模拟器核心', version: '37.2.10', installed: true, optional: false, detail: '必需组件' },
      { id: 'system-image', name: 'Android 14 Google APIs x86_64', version: 'API 34 · r07', installed: true, optional: false, detail: '必需组件' },
      { id: 'launcher', name: '轻量桌面 µLauncher', version: '0.6.1', installed: true, optional: true, detail: '可选组件' },
    ] satisfies ComponentItem[],
    playStore: {
      dir: 'X:\\ModAVD\\sdk\\playstore',
      ready: true,
      source: 'download',
      version: 'r07',
      archive: 'x86_64-34_r07.zip',
      downloadBytes: 1580000000,
      installSupported: true,
      files: [
        { name: 'Phonesky.apk', size: 35651584, present: true },
        { name: 'PrebuiltGmsCore.apk', size: 121634816, present: true },
        { name: 'GoogleServicesFramework.apk', size: 8388608, present: true },
        { name: 'GooglePartnerSetup.apk', size: 4194304, present: true },
        { name: 'source.properties', size: 256, present: true },
      ],
    } satisfies PlayStoreComponentStatus,
    kernelsu: {
      dir: 'X:\\ModAVD\\sdk\\kernelsu',
      ready: true,
      source: 'download',
      version: '3.3.1',
      kernelVersion: '6.6.x-android14-x86_64',
      lkmVerMagic: '6.6.x',
      lkmSha256: 'demo',
      lkmVerification: 'official',
      downloadAvailable: true,
      installSupported: true,
      files: [
        { name: 'kernelsu.ko', size: 1245184, present: true, isLkm: true },
        { name: 'ksuinit', size: 524288, present: true },
        { name: 'ksud', size: 3145728, present: true },
        { name: 'KernelSU.apk', size: 4194304, present: true },
        { name: 'meta-overlayfs.zip', size: 262144, present: true },
      ],
    } satisfies KernelSUComponentStatus,
    jobs: [
      { id: 'j-48', kind: 'start', kindLabel: '开机启动', instanceIndex: 2, instanceTitle: '重返未来 1999', state: 'running', progress: 68, message: '正在做开机后调优 · 注入 Vulkan 驱动与 ARM 转译层', advice: '', createdAt: '14:38:12', duration: '22s' },
      { id: 'j-47', kind: 'install', kindLabel: '安装 APK', instanceIndex: 0, instanceTitle: '明日方舟 · 主号', state: 'running', progress: 42, message: '正在推送并校验 arknights-helper-v2.8.apk（18.4 MB）', advice: '', createdAt: '14:38:28', duration: '6s' },
      { id: 'j-46', kind: 'start', kindLabel: '开机启动', instanceIndex: 1, instanceTitle: 'NIKKE · 竖屏日常', state: 'done', progress: 100, message: '实例 1 已就绪（竖屏 1080×1920）', advice: '', createdAt: '13:41:05', duration: '34.8s' },
      { id: 'j-45', kind: 'proxy', kindLabel: '应用代理检查', instanceIndex: 3, instanceTitle: '星穹铁道 · 日常挂机', state: 'failed', progress: 100, message: '代理连不上：127.0.0.1:7890 无程序监听', advice: '请检查宿主机代理客户端是否已开启 Mixed/SOCKS5 端口 7890。', createdAt: '14:21:10', duration: '1.2s' },
    ] satisfies JobItem[],
    logs: [
      { time: '14:38:34', level: 'info', jobId: 'j-48', text: '[mas_2] 安卓内核已就绪（18.7s），开始执行开机后调优' },
      { time: '14:21:11', level: 'error', jobId: 'j-45', text: '[mas_3] modavd-proxyd: dial tcp 10.0.2.2:7890: connection refused' },
    ] satisfies LogEntry[],
  }
}

export function createModAVDStore(): ModAVDStore {
  const params = new URLSearchParams(window.location.search)
  const forceMock = params.get('mock') === '1' || params.get('chrome') === 'clean'
  const savedViewMode = (() => {
    try {
      const v = localStorage.getItem('modavd.viewMode')
      return v === 'list' ? 'list' : 'card'
    } catch {
      return 'card'
    }
  })() as ViewMode

  // Start 100% clean (zero mock data in production); only seed fixtures when explicitly in mock mode.
  const state = reactive<ModAVDState>({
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
    viewMode: savedViewMode,
    selectedIndex: null,
    lastCollect: null,
    managerSettings: {
      loaded: false,
      updateSource: 'github',
      cdk: '',
      cdkSet: false,
      cdkSaved: false,
      checked: false,
      checking: false,
      submitting: false,
      hasUpdate: false,
      latestVersion: '',
      latestSource: '',
      preparedVersion: '',
      canInstall: false,
      updatable: true,
      notUpdatableReason: '',
      lastUpdateError: '',
      lastUpdateAdvice: '',
      actionError: '',
      actionAdvice: '',
      message: '',
      language: 'auto',
      systemLanguage: '',
      languages: [],
    },
    instances: [],
    diagnostics: [],
    components: [],
    playStore: null,
    kernelsu: null,
    jobs: [],
    logs: [],
  })

  const proxyMarks = new Map<number, RawProxyMark>()

  // #361: Per-instance screenshot scheduler (SHM 1s focused / 2.5s unfocused; ADB 5s focused / paused unfocused; paused on modal/hidden)
  interface ShotTracker {
    inFlight: boolean
    nextAt: number
    failCount: number
    source: ShotSource
    blobUrl: string
  }
  const shotTrackers = new Map<number, ShotTracker>()
  let shotsPaused = false

  function setShotsPaused(paused: boolean): void {
    shotsPaused = paused
  }

  function setViewMode(mode: ViewMode): void {
    state.viewMode = mode
    try { localStorage.setItem('modavd.viewMode', mode) } catch { /* ignore */ }
  }

  async function pullInstanceShot(inst: Instance): Promise<void> {
    let tr = shotTrackers.get(inst.index)
    if (!tr) {
      tr = { inFlight: false, nextAt: 0, failCount: 0, source: inst.shotSource || (inst.shmReady ? 'shm' : 'adb'), blobUrl: '' }
      shotTrackers.set(inst.index, tr)
    }
    const now = Date.now()
    if (tr.inFlight || now < tr.nextAt) return
    const focused = document.hasFocus()
    // #361: ADB shots do NOT refresh when window is unfocused
    if (!focused && tr.source !== 'shm') return

    tr.inFlight = true
    try {
      const res = await fetch(`/api/instances/${inst.index}/screenshot`, { credentials: 'same-origin', cache: 'no-store' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const headerSrc = (res.headers.get('X-Shot-Source') || '').toLowerCase()
      tr.source = headerSrc === 'shm' ? 'shm' : (headerSrc === 'adb' ? 'adb' : (inst.shmReady ? 'shm' : 'adb'))
      const blob = await res.blob()
      const nextUrl = URL.createObjectURL(blob)
      if (tr.blobUrl) URL.revokeObjectURL(tr.blobUrl)
      tr.blobUrl = nextUrl
      inst.shotUrl = nextUrl
      inst.shotSource = tr.source
      tr.failCount = 0
      const interval = tr.source === 'shm' ? (document.hasFocus() ? 1000 : 2500) : 5000
      tr.nextAt = Date.now() + interval
    } catch {
      tr.failCount = Math.min(tr.failCount + 1, 5)
      const backoff = Math.min(30000, 3000 * (2 ** (tr.failCount - 1)))
      tr.nextAt = Date.now() + backoff
    } finally {
      tr.inFlight = false
    }
  }

  function tickScreenshots(): void {
    if (!state.liveMode || document.hidden || shotsPaused) return
    for (const inst of state.instances) {
      if (inst.status === 'online') {
        void pullInstanceShot(inst)
      } else {
        const tr = shotTrackers.get(inst.index)
        if (tr?.blobUrl) {
          URL.revokeObjectURL(tr.blobUrl)
          tr.blobUrl = ''
        }
        inst.shotUrl = ''
      }
    }
  }

  function loadMockData(): void {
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
    state.playStore = f.playStore
    state.kernelsu = f.kernelsu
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

  function flashNotice(text: string): void {
    state.notice = text
    setTimeout(() => {
      if (state.notice === text) state.notice = ''
    }, 4500)
  }

  function applyLiveList(payload: RawListPayload | null | undefined): void {
    if (!payload || !Array.isArray(payload.instances)) return
    state.liveMode = true
    state.loaded = true
    state.loadError = ''
    if (payload.root !== undefined) state.root = payload.root
    if (payload.version !== undefined && payload.version !== '') state.version = payload.version
    if (payload.build_id !== undefined && payload.build_id !== '') state.buildId = payload.build_id
    if (payload.adb_server_port) state.adbPort = payload.adb_server_port
    const prevMap = new Map(state.instances.map((i) => [i.index, i]))
    state.instances = payload.instances.map((raw) => {
      const prev = prevMap.get(raw.index)
      return mapInstance(
        raw,
        prev?.shotUrl || '',
        prev?.shotSource || '',
        proxyMarks.get(raw.index) || null,
      )
    })
    const firstWithHostFree = payload.instances.find((i) => (i.data_space?.host_free_bytes ?? 0) > 0)
    if (firstWithHostFree?.data_space?.host_free_bytes) {
      state.hostFreeGb = +(firstWithHostFree.data_space.host_free_bytes / 2 ** 30).toFixed(1)
    }
  }

  function applyCheck(chk: RawCheckPayload | null | undefined): void {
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

  function applyComponents(res: RawComponentsPayload | RawComponentItem[] | null | undefined): void {
    state.componentsLoaded = true
    const list = Array.isArray(res) ? res : (Array.isArray(res?.components) ? res.components : [])
    state.components = list.map((c) => ({
      id: c.id,
      name: c.name,
      version: c.version ? (c.build ? `${c.version} (${c.build})` : c.version) : (c.installed ? '已安装' : '未安装'),
      installed: !!c.installed,
      optional: !!c.optional,
      detail: c.optional ? '可选组件' : '必需组件',
    }))
    if (!Array.isArray(res) && res?.play_store) {
      const ps = res.play_store
      state.playStore = {
        dir: ps.dir || '',
        ready: !!ps.ready,
        source: ps.source || '',
        version: ps.version || '',
        archive: ps.archive || '',
        downloadBytes: ps.download_bytes || 0,
        installSupported: ps.install_supported !== false,
        files: Array.isArray(ps.files)
          ? ps.files.map((f) => ({
              name: f.name,
              guest: f.guest,
              size: f.size || 0,
              present: !!f.present,
            }))
          : [],
      }
    }
    if (!Array.isArray(res) && res?.kernelsu) {
      const k = res.kernelsu
      state.kernelsu = {
        dir: k.dir || '',
        ready: !!k.ready,
        source: k.source || '',
        version: k.version || '',
        kernelVersion: k.kernel_version || '',
        lkmVerMagic: k.lkm_vermagic || '',
        lkmSha256: k.lkm_sha256 || '',
        lkmVerification: k.lkm_verification || '',
        downloadAvailable: !!k.download_available,
        installSupported: k.install_supported !== false,
        files: Array.isArray(k.files)
          ? k.files.map((f) => ({
              name: f.name,
              aliases: f.aliases,
              size: f.size || 0,
              present: !!f.present,
              isLkm: !!f.is_lkm,
              downloadUrl: f.download_url,
            }))
          : [],
      }
    }
  }

  function applyUpdate(u: RawUpdatePayload | null | undefined): void {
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
    ms.preparedVersion = u.prepared_version ? String(u.prepared_version).replace(/^v/, '') : ''
    ms.canInstall = !!u.can_install
    ms.updatable = u.updatable !== false
    ms.notUpdatableReason = u.not_updatable_reason || ''
    ms.message = u.message || ''
    if (u.error?.message) {
      ms.lastUpdateError = u.error.message
      ms.lastUpdateAdvice = u.error.advice || ''
    } else if (u.last_update_failure?.message) {
      ms.lastUpdateError = u.last_update_failure.message
      ms.lastUpdateAdvice = u.last_update_failure.advice || ''
    } else if (u.last_result && u.last_result.action && !u.last_result.ok) {
      ms.lastUpdateError = u.last_result.error || '更新未成功'
      ms.lastUpdateAdvice = u.last_result.advice || ''
    } else {
      ms.lastUpdateError = ''
      ms.lastUpdateAdvice = ''
    }
  }

  function recordCollectResult(raw: RawJob): void {
    if (raw.kind !== 'collect-info' || raw.state !== 'done' || !raw.result) return
    const bytes = raw.result.zip_bytes || 0
    state.lastCollect = {
      jobId: raw.id,
      zipPath: raw.result.zip_path || '',
      zipBytes: bytes,
      zipSize: raw.result.zip_size || (bytes > 0 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : ''),
      privacyNote: raw.result.privacy_note || '',
      over25Mb: bytes > 25 * 1024 * 1024,
    }
  }

  function mapJob(raw: RawJob): JobItem {
    const kindLabels: Record<string, string> = {
      start: '开机启动', stop: '关机', create: '新建实例', install: '安装 APK',
      'disk-trim': '回收磁盘空间', 'disk-compact': '整理磁盘', clone: '复制实例',
      'collect-info': '收集问题信息', components: '补全组件', update: '整包更新',
      'playstore-install': '补全 Play 商店', 'playstore-uninstall': '移除 Play 商店',
      'playstore-import': '导入 Play 商店文件',
      'ksu-install': '启用 KernelSU', 'ksu-uninstall': '移除 KernelSU',
      'ksu-import': '准备 KernelSU 组件',
      'ksu-module-install': '导入 KernelSU 模块', 'ksu-module-remove': '移除 KernelSU 模块',
    }
    const inst = state.instances.find((i) => i.index === raw.index)
    const pct = raw.progress?.total
      ? Math.round(((raw.progress.done ?? 0) / raw.progress.total) * 100)
      : (raw.state === 'done' ? 100 : 0)
    recordCollectResult(raw)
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

  async function refreshCheck(force = false): Promise<void> {
    if (!state.liveMode) return
    try {
      const chk = await apiJson<RawCheckPayload>('GET', force ? '/api/check?refresh=1' : '/api/check')
      applyCheck(chk)
      const comps = await apiJson<RawComponentsPayload>('GET', '/api/components').catch(() => null)
      if (comps) applyComponents(comps)
    } catch (e) {
      flashNotice(`电脑检查失败：${errorMessage(e)}`)
    }
  }

  async function initLiveBackend(): Promise<void> {
    if (forceMock) return
    try {
      const list = await apiJson<RawListPayload>('GET', '/api/instances')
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
    apiJson<RawInfoPayload>('GET', '/api/info').then((info) => {
      if (!info) return
      if (info.version && !state.version) state.version = String(info.version).replace(/^v/, '')
      const rootDir = info.root?.root || info.root?.path
      if (rootDir && !state.root) state.root = rootDir
      const buildId = info.root?.build_id || info.root?.emulator_version
      if (buildId && !state.buildId) state.buildId = String(buildId)
    }).catch(() => {})
    apiJson<RawCheckPayload>('GET', '/api/check').then(applyCheck).catch(() => { state.checkLoaded = true })
    apiJson<RawComponentsPayload>('GET', '/api/components').then(applyComponents).catch(() => { state.componentsLoaded = true })
    apiJson<RawJob[] | { jobs?: RawJob[] }>('GET', '/api/jobs').then((res) => {
      const list = Array.isArray(res) ? res : (res?.jobs || [])
      state.jobs = list.map(mapJob)
    }).catch(() => {})
    apiJson<RawUpdatePayload>('GET', '/api/update').then(applyUpdate).catch(() => { state.managerSettings.loaded = true })
    apiJson<RawLocalePayload>('GET', '/api/locale').then((loc) => {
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
      es.addEventListener('instances', (ev: MessageEvent<string>) => {
        try { applyLiveList(JSON.parse(ev.data) as RawListPayload) } catch { /* ignore */ }
      })
      es.addEventListener('proxy', (ev: MessageEvent<string>) => {
        try {
          const data = JSON.parse(ev.data) as { marks?: RawProxyMark[] }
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
      es.addEventListener('update', (ev: MessageEvent<string>) => {
        try { applyUpdate(JSON.parse(ev.data) as RawUpdatePayload) } catch { /* ignore */ }
      })
      es.addEventListener('job', (ev: MessageEvent<string>) => {
        try {
          const raw = JSON.parse(ev.data) as RawJob
          const j = mapJob(raw)
          const idx = state.jobs.findIndex((x) => x.id === j.id)
          if (idx >= 0) state.jobs[idx] = j
          else state.jobs.unshift(j)
          const inst = state.instances.find((x) => x.index === j.instanceIndex)
          if (inst && j.kind === 'start' && j.state === 'running') {
            inst.status = 'starting'
            if (j.progress > 0) inst.bootProgress = j.progress
            if (j.message) inst.bootStep = j.message
          }
          if (j.kind === 'components' && j.state === 'done') {
            void refreshCheck(true)
          }
          if ((j.kind === 'ksu-import' || j.kind === 'playstore-import') && j.state !== 'running') {
            apiJson<RawComponentsPayload>('GET', '/api/components').then(applyComponents).catch(() => {})
          }
          if (j.kind === 'update' && j.state === 'failed') {
            state.managerSettings.actionError = j.message || '更新失败'
            state.managerSettings.actionAdvice = j.advice || ''
            flashNotice(`更新失败：${j.message || '请查看日志'}`)
          } else if (j.kind === 'update' && j.state === 'done') {
            state.managerSettings.actionError = ''
            state.managerSettings.actionAdvice = ''
            const r = raw.result as { handoff?: boolean; message?: string } | undefined
            flashNotice(r?.handoff
              ? '正在换上新版：管理器窗口即将自动关闭并在更新后重新打开'
              : (r?.message || '更新任务已完成'))
          }
        } catch { /* ignore */ }
      })
      es.addEventListener('log', (ev: MessageEvent<string>) => {
        try {
          const l = JSON.parse(ev.data) as RawLogEvent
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

    // #361: Adaptive screenshot loop (checks every 400ms against per-instance SHM/ADB/focus cadence)
    setInterval(tickScreenshots, 400)
    window.addEventListener('focus', tickScreenshots)
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) tickScreenshots()
    })
  }

  const stats = computed<ModAVDStats>(() => {
    const total = state.instances.length
    const online = state.instances.filter((i) => i.status === 'online').length
    const starting = state.instances.filter((i) => i.status === 'starting' || i.status === 'creating').length
    const activeMemGb = Math.round(
      state.instances
        .filter((i) => i.status !== 'offline' && i.status !== 'create_failed')
        .reduce((acc, i) => acc + i.config.memoryMb, 0) / 1024,
    )
    const runningJobs = state.jobs.filter((j) => j.state === 'running').length
    const failedJobs = state.jobs.filter((j) => j.state === 'failed').length
    const lowDiskCount = state.instances.filter((i) => i.disk.low).length
    const proxyErrorCount = state.instances.filter((i) => i.proxy.health === 'err').length
    const passedChecks = state.diagnostics.filter((d) => d.ok).length
    const totalChecks = state.diagnostics.length
    const blockingFailedCount = state.diagnostics.filter((d) => d.blocking && !d.ok).length
    const allChecksPass = totalChecks > 0 && passedChecks === totalChecks
    const missingRequired = state.components.filter((c) => !c.optional && !c.installed).length
    const missingOptional = state.components.filter((c) => !c.installed).length
    const used = new Set(state.instances.map((i) => i.index))
    let nextFreeIndex = 0
    while (used.has(nextFreeIndex) || nextFreeIndex === 5) nextFreeIndex++
    const nextAdbPort = 20001 + nextFreeIndex * 10
    return {
      total, online, starting, activeMemGb, runningJobs, failedJobs,
      lowDiskCount, proxyErrorCount, passedChecks, totalChecks, blockingFailedCount,
      allChecksPass, missingRequired, missingOptional, nextFreeIndex, nextAdbPort,
    }
  })

  const filteredInstances = computed<Instance[]>(() => {
    const q = state.searchQuery.trim().toLowerCase()
    return state.instances.filter((inst) => {
      if (state.statusFilter === 'online' && inst.status !== 'online') return false
      if (state.statusFilter === 'busy' && inst.status !== 'starting' && inst.status !== 'creating') return false
      if (state.statusFilter === 'offline' && inst.status !== 'offline') return false
      if (!q) return true
      return (
        inst.title.toLowerCase().includes(q)
        || inst.name.toLowerCase().includes(q)
        || inst.adb.includes(q)
      )
    })
  })

  async function togglePower(inst: Instance, force = false): Promise<void> {
    if (state.liveMode) {
      try {
        if (inst.status === 'online' || force) {
          await apiJson('POST', `/api/instances/${inst.index}/stop`, { force })
          flashNotice(`${inst.title} 已发起${force ? '强制' : ''}关机`)
        } else if (inst.status === 'offline') {
          inst.status = 'starting'
          inst.bootProgress = 0
          inst.bootStep = '正在拉起模拟器…'
          await apiJson('POST', `/api/instances/${inst.index}/start`, {})
          flashNotice(`${inst.title} 正在开机`)
        }
      } catch (e) {
        flashNotice(`操作失败：${errorMessage(e)}`)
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

  function upsertRawJob(raw: RawJob | null | undefined): void {
    if (!raw || !raw.id) return
    const j = mapJob(raw)
    const idx = state.jobs.findIndex((x) => x.id === j.id)
    if (idx >= 0) state.jobs[idx] = j
    else state.jobs.unshift(j)
  }

  async function createInstance(payload: CreateInstancePayload): Promise<ActionResult> {
    if (state.liveMode) {
      try {
        const body: Record<string, unknown> = {
          title: payload.title.trim(),
          memory_mb: payload.memoryMb,
          cpu: payload.cpu,
          fps: payload.fps,
          resolution: payload.resolution,
          dpi: payload.dpiSetting || 0,
          orientation: payload.orientation,
        }
        if (payload.diskMode === 'manual') body.data_partition_gb = Math.max(16, Math.round(payload.diskGb || 64))
        const rawJob = await apiJson<RawJob>('POST', '/api/instances', body)
        upsertRawJob(rawJob)
        flashNotice(`已开始创建实例「${payload.title.trim() || `实例 ${stats.value.nextFreeIndex}`}」`)
        return { ok: true }
      } catch (e) {
        const msg = errorMessage(e)
        const advice = e instanceof ApiError ? e.advice : undefined
        flashNotice(`新建实例失败：${msg}`)
        return { ok: false, error: msg, advice }
      }
    }
    const nextIdx = stats.value.nextFreeIndex
    const consolePort = 20000 + nextIdx * 10
    const isPortrait = payload.orientation === 'portrait'
    const shortSide = payload.resolution === 1080 ? 1080 : 720
    const longSide = payload.resolution === 1080 ? 1920 : 1280
    const gb = payload.diskMode === 'auto' ? 256 : Math.max(16, Math.round(payload.diskGb || 64))
    state.instances.push({
      index: nextIdx, name: `mas_${nextIdx}`, title: payload.title.trim() || `新实例 ${nextIdx}`,
      gameTag: '', scene: isPortrait ? 'portrait_game' : 'arknights', sceneHud: '', status: 'offline',
      headless: false, diagMode: false, bootProgress: 0, bootStep: '', uptimeMin: 0, pid: 0,
      serial: `emulator-${consolePort}`, adb: `127.0.0.1:${consolePort + 1}`,
      adbPort: consolePort + 1, grpcPort: consolePort + 2, shmReady: false, shotUrl: '', shotSource: '',
      config: {
        memoryMb: payload.memoryMb, cpu: payload.cpu, fps: payload.fps,
        resolution: payload.resolution, width: isPortrait ? shortSide : longSide,
        height: isPortrait ? longSide : shortSide, dpiSetting: payload.dpiSetting,
        orientation: payload.orientation, diskMode: payload.diskMode, diskGb: gb,
        appKeepalive: false, sound: 'off',
      },
      renderer: '', bridge: 'installed', playStore: false, playStorePartial: false, kernelsu: false, kernelsuPartial: false, gles32: false,
      proxy: { enabled: false, server: '', apps: [], health: 'off', summary: '' },
      disk: { usedGb: 0, freeGb: gb, totalGb: gb, low: false, warning: '' },
    })
    return { ok: true }
  }

  async function saveInstanceSettings(inst: Instance): Promise<ActionResult> {
    if (!state.liveMode) {
      flashNotice(`演示模式：已保存「${inst.title}」的设置`)
      return { ok: true }
    }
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
        sound: inst.config.sound,
      })
      flashNotice(`已保存「${inst.title}」的设置`)
      return { ok: true }
    } catch (e) {
      const msg = errorMessage(e)
      const advice = e instanceof ApiError ? e.advice : undefined
      flashNotice(`保存设置失败：${msg}`)
      return { ok: false, error: msg, advice }
    }
  }

  // #378: Silent save on update source switch (only toast on error)
  async function setUpdateSource(source: UpdateSource): Promise<void> {
    const prev = state.managerSettings.updateSource
    state.managerSettings.updateSource = source
    if (!state.liveMode) return
    try {
      const res = await apiJson<RawUpdatePayload>('POST', '/api/update/settings', { source })
      applyUpdate(res)
    } catch (e) {
      state.managerSettings.updateSource = prev
      flashNotice(`保存更新源失败：${errorMessage(e)}`)
    }
  }

  async function saveCdk(value: string): Promise<void> {
    const trimmed = value.trim()
    if (!state.liveMode) {
      state.managerSettings.cdkSet = !!trimmed
      state.managerSettings.cdkSaved = !!trimmed
      state.managerSettings.cdk = ''
      return
    }
    try {
      const res = await apiJson<RawUpdatePayload>('POST', '/api/update/settings', { cdk: trimmed })
      applyUpdate(res)
      state.managerSettings.cdk = ''
      state.managerSettings.cdkSaved = !!trimmed
    } catch (e) {
      flashNotice(`保存 CDK 失败：${errorMessage(e)}`)
    }
  }

  async function checkUpdate(): Promise<void> {
    state.managerSettings.actionError = ''
    state.managerSettings.actionAdvice = ''
    if (!state.liveMode) {
      flashNotice('演示模式：已模拟检查更新')
      return
    }
    state.managerSettings.checking = true
    try {
      const res = await apiJson<RawUpdatePayload>('POST', '/api/update/check', {})
      applyUpdate(res)
      if (res?.error?.message) {
        state.managerSettings.actionError = res.error.message
        state.managerSettings.actionAdvice = res.error.advice || ''
      } else if (res?.update_available && res.latest_version) {
        flashNotice(`发现新版本 ${res.latest_version}`)
      } else {
        flashNotice('当前已是最新版本')
      }
    } catch (e) {
      state.managerSettings.checking = false
      const msg = errorMessage(e)
      state.managerSettings.actionError = msg
      state.managerSettings.actionAdvice = e instanceof ApiError ? (e.advice || '') : ''
      flashNotice(`检查更新失败：${msg}`)
    }
  }

  async function applyUpdateNow(confirmed?: number[]): Promise<boolean> {
    state.managerSettings.actionError = ''
    state.managerSettings.actionAdvice = ''
    if (!state.liveMode) {
      flashNotice('演示模式：生产环境将调用 /api/update/apply')
      return true
    }
    state.managerSettings.submitting = true
    try {
      const body = confirmed ? { confirmed } : {}
      const rawJob = await apiJson<RawJob>('POST', '/api/update/apply', body)
      if (rawJob && rawJob.id) {
        const j = mapJob(rawJob)
        const idx = state.jobs.findIndex((x) => x.id === j.id)
        if (idx >= 0) state.jobs[idx] = j
        else state.jobs.unshift(j)
      }
      flashNotice('已开始下载并准备更新…')
      return true
    } catch (e) {
      const msg = errorMessage(e)
      state.managerSettings.actionError = msg
      state.managerSettings.actionAdvice = e instanceof ApiError ? (e.advice || '') : ''
      flashNotice(`启动更新失败：${msg}`)
      return false
    } finally {
      state.managerSettings.submitting = false
    }
  }

  async function cancelJob(id: string): Promise<void> {
    if (!id || !state.liveMode) return
    try {
      await apiJson('POST', `/api/jobs/${encodeURIComponent(id)}/cancel`, {})
      flashNotice('已请求取消任务')
    } catch (e) {
      flashNotice(`取消任务失败：${errorMessage(e)}`)
    }
  }

  async function togglePlayStore(inst: Instance): Promise<void> {
    if (!state.liveMode) {
      inst.playStore = !inst.playStore
      return
    }
    try {
      const path = inst.playStore ? 'playstore-uninstall' : 'playstore-install'
      await apiJson('POST', `/api/instances/${inst.index}/${path}`, {})
      flashNotice(inst.playStore ? `已开始从「${inst.title}」移除 Google Play` : `已开始为「${inst.title}」补全 Google Play`)
    } catch (e) {
      flashNotice(`Play 商店操作失败：${errorMessage(e)}`)
    }
  }

  async function setLocalePreference(pref: string): Promise<void> {
    state.managerSettings.language = pref
    if (!state.liveMode) return
    try {
      await apiJson('PUT', '/api/locale', { preference: pref })
      window.location.reload()
    } catch (e) {
      flashNotice(`切换语言失败：${errorMessage(e)}`)
    }
  }

  async function openRootFolder(): Promise<void> {
    if (!state.liveMode) return
    try {
      await apiJson('POST', '/api/open', { what: 'root' })
    } catch (e) {
      flashNotice(`打开根目录失败：${errorMessage(e)}`)
    }
  }

  // #382: Open in system default browser (backend /api/open homepage -> WebView2 host openExternal -> window.open)
  async function openHomepage(): Promise<void> {
    const url = 'https://github.com/ModAVD/ModAVD'
    if (state.liveMode) {
      try {
        await apiJson('POST', '/api/open', { what: 'homepage' })
        return
      } catch {
        // Fallback when running against a backend without "homepage" support yet
      }
    }
    if (openExternalURL(url)) return
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  async function openCollectFolder(jobId: string): Promise<void> {
    if (!state.liveMode || !jobId) return
    try {
      await apiJson('POST', '/api/open', { what: 'collect-info', job: jobId })
    } catch (e) {
      flashNotice(`打开目录失败：${errorMessage(e)}`)
    }
  }

  async function collectDiagnostics(selectedIndexes?: number[]): Promise<ActionResult> {
    if (!state.liveMode) {
      const count = selectedIndexes ? selectedIndexes.length : state.instances.length
      flashNotice(`演示模式：已模拟收集 ${count} 台实例的问题包`)
      return { ok: true }
    }
    try {
      const body = selectedIndexes && selectedIndexes.length > 0 && selectedIndexes.length < state.instances.length
        ? { instances: selectedIndexes }
        : {}
      const rawJob = await apiJson<RawJob>('POST', '/api/diag/collect', body)
      upsertRawJob(rawJob)
      flashNotice('已开始收集问题诊断包，可在问题反馈页或活动日志查看进度')
      return { ok: true }
    } catch (e) {
      const msg = errorMessage(e)
      const advice = e instanceof ApiError ? e.advice : undefined
      flashNotice(`收集失败：${msg}`)
      return { ok: false, error: msg, advice }
    }
  }

  async function copyReportConfig(): Promise<void> {
    if (!state.liveMode) {
      flashNotice('演示模式：已复制配置摘要')
      return
    }
    try {
      const res = await apiJson<string | { text?: string }>('GET', '/api/diag/report-config')
      const text = typeof res === 'string' ? res : (res?.text || JSON.stringify(res, null, 2))
      await navigator.clipboard?.writeText(text)
      flashNotice('配置信息已复制到剪贴板')
    } catch (e) {
      flashNotice(`复制配置失败：${errorMessage(e)}`)
    }
  }

  async function trimDisk(inst: Instance): Promise<void> {
    if (!state.liveMode) return
    try {
      await apiJson('POST', `/api/instances/${inst.index}/disk-trim`, {})
      flashNotice(`已对「${inst.title}」触发磁盘空间回收`)
    } catch (e) {
      flashNotice(`回收失败：${errorMessage(e)}`)
    }
  }

  async function compactDisk(inst: Instance): Promise<void> {
    if (!state.liveMode) {
      flashNotice(`演示模式：已对「${inst.title}」发起整理磁盘`)
      return
    }
    try {
      upsertRawJob(await apiJson<RawJob>('POST', `/api/instances/${inst.index}/disk-compact`, {}))
      flashNotice(`已对「${inst.title}」发起整理磁盘，可在活动日志查看进度`)
    } catch (e) {
      flashNotice(`整理磁盘失败：${errorMessage(e)}`)
    }
  }

  async function sendInputTap(inst: Instance, x: number, y: number): Promise<void> {
    if (!state.liveMode) return
    try {
      await apiJson('POST', `/api/instances/${inst.index}/input`, { type: 'tap', x, y })
    } catch (e) {
      flashNotice(`发送点击失败：${errorMessage(e)}`)
    }
  }

  async function sendInputKey(inst: Instance, key: 'back' | 'home' | 'recents'): Promise<void> {
    if (!state.liveMode) return
    try {
      await apiJson('POST', `/api/instances/${inst.index}/input`, { type: 'key', key })
    } catch (e) {
      flashNotice(`发送按键失败：${errorMessage(e)}`)
    }
  }

  async function importPlayStore(files: File[]): Promise<boolean> {
    if (!files.length) return false
    if (!state.liveMode) {
      if (state.playStore) {
        state.playStore.ready = true
        state.playStore.files.forEach((f) => { f.present = true })
      }
      flashNotice(`演示模式：已模拟导入 ${files.length} 个 Google Play 商店文件`)
      return true
    }
    try {
      const fd = new FormData()
      for (const f of files) fd.append('file', f, f.name)
      upsertRawJob(await apiJson<RawJob>('POST', '/api/components/import-playstore', fd))
      flashNotice(`已提交导入 ${files.length} 个 Google Play 商店文件，可在活动日志查看进度`)
      return true
    } catch (e) {
      flashNotice(`导入 Google Play 商店文件失败：${errorMessage(e)}`)
      return false
    }
  }

  async function installPlayStore(inst: Instance): Promise<KernelSUActionResult> {
    if (!state.liveMode) {
      inst.playStore = true
      inst.playStorePartial = false
      flashNotice(`演示模式：已为「${inst.title}」补全 Google Play 商店`)
      return { ok: true }
    }
    try {
      upsertRawJob(await apiJson<RawJob>('POST', `/api/instances/${inst.index}/playstore-install`, {}))
      flashNotice(`已开始为「${inst.title}」补全 Google Play 商店，可在活动日志查看进度`)
      return { ok: true }
    } catch (e) {
      if (e instanceof ApiError && e.details?.reason === 'playstore_files_missing') {
        void apiJson<RawComponentsPayload>('GET', '/api/components').then(applyComponents).catch(() => {})
        flashNotice('尚未备齐 Google Play 商店的 5 个文件，请先下载或导入')
        return { ok: false, missingFiles: true, error: e.message, advice: e.advice }
      }
      const msg = errorMessage(e)
      const advice = e instanceof ApiError ? e.advice : undefined
      flashNotice(`补全 Google Play 商店失败：${msg}`)
      return { ok: false, error: msg, advice }
    }
  }

  async function uninstallPlayStore(inst: Instance): Promise<ActionResult> {
    if (!state.liveMode) {
      inst.playStore = false
      inst.playStorePartial = false
      flashNotice(`演示模式：已从「${inst.title}」移除 Google Play 商店`)
      return { ok: true }
    }
    try {
      upsertRawJob(await apiJson<RawJob>('POST', `/api/instances/${inst.index}/playstore-uninstall`, {}))
      flashNotice(`已开始从「${inst.title}」移除 Google Play 商店，可在活动日志查看进度`)
      return { ok: true }
    } catch (e) {
      const msg = errorMessage(e)
      const advice = e instanceof ApiError ? e.advice : undefined
      flashNotice(`移除 Google Play 商店失败：${msg}`)
      return { ok: false, error: msg, advice }
    }
  }

  async function copyGsfId(inst: Instance): Promise<void> {
    if (!state.liveMode) {
      const demo = '3849201948271640123'
      navigator.clipboard?.writeText(demo).catch(() => {})
      flashNotice(`演示模式：已复制 GSF ID ${demo}`)
      return
    }
    try {
      const res = await apiJson<{ decimal?: string; hex?: string }>('GET', `/api/instances/${inst.index}/playstore-gsfid`)
      const val = res?.decimal || res?.hex || ''
      if (!val) {
        flashNotice('还没有 GSF ID：请开机联网等待一两分钟后再试')
        return
      }
      navigator.clipboard?.writeText(val).catch(() => {})
      flashNotice(`已复制 GSF ID：${val}（可到 google.com/android/uncertified 登记）`)
    } catch (e) {
      if (e instanceof ApiError && e.details?.reason === 'no_gsf_id') {
        flashNotice('还没有 GSF ID：实例里的 Google 服务框架联网登记后才有，请稍后再试')
        return
      }
      flashNotice(`读取 GSF ID 失败：${errorMessage(e)}`)
    }
  }

  async function fetchKernelSU(): Promise<boolean> {
    if (!state.liveMode) {
      if (state.kernelsu) {
        state.kernelsu.ready = true
        state.kernelsu.files.forEach((f) => { f.present = true })
      }
      flashNotice('演示模式：已模拟下载并校验 KernelSU 官方组件')
      return true
    }
    try {
      upsertRawJob(await apiJson<RawJob>('POST', '/api/components/fetch-ksu', {}))
      flashNotice('已开始下载并校验 KernelSU 组件，可在活动日志查看进度')
      return true
    } catch (e) {
      flashNotice(`下载 KernelSU 组件失败：${errorMessage(e)}`)
      return false
    }
  }

  async function importKernelSU(files: File[]): Promise<boolean> {
    if (!files.length) return false
    if (!state.liveMode) {
      if (state.kernelsu) state.kernelsu.ready = true
      flashNotice(`演示模式：已模拟导入 ${files.length} 个 KernelSU 组件文件`)
      return true
    }
    try {
      const fd = new FormData()
      for (const f of files) fd.append('file', f, f.name)
      upsertRawJob(await apiJson<RawJob>('POST', '/api/components/import-ksu', fd))
      flashNotice(`已提交导入 ${files.length} 个 KernelSU 组件文件，可在活动日志查看进度`)
      return true
    } catch (e) {
      flashNotice(`导入 KernelSU 组件失败：${errorMessage(e)}`)
      return false
    }
  }

  async function installKernelSU(inst: Instance): Promise<KernelSUActionResult> {
    if (!state.liveMode) {
      inst.kernelsu = true
      inst.kernelsuPartial = false
      flashNotice(`演示模式：已为「${inst.title}」启用 KernelSU`)
      return { ok: true }
    }
    try {
      upsertRawJob(await apiJson<RawJob>('POST', `/api/instances/${inst.index}/ksu-install`, {}))
      flashNotice(`已开始为「${inst.title}」启用 KernelSU，可在活动日志查看进度`)
      return { ok: true }
    } catch (e) {
      if (e instanceof ApiError && e.details?.reason === 'kernelsu_files_missing') {
        void apiJson<RawComponentsPayload>('GET', '/api/components').then(applyComponents).catch(() => {})
        flashNotice('尚未备齐 KernelSU 的 5 个组件文件，请先下载或导入')
        return { ok: false, missingFiles: true, error: e.message, advice: e.advice }
      }
      const msg = errorMessage(e)
      const advice = e instanceof ApiError ? e.advice : undefined
      flashNotice(`启用 KernelSU 失败：${msg}`)
      return { ok: false, error: msg, advice }
    }
  }

  async function uninstallKernelSU(inst: Instance, purge: boolean): Promise<ActionResult> {
    if (!state.liveMode) {
      inst.kernelsu = false
      inst.kernelsuPartial = false
      flashNotice(`演示模式：已为「${inst.title}」移除 KernelSU`)
      return { ok: true }
    }
    try {
      upsertRawJob(await apiJson<RawJob>('POST', `/api/instances/${inst.index}/ksu-uninstall`, { purge }))
      flashNotice(`已开始为「${inst.title}」移除 KernelSU，可在活动日志查看进度`)
      return { ok: true }
    } catch (e) {
      const msg = errorMessage(e)
      const advice = e instanceof ApiError ? e.advice : undefined
      flashNotice(`移除 KernelSU 失败：${msg}`)
      return { ok: false, error: msg, advice }
    }
  }

  const demoKsuModules = reactive<Record<number, KernelSUModule[]>>({
    0: [
      { id: 'rezygisk', name: 'ReZygisk', version: 'v1.0.0-rc.2', author: 'PerformanC', description: 'Standalone Zygisk implementation for KernelSU', enabled: true },
      { id: 'lsposed', name: 'LSPosed (Vector)', version: 'v1.10.1', author: 'JingMatrix', description: 'ART hooking framework', enabled: true },
    ],
  })

  async function listKernelSUModules(inst: Instance): Promise<KernelSUModule[]> {
    if (!state.liveMode) {
      return [...(demoKsuModules[inst.index] || [])]
    }
    const res = await apiJson<{ index?: number; modules?: KernelSUModule[] }>('GET', `/api/instances/${inst.index}/ksu-modules`)
    return Array.isArray(res?.modules) ? res.modules : []
  }

  async function installKernelSUModules(inst: Instance, files: File[]): Promise<ActionResult> {
    if (!files.length) return { ok: false, error: '未选择模块文件' }
    if (!state.liveMode) {
      const list = demoKsuModules[inst.index] || (demoKsuModules[inst.index] = [])
      for (const f of files) {
        const id = f.name.replace(/\.zip$/i, '')
        if (!list.some((m) => m.id === id)) {
          list.push({ id, name: id, version: 'local', description: '演示导入模块', enabled: true })
        }
      }
      flashNotice(`演示模式：已向「${inst.title}」导入 ${files.length} 个 KernelSU 模块`)
      return { ok: true }
    }
    try {
      const fd = new FormData()
      for (const f of files) fd.append('file', f, f.name)
      upsertRawJob(await apiJson<RawJob>('POST', `/api/instances/${inst.index}/ksu-modules/install`, fd))
      flashNotice(`正在向「${inst.title}」刷入 ${files.length} 个 KernelSU 模块并冷启动生效`)
      return { ok: true }
    } catch (e) {
      const msg = errorMessage(e)
      const advice = e instanceof ApiError ? e.advice : undefined
      flashNotice(`导入 KernelSU 模块失败：${msg}`)
      return { ok: false, error: msg, advice }
    }
  }

  async function removeKernelSUModule(inst: Instance, id: string): Promise<ActionResult> {
    if (!id) return { ok: false, error: '缺少模块 ID' }
    if (!state.liveMode) {
      const list = demoKsuModules[inst.index]
      if (list) demoKsuModules[inst.index] = list.filter((m) => m.id !== id)
      flashNotice(`演示模式：已移除模块 ${id}`)
      return { ok: true }
    }
    try {
      upsertRawJob(await apiJson<RawJob>('POST', `/api/instances/${inst.index}/ksu-modules/remove`, { id }))
      flashNotice(`已开始从「${inst.title}」移除模块 ${id}`)
      return { ok: true }
    } catch (e) {
      const msg = errorMessage(e)
      const advice = e instanceof ApiError ? e.advice : undefined
      flashNotice(`移除 KernelSU 模块失败：${msg}`)
      return { ok: false, error: msg, advice }
    }
  }

  async function getComponentSource(): Promise<ComponentSourceState> {
    if (!state.liveMode) return { source: 'auto', mirrorUrls: [], configured: false }
    const res = await apiJson<{ source?: ComponentSource; mirror_urls?: string[]; configured?: boolean }>('GET', '/api/components/source')
    return {
      source: res?.source || 'auto',
      mirrorUrls: Array.isArray(res?.mirror_urls) ? res.mirror_urls : [],
      configured: !!res?.configured,
    }
  }

  async function saveComponentSource(source: ComponentSource, mirrorUrls: string[]): Promise<ComponentSourceState> {
    if (!state.liveMode) return { source, mirrorUrls, configured: true }
    const body = source === 'custom' ? { source, mirror_urls: mirrorUrls } : { source }
    const res = await apiJson<{ source?: ComponentSource; mirror_urls?: string[]; configured?: boolean }>('PUT', '/api/components/source', body)
    return {
      source: res?.source || source,
      mirrorUrls: Array.isArray(res?.mirror_urls) ? res.mirror_urls : mirrorUrls,
      configured: !!res?.configured,
    }
  }

  async function getComponentLicense(source: ComponentSource, mirrorUrls: string[]): Promise<ComponentLicenseInfo> {
    if (!state.liveMode) {
      return {
        source: '演示许可源',
        sha256: '0'.repeat(64),
        text: '演示模式：生产环境下会从所选下载源拉取完整的 Android SDK 许可协议并核验 SHA-256。',
      }
    }
    const q = new URLSearchParams({ source })
    if (source === 'custom') {
      for (const u of mirrorUrls) q.append('mirror_urls', u)
    }
    const res = await apiJson<{
      license?: string
      license_source?: string
      license_sha256?: string
      text?: string
      source?: string
      sha256?: string
    }>('GET', `/api/components/license?${q.toString()}`)
    return {
      text: res?.license || res?.text || '',
      source: res?.license_source || res?.source || source,
      sha256: res?.license_sha256 || res?.sha256 || '',
    }
  }

  async function fetchComponents(payload: FetchComponentsPayload): Promise<void> {
    if (!state.liveMode) {
      flashNotice('演示模式：生产环境将保存下载源并调用 /api/components/fetch')
      return
    }
    await saveComponentSource(payload.source, payload.mirrorUrls)
    const body: Record<string, unknown> = {
      accept_license: true,
      source: payload.source,
      license_sha256: payload.licenseSha256,
      play_store: payload.playStore,
    }
    if (payload.source === 'custom') body.mirror_urls = payload.mirrorUrls
    upsertRawJob(await apiJson<RawJob>('POST', '/api/components/fetch', body))
    flashNotice('已开始下载并补全组件，可在活动日志查看进度')
  }

  function formatUptime(mins: number): string {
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
    flashNotice,
    setShotsPaused,
    setViewMode,
    initLiveBackend,
    refreshCheck,
    togglePower,
    createInstance,
    saveInstanceSettings,
    setUpdateSource,
    saveCdk,
    checkUpdate,
    applyUpdateNow,
    cancelJob,
    togglePlayStore,
    importPlayStore,
    installPlayStore,
    uninstallPlayStore,
    copyGsfId,
    fetchKernelSU,
    importKernelSU,
    installKernelSU,
    uninstallKernelSU,
    listKernelSUModules,
    installKernelSUModules,
    removeKernelSUModule,
    setLocalePreference,
    openRootFolder,
    openHomepage,
    openCollectFolder,
    collectDiagnostics,
    copyReportConfig,
    trimDisk,
    compactDisk,
    sendInputTap,
    sendInputKey,
    getComponentSource,
    saveComponentSource,
    getComponentLicense,
    fetchComponents,
    formatUptime,
  }
}
