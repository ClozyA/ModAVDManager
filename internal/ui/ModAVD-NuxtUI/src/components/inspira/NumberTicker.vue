<script setup>
import { ref, watch } from 'vue'

const props = defineProps({
  value: { type: Number, required: true },
  decimals: { type: Number, default: 0 },
  suffix: { type: String, default: '' },
})

const display = ref(props.value)

watch(
  () => props.value,
  (next, prev) => {
    const start = Number.isFinite(prev) ? prev : next
    const diff = next - start
    if (Math.abs(diff) < 0.001) {
      display.value = next
      return
    }
    const startTime = performance.now()
    const duration = 420
    function step(now) {
      const p = Math.min(1, (now - startTime) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      display.value = start + diff * eased
      if (p < 1) requestAnimationFrame(step)
      else display.value = next
    }
    requestAnimationFrame(step)
  },
)
</script>

<template>
  <span class="tabular-nums">{{ display.toFixed(decimals) }}{{ suffix }}</span>
</template>
