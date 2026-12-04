<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Instance, ModAVDStore } from '../../data/store'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{
  instance: Instance | null
  action: 'install' | 'uninstall'
  store: ModAVDStore
}>()

const purge = ref(false)
const busy = ref(false)
const ksuFileInput = ref<HTMLInputElement | null>(null)

watch(open, (val) => {
  if (val) {
    purge.value = false
    busy.value = false
    if (props.action === 'install') {
      void props.store.refreshCheck(false)
    }
  }
})

const isInstall = computed(() => props.action === 'install')
const ksu = computed(() => props.store.state.kernelsu)
const filesReady = computed(() => Boolean(ksu.value?.ready))
const missingFiles = computed(() => (ksu.value?.files || []).filter((f) => !f.present))

const runtimeHint = computed(() => {
  if (!props.instance) return ''
  return props.instance.status === 'online' || props.instance.status === 'starting'
    ? '这台实例正开着：会先关机，做完后按原来的方式重新打开。'
    : '这台实例当前关机：会在后台自动开机完成配置，做完再关上。'
})

async function onFetchOfficial(): Promise<void> {
  busy.value = true
  try {
    await props.store.fetchKernelSU()
  } finally {
    busy.value = false
  }
}

function triggerImportFiles(): void {
  ksuFileInput.value?.click()
}

async function onImportFilesChange(e: Event): Promise<void> {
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

async function onSubmit(): Promise<void> {
  if (!props.instance || busy.value) return
  busy.value = true
  try {
    if (isInstall.value) {
      const res = await props.store.installKernelSU(props.instance)
      if (res.ok) open.value = false
    } else {
      const ok = await props.store.uninstallKernelSU(props.instance, purge.value)
      if (ok) open.value = false
    }
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="isInstall ? '启用 KernelSU（实验）' : '移除 KernelSU'"
    :description="instance ? `目标实例：${instance.title}（#${instance.index}）` : ''"
    :ui="{
      overlay: 'z-50 bg-black/55 backdrop-blur-xs',
      content: 'z-50 sm:max-w-lg bg-(--ui-bg-elevated) ring-1 ring-(--ui-border-accented) shadow-2xl',
    }"
  >
    <template #body>
      <div v-if="instance" class="space-y-4 text-xs leading-relaxed text-(--ui-text-toned)">
        <p v-if="isInstall">
          为 <strong class="text-(--ui-text-highlighted)">{{ instance.title }}</strong> 单独生成带 KernelSU 的 ramdisk（不改全局系统镜像），装入
          <code class="rounded bg-(--ui-bg-muted) px-1 py-0.5 font-mono text-[11px]">ksud</code>、
          <code class="rounded bg-(--ui-bg-muted) px-1 py-0.5 font-mono text-[11px]">KernelSU Manager</code> 与
          <code class="rounded bg-(--ui-bg-muted) px-1 py-0.5 font-mono text-[11px]">meta-overlayfs</code> 模块系统。
        </p>
        <p v-else>
          移除 <strong class="text-(--ui-text-highlighted)">{{ instance.title }}</strong> 的 KernelSU ramdisk，恢复原版镜像启动。
        </p>

        <!-- Install: Component readiness check -->
        <template v-if="isInstall">
          <div
            v-if="ksu && !filesReady"
            class="space-y-3 rounded-xl border border-amber-500/35 bg-amber-500/8 p-3.5 text-amber-900 dark:text-amber-200"
          >
            <div class="flex items-start gap-2">
              <UIcon name="i-lucide-alert-triangle" class="mt-0.5 size-4 shrink-0 text-amber-500" />
              <div class="space-y-1">
                <div class="font-semibold">当前目录还未备齐 KernelSU 组件文件</div>
                <div class="text-[11px] opacity-90">
                  需要先准备 5 个组件文件（内核版本 <span class="font-mono">{{ ksu.kernelVersion || '未知' }}</span>），就绪后再启用：
                </div>
              </div>
            </div>

            <div class="flex flex-wrap gap-1.5">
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

            <div class="flex flex-wrap items-center gap-2 pt-0.5">
              <UButton
                v-if="ksu.downloadAvailable"
                size="xs"
                color="primary"
                icon="i-lucide-download"
                label="下载官方组件"
                :loading="busy"
                @click="onFetchOfficial"
              />
              <UButton
                size="xs"
                color="neutral"
                variant="soft"
                icon="i-lucide-folder-up"
                label="手动导入文件…"
                :disabled="busy"
                @click="triggerImportFiles"
              />
              <input
                ref="ksuFileInput"
                type="file"
                multiple
                class="hidden"
                @change="onImportFilesChange"
              />
            </div>
          </div>

          <div
            v-else-if="ksu && filesReady"
            class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/8 px-3.5 py-2.5 text-emerald-800 dark:text-emerald-300"
          >
            <div class="flex items-center gap-2">
              <UIcon name="i-lucide-check-circle-2" class="size-4 shrink-0" />
              <span>
                KernelSU {{ ksu.version || '3.3.1' }} 组件已就绪
                <span v-if="ksu.kernelVersion" class="font-mono text-[11px] opacity-80">（{{ ksu.kernelVersion }}）</span>
              </span>
            </div>
            <UBadge v-if="ksu.lkmVerification === 'official'" color="success" variant="subtle" size="xs">官方校验</UBadge>
            <UBadge v-else-if="ksu.lkmVerification === 'trusted'" color="info" variant="subtle" size="xs">本地信任</UBadge>
          </div>

          <div class="flex items-start gap-2 rounded-xl border border-(--ui-border) bg-(--ui-bg-muted)/60 p-3 text-[11px]">
            <UIcon name="i-lucide-info" class="mt-0.5 size-4 shrink-0 text-(--ui-primary)" />
            <div class="space-y-1">
              <p>实验功能。已知问题：启用 KernelSU 后系统调用会略慢，该实例性能可能低于未启用状态。</p>
              <p>首次启用会冷启动两次以激活 <span class="font-mono">meta-overlayfs</span>。{{ runtimeHint }}</p>
            </div>
          </div>
        </template>

        <!-- Uninstall: Purge checkbox + note -->
        <template v-else>
          <label class="flex cursor-pointer items-start gap-2.5 rounded-xl border border-(--ui-border) bg-(--ui-bg-muted)/50 p-3">
            <input v-model="purge" type="checkbox" class="mt-0.5 accent-(--ui-primary)" />
            <span>
              <strong class="block text-(--ui-text-highlighted)">同时清理管理器安装的 KernelSU 数据和应用</strong>
              <span class="text-[11px] text-(--ui-text-muted)">会移除 KernelSU Manager 及受管理数据（保留共享模块目录）；不勾选则仅恢复原版启动。</span>
            </span>
          </label>
          <div class="flex items-start gap-2 rounded-xl border border-(--ui-border) bg-(--ui-bg-muted)/60 p-3 text-[11px]">
            <UIcon name="i-lucide-info" class="mt-0.5 size-4 shrink-0 text-(--ui-primary)" />
            <span>{{ runtimeHint }}</span>
          </div>
        </template>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full items-center justify-between gap-2">
        <span v-if="isInstall && missingFiles.length > 0" class="text-[11px] text-amber-600 dark:text-amber-400">
          缺少 {{ missingFiles.length }} 个文件，下载或导入完成后即可启用
        </span>
        <span v-else />
        <div class="flex items-center gap-2">
          <UButton color="neutral" variant="ghost" size="sm" label="取消" @click="open = false" />
          <UButton
            :color="isInstall ? 'primary' : 'error'"
            size="sm"
            :icon="isInstall ? 'i-lucide-shield-plus' : 'i-lucide-shield-off'"
            :label="isInstall ? '启用 KernelSU' : '移除 KernelSU'"
            :loading="busy"
            :disabled="isInstall && Boolean(ksu && !filesReady)"
            @click="onSubmit"
          />
        </div>
      </div>
    </template>
  </UModal>
</template>
