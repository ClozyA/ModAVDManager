<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { DesignVariant, ModAVDStore } from '../../data/store'

const props = withDefaults(defineProps<{
  open?: boolean
  store: ModAVDStore
  design?: DesignVariant
  isDark?: boolean
}>(), {
  open: false,
  design: 'v1',
  isDark: false,
})

const emit = defineEmits<{
  'update:open': [value: boolean]
  'update:design': [value: DesignVariant]
  'toggle-theme': []
}>()

const ms = computed(() => props.store.state.managerSettings)
const confirmStopOpen = ref(false)
const autoCheckedOnce = ref(false)

// #428: Auto-check for updates once when opening Settings
watch(() => props.open, (isOpen) => {
  if (!isOpen) {
    confirmStopOpen.value = false
    return
  }
  if (!autoCheckedOnce.value && props.store.state.liveMode && !ms.value.checked && !ms.value.checking) {
    autoCheckedOnce.value = true
    void props.store.checkUpdate()
  }
})

const activeUpdateJob = computed(() =>
  props.store.state.jobs.find((j) => j.kind === 'update' && j.state === 'running') || null,
)
const runningInstances = computed(() =>
  props.store.state.instances.filter((i) => i.status === 'online' || i.status === 'starting'),
)
const updateBusy = computed(() => ms.value.submitting || Boolean(activeUpdateJob.value))
const canClickInstall = computed(() =>
  (ms.value.hasUpdate || Boolean(ms.value.preparedVersion))
  && ms.value.canInstall
  && ms.value.updatable
  && !ms.value.checking
  && !updateBusy.value,
)

const latestVersionText = computed(() => {
  if (ms.value.checking) return '正在检查…'
  if (ms.value.preparedVersion) return `v${ms.value.preparedVersion}（已就绪）`
  if (ms.value.hasUpdate && ms.value.latestVersion) {
    const src = ms.value.latestSource === 'mirrorchyan' ? 'Mirror 酱' : (ms.value.latestSource ? 'GitHub' : '')
    return src ? `v${ms.value.latestVersion}（${src}）` : `v${ms.value.latestVersion}`
  }
  if (ms.value.checked) return ms.value.latestVersion ? `v${ms.value.latestVersion}（已是最新）` : '已是最新'
  return '未检查'
})

const langOptions = computed<Array<{ label: string; value: string }>>(() => {
  const sys = ms.value.systemLanguage
  const items: Array<{ label: string; value: string }> = [
    { label: sys ? `跟随系统（${sys}）` : '跟随系统', value: 'auto' },
  ]
  const backendLangs = ms.value.languages
  if (Array.isArray(backendLangs) && backendLangs.length > 0) {
    for (const l of backendLangs) {
      if (l?.code) items.push({ label: l.name || l.code, value: l.code })
    }
  } else {
    items.push({ label: '简体中文', value: 'zh-CN' })
    items.push({ label: 'English', value: 'en' })
  }
  return items
})

function onClickInstall(): void {
  if (!canClickInstall.value) return
  if (runningInstances.value.length > 0 && !confirmStopOpen.value) {
    confirmStopOpen.value = true
    return
  }
  confirmStopOpen.value = false
  const confirmed = runningInstances.value.map((i) => i.index)
  void props.store.applyUpdateNow(confirmed)
}

function onSaveCdk(): void {
  void props.store.saveCdk(ms.value.cdk)
}

function onClearCdk(): void {
  void props.store.saveCdk('')
}

function onSelectLanguage(val: unknown): void {
  if (typeof val === 'string') void props.store.setLocalePreference(val)
}
</script>

<template>
  <!-- #428: Redesigned concise single-page Settings (Update on top + Source + General, zero fluff) -->
  <UModal
    :open="open"
    title="设置"
    :ui="{
      overlay: 'fixed inset-0 z-60 bg-black/55 backdrop-blur-xs',
      content: 'z-[61] sm:max-w-xl bg-(--ui-bg-elevated) ring-1 ring-(--ui-border-accented) shadow-2xl',
    }"
    @update:open="emit('update:open', $event)"
  >
    <template #body>
      <div class="space-y-4">
        <!-- 1. 更新（最上面：当前版本 / 最新版本 / 检查更新 / 更新 / 进度与报错） -->
        <section class="space-y-3 rounded-xl border border-(--ui-border) bg-(--ui-bg-muted) p-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-xs font-semibold text-(--ui-text-highlighted)">更新</h3>
            <div class="flex items-center gap-2">
              <UButton
                size="xs"
                color="neutral"
                variant="outline"
                icon="i-lucide-refresh-cw"
                label="检查更新"
                :loading="ms.checking"
                :disabled="updateBusy"
                @click="confirmStopOpen = false; store.checkUpdate()"
              />
              <UButton
                size="xs"
                color="primary"
                icon="i-lucide-download"
                :label="updateBusy ? '正在更新…' : '更新'"
                :loading="updateBusy"
                :disabled="!canClickInstall"
                @click="onClickInstall"
              />
            </div>
          </div>

          <dl class="grid grid-cols-[5.5rem_1fr] gap-x-3 gap-y-1.5 text-xs">
            <dt class="text-(--ui-text-muted)">当前版本</dt>
            <dd class="font-mono font-medium text-(--ui-text-highlighted)">
              {{ store.state.version ? `v${store.state.version}` : '未知' }}
            </dd>
            <dt class="text-(--ui-text-muted)">最新版本</dt>
            <dd class="font-mono" :class="ms.hasUpdate || ms.preparedVersion ? 'font-semibold text-(--ui-primary)' : 'text-(--ui-text-toned)'">
              {{ latestVersionText }}
            </dd>
          </dl>

          <!-- Progress bar & unified error reporting inside the update progress block -->
          <div v-if="activeUpdateJob" class="space-y-2 border-t border-(--ui-border) pt-3">
            <div class="flex items-center justify-between gap-2 text-xs">
              <span class="truncate text-(--ui-text-toned)">{{ activeUpdateJob.message || '正在下载并校验更新包…' }}</span>
              <div class="flex shrink-0 items-center gap-2">
                <span v-if="activeUpdateJob.progress > 0" class="font-mono text-[11px] text-(--ui-text-muted)">
                  {{ activeUpdateJob.progress }}%
                </span>
                <UButton size="xs" color="neutral" variant="ghost" label="取消" @click="store.cancelJob(activeUpdateJob.id)" />
              </div>
            </div>
            <UProgress :model-value="activeUpdateJob.progress || undefined" color="primary" size="sm" />
          </div>

          <div
            v-else-if="confirmStopOpen && runningInstances.length > 0"
            class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200"
          >
            <span>有 {{ runningInstances.length }} 台实例正在运行，全部安全关机后再更新？</span>
            <div class="flex items-center gap-1.5">
              <UButton size="xs" color="neutral" variant="ghost" label="取消" @click="confirmStopOpen = false" />
              <UButton size="xs" color="primary" icon="i-lucide-power" label="关机并更新" @click="onClickInstall" />
            </div>
          </div>

          <div
            v-if="ms.actionError || ms.lastUpdateError"
            role="alert"
            class="space-y-1 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-700 dark:text-rose-300"
          >
            <p class="font-medium">{{ ms.actionError || ms.lastUpdateError }}</p>
            <p v-if="ms.actionAdvice || ms.lastUpdateAdvice" class="text-[11px] opacity-90">
              {{ ms.actionAdvice || ms.lastUpdateAdvice }}
            </p>
          </div>

          <div
            v-else-if="!ms.updatable && ms.notUpdatableReason"
            class="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-300"
          >
            {{ ms.notUpdatableReason }}
          </div>
        </section>

        <!-- 2. 更新源（GitHub / Mirror 酱二选一；选 Mirror 酱时才展示 CDK） -->
        <section class="space-y-3 rounded-xl border border-(--ui-border) bg-(--ui-bg-muted) p-4">
          <div class="grid grid-cols-[5.5rem_1fr] items-center gap-3 text-xs">
            <span class="font-medium text-(--ui-text-highlighted)">更新源</span>
            <div class="grid grid-cols-2 gap-2">
              <UButton
                size="xs"
                :color="ms.updateSource === 'github' ? 'primary' : 'neutral'"
                :variant="ms.updateSource === 'github' ? 'solid' : 'outline'"
                label="GitHub"
                block
                @click="store.setUpdateSource('github')"
              />
              <UButton
                size="xs"
                :color="ms.updateSource === 'mirrorchyan' ? 'primary' : 'neutral'"
                :variant="ms.updateSource === 'mirrorchyan' ? 'solid' : 'outline'"
                label="Mirror 酱"
                block
                @click="store.setUpdateSource('mirrorchyan')"
              />
            </div>
          </div>

          <div v-if="ms.updateSource === 'mirrorchyan'" class="grid grid-cols-[5.5rem_1fr] items-center gap-3 text-xs">
            <span class="text-(--ui-text-muted)">CDK</span>
            <div class="flex gap-2">
              <UInput
                v-model="ms.cdk"
                type="password"
                :placeholder="ms.cdkSet ? '已保存（输入新值替换）' : '输入 Mirror 酱 CDK'"
                size="sm"
                class="flex-1"
              />
              <UButton size="sm" color="neutral" variant="soft" label="保存" :disabled="!ms.cdk.trim()" @click="onSaveCdk" />
              <UButton v-if="ms.cdk || ms.cdkSet" size="sm" color="neutral" variant="ghost" label="清除" @click="onClearCdk" />
            </div>
          </div>
        </section>

        <!-- 3. 通用（语言 / 界面材质 / 根目录同一行） -->
        <section class="space-y-3 rounded-xl border border-(--ui-border) bg-(--ui-bg-muted) p-4 text-xs">
          <div class="grid grid-cols-[5.5rem_1fr] items-center gap-3">
            <span class="text-(--ui-text-muted)">语言</span>
            <USelect
              :model-value="ms.language"
              :items="langOptions"
              size="sm"
              class="w-full"
              @update:model-value="onSelectLanguage"
            />
          </div>

          <div class="grid grid-cols-[5.5rem_1fr] items-center gap-3">
            <span class="text-(--ui-text-muted)">界面风格</span>
            <div class="grid grid-cols-2 gap-2">
              <UButton
                size="xs"
                :color="design === 'v1' ? 'primary' : 'neutral'"
                :variant="design === 'v1' ? 'solid' : 'outline'"
                label="普通版"
                block
                @click="emit('update:design', 'v1')"
              />
              <UButton
                size="xs"
                :color="design === 'v1-glass' ? 'primary' : 'neutral'"
                :variant="design === 'v1-glass' ? 'solid' : 'outline'"
                label="液态玻璃版"
                block
                @click="emit('update:design', 'v1-glass')"
              />
            </div>
          </div>

          <div class="grid grid-cols-[5.5rem_1fr] items-center gap-3">
            <span class="text-(--ui-text-muted)">根目录</span>
            <div class="flex min-w-0 items-center justify-between gap-2">
              <span class="truncate font-mono text-[11px] text-(--ui-text-toned)" :title="store.state.root">
                {{ store.state.root || '未知目录' }}
              </span>
              <UButton
                size="xs"
                color="neutral"
                variant="outline"
                icon="i-lucide-folder-open"
                label="打开目录"
                class="shrink-0"
                @click="store.openRootFolder()"
              />
            </div>
          </div>
        </section>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full justify-end">
        <UButton color="neutral" variant="soft" label="关闭" @click="emit('update:open', false)" />
      </div>
    </template>
  </UModal>
</template>
