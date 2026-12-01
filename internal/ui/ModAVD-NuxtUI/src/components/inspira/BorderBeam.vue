<script setup>
defineProps({
  colorFrom: { type: String, default: '#f07060' },
  colorTo: { type: String, default: '#f59e0b' },
  borderWidth: { type: Number, default: 2 },
  roundedClass: { type: String, default: 'rounded-2xl' },
})
</script>

<template>
  <div class="relative isolate p-[1.5px] overflow-hidden" :class="roundedClass">
    <div
      class="pointer-events-none absolute -inset-[100%] inspira-beam-rotator opacity-90"
      :style="{
        background: `conic-gradient(from 0deg, transparent 0deg, transparent 250deg, ${colorFrom} 305deg, ${colorTo} 345deg, transparent 360deg)`,
      }"
    />
    <div class="relative z-10 h-full w-full overflow-hidden" :class="roundedClass">
      <slot />
    </div>
  </div>
</template>
