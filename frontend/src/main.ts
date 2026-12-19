import { VueQueryPlugin } from '@tanstack/vue-query'
import { createApp } from 'vue'
import App from './App.vue'
import { i18n } from './i18n'
import { router } from './router'

const app = createApp(App).use(i18n).use(VueQueryPlugin).use(router)
router.isReady().then(() => app.mount('#app'))
