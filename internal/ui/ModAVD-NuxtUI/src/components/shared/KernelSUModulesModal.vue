<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Instance, KernelSUModule, ModAVDStore } from '../../data/store'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{
  instance: Instance | null
  store: ModAVDStore
}>()

const modules = ref<KernelSUModule[]>([])
const loading = ref(false)
const loadError = ref('')
const actionError = ref('')
const actionAdvice = ref('')
const busy = ref(false)
const zipInput = ref<HTMLInputElement | null>(null)

const isOnline = computed(() => props.instance?.status === 'online')

async function refreshModules(): Promise<void> {
  if (!props.instance || !isOnline.value) {
    modules.value = []
    loadError.value = ''
    return
  }
  loading.value = true
  loadError.value = ''
  try {
    modules.value = await props.store.listKernelSUModules(props.instance)
  } catch (e) {
    loadError.value = e instanceof Error ? e.message : String(e)
  } finally {
    loading.value = false
  }
}

watch([open, () => props.instance?.index], ([isOpen]) => {
  if (isOpen) {
    actionError.value = ''
    actionAdvice.value = ''
    void refreshModules()
  }
})

function triggerPickZips(): void {
  zipInput.value?.click()
}

async function onPickZips(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  if (!files.length || !props.instance) return
  busy.value = true
  actionError.value = ''
  actionAdvice.value = ''
  try {
    const res = await props.store.installKernelSUModules(props.instance, files)
    if (res.ok) open.value = false
    else {
      actionError.value = res.error || '导入模块失败'
      actionAdvice.value = res.advice || ''
    }
  } finally {
    busy.value = false
  }
}

async function onRemoveModule(mod: KernelSUModule): Promise<void> {
  if (!props.instance || busy.value) return
  busy.value = true
  actionError.value = ''
  actionAdvice.value = ''
  try {
    const res = await props.store.removeKernelSUModule(props.instance, mod.id)
    if (res.ok) {
      if (props.store.state.mockMode) {
        modules.value = modules.value.filter((m) => m.id !== mod.id)
      } else {
        open.value = false
      }
    } else {
      actionError.value = res.error || '移除模块失败'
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
    title="KernelSU 模块管理"
    :description="instance ? `${instance.title}（#${instance.index}）的模块列表与一键批量导入` : ''"
    :ui="{
      overlay: 'fixed inset-0 z-60 bg-black/55 backdrop-blur-xs',
      content: 'z-[61] sm:max-w-xl bg-(--ui-bg-elevated) ring-1 ring-(--ui-border-accented) shadow-2xl',
    }"
  >
    <template #body>
      <div v-if="instance" class="space-y-4">
        <div class="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/8 p-3 text-[11px] text-amber-900 dark:text-amber-200">
          <UIcon name="i-lucide-shield-alert" class="mt-0.5 size-4 shrink-0 text-amber-500" />
          <span>模块会以 root 权限运行，仅导入你信任的第三方模块。可一次多选多个 <code class="font-mono">.zip</code>（如 ReZygisk + LSPosed / Vector），管理器会按依赖顺序刷入并冷启动生效。</span>
        </div>

        <div v-if="!isOnline" class="rounded-xl border border-(--ui-border) bg-(--ui-bg-muted)/50 p-4 text-xs text-(--ui-text-muted)">
          实例当前关机：可以直接点击下方「导入模块 (.zip)…」一键导入（会在后台自动开机刷入并冷启动生效）；查看已安装的模块列表需要先开机。
        </div>

        <div v-else class="space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold text-(--ui-text-highlighted)">已安装模块（{{ modules.length }}）</span>
            <UButton
              size="xs"
              color="neutral"
              variant="ghost"
              icon="i-lucide-refresh-cw"
              label="刷新"
              :loading="loading"
              @click="refreshModules"
            />
          </div>

          <div v-if="loadError" class="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300">
            读取模块列表失败：{{ loadError }}
          </div>

          <div v-else-if="loading && !modules.length" class="py-6 text-center text-xs text-(--ui-text-muted)">
            正在读取已安装的 KernelSU 模块…
          </div>

          <div v-else-if="!modules.length" class="rounded-xl border border-dashed border-(--ui-border-accented) py-6 text-center text-xs text-(--ui-text-muted)">
            暂无已安装的 KernelSU 模块，点击下方按钮批量导入 <code class="font-mono">.zip</code> 模块。
          </div>

          <div v-else class="max-h-72 space-y-2 overflow-y-auto pr-1">
            <div
              v-for="mod in modules"
              :key="mod.id"
              class="flex items-center justify-between gap-3 rounded-xl border border-(--ui-border) bg-(--ui-bg-muted)/40 px-3.5 py-2.5"
            >
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="truncate text-xs font-semibold text-(--ui-text-highlighted)">{{ mod.name || mod.id }}</span>
                  <span class="font-mono text-[10px] text-(--ui-text-muted)">({{ mod.id }})</span>
                  <UBadge v-if="mod.metamodule" color="info" variant="subtle" size="xs">Meta</UBadge>
                  <UBadge :color="mod.enabled ? 'success' : 'neutral'" variant="subtle" size="xs">
                    {{ mod.enabled ? '已启用' : '已禁用' }}
                  </UBadge>
                </div>
                <div class="mt-0.5 text-[11px] text-(--ui-text-muted)">
                  {{ [mod.version, mod.author].filter(Boolean).join(' · ') || '无版本信息' }}
                </div>
                <p v-if="mod.description" class="mt-0.5 line-clamp-2 text-[11px] text-(--ui-text-toned)">
                  {{ mod.description }}
                </p>
              </div>

              <UButton
                size="xs"
                color="error"
                variant="soft"
                icon="i-lucide-trash-2"
                label="移除"
                :disabled="busy"
                @click="onRemoveModule(mod)"
              />
            </div>
          </div>
        </div>

        <div
          v-if="actionError"
          role="alert"
          class="space-y-1 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300"
        >
          <p class="font-medium">{{ actionError }}</p>
          <p v-if="actionAdvice" class="text-[11px] opacity-90">建议：{{ actionAdvice }}</p>
        </div>

        <input
          ref="zipInput"
          type="file"
          multiple
          accept=".zip"
          class="hidden"
          @change="onPickZips"
        />
      </div>
    </template>

    <template #footer>
      <div class="flex w-full items-center justify-end gap-2">
        <UButton color="neutral" variant="ghost" size="sm" label="关闭" @click="open = false" />
        <UButton
          color="primary"
          size="sm"
          icon="i-lucide-package-plus"
          label="导入模块 (.zip)…"
          :loading="busy"
          @click="triggerPickZips"
        />
      </div>
    </template>
  </UModal>
</template>
