<script setup>
defineProps({
  active: { type: Boolean, default: false },
  glowColor: { type: String, default: 'rgba(56, 189, 248, 0.45)' },
  roundedClass: { type: String, default: 'rounded-xl' },
})
</script>

<template>
  <div
    class="relative transition-all duration-300"
    :class="roundedClass"
    :style="active ? {
      boxShadow: `0 0 0 1px ${glowColor}, 0 8px 28px -8px ${glowColor}`,
    } : undefined"
  >
    <slot />
  </div>
</template>
