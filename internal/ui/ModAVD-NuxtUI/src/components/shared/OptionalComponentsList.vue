<script setup lang="ts">
import { computed, ref } from 'vue'
import type { ModAVDStore } from '../../data/store'

const props = defineProps<{
  store: ModAVDStore
}>()

const emit = defineEmits<{
  'open-components-fetch': [playStore: boolean]
}>()

const expandedId = ref<'playstore' | 'kernelsu' | null>(null)
const busyId = ref<'playstore' | 'kernelsu' | null>(null)
const psInput = ref<HTMLInputElement | null>(null)
const ksuInput = ref<HTMLInputElement | null>(null)

const ps = computed(() => props.store.state.playStore)
const ksu = computed(() => props.store.state.kernelsu)
const hasAny = computed(() => Boolean(ps.value || ksu.value))
const psImportJob = computed(() =>
  props.store.state.jobs.find((j) => (j.kind === 'playstore-import' || j.kind === 'components') && j.state === 'running') || null,
)
const ksuImportJob = computed(() =>
  props.store.state.jobs.find((j) => j.kind === 'ksu-import' && j.state === 'running') || null,
)

function toggle(id: 'playstore' | 'kernelsu'): void {
  expandedId.value = expandedId.value === id ? null : id
}

function pickPlayStoreFiles(): void {
  psInput.value?.click()
}

function pickKsuFiles(): void {
  ksuInput.value?.click()
}

async function onPlayStoreFiles(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  if (!files.length) return
  busyId.value = 'playstore'
  try {
    await props.store.importPlayStore(files)
  } finally {
    busyId.value = null
  }
}

async function onFetchKsu(): Promise<void> {
  busyId.value = 'kernelsu'
  try {
    await props.store.fetchKernelSU()
  } finally {
    busyId.value = null
  }
}

async function onKsuFiles(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  if (!files.length) return
  busyId.value = 'kernelsu'
  try {
    await props.store.importKernelSU(files)
  } finally {
    busyId.value = null
  }
}
</script>

<template>
  <div v-if="hasAny" class="mt-4 border-t border-(--ui-border-muted) pt-3.5">
    <div class="mb-2 flex items-center justify-between">
      <h3 class="text-xs font-semibold text-(--ui-text-highlighted)">可选组件</h3>
      <span class="text-[11px] text-(--ui-text-muted)">展开后可下载或导入本地文件</span>
    </div>

    <div class="divide-y divide-(--ui-border-muted) rounded-xl border border-(--ui-border) bg-(--ui-bg-muted)/40">
      <!-- Row 1: Google Play 商店服务 -->
      <div v-if="ps">
        <button
          type="button"
          class="flex w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-(--ui-bg-muted)/60"
          @click="toggle('playstore')"
        >
          <div class="min-w-0">
            <p class="truncate text-xs font-medium text-(--ui-text-highlighted)">Google Play 商店服务</p>
            <p class="truncate font-mono text-[11px] text-(--ui-text-muted)">
              {{ ps.ready ? (ps.version ? `版本 ${ps.version} · 已就绪` : '5 个文件已就绪') : '需准备 5 个商店组件文件' }}
            </p>
          </div>
          <div class="flex shrink-0 items-center gap-1.5">
            <UBadge :color="ps.ready ? 'success' : 'neutral'" variant="soft" size="xs">
              {{ ps.ready ? '已就绪' : '未安装' }}
            </UBadge>
            <UIcon
              :name="expandedId === 'playstore' ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
              class="size-3.5 text-(--ui-text-muted)"
            />
          </div>
        </button>

        <div v-if="expandedId === 'playstore'" class="space-y-2.5 border-t border-(--ui-border-muted) px-3.5 py-3 text-[11px] text-(--ui-text-muted)">
          <p v-if="ps.ready" class="text-emerald-700 dark:text-emerald-300">
            Google Play 商店组件已就绪，可在实例的「⋯」菜单或「实例设置 → 存储与生态」里为单台实例补全。
          </p>
          <p v-else>
            准备后即可为实例装入 Google Play 商店、Play 服务、GSF 与合作伙伴设置；可随补全组件一并下载，或导入本地文件。
          </p>

          <div v-if="ps.files.length > 0" class="flex flex-wrap gap-1">
            <UBadge
              v-for="f in ps.files"
              :key="f.name"
              :color="f.present ? 'success' : 'warning'"
              variant="subtle"
              size="xs"
              class="font-mono"
            >
              {{ f.present ? '✓' : '缺' }} {{ f.name }}
            </UBadge>
          </div>

          <div v-if="psImportJob" class="space-y-1.5 rounded-lg border border-(--ui-border) bg-(--ui-bg-elevated)/70 p-2.5">
            <div class="flex items-center justify-between gap-2">
              <span class="truncate text-(--ui-text-toned)">{{ psImportJob.message || '正在处理 Google Play 商店组件…' }}</span>
              <UButton size="xs" color="neutral" variant="ghost" label="取消" @click="store.cancelJob(psImportJob.id)" />
            </div>
            <UProgress :model-value="psImportJob.progress || undefined" color="primary" size="xs" />
          </div>

          <div class="flex flex-wrap items-center gap-2 pt-0.5">
            <UButton
              size="xs"
              color="primary"
              :variant="ps.ready ? 'soft' : 'solid'"
              icon="i-lucide-download"
              label="下载…"
              :disabled="busyId !== null || Boolean(psImportJob)"
              @click="emit('open-components-fetch', true)"
            />
            <UButton
              size="xs"
              color="neutral"
              variant="soft"
              icon="i-lucide-folder-up"
              label="使用我自己的文件…"
              :loading="busyId === 'playstore'"
              :disabled="Boolean(psImportJob)"
              @click="pickPlayStoreFiles"
            />
            <input
              ref="psInput"
              type="file"
              multiple
              accept=".zip,.apk,.der"
              class="hidden"
              @change="onPlayStoreFiles"
            />
          </div>
        </div>
      </div>

      <!-- Row 2: KernelSU 组件（实验）— 100% symmetric layout with Google Play 商店服务 -->
      <div v-if="ksu">
        <button
          type="button"
          class="flex w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-(--ui-bg-muted)/60"
          @click="toggle('kernelsu')"
        >
          <div class="min-w-0">
            <p class="truncate text-xs font-medium text-(--ui-text-highlighted)">KernelSU 组件（实验）</p>
            <p class="truncate font-mono text-[11px] text-(--ui-text-muted)">
              {{ ksu.ready
                ? [ksu.version ? `v${ksu.version}` : '已就绪', ksu.kernelVersion].filter(Boolean).join(' · ')
                : (ksu.kernelVersion ? `需匹配内核 ${ksu.kernelVersion}` : '需准备 5 个 KernelSU 文件') }}
            </p>
          </div>
          <div class="flex shrink-0 items-center gap-1.5">
            <UBadge :color="ksu.ready ? 'success' : 'neutral'" variant="soft" size="xs">
              {{ ksu.ready ? '已就绪' : '未安装' }}
            </UBadge>
            <UIcon
              :name="expandedId === 'kernelsu' ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
              class="size-3.5 text-(--ui-text-muted)"
            />
          </div>
        </button>

        <div v-if="expandedId === 'kernelsu'" class="space-y-2.5 border-t border-(--ui-border-muted) px-3.5 py-3 text-[11px] text-(--ui-text-muted)">
          <p v-if="ksu.ready" class="text-emerald-700 dark:text-emerald-300">
            KernelSU {{ ksu.version || '3.3.1' }} 组件已就绪{{ ksu.lkmVerification === 'official' ? '（匹配正式发布校验值）' : '' }}，可在实例的「⋯」菜单或「实例设置 → 存储与生态」里启用并导入模块。
          </p>
          <p v-else>
            准备 <span class="font-mono">kernelsu.ko</span>（匹配内核 <span class="font-mono">{{ ksu.kernelVersion || '—' }}</span>）、<span class="font-mono">ksuinit</span>、<span class="font-mono">ksud</span>、<span class="font-mono">KernelSU.apk</span> 与 <span class="font-mono">meta-overlayfs.zip</span>，就绪后即可为单台实例启用。
          </p>

          <div v-if="ksu.files.length > 0" class="flex flex-wrap gap-1">
            <UBadge
              v-for="f in ksu.files"
              :key="f.name"
              :color="f.present ? 'success' : 'warning'"
              variant="subtle"
              size="xs"
              class="font-mono"
            >
              {{ f.present ? '✓' : '缺' }} {{ f.name }}
            </UBadge>
          </div>

          <div v-if="ksuImportJob" class="space-y-1.5 rounded-lg border border-(--ui-border) bg-(--ui-bg-elevated)/70 p-2.5">
            <div class="flex items-center justify-between gap-2">
              <span class="truncate text-(--ui-text-toned)">{{ ksuImportJob.message || '正在准备 KernelSU 组件…' }}</span>
              <UButton size="xs" color="neutral" variant="ghost" label="取消" @click="store.cancelJob(ksuImportJob.id)" />
            </div>
            <UProgress :model-value="ksuImportJob.progress || undefined" color="primary" size="xs" />
          </div>

          <div class="flex flex-wrap items-center gap-2 pt-0.5">
            <UButton
              v-if="ksu.downloadAvailable"
              size="xs"
              color="primary"
              :variant="ksu.ready ? 'soft' : 'solid'"
              icon="i-lucide-download"
              label="下载…"
              :loading="busyId === 'kernelsu' || Boolean(ksuImportJob)"
              :disabled="Boolean(ksuImportJob)"
              @click="onFetchKsu"
            />
            <UButton
              size="xs"
              color="neutral"
              variant="soft"
              icon="i-lucide-folder-up"
              label="使用我自己的文件…"
              :disabled="busyId !== null || Boolean(ksuImportJob)"
              @click="pickKsuFiles"
            />
            <input
              ref="ksuInput"
              type="file"
              multiple
              class="hidden"
              @change="onKsuFiles"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
