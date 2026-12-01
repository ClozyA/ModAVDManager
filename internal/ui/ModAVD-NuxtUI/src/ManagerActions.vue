<script setup lang="ts">
import { onMounted, onUnmounted, shallowRef } from 'vue'

interface ActionDef {
  id: string
  icon: string
  buttonClass: string
}

interface ActionTarget extends ActionDef {
  source: HTMLElement
  element: HTMLSpanElement
}

interface ActionControl extends ActionTarget {
  label: string | undefined
  hidden: boolean
  disabled: boolean
  title: string | undefined
  ariaLabel: string | undefined
  hasPopup: 'dialog' | 'menu' | 'listbox' | 'tree' | 'grid' | 'true' | 'false' | undefined
  badge: Element | null
}

const controls = shallowRef<ActionControl[]>([])
const targets: ActionTarget[] = []
const observer = new MutationObserver(refresh)
const actions: ActionDef[] = [
  { id: 'createBtn', icon: 'i-lucide-plus', buttonClass: 'btn btn-primary' },
  { id: 'emptyCreate', icon: 'i-lucide-plus', buttonClass: 'btn btn-primary' },
  { id: 'deleteManyBtn', icon: 'i-lucide-trash-2', buttonClass: 'btn btn-secondary' },
  { id: 'updChip', icon: 'i-lucide-sliders-horizontal', buttonClass: 'tchip' },
  { id: 'actBtn', icon: 'i-lucide-activity', buttonClass: 'tchip' },
]

function refresh(): void {
  controls.value = targets.map(({ source, ...target }) => ({
    ...target,
    source,
    label: source.querySelector('[data-t]')?.textContent?.trim(),
    hidden: source.hidden,
    disabled: source.getAttribute('aria-disabled') === 'true',
    title: source.title || undefined,
    ariaLabel: source.getAttribute('aria-label') || undefined,
    hasPopup: (source.getAttribute('aria-haspopup') as ActionControl['hasPopup']) || undefined,
    badge: source.querySelector('.badge:not([hidden])'),
  }))
}

onMounted(() => {
  for (const action of actions) {
    const source = document.getElementById(action.id)
    if (!source) continue
    const element = document.createElement('span')
    element.className = 'nuxt-manager-target'
    source.after(element)
    source.classList.add('nuxt-manager-source')
    targets.push({ ...action, source, element })
    observer.observe(source, { attributes: true, characterData: true, childList: true, subtree: true })
  }
  refresh()
})

onUnmounted(() => {
  observer.disconnect()
  for (const { source, element } of targets) {
    source.classList.remove('nuxt-manager-source')
    element.remove()
  }
})
</script>

<template>
  <UApp :toaster="null">
    <Teleport v-for="control in controls" :key="control.id" :to="control.element">
      <UButton
        v-if="!control.hidden && control.label"
        :data-nuxt-action="control.id"
        :icon="control.icon"
        :class="control.buttonClass"
        :ui="{ leadingIcon: 'ic' }"
        variant="ghost"
        :disabled="control.disabled"
        :title="control.title"
        :aria-label="control.ariaLabel || control.label"
        :aria-haspopup="control.hasPopup"
        @click="control.source.click()"
      >
        <span class="lbl">{{ control.label }}</span>
        <span v-if="control.badge" :class="control.badge.className" aria-hidden="true">{{ control.badge.textContent }}</span>
      </UButton>
    </Teleport>
  </UApp>
</template>
