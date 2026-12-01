<script setup lang="ts">
import { ref } from 'vue'

withDefaults(defineProps<{
  spotlightColor?: string
  roundedClass?: string
}>(), {
  spotlightColor: 'rgba(232, 100, 82, 0.14)',
  roundedClass: 'rounded-2xl',
})

const cardRef = ref<HTMLElement | null>(null)
const mouseX = ref(160)
const mouseY = ref(80)
const hovering = ref(false)

function onMove(e: MouseEvent): void {
  const rect = cardRef.value?.getBoundingClientRect()
  if (!rect) return
  mouseX.value = e.clientX - rect.left
  mouseY.value = e.clientY - rect.top
}
</script>

<template>
  <div
    ref="cardRef"
    class="group relative isolate overflow-hidden transition-all duration-300"
    :class="roundedClass"
    @mousemove="onMove"
    @mouseenter="hovering = true"
    @mouseleave="hovering = false"
  >
    <div
      class="pointer-events-none absolute inset-0 transition-opacity duration-300"
      :class="hovering ? 'opacity-100' : 'opacity-45'"
      :style="{
        background: `radial-gradient(280px circle at ${mouseX}px ${mouseY}px, ${spotlightColor}, transparent 75%)`,
      }"
    />
    <div class="relative z-10 h-full">
      <slot />
    </div>
  </div>
</template>
