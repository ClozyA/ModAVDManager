<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Instance, ModAVDStore } from '../../data/store'

export type FeatureKind = 'playstore' | 'ksu'
export type FeatureAction = 'install' | 'uninstall'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{
  instance: Instance | null
  feature: FeatureKind
  action: FeatureAction
  store: ModAVDStore
}>()

const emit = defineEmits<{
  'open-components-fetch': [playStore: boolean]
}>()

const purge = ref(false)
const busy = ref(false)
const actionError = ref('')
const actionAdvice = ref('')
const fileInput = ref<HTMLInputElement | null>(null)

watch(open, (val) => {
  if (val) {
    purge.value = false
    busy.value = false
    actionError.value = ''
    actionAdvice.value = ''
    if (props.action === 'install') {
      void props.store.refreshCheck(false)
    }
  }
})

const isInstall = computed(() => props.action === 'install')
const isPlayStore = computed(() => props.feature === 'playstore')

const componentStatus = computed(() =>
  isPlayStore.value ? props.store.state.playStore : props.store.state.kernelsu,
)
const filesReady = computed(() => Boolean(componentStatus.value?.ready))
const filesList = computed(() => componentStatus.value?.files || [])
const missingFiles = computed(() => filesList.value.filter((f) => !f.present))
const canDownloadOfficial = computed(() =>
  isPlayStore.value ? true : Boolean(props.store.state.kernelsu?.downloadAvailable),
)

const modalTitle = computed(() => {
  if (isPlayStore.value) return isInstall.value ? '补全 Google Play 商店？' : '移除 Google Play 商店？'
  return isInstall.value ? '启用 KernelSU（实验）？' : '移除 KernelSU？'
})

const confirmLabel = computed(() => {
  if (!isInstall.value) return '移除'
  return isPlayStore.value ? '补全' : '启用'
})

const runtimeHint = computed(() => {
  if (!props.instance) return ''
  return props.instance.status === 'online' || props.instance.status === 'starting'
    ? '它正开着：会先关机，做完按原来的方式开回来。'
    : '它现在关着：会在后台开机，做完再关上。'
})

async function onDownloadComponent(): Promise<void> {
  if (isPlayStore.value) {
    open.value = false
    emit('open-components-fetch', true)
    return
  }
  busy.value = true
  try {
    await props.store.fetchKernelSU()
  } finally {
    busy.value = false
  }
}

function triggerImportFiles(): void {
  fileInput.value?.click()
}

async function onImportFilesChange(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  if (!files.length) return
  busy.value = true
  try {
    if (isPlayStore.value) await props.store.importPlayStore(files)
    else await props.store.importKernelSU(files)
  } finally {
    busy.value = false
  }
}

async function onSubmit(): Promise<void> {
  if (!props.instance || busy.value) return
  busy.value = true
  actionError.value = ''
  actionAdvice.value = ''
  try {
    const res = isPlayStore.value
      ? (isInstall.value
          ? await props.store.installPlayStore(props.instance)
          : await props.store.uninstallPlayStore(props.instance))
      : (isInstall.value
          ? await props.store.installKernelSU(props.instance)
          : await props.store.uninstallKernelSU(props.instance, purge.value))
    if (res.ok) {
      open.value = false
    } else {
      actionError.value = res.error || '操作未成功'
      actionAdvice.value = res.advice || ''
    }
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="modalTitle"
    :description="instance ? `目标实例：${instance.title}（#${instance.index}）` : ''"
    :ui="{
      overlay: 'fixed inset-0 z-60 bg-black/55 backdrop-blur-xs',
      content: 'z-[61] sm:max-w-lg bg-(--ui-bg-elevated) ring-1 ring-(--ui-border-accented) shadow-2xl',
    }"
  >
    <template #body>
      <div v-if="instance" class="space-y-4 text-xs leading-relaxed text-(--ui-text-toned)">
        <!-- Primary description (100% consistent phrasing between Play Store and KernelSU) -->
        <p v-if="isPlayStore && isInstall">
          把这个目录里的 Google Play 商店（商店、Play 服务、GSF 和合作伙伴设置）装进
          <strong class="text-(--ui-text-highlighted)">{{ instance.title }}</strong>，藏起系统原来的占位应用。
        </p>
        <p v-else-if="isPlayStore && !isInstall">
          从 <strong class="text-(--ui-text-highlighted)">{{ instance.title }}</strong> 移除 Google Play 商店：卸掉商店和 Play 服务更新，删掉商店文件，换回系统原来的占位应用。
        </p>
        <p v-else-if="!isPlayStore && isInstall">
          为 <strong class="text-(--ui-text-highlighted)">{{ instance.title }}</strong> 单独生成带 KernelSU 的 ramdisk（不改全局系统镜像），装入
          <code class="rounded bg-(--ui-bg-muted) px-1 py-0.5 font-mono text-[11px]">ksud</code>、
          <code class="rounded bg-(--ui-bg-muted) px-1 py-0.5 font-mono text-[11px]">KernelSU Manager</code> 和
          <code class="rounded bg-(--ui-bg-muted) px-1 py-0.5 font-mono text-[11px]">meta-overlayfs</code> 模块系统。
        </p>
        <p v-else>
          移除 <strong class="text-(--ui-text-highlighted)">{{ instance.title }}</strong> 的 KernelSU ramdisk，恢复原版镜像启动。
        </p>

        <!-- Install: Unified missing-files or ready banner -->
        <template v-if="isInstall && componentStatus">
          <div
            v-if="!filesReady"
            class="space-y-3 rounded-xl border border-amber-500/35 bg-amber-500/8 p-3.5 text-amber-900 dark:text-amber-200"
          >
            <div class="flex items-start gap-2">
              <UIcon name="i-lucide-alert-triangle" class="mt-0.5 size-4 shrink-0 text-amber-500" />
              <div class="space-y-1">
                <div class="font-semibold">
                  {{ isPlayStore ? '当前目录还未备齐 Google Play 商店文件' : '当前目录还未备齐 KernelSU 组件文件' }}
                </div>
                <div class="text-[11px] opacity-90">
                  请先下载或导入以下 5 个文件，就绪后再执行{{ confirmLabel }}：
                </div>
              </div>
            </div>

            <div v-if="filesList.length > 0" class="flex flex-wrap gap-1.5">
              <UBadge
                v-for="f in filesList"
                :key="f.name"
                :color="f.present ? 'success' : 'warning'"
                variant="subtle"
                size="xs"
                class="font-mono"
              >
                {{ f.present ? '✓' : '缺' }} {{ f.name }}
              </UBadge>
            </div>

            <div class="flex flex-wrap items-center gap-2 pt-0.5">
              <UButton
                v-if="canDownloadOfficial"
                size="xs"
                color="primary"
                icon="i-lucide-download"
                label="下载…"
                :loading="busy"
                @click="onDownloadComponent"
              />
              <UButton
                size="xs"
                color="neutral"
                variant="soft"
                icon="i-lucide-folder-up"
                label="使用我自己的文件…"
                :disabled="busy"
                @click="triggerImportFiles"
              />
              <input
                ref="fileInput"
                type="file"
                multiple
                :accept="isPlayStore ? '.zip,.apk,.der' : undefined"
                class="hidden"
                @change="onImportFilesChange"
              />
            </div>
          </div>

          <div
            v-else
            class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/8 px-3.5 py-2.5 text-emerald-800 dark:text-emerald-300"
          >
            <div class="flex items-center gap-2">
              <UIcon name="i-lucide-check-circle-2" class="size-4 shrink-0" />
              <span>{{ isPlayStore ? 'Google Play 商店组件已就绪' : `KernelSU ${store.state.kernelsu?.version || '3.3.1'} 组件已就绪` }}</span>
            </div>
            <UBadge
              v-if="!isPlayStore && store.state.kernelsu?.lkmVerification === 'official'"
              color="success"
              variant="subtle"
              size="xs"
            >
              官方校验
            </UBadge>
          </div>
        </template>

        <!-- KernelSU uninstall purge checkbox -->
        <label
          v-if="!isPlayStore && !isInstall"
          class="flex cursor-pointer items-start gap-2.5 rounded-xl border border-(--ui-border) bg-(--ui-bg-muted)/50 p-3"
        >
          <input v-model="purge" type="checkbox" class="mt-0.5 accent-(--ui-primary)" />
          <span>
            <strong class="block text-(--ui-text-highlighted)">同时清理管理器安装的 KernelSU 数据和应用</strong>
            <span class="text-[11px] text-(--ui-text-muted)">保留共享模块目录；不勾选则仅恢复原版启动。</span>
          </span>
        </label>

        <div
          v-if="actionError"
          role="alert"
          class="space-y-1 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300"
        >
          <p class="font-medium">{{ actionError }}</p>
          <p v-if="actionAdvice" class="text-[11px] opacity-90">建议：{{ actionAdvice }}</p>
        </div>

        <!-- Unified info note box -->
        <div class="flex items-start gap-2 rounded-xl border border-(--ui-border) bg-(--ui-bg-muted)/60 p-3 text-[11px]">
          <UIcon name="i-lucide-info" class="mt-0.5 size-4 shrink-0 text-(--ui-primary)" />
          <div class="space-y-1">
            <p v-if="!isPlayStore && isInstall">
              实验功能。已知问题：启用 KernelSU 后系统调用会略慢，该实例性能会低于未启用状态。
            </p>
            <p>
              <template v-if="isPlayStore">
                要冷启动一次，几分钟，期间这台实例不能用。{{ runtimeHint }}
              </template>
              <template v-else-if="isInstall">
                首次启用会冷启动两次以激活 <span class="font-mono">meta-overlayfs</span>。{{ runtimeHint }}
              </template>
              <template v-else>
                恢复原版启动。未勾选清理时，客体内的应用和数据会保留。{{ runtimeHint }}
              </template>
            </p>
          </div>
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full items-center justify-between gap-2">
        <span v-if="isInstall && componentStatus && missingFiles.length > 0" class="text-[11px] text-amber-600 dark:text-amber-400">
          缺少 {{ missingFiles.length }} 个文件，下载或导入后即可{{ confirmLabel }}
        </span>
        <span v-else />
        <div class="flex items-center gap-2">
          <UButton color="neutral" variant="ghost" size="sm" label="取消" @click="open = false" />
          <UButton
            :color="isInstall ? 'primary' : 'error'"
            size="sm"
            :icon="isInstall ? 'i-lucide-plus' : 'i-lucide-x'"
            :label="confirmLabel"
            :loading="busy"
            :disabled="isInstall && Boolean(componentStatus && !filesReady)"
            @click="onSubmit"
          />
        </div>
      </div>
    </template>
  </UModal>
</template>
