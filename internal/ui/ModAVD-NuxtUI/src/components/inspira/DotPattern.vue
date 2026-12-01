<script setup lang="ts">
withDefaults(defineProps<{
  size?: number
  radius?: number
}>(), {
  size: 18,
  radius: 1.1,
})
</script>

<template>
  <svg
    class="pointer-events-none absolute inset-0 h-full w-full text-(--ui-text-muted)/25"
    aria-hidden="true"
  >
    <defs>
      <pattern id="inspira-dot-grid" :width="size" :height="size" patternUnits="userSpaceOnUse">
        <circle :cx="size / 2" :cy="size / 2" :r="radius" fill="currentColor" />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#inspira-dot-grid)" />
  </svg>
</template>
