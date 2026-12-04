<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { FeatureAction, FeatureKind } from './InstanceFeatureModal.vue'
import type { Instance, ModAVDStore, Orientation, SoundMode } from '../../data/store'

const props = withDefaults(defineProps<{
  open?: boolean
  instance: Instance
  store: ModAVDStore
}>(), {
  open: false,
})

const emit = defineEmits<{
  'update:open': [value: boolean]
  'open-feature': [inst: Instance, feature: FeatureKind, action: FeatureAction]
  'open-ksu-modules': [inst: Instance]
}>()

const saving = ref(false)
const saveError = ref('')
const saveAdvice = ref('')

watch(() => props.open, (val) => {
  if (val) {
    saving.value = false
    saveError.value = ''
    saveAdvice.value = ''
  }
})

async function onSave(): Promise<void> {
  if (saving.value) return
  saving.value = true
  saveError.value = ''
  saveAdvice.value = ''
  try {
    const res = await props.store.saveInstanceSettings(props.instance)
    if (res.ok) {
      emit('update:open', false)
    } else {
      saveError.value = res.error || '保存设置失败'
      saveAdvice.value = res.advice || ''
    }
  } finally {
    saving.value = false
  }
}

const activeTab = ref<'hardware' | 'proxy' | 'advanced'>('hardware')
const tabItems = [
  { label: '硬件与显示', value: 'hardware', icon: 'i-lucide-cpu' },
  { label: '按应用代理', value: 'proxy', icon: 'i-lucide-globe' },
  { label: '生态与存储', value: 'advanced', icon: 'i-lucide-hard-drive' },
]

// #375: Preserve non-preset CLI values in dropdowns so existing custom config is never lost
function withCurrent<T extends number>(base: Array<{ label: string; value: T }>, cur: T, fmt: (v: T) => string) {
  if (base.some((o) => o.value === cur)) return base
  return [{ label: `${fmt(cur)}（当前值）`, value: cur }, ...base]
}

const memoryOptions = computed(() =>
  withCurrent(
    [
      { label: '3 GB', value: 3072 },
      { label: '4 GB', value: 4096 },
      { label: '5 GB', value: 5120 },
      { label: '6 GB', value: 6144 },
      { label: '8 GB', value: 8192 },
    ],
    props.instance.config.memoryMb,
    (v) => `${+(v / 1024).toFixed(1)} GB`,
  ),
)

const cpuOptions = computed(() =>
  withCurrent(
    [
      { label: '2 核', value: 2 },
      { label: '4 核', value: 4 },
      { label: '6 核', value: 6 },
    ],
    props.instance.config.cpu,
    (v) => `${v} 核`,
  ),
)

const fpsOptions = computed(() =>
  withCurrent(
    [
      { label: '30 Hz', value: 30 },
      { label: '60 Hz', value: 60 },
    ],
    props.instance.config.fps,
    (v) => `${v} Hz`,
  ),
)

const resOptions = computed(() =>
  withCurrent(
    [
      { label: '720p (1280×720)', value: 720 },
      { label: '1080p (1920×1080)', value: 1080 },
    ],
    props.instance.config.resolution,
    (v) => `${v}p`,
  ),
)

const dpiOptions = computed(() => {
  const autoVal = props.instance.config.resolution === 1080 ? 280 : 240
  return withCurrent(
    [
      { label: `DPI 自动（${autoVal}）`, value: 0 },
      { label: '160 DPI', value: 160 },
      { label: '240 DPI', value: 240 },
      { label: '280 DPI', value: 280 },
      { label: '320 DPI', value: 320 },
      { label: '400 DPI', value: 400 },
      { label: '480 DPI', value: 480 },
    ],
    props.instance.config.dpiSetting,
    (v) => `${v} DPI`,
  )
})

const orientationOptions: Array<{ label: string; value: Orientation }> = [
  { label: '横屏', value: 'landscape' },
  { label: '竖屏', value: 'portrait' },
]

// #373 + #398: Dropdown for 3-option sound (prevents English wrapping, matches #374/#375)
const soundOptions: Array<{ value: SoundMode; label: string }> = [
  { value: 'off', label: '不开启' },
  { value: 'window', label: '只在带窗口时开启' },
  { value: 'always', label: '一直开启' },
]

const diskPercent = computed(() => {
  const total = props.instance.disk.totalGb
  if (!total || total <= 0) return 0
  return Math.min(100, Math.round((props.instance.disk.usedGb / total) * 100))
})
</script>

<template>
  <UModal
    :open="open"
    :title="`实例设置 · ${instance.title} · ${instance.name}`"
    :description="`ADB ${instance.adb || '未分配'} · 硬件与显示参数修改将在下次开机生效`"
    :ui="{
      overlay: 'fixed inset-0 z-60 bg-black/55 backdrop-blur-xs',
      content: 'z-[61] sm:max-w-2xl bg-(--ui-bg-elevated) ring-1 ring-(--ui-border-accented) shadow-2xl',
    }"
    @update:open="emit('update:open', $event)"
  >
    <template #body>
      <div class="space-y-4">
        <UTabs v-model="activeTab" :items="tabItems" :content="false" class="w-full" />

        <!-- Hardware & Display (#360, #372, #373, #374, #375 — no language/timezone rows) -->
        <div v-if="activeTab === 'hardware'" class="space-y-4">
          <UFormField label="显示名称">
            <UInput v-model="instance.title" size="sm" class="w-full" />
          </UFormField>

          <!-- #375: Memory / CPU / FPS in one row -->
          <div class="space-y-1.5">
            <span class="text-xs font-semibold text-(--ui-text-highlighted)">性能配置（内存 / CPU / 帧率）</span>
            <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <USelect v-model="instance.config.memoryMb" :items="memoryOptions" size="sm" class="w-full" />
              <USelect v-model="instance.config.cpu" :items="cpuOptions" size="sm" class="w-full" />
              <USelect v-model="instance.config.fps" :items="fpsOptions" size="sm" class="w-full" />
            </div>
          </div>

          <!-- #374 + #360: Resolution / DPI / Orientation in one row -->
          <div class="space-y-1.5">
            <span class="text-xs font-semibold text-(--ui-text-highlighted)">画面显示（分辨率 / DPI / 方向）</span>
            <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <USelect v-model="instance.config.resolution" :items="resOptions" size="sm" class="w-full" />
              <USelect v-model="instance.config.dpiSetting" :items="dpiOptions" size="sm" class="w-full" />
              <USelect v-model="instance.config.orientation" :items="orientationOptions" size="sm" class="w-full" />
            </div>
            <p class="text-[11px] text-(--ui-text-muted)">下次开机生效；自动化工具里的分辨率也要跟着改。</p>
          </div>

          <!-- Balanced Bottom Two-Column Cards -->
          <div class="grid gap-4 sm:grid-cols-2">
            <!-- #373 + #398: Sound 3-way dropdown -->
            <div class="flex flex-col justify-between rounded-xl border border-(--ui-border) bg-(--ui-bg-muted) p-4">
              <div class="space-y-2.5">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-semibold text-(--ui-text-highlighted)">声音输出</span>
                  <UBadge color="neutral" variant="soft" size="xs">下次开机生效</UBadge>
                </div>
                <USelect v-model="instance.config.sound" :items="soundOptions" size="sm" class="w-full" />
              </div>
              <p class="mt-2.5 text-[11px] text-(--ui-text-muted)">
                无头脚本不开声卡更省 CPU（若后端尚未合入三档声音接口，非「不开启」将按开启保存）。
              </p>
            </div>

            <!-- Right Box: Runtime & Graphics Toggles -->
            <div class="rounded-xl border border-(--ui-border) bg-(--ui-bg-muted) p-4">
              <div class="mb-2.5 flex items-center justify-between">
                <span class="text-xs font-semibold text-(--ui-text-highlighted)">运行行为与图形</span>
                <UBadge color="neutral" variant="soft" size="xs">下次开机生效</UBadge>
              </div>
              <div class="divide-y divide-(--ui-border)">
                <div class="flex items-center justify-between gap-3 py-2.5 first:pt-0">
                  <div class="min-w-0">
                    <p class="text-xs font-medium text-(--ui-text-highlighted)">应用保活</p>
                    <p class="text-[11px] text-(--ui-text-muted)">后台挂机时防止系统清理进程</p>
                  </div>
                  <USwitch v-model="instance.config.appKeepalive" />
                </div>
                <div class="flex items-center justify-between gap-3 py-2.5 last:pb-0">
                  <div class="min-w-0">
                    <p class="text-xs font-medium text-(--ui-text-highlighted)">报告 GLES 3.2</p>
                    <p class="text-[11px] text-(--ui-text-muted)">实验功能，当前状态由后端同步</p>
                  </div>
                  <UBadge :color="instance.gles32 ? 'primary' : 'neutral'" variant="soft" size="xs" class="shrink-0 whitespace-nowrap">
                    {{ instance.gles32 ? '已开启' : '未开启' }}
                  </UBadge>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Per-App Proxy Tab (read-only status synced from backend) -->
        <div v-else-if="activeTab === 'proxy'" class="space-y-3">
          <div class="flex items-center justify-between rounded-xl border border-(--ui-border) bg-(--ui-bg-muted) p-4">
            <div>
              <p class="text-sm font-medium text-(--ui-text-highlighted)">按应用透明代理 (modavd-proxyd)</p>
              <p class="text-xs text-(--ui-text-muted)">
                {{ instance.proxy.summary || (instance.proxy.enabled ? '已启用' : '当前未启用按应用代理') }}
              </p>
            </div>
            <UBadge :color="instance.proxy.enabled ? (instance.proxy.health === 'err' ? 'error' : 'success') : 'neutral'" variant="soft" size="sm">
              {{ instance.proxy.enabled ? (instance.proxy.health === 'err' ? '异常' : '已启用') : '未启用' }}
            </UBadge>
          </div>
          <UFormField label="当前代理服务器地址">
            <UInput :model-value="instance.proxy.server || '未配置'" readonly class="w-full font-mono" />
          </UFormField>
          <p class="text-[11px] text-(--ui-text-muted)">
            代理包名选择与探测编辑器暂未迁移至新版界面，如需修改规则请使用 CLI（<code class="font-mono">modavd proxy</code>）。
          </p>
        </div>

        <!-- Storage & Ecosystem Tab -->
        <div v-else class="space-y-3">
          <div class="rounded-xl border border-(--ui-border) bg-(--ui-bg-muted) p-4">
            <div class="flex items-center justify-between gap-2 text-xs">
              <span class="font-medium text-(--ui-text-highlighted)">数据盘占用（{{ instance.config.diskMode === 'auto' ? '自动扩盘' : '手动固定' }}）</span>
              <span class="font-mono text-(--ui-text-muted)">{{ instance.disk.usedGb }} GB / {{ instance.disk.totalGb }} GB</span>
            </div>
            <UProgress class="mt-2" :model-value="diskPercent" :color="instance.disk.low ? 'warning' : 'primary'" />
            <div class="mt-3 flex items-center gap-2">
              <UButton
                color="neutral"
                variant="soft"
                icon="i-lucide-hard-drive"
                label="整理磁盘"
                size="xs"
                :disabled="instance.status !== 'offline'"
                :title="instance.status !== 'offline' ? '关机后可用' : '回收并压缩未使用的虚拟磁盘空间'"
                @click="store.compactDisk(instance)"
              />
              <span v-if="instance.status !== 'offline'" class="text-[11px] text-(--ui-text-muted)">关机后可用</span>
            </div>
          </div>

          <!-- Unified symmetric Optional Extensions card: Google Play Store & KernelSU -->
          <div class="divide-y divide-(--ui-border) rounded-xl border border-(--ui-border) bg-(--ui-bg-muted)">
            <div class="flex flex-wrap items-center justify-between gap-2 p-4">
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <span class="text-xs font-semibold text-(--ui-text-highlighted)">Google Play 商店</span>
                  <UBadge :color="instance.playStore ? 'success' : 'neutral'" variant="soft" size="xs">
                    {{ instance.playStore ? '已安装' : '未安装' }}
                  </UBadge>
                </div>
                <p class="mt-0.5 text-[11px] text-(--ui-text-muted)">
                  为当前实例补全 Play 商店、Play 服务与 GSF，需冷启动一次生效。
                </p>
              </div>
              <div class="flex flex-wrap items-center gap-1.5">
                <UButton
                  v-if="instance.playStore"
                  size="xs"
                  color="neutral"
                  variant="soft"
                  icon="i-lucide-copy"
                  label="复制 GSF ID"
                  :disabled="instance.status !== 'online'"
                  @click="store.copyGsfId(instance)"
                />
                <UButton
                  size="xs"
                  :color="instance.playStore ? 'error' : 'primary'"
                  variant="soft"
                  :icon="instance.playStore ? 'i-lucide-x' : 'i-lucide-plus'"
                  :label="instance.playStore ? '移除…' : '补全…'"
                  @click="emit('update:open', false); emit('open-feature', instance, 'playstore', instance.playStore ? 'uninstall' : 'install')"
                />
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 p-4">
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <span class="text-xs font-semibold text-(--ui-text-highlighted)">KernelSU（实验）</span>
                  <UBadge :color="instance.kernelsu ? 'success' : 'neutral'" variant="soft" size="xs">
                    {{ instance.kernelsu ? '已启用' : '未启用' }}
                  </UBadge>
                </div>
                <p class="mt-0.5 text-[11px] text-(--ui-text-muted)">
                  为当前实例单独注入 KernelSU 与 meta-overlayfs，不修改全局系统镜像。
                </p>
              </div>
              <div class="flex flex-wrap items-center gap-1.5">
                <UButton
                  v-if="instance.kernelsu"
                  size="xs"
                  color="neutral"
                  variant="soft"
                  icon="i-lucide-download"
                  label="导入模块…"
                  @click="emit('update:open', false); emit('open-ksu-modules', instance)"
                />
                <UButton
                  size="xs"
                  :color="instance.kernelsu ? 'error' : 'primary'"
                  variant="soft"
                  :icon="instance.kernelsu ? 'i-lucide-x' : 'i-lucide-plus'"
                  :label="instance.kernelsu ? '移除…' : '启用…'"
                  @click="emit('update:open', false); emit('open-feature', instance, 'ksu', instance.kernelsu ? 'uninstall' : 'install')"
                />
              </div>
            </div>
          </div>
        </div>
        <div
          v-if="saveError"
          role="alert"
          class="space-y-1 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300"
        >
          <p class="font-medium">{{ saveError }}</p>
          <p v-if="saveAdvice" class="text-[11px] opacity-90">建议：{{ saveAdvice }}</p>
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton color="neutral" variant="ghost" label="关闭" :disabled="saving" @click="emit('update:open', false)" />
        <UButton color="primary" icon="i-lucide-check" label="保存设置" :loading="saving" @click="onSave" />
      </div>
    </template>
  </UModal>
</template>
