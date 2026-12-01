<script setup>
import { ref } from 'vue'

defineProps({
  cols: { type: Number, default: 24 },
  rows: { type: Number, default: 6 },
  accentColor: { type: String, default: 'rgba(16, 185, 129, 0.18)' },
})

const activeCell = ref(17)
</script>

<template>
  <div
    class="pointer-events-none absolute inset-0 grid overflow-hidden opacity-75"
    :style="{
      gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
      gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
    }"
    aria-hidden="true"
  >
    <div
      v-for="n in cols * rows"
      :key="n"
      class="border-r border-b border-(--ui-border)/45 transition-colors duration-300"
      :style="n === activeCell || n === activeCell + 1 || n === activeCell + cols ? { backgroundColor: accentColor } : undefined"
    />
  </div>
</template>
