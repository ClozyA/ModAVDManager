<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { Instance, ModAVDStore } from '../../data/store'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{
  instance: Instance | null
  store: ModAVDStore
}>()

const savedFps = (() => {
  try {
    const v = Number(localStorage.getItem('modavd.viewerFps'))
    if (Number.isFinite(v) && v >= 2 && v <= 30) return Math.round(v)
  } catch { /* ignore */ }
  return 15
})()

const targetFps = ref<number>(savedFps)
const frameUrl = ref<string>('')
const frameError = ref<string>('')
const actualFps = ref<number>(0)
const imgRef = ref<HTMLImageElement | null>(null)

let timer: ReturnType<typeof setTimeout> | null = null
let activeSeq = 0
let frameTimestamps: number[] = []

const isOnline = computed(() => props.instance?.status === 'online')

watch(targetFps, (v) => {
  const clamped = Math.min(30, Math.max(2, Math.round(Number(v) || 15)))
  if (clamped !== v) targetFps.value = clamped
  try { localStorage.setItem('modavd.viewerFps', String(clamped)) } catch { /* ignore */ }
})

function revokeFrame(): void {
  if (frameUrl.value) {
    URL.revokeObjectURL(frameUrl.value)
    frameUrl.value = ''
  }
}

function stopLoop(): void {
  activeSeq++
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  frameTimestamps = []
  actualFps.value = 0
}

async function pumpFrame(seq: number): Promise<void> {
  if (seq !== activeSeq || !open.value || !props.instance || !isOnline.value) return
  if (document.hidden) {
    timer = setTimeout(() => { void pumpFrame(seq) }, 400)
    return
  }
  const started = performance.now()
  if (props.store.state.liveMode) {
    try {
      const res = await fetch(`/api/instances/${props.instance.index}/screenshot`, {
        credentials: 'same-origin',
        cache: 'no-store',
      })
      if (seq !== activeSeq) return
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const blob = await res.blob()
      if (seq !== activeSeq) return
      const nextUrl = URL.createObjectURL(blob)
      revokeFrame()
      frameUrl.value = nextUrl
      frameError.value = ''
      const now = performance.now()
      frameTimestamps.push(now)
      frameTimestamps = frameTimestamps.filter((t) => now - t <= 2000)
      if (frameTimestamps.length >= 2) {
        const span = (frameTimestamps[frameTimestamps.length - 1] - frameTimestamps[0]) / 1000
        actualFps.value = span > 0 ? +((frameTimestamps.length - 1) / span).toFixed(1) : 0
      }
    } catch {
      if (seq !== activeSeq) return
      frameError.value = '暂时取不到实时画面'
    }
  } else {
    frameError.value = ''
    actualFps.value = targetFps.value
  }
  if (seq !== activeSeq || !open.value) return
  const interval = Math.max(33, Math.round(1000 / targetFps.value))
  const elapsed = performance.now() - started
  const wait = Math.max(0, interval - elapsed)
  timer = setTimeout(() => { void pumpFrame(seq) }, wait)
}

watch(
  [open, () => props.instance?.index, isOnline],
  ([isOpen, , online]) => {
    stopLoop()
    frameError.value = ''
    if (isOpen && props.instance && online) {
      const seq = ++activeSeq
      void pumpFrame(seq)
    } else {
      revokeFrame()
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  stopLoop()
  revokeFrame()
})

function onScreenClick(ev: MouseEvent): void {
  if (!props.instance || !isOnline.value) return
  const img = imgRef.value
  if (!img || !img.naturalWidth || !img.naturalHeight) return
  const rect = img.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return
  const rx = (ev.clientX - rect.left) / rect.width
  const ry = (ev.clientY - rect.top) / rect.height
  if (rx < 0 || rx > 1 || ry < 0 || ry > 1) return
  const px = Math.round(rx * img.naturalWidth)
  const py = Math.round(ry * img.naturalHeight)
  void props.store.sendInputTap(props.instance, px, py)
}
</script>

<template>
  <!-- #427: Live screen viewer modal with adjustable 2-30 FPS (default 15) and touch input -->
  <UModal
    v-model:open="open"
    :title="instance ? `${instance.title} · 实时画面` : '实时画面'"
    :description="instance ? `设定 ${targetFps} 帧/秒${actualFps > 0 ? ` · 实际 ${actualFps} 帧/秒` : ''} · 点击画面可直接发送触控` : ''"
    :ui="{
      overlay: 'fixed inset-0 z-60 bg-black/65 backdrop-blur-xs',
      content: 'z-[61] sm:max-w-4xl bg-(--ui-bg-elevated) ring-1 ring-(--ui-border-accented) shadow-2xl',
    }"
  >
    <template #body>
      <div v-if="instance" class="space-y-3">
        <!-- FPS control bar (2-30 FPS, default 15) -->
        <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-(--ui-border) bg-(--ui-bg-muted) px-3.5 py-2 text-xs">
          <div class="flex items-center gap-2.5">
            <span class="font-medium text-(--ui-text-highlighted)">刷新帧率</span>
            <input
              v-model.number="targetFps"
              type="range"
              min="2"
              max="30"
              step="1"
              aria-label="画面刷新帧率"
              class="h-1.5 w-32 cursor-pointer accent-(--ui-primary)"
            />
            <span class="w-16 font-mono text-[11px] text-(--ui-text-toned)">{{ targetFps }} FPS</span>
          </div>
          <div class="flex items-center gap-2 text-[11px] text-(--ui-text-muted)">
            <span v-if="actualFps > 0" class="font-mono text-emerald-600 dark:text-emerald-400">实测 {{ actualFps }} FPS</span>
            <span v-else>{{ isOnline ? '等待画面帧…' : '实例已关机' }}</span>
          </div>
        </div>

        <!-- Live screen canvas -->
        <div class="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl border border-(--ui-border) bg-black select-none">
          <img
            v-if="frameUrl"
            ref="imgRef"
            :src="frameUrl"
            :alt="instance.title"
            class="max-h-full max-w-full cursor-crosshair object-contain"
            @click="onScreenClick"
          />
          <div v-else-if="frameError" class="px-4 text-center text-xs text-stone-300">
            {{ frameError }}
          </div>
          <div v-else-if="!store.state.liveMode" class="px-4 text-center text-xs text-stone-300">
            演示模式：生产环境下以 {{ targetFps }} 帧/秒 实时拉取共享内存画面并支持点击操作。
          </div>
          <div v-else class="flex items-center gap-2 text-xs text-stone-300">
            <UIcon name="i-lucide-loader-2" class="size-4 animate-spin" />
            <span>正在连接实时画面…</span>
          </div>
        </div>
      </div>
    </template>

    <template #footer>
      <div v-if="instance" class="flex w-full flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-1.5">
          <UButton size="xs" color="neutral" variant="soft" icon="i-lucide-arrow-left" label="返回" :disabled="!isOnline" @click="store.sendInputKey(instance, 'back')" />
          <UButton size="xs" color="neutral" variant="soft" icon="i-lucide-home" label="主页" :disabled="!isOnline" @click="store.sendInputKey(instance, 'home')" />
          <UButton size="xs" color="neutral" variant="soft" icon="i-lucide-square" label="最近任务" :disabled="!isOnline" @click="store.sendInputKey(instance, 'recents')" />
        </div>
        <UButton color="neutral" variant="ghost" size="sm" label="关闭" @click="open = false" />
      </div>
    </template>
  </UModal>
</template>
