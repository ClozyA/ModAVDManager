<script setup lang="ts">
import { ref } from 'vue'

export interface DockItem {
  id: string
  label: string
  icon: string
  badge?: number
  active: boolean
}

defineProps<{
  items: DockItem[]
}>()

const emit = defineEmits<{
  select: [id: string]
}>()

const hoveredIndex = ref(-1)

function scaleClass(idx: number): string {
  if (hoveredIndex.value === -1) return 'scale-100'
  const dist = Math.abs(hoveredIndex.value - idx)
  if (dist === 0) return 'scale-115 -translate-y-1'
  if (dist === 1) return 'scale-105 -translate-y-0.5'
  return 'scale-100'
}
</script>

<template>
  <nav
    aria-label="快捷工具坞"
    class="inline-flex items-center gap-1.5 rounded-2xl border border-(--ui-border) bg-(--ui-bg-elevated)/90 px-2.5 py-2 shadow-lg backdrop-blur-xl"
    @mouseleave="hoveredIndex = -1"
  >
    <button
      v-for="(item, idx) in items"
      :key="item.id"
      type="button"
      class="group relative flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium transition-all duration-200"
      :class="[
        scaleClass(idx),
        item.active
          ? 'bg-(--ui-primary) text-white shadow-sm'
          : 'text-(--ui-text-toned) hover:bg-(--ui-bg-muted) hover:text-(--ui-text-highlighted)',
      ]"
      @mouseenter="hoveredIndex = idx"
      @click="emit('select', item.id)"
    >
      <UIcon :name="item.icon" class="size-4 shrink-0" />
      <span class="whitespace-nowrap">{{ item.label }}</span>
      <span
        v-if="item.badge"
        class="inline-flex min-w-4.5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none"
        :class="item.active ? 'bg-white/25 text-white' : 'bg-(--ui-primary)/15 text-(--ui-primary)'"
      >
        {{ item.badge }}
      </span>
    </button>
  </nav>
</template>
