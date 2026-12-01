<script setup>
defineProps({
  icon: { type: String, default: 'i-lucide-plus' },
  label: { type: String, required: true },
  shimmerFrom: { type: String, default: '' },
  size: { type: String, default: 'md' },
})
defineEmits(['click'])
</script>

<template>
  <button
    type="button"
    class="group relative inline-flex cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-xl font-medium text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-primary)"
    :class="size === 'sm' ? 'px-3.5 py-2 text-xs' : 'px-4 py-2.5 text-sm'"
    :style="{
      background: shimmerFrom || 'linear-gradient(135deg, var(--ui-color-primary-500), var(--ui-color-primary-600))',
    }"
    @click="$emit('click', $event)"
  >
    <span
      class="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/30 to-transparent inspira-shimmer-glint"
      aria-hidden="true"
    />
    <UIcon v-if="icon" :name="icon" class="relative z-10 size-4 shrink-0" />
    <span class="relative z-10 whitespace-nowrap">{{ label }}</span>
  </button>
</template>
