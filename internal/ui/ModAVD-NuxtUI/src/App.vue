<script setup>
import CreateInstanceDialog from './CreateInstanceDialog.vue'
import InstanceList from './InstanceList.vue'

const showInstances = import.meta.env.VITE_MODAVD_LIVE_PREVIEW === '1'
</script>

<template>
  <UApp>
    <main class="mx-auto max-w-2xl px-6 py-16 sm:py-24">
      <h1 class="text-2xl font-semibold tracking-tight text-highlighted">ModAVD-NuxtUI</h1>
      <InstanceList v-if="showInstances" />
      <div class="mt-6 rounded-xl border border-default bg-elevated/40 p-5 sm:p-6">
        <CreateInstanceDialog />
      </div>
    </main>
  </UApp>
</template>
