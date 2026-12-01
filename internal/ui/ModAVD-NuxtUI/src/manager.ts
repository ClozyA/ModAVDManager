import ui from '@nuxt/ui/vue-plugin'
import { createApp } from 'vue'
import ManagerActions from './ManagerActions.vue'
import './manager.css'

createApp(ManagerActions).use(ui).mount('#nuxt-manager-actions')
