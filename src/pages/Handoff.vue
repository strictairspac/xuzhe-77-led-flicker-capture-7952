<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { exportHandoff } from '../core/exports'
import { meta, rowTime, roles } from '../core/workspace'
import { useWorkspace, workspace } from '../store'
import { buildClosureState } from '../domain/closure'
import {
  ACTION_SHUTTER_SCENE,
  MACHINE_CAPACITY,
  ORIGINAL_LIGHT_SCENE,
  machineSummary,
  sceneMatches,
} from '../core/machine'
import ResultPanel from '../components/ResultPanel.vue'
import SectionHead from '../components/SectionHead.vue'

const app = useWorkspace()
const selected = ref('')
const note = ref('')
const error = ref('')
const notice = ref('')
const signSection = ref<HTMLElement>()

const summary = computed(() => machineSummary(app.state))
const ledger = computed(() =>
  app.state.runs.map(run => ({
    run,
    handoff: app.state.handoffs.find(item => item.runId === run.id),
  })),
)
const run = computed(
  () =>
    app.state.runs.find(row => row.id === selected.value) ??
    app.state.runs.find(row => sceneMatches(row.scenario, ORIGINAL_LIGHT_SCENE)) ??
    app.state.runs[0],
)
const signed = computed(() => app.state.handoffs.find(item => item.runId === run.value?.id))
const reviewerLabel = computed(() => roles.find(item => item.value === app.state.role)?.label ?? '复核员')
const meterWidth = computed(() => Math.min(100, (summary.value.total / MACHINE_CAPACITY) * 100))

function choose(id: string, scrollToSign = false) {
  selected.value = id
  note.value = ''
  error.value = ''
  notice.value = ''
  if (scrollToSign) {
    nextTick(() => signSection.value?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
  }
}

function chooseScene(target: string) {
  const found = app.state.runs.find(row => sceneMatches(row.scenario, target))
  if (found) choose(found.id, true)
}

async function submitSign() {
  error.value = ''
  notice.value = ''
  if (!run.value) return
  const outcome = workspace.signWith(run.value.id, note.value, reviewerLabel.value)
  if (outcome.error) {
    error.value = outcome.error
    return
  }
  note.value = ''
  notice.value = `签发成功：「${outcome.handoff?.note ?? '已签发'}」已写入本机场次簿并持久化，刷新页面或在另一标签页重新打开都能查到这笔签名与交接说明。`
}

function loadClosureDemo() {
  const message = workspace.install(buildClosureState({ includeAction: true }))
  if (message) error.value = message
  selected.value = 'closure-original-light'
}

// 首次进入交接页时，自动把复核焦点落到待复核的「闭馆前原灯位」。
watch(
  () => app.state.runs.length,
  () => {
    if (!selected.value) {
      const original = app.state.runs.find(row => sceneMatches(row.scenario, ORIGINAL_LIGHT_SCENE))
      if (original) selected.value = original.id
    }
  },
  { immediate: true },
)
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[3]" hint="核对离线机内留下的每一场取景：查签名与交接说明，为最后槽位签发，导出交接凭证。" />

    <section class="panel machine-board" data-testid="machine-board" aria-label="离线机容量">
      <div class="capacity-head">
        <div>
          <h2>离线机场次簿</h2>
          <p class="capacity-sub">本机只收 {{ MACHINE_CAPACITY }} 份演算，每份对应一次取景。多标签页的签发与演算会自动合并，已报成功的提交重开后仍然认账。</p>
        </div>
        <StatusPill :tone="summary.full ? 'warn' : 'good'" data-testid="capacity-status">
          <span data-testid="capacity-count">机内 {{ summary.total }} / {{ MACHINE_CAPACITY }} 场</span>
          <template v-if="summary.over"> · 超出 {{ summary.total - MACHINE_CAPACITY }} 场</template>
          <template v-else-if="summary.full"> · 容量已满</template>
          <template v-else> · 剩余 {{ summary.free }} 槽</template>
        </StatusPill>
      </div>
      <div class="capacity-meter" aria-hidden="true" data-testid="capacity-meter">
        <span :class="{ over: summary.over, full: summary.full }" :style="{ width: meterWidth + '%' }"></span>
      </div>
      <ul class="capacity-stats">
        <li><strong data-testid="stat-total">{{ summary.total }}</strong><span>机内演算场次</span></li>
        <li><strong data-testid="stat-signed">{{ summary.signed }}</strong><span>已签名交接</span></li>
        <li><strong data-testid="stat-pending">{{ summary.pending }}</strong><span>待复核场次</span></li>
        <li><strong data-testid="stat-free">{{ summary.free }}</strong><span>剩余槽位</span></li>
      </ul>

      <div class="last-slot" data-testid="last-slot">
        <h3>最后一个位置</h3>
        <p class="last-slot-hint">尚未签名的场次就是还没完成交接的位置；摄影员可在此确认机内留下的是哪一场。</p>
        <div v-if="summary.pendingRuns.length" class="slot-cards">
          <article
            v-for="row in summary.pendingRuns"
            :key="row.id"
            class="slot-card"
            :class="{ 'slot-original': sceneMatches(row.scenario, ORIGINAL_LIGHT_SCENE) }"
            :data-testid="'slot-card-' + row.id"
          >
            <div class="slot-card-body">
              <span class="slot-badge" :class="sceneMatches(row.scenario, ORIGINAL_LIGHT_SCENE) ? 'badge-key' : 'badge-contest'">
                {{ sceneMatches(row.scenario, ORIGINAL_LIGHT_SCENE) ? '闭馆前原灯位 · 明早原布光依据' : sceneMatches(row.scenario, ACTION_SHUTTER_SCENE) ? '动作快门 · 下一站定曝光' : '待复核场次' }}
              </span>
              <strong class="slot-scene" data-testid="slot-scene-name">{{ row.scenario }}</strong>
              <small>{{ rowTime(row.at) }} · {{ row.inputs.length }} 条取景输入</small>
            </div>
            <AppButton primary class="small-button" data-testid="'review-' + row.id" @click="choose(row.id, true)">复核并签发</AppButton>
          </article>
        </div>
        <p v-else class="last-slot-done" data-testid="all-signed">机内 {{ summary.total }} 场已全部签名，没有待复核的最后位置。</p>
      </div>
    </section>

    <div v-if="run" class="work-grid handoff-grid">
      <div class="result-stack">
        <section class="panel">
          <div class="actions ledger-head">
            <h2>机内场次与签名（{{ ledger.length }}）</h2>
            <RouterLink class="app-link" to="/workbench">去{{ meta.modules[2] }}</RouterLink>
          </div>
          <div class="ledger" data-testid="session-ledger">
            <article
              v-for="(entry, index) in ledger"
              :key="entry.run.id"
              class="ledger-row"
              :class="{ active: run.id === entry.run.id, key: sceneMatches(entry.run.scenario, ORIGINAL_LIGHT_SCENE) }"
              :data-testid="'session-row-' + entry.run.id"
            >
              <button type="button" class="ledger-main" :aria-pressed="run.id === entry.run.id" @click="choose(entry.run.id)">
                <span class="ledger-no">{{ String(index + 1).padStart(2, '0') }}</span>
                <span class="ledger-title">
                  <strong>{{ entry.run.scenario }}</strong>
                  <small>{{ rowTime(entry.run.at) }} · {{ entry.run.inputs.length }} 条输入 · {{ entry.run.parameters.rows ?? '—' }} 行/牌</small>
                </span>
                <StatusPill :tone="entry.handoff ? 'good' : 'warn'">{{ entry.handoff ? '已签名' : '待复核' }}</StatusPill>
              </button>
              <div v-if="entry.handoff" class="ledger-sign" data-testid="ledger-signature">
                <p class="ledger-signer">签名：{{ entry.handoff.signer || '复核员' }}<template v-if="entry.handoff.signature && entry.handoff.signature !== entry.handoff.note"> · {{ entry.handoff.signature }}</template><small>{{ rowTime(entry.handoff.at) }}</small></p>
                <p class="ledger-note">交接说明：{{ entry.handoff.note }}</p>
              </div>
              <p v-else class="ledger-pending">本场尚未签发交接说明。</p>
            </article>
          </div>
        </section>

        <section ref="signSection" class="panel sign-panel" data-testid="sign-panel">
          <div class="actions">
            <h2>交接凭证</h2>
            <StatusPill :tone="signed ? 'good' : 'neutral'" data-testid="sign-status">{{ signed ? '已签发' : '待签发' }}</StatusPill>
          </div>
          <p class="sign-target">当前场次：<strong data-testid="sign-target-scene">{{ run.scenario }}</strong> <small>{{ rowTime(run.at) }}</small></p>
          <div v-if="signed" class="signed-card" data-testid="signed-detail">
            <p class="signed-signature-line">签名：{{ signed.signer || '复核员' }}<template v-if="signed.signature">（{{ signed.signature }}）</template></p>
            <p class="signed-note" data-testid="signed-note">{{ signed.note }}<br /><small>{{ rowTime(signed.at) }}</small></p>
          </div>
          <label v-else class="field"><span>交接说明</span>
            <textarea v-model="note" rows="3" data-testid="sign-textarea" placeholder="填写签名用语或交接说明，例如：闭馆见证" :disabled="app.state.role !== 'reviewer'" />
          </label>
          <div class="actions action-row">
            <AppButton v-if="!signed" primary data-testid="sign-button" :disabled="app.state.role !== 'reviewer'" @click="submitSign">{{ meta.handoff }}</AppButton>
            <AppButton :disabled="!signed || app.state.role === 'reader'" data-testid="export-button" @click="exportHandoff(run, signed)">导出凭证</AppButton>
          </div>
          <p v-if="notice" class="notice" role="status" data-testid="sign-success">{{ notice }}</p>
          <p v-if="error" class="feedback" role="alert" data-testid="sign-error">{{ error }}</p>
          <p v-if="!signed && app.state.role !== 'reviewer'" class="feedback">请在右上角把演示身份切换为「复核员」后签发。</p>
        </section>
      </div>
      <ResultPanel :result="run.result" />
    </div>

    <section v-else class="empty closure-empty" data-testid="handoff-empty">
      <p>机内还没有演算场次。可先到<RouterLink class="app-link" to="/workbench">逐行曝光</RouterLink>运行演算，或装入闭馆换灯演练数据查看 63 份已签场次与待复核的原灯位。</p>
      <AppButton primary data-testid="load-closure-fixture" @click="loadClosureDemo">装入闭馆演练数据（65 场事故状态）</AppButton>
    </section>
  </main>
</template>
