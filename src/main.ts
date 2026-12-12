import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { installLibrary } from './library'
import Shell from './Shell.vue'
import router from './router'
import { applyTheme } from './core/workspace'
import '@fontsource/barlow/400.css'
import '@fontsource/barlow/600.css'
import '@fontsource/ibm-plex-mono/600.css'
import './styles/base.css'
import './styles/layout.css'
import './styles/results.css'
import './styles/machine.css'
import { workspace } from './core/state'
import { buildClosureState, installClosureFixture } from './domain/closure'

applyTheme()
const app = createApp(Shell).use(createPinia()).use(router)
installLibrary(app)
app.mount('#app')

// 离线机演练与自动化复测钩子（同一浏览器站点内可用，不影响正常界面）。
if (typeof window !== 'undefined') {
  ;(window as unknown as Record<string, unknown>).__workspace = workspace
  ;(window as unknown as Record<string, unknown>).__closureFixture = { buildClosureState, installClosureFixture }
}
