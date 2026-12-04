<script setup lang="ts">
import { computed, ref } from 'vue'
import type { ModAVDStore } from '../../data/store'

const props = withDefaults(defineProps<{
  store: ModAVDStore
  variant?: 'normal' | 'glass'
}>(), {
  variant: 'normal',
})

const busy = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)

const ksu = computed(() => props.store.state.kernelsu)
const statusLabel = computed(() => {
  if (!ksu.value) return '未检测'
  if (ksu.value.ready) return '已就绪'
  return '待准备'
})

async function onFetch(): Promise<void> {
  busy.value = true
  try {
    await props.store.fetchKernelSU()
  } finally {
    busy.value = false
  }
}

function triggerImport(): void {
  fileInput.value?.click()
}

async function onImportChange(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  if (!files.length) return
  busy.value = true
  try {
    await props.store.importKernelSU(files)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div
    v-if="ksu"
    class="mt-4 rounded-xl border border-(--ui-border) p-3.5"
    :class="variant === 'glass' ? 'liquid-glass-chip' : 'bg-(--ui-bg-muted)/50'"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <UIcon name="i-lucide-shield" class="size-4 text-violet-600 dark:text-violet-400" />
        <span class="text-xs font-semibold text-(--ui-text-highlighted)">KernelSU 组件（实验）</span>
        <UBadge :color="ksu.ready ? 'success' : 'warning'" variant="soft" size="xs">{{ statusLabel }}</UBadge>
        <UBadge v-if="ksu.lkmVerification === 'official'" color="info" variant="subtle" size="xs">官方校验</UBadge>
      </div>
      <span v-if="ksu.version || ksu.kernelVersion" class="font-mono text-[10px] text-(--ui-text-muted)">
        {{ [ksu.version ? `v${ksu.version}` : '', ksu.kernelVersion].filter(Boolean).join(' · ') }}
      </span>
    </div>

    <p class="mt-1.5 text-[11px] leading-relaxed text-(--ui-text-muted)">
      <template v-if="ksu.ready">
        5 个组件文件已就绪。可在实例卡片右侧「⋯」或「实例设置 → 存储与生态」里启用 KernelSU 并导入模块。
      </template>
      <template v-else>
        需准备 <span class="font-mono">kernelsu.ko</span>、<span class="font-mono">ksuinit</span>、<span class="font-mono">ksud</span>、<span class="font-mono">KernelSU.apk</span> 与 <span class="font-mono">meta-overlayfs.zip</span>，就绪后即可为单台实例启用。
      </template>
    </p>

    <div v-if="ksu.files.length > 0" class="mt-2 flex flex-wrap gap-1">
      <UBadge
        v-for="f in ksu.files"
        :key="f.name"
        :color="f.present ? 'success' : 'neutral'"
        variant="subtle"
        size="xs"
        class="font-mono"
      >
        {{ f.present ? '✓' : '○' }} {{ f.name }}
      </UBadge>
    </div>

    <div class="mt-3 flex flex-wrap items-center gap-2">
      <UButton
        v-if="ksu.downloadAvailable"
        size="xs"
        color="primary"
        :variant="ksu.ready ? 'soft' : 'solid'"
        icon="i-lucide-download"
        :label="ksu.ready ? '重新下载/校验官方组件' : '下载官方组件'"
        :loading="busy"
        @click="onFetch"
      />
      <UButton
        size="xs"
        color="neutral"
        variant="soft"
        icon="i-lucide-folder-up"
        label="导入组件文件…"
        :disabled="busy"
        @click="triggerImport"
      />
      <input
        ref="fileInput"
        type="file"
        multiple
        class="hidden"
        @change="onImportChange"
      />
    </div>
  </div>
</template>
