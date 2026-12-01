<script setup>
import { ref } from 'vue'

const props = defineProps({
  roundedClass: { type: String, default: 'rounded-2xl' },
  tilt: { type: Boolean, default: false },
})

const cardRef = ref(null)
const glareX = ref(72)
const glareY = ref(24)
const rotX = ref(0)
const rotY = ref(0)
const hovering = ref(false)

function onMove(e) {
  const rect = cardRef.value?.getBoundingClientRect()
  if (!rect) return
  const px = (e.clientX - rect.left) / rect.width
  const py = (e.clientY - rect.top) / rect.height
  glareX.value = Math.round(px * 100)
  glareY.value = Math.round(py * 100)
  if (props.tilt) {
    rotX.value = (0.5 - py) * 5
    rotY.value = (px - 0.5) * 6
  }
}

function onLeave() {
  hovering.value = false
  rotX.value = 0
  rotY.value = 0
}
</script>

<template>
  <div
    ref="cardRef"
    class="relative isolate overflow-hidden transition-transform duration-200 will-change-transform"
    :class="roundedClass"
    :style="tilt ? { transform: `perspective(900px) rotateX(${rotX}deg) rotateY(${rotY}deg)` } : undefined"
    @mousemove="onMove"
    @mouseenter="hovering = true"
    @mouseleave="onLeave"
  >
    <slot />
    <!-- Subtle specular glare sweep -->
    <div
      class="pointer-events-none absolute inset-0 z-20 transition-opacity duration-300"
      :class="hovering ? 'opacity-100' : 'opacity-45'"
      :style="{
        background: `radial-gradient(280px circle at ${glareX}% ${glareY}%, rgba(255, 255, 255, 0.16), transparent 62%)`,
      }"
      aria-hidden="true"
    />
  </div>
</template>
