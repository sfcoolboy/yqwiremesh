<template>
  <details class="geo-editor">
    <summary>
      GEO 内容（可选）
      <span class="geo-summary-hint">定义 / 选型说明 / 标准 / FAQ / 证据点</span>
    </summary>
    <p class="geo-hint">
      仅填写需要展示的内容；留空时前台完全按原页面渲染。标准号必须先在《标准与规格复核表》中确认。
    </p>

    <div class="field">
      <label>定义（Overview）</label>
      <textarea v-model="form.definition" rows="2" maxlength="2000" placeholder="一句话定义 + 适用场景" />
    </div>

    <div class="field">
      <label>选型说明（Markdown）</label>
      <textarea
        v-model="form.selectionGuide"
        rows="7"
        maxlength="30000"
        placeholder="支持 Markdown：标题、列表、表格、链接"
      />
    </div>

    <div class="geo-repeat-block">
      <div class="geo-repeat-head">
        <strong>适用标准</strong>
        <button type="button" class="geo-add" @click="addStandard">+ 添加标准</button>
      </div>
      <div v-if="!form.standards.length" class="geo-repeat-empty">暂无标准</div>
      <div v-for="(standard, index) in form.standards" :key="index" class="geo-repeat-row geo-standard-row">
        <input v-model="standard.code" maxlength="120" placeholder="标准号，如 BS 4592" />
        <input v-model="standard.scope" maxlength="500" placeholder="适用范围" />
        <input v-model="standard.market" maxlength="120" placeholder="市场，如 UK/EU" />
        <button type="button" class="geo-remove" @click="removeStandard(index)">删除</button>
      </div>
    </div>

    <div class="geo-repeat-block">
      <div class="geo-repeat-head">
        <strong>FAQ</strong>
        <button type="button" class="geo-add" @click="addFaq">+ 添加 FAQ</button>
      </div>
      <div v-if="!form.faqs.length" class="geo-repeat-empty">暂无 FAQ</div>
      <div v-for="(faq, index) in form.faqs" :key="index" class="geo-repeat-row geo-faq-row">
        <input v-model="faq.q" maxlength="500" placeholder="问题" />
        <textarea v-model="faq.a" rows="2" maxlength="4000" placeholder="回答" />
        <button type="button" class="geo-remove" @click="removeFaq(index)">删除</button>
      </div>
    </div>

    <div class="geo-repeat-block">
      <div class="geo-repeat-head">
        <strong>证据点</strong>
        <button type="button" class="geo-add" @click="addProofPoint">+ 添加证据点</button>
      </div>
      <div v-if="!form.proofPoints.length" class="geo-repeat-empty">暂无证据点</div>
      <div v-for="(point, index) in form.proofPoints" :key="index" class="geo-repeat-row geo-proof-row">
        <input v-model="point.label" maxlength="160" placeholder="标签，如 ISO 9001" />
        <input v-model="point.value" maxlength="500" placeholder="内容，如 Certified quality management" />
        <button type="button" class="geo-remove" @click="removeProofPoint(index)">删除</button>
      </div>
    </div>

    <div class="geo-reviewed-row">
      <div class="field">
        <label>复核人</label>
        <input v-model="form.reviewedBy" maxlength="120" placeholder="如 Sophia" />
      </div>
      <div class="field">
        <label>复核日期</label>
        <input v-model="form.reviewedAt" type="date" maxlength="20" />
      </div>
    </div>
  </details>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import type {
  ContentFaq,
  ContentProofPoint,
  ContentSections,
  ContentStandard,
} from '../composables/contentSections'
import { parseContentSections } from '../composables/contentSections'

const props = defineProps<{ modelValue: string }>()
const emit = defineEmits<{ (event: 'update:modelValue', value: string): void }>()

function emptySections(): ContentSections {
  return {
    definition: '',
    selectionGuide: '',
    standards: [],
    faqs: [],
    proofPoints: [],
    reviewedBy: '',
    reviewedAt: '',
  }
}

const form = ref<ContentSections>(emptySections())
let skipNextExternalUpdate = false

watch(
  () => props.modelValue,
  (value) => {
    if (skipNextExternalUpdate) return
    form.value = parseContentSections(value) ?? emptySections()
  },
  { immediate: true },
)

watch(
  form,
  () => {
    const serialized = serialize(form.value)
    if (serialized === props.modelValue) return
    skipNextExternalUpdate = true
    emit('update:modelValue', serialized)
    nextTick(() => {
      skipNextExternalUpdate = false
    })
  },
  { deep: true },
)

function serialize(value: ContentSections): string {
  const cleaned: ContentSections = {
    definition: value.definition.trim(),
    selectionGuide: value.selectionGuide,
    standards: value.standards
      .map((item) => ({ code: item.code.trim(), scope: item.scope.trim(), market: item.market.trim() }))
      .filter((item) => item.code),
    faqs: value.faqs
      .map((item) => ({ q: item.q.trim(), a: item.a.trim() }))
      .filter((item) => item.q && item.a),
    proofPoints: value.proofPoints
      .map((item) => ({ label: item.label.trim(), value: item.value.trim() }))
      .filter((item) => item.label && item.value),
    reviewedBy: value.reviewedBy.trim(),
    reviewedAt: value.reviewedAt.trim(),
  }
  const hasContent =
    cleaned.definition ||
    cleaned.selectionGuide.trim() ||
    cleaned.standards.length ||
    cleaned.faqs.length ||
    cleaned.proofPoints.length ||
    cleaned.reviewedBy ||
    cleaned.reviewedAt
  return hasContent ? JSON.stringify(cleaned) : ''
}

function addStandard() {
  const item: ContentStandard = { code: '', scope: '', market: '' }
  form.value.standards.push(item)
}

function removeStandard(index: number) {
  form.value.standards.splice(index, 1)
}

function addFaq() {
  const item: ContentFaq = { q: '', a: '' }
  form.value.faqs.push(item)
}

function removeFaq(index: number) {
  form.value.faqs.splice(index, 1)
}

function addProofPoint() {
  const item: ContentProofPoint = { label: '', value: '' }
  form.value.proofPoints.push(item)
}

function removeProofPoint(index: number) {
  form.value.proofPoints.splice(index, 1)
}
</script>

<style scoped>
.geo-editor { margin: 0; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface-solid); overflow: hidden; }
.geo-editor > summary { display: flex; align-items: baseline; flex-wrap: wrap; gap: 6px; cursor: pointer; padding: 14px 16px; font-size: 13px; font-weight: 650; color: var(--ink); list-style: none; }
.geo-editor > summary::-webkit-details-marker { display: none; }
.geo-editor > summary::before { content: '▸'; color: var(--ink-soft); }
.geo-editor[open] > summary::before { content: '▾'; }
.geo-editor[open] > summary { border-bottom: 1px solid var(--line); background: var(--hover-bg); }
.geo-summary-hint { margin-left: 2px; font-weight: 400; font-size: 12px; color: var(--ink-soft); }
.geo-hint { margin: 14px 16px 0; font-size: 12px; line-height: 1.6; color: var(--ink-muted); }
.geo-editor .field { margin: 14px 16px; }
.geo-editor .field label { display: block; margin-bottom: 6px; font-size: 12px; font-weight: 600; color: var(--ink-muted); }
.geo-editor .field input,
.geo-editor .field textarea,
.geo-repeat-row input,
.geo-repeat-row textarea { width: 100%; box-sizing: border-box; padding: 8px 10px; border: 1px solid var(--line-strong); border-radius: var(--r-xs); background: var(--input-bg); color: var(--ink); font: inherit; font-size: 13px; line-height: 1.5; outline: none; }
.geo-editor .field input,
.geo-repeat-row input { height: var(--control-h); }
.geo-editor .field textarea,
.geo-repeat-row textarea { min-height: 84px; resize: vertical; }
.geo-editor .field input:focus,
.geo-editor .field textarea:focus,
.geo-repeat-row input:focus,
.geo-repeat-row textarea:focus { border-color: var(--blue); box-shadow: 0 0 0 3px var(--blue-soft); }
.geo-repeat-block { margin: 16px; padding-top: 14px; border-top: 1px solid var(--line); }
.geo-repeat-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; font-size: 13px; color: var(--ink); }
.geo-add, .geo-remove { height: var(--control-h-sm); padding: 0 10px; border-radius: var(--r-xs); font-size: 12px; cursor: pointer; background: var(--input-bg); }
.geo-add { border: 1px solid var(--line-strong); color: var(--blue); }
.geo-add:hover { border-color: var(--blue); background: var(--blue-soft); }
.geo-remove { border: 1px solid var(--red-soft); color: var(--red-text); }
.geo-remove:hover { background: var(--red-soft); }
.geo-repeat-empty { border: 1px dashed var(--line-strong); border-radius: var(--r-xs); padding: 12px; font-size: 12px; color: var(--ink-soft); text-align: center; }
.geo-repeat-row { display: grid; gap: 8px; align-items: start; margin-bottom: 8px; }
.geo-standard-row { grid-template-columns: 1fr 1fr auto; grid-template-areas: 'code market remove' 'scope scope remove'; }
.geo-standard-row input:nth-child(1) { grid-area: code; }
.geo-standard-row input:nth-child(2) { grid-area: scope; }
.geo-standard-row input:nth-child(3) { grid-area: market; }
.geo-standard-row .geo-remove { grid-area: remove; height: var(--control-h); }
.geo-faq-row { grid-template-columns: 1fr auto; }
.geo-faq-row textarea { grid-column: 1 / 2; }
.geo-proof-row { grid-template-columns: 1fr 1.4fr auto; }
.geo-proof-row .geo-remove { height: var(--control-h); }
.geo-reviewed-row { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin: 14px 16px 16px; }
@media (max-width: 640px) {
  .geo-standard-row, .geo-faq-row, .geo-proof-row { grid-template-columns: 1fr; grid-template-areas: none; }
  .geo-standard-row input:nth-child(1), .geo-standard-row input:nth-child(2), .geo-standard-row input:nth-child(3), .geo-standard-row .geo-remove { grid-area: auto; }
  .geo-faq-row textarea { grid-column: auto; }
  .geo-reviewed-row { grid-template-columns: 1fr; }
}
</style>
