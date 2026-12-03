<script setup lang="ts">
import {
  closeWindow,
  isFramelessHost,
  isMaximized,
  minimizeWindow,
  toggleWindowMaximize,
} from '../../utils/windowHost'

withDefaults(defineProps<{
  variant?: 'normal' | 'glass'
}>(), {
  variant: 'normal',
})
</script>

<template>
  <div
    v-if="isFramelessHost"
    data-no-drag
    class="ml-1.5 flex shrink-0 items-center"
    :class="variant === 'glass' ? 'gap-1 pl-1.5 border-l border-white/30 dark:border-white/15' : 'gap-0.5 pl-2 border-l border-(--ui-border)'"
  >
    <button
      type="button"
      aria-label="最小化"
      title="最小化"
      :class="variant === 'glass'
        ? 'liquid-glass-chip inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-(--ui-text-highlighted) transition-colors hover:bg-white/45 dark:hover:bg-white/15'
        : 'inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-(--ui-text-muted) transition-colors hover:bg-(--ui-bg-muted) hover:text-(--ui-text-highlighted)'"
      @click="minimizeWindow"
    >
      <UIcon name="i-lucide-minus" class="size-3.5" />
    </button>

    <button
      type="button"
      :aria-label="isMaximized ? '还原窗口' : '最大化'"
      :title="isMaximized ? '还原窗口' : '最大化'"
      :class="variant === 'glass'
        ? 'liquid-glass-chip inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-(--ui-text-highlighted) transition-colors hover:bg-white/45 dark:hover:bg-white/15'
        : 'inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-(--ui-text-muted) transition-colors hover:bg-(--ui-bg-muted) hover:text-(--ui-text-highlighted)'"
      @click="toggleWindowMaximize"
    >
      <UIcon :name="isMaximized ? 'i-lucide-copy' : 'i-lucide-square'" class="size-3" />
    </button>

    <button
      type="button"
      aria-label="关闭"
      title="关闭"
      :class="variant === 'glass'
        ? 'liquid-glass-chip inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-(--ui-text-highlighted) transition-colors hover:bg-rose-500 hover:text-white'
        : 'inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-(--ui-text-muted) transition-colors hover:bg-rose-500 hover:text-white'"
      @click="closeWindow"
    >
      <UIcon name="i-lucide-x" class="size-3.5" />
    </button>
  </div>
</template>
