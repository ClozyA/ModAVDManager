<script setup lang="ts">
import { computed, ref } from 'vue'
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

const activeTab = ref<'update' | 'general'>('update')
const tabItems = [
  { label: '更新', value: 'update', icon: 'i-lucide-download' },
  { label: '通用与外观', value: 'general', icon: 'i-lucide-settings' },
]

const ms = computed(() => props.store.state.managerSettings)
const confirmStopOpen = ref(false)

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
const targetVersion = computed(() => ms.value.preparedVersion || ms.value.latestVersion)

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

const updateHeadline = computed<{ title: string; badge: string; color: 'info' | 'primary' | 'success' | 'neutral' }>(() => {
  if (activeUpdateJob.value) return { title: '正在更新 ModAVD…', badge: '更新中', color: 'info' }
  if (ms.value.checking) return { title: '正在检查更新…', badge: '检查中', color: 'info' }
  if (targetVersion.value && (ms.value.hasUpdate || ms.value.preparedVersion)) {
    return {
      title: ms.value.preparedVersion ? `v${ms.value.preparedVersion} 已就绪，待安装` : `发现新版本 v${ms.value.latestVersion}`,
      badge: '可更新',
      color: 'primary',
    }
  }
  if (ms.value.checked) {
    return { title: '当前已是最新版本', badge: '最新', color: 'success' }
  }
  return { title: '尚未检查更新', badge: '未检查', color: 'neutral' }
})

const updateSubtext = computed(() => {
  if (activeUpdateJob.value?.message) return activeUpdateJob.value.message
  if (ms.value.message) return ms.value.message
  if (ms.value.hasUpdate || ms.value.preparedVersion) return '下载后自动校验签名并在安全关机后替换程序。'
  if (ms.value.checked) return '已向所选更新源核对版本，目前无需升级。'
  return '点击右侧「检查」向所选更新源查询是否有新版本。'
})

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
  <!-- #367 #369 #378 #379 #380 #381: Gear settings dialog -->
  <UModal
    :open="open"
    title="设置"
    description="排障与电脑检查已统一至顶栏「问题反馈」入口；组件下载源请在补全组件时选择。"
    :ui="{
      overlay: 'fixed inset-0 z-60 bg-black/55 backdrop-blur-xs',
      content: 'z-[61] sm:max-w-xl bg-(--ui-bg-elevated) ring-1 ring-(--ui-border-accented) shadow-2xl',
    }"
    @update:open="emit('update:open', $event)"
  >
    <template #body>
      <div class="space-y-4">
        <UTabs v-model="activeTab" :items="tabItems" :content="false" class="w-full" />

        <!-- Update Section (#378, #379, #380) -->
        <div v-if="activeTab === 'update'" class="space-y-4">
          <!-- No "当前版本" row (#380 — already in top bar); honest live update status + progress -->
          <div class="space-y-3 rounded-xl border border-(--ui-border) bg-(--ui-bg-muted) p-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2">
                  <span class="text-sm font-semibold text-(--ui-text-highlighted)">{{ updateHeadline.title }}</span>
                  <UBadge :color="updateHeadline.color" variant="soft" size="xs">{{ updateHeadline.badge }}</UBadge>
                </div>
                <p class="mt-1 text-xs text-(--ui-text-muted)">{{ updateSubtext }}</p>
              </div>
              <div class="flex items-center gap-2">
                <UButton
                  size="xs"
                  color="neutral"
                  variant="outline"
                  icon="i-lucide-refresh-cw"
                  label="检查"
                  :loading="ms.checking"
                  :disabled="updateBusy"
                  @click="confirmStopOpen = false; store.checkUpdate()"
                />
                <UButton
                  v-if="ms.hasUpdate || ms.preparedVersion"
                  size="xs"
                  color="primary"
                  icon="i-lucide-download"
                  :label="updateBusy ? '正在更新…' : '立即更新'"
                  :loading="updateBusy"
                  :disabled="!canClickInstall"
                  @click="onClickInstall"
                />
              </div>
            </div>

            <!-- Live update job progress bar + cancel -->
            <div v-if="activeUpdateJob" class="space-y-2 border-t border-(--ui-border) pt-3">
              <div class="flex items-center justify-between gap-2 text-xs">
                <span class="truncate text-(--ui-text-toned)">{{ activeUpdateJob.message || '正在下载并校验更新包…' }}</span>
                <div class="flex shrink-0 items-center gap-2">
                  <span v-if="activeUpdateJob.progress > 0" class="font-mono text-[11px] text-(--ui-text-muted)">
                    {{ activeUpdateJob.progress }}%
                  </span>
                  <UButton
                    size="xs"
                    color="neutral"
                    variant="ghost"
                    label="取消"
                    @click="store.cancelJob(activeUpdateJob.id)"
                  />
                </div>
              </div>
              <UProgress :model-value="activeUpdateJob.progress || undefined" color="primary" size="sm" />
            </div>

            <!-- Confirmation when instances are running -->
            <div
              v-else-if="confirmStopOpen && runningInstances.length > 0"
              class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200"
            >
              <span>当前有 {{ runningInstances.length }} 台实例正在运行，下载完成后会先安全关机再替换程序。</span>
              <div class="flex items-center gap-1.5">
                <UButton size="xs" color="neutral" variant="ghost" label="取消" @click="confirmStopOpen = false" />
                <UButton size="xs" color="primary" icon="i-lucide-power" label="关机并更新" @click="onClickInstall" />
              </div>
            </div>
          </div>

          <div
            v-if="!ms.updatable && ms.notUpdatableReason"
            class="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300"
          >
            {{ ms.notUpdatableReason }}
          </div>
          <div
            v-else-if="ms.loaded && !ms.canInstall && (ms.hasUpdate || ms.preparedVersion)"
            class="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300"
          >
            当前启动方式不支持在界面内自更新，请关掉管理器后运行 <code class="font-mono">tools\modavd.exe update install</code>。
          </div>

          <!-- Immediate check/apply error OR last recorded update failure -->
          <div
            v-if="ms.actionError || ms.lastUpdateError"
            role="alert"
            class="space-y-1 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300"
          >
            <p class="font-medium">{{ ms.actionError ? `无法更新：${ms.actionError}` : `上次更新没成功：${ms.lastUpdateError}` }}</p>
            <p v-if="ms.actionAdvice || ms.lastUpdateAdvice" class="text-[11px] opacity-90">
              建议：{{ ms.actionAdvice || ms.lastUpdateAdvice }}
            </p>
          </div>

          <!-- #378: Silent switch between GitHub / Mirror酱 without toast spam -->
          <div class="space-y-2 rounded-xl border border-(--ui-border) bg-(--ui-bg-muted) p-4">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-(--ui-text-highlighted)">更新源</span>
              <span class="text-[11px] text-(--ui-text-muted)">选中即保存，失败时才提示</span>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <UButton
                size="xs"
                :color="ms.updateSource === 'github' ? 'primary' : 'neutral'"
                :variant="ms.updateSource === 'github' ? 'solid' : 'outline'"
                label="GitHub 官方源"
                block
                @click="store.setUpdateSource('github')"
              />
              <UButton
                size="xs"
                :color="ms.updateSource === 'mirrorchyan' ? 'primary' : 'neutral'"
                :variant="ms.updateSource === 'mirrorchyan' ? 'solid' : 'outline'"
                label="Mirror 酱加速源"
                block
                @click="store.setUpdateSource('mirrorchyan')"
              />
            </div>

            <div class="pt-2">
              <UFormField label="Mirror 酱 CDK（可选）">
                <div class="flex gap-2">
                  <UInput
                    v-model="ms.cdk"
                    type="password"
                    :placeholder="ms.cdkSet ? '已设置 CDK（输入新值以替换）' : '输入 CDK 以启用高速镜像通道'"
                    size="sm"
                    class="flex-1"
                  />
                  <UButton size="sm" color="neutral" variant="soft" label="保存 CDK" :disabled="!ms.cdk.trim()" @click="onSaveCdk" />
                  <UButton v-if="ms.cdk || ms.cdkSet" size="sm" color="neutral" variant="ghost" label="清除" @click="onClearCdk" />
                </div>
              </UFormField>
              <p class="mt-1 text-[11px]" :class="ms.cdkSet ? 'text-emerald-600 dark:text-emerald-400' : 'text-(--ui-text-muted)'">
                {{ ms.cdkSet ? '已保存 CDK（本机加密存储）' : '尚未设置 CDK' }}
              </p>
            </div>
          </div>
        </div>

        <!-- General & Appearance Section -->
        <div v-else class="space-y-4">
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="space-y-2.5 rounded-xl border border-(--ui-border) bg-(--ui-bg-muted) p-4">
              <span class="text-xs font-semibold text-(--ui-text-highlighted)">界面语言</span>
              <USelect
                :model-value="ms.language"
                :items="langOptions"
                class="w-full"
                @update:model-value="onSelectLanguage"
              />
              <p class="text-[11px] text-(--ui-text-muted)">仅影响管理器界面，不改动已建实例的安卓系统语言。</p>
            </div>

            <div class="space-y-2.5 rounded-xl border border-(--ui-border) bg-(--ui-bg-muted) p-4">
              <span class="text-xs font-semibold text-(--ui-text-highlighted)">界面材质风格</span>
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
              <p class="text-[11px] text-(--ui-text-muted)">支持在浅色与深色模式下随时切换，弹窗均保持不透明。</p>
            </div>
          </div>

          <!-- #367: Root directory row in Settings as well -->
          <div class="flex items-center justify-between gap-3 rounded-xl border border-(--ui-border) bg-(--ui-bg-muted) p-4">
            <div class="min-w-0">
              <p class="text-xs font-semibold text-(--ui-text-highlighted)">根目录</p>
              <p class="mt-0.5 truncate font-mono text-[11px] text-(--ui-text-muted)" :title="store.state.root">
                {{ store.state.root || '未知目录' }}
              </p>
            </div>
            <UButton
              size="xs"
              color="neutral"
              variant="outline"
              icon="i-lucide-folder-open"
              label="打开文件夹"
              class="shrink-0"
              @click="store.openRootFolder()"
            />
          </div>
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full justify-end">
        <UButton color="neutral" variant="soft" label="完成" @click="emit('update:open', false)" />
      </div>
    </template>
  </UModal>
</template>
