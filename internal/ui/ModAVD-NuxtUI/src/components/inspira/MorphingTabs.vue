<script setup>
defineProps({
  tabs: {
    type: Array,
    required: true, // [{ value, label, count?, icon? }]
  },
  modelValue: { type: String, required: true },
})
const emit = defineEmits(['update:modelValue'])
</script>

<template>
  <div
    role="tablist"
    class="inline-flex items-center gap-1 rounded-xl border border-(--ui-border) bg-(--ui-bg-muted)/80 p-1 backdrop-blur-md"
  >
    <button
      v-for="tab in tabs"
      :key="tab.value"
      type="button"
      role="tab"
      :aria-selected="modelValue === tab.value"
      class="relative inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-200"
      :class="modelValue === tab.value
        ? 'bg-(--ui-bg-elevated) text-(--ui-text-highlighted) shadow-sm ring-1 ring-(--ui-border-accented)/70'
        : 'text-(--ui-text-muted) hover:text-(--ui-text)'"
      @click="emit('update:modelValue', tab.value)"
    >
      <UIcon v-if="tab.icon" :name="tab.icon" class="size-3.5 shrink-0" />
      <span class="whitespace-nowrap">{{ tab.label }}</span>
      <span
        v-if="tab.count !== undefined"
        class="rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none tabular-nums"
        :class="modelValue === tab.value
          ? 'bg-(--ui-primary)/15 text-(--ui-primary)'
          : 'bg-(--ui-bg-accented)/70 text-(--ui-text-muted)'"
      >
        {{ tab.count }}
      </span>
    </button>
  </div>
</template>
