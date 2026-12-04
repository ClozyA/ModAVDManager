<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Instance, SceneKey } from '../../data/store'
import DotPattern from '../inspira/DotPattern.vue'

interface ScenePalette {
  bg1: string
  bg2: string
  accent: string
  accent2: string
  hud: string
}

const props = withDefaults(defineProps<{
  instance: Instance
  compact?: boolean
  clickable?: boolean
}>(), {
  compact: false,
  clickable: false,
})

const emit = defineEmits<{
  activate: []
}>()

const canActivate = computed(() =>
  props.clickable && (props.instance.status === 'online' || props.instance.status === 'offline'),
)

function onSurfaceClick(): void {
  if (canActivate.value) emit('activate')
}

const paletteMap: Record<Exclude<SceneKey, ''>, ScenePalette> = {
  arknights: { bg1: '#0f172a', bg2: '#1e293b', accent: '#38bdf8', accent2: '#f97316', hud: 'PRTS AUTO · 1-7' },
  starrail: { bg1: '#140f2d', bg2: '#241b4b', accent: '#a78bfa', accent2: '#facc15', hud: 'AUTO BATTLE · x2' },
  portrait_game: { bg1: '#181028', bg2: '#2d1c47', accent: '#f472b6', accent2: '#38bdf8', hud: 'STAGE 14-8' },
  reverse1999: { bg1: '#1d1612', bg2: '#33241c', accent: '#f59e0b', accent2: '#fb7185', hud: 'STORM SYNC' },
  azurlane: { bg1: '#0f2035', bg2: '#193556', accent: '#60a5fa', accent2: '#fbbf24', hud: 'STANDBY' },
  endfield: { bg1: '#18181b', bg2: '#27272a', accent: '#eab308', accent2: '#22d3ee', hud: 'AIC PROTOCOL' },
}

const shotFailed = ref(false)
// #365: Determine portrait frame by actual screenshot naturalHeight > naturalWidth, not config alone
const imgNaturalPortrait = ref<boolean | null>(null)
const imgNaturalSize = ref<{ w: number; h: number } | null>(null)

watch(() => props.instance.shotUrl, (next) => {
  shotFailed.value = false
  if (!next) {
    imgNaturalPortrait.value = null
    imgNaturalSize.value = null
  }
})

function onImgLoad(ev: Event): void {
  const el = ev.target as HTMLImageElement | null
  if (!el || !el.naturalWidth || !el.naturalHeight) return
  imgNaturalPortrait.value = el.naturalHeight > el.naturalWidth
  imgNaturalSize.value = { w: el.naturalWidth, h: el.naturalHeight }
}

const scene = computed<ScenePalette | null>(() => (props.instance.scene ? paletteMap[props.instance.scene] ?? null : null))
const isPortraitConfig = computed(() => props.instance.config.orientation === 'portrait')
const isPortraitFrame = computed(() => imgNaturalPortrait.value ?? isPortraitConfig.value)
const refreshLabel = computed(() => {
  if (props.instance.shotSource === 'shm' || (!props.instance.shotSource && props.instance.shmReady)) {
    return 'SHM · 1s 刷新'
  }
  return 'ADB · 5s 刷新'
})
</script>

<template>
  <div
    class="group/screen relative aspect-video w-full overflow-hidden select-none"
    :class="canActivate ? 'cursor-pointer' : ''"
    :role="canActivate ? 'button' : undefined"
    :tabindex="canActivate ? 0 : undefined"
    :aria-label="canActivate ? (instance.status === 'online' ? `打开 ${instance.title} 实时画面` : `开机 ${instance.title}`) : undefined"
    @click="onSurfaceClick"
    @keydown.enter.prevent="onSurfaceClick"
    @keydown.space.prevent="onSurfaceClick"
  >
    <!-- Online: Live real screenshot from Go backend, or stylized SVG ONLY in mock mode -->
    <template v-if="instance.status === 'online'">
      <div
        v-if="instance.shotUrl && !shotFailed"
        class="flex h-full w-full items-center justify-center bg-black"
      >
        <img
          :src="instance.shotUrl"
          :alt="instance.title"
          class="h-full w-full"
          :class="isPortraitFrame ? 'object-contain' : 'object-cover'"
          @load="onImgLoad"
          @error="shotFailed = true"
        />
      </div>

      <!-- Mock-only stylized preview when running under ?mock=1 -->
      <div v-else-if="scene && isPortraitConfig" class="flex h-full w-full items-center justify-center bg-black">
        <div class="relative h-full aspect-[9/16] overflow-hidden shadow-lg ring-1 ring-white/15">
          <svg class="h-full w-full" viewBox="0 0 180 320" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <defs>
              <linearGradient :id="`pbg-${instance.index}`" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" :stop-color="scene.bg1" />
                <stop offset="100%" :stop-color="scene.bg2" />
              </linearGradient>
              <radialGradient :id="`pglow-${instance.index}`" cx="50%" cy="38%" r="58%">
                <stop offset="0%" :stop-color="scene.accent" stop-opacity="0.45" />
                <stop offset="100%" :stop-color="scene.bg1" stop-opacity="0" />
              </radialGradient>
            </defs>
            <rect width="180" height="320" :fill="`url(#pbg-${instance.index})`" />
            <rect width="180" height="320" :fill="`url(#pglow-${instance.index})`" />
            <g stroke="rgba(255,255,255,0.09)" stroke-width="0.8">
              <line x1="0" y1="210" x2="180" y2="210" />
              <line x1="0" y1="245" x2="180" y2="245" />
              <line x1="90" y1="180" x2="90" y2="320" />
            </g>
            <circle cx="90" cy="126" r="34" :fill="scene.accent" opacity="0.25" />
            <circle cx="90" cy="126" r="18" :fill="scene.accent2" opacity="0.72" />
            <rect x="20" y="34" width="140" height="34" rx="8" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.18)" />
            <rect x="30" y="45" width="70" height="5" rx="2.5" :fill="scene.accent" />
            <rect x="30" y="55" width="110" height="4" rx="2" fill="rgba(255,255,255,0.3)" />
            <rect x="18" y="264" width="32" height="32" rx="8" fill="rgba(255,255,255,0.16)" />
            <rect x="58" y="264" width="32" height="32" rx="8" :fill="scene.accent" opacity="0.55" />
            <rect x="98" y="264" width="64" height="32" rx="10" :fill="scene.accent2" opacity="0.5" />
          </svg>
        </div>
      </div>

      <svg v-else-if="scene" class="h-full w-full" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient :id="`bg-${instance.index}`" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" :stop-color="scene.bg1" />
            <stop offset="100%" :stop-color="scene.bg2" />
          </linearGradient>
          <radialGradient :id="`glow-${instance.index}`" cx="68%" cy="42%" r="58%">
            <stop offset="0%" :stop-color="scene.accent" stop-opacity="0.45" />
            <stop offset="100%" :stop-color="scene.bg1" stop-opacity="0" />
          </radialGradient>
        </defs>
        <rect width="320" height="180" :fill="`url(#bg-${instance.index})`" />
        <rect width="320" height="180" :fill="`url(#glow-${instance.index})`" />
        <g stroke="rgba(255,255,255,0.08)" stroke-width="0.8">
          <line x1="0" y1="126" x2="320" y2="126" />
          <line x1="0" y1="146" x2="320" y2="146" />
          <line x1="0" y1="166" x2="320" y2="166" />
          <line x1="40" y1="108" x2="0" y2="180" />
          <line x1="160" y1="108" x2="160" y2="180" />
          <line x1="280" y1="108" x2="320" y2="180" />
        </g>
        <polygon points="185,38 258,76 230,132 152,102" :fill="scene.accent" opacity="0.22" />
        <polygon points="205,52 266,84 242,126 176,98" fill="none" :stroke="scene.accent" stroke-width="1.2" opacity="0.65" />
        <circle cx="222" cy="84" r="22" :fill="scene.accent2" opacity="0.24" />
        <circle cx="222" cy="84" r="10" :fill="scene.accent2" opacity="0.72" />
        <rect x="24" y="42" width="84" height="54" rx="8" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.16)" />
        <rect x="34" y="54" width="44" height="5" rx="2.5" :fill="scene.accent" opacity="0.9" />
        <rect x="34" y="65" width="60" height="4" rx="2" fill="rgba(255,255,255,0.35)" />
        <rect x="34" y="75" width="50" height="4" rx="2" fill="rgba(255,255,255,0.22)" />
        <g opacity="0.82">
          <rect x="24" y="148" width="22" height="18" rx="4" fill="rgba(255,255,255,0.14)" />
          <rect x="52" y="148" width="22" height="18" rx="4" fill="rgba(255,255,255,0.14)" />
          <rect x="80" y="148" width="22" height="18" rx="4" :fill="scene.accent" opacity="0.55" />
          <rect x="226" y="148" width="70" height="18" rx="9" :fill="scene.accent2" opacity="0.45" />
        </g>
      </svg>

      <!-- Live mode waiting for real frame -->
      <div v-else class="relative flex h-full w-full flex-col items-center justify-center bg-zinc-950 text-white/70">
        <DotPattern :size="18" :radius="1" />
        <div class="relative z-10 flex flex-col items-center gap-1.5">
          <UIcon name="i-lucide-monitor-play" class="size-5 text-emerald-400" />
          <span class="text-[11px] font-medium">{{ shotFailed ? '暂未捕获到实时画面' : '正在获取实时画面…' }}</span>
        </div>
      </div>

      <!-- Crisp HUD overlay -->
      <div class="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/65 to-transparent px-2.5 py-2 text-[10px] font-medium text-white/90">
        <span class="inline-flex items-center gap-1.5 font-mono">
          <span class="relative flex size-2">
            <span class="absolute inline-flex h-full w-full rounded-full bg-emerald-400 inspira-pulse-ring" />
            <span class="relative inline-flex size-2 rounded-full bg-emerald-400" />
          </span>
          LIVE · {{ instance.config.fps }} Hz
        </span>
        <span v-if="!compact" class="rounded bg-black/45 px-1.5 py-0.5 font-mono text-[10px] text-white/85 backdrop-blur-xs">
          <template v-if="scene">{{ isPortraitFrame ? '竖屏 · ' : '' }}{{ scene.hud }}</template>
          <template v-else>{{ isPortraitFrame ? '竖屏' : '横屏' }}</template>
        </span>
      </div>
      <div
        v-if="!compact"
        class="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/70 to-transparent px-2.5 py-1.5 text-[10px] text-white/75"
      >
        <span class="font-mono">
          {{ imgNaturalSize ? `${imgNaturalSize.w}×${imgNaturalSize.h}` : `${instance.config.width}×${instance.config.height}` }}
        </span>
        <span class="font-mono">{{ refreshLabel }}</span>
      </div>

      <!-- #435: Hover monitor icon overlay (no text label) to open live viewer -->
      <div
        v-if="canActivate"
        class="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-all duration-150 group-hover/screen:bg-black/28 group-hover/screen:opacity-100"
      >
        <span class="flex size-11 items-center justify-center rounded-full bg-black/65 text-white shadow-lg ring-1 ring-white/25 backdrop-blur-xs">
          <UIcon name="i-lucide-monitor" class="size-5" />
        </span>
      </div>
    </template>

    <!-- Starting / Creating: Real backend progress (#383) -->
    <template v-else-if="instance.status === 'starting' || instance.status === 'creating'">
      <div class="relative flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-amber-950/90 via-stone-900 to-zinc-950 px-4 text-center text-white">
        <DotPattern :size="16" :radius="1" />
        <div class="relative z-10 flex flex-col items-center gap-2">
          <div class="flex size-10 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/35">
            <UIcon name="i-lucide-rocket" class="size-5" />
          </div>
          <p class="text-xs font-semibold tracking-wide text-amber-200">
            {{ instance.status === 'creating' ? '正在新建实例' : '正在开机' }}<template v-if="instance.bootProgress > 0"> · {{ instance.bootProgress }}%</template>
          </p>
          <div class="h-1.5 w-36 overflow-hidden rounded-full bg-white/15">
            <div
              class="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-400 transition-all duration-300"
              :style="{ width: `${Math.max(8, instance.bootProgress || 0)}%` }"
            />
          </div>
          <p v-if="!compact && instance.bootStep" class="max-w-[230px] truncate text-[10px] text-white/65">
            {{ instance.bootStep }}
          </p>
        </div>
      </div>
    </template>

    <!-- Offline: #435 clean power icon inside standby tile / portrait outline (no "点按开机" text fluff) -->
    <template v-else>
      <div class="relative flex h-full w-full flex-col items-center justify-center bg-(--ui-bg-muted) text-(--ui-text-muted) transition-colors group-hover/screen:bg-(--ui-bg-accented)/50">
        <DotPattern :size="18" :radius="1.15" />
        <div
          v-if="isPortraitConfig"
          class="relative z-10 flex h-28 w-16 flex-col items-center justify-center gap-1 rounded-xl border-2 border-(--ui-border-accented) bg-(--ui-bg-elevated)/90 shadow-xs transition-all group-hover/screen:border-(--ui-primary) group-hover/screen:text-(--ui-primary)"
        >
          <UIcon name="i-lucide-power" class="size-5" />
          <span class="text-[9px] text-(--ui-text-muted)">竖屏</span>
        </div>
        <div
          v-else
          class="relative z-10 flex size-11 items-center justify-center rounded-xl border border-(--ui-border-accented) bg-(--ui-bg-elevated)/90 shadow-xs transition-all group-hover/screen:border-(--ui-primary) group-hover/screen:text-(--ui-primary)"
        >
          <UIcon name="i-lucide-power" class="size-5" />
        </div>
      </div>
    </template>
  </div>
</template>
