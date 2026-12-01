<script setup>
import { onMounted, ref, watchEffect } from 'vue'
import CreateInstanceModal from './components/shared/CreateInstanceModal.vue'
import InstanceSettingsModal from './components/shared/InstanceSettingsModal.vue'
import ManagerSettingsModal from './components/shared/ManagerSettingsModal.vue'
import { createModAVDStore } from './data/mockState.js'
import V1Atelier from './designs/v1/V1Atelier.vue'
import V1LiquidGlass from './designs/v1/V1LiquidGlass.vue'

const params = new URLSearchParams(window.location.search)
const validDesigns = ['v1', 'v1-glass']
const savedDesign = (() => { try { return localStorage.getItem('modavd.design') } catch { return null } })()
const savedTheme = (() => { try { return localStorage.getItem('modavd.theme') } catch { return null } })()
const initialDesign = validDesigns.includes(params.get('design'))
  ? params.get('design')
  : (validDesigns.includes(savedDesign) ? savedDesign : 'v1-glass')
const initialTheme = params.has('theme')
  ? params.get('theme') === 'dark'
  : (savedTheme ? savedTheme === 'dark' : window.matchMedia?.('(prefers-color-scheme: dark)').matches)
const initialView = ['instances', 'diagnostics', 'activity'].includes(params.get('view')) ? params.get('view') : 'instances'
const initialDialog = params.get('dialog') || ''
const cleanChrome = params.get('chrome') === 'clean'

const design = ref(initialDesign)
const isDark = ref(initialTheme)
const activeView = ref(initialView)
const createOpen = ref(initialDialog === 'create')
const settingsOpen = ref(initialDialog === 'settings')
const managerSettingsOpen = ref(initialDialog === 'manager-settings')

const store = createModAVDStore()
const settingsTarget = ref(store.state.instances[0] || null)

watchEffect(() => {
  const root = document.documentElement
  root.dataset.design = design.value
  root.classList.toggle('dark', isDark.value)
  root.classList.toggle('light', !isDark.value)
  try {
    if (!params.has('design')) localStorage.setItem('modavd.design', design.value)
    if (!params.has('theme')) localStorage.setItem('modavd.theme', isDark.value ? 'dark' : 'light')
  } catch { /* ignore */ }
})

onMounted(() => {
  store.initLiveBackend()
  if (params.has('select')) {
    const idx = Number(params.get('select'))
    if (Number.isFinite(idx)) store.state.selectedIndex = idx
  }
})

function openSettings(inst) {
  settingsTarget.value = inst
  settingsOpen.value = true
}

const designOptions = [
  { id: 'v1', label: '普通版' },
  { id: 'v1-glass', label: '液态玻璃版' },
]
</script>

<template>
  <UApp :toaster="null">
    <V1Atelier
      v-if="design === 'v1'"
      :store="store"
      :is-dark="isDark"
      :active-view="activeView"
      @toggle-theme="isDark = !isDark"
      @update:active-view="activeView = $event"
      @open-create="createOpen = true"
      @open-settings="openSettings"
      @open-manager-settings="managerSettingsOpen = true"
    />
    <V1LiquidGlass
      v-else
      :store="store"
      :is-dark="isDark"
      :active-view="activeView"
      @toggle-theme="isDark = !isDark"
      @update:active-view="activeView = $event"
      @open-create="createOpen = true"
      @open-settings="openSettings"
      @open-manager-settings="managerSettingsOpen = true"
    />

    <!-- Shared Opaque Interactive Modals -->
    <CreateInstanceModal v-model:open="createOpen" :store="store" @create="store.createInstance" />
    <InstanceSettingsModal
      v-if="settingsTarget"
      v-model:open="settingsOpen"
      :instance="settingsTarget"
      :store="store"
      @save="store.saveInstanceSettings(settingsTarget)"
    />
    <ManagerSettingsModal
      v-model:open="managerSettingsOpen"
      :store="store"
      :design="design"
      :is-dark="isDark"
      @update:design="design = $event"
      @toggle-theme="isDark = !isDark"
    />

    <!-- Live Notice Pill -->
    <div
      v-if="store.state.notice"
      role="status"
      class="fixed top-18 right-6 z-50 rounded-xl border border-(--ui-border-accented) bg-(--ui-bg-elevated) px-4 py-2.5 text-xs font-medium text-(--ui-text-highlighted) shadow-lg"
    >
      {{ store.state.notice }}
    </div>

    <!-- Surface Variant Switcher (hidden when ?chrome=clean for screenshots) -->
    <div
      v-if="!cleanChrome"
      class="fixed right-4 bottom-4 z-40 flex items-center gap-1 rounded-2xl border border-(--ui-border-accented) bg-(--ui-bg-elevated)/95 p-1.5 shadow-xl backdrop-blur-xl"
    >
      <UButton
        v-for="opt in designOptions"
        :key="opt.id"
        size="xs"
        :color="design === opt.id ? 'primary' : 'neutral'"
        :variant="design === opt.id ? 'solid' : 'ghost'"
        :label="opt.label"
        @click="design = opt.id"
      />
      <USeparator orientation="vertical" class="mx-1 h-4" />
      <UButton
        size="xs"
        color="neutral"
        variant="ghost"
        square
        :icon="isDark ? 'i-lucide-sun' : 'i-lucide-moon'"
        @click="isDark = !isDark"
      />
    </div>
  </UApp>
</template>
