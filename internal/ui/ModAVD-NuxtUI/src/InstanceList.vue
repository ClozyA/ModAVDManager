<script setup>
import { onMounted, ref } from 'vue'

const result = ref(null)
const error = ref('')
const statuses = {
  online: '运行中',
  offline: '已关机',
  starting: '开机中',
  creating: '新建中',
  create_failed: '新建失败',
}

onMounted(async () => {
  try {
    const response = await fetch('/api/instances', { cache: 'no-store' })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    result.value = await response.json()
  } catch (cause) {
    error.value = `读取实例失败（${cause.message}）`
  }
})
</script>

<template>
  <section class="mt-6 space-y-3" aria-labelledby="installed-instances-heading">
    <h2 id="installed-instances-heading" class="font-medium text-highlighted">现有实例</h2>
    <p v-if="error" role="alert" class="text-sm text-error">{{ error }}</p>
    <p v-else-if="!result" class="text-sm text-muted">正在读取实例…</p>
    <template v-else>
      <p data-testid="avd-root" class="break-all text-sm text-muted">{{ result.root }}</p>
      <p v-if="result.instances.length === 0" class="text-sm text-muted">目录里没有实例。</p>
      <ul v-else class="divide-y divide-default rounded-xl border border-default">
        <li v-for="item in result.instances" :key="item.index" class="flex items-center justify-between gap-4 px-4 py-3">
          <span class="truncate font-medium text-highlighted">{{ item.title || item.name }}</span>
          <UBadge color="neutral" variant="subtle" :label="statuses[item.status] || item.status" />
        </li>
      </ul>
    </template>
  </section>
</template>
