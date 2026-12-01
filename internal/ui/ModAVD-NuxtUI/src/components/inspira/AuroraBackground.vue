<script setup>
defineProps({
  isDark: { type: Boolean, default: false },
})
</script>

<template>
  <div class="relative isolate overflow-hidden">
    <div
      class="pointer-events-none absolute -inset-12 opacity-85 blur-3xl inspira-aurora-layer"
      :style="isDark ? {
        backgroundImage:
          'radial-gradient(ellipse 55% 45% at 15% 15%, rgba(99, 102, 241, 0.38), transparent 70%), radial-gradient(ellipse 50% 45% at 85% 10%, rgba(56, 189, 248, 0.28), transparent 70%), radial-gradient(ellipse 45% 40% at 50% 0%, rgba(236, 72, 153, 0.22), transparent 68%)',
      } : {
        backgroundImage:
          'radial-gradient(ellipse 55% 45% at 15% 10%, rgba(99, 102, 241, 0.18), transparent 70%), radial-gradient(ellipse 50% 45% at 85% 12%, rgba(14, 165, 233, 0.16), transparent 70%), radial-gradient(ellipse 45% 40% at 50% 0%, rgba(244, 114, 182, 0.14), transparent 68%)',
      }"
      aria-hidden="true"
    />
    <div class="relative z-10">
      <slot />
    </div>
  </div>
</template>
