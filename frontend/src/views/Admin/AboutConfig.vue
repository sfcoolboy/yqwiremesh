<template>
  <div class="a-page has-action-bar">
    <PageHeader
      title="About页配置"
      desc="维护 About 页 Banner、数据概览、Vision、Brand、Strength、Capabilities、Certifications、CTA 与 SEO；版式按竞品固定，保存后前台自动重建"
    >
      <StatusTag v-if="!canEdit" tone="neutral">只读账号，无保存权限</StatusTag>
    </PageHeader>

    <div class="a-stack">
      <p v-if="loadError" class="a-error-text" role="alert">{{ loadError }}</p>
      <p v-if="saveSuccess" class="a-success-text ok" role="status">已保存，前台将在约 2-10 分钟内自动更新</p>
      <p v-if="saveError" class="a-error-text" role="alert">{{ saveError }}</p>

      <div class="about-company a-surface">
        <div class="about-company-info">
          <span class="about-company-title">公司数据（只读）</span>
          <span>年产能：{{ company.capacity || '未填写' }}</span>
          <span>工厂面积：{{ company.area || '未填写' }}</span>
          <span>认证：{{ company.certifications || '未填写' }}</span>
          <span>主营产品：{{ company.products || '未填写' }}</span>
        </div>
        <div class="about-company-actions">
          <RouterLink class="a-btn a-btn-secondary a-btn-sm" to="/admin/system?tab=company">前往系统设置 › 公司信息</RouterLink>
          <a class="a-btn a-btn-text a-btn-sm" href="/about" target="_blank" rel="noopener">查看前台 About</a>
        </div>
      </div>

      <section v-for="group in groups" :key="group.key" class="field-group a-surface">
        <div class="group-head">
          <h3>{{ group.title }}</h3>
          <label v-if="group.visibleKey" class="group-visible-switch" :class="{ disabled: !canEdit }">
            <input
              v-model="forms[group.visibleKey]"
              type="checkbox"
              true-value="true"
              false-value="false"
              :disabled="!canEdit"
            />
            前台显示
          </label>
        </div>
        <p v-if="group.desc" class="group-desc">{{ group.desc }}</p>

        <div class="a-form-grid">
          <label
            v-for="field in group.fields"
            :key="field.key"
            class="a-field"
            :class="{ 'is-wide': field.type === 'textarea' || field.type === 'url' }"
          >
            <span class="a-field-label">{{ field.label }}</span>
            <textarea
              v-if="field.type === 'textarea'"
              v-model="forms[field.key]"
              class="a-textarea"
              :rows="field.rows || 2"
              :placeholder="field.placeholder || ''"
              :disabled="!canEdit"
            />
            <template v-else-if="field.type === 'url'">
              <div class="image-field-row">
                <div class="image-preview">
                  <img :src="forms[field.key] || fallbackPreview(field.key)" :alt="field.label + ' 预览'" />
                </div>
                <div class="image-field-actions">
                  <input
                    v-model="forms[field.key]"
                    class="a-input"
                    type="text"
                    :placeholder="field.placeholder || ''"
                    :disabled="!canEdit"
                  />
                  <div class="image-buttons">
                    <label class="a-btn a-btn-secondary a-btn-sm upload-btn" :class="{ disabled: !canEdit || uploadingUrlKey === field.key }">
                      {{ uploadingUrlKey === field.key ? '上传中…' : '上传图片' }}
                      <input
                        type="file"
                        accept="image/*"
                        :disabled="!canEdit || uploadingUrlKey === field.key"
                        @change="(event) => onUrlFileSelect(event, field.key)"
                      />
                    </label>
                    <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canEdit" @click="resetField(field.key)">恢复默认</button>
                  </div>
                </div>
              </div>
            </template>
            <input
              v-else
              v-model="forms[field.key]"
              class="a-input"
              type="text"
              :placeholder="field.placeholder || ''"
              :disabled="!canEdit"
            />
            <small v-if="field.hint" class="a-field-hint">{{ field.hint }}</small>
            <button
              v-if="field.type !== 'url'"
              type="button"
              class="a-btn a-btn-text reset-field"
              :disabled="!canEdit"
              @click="resetField(field.key)"
            >恢复默认</button>
          </label>
        </div>

        <!-- Counter items -->
        <div v-if="group.key === 'counter'" class="cfg-editor">
          <div class="cfg-head">
            <div>
              <h4>数据概览条目（{{ counterItems.length }}/{{ ABOUT_MAX_COUNTER_ITEMS }}）</h4>
              <p class="group-desc">数值显示为白字橙底胶囊，后缀紧跟数值，标签在右侧同一行；最多 4 条。</p>
            </div>
            <button
              type="button"
              class="a-btn a-btn-secondary a-btn-sm"
              :disabled="!canEdit || counterItems.length >= ABOUT_MAX_COUNTER_ITEMS"
              @click="addCounterItem"
            >新增条目</button>
          </div>
          <div v-for="(item, index) in counterItems" :key="index" class="cfg-item">
            <div class="cfg-item-top">
              <span class="cfg-number">{{ String(index + 1).padStart(2, '0') }}</span>
              <div class="cfg-order">
                <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canEdit || index === 0" @click="moveCounter(index, -1)">上移</button>
                <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canEdit || index === counterItems.length - 1" @click="moveCounter(index, 1)">下移</button>
                <button type="button" class="a-btn a-btn-text a-btn-sm danger" :disabled="!canEdit || counterItems.length <= 1" @click="removeCounter(index)">删除</button>
              </div>
            </div>
            <div class="cfg-item-fields cfg-counter-fields">
              <label class="a-field">
                <span class="a-field-label">数值</span>
                <input v-model="item.value" class="a-input" type="text" placeholder="20,000" maxlength="24" :disabled="!canEdit" />
              </label>
              <label class="a-field">
                <span class="a-field-label">后缀（可选）</span>
                <input v-model="item.suffix" class="a-input" type="text" placeholder="㎡ / +" maxlength="12" :disabled="!canEdit" />
              </label>
              <label class="a-field">
                <span class="a-field-label">标签</span>
                <input v-model="item.label" class="a-input" type="text" placeholder="Manufacturing Facility" maxlength="80" :disabled="!canEdit" />
              </label>
            </div>
          </div>
        </div>

        <!-- Vision items -->
        <div v-if="group.key === 'vision'" class="cfg-editor">
          <div class="cfg-head">
            <div>
              <h4>Vision 卡片（{{ visionItems.length }}/{{ ABOUT_MAX_VISION_ITEMS }}）</h4>
              <p class="group-desc">桌面端每卡 300px 并排，移动端两卡并排各约 191px；固定最多 2 张。</p>
            </div>
            <button
              type="button"
              class="a-btn a-btn-secondary a-btn-sm"
              :disabled="!canEdit || visionItems.length >= ABOUT_MAX_VISION_ITEMS"
              @click="addVisionItem"
            >新增卡片</button>
          </div>
          <div v-for="(item, index) in visionItems" :key="index" class="cfg-item">
            <div class="cfg-item-top">
              <span class="cfg-number">{{ String(index + 1).padStart(2, '0') }}</span>
              <div class="cfg-order">
                <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canEdit || index === 0" @click="moveVision(index, -1)">上移</button>
                <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canEdit || index === visionItems.length - 1" @click="moveVision(index, 1)">下移</button>
                <button type="button" class="a-btn a-btn-text a-btn-sm danger" :disabled="!canEdit || visionItems.length <= 1" @click="removeVision(index)">删除</button>
              </div>
            </div>
            <div class="cfg-item-fields">
              <label class="a-field">
                <span class="a-field-label">卡片标题</span>
                <input v-model="item.title" class="a-input" type="text" placeholder="Vision" maxlength="80" :disabled="!canEdit" />
              </label>
              <label class="a-field cfg-span-2">
                <span class="a-field-label">卡片正文</span>
                <textarea v-model="item.desc" class="a-textarea" rows="3" placeholder="卡片正文" maxlength="600" :disabled="!canEdit" />
              </label>
            </div>
          </div>
          <div class="cfg-subhead">
            <div>
              <h4>左侧圆角图片（{{ visionImages.length }}/{{ ABOUT_MAX_VISION_IMAGES }}）</h4>
              <p class="group-desc">前台桌面为左侧 2×2 共 4 张圆角图（约 1.1:1、圆角 18px），移动端 2×2 在文字上方；可上传或填 URL，最多 4 张，建议 800×720 左右。</p>
            </div>
            <button
              type="button"
              class="a-btn a-btn-secondary a-btn-sm"
              :disabled="!canEdit || visionImages.length >= ABOUT_MAX_VISION_IMAGES"
              @click="addVisionImage"
            >新增图片</button>
          </div>
          <div v-for="(item, index) in visionImages" :key="'vimg-' + index" class="cfg-item cfg-vision-image-item">
            <div class="cfg-item-top">
              <span class="cfg-number">{{ String(index + 1).padStart(2, '0') }}</span>
              <div class="cfg-order">
                <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canEdit || index === 0" @click="moveVisionImage(index, -1)">上移</button>
                <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canEdit || index === visionImages.length - 1" @click="moveVisionImage(index, 1)">下移</button>
                <button type="button" class="a-btn a-btn-text a-btn-sm danger" :disabled="!canEdit || visionImages.length <= 1" @click="removeVisionImage(index)">删除</button>
              </div>
            </div>
            <div class="cfg-vision-image-row">
              <div class="cfg-card-preview">
                <img :src="item.image || fallbackVisionImage(index)" alt="Vision 圆角图预览" />
              </div>
              <div class="cfg-vision-image-fields">
                <input
                  v-model="item.image"
                  class="a-input"
                  type="text"
                  placeholder="/images/about/factory-workshop-1.jpg"
                  :disabled="!canEdit"
                />
                <div class="image-buttons">
                  <label class="a-btn a-btn-secondary a-btn-sm upload-btn" :class="{ disabled: !canEdit || uploadingVisionImageIndex === index }">
                    {{ uploadingVisionImageIndex === index ? '上传中…' : '上传图片' }}
                    <input
                      type="file"
                      accept="image/*"
                      :disabled="!canEdit || uploadingVisionImageIndex === index"
                      @change="(event) => onVisionImageSelect(event, index)"
                    />
                  </label>
                  <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canEdit" @click="resetVisionImage(index)">恢复默认</button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Strength items -->
        <div v-if="group.key === 'strength'" class="cfg-editor">
          <div class="cfg-head">
            <div>
              <h4>能力卡片（{{ strengthItems.length }}/{{ ABOUT_MAX_STRENGTH_ITEMS }}）</h4>
              <p class="group-desc">桌面 4 列（图约 1.08:1，标题居中），移动端单卡横向滑动；最多 4 张。</p>
            </div>
            <button
              type="button"
              class="a-btn a-btn-secondary a-btn-sm"
              :disabled="!canEdit || strengthItems.length >= ABOUT_MAX_STRENGTH_ITEMS"
              @click="addStrengthItem"
            >新增卡片</button>
          </div>
          <div v-for="(item, index) in strengthItems" :key="index" class="cfg-item">
            <div class="cfg-item-top">
              <span class="cfg-number">{{ String(index + 1).padStart(2, '0') }}</span>
              <div class="cfg-order">
                <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canEdit || index === 0" @click="moveStrength(index, -1)">上移</button>
                <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canEdit || index === strengthItems.length - 1" @click="moveStrength(index, 1)">下移</button>
                <button type="button" class="a-btn a-btn-text a-btn-sm danger" :disabled="!canEdit || strengthItems.length <= 1" @click="removeStrength(index)">删除</button>
              </div>
            </div>
            <div class="cfg-strength-row">
              <div class="cfg-card-preview">
                <img :src="item.image || fallbackStrength(index)" alt="能力卡片图片预览" />
              </div>
              <div class="cfg-strength-fields">
                <label class="a-field">
                  <span class="a-field-label">卡片标题</span>
                  <input v-model="item.title" class="a-input" type="text" placeholder="CNC Cutting" maxlength="80" :disabled="!canEdit" />
                </label>
                <div class="image-field-actions">
                  <input v-model="item.image" class="a-input" type="text" placeholder="图片 URL（留空使用默认图）" :disabled="!canEdit" />
                  <div class="image-buttons">
                    <label class="a-btn a-btn-secondary a-btn-sm upload-btn" :class="{ disabled: !canEdit || uploadingStrengthIndex === index }">
                      {{ uploadingStrengthIndex === index ? '上传中…' : '上传图片' }}
                      <input
                        type="file"
                        accept="image/*"
                        :disabled="!canEdit || uploadingStrengthIndex === index"
                        @change="(event) => onStrengthImageSelect(event, index)"
                      />
                    </label>
                    <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canEdit" @click="resetStrengthImage(index)">恢复默认图</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Capabilities items -->
        <div v-if="group.key === 'capabilities'" class="cfg-editor">
          <div class="cfg-head">
            <div>
              <h4>能力条目（{{ capabilitiesItems.length }}/{{ ABOUT_MAX_CAPABILITIES_ITEMS }}）</h4>
              <p class="group-desc">前台自动添加 &gt; 前缀；桌面两列、移动端单列；最多 12 条。</p>
            </div>
            <button
              type="button"
              class="a-btn a-btn-secondary a-btn-sm"
              :disabled="!canEdit || capabilitiesItems.length >= ABOUT_MAX_CAPABILITIES_ITEMS"
              @click="addCapability"
            >新增条目</button>
          </div>
          <div v-for="(_text, index) in capabilitiesItems" :key="index" class="cfg-string-row">
            <span class="cfg-number">{{ String(index + 1).padStart(2, '0') }}</span>
            <input
              v-model="capabilitiesItems[index]"
              class="a-input"
              type="text"
              placeholder="例如 Dimensional Inspection"
              maxlength="160"
              :disabled="!canEdit"
            />
            <div class="cfg-order">
              <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canEdit || index === 0" @click="moveCapability(index, -1)">上移</button>
              <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canEdit || index === capabilitiesItems.length - 1" @click="moveCapability(index, 1)">下移</button>
              <button type="button" class="a-btn a-btn-text a-btn-sm danger" :disabled="!canEdit || capabilitiesItems.length <= 1" @click="removeCapability(index)">删除</button>
            </div>
          </div>
        </div>

        <!-- Certifications items + logos -->
        <div v-if="group.key === 'certifications'" class="cfg-editor">
          <div class="cfg-head">
            <div>
              <h4>成就条目（{{ certItems.length }}/{{ ABOUT_MAX_CERT_ITEMS }}）</h4>
              <p class="group-desc">标题下方列表，桌面 21px 黑色 0.8 透明度；最多 8 条。</p>
            </div>
            <button
              type="button"
              class="a-btn a-btn-secondary a-btn-sm"
              :disabled="!canEdit || certItems.length >= ABOUT_MAX_CERT_ITEMS"
              @click="addCertItem"
            >新增成就</button>
          </div>
          <div v-for="(_text, index) in certItems" :key="index" class="cfg-string-row">
            <span class="cfg-number">{{ String(index + 1).padStart(2, '0') }}</span>
            <input
              v-model="certItems[index]"
              class="a-input"
              type="text"
              placeholder="例如 ISO Certified Quality Management"
              maxlength="200"
              :disabled="!canEdit"
            />
            <div class="cfg-order">
              <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canEdit || index === 0" @click="moveCertItem(index, -1)">上移</button>
              <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canEdit || index === certItems.length - 1" @click="moveCertItem(index, 1)">下移</button>
              <button type="button" class="a-btn a-btn-text a-btn-sm danger" :disabled="!canEdit || certItems.length <= 1" @click="removeCertItem(index)">删除</button>
            </div>
          </div>

          <div class="cfg-head cfg-logos-head">
            <div>
              <h4>认证 Logo（{{ logoItems.length }}/{{ ABOUT_MAX_LOGOS }}）</h4>
              <p class="group-desc">桌面每行 5 个 95×95，移动端 56×56；默认仅 ISO 徽标，请上传真实持有的认证 Logo，不要虚构。</p>
            </div>
            <button
              type="button"
              class="a-btn a-btn-secondary a-btn-sm"
              :disabled="!canEdit || logoItems.length >= ABOUT_MAX_LOGOS"
              @click="addLogo"
            >新增 Logo</button>
          </div>
          <div v-if="!logoItems.length" class="group-desc">当前无认证 Logo，前台该区域自动省略；可点“新增 Logo”后上传图片。</div>
          <div v-else class="cfg-logo-grid">
            <div v-for="(item, index) in logoItems" :key="index" class="cfg-logo-item">
              <div class="cfg-logo-preview">
                <img v-if="item.image" :src="item.image" alt="认证 Logo 预览" />
                <span v-else>待上传</span>
              </div>
              <div class="cfg-logo-actions">
                <label class="a-btn a-btn-secondary a-btn-sm upload-btn" :class="{ disabled: !canEdit || uploadingLogoIndex === index }">
                  {{ uploadingLogoIndex === index ? '上传中…' : '上传 Logo' }}
                  <input
                    type="file"
                    accept="image/*"
                    :disabled="!canEdit || uploadingLogoIndex === index"
                    @change="(event) => onLogoSelect(event, index)"
                  />
                </label>
                <div class="cfg-order">
                  <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canEdit || index === 0" @click="moveLogo(index, -1)">上移</button>
                  <button type="button" class="a-btn a-btn-text a-btn-sm" :disabled="!canEdit || index === logoItems.length - 1" @click="moveLogo(index, 1)">下移</button>
                  <button type="button" class="a-btn a-btn-text a-btn-sm danger" :disabled="!canEdit" @click="removeLogo(index)">删除</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>

    <ConfirmDialog
      :visible="leaveVisible"
      title="离开当前页面"
      message="有未保存的修改，确定离开吗？"
      confirm-text="确认离开"
      @cancel="cancelLeave"
      @confirm="confirmLeave"
    />

    <AdminActionBar>
      <RouterLink class="a-btn a-btn-secondary" to="/about" target="_blank" rel="noopener">查看前台 About</RouterLink>
      <button type="button" class="a-btn a-btn-secondary" @click="reload">重新加载</button>
      <button type="button" class="a-btn a-btn-primary btn-save" :disabled="!canEdit || saving || !dirty" @click="save">
        {{ saving ? '保存中…' : '保存 About 页配置' }}
      </button>
    </AdminActionBar>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { RouterLink, onBeforeRouteLeave, useRouter } from 'vue-router'
import { api } from '../../api'
import {
  ABOUT_CAPABILITIES_KEY,
  ABOUT_CERT_ITEMS_KEY,
  ABOUT_COUNTER_KEY,
  ABOUT_DEFAULTS,
  ABOUT_GROUPS,
  ABOUT_LOGOS_KEY,
  ABOUT_MAX_CAPABILITIES_ITEMS,
  ABOUT_MAX_CERT_ITEMS,
  ABOUT_MAX_COUNTER_ITEMS,
  ABOUT_MAX_LOGOS,
  ABOUT_MAX_STRENGTH_ITEMS,
  ABOUT_MAX_VISION_ITEMS,
  ABOUT_STRENGTH_KEY,
  ABOUT_VISION_IMAGES_KEY,
  ABOUT_VISION_KEY,
  ABOUT_MAX_VISION_IMAGES,
  ABOUT_HERO_IMAGE,
  aboutDefaults,
  aboutFallbackStrengthImage,
  aboutFallbackVisionImage,
  parseCapabilitiesItems,
  parseCertItems,
  parseCounterItems,
  parseLogos,
  parseStrengthItems,
  parseVisionImages,
  parseVisionItems,
  serializeCounterItems,
  serializeVisionImages,
  serializeLogos,
  serializeStrengthItems,
  serializeStringItems,
  serializeVisionItems,
  type AboutCounterItem,
  type AboutLogoItem,
  type AboutStrengthItem,
  type AboutVisionImageItem,
  type AboutVisionItem,
} from '../../composables/aboutPageConfig'
import { hasPermission } from '../../utils/auth'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import PageHeader from '../../components/Admin/PageHeader.vue'
import AdminActionBar from '../../components/Admin/AdminActionBar.vue'
import StatusTag from '../../components/Admin/StatusTag.vue'

const groups = ABOUT_GROUPS
const router = useRouter()
const canEdit = computed(() => hasPermission('settings.edit'))

const forms = reactive<Record<string, string>>(aboutDefaults())
const counterItems = ref<AboutCounterItem[]>(parseCounterItems(''))
const visionItems = ref<AboutVisionItem[]>(parseVisionItems(''))
const visionImages = ref<AboutVisionImageItem[]>(parseVisionImages(''))
const strengthItems = ref<AboutStrengthItem[]>(parseStrengthItems(''))
const capabilitiesItems = ref<string[]>(parseCapabilitiesItems(''))
const certItems = ref<string[]>(parseCertItems(''))
const logoItems = ref<AboutLogoItem[]>(parseLogos(''))
const company = reactive({ capacity: '', area: '', certifications: '', products: '' })
const snapshot = ref('')
const loadError = ref('')
const saving = ref(false)
const saveError = ref('')
const saveSuccess = ref(false)
const uploadingUrlKey = ref('')
const uploadingStrengthIndex = ref(-1)
const uploadingVisionImageIndex = ref(-1)
const uploadingLogoIndex = ref(-1)
const leaveVisible = ref(false)
const pendingLeave = ref<string | null>(null)

function payloadSnapshot(): string {
  const fieldValues: Record<string, string> = {}
  for (const group of groups) {
    if (group.visibleKey) fieldValues[group.visibleKey] = forms[group.visibleKey] ?? 'true'
    for (const field of group.fields) {
      fieldValues[field.key] = forms[field.key] ?? ''
    }
  }
  return JSON.stringify({
    fieldValues,
    counter: serializeCounterItems(counterItems.value),
    vision: serializeVisionItems(visionItems.value),
    visionImages: serializeVisionImages(visionImages.value),
    strength: serializeStrengthItems(strengthItems.value),
    capabilities: serializeStringItems(capabilitiesItems.value, ABOUT_MAX_CAPABILITIES_ITEMS),
    cert: serializeStringItems(certItems.value, ABOUT_MAX_CERT_ITEMS),
    logos: serializeLogos(logoItems.value),
  })
}

const dirty = computed(() => payloadSnapshot() !== snapshot.value)

function fallbackPreview(key: string): string {
  return ABOUT_DEFAULTS[key] || ABOUT_HERO_IMAGE
}

function fallbackStrength(index: number): string {
  return aboutFallbackStrengthImage(index)
}

function fallbackVisionImage(index: number): string {
  return aboutFallbackVisionImage(index)
}

function moveEntry<T>(list: T[], index: number, delta: number): T[] {
  const target = index + delta
  if (target < 0 || target >= list.length) return list
  const next = [...list]
  const moved = next.splice(index, 1)[0]
  next.splice(target, 0, moved)
  return next
}

function normalizeArrays(): void {
  counterItems.value = counterItems.value.slice(0, ABOUT_MAX_COUNTER_ITEMS)
  visionItems.value = visionItems.value.slice(0, ABOUT_MAX_VISION_ITEMS)
  visionImages.value = visionImages.value.slice(0, ABOUT_MAX_VISION_IMAGES)
  strengthItems.value = strengthItems.value.slice(0, ABOUT_MAX_STRENGTH_ITEMS)
  capabilitiesItems.value = capabilitiesItems.value.slice(0, ABOUT_MAX_CAPABILITIES_ITEMS)
  certItems.value = certItems.value.slice(0, ABOUT_MAX_CERT_ITEMS)
  logoItems.value = logoItems.value.slice(0, ABOUT_MAX_LOGOS)
}

async function load(): Promise<void> {
  loadError.value = ''
  try {
    const [data, allSettings] = await Promise.all([
      api.pageContent.getAbout().catch(() => ({}) as Record<string, string>),
      api.settings.get().catch(() => ({}) as Record<string, string>),
    ])
    const dataMap = (data || {}) as Record<string, string>
    const defaults = aboutDefaults()
    for (const group of groups) {
      if (group.visibleKey) {
        forms[group.visibleKey] = dataMap[group.visibleKey] === 'false' ? 'false' : 'true'
      }
      for (const field of group.fields) {
        const value = dataMap[field.key]
        forms[field.key] = value !== undefined && value.trim() ? value : defaults[field.key]
      }
    }
    counterItems.value = parseCounterItems(dataMap[ABOUT_COUNTER_KEY] || defaults[ABOUT_COUNTER_KEY])
    visionItems.value = parseVisionItems(dataMap[ABOUT_VISION_KEY] || defaults[ABOUT_VISION_KEY])
    visionImages.value = parseVisionImages(dataMap[ABOUT_VISION_IMAGES_KEY] || defaults[ABOUT_VISION_IMAGES_KEY])
    strengthItems.value = parseStrengthItems(dataMap[ABOUT_STRENGTH_KEY] || defaults[ABOUT_STRENGTH_KEY])
    capabilitiesItems.value = parseCapabilitiesItems(dataMap[ABOUT_CAPABILITIES_KEY] || defaults[ABOUT_CAPABILITIES_KEY])
    certItems.value = parseCertItems(dataMap[ABOUT_CERT_ITEMS_KEY] || defaults[ABOUT_CERT_ITEMS_KEY])
    logoItems.value = parseLogos(dataMap[ABOUT_LOGOS_KEY] !== undefined ? dataMap[ABOUT_LOGOS_KEY] : defaults[ABOUT_LOGOS_KEY])
    normalizeArrays()
    const settingsMap = (allSettings || {}) as Record<string, string>
    company.capacity = settingsMap['company.annual.capacity'] || ''
    company.area = settingsMap['company.factory.area'] || ''
    company.certifications = settingsMap['company.certifications'] || ''
    company.products = settingsMap['company.products'] || ''
    snapshot.value = payloadSnapshot()
    saveError.value = ''
    saveSuccess.value = false
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '未知错误'
    loadError.value = '加载失败：' + message
  }
}

function reload(): void {
  load()
}

function resetField(key: string): void {
  if (!canEdit.value) return
  forms[key] = ABOUT_DEFAULTS[key] ?? ''
}

function addCounterItem(): void {
  if (!canEdit.value || counterItems.value.length >= ABOUT_MAX_COUNTER_ITEMS) return
  counterItems.value = [...counterItems.value, { value: '', suffix: '', label: '' }]
}
function removeCounter(index: number): void {
  if (!canEdit.value || counterItems.value.length <= 1) return
  counterItems.value = counterItems.value.filter((_, i) => i !== index)
}
function moveCounter(index: number, delta: number): void {
  if (!canEdit.value) return
  counterItems.value = moveEntry(counterItems.value, index, delta)
}

function addVisionItem(): void {
  if (!canEdit.value || visionItems.value.length >= ABOUT_MAX_VISION_ITEMS) return
  visionItems.value = [...visionItems.value, { title: '', desc: '' }]
}
function removeVision(index: number): void {
  if (!canEdit.value || visionItems.value.length <= 1) return
  visionItems.value = visionItems.value.filter((_, i) => i !== index)
}
function moveVision(index: number, delta: number): void {
  if (!canEdit.value) return
  visionItems.value = moveEntry(visionItems.value, index, delta)
}

function addStrengthItem(): void {
  if (!canEdit.value || strengthItems.value.length >= ABOUT_MAX_STRENGTH_ITEMS) return
  strengthItems.value = [...strengthItems.value, { image: '', title: '' }]
}
function removeStrength(index: number): void {
  if (!canEdit.value || strengthItems.value.length <= 1) return
  strengthItems.value = strengthItems.value.filter((_, i) => i !== index)
}
function moveStrength(index: number, delta: number): void {
  if (!canEdit.value) return
  strengthItems.value = moveEntry(strengthItems.value, index, delta)
}
function resetStrengthImage(index: number): void {
  if (!canEdit.value) return
  const next = [...strengthItems.value]
  next[index] = { ...next[index], image: aboutFallbackStrengthImage(index) }
  strengthItems.value = next
}

function addVisionImage(): void {
  if (!canEdit.value || visionImages.value.length >= ABOUT_MAX_VISION_IMAGES) return
  visionImages.value = [...visionImages.value, { image: '' }]
}
function removeVisionImage(index: number): void {
  if (!canEdit.value || visionImages.value.length <= 1) return
  visionImages.value = visionImages.value.filter((_, i) => i !== index)
}
function moveVisionImage(index: number, delta: number): void {
  if (!canEdit.value) return
  visionImages.value = moveEntry(visionImages.value, index, delta)
}
function resetVisionImage(index: number): void {
  if (!canEdit.value) return
  const next = [...visionImages.value]
  next[index] = { image: fallbackVisionImage(index) }
  visionImages.value = next
}

function addCapability(): void {
  if (!canEdit.value || capabilitiesItems.value.length >= ABOUT_MAX_CAPABILITIES_ITEMS) return
  capabilitiesItems.value = [...capabilitiesItems.value, '']
}
function removeCapability(index: number): void {
  if (!canEdit.value || capabilitiesItems.value.length <= 1) return
  capabilitiesItems.value = capabilitiesItems.value.filter((_, i) => i !== index)
}
function moveCapability(index: number, delta: number): void {
  if (!canEdit.value) return
  capabilitiesItems.value = moveEntry(capabilitiesItems.value, index, delta)
}

function addCertItem(): void {
  if (!canEdit.value || certItems.value.length >= ABOUT_MAX_CERT_ITEMS) return
  certItems.value = [...certItems.value, '']
}
function removeCertItem(index: number): void {
  if (!canEdit.value || certItems.value.length <= 1) return
  certItems.value = certItems.value.filter((_, i) => i !== index)
}
function moveCertItem(index: number, delta: number): void {
  if (!canEdit.value) return
  certItems.value = moveEntry(certItems.value, index, delta)
}

function addLogo(): void {
  if (!canEdit.value || logoItems.value.length >= ABOUT_MAX_LOGOS) return
  logoItems.value = [...logoItems.value, { image: '' }]
}
function removeLogo(index: number): void {
  if (!canEdit.value) return
  logoItems.value = logoItems.value.filter((_, i) => i !== index)
}
function moveLogo(index: number, delta: number): void {
  if (!canEdit.value) return
  logoItems.value = moveEntry(logoItems.value, index, delta)
}

async function uploadImage(file: File): Promise<string> {
  const res = await api.upload.image(file, 'about')
  return res && typeof res.url === 'string' ? res.url : ''
}

async function onUrlFileSelect(event: Event, key: string): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files && input.files[0]
  input.value = ''
  if (!file || !canEdit.value) return
  uploadingUrlKey.value = key
  saveError.value = ''
  try {
    const url = await uploadImage(file)
    if (url) forms[key] = url
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '上传失败'
    saveError.value = '图片上传失败：' + message
  } finally {
    uploadingUrlKey.value = ''
  }
}

async function onVisionImageSelect(event: Event, index: number): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files && input.files[0]
  input.value = ''
  if (!file || !canEdit.value) return
  uploadingVisionImageIndex.value = index
  saveError.value = ''
  try {
    const url = await uploadImage(file)
    if (url) {
      const next = [...visionImages.value]
      next[index] = { image: url }
      visionImages.value = next
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '上传失败'
    saveError.value = 'Vision 图片上传失败：' + message
  } finally {
    uploadingVisionImageIndex.value = -1
  }
}

async function onStrengthImageSelect(event: Event, index: number): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files && input.files[0]
  input.value = ''
  if (!file || !canEdit.value) return
  uploadingStrengthIndex.value = index
  saveError.value = ''
  try {
    const url = await uploadImage(file)
    if (url) {
      const next = [...strengthItems.value]
      next[index] = { ...next[index], image: url }
      strengthItems.value = next
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '上传失败'
    saveError.value = '卡片图片上传失败：' + message
  } finally {
    uploadingStrengthIndex.value = -1
  }
}

async function onLogoSelect(event: Event, index: number): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files && input.files[0]
  input.value = ''
  if (!file || !canEdit.value) return
  uploadingLogoIndex.value = index
  saveError.value = ''
  try {
    const url = await uploadImage(file)
    if (url) {
      const next = [...logoItems.value]
      next[index] = { image: url }
      logoItems.value = next
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '上传失败'
    saveError.value = 'Logo 上传失败：' + message
  } finally {
    uploadingLogoIndex.value = -1
  }
}

function validateBeforeSave(): string {
  if (!forms['about.page.hero.title']?.trim()) return '请填写页面 H1 标题'
  if (!forms['about.page.breadcrumb.label']?.trim()) return '请填写面包屑当前项'
  if (!counterItems.value.length) return '数据概览至少保留 1 条'
  if (counterItems.value.some((item) => !item.value.trim() || !item.label.trim())) return '请填写每条数据概览的数值和标签'
  if (!visionItems.value.length) return 'Vision 至少保留 1 张卡片'
  if (visionItems.value.some((item) => !item.title.trim() || !item.desc.trim())) return '请填写 Vision 卡片的标题和正文'
  if (!visionImages.value.length) return 'Vision 至少保留 1 张圆角图片'
  if (visionImages.value.some((item) => !item.image.trim())) return '有 Vision 圆角图片尚未上传，请上传或删除该空条目'
  if (!strengthItems.value.length) return 'Manufacturing Strength 至少保留 1 张卡片'
  if (strengthItems.value.some((item) => !item.title.trim())) return '请填写每张能力卡片的标题'
  if (!capabilitiesItems.value.length) return 'Capabilities 至少保留 1 条'
  if (capabilitiesItems.value.some((item) => !item.trim())) return '请填写 Capabilities 条目内容'
  if (!certItems.value.length) return 'Certifications 至少保留 1 条成就'
  if (certItems.value.some((item) => !item.trim())) return '请填写认证成就条目内容'
  if (logoItems.value.some((item) => !item.image.trim())) return '有认证 Logo 尚未上传图片，请上传或删除该空条目'
  return ''
}

async function save(): Promise<void> {
  if (!canEdit.value) return
  saveError.value = ''
  saveSuccess.value = false
  const validation = validateBeforeSave()
  if (validation) {
    saveError.value = validation
    return
  }
  saving.value = true
  try {
    const payload: Record<string, string> = {}
    for (const group of groups) {
      if (group.visibleKey) payload[group.visibleKey] = forms[group.visibleKey] === 'false' ? 'false' : 'true'
      for (const field of group.fields) payload[field.key] = forms[field.key] ?? ''
    }
    payload[ABOUT_COUNTER_KEY] = serializeCounterItems(counterItems.value)
    payload[ABOUT_VISION_KEY] = serializeVisionItems(visionItems.value)
    payload[ABOUT_VISION_IMAGES_KEY] = serializeVisionImages(visionImages.value)
    payload[ABOUT_STRENGTH_KEY] = serializeStrengthItems(strengthItems.value)
    payload[ABOUT_CAPABILITIES_KEY] = serializeStringItems(capabilitiesItems.value, ABOUT_MAX_CAPABILITIES_ITEMS)
    payload[ABOUT_CERT_ITEMS_KEY] = serializeStringItems(certItems.value, ABOUT_MAX_CERT_ITEMS)
    payload[ABOUT_LOGOS_KEY] = serializeLogos(logoItems.value)
    const saved = await api.pageContent.saveAbout(payload)
    const savedMap = (saved || {}) as Record<string, string>
    for (const group of groups) {
      if (group.visibleKey) forms[group.visibleKey] = savedMap[group.visibleKey] === 'false' ? 'false' : 'true'
      for (const field of group.fields) {
        const value = savedMap[field.key]
        forms[field.key] = value !== undefined && value.trim() ? value : (ABOUT_DEFAULTS[field.key] ?? '')
      }
    }
    if (savedMap[ABOUT_COUNTER_KEY] !== undefined) counterItems.value = parseCounterItems(savedMap[ABOUT_COUNTER_KEY])
    if (savedMap[ABOUT_VISION_KEY] !== undefined) visionItems.value = parseVisionItems(savedMap[ABOUT_VISION_KEY])
    if (savedMap[ABOUT_VISION_IMAGES_KEY] !== undefined) visionImages.value = parseVisionImages(savedMap[ABOUT_VISION_IMAGES_KEY])
    if (savedMap[ABOUT_STRENGTH_KEY] !== undefined) strengthItems.value = parseStrengthItems(savedMap[ABOUT_STRENGTH_KEY])
    if (savedMap[ABOUT_CAPABILITIES_KEY] !== undefined) capabilitiesItems.value = parseCapabilitiesItems(savedMap[ABOUT_CAPABILITIES_KEY])
    if (savedMap[ABOUT_CERT_ITEMS_KEY] !== undefined) certItems.value = parseCertItems(savedMap[ABOUT_CERT_ITEMS_KEY])
    if (savedMap[ABOUT_LOGOS_KEY] !== undefined) logoItems.value = parseLogos(savedMap[ABOUT_LOGOS_KEY])
    normalizeArrays()
    snapshot.value = payloadSnapshot()
    saveSuccess.value = true
    window.setTimeout(() => { saveSuccess.value = false }, 3000)
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '未知错误'
    saveError.value = '保存失败：' + message
  } finally {
    saving.value = false
  }
}

function cancelLeave(): void {
  leaveVisible.value = false
  pendingLeave.value = null
}

function confirmLeave(): void {
  leaveVisible.value = false
  snapshot.value = payloadSnapshot()
  const target = pendingLeave.value
  pendingLeave.value = null
  if (target) router.push(target)
}

onBeforeRouteLeave((to) => {
  if (!dirty.value) return true
  pendingLeave.value = to.fullPath
  leaveVisible.value = true
  return false
})

function beforeUnload(event: BeforeUnloadEvent): void {
  if (!dirty.value) return
  event.preventDefault()
  event.returnValue = ''
}

onMounted(() => {
  window.addEventListener('beforeunload', beforeUnload)
  load()
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', beforeUnload)
})
</script>

<style scoped>
.about-company { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 14px 18px; flex-wrap: wrap; }
.about-company-info { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 18px; color: var(--ink-muted); font-size: 12.5px; }
.about-company-title { color: var(--ink); font-weight: 600; }
.about-company-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.field-group { padding: 18px; }
.field-group h3 { margin: 0 0 4px; font-size: 14px; }
.group-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.group-visible-switch { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; color: var(--ink); cursor: pointer; }
.group-visible-switch.disabled { opacity: .55; cursor: not-allowed; }
.cfg-subhead { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-top: 18px; padding-top: 14px; border-top: 1px solid var(--line); }
.cfg-subhead h4 { margin: 0 0 4px; font-size: 13px; }
.cfg-vision-image-row { display: flex; align-items: flex-start; gap: 12px; margin-top: 10px; }
.cfg-vision-image-fields { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; }
.group-desc { margin: 0 0 12px; color: var(--ink-muted); font-size: 12.5px; line-height: 1.55; }
.field-group .a-field { margin-bottom: 0; }
.reset-field { margin-top: 6px; }
.image-field-row { display: flex; gap: 12px; align-items: flex-start; }
.image-preview { width: 180px; flex: 0 0 180px; aspect-ratio: 16 / 9; background: #eef3f7; border: 1px solid var(--line); border-radius: var(--r-xs); overflow: hidden; }
.image-preview img { width: 100%; height: 100%; object-fit: cover; display: block; }
.image-field-actions { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; }
.image-buttons { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.upload-btn { position: relative; overflow: hidden; cursor: pointer; }
.upload-btn input[type='file'] { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.upload-btn.disabled { opacity: .55; pointer-events: none; }
.cfg-editor { margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--line); }
.cfg-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.cfg-head h4 { margin: 0 0 4px; font-size: 13px; }
.cfg-item { margin-top: 12px; padding: 12px 14px; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface-solid); }
.cfg-item-top { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.cfg-number { font-family: var(--font-mono, monospace); font-size: 12px; color: var(--blue); font-weight: 700; }
.cfg-order { margin-left: auto; display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
.cfg-item-fields { margin-top: 10px; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr); gap: 10px; }
.cfg-item-fields.cfg-counter-fields { grid-template-columns: minmax(0, .8fr) minmax(0, .7fr) minmax(0, 1.8fr); }
.cfg-span-2 { grid-column: 1 / -1; }
.cfg-strength-row { margin-top: 10px; display: flex; gap: 12px; align-items: flex-start; }
.cfg-card-preview { width: 150px; flex: 0 0 150px; aspect-ratio: 1.08 / 1; background: #eef3f7; border: 1px solid var(--line); border-radius: var(--r-xs); overflow: hidden; }
.cfg-card-preview img { width: 100%; height: 100%; object-fit: cover; display: block; }
.cfg-strength-fields { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 10px; }
.cfg-string-row { margin-top: 10px; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.cfg-string-row .a-input { flex: 1; min-width: 200px; }
.cfg-string-row .cfg-order { margin-left: 0; }
.cfg-logos-head { margin-top: 20px; padding-top: 14px; border-top: 1px dashed var(--line); }
.cfg-logo-grid { margin-top: 10px; display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 10px; }
.cfg-logo-item { padding: 10px; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface-solid); }
.cfg-logo-preview { width: 100%; aspect-ratio: 1 / 1; max-width: 120px; margin: 0 auto; display: flex; align-items: center; justify-content: center; background: #f6f9fb; border: 1px solid var(--line); border-radius: var(--r-xs); overflow: hidden; color: var(--ink-muted); font-size: 12px; }
.cfg-logo-preview img { width: 100%; height: 100%; object-fit: contain; display: block; }
.cfg-logo-actions { margin-top: 8px; display: flex; flex-direction: column; align-items: flex-start; gap: 6px; }
.cfg-logo-actions .cfg-order { margin-left: 0; }
.danger { color: var(--red-text); }

@media (max-width: 800px) {
  .image-field-row { flex-direction: column; }
  .image-preview { width: 100%; flex-basis: auto; }
  .cfg-item-fields, .cfg-item-fields.cfg-counter-fields { grid-template-columns: 1fr; }
  .cfg-strength-row { flex-direction: column; }
  .cfg-vision-image-row { flex-direction: column; }
  .cfg-card-preview { width: 100%; flex-basis: auto; }
  .cfg-string-row { align-items: stretch; }
  .cfg-string-row .cfg-order { margin-left: 0; }
  .cfg-logo-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
