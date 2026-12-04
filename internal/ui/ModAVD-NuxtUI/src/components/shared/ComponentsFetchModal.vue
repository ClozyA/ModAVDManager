<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { ComponentSource, ModAVDStore } from '../../data/store'

const props = withDefaults(defineProps<{
  open?: boolean
  store: ModAVDStore
  defaultPlayStore?: boolean
}>(), {
  open: false,
  defaultPlayStore: false,
})

const emit = defineEmits<{
  'update:open': [value: boolean]
}>()

const sourceOptions: Array<{ label: string; value: ComponentSource }> = [
  { label: '自动（按网络选择）', value: 'auto' },
  { label: 'googledownloads_cn（国内直连镜像）', value: 'googledownloads_cn' },
  { label: 'tencent（腾讯云镜像）', value: 'tencent' },
  { label: 'google（Google 官方源）', value: 'google' },
  { label: '自定义镜像地址', value: 'custom' },
]

const source = ref<ComponentSource>('auto')
const customUrlsText = ref('')
const playStore = ref(false)
const accepted = ref(false)
const loadingLicense = ref(false)
const submitting = ref(false)
const licenseText = ref('')
const licenseSource = ref('')
const licenseSha256 = ref('')
const errorMsg = ref('')

const parsedUrls = computed(() =>
  customUrlsText.value
    .split(/[\n,]/)
    .map((u) => u.trim())
    .filter(Boolean),
)

const canSubmit = computed(() =>
  !loadingLicense.value
  && !submitting.value
  && accepted.value
  && licenseSha256.value.length === 64
  && (source.value !== 'custom' || parsedUrls.value.length > 0),
)

async function loadLicense(): Promise<void> {
  if (source.value === 'custom' && parsedUrls.value.length === 0) {
    licenseText.value = ''
    licenseSha256.value = ''
    errorMsg.value = '请先输入至少一个自定义镜像地址（多个用逗号分隔）'
    return
  }
  loadingLicense.value = true
  errorMsg.value = ''
  accepted.value = false
  try {
    const res = await props.store.getComponentLicense(source.value, parsedUrls.value)
    licenseText.value = res.text
    licenseSource.value = res.source
    licenseSha256.value = res.sha256
  } catch (e) {
    licenseText.value = ''
    licenseSha256.value = ''
    errorMsg.value = e instanceof Error ? e.message : String(e)
  } finally {
    loadingLicense.value = false
  }
}

watch(
  () => props.open,
  async (val) => {
    if (!val) return
    errorMsg.value = ''
    accepted.value = false
    playStore.value = props.defaultPlayStore
    try {
      const saved = await props.store.getComponentSource()
      source.value = saved.source
      customUrlsText.value = saved.mirrorUrls.join(', ')
    } catch {
      source.value = 'auto'
    }
    await loadLicense()
  },
)

function onSourceChange(val: unknown): void {
  if (typeof val === 'string') {
    source.value = val as ComponentSource
    if (source.value !== 'custom' || parsedUrls.value.length > 0) {
      void loadLicense()
    }
  }
}

async function submit(): Promise<void> {
  if (!canSubmit.value) return
  submitting.value = true
  errorMsg.value = ''
  try {
    await props.store.fetchComponents({
      source: source.value,
      mirrorUrls: parsedUrls.value,
      licenseSha256: licenseSha256.value,
      playStore: playStore.value,
    })
    emit('update:open', false)
  } catch (e) {
    errorMsg.value = e instanceof Error ? e.message : String(e)
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <!-- #379: Download source is chosen and remembered inside the fetch components dialog -->
  <UModal
    :open="open"
    title="补全组件"
    description="下载运行模拟器所需的平台工具（ADB）、Android 14 系统镜像及可选服务。"
    :ui="{
      overlay: 'fixed inset-0 z-60 bg-black/55 backdrop-blur-xs',
      content: 'z-[61] sm:max-w-2xl bg-(--ui-bg-elevated) ring-1 ring-(--ui-border-accented) shadow-2xl',
    }"
    @update:open="emit('update:open', $event)"
  >
    <template #body>
      <div class="space-y-4">
        <div class="space-y-2 rounded-xl border border-(--ui-border) bg-(--ui-bg-muted) p-4">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-semibold text-(--ui-text-highlighted)">组件下载源</span>
            <UButton size="xs" color="neutral" variant="ghost" icon="i-lucide-refresh-cw" label="重新获取协议" :loading="loadingLicense" @click="loadLicense" />
          </div>
          <USelect :model-value="source" :items="sourceOptions" class="w-full" @update:model-value="onSourceChange" />
          <UInput
            v-if="source === 'custom'"
            v-model="customUrlsText"
            placeholder="https://example.com/android/repository（多个地址用逗号分隔）"
            size="sm"
            class="w-full font-mono"
            @blur="loadLicense"
          />
          <p class="text-[11px] text-(--ui-text-muted)">选的下载源会记住，<code class="font-mono">modavd components fetch</code> 也用它。</p>
        </div>

        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold text-(--ui-text-highlighted)">Android SDK 许可协议</span>
            <span v-if="licenseSource" class="font-mono text-[11px] text-(--ui-text-muted)">来源：{{ licenseSource }}</span>
          </div>
          <div class="max-h-48 overflow-y-auto rounded-xl border border-(--ui-border) bg-(--ui-bg-muted) p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-(--ui-text-toned)">
            <span v-if="loadingLicense">正在从所选下载源读取许可协议…</span>
            <span v-else-if="licenseText">{{ licenseText }}</span>
            <span v-else class="text-(--ui-text-muted)">尚未获取到许可协议文本</span>
          </div>
        </div>

        <div
          v-if="errorMsg"
          class="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300"
        >
          {{ errorMsg }}
        </div>

        <div class="space-y-2.5 rounded-xl border border-(--ui-border) bg-(--ui-bg-muted) p-3.5">
          <label class="flex cursor-pointer items-start gap-2.5 text-xs text-(--ui-text-highlighted)">
            <input v-model="playStore" type="checkbox" class="mt-0.5 size-4 rounded border-(--ui-border) accent-(--ui-primary)" />
            <span>
              <span class="font-medium">同时下载可选的 Google Play 商店服务</span>
              <span class="block text-[11px] text-(--ui-text-muted)">新建实例默认不带商店，补齐服务后可按需给单台实例安装。</span>
            </span>
          </label>

          <label class="flex cursor-pointer items-start gap-2.5 border-t border-(--ui-border) pt-2.5 text-xs text-(--ui-text-highlighted)">
            <input v-model="accepted" type="checkbox" class="mt-0.5 size-4 rounded border-(--ui-border) accent-(--ui-primary)" />
            <span class="font-medium">我已阅读并同意上述 Android 软件开发套件许可协议</span>
          </label>
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton color="neutral" variant="ghost" label="取消" @click="emit('update:open', false)" />
        <UButton
          color="primary"
          icon="i-lucide-download"
          label="同意并下载"
          :disabled="!canSubmit"
          :loading="submitting"
          @click="submit"
        />
      </div>
    </template>
  </UModal>
</template>
