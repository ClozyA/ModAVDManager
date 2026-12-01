<script setup>
import { reactive, ref, watch } from 'vue'

const open = ref(false)
const state = reactive({ name: '', memory: 4096 })
const submitted = ref(null)
const memoryOptions = [
  { label: '2 GB', value: 2048 },
  { label: '4 GB', value: 4096 },
  { label: '8 GB', value: 8192 },
]

watch(open, (isOpen) => {
  if (isOpen) Object.assign(state, { name: '', memory: 4096 })
})

function validate(values) {
  return values.name.trim() ? [] : [{ name: 'name', message: '请输入实例名称' }]
}

function submit({ data }) {
  submitted.value = { name: data.name.trim(), memory: data.memory / 1024 }
  open.value = false
}
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div class="space-y-1">
      <h2 class="font-medium text-highlighted">模拟器实例</h2>
      <p class="text-sm text-muted">提交后会显示表单结果，不会创建实际实例。</p>
    </div>

    <UModal v-model:open="open" title="新建实例" description="填写测试用的实例名称和内存。">
      <UButton icon="i-lucide-plus" label="新建实例" />

      <template #body>
        <UForm :state="state" :validate="validate" class="space-y-4" @submit="submit">
          <UFormField label="实例名称" name="name" required>
            <UInput v-model="state.name" class="w-full" placeholder="例如 测试实例" />
          </UFormField>
          <UFormField label="内存" name="memory">
            <USelect v-model="state.memory" :items="memoryOptions" :content="{ position: 'popper' }" class="w-full" />
          </UFormField>
          <div class="flex justify-end gap-2">
            <UButton type="button" color="neutral" variant="soft" label="取消" @click="open = false" />
            <UButton type="submit" label="提交测试" />
          </div>
        </UForm>
      </template>
    </UModal>
  </div>

  <p v-if="submitted" role="status" class="mt-4 text-sm text-success">
    已提交测试：{{ submitted.name }}，{{ submitted.memory }} GB 内存。
  </p>
</template>
