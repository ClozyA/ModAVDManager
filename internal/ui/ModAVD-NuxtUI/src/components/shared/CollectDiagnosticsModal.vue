<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { ModAVDStore } from '../../data/store'

const props = withDefaults(defineProps<{
  open?: boolean
  store: ModAVDStore
  preselectIndex?: number | null
}>(), {
  open: false,
  preselectIndex: null,
})

const emit = defineEmits<{
  'update:open': [value: boolean]
}>()

const selectedIndexes = ref<number[]>([])
const submitting = ref(false)
const collectError = ref('')
const collectAdvice = ref('')

watch(
  () => [props.open, props.preselectIndex] as const,
  ([isOpen, preIdx]) => {
    if (!isOpen) return
    collectError.value = ''
    collectAdvice.value = ''
    const all = props.store.state.instances
    if (preIdx !== null && preIdx !== undefined && all.some((i) => i.index === preIdx)) {
      selectedIndexes.value = [preIdx]
    } else {
      // #316: Default to running / starting instances; if none are running, select all
      const active = all.filter((i) => i.status === 'online' || i.status === 'starting').map((i) => i.index)
      selectedIndexes.value = active.length > 0 ? active : all.map((i) => i.index)
    }
  },
)

const activeCollectJob = computed(() =>
  props.store.state.jobs.find((j) => j.kind === 'collect-info' && j.state === 'running') || null,
)
const isRunningCollect = computed(() => Boolean(activeCollectJob.value))

const lastCollect = computed(() => props.store.state.lastCollect)

function toggleInstance(idx: number): void {
  const cur = selectedIndexes.value
  if (cur.includes(idx)) selectedIndexes.value = cur.filter((x) => x !== idx)
  else selectedIndexes.value = [...cur, idx]
}

function selectAll(): void {
  selectedIndexes.value = props.store.state.instances.map((i) => i.index)
}

function clearSelection(): void {
  selectedIndexes.value = []
}

async function startCollect(): Promise<void> {
  if (submitting.value || isRunningCollect.value) return
  submitting.value = true
  collectError.value = ''
  collectAdvice.value = ''
  try {
    const res = await props.store.collectDiagnostics(selectedIndexes.value)
    if (!res.ok) {
      collectError.value = res.error || '收集问题信息失败'
      collectAdvice.value = res.advice || ''
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <!-- #316: Collect diagnostics dialog with instance picker, actual size display, >25MB warning & open folder -->
  <UModal
    :open="open"
    title="收集问题信息"
    description="问题包只保存在这台电脑上，不会自动上传；导出前自动脱敏本机路径与账号凭据。"
    :ui="{
      overlay: 'fixed inset-0 z-60 bg-black/55 backdrop-blur-xs',
      content: 'z-[61] sm:max-w-xl bg-(--ui-bg-elevated) ring-1 ring-(--ui-border-accented) shadow-2xl',
    }"
    @update:open="emit('update:open', $event)"
  >
    <template #body>
      <div class="space-y-4">
        <div class="space-y-2.5 rounded-xl border border-(--ui-border) bg-(--ui-bg-muted) p-4">
          <div class="flex items-center justify-between gap-2">
            <div>
              <p class="text-xs font-semibold text-(--ui-text-highlighted)">选择要带入日志的实例</p>
              <p class="text-[11px] text-(--ui-text-muted)">电脑信息、管理器日志与组件状态总是会带上</p>
            </div>
            <div v-if="store.state.instances.length > 0" class="flex items-center gap-1">
              <UButton size="xs" color="neutral" variant="ghost" label="全选" @click="selectAll" />
              <UButton size="xs" color="neutral" variant="ghost" label="清空" @click="clearSelection" />
            </div>
          </div>

          <div v-if="store.state.instances.length === 0" class="py-3 text-xs text-(--ui-text-muted)">
            当前目录没有实例，将仅收集电脑环境、组件状态与管理器日志。
          </div>

          <div v-else class="max-h-44 space-y-1.5 overflow-y-auto pr-1">
            <label
              v-for="inst in store.state.instances"
              :key="inst.index"
              class="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-(--ui-border) bg-(--ui-bg-elevated) px-3 py-2 text-xs"
            >
              <span class="flex min-w-0 items-center gap-2.5">
                <input
                  type="checkbox"
                  :checked="selectedIndexes.includes(inst.index)"
                  class="size-4 rounded border-(--ui-border) accent-(--ui-primary)"
                  @change="toggleInstance(inst.index)"
                />
                <span class="truncate font-medium text-(--ui-text-highlighted)">{{ inst.title }}</span>
                <span class="font-mono text-[11px] text-(--ui-text-muted)">{{ inst.name }}</span>
              </span>
              <UBadge
                :color="inst.status === 'online' ? 'success' : inst.status === 'starting' ? 'warning' : 'neutral'"
                variant="soft"
                size="xs"
              >
                {{ inst.status === 'online' ? '运行中' : inst.status === 'starting' ? '开机中' : '已关机' }}
              </UBadge>
            </label>
          </div>

          <p v-if="store.state.instances.length > 0" class="text-[11px] text-(--ui-text-muted)">
            已选 {{ selectedIndexes.length }} / {{ store.state.instances.length }} 台实例（若当前后台尚未合并按实例筛选接口，将自动回退为整目录收集）。
          </p>
        </div>

        <!-- Running collect job progress + cancel -->
        <div
          v-if="activeCollectJob"
          class="space-y-2 rounded-xl border border-(--ui-border) bg-(--ui-bg-muted) p-3.5 text-xs"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="truncate text-(--ui-text-toned)">{{ activeCollectJob.message || '正在打包日志与诊断信息…' }}</span>
            <UButton size="xs" color="neutral" variant="ghost" label="取消" @click="store.cancelJob(activeCollectJob.id)" />
          </div>
          <UProgress :model-value="activeCollectJob.progress || undefined" color="primary" size="sm" />
        </div>

        <div
          v-if="collectError"
          role="alert"
          class="space-y-1 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300"
        >
          <p class="font-medium">{{ collectError }}</p>
          <p v-if="collectAdvice" class="text-[11px] opacity-90">建议：{{ collectAdvice }}</p>
        </div>

        <!-- Latest generated bundle status & actual size -->
        <div
          v-if="lastCollect"
          class="space-y-2 rounded-xl border border-(--ui-border) bg-(--ui-bg-muted) p-4 text-xs"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="font-semibold text-(--ui-text-highlighted)">最近一次生成的问题包</span>
            <UBadge v-if="lastCollect.zipSize" :color="lastCollect.over25Mb ? 'warning' : 'success'" variant="soft" size="xs">
              {{ lastCollect.zipSize }}
            </UBadge>
          </div>
          <p class="break-all font-mono text-[11px] text-(--ui-text-toned)">{{ lastCollect.zipPath || '已生成' }}</p>
          <p v-if="lastCollect.over25Mb" class="rounded-lg bg-amber-500/12 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-300">
            问题包已超过 GitHub Issue 25 MB 附件上限，建议少选几台实例重新收集或通过网盘分享。
          </p>
          <p v-if="lastCollect.privacyNote" class="text-[11px] text-(--ui-text-muted)">{{ lastCollect.privacyNote }}</p>
          <div class="pt-1">
            <UButton
              size="xs"
              color="neutral"
              variant="soft"
              icon="i-lucide-folder-open"
              label="在资源管理器里显示"
              @click="store.openCollectFolder(lastCollect.jobId)"
            />
          </div>
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton color="neutral" variant="ghost" label="关闭" @click="emit('update:open', false)" />
        <UButton
          color="primary"
          icon="i-lucide-wrench"
          :label="isRunningCollect ? '正在收集…' : '开始收集问题包'"
          :loading="submitting || isRunningCollect"
          @click="startCollect"
        />
      </div>
    </template>
  </UModal>
</template>
