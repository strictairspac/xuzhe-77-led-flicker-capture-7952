<script setup lang="ts">
import { computed, ref } from 'vue'
import { meta } from '../core/workspace'
import { controls, scenarios } from '../domain/controls'
import { useWorkspace, workspace } from '../store'
import type { RetentionDecision, Result } from '../core/types'
import FieldInput from '../components/FieldInput.vue'
import ResultPanel from '../components/ResultPanel.vue'
import ScenarioPicker from '../components/ScenarioPicker.vue'
import SectionHead from '../components/SectionHead.vue'

const app = useWorkspace()
const scenarioIndex = ref(0)
const values = ref({ ...scenarios[0].values })
const excluded = ref<string[]>([])
const error = ref('')
const decision = ref<RetentionDecision | null>(null)
const preview = ref<Result | null>(null)
const run = computed(() => app.state.runs[0])
const shownResult = computed<Result | undefined>(() => preview.value ?? run.value?.result)
function choose(index: number) {
  scenarioIndex.value = index
  values.value = { ...scenarios[index].values }
  error.value = ''
}
function toggle(id: string) {
  excluded.value = excluded.value.includes(id) ? excluded.value.filter(value => value !== id) : [...excluded.value, id]
}
function submit() {
  error.value = ''
  const selected = app.state.items.filter(item => !excluded.value.includes(item.id)).map(item => item.id)
  const outcome = workspace.capture(values.value, scenarios[scenarioIndex.value].name, selected)
  error.value = outcome.error
  decision.value = outcome.decision
  if (outcome.result) preview.value = outcome.result
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[2]" hint="选择方案与输入记录，生成可以复核的结果；每次演算当场给出留存决定。" />
    <div class="work-grid">
      <form class="panel" novalidate @submit.prevent="submit">
        <h2>演算方案</h2><ScenarioPicker :active="scenarioIndex" @choose="choose" />
        <div class="form-grid compact">
          <FieldInput v-for="field in controls" :key="field.key" :field="field" :value="values[field.key] ?? ''"
            @change="values[field.key] = $event" />
        </div>
        <fieldset class="checklist"><legend>输入记录（每次算六块灯牌时保持全选）</legend>
          <label v-for="item in app.state.items" :key="item.id"><input type="checkbox" :checked="!excluded.includes(item.id)" @change="toggle(item.id)" />{{ item.name }}</label>
        </fieldset>
        <div class="actions"><AppButton primary type="submit" data-testid="run-submit" :disabled="app.state.role === 'reader'">{{ meta.action }}</AppButton>
          <RouterLink v-if="run" class="app-link" to="/handoff">转到{{ meta.modules[3] }}</RouterLink>
        </div>
        <p v-if="decision" class="decision-banner" :class="'decision-' + decision.kind" role="status" data-testid="retention-decision" :data-kind="decision.kind">
          <span class="decision-kicker">本次留存决定</span>
          <strong>{{ decision.title }}</strong>
          <span>{{ decision.message }}</span>
          <small>演算耗时 {{ decision.elapsedMs.toFixed(2) }} ms · 机内 {{ decision.count }}/{{ decision.capacity }} 场</small>
        </p>
        <p v-if="error" class="feedback" role="alert" data-testid="run-error">{{ error }}</p>
        <p v-if="app.state.role === 'reader'" class="feedback">访客身份仅可查看已有结论，不能运行演算。</p>
      </form>
      <ResultPanel v-if="shownResult" :result="shownResult" />
      <section v-else class="panel"><h2>等待演算</h2><p>{{ meta.method }}</p></section>
    </div>
  </main>
</template>
