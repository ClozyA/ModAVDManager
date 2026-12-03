<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import { computed, ref, watch } from 'vue'
import brandIcon from '../../../../web/assets/icon-48.png'
import BorderBeam from '../../components/inspira/BorderBeam.vue'
import CardSpotlight from '../../components/inspira/CardSpotlight.vue'
import type { DockItem } from '../../components/inspira/Dock.vue'
import NumberTicker from '../../components/inspira/NumberTicker.vue'
import ShimmerButton from '../../components/inspira/ShimmerButton.vue'
import type { FeatureAction, FeatureKind } from '../../components/shared/InstanceFeatureModal.vue'
import OptionalComponentsList from '../../components/shared/OptionalComponentsList.vue'
import ScreenPreview from '../../components/shared/ScreenPreview.vue'
import WindowControls from '../../components/shared/WindowControls.vue'
import type { ActiveView, DiagnosticItem, Instance, InstanceStatus, ModAVDStore, StatusFilter } from '../../data/store'
import { onTitlebarDblClick, startWindowDrag } from '../../utils/windowHost'

type BadgeColor = 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'error' | 'neutral'

const props = withDefaults(defineProps<{
  store: ModAVDStore
  isDark?: boolean
  activeView?: ActiveView
}>(), {
  isDark: false,
  activeView: 'instances',
})

const emit = defineEmits<{
  'toggle-theme': []
  'update:activeView': [view: ActiveView]
  'open-create': []
  'open-settings': [inst: Instance]
  'open-manager-settings': []
  'open-components-fetch': [playStore?: boolean]
  'open-collect': [preselect: number | null]
  'open-feature': [inst: Instance, feature: FeatureKind, action: FeatureAction]
  'open-ksu-modules': [inst: Instance]
  'open-viewer': [inst: Instance]
}>()

const {
  state, stats, filteredInstances, flashNotice, setViewMode,
  refreshCheck, togglePower, openRootFolder, openHomepage, openCollectFolder, copyReportConfig, compactDisk, copyGsfId, formatUptime,
} = props.store

const statusFilterTabs: Array<{ v: StatusFilter; l: string }> = [
  { v: 'all', l: '全部' },
  { v: 'online', l: '运行中' },
  { v: 'offline', l: '已关机' },
]

const hoveredDock = ref(-1)
const copiedIndex = ref(-1)
const checksExpanded = ref(false)
watch(
  () => [state.checkLoaded, stats.value.allChecksPass, stats.value.totalChecks] as const,
  ([loaded, allPass, total]) => {
    if (loaded && total > 0) checksExpanded.value = !allPass
  },
  { immediate: true },
)

const spotlightColor = computed(() =>
  props.isDark ? 'rgba(255, 196, 172, 0.16)' : 'rgba(255, 255, 255, 0.42)',
)

const vulkanSubtitle = computed(() => {
  if (state.vulkanSummary) return state.vulkanSummary
  return state.checkLoaded ? '暂未获取到显卡信息' : '正在检查硬件…'
})

const diskSubtitle = computed(() => {
  if (stats.value.lowDiskCount > 0) return `${stats.value.lowDiskCount} 台数据盘余量偏低`
  if (state.diskCheckSummary) return state.diskCheckSummary
  return state.checkLoaded ? '宿主盘余量暂不可用' : '正在探测磁盘…'
})

const queueSubtitle = computed(() => {
  if (stats.value.proxyErrorCount > 0) return `项进行中 · ${stats.value.proxyErrorCount} 项代理告警`
  if (stats.value.failedJobs > 0) return `项进行中 · ${stats.value.failedJobs} 项任务失败`
  return '项进行中 · 暂无异常告警'
})

const checkSummary = computed<{ title: string; sub: string; badge: string; color: BadgeColor; icon: string }>(() => {
  if (!state.checkLoaded) {
    return {
      title: '正在检查这台电脑的运行环境…',
      sub: '正在探测硬件虚拟化、显卡 Vulkan 与磁盘空间',
      badge: '检查中',
      color: 'info',
      icon: 'i-lucide-loader-2',
    }
  }
  if (stats.value.totalChecks === 0) {
    return {
      title: '暂未获取到电脑检查结果',
      sub: '点击右侧「重新检查」拉取最新环境报告',
      badge: '暂无数据',
      color: 'neutral',
      icon: 'i-lucide-alert-circle',
    }
  }
  if (stats.value.allChecksPass) {
    return {
      title: `这台电脑可以开机，${stats.value.totalChecks} 项检查全部通过`,
      sub: '全部通过时默认收起，点击可查看每项检查明细',
      badge: `${stats.value.passedChecks} / ${stats.value.totalChecks} 通过`,
      color: 'success',
      icon: 'i-lucide-shield-check',
    }
  }
  const issues = stats.value.totalChecks - stats.value.passedChecks
  return {
    title: `发现 ${issues} 项环境检查未通过或待确认`,
    sub: '请按下方提示排查，修复后点击「重新检查」',
    badge: `${stats.value.passedChecks} / ${stats.value.totalChecks} 通过`,
    color: 'warning',
    icon: 'i-lucide-shield-alert',
  }
})

const sseMeta = computed<{ label: string; color: BadgeColor }>(() => {
  if (state.sseConnected) return { label: 'SSE 已连接', color: 'success' }
  if (state.mockMode) return { label: '演示模式', color: 'info' }
  return { label: 'SSE 未连接', color: 'neutral' }
})

const dockItems = computed<DockItem[]>(() => [
  { id: 'instances', label: '实例工作台', icon: 'i-lucide-layout-grid', badge: stats.value.online || undefined, active: props.activeView === 'instances' },
  { id: 'diagnostics', label: '问题反馈', icon: 'i-lucide-life-buoy', badge: stats.value.blockingFailedCount || undefined, active: props.activeView === 'diagnostics' },
  { id: 'activity', label: '活动日志', icon: 'i-lucide-activity', badge: stats.value.runningJobs || undefined, active: props.activeView === 'activity' },
  { id: 'manager-settings', label: '设置', icon: 'i-lucide-settings', active: false },
  { id: 'create', label: '新建实例', icon: 'i-lucide-plus', active: false },
])

function onDockSelect(id: string): void {
  if (id === 'create') emit('open-create')
  else if (id === 'manager-settings') emit('open-manager-settings')
  else if (id === 'instances' || id === 'diagnostics' || id === 'activity') emit('update:activeView', id)
}

function copyAdb(inst: Instance): void {
  if (!inst.adb) return
  navigator.clipboard?.writeText(inst.adb).catch(() => {})
  copiedIndex.value = inst.index
  flashNotice(`已复制 ${inst.adb}`)
  setTimeout(() => {
    if (copiedIndex.value === inst.index) copiedIndex.value = -1
  }, 1500)
}

function dockScale(idx: number): string {
  if (hoveredDock.value === -1) return 'scale-100'
  const dist = Math.abs(hoveredDock.value - idx)
  if (dist === 0) return 'scale-110 -translate-y-1'
  if (dist === 1) return 'scale-105 -translate-y-0.5'
  return 'scale-100'
}

function statusMeta(status: InstanceStatus): { label: string; color: BadgeColor; dot: string } {
  if (status === 'online') return { label: '运行中', color: 'success', dot: 'bg-emerald-500' }
  if (status === 'starting') return { label: '开机中', color: 'warning', dot: 'bg-amber-500' }
  if (status === 'creating') return { label: '新建中', color: 'warning', dot: 'bg-amber-500' }
  if (status === 'create_failed') return { label: '新建失败', color: 'error', dot: 'bg-rose-500' }
  return { label: '已关机', color: 'neutral', dot: 'bg-stone-400' }
}

function checkItemBadge(item: DiagnosticItem): { label: string; color: BadgeColor } {
  if (item.ok) return { label: '通过', color: 'success' }
  if (item.unknown) return { label: '待确认', color: 'neutral' }
  if (item.blocking) return { label: '未通过', color: 'error' }
  return { label: '提醒', color: 'warning' }
}

const coreComponents = computed(() =>
  state.components.filter((c) => c.id !== 'play-store' && c.id !== 'playstore' && c.id !== 'kernelsu'),
)

function onCardScreenActivate(inst: Instance): void {
  if (inst.status === 'online') {
    emit('open-viewer', inst)
    return
  }
  if (inst.status === 'offline') {
    if (stats.value.blockingFailedCount > 0) {
      emit('update:activeView', 'diagnostics')
      return
    }
    void togglePower(inst)
  }
}

function menuItems(inst: Instance): DropdownMenuItem[][] {
  const playStoreItems: DropdownMenuItem[] = inst.playStore
    ? [
        {
          label: '复制 GSF ID',
          icon: 'i-lucide-copy',
          disabled: inst.status !== 'online',
          onSelect: () => { void copyGsfId(inst) },
        },
        { label: '移除 Google Play 商店…', icon: 'i-lucide-x', onSelect: () => emit('open-feature', inst, 'playstore', 'uninstall') },
      ]
    : [
        { label: '补全 Google Play 商店…', icon: 'i-lucide-plus', onSelect: () => emit('open-feature', inst, 'playstore', 'install') },
        ...(inst.playStorePartial
          ? [{ label: '移除 Google Play 商店…', icon: 'i-lucide-x', onSelect: () => emit('open-feature', inst, 'playstore', 'uninstall') }]
          : []),
      ]
  const ksuItems: DropdownMenuItem[] = inst.kernelsu
    ? [
        { label: '导入 KernelSU 模块…', icon: 'i-lucide-download', onSelect: () => emit('open-ksu-modules', inst) },
        { label: '移除 KernelSU…', icon: 'i-lucide-x', onSelect: () => emit('open-feature', inst, 'ksu', 'uninstall') },
      ]
    : [
        { label: '启用 KernelSU（实验）…', icon: 'i-lucide-plus', onSelect: () => emit('open-feature', inst, 'ksu', 'install') },
        ...(inst.kernelsuPartial
          ? [{ label: '移除 KernelSU…', icon: 'i-lucide-x', onSelect: () => emit('open-feature', inst, 'ksu', 'uninstall') }]
          : []),
      ]
  const powerItems: DropdownMenuItem[] = [
    ...(inst.status === 'online' || inst.status === 'starting'
      ? [
          {
            label: '关机',
            icon: 'i-lucide-power',
            onSelect: () => { void togglePower(inst, false) },
          } satisfies DropdownMenuItem,
        ]
      : []),
    {
      label: '强制关机',
      description: '除非卡死，不建议用',
      title: '不等安卓关机，直接结束模拟器；关机后写的数据可能丢，下次开机可能多做一遍磁盘检查',
      icon: 'i-lucide-zap',
      color: 'error',
      onSelect: () => { void togglePower(inst, true) },
    },
  ]
  return [
    [
      { label: '实例设置…', icon: 'i-lucide-settings', onSelect: () => emit('open-settings', inst) },
      {
        label: '整理磁盘',
        icon: 'i-lucide-hard-drive',
        disabled: inst.status !== 'offline',
        onSelect: () => { void compactDisk(inst) },
      },
      { label: '收集问题信息…', icon: 'i-lucide-bug', onSelect: () => emit('open-collect', inst.index) },
    ],
    [...playStoreItems, ...ksuItems],
    powerItems,
  ]
}
</script>

<template>
  <div
    class="relative min-h-screen pb-28 text-(--ui-text) transition-colors duration-300"
    :class="isDark ? 'liquid-canvas-dark' : 'liquid-canvas-light'"
  >
    <!-- #367 #369 #381 #382: Floating Liquid Glass Titlebar (also serves as frameless window drag bar) -->
    <header
      class="sticky top-0 z-20 px-6 pt-3.5 select-none"
      @mousedown="startWindowDrag"
      @dblclick="onTitlebarDblClick"
    >
      <div class="liquid-glass-pill mx-auto flex max-w-7xl items-center justify-between gap-3 rounded-3xl px-4 py-2.5">
        <div class="relative z-10 flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            title="在浏览器里打开 GitHub 页 (https://github.com/ModAVD/ModAVD)"
            class="group flex shrink-0 cursor-pointer items-center gap-2 rounded-full px-1.5 py-0.5 transition-colors hover:bg-white/35 dark:hover:bg-white/10"
            @click="openHomepage"
          >
            <img :src="brandIcon" alt="ModAVD" class="size-7 rounded-xl shadow-xs ring-1 ring-white/50 dark:ring-white/20" />
            <span class="text-sm font-bold tracking-tight text-(--ui-text-highlighted) group-hover:text-(--ui-primary)">ModAVD</span>
          </button>

          <span
            v-if="state.version"
            class="liquid-glass-chip shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold text-(--ui-primary) select-none"
            :title="state.buildId ? `模拟器构建 ${state.buildId}` : 'ModAVD 版本'"
          >
            v{{ state.version }}
          </span>

          <!-- #367: Root path next to brand -->
          <button
            type="button"
            title="在资源管理器里打开根目录"
            class="liquid-glass-chip inline-flex min-w-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] text-(--ui-text-toned) transition-transform hover:-translate-y-0.5"
            @click="openRootFolder"
          >
            <UIcon name="i-lucide-folder-open" class="size-3 shrink-0" />
            <span class="truncate">{{ state.root || (state.loaded ? '未知目录' : '正在连接后台…') }}</span>
          </button>
        </div>

        <div class="relative z-10 flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            class="liquid-glass-chip inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-(--ui-text-highlighted) transition-transform hover:-translate-y-0.5"
            @click="emit('update:activeView', 'diagnostics')"
          >
            <UIcon name="i-lucide-life-buoy" class="size-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>问题反馈</span>
            <span
              v-if="stats.blockingFailedCount > 0"
              class="rounded-full bg-rose-500 px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none text-white"
              title="有必需环境检查项未通过"
            >
              {{ stats.blockingFailedCount }}
            </span>
          </button>

          <button
            type="button"
            class="liquid-glass-chip inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-(--ui-text-highlighted) transition-transform hover:-translate-y-0.5"
            @click="emit('update:activeView', 'activity')"
          >
            <UIcon name="i-lucide-activity" class="size-3.5 text-amber-600 dark:text-amber-400" />
            <span>活动</span>
            <span v-if="stats.runningJobs" class="rounded-full bg-amber-500/25 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:text-amber-300">
              {{ stats.runningJobs }}
            </span>
          </button>

          <button
            type="button"
            class="liquid-glass-chip inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-(--ui-text-highlighted) transition-transform hover:-translate-y-0.5"
            @click="emit('open-manager-settings')"
          >
            <UIcon name="i-lucide-settings" class="size-3.5" />
            <span>设置</span>
            <span v-if="state.managerSettings.hasUpdate" class="size-1.5 rounded-full bg-rose-500" title="有新版本可更新" />
          </button>

          <button
            type="button"
            class="liquid-glass-chip inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-(--ui-text-highlighted) transition-transform hover:-translate-y-0.5"
            :aria-label="isDark ? '切换浅色模式' : '切换深色模式'"
            @click="emit('toggle-theme')"
          >
            <UIcon :name="isDark ? 'i-lucide-sun' : 'i-lucide-moon'" class="size-4" />
          </button>

          <ShimmerButton
            label="新建实例"
            icon="i-lucide-plus"
            size="sm"
            shimmer-from="linear-gradient(135deg, rgba(244, 114, 96, 0.94), rgba(220, 78, 58, 0.95))"
            class="ml-0.5 rounded-full"
            @click="emit('open-create')"
          />
          <WindowControls variant="glass" />
        </div>
      </div>
    </header>

    <main class="mx-auto max-w-7xl space-y-5 px-6 pt-5">
      <!-- #381: Blocking environment check banner on main page -->
      <div
        v-if="state.checkLoaded && stats.blockingFailedCount > 0 && activeView === 'instances'"
        role="alert"
        class="liquid-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/35 px-4 py-3 text-xs text-amber-900 dark:text-amber-200"
      >
        <div class="relative z-10 flex items-center gap-2.5">
          <UIcon name="i-lucide-shield-alert" class="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            电脑检查有 <strong>{{ stats.blockingFailedCount }}</strong> 项必需条件未通过，暂无法正常开机。
          </span>
        </div>
        <div class="relative z-10 flex items-center gap-2">
          <UButton
            v-if="stats.missingRequired > 0"
            size="xs"
            color="primary"
            icon="i-lucide-download"
            label="补全组件…"
            @click="emit('open-components-fetch')"
          />
          <UButton
            size="xs"
            color="neutral"
            variant="soft"
            label="查看电脑检查"
            @click="checksExpanded = true; emit('update:activeView', 'diagnostics')"
          />
        </div>
      </div>

      <!-- Top Liquid Glass Bento Telemetry Strip -->
      <section class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div class="liquid-glass rounded-2xl p-4">
          <div class="relative z-10 flex items-center justify-between">
            <span class="text-xs font-medium text-(--ui-text-toned)">在线实例</span>
            <span class="liquid-glass-chip flex size-8 items-center justify-center rounded-xl text-emerald-600 dark:text-emerald-400">
              <UIcon name="i-lucide-monitor-play" class="size-4" />
            </span>
          </div>
          <div class="relative z-10 mt-2.5 flex items-baseline gap-1.5">
            <NumberTicker :value="stats.online" class="shrink-0 text-2xl font-bold text-(--ui-text-highlighted)" />
            <span class="truncate text-xs text-(--ui-text-muted)">
              / 共 {{ stats.total }} 台<template v-if="stats.starting">（{{ stats.starting }} 台开机中）</template>
            </span>
          </div>
        </div>

        <div class="liquid-glass rounded-2xl p-4">
          <div class="relative z-10 flex items-center justify-between">
            <span class="text-xs font-medium text-(--ui-text-toned)">活跃内存占用</span>
            <span class="liquid-glass-chip flex size-8 items-center justify-center rounded-xl text-(--ui-primary)">
              <UIcon name="i-lucide-memory-stick" class="size-4" />
            </span>
          </div>
          <div class="relative z-10 mt-2.5 flex items-baseline gap-1.5">
            <NumberTicker :value="stats.activeMemGb" suffix=" GB" class="shrink-0 text-2xl font-bold text-(--ui-text-highlighted)" />
            <span class="truncate text-xs text-(--ui-text-muted)" :title="vulkanSubtitle">{{ vulkanSubtitle }}</span>
          </div>
        </div>

        <div class="liquid-glass rounded-2xl p-4">
          <div class="relative z-10 flex items-center justify-between">
            <span class="text-xs font-medium text-(--ui-text-toned)">宿主可用空间</span>
            <span class="liquid-glass-chip flex size-8 items-center justify-center rounded-xl text-amber-600 dark:text-amber-400">
              <UIcon name="i-lucide-hard-drive" class="size-4" />
            </span>
          </div>
          <div class="relative z-10 mt-2.5 flex items-baseline gap-1.5">
            <NumberTicker
              v-if="state.hostFreeGb !== null"
              :value="state.hostFreeGb"
              :decimals="1"
              suffix=" GB"
              class="shrink-0 text-2xl font-bold text-(--ui-text-highlighted)"
            />
            <span v-else class="shrink-0 text-xl font-bold text-(--ui-text-muted)">暂无数据</span>
            <span class="truncate text-xs text-(--ui-text-muted)" :title="diskSubtitle">{{ diskSubtitle }}</span>
          </div>
        </div>

        <div class="liquid-glass rounded-2xl p-4">
          <div class="relative z-10 flex items-center justify-between">
            <span class="text-xs font-medium text-(--ui-text-toned)">后台活动队列</span>
            <span class="liquid-glass-chip flex size-8 items-center justify-center rounded-xl text-sky-600 dark:text-sky-400">
              <UIcon name="i-lucide-activity" class="size-4" />
            </span>
          </div>
          <div class="relative z-10 mt-2.5 flex items-baseline gap-1.5">
            <NumberTicker :value="stats.runningJobs" class="shrink-0 text-2xl font-bold text-(--ui-text-highlighted)" />
            <span class="truncate text-xs text-(--ui-text-muted)">{{ queueSubtitle }}</span>
          </div>
        </div>
      </section>

      <!-- VIEW 1: LIQUID GLASS INSTANCES -->
      <template v-if="activeView === 'instances'">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <h1 class="text-lg font-bold tracking-tight text-(--ui-text-highlighted)">模拟器实例</h1>
            <UInput
              v-model="state.searchQuery"
              icon="i-lucide-search"
              placeholder="搜索实例名、端口…"
              size="sm"
              class="w-56"
            />
          </div>

          <div class="flex items-center gap-2">
            <div class="liquid-glass-pill inline-flex items-center gap-0.5 rounded-full p-1">
              <button
                v-for="tab in statusFilterTabs"
                :key="tab.v"
                type="button"
                class="relative z-10 cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-all"
                :class="state.statusFilter === tab.v
                  ? 'liquid-coral-pill text-white'
                  : 'text-(--ui-text-toned) hover:text-(--ui-text-highlighted)'"
                @click="state.statusFilter = tab.v"
              >
                {{ tab.l }}
              </button>
            </div>

            <!-- #376 #377: Card / List View Switcher -->
            <div class="liquid-glass-pill inline-flex items-center gap-0.5 rounded-full p-1" role="radiogroup" aria-label="视图切换">
              <button
                type="button"
                class="relative z-10 inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition-all"
                :class="state.viewMode === 'card' ? 'liquid-coral-pill text-white' : 'text-(--ui-text-toned) hover:text-(--ui-text-highlighted)'"
                @click="setViewMode('card')"
              >
                <UIcon name="i-lucide-layout-grid" class="size-3.5" />
                <span>卡片</span>
              </button>
              <button
                type="button"
                class="relative z-10 inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition-all"
                :class="state.viewMode === 'list' ? 'liquid-coral-pill text-white' : 'text-(--ui-text-toned) hover:text-(--ui-text-highlighted)'"
                @click="setViewMode('list')"
              >
                <UIcon name="i-lucide-list" class="size-3.5" />
                <span>列表</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Honest Error / Loading / Empty states -->
        <div
          v-if="state.loadError"
          class="liquid-glass flex items-center gap-3 rounded-3xl border border-rose-500/35 p-5 text-sm text-rose-700 dark:text-rose-300"
        >
          <UIcon name="i-lucide-alert-circle" class="relative z-10 size-5 shrink-0" />
          <div class="relative z-10">
            <p class="font-semibold">{{ state.loadError }}</p>
            <p class="mt-0.5 text-xs opacity-80">请确认 ModAVD.exe 后台正在运行，或重新从程序入口打开页面。</p>
          </div>
        </div>

        <div
          v-else-if="!state.loaded"
          class="liquid-glass flex items-center justify-center gap-2.5 rounded-3xl py-14 text-sm text-(--ui-text-muted)"
        >
          <UIcon name="i-lucide-loader-2" class="relative z-10 size-4 animate-spin" />
          <span class="relative z-10">正在从后台读取实例列表…</span>
        </div>

        <div
          v-else-if="filteredInstances.length === 0"
          class="liquid-glass flex flex-col items-center justify-center gap-3 rounded-3xl px-6 py-14 text-center"
        >
          <div class="liquid-glass-chip relative z-10 flex size-12 items-center justify-center rounded-2xl text-(--ui-text-toned)">
            <UIcon name="i-lucide-smartphone" class="size-6" />
          </div>
          <div v-if="state.instances.length === 0" class="relative z-10">
            <p class="text-sm font-semibold text-(--ui-text-highlighted)">当前目录还没有实例</p>
            <p class="mt-1 text-xs text-(--ui-text-muted)">点击下方按钮创建第一台安卓模拟器实例，数据会保存在当前根目录。</p>
          </div>
          <div v-else class="relative z-10">
            <p class="text-sm font-semibold text-(--ui-text-highlighted)">没有符合筛选条件的实例</p>
            <p class="mt-1 text-xs text-(--ui-text-muted)">试试清空搜索词或切换回「全部」状态。</p>
          </div>
          <UButton
            v-if="state.instances.length === 0"
            color="primary"
            size="sm"
            icon="i-lucide-plus"
            label="新建实例"
            class="relative z-10"
            @click="emit('open-create')"
          />
          <UButton
            v-else
            color="neutral"
            variant="soft"
            size="sm"
            label="重置筛选"
            class="relative z-10"
            @click="state.searchQuery = ''; state.statusFilter = 'all'"
          />
        </div>

        <!-- LIQUID GLASS LIST VIEW (#376 #377 #315 #305) -->
        <div
          v-else-if="state.viewMode === 'list'"
          class="liquid-glass divide-y divide-(--ui-border-muted) overflow-hidden rounded-3xl"
        >
          <div
            v-for="inst in filteredInstances"
            :key="inst.index"
            class="relative z-10 flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-white/25 dark:hover:bg-white/5"
          >
            <div class="flex min-w-0 flex-1 items-center gap-3">
              <div class="liquid-glass-chip flex size-9 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-bold text-(--ui-text-highlighted)">
                {{ inst.index }}
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-1.5">
                  <h2
                    class="truncate text-sm font-semibold text-(--ui-text-highlighted)"
                    :title="`编号 ${inst.index} · ${inst.name}`"
                  >
                    {{ inst.title }}
                  </h2>
                  <span
                    v-if="inst.playStore"
                    title="已装 Google Play 商店"
                    aria-label="已装 Google Play 商店"
                    class="liquid-glass-chip inline-flex size-4.5 items-center justify-center rounded-md text-[11px] font-bold leading-none text-(--ui-primary) select-none"
                  >
                    G
                  </span>
                  <span
                    v-if="inst.kernelsu"
                    title="已启用 KernelSU"
                    aria-label="已启用 KernelSU"
                    class="liquid-glass-chip inline-flex items-center justify-center rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-violet-600 select-none dark:text-violet-400"
                  >
                    KSU
                  </span>
                  <button
                    v-if="inst.adbPort > 0"
                    type="button"
                    :title="`ADB ${inst.adb}（点击复制）`"
                    :aria-label="`复制 ADB 地址 ${inst.adb}`"
                    class="liquid-glass-chip inline-flex size-4.5 shrink-0 cursor-pointer items-center justify-center rounded-md text-(--ui-text-toned) transition-colors hover:text-(--ui-primary)"
                    @click="copyAdb(inst)"
                  >
                    <UIcon :name="copiedIndex === inst.index ? 'i-lucide-check' : 'i-lucide-bot'" class="size-3" />
                  </button>
                  <span v-if="inst.headless" class="liquid-glass-chip rounded-full px-2 py-0.5 text-[10px] text-(--ui-text-toned)">无头</span>
                  <UBadge v-if="inst.diagMode" color="warning" variant="subtle" size="xs">诊断模式</UBadge>
                  <UBadge :color="statusMeta(inst.status).color" variant="soft" size="xs">
                    <span class="mr-1 inline-block size-1.5 rounded-full" :class="statusMeta(inst.status).dot" />
                    {{ statusMeta(inst.status).label }}
                  </UBadge>
                  <UBadge
                    v-if="inst.proxy.enabled"
                    :color="inst.proxy.health === 'err' ? 'error' : 'success'"
                    variant="subtle"
                    size="xs"
                    icon="i-lucide-globe"
                  >
                    {{ inst.proxy.health === 'err' ? '代理断开' : `代理 ${inst.proxy.apps.length} 应用` }}
                  </UBadge>
                </div>
                <div class="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-(--ui-text-muted)">
                  <span>{{ inst.config.memoryMb / 1024 }} GB · {{ inst.config.cpu }} 核 · {{ inst.config.fps }} Hz · 占 {{ inst.disk.usedGb }} GB</span>
                  <span v-if="inst.status === 'online'">已运行 {{ formatUptime(inst.uptimeMin) }}</span>
                </div>
              </div>
            </div>

            <div class="flex shrink-0 items-center gap-1.5">
              <UButton
                v-if="inst.status === 'online'"
                size="xs"
                color="neutral"
                variant="outline"
                icon="i-lucide-monitor"
                label="画面"
                @click="emit('open-viewer', inst)"
              />
              <UButton
                size="xs"
                :color="inst.status === 'online' ? 'neutral' : 'primary'"
                :variant="inst.status === 'online' ? 'soft' : 'solid'"
                :icon="inst.status === 'online' ? 'i-lucide-square' : 'i-lucide-play'"
                :label="inst.status === 'online' ? '关机' : '开机'"
                :disabled="inst.status === 'starting' || inst.status === 'creating'"
                @click="togglePower(inst)"
              />
              <UButton
                size="xs"
                color="neutral"
                variant="outline"
                icon="i-lucide-settings"
                label="设置"
                @click="emit('open-settings', inst)"
              />
              <UDropdownMenu :items="menuItems(inst)">
                <UButton size="xs" color="neutral" variant="ghost" square icon="i-lucide-more-horizontal" aria-label="更多操作" />
              </UDropdownMenu>
            </div>
          </div>
        </div>

        <!-- LIQUID GLASS CARD GRID (#435 #430: compact card, click screen to boot/view, robot ADB in title, ⋯ on config row) -->
        <div v-else class="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          <template v-for="inst in filteredInstances" :key="inst.index">
            <BorderBeam
              v-if="inst.status === 'starting' || inst.status === 'creating'"
              color-from="#f59e0b"
              color-to="#e86452"
              rounded-class="rounded-3xl"
              class="shadow-lg"
            >
              <article class="liquid-glass flex h-full flex-col rounded-3xl">
                <div class="relative z-10 p-2.5 pb-0">
                  <div class="overflow-hidden rounded-2xl ring-1 ring-black/10 dark:ring-white/10">
                    <ScreenPreview :instance="inst" />
                  </div>
                </div>
                <div class="relative z-10 flex flex-1 flex-col justify-between gap-2 px-4 py-3">
                  <div class="space-y-1">
                    <div class="flex items-center justify-between gap-2">
                      <div class="flex min-w-0 items-center gap-1.5">
                        <h2 class="truncate font-semibold text-(--ui-text-highlighted)" :title="`编号 ${inst.index} · ${inst.name}`">
                          {{ inst.title }}
                        </h2>
                        <button
                          v-if="inst.adbPort > 0"
                          type="button"
                          :title="`ADB ${inst.adb}（点击复制）`"
                          :aria-label="`复制 ADB 地址 ${inst.adb}`"
                          class="liquid-glass-chip inline-flex size-4.5 shrink-0 cursor-pointer items-center justify-center rounded-md text-(--ui-text-toned) transition-colors hover:text-(--ui-primary)"
                          @click="copyAdb(inst)"
                        >
                          <UIcon :name="copiedIndex === inst.index ? 'i-lucide-check' : 'i-lucide-bot'" class="size-3" />
                        </button>
                        <span v-if="inst.headless" class="liquid-glass-chip rounded-full px-2 py-0.5 text-[10px] text-(--ui-text-toned)">无头</span>
                      </div>
                      <UBadge color="warning" variant="soft" size="sm" class="shrink-0">
                        <span class="mr-1 inline-block size-1.5 rounded-full bg-amber-500" />
                        {{ inst.status === 'creating' ? '新建中' : '开机中' }}<template v-if="inst.bootProgress > 0"> {{ inst.bootProgress }}%</template>
                      </UBadge>
                    </div>
                    <div class="flex items-center justify-between gap-2 text-xs text-(--ui-text-muted)">
                      <span class="truncate">{{ inst.config.memoryMb / 1024 }} GB · {{ inst.config.cpu }} 核 · {{ inst.config.fps }} Hz</span>
                      <div class="flex shrink-0 items-center gap-1">
                        <UButton size="xs" color="neutral" variant="soft" icon="i-lucide-activity" label="进度" @click="emit('update:activeView', 'activity')" />
                        <UDropdownMenu :items="menuItems(inst)">
                          <UButton size="xs" color="neutral" variant="ghost" square icon="i-lucide-more-horizontal" aria-label="更多操作" />
                        </UDropdownMenu>
                      </div>
                    </div>
                  </div>
                  <div class="space-y-1.5">
                    <p v-if="inst.bootStep" class="truncate text-xs text-(--ui-text-toned)">{{ inst.bootStep }}</p>
                    <UProgress :model-value="inst.bootProgress || 10" color="warning" size="sm" />
                  </div>
                </div>
              </article>
            </BorderBeam>

            <CardSpotlight
              v-else
              :spotlight-color="spotlightColor"
              rounded-class="rounded-3xl"
              class="liquid-glass transition-transform duration-300 hover:-translate-y-0.5"
            >
              <article class="relative z-10 flex h-full flex-col">
                <div class="p-2.5 pb-0">
                  <div class="overflow-hidden rounded-2xl ring-1 ring-black/8 dark:ring-white/12">
                    <ScreenPreview :instance="inst" clickable @activate="onCardScreenActivate(inst)" />
                  </div>
                </div>

                <div class="flex flex-1 flex-col gap-2 px-4 py-3">
                  <div class="space-y-1">
                    <div class="flex items-center justify-between gap-2">
                      <div class="flex min-w-0 items-center gap-1.5">
                        <h2
                          class="truncate font-semibold text-(--ui-text-highlighted)"
                          :title="`编号 ${inst.index} · ${inst.name}`"
                        >
                          {{ inst.title }}
                        </h2>
                        <!-- #315: Plain letter G badge for Play Store -->
                        <span
                          v-if="inst.playStore"
                          title="已装 Google Play 商店"
                          aria-label="已装 Google Play 商店"
                          class="liquid-glass-chip inline-flex size-4.5 shrink-0 items-center justify-center rounded-md text-[11px] font-bold leading-none text-(--ui-primary) select-none"
                        >
                          G
                        </span>
                        <span
                          v-if="inst.kernelsu"
                          title="已启用 KernelSU"
                          aria-label="已启用 KernelSU"
                          class="liquid-glass-chip inline-flex shrink-0 items-center justify-center rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-violet-600 select-none dark:text-violet-400"
                        >
                          KSU
                        </span>
                        <button
                          v-if="inst.adbPort > 0"
                          type="button"
                          :title="`ADB ${inst.adb}（点击复制）`"
                          :aria-label="`复制 ADB 地址 ${inst.adb}`"
                          class="liquid-glass-chip inline-flex size-4.5 shrink-0 cursor-pointer items-center justify-center rounded-md text-(--ui-text-toned) transition-colors hover:text-(--ui-primary)"
                          @click="copyAdb(inst)"
                        >
                          <UIcon :name="copiedIndex === inst.index ? 'i-lucide-check' : 'i-lucide-bot'" class="size-3" />
                        </button>
                        <span v-if="inst.headless" class="liquid-glass-chip rounded-full px-2 py-0.5 text-[10px] text-(--ui-text-toned)">无头</span>
                        <UBadge v-if="inst.diagMode" color="warning" variant="subtle" size="xs">诊断模式</UBadge>
                      </div>
                      <UBadge :color="statusMeta(inst.status).color" variant="soft" size="sm" class="shrink-0">
                        <span class="mr-1 inline-block size-1.5 rounded-full" :class="statusMeta(inst.status).dot" />
                        {{ statusMeta(inst.status).label }}
                      </UBadge>
                    </div>

                    <!-- #430 + #435: Snug config row right below title + ⋯ menu at right end -->
                    <div class="flex items-center justify-between gap-2 text-xs text-(--ui-text-toned)">
                      <span class="truncate">
                        {{ inst.config.memoryMb / 1024 }} GB · {{ inst.config.cpu }} 核 · {{ inst.config.fps }} Hz · 占 {{ inst.disk.usedGb }} GB
                      </span>
                      <UDropdownMenu :items="menuItems(inst)">
                        <UButton
                          size="xs"
                          color="neutral"
                          variant="ghost"
                          square
                          icon="i-lucide-more-horizontal"
                          aria-label="更多操作"
                          class="shrink-0"
                        />
                      </UDropdownMenu>
                    </div>
                  </div>

                  <!-- #305: Proxy badge only -->
                  <div v-if="inst.proxy.enabled" class="flex flex-wrap items-center gap-1.5">
                    <UBadge
                      :color="inst.proxy.health === 'err' ? 'error' : 'success'"
                      variant="subtle"
                      size="xs"
                      icon="i-lucide-globe"
                    >
                      {{ inst.proxy.health === 'err' ? '代理断开' : `代理 ${inst.proxy.apps.length} 应用` }}
                    </UBadge>
                  </div>

                  <div
                    v-if="inst.disk.low"
                    class="flex items-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/12 px-2.5 py-1.5 text-[11px] text-amber-800 backdrop-blur-md dark:text-amber-300"
                  >
                    <UIcon name="i-lucide-alert-triangle" class="size-3.5 shrink-0" />
                    <span class="truncate">{{ inst.disk.warning }}</span>
                  </div>
                  <div
                    v-else-if="inst.proxy.health === 'err'"
                    class="flex items-center gap-2 rounded-xl border border-rose-500/25 bg-rose-500/12 px-2.5 py-1.5 text-[11px] text-rose-800 backdrop-blur-md dark:text-rose-300"
                  >
                    <UIcon name="i-lucide-wifi-off" class="size-3.5 shrink-0" />
                    <span class="truncate">{{ inst.proxy.summary }}</span>
                  </div>
                </div>
              </article>
            </CardSpotlight>
          </template>
        </div>
      </template>

      <!-- VIEW 2: LIQUID GLASS FEEDBACK + COLLAPSIBLE CHECKS (#316 #367 #368 #379 #381) -->
      <template v-else-if="activeView === 'diagnostics'">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 class="text-lg font-bold tracking-tight text-(--ui-text-highlighted)">问题反馈与电脑检查</h1>
            <p class="text-xs text-(--ui-text-muted)">排障、按需收集问题包、电脑检查与组件补全统一收纳于此</p>
          </div>
          <div class="flex items-center gap-2">
            <UButton color="neutral" variant="outline" size="sm" icon="i-lucide-refresh-cw" label="重新检查" @click="refreshCheck(true)" />
            <UButton color="neutral" variant="soft" size="sm" icon="i-lucide-arrow-up-right" label="返回实例" @click="emit('update:activeView', 'instances')" />
          </div>
        </div>

        <div class="grid gap-5 lg:grid-cols-12">
          <div class="space-y-4 lg:col-span-7">
            <div class="liquid-glass rounded-3xl p-5">
              <div class="relative z-10">
                <div class="flex items-start justify-between gap-3">
                  <div>
                    <h2 class="text-sm font-semibold text-(--ui-text-highlighted)">问题反馈与诊断信息</h2>
                    <p class="mt-1 text-xs text-(--ui-text-toned)">
                      提交 Issue 时附上问题包与配置摘要；问题包仅保存在本机并自动脱敏路径与凭据。
                    </p>
                  </div>
                  <UBadge color="info" variant="subtle" size="xs">已开启隐私脱敏</UBadge>
                </div>
                <div class="mt-4 flex flex-wrap gap-2">
                  <UButton color="primary" size="sm" icon="i-lucide-wrench" label="收集问题信息…" @click="emit('open-collect', null)" />
                  <UButton color="neutral" variant="soft" size="sm" icon="i-lucide-clipboard-copy" label="复制配置信息" @click="copyReportConfig" />
                  <UButton
                    v-if="state.lastCollect"
                    color="neutral"
                    variant="outline"
                    size="sm"
                    icon="i-lucide-folder-open"
                    :label="`打开问题包${state.lastCollect.zipSize ? ` (${state.lastCollect.zipSize})` : ''}`"
                    @click="openCollectFolder(state.lastCollect.jobId)"
                  />
                </div>
              </div>
            </div>

            <!-- #368: Collapsible check list (100% live from /api/check) -->
            <div class="liquid-glass rounded-3xl">
              <button
                type="button"
                class="relative z-10 flex w-full cursor-pointer items-center justify-between gap-3 p-4 text-left"
                @click="checksExpanded = !checksExpanded"
              >
                <div class="flex items-center gap-3">
                  <span
                    class="liquid-glass-chip flex size-9 items-center justify-center rounded-xl"
                    :class="checkSummary.color === 'success'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : checkSummary.color === 'warning'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-(--ui-text-muted)'"
                  >
                    <UIcon :name="checkSummary.icon" class="size-5" />
                  </span>
                  <div>
                    <div class="flex flex-wrap items-center gap-2">
                      <h2 class="text-sm font-semibold text-(--ui-text-highlighted)">{{ checkSummary.title }}</h2>
                      <UBadge :color="checkSummary.color" variant="soft" size="xs">{{ checkSummary.badge }}</UBadge>
                    </div>
                    <p class="mt-0.5 text-xs text-(--ui-text-muted)">{{ checkSummary.sub }}</p>
                  </div>
                </div>
                <span v-if="state.diagnostics.length > 0" class="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-(--ui-primary)">
                  {{ checksExpanded ? '收起详情' : '查看详情' }}
                  <UIcon :name="checksExpanded ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'" class="size-4" />
                </span>
              </button>

              <div v-if="checksExpanded && state.diagnostics.length > 0" class="relative z-10 divide-y divide-(--ui-border-muted) border-t border-(--ui-border-muted) px-4">
                <div v-for="item in state.diagnostics" :key="item.id" class="flex items-start justify-between gap-3 py-3">
                  <div class="min-w-0">
                    <p class="text-xs font-semibold text-(--ui-text-highlighted)">{{ item.title }}</p>
                    <p v-if="item.detail" class="mt-0.5 text-xs text-(--ui-text-toned)">{{ item.detail }}</p>
                    <p v-if="item.advice" class="mt-1 text-[11px] text-amber-700 dark:text-amber-300">建议：{{ item.advice }}</p>
                  </div>
                  <UBadge :color="checkItemBadge(item).color" variant="soft" size="xs" class="shrink-0">
                    {{ checkItemBadge(item).label }}
                  </UBadge>
                </div>
              </div>
            </div>
          </div>

          <div class="lg:col-span-5">
            <div class="liquid-glass rounded-3xl p-5">
              <div class="relative z-10">
                <div class="flex items-center justify-between gap-2">
                  <h2 class="text-sm font-semibold text-(--ui-text-highlighted)">组件与扩展服务</h2>
                  <div class="flex items-center gap-1.5">
                    <UButton color="primary" variant="soft" size="xs" icon="i-lucide-download" label="补全组件…" @click="emit('open-components-fetch')" />
                    <UButton color="neutral" variant="ghost" size="xs" square icon="i-lucide-refresh-cw" title="刷新组件状态" @click="refreshCheck(true)" />
                  </div>
                </div>
                <p class="mt-1 text-[11px] text-(--ui-text-muted)">组件下载源在「补全组件」对话框内选择并自动记住。</p>
                <div v-if="!state.componentsLoaded" class="py-6 text-center text-xs text-(--ui-text-muted)">
                  正在检测已安装组件…
                </div>
                <div v-else-if="coreComponents.length === 0 && !state.playStore && !state.kernelsu" class="py-6 text-center text-xs text-(--ui-text-muted)">
                  暂未获取到组件列表
                </div>
                <div v-else class="mt-3 divide-y divide-(--ui-border-muted)">
                  <div v-for="comp in coreComponents" :key="comp.id" class="flex items-center justify-between gap-2 py-2.5">
                    <div class="min-w-0">
                      <p class="truncate text-xs font-medium text-(--ui-text-highlighted)">{{ comp.name }}</p>
                      <p class="truncate font-mono text-[11px] text-(--ui-text-muted)">{{ comp.version }} · {{ comp.detail }}</p>
                    </div>
                    <UBadge :color="comp.installed ? 'success' : (comp.optional ? 'neutral' : 'warning')" variant="soft" size="xs" class="shrink-0">
                      {{ comp.installed ? '已就绪' : (comp.optional ? '未安装' : '缺少') }}
                    </UBadge>
                  </div>
                </div>
                <OptionalComponentsList :store="store" @open-components-fetch="emit('open-components-fetch', $event)" />
              </div>
            </div>
          </div>
        </div>
      </template>

      <!-- VIEW 3: LIQUID GLASS ACTIVITY -->
      <template v-else-if="activeView === 'activity'">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 class="text-lg font-bold tracking-tight text-(--ui-text-highlighted)">活动任务与实时日志</h1>
            <p class="text-xs text-(--ui-text-muted)">追踪开机初始化、新建实例、组件补全、磁盘空间回收与问题包收集流水</p>
          </div>
          <UButton color="neutral" variant="soft" size="sm" icon="i-lucide-layout-grid" label="返回实例" @click="emit('update:activeView', 'instances')" />
        </div>

        <div class="grid gap-5 lg:grid-cols-12">
          <div class="space-y-3 lg:col-span-7">
            <div
              v-if="state.jobs.length === 0"
              class="liquid-glass rounded-3xl px-6 py-12 text-center"
            >
              <p class="relative z-10 text-sm font-semibold text-(--ui-text-highlighted)">暂无后台任务记录</p>
              <p class="relative z-10 mt-1 text-xs text-(--ui-text-muted)">发起开机、新建实例、补全组件、磁盘回收或诊断包收集后，任务进度会实时显示在这里。</p>
            </div>

            <template v-for="job in state.jobs" :key="job.id">
              <BorderBeam v-if="job.state === 'running'" color-from="#e86452" color-to="#f59e0b" rounded-class="rounded-2xl">
                <div class="liquid-glass rounded-2xl p-4">
                  <div class="relative z-10">
                    <div class="flex items-center justify-between gap-2">
                      <div class="flex items-center gap-2">
                        <UBadge color="warning" variant="solid" size="xs">进行中</UBadge>
                        <span class="text-sm font-semibold text-(--ui-text-highlighted)">{{ job.kindLabel }} · {{ job.instanceTitle }}</span>
                      </div>
                      <div class="flex items-center gap-2">
                        <span class="font-mono text-xs text-(--ui-text-muted)">
                          {{ job.createdAt }}<template v-if="job.duration"> · {{ job.duration }}</template>
                        </span>
                        <UButton size="xs" color="neutral" variant="ghost" label="取消" @click="store.cancelJob(job.id)" />
                      </div>
                    </div>
                    <p class="mt-2 text-xs text-(--ui-text-toned)">{{ job.message }}</p>
                    <UProgress class="mt-3" :model-value="job.progress || undefined" color="primary" size="sm" />
                  </div>
                </div>
              </BorderBeam>

              <div v-else class="liquid-glass rounded-2xl p-4">
                <div class="relative z-10">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2">
                      <UBadge :color="job.state === 'done' ? 'success' : (job.state === 'canceled' ? 'neutral' : 'error')" variant="soft" size="xs">
                        {{ job.state === 'done' ? '已完成' : (job.state === 'canceled' ? '已取消' : '失败') }}
                      </UBadge>
                      <span class="text-sm font-semibold text-(--ui-text-highlighted)">{{ job.kindLabel }} · {{ job.instanceTitle }}</span>
                    </div>
                    <span class="font-mono text-xs text-(--ui-text-muted)">
                      {{ job.createdAt }}<template v-if="job.duration"> · {{ job.duration }}</template>
                    </span>
                  </div>
                  <p class="mt-1.5 text-xs text-(--ui-text-toned)">{{ job.message }}</p>
                  <p v-if="job.advice" class="mt-2 rounded-xl bg-rose-500/12 px-2.5 py-1.5 text-xs text-rose-800 dark:text-rose-300">
                    处理建议：{{ job.advice }}
                  </p>
                </div>
              </div>
            </template>
          </div>

          <div class="lg:col-span-5">
            <div class="liquid-glass rounded-3xl p-4">
              <div class="relative z-10">
                <div class="mb-3 flex items-center justify-between">
                  <span class="flex items-center gap-2 text-sm font-semibold text-(--ui-text-highlighted)">
                    <UIcon name="i-lucide-terminal" class="size-4 text-(--ui-primary)" />
                    实时事件流
                  </span>
                  <UBadge :color="sseMeta.color" variant="subtle" size="xs">{{ sseMeta.label }}</UBadge>
                </div>
                <div class="liquid-glass-chip space-y-2 rounded-2xl p-3 font-mono text-[11px] leading-relaxed">
                  <p v-if="state.logs.length === 0" class="py-4 text-center font-sans text-xs text-(--ui-text-muted)">
                    暂无实时事件日志，发起操作后会实时推送到这里。
                  </p>
                  <div v-for="(entry, idx) in state.logs" :key="idx" class="flex gap-2">
                    <span class="shrink-0 text-(--ui-text-muted)">{{ entry.time }}</span>
                    <span :class="entry.level === 'error' ? 'text-rose-600 dark:text-rose-400' : 'text-(--ui-text)'">
                      {{ entry.text }}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </template>
    </main>

    <!-- Sculpted Apple-Style Liquid Glass Floating Dock -->
    <div class="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex justify-center">
      <nav
        aria-label="液态玻璃工具坞"
        class="liquid-glass-pill pointer-events-auto inline-flex items-center gap-1.5 rounded-full px-3 py-2"
        @mouseleave="hoveredDock = -1"
      >
        <button
          v-for="(item, idx) in dockItems"
          :key="item.id"
          type="button"
          class="relative z-10 inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium transition-all duration-200"
          :class="[
            dockScale(idx),
            item.active
              ? 'liquid-coral-pill text-white'
              : 'text-(--ui-text-highlighted) hover:bg-white/40 dark:hover:bg-white/10',
          ]"
          @mouseenter="hoveredDock = idx"
          @click="onDockSelect(item.id)"
        >
          <UIcon :name="item.icon" class="size-4 shrink-0" />
          <span class="whitespace-nowrap">{{ item.label }}</span>
          <span
            v-if="item.badge"
            class="inline-flex min-w-4.5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none"
            :class="item.active ? 'bg-white/25 text-white' : 'bg-(--ui-primary)/18 text-(--ui-primary)'"
          >
            {{ item.badge }}
          </span>
        </button>
      </nav>
    </div>
  </div>
</template>
