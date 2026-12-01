<script setup lang="ts">
import { computed, reactive } from 'vue'
import type { CreateInstancePayload, ModAVDStore, Orientation, SoundMode } from '../../data/store'

const props = withDefaults(defineProps<{
  open?: boolean
  store: ModAVDStore
}>(), {
  open: false,
})

const emit = defineEmits<{
  'update:open': [value: boolean]
  create: [payload: CreateInstancePayload]
}>()

const form = reactive<CreateInstancePayload>({
  title: '',
  memoryMb: 6144,
  cpu: 6,
  fps: 60,
  resolution: 720,
  dpiSetting: 0,
  orientation: 'landscape',
  diskMode: 'auto',
  diskGb: 64,
  appKeepalive: true,
  sound: 'off', // off | window | always (#373)
})

const memoryOptions = [
  { label: '3 GB', value: 3072 },
  { label: '4 GB', value: 4096 },
  { label: '5 GB', value: 5120 },
  { label: '6 GB（默认）', value: 6144 },
  { label: '8 GB', value: 8192 },
]

const cpuOptions = [
  { label: '2 核', value: 2 },
  { label: '4 核', value: 4 },
  { label: '6 核（默认）', value: 6 },
]

const fpsOptions = [
  { label: '30 Hz', value: 30 },
  { label: '60 Hz', value: 60 },
]

const resOptions = [
  { label: '720p (1280×720)', value: 720 },
  { label: '1080p (1920×1080)', value: 1080 },
]

const dpiOptions = computed(() => {
  const autoVal = form.resolution === 1080 ? 280 : 240
  return [
    { label: `DPI 自动（${autoVal}）`, value: 0 },
    { label: '160 DPI', value: 160 },
    { label: '240 DPI', value: 240 },
    { label: '280 DPI', value: 280 },
    { label: '320 DPI', value: 320 },
    { label: '400 DPI', value: 400 },
    { label: '480 DPI', value: 480 },
  ]
})

const orientationOptions: Array<{ label: string; value: Orientation }> = [
  { label: '横屏', value: 'landscape' },
  { label: '竖屏', value: 'portrait' },
]

const soundOptions: Array<{ value: SoundMode; label: string }> = [
  { value: 'off', label: '不开启' },
  { value: 'window', label: '只在带窗口时开启' },
  { value: 'always', label: '一直开启' },
]

const vulkanBadge = computed<{ text: string; color: 'primary' | 'warning' | 'neutral' }>(() => {
  const s = props.store.state
  if (s.vulkanSummary) {
    return {
      text: s.vulkanSummary,
      color: s.vulkanOk === false ? 'warning' : 'primary',
    }
  }
  if (s.checkLoaded) {
    return { text: '暂未获取到 Vulkan 显卡信息', color: 'neutral' }
  }
  return { text: '正在探测显卡…', color: 'neutral' }
})

function submit(): void {
  emit('create', { ...form })
  form.title = ''
  emit('update:open', false)
}
</script>

<template>
  <UModal
    :open="open"
    title="新建模拟器实例"
    description="语言与时区将按宿主机自动初始化一次，之后可在安卓系统内自由修改。"
    :ui="{
      overlay: 'fixed inset-0 z-50 bg-black/55 backdrop-blur-xs',
      content: 'z-50 sm:max-w-2xl bg-(--ui-bg-elevated) ring-1 ring-(--ui-border-accented) shadow-2xl',
    }"
    @update:open="emit('update:open', $event)"
  >
    <template #body>
      <div class="space-y-4">
        <!-- Instance Name -->
        <UFormField label="实例名称" hint="留空将使用默认编号名">
          <UInput v-model="form.title" icon="i-lucide-smartphone" placeholder="例如 明日方舟 · 小号（留空则自动编号）" class="w-full" />
        </UFormField>

        <!-- #375: Memory / CPU / FPS in one 3-select row -->
        <div class="space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-semibold text-(--ui-text-highlighted)">性能配置（内存 / CPU / 帧率）</span>
            <UBadge :color="vulkanBadge.color" variant="subtle" size="xs" class="max-w-[280px] truncate" :title="vulkanBadge.text">
              {{ vulkanBadge.text }}
            </UBadge>
          </div>
          <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <USelect v-model="form.memoryMb" :items="memoryOptions" class="w-full" />
            <USelect v-model="form.cpu" :items="cpuOptions" class="w-full" />
            <USelect v-model="form.fps" :items="fpsOptions" class="w-full" />
          </div>
        </div>

        <!-- #374 + #360: Resolution / DPI / Orientation in one 3-select row -->
        <div class="space-y-1.5">
          <span class="text-xs font-semibold text-(--ui-text-highlighted)">画面显示（分辨率 / DPI / 方向）</span>
          <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <USelect v-model="form.resolution" :items="resOptions" class="w-full" />
            <USelect v-model="form.dpiSetting" :items="dpiOptions" class="w-full" />
            <USelect v-model="form.orientation" :items="orientationOptions" class="w-full" />
          </div>
          <p class="text-[11px] text-(--ui-text-muted)">下次开机生效；自动化工具里的分辨率也要跟着改。</p>
        </div>

        <!-- #373: Sound 3-way segmented control -->
        <div class="rounded-xl border border-(--ui-border) bg-(--ui-bg-muted) p-3.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p class="text-xs font-semibold text-(--ui-text-highlighted)">声音输出</p>
              <p class="text-[11px] text-(--ui-text-muted)">创建后可在实例设置里随时调整（当前后端开关支持开启/关闭）</p>
            </div>
            <div class="inline-flex rounded-lg border border-(--ui-border) bg-(--ui-bg-elevated) p-0.5">
              <UButton
                v-for="opt in soundOptions"
                :key="opt.value"
                size="xs"
                :color="form.sound === opt.value ? 'primary' : 'neutral'"
                :variant="form.sound === opt.value ? 'solid' : 'ghost'"
                :label="opt.label"
                @click="form.sound = opt.value"
              />
            </div>
          </div>
        </div>

        <!-- Balanced Bottom Two-Column Boxes (Opaque) -->
        <div class="grid gap-4 sm:grid-cols-2">
          <div class="flex flex-col justify-between rounded-xl border border-(--ui-border) bg-(--ui-bg-muted) p-4">
            <div>
              <div class="mb-2.5 flex items-center justify-between gap-2">
                <span class="text-xs font-semibold text-(--ui-text-highlighted)">数据盘模式</span>
                <UBadge color="success" variant="soft" size="xs">推荐自动扩盘</UBadge>
              </div>
              <div class="grid grid-cols-2 gap-2">
                <UButton
                  size="xs"
                  :color="form.diskMode === 'auto' ? 'primary' : 'neutral'"
                  :variant="form.diskMode === 'auto' ? 'solid' : 'outline'"
                  label="自动扩盘 (256G)"
                  block
                  @click="form.diskMode = 'auto'"
                />
                <UButton
                  size="xs"
                  :color="form.diskMode === 'manual' ? 'primary' : 'neutral'"
                  :variant="form.diskMode === 'manual' ? 'solid' : 'outline'"
                  label="固定容量"
                  block
                  @click="form.diskMode = 'manual'"
                />
              </div>
            </div>
            <p class="mt-2.5 text-[11px] leading-relaxed text-(--ui-text-muted)">
              按实际写入动态占用宿主盘，支持 fstrim 回收空闲空间。
            </p>
          </div>

          <div class="rounded-xl border border-(--ui-border) bg-(--ui-bg-muted) p-4">
            <div class="mb-2 flex items-center justify-between gap-2">
              <span class="text-xs font-semibold text-(--ui-text-highlighted)">运行与生态说明</span>
              <UBadge color="neutral" variant="soft" size="xs">建好后可改</UBadge>
            </div>
            <div class="divide-y divide-(--ui-border)">
              <div class="flex items-center justify-between gap-3 py-2 first:pt-0">
                <div class="min-w-0">
                  <p class="text-xs font-medium text-(--ui-text-highlighted)">应用保活</p>
                  <p class="text-[11px] text-(--ui-text-muted)">创建完成后可在「实例设置」开启</p>
                </div>
                <USwitch v-model="form.appKeepalive" />
              </div>
              <div class="flex items-center justify-between gap-3 py-2 last:pb-0">
                <div class="min-w-0">
                  <p class="text-xs font-medium text-(--ui-text-highlighted)">Google Play 商店</p>
                  <p class="text-[11px] text-(--ui-text-muted)">创建完成后在「实例设置 → 生态与存储」按需补全</p>
                </div>
                <UBadge color="neutral" variant="subtle" size="xs" class="shrink-0 whitespace-nowrap">建后补全</UBadge>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full items-center justify-between gap-3">
        <span class="text-xs text-(--ui-text-muted)">
          将分配 ADB 端口 <code class="font-mono text-(--ui-text)">127.0.0.1:{{ store.stats.value.nextAdbPort }}</code> · 创建后自动初始化
        </span>
        <div class="flex items-center gap-2">
          <UButton color="neutral" variant="ghost" label="取消" @click="emit('update:open', false)" />
          <UButton color="primary" icon="i-lucide-sparkles" label="立即创建实例" @click="submit" />
        </div>
      </div>
    </template>
  </UModal>
</template>
