<script setup lang="ts">
withDefaults(defineProps<{
  colorFrom?: string
  colorTo?: string
  borderWidth?: number
  roundedClass?: string
}>(), {
  colorFrom: '#f07060',
  colorTo: '#f59e0b',
  borderWidth: 2,
  roundedClass: 'rounded-2xl',
})
</script>

<template>
  <div class="relative isolate overflow-hidden p-[1.5px]" :class="roundedClass">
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
