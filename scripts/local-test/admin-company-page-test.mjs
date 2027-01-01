import { createRequire } from 'node:module'
import { existsSync, unlinkSync } from 'node:fs'
const require = createRequire('D:/Program Files/codex-tools/playwright/')
const { chromium } = require('playwright')

const BASE = process.env.UI_BASE || 'http://localhost:5190'
const API = process.env.API_BASE || 'http://localhost:8086/api'
const OUT = 'L:/AI Project/international trade website/docs/admin-ref'
const COPY_KEYS = ['company.page.title', 'company.page.breadcrumb.about', 'company.page.empty', 'seo.factory.title', 'seo.factory.description']
let pass = 0
let fail = 0
const failures = []
const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`PASS ${name}${extra ? ' ' + extra : ''}`) }
  else { fail++; failures.push(name + (extra ? ' ' + extra : '')); console.log(`FAIL ${name}${extra ? ' ' + extra : ''}`) }
}

async function apiJson(path, options = {}, token = '') {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) }
  if (token) headers.Authorization = 'Bearer ' + token
  const res = await fetch(API + path, { ...options, headers })
  const text = await res.text()
  let data = null
  try { data = JSON.parse(text) } catch { data = text }
  return { status: res.status, data, text }
}

const loginAdmin = await apiJson('/auth/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: 'admin123' }) })
if (loginAdmin.status !== 200) { console.error('admin login failed'); process.exit(1) }
const adminToken = loginAdmin.data.token

const beforeConfigRes = await apiJson('/admin/page-content/company', {}, adminToken)
const beforeConfig = beforeConfigRes.data || {}
const beforeSettings = (await apiJson('/admin/settings', {}, adminToken)).data || {}
const beforePage = (await apiJson('/admin/company-page', {}, adminToken)).data || {}
const beforeHeroUrl = beforePage.hero?.imageUrl || ''
const beforeFactoryImages = (await apiJson('/admin/factory-images', {}, adminToken)).data || []
const factorySnapshot = {}
for (const img of beforeFactoryImages) factorySnapshot[img.id] = { ...img }
const beforeFaqCategories = (await apiJson('/admin/faq/categories', {}, adminToken)).data || []
const beforeCategoriesProduct = (await apiJson('/categories/admin/list/PRODUCT', {}, adminToken)).data || []
const productCategoryId = beforeCategoriesProduct[0]?.id || 0

const ts = String(Date.now()).slice(-6)
const MfgName = 'REQ52 Mfg ' + ts
const LabName = 'REQ52 Lab ' + ts
const DraftName = 'REQ52 Draft ' + ts
const FaqCatName = 'REQ52 FAQCat ' + ts
const FaqCatName2 = 'REQ52 FAQCat2 ' + ts

const created = {
  categoryIds: [],
  faqCategoryIds: [],
  faqItemIds: [],
  pageImageIds: [],
  factoryImageIds: [],
  heroUploadedUrl: '',
  roleIds: [],
  userIds: [],
}

const browser = await chromium.launch({ executablePath: 'D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe' })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
const jsErrors = []
page.on('pageerror', (e) => jsErrors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) jsErrors.push(m.text()) })

const waitPage = async (ms = 700) => { await page.waitForTimeout(ms) }
const goto = async (path) => { await page.goto(BASE + path, { waitUntil: 'domcontentloaded' }); await waitPage(500) }

try {
  await goto('/admin/login')
  await page.fill('input[autocomplete="username"]', 'admin')
  await page.fill('input[autocomplete="current-password"]', 'admin123')
  await page.click('.a-login-form .a-btn-primary')
  await page.waitForURL('**/admin/dashboard', { timeout: 30000 })
  await waitPage(700)

  // ===== A-L1 菜单 =====
  const menuText = await page.locator('.a-rail-nav').innerText()
  const menuLabels = (await page.locator('.a-rail-nav a, .a-rail-nav .nav-link').allTextContents()).map((t) => t.trim()).filter(Boolean)
  check('A-L1 菜单含「Company页配置」', menuText.includes('Company页配置'))
  check('A-L1 菜单总数 19 项（含 Company页配置与系统设置）', menuLabels.length === 19 && menuLabels.includes('系统设置') && menuLabels.includes('Company页配置') && !menuLabels.includes('其他页面文案'), menuLabels.join('|'))
  check('A-L1 Company页配置位于 News页配置之后、FAQ页配置之前', menuText.indexOf('News页配置') < menuText.indexOf('Company页配置') && menuText.indexOf('Company页配置') < menuText.indexOf('FAQ页配置'))
  check('A-L1 菜单不再出现「工厂页配置」', !menuText.includes('工厂页配置'))

  // ===== A-L2 类目管理：4 页签 + 工厂页类目 CRUD =====
  await goto('/admin/categories')
  await page.waitForSelector('.cat-tab', { timeout: 20000 })
  const catTabs = (await page.locator('.cat-tab').allTextContents()).map((t) => t.trim())
  check('A-L2 类目管理 4 个页签', JSON.stringify(catTabs) === JSON.stringify(['产品类目', '新闻类目', '工厂页类目', 'FAQ 类目']), catTabs.join('|'))
  await page.locator('.cat-tab', { hasText: '工厂页类目' }).click()
  await waitPage(500)
  check('A-L2 工厂页类目列表无导航分组列', !(await page.locator('.a-table thead').innerText()).includes('导航分组'))
  const addCat = async (name, sort, publish) => {
    await page.locator('.a-sticky-actions button', { hasText: '添加类目' }).click()
    await page.waitForSelector('.a-modal', { timeout: 10000 })
    await page.locator('.a-modal .a-field', { hasText: '类别名称' }).locator('input').first().fill(name)
    await page.locator('.a-modal .a-field', { hasText: '排序' }).locator('input').first().fill(String(sort))
    if (publish) await page.locator('.a-modal .a-field', { hasText: '状态' }).locator('select').selectOption('PUBLISHED')
    const modalText = await page.locator('.a-modal').innerText()
    check(`A-L2 新增工厂页类目弹窗隐藏无关字段（${name}）`, !modalText.includes('归属导航') && !modalText.includes('描述') && !modalText.includes('分类图片') && !modalText.includes('参数展示顺序'))
    await page.locator('.a-modal-foot button', { hasText: /^保存$/ }).click()
    await page.waitForSelector('.category-edit-modal', { state: 'hidden', timeout: 15000 })
    await waitPage(400)
  }
  await addCat(MfgName, 1, true)
  await addCat(LabName, 2, true)
  await addCat(DraftName, 3, false)
  const adminFactoryCats = (await apiJson('/categories/admin/list/FACTORY', {}, adminToken)).data || []
  const mfgCat = adminFactoryCats.find((c) => c.nameEn === MfgName)
  const labCat = adminFactoryCats.find((c) => c.nameEn === LabName)
  const draftCat = adminFactoryCats.find((c) => c.nameEn === DraftName)
  for (const c of [mfgCat, labCat, draftCat]) if (c?.id) created.categoryIds.push(c.id)
  check('A-L2 工厂页类目创建成功（2 发布 1 草稿）', Boolean(mfgCat?.id) && Boolean(labCat?.id) && Boolean(draftCat?.id) && adminFactoryCats.some((c) => c.status === 'DRAFT'), JSON.stringify(adminFactoryCats.filter((c) => c.nameEn.includes(ts)).map((c) => c.status)))
  const pubFactoryCats = (await apiJson('/categories/list/FACTORY', {}, adminToken)).data || []
  const pubMarkers = pubFactoryCats.filter((c) => String(c.nameEn || '').includes(ts))
  check('A-L2 公开接口仅返回已发布工厂页类目且按排序', pubMarkers.length === 2 && pubMarkers[0].nameEn === MfgName && pubMarkers[1].nameEn === LabName, pubMarkers.map((c) => `${c.nameEn}:${c.sort}`).join(','))
  const badTypeRes = await apiJson('/categories', { method: 'POST', body: JSON.stringify({ type: 'INVALID', nameEn: 'X', sort: 1, status: 'PUBLISHED' }) }, adminToken)
  check('A-L2 非法类目类型 400', badTypeRes.status === 400, String(badTypeRes.status))

  // 编辑工厂页类目
  const mfgRow = page.locator('.a-table tbody tr', { hasText: MfgName }).first()
  await mfgRow.locator('button', { hasText: '编辑' }).click()
  await page.waitForSelector('.category-edit-modal', { timeout: 10000 })
  await page.locator('.category-edit-modal .a-field', { hasText: '排序' }).locator('input').first().fill('1')
  await page.locator('.category-edit-modal .btn-save-category').click()
  await page.waitForSelector('.category-edit-modal', { state: 'hidden', timeout: 15000 })
  check('A-L2 编辑工厂页类目保存成功', true)

  // ===== A-L3 FAQ 类目迁移 =====
  await page.locator('.cat-tab', { hasText: 'FAQ 类目' }).click()
  await waitPage(500)
  check('A-L3 FAQ 类目页签表头正确', (await page.locator('.a-table thead').innerText()).includes('类别名称') && (await page.locator('.a-table thead').innerText()).includes('Slug'))
  const addFaqCat = async (name, slug, sort, status) => {
    await page.locator('.a-sticky-actions button', { hasText: '新增类别' }).click()
    await page.waitForSelector('.category-edit-modal', { timeout: 10000 })
    await page.locator('.category-edit-modal .a-field', { hasText: '类别名称' }).locator('input').fill(name)
    await page.locator('.category-edit-modal .a-field', { hasText: 'Slug' }).locator('input').fill(slug)
    await page.locator('.category-edit-modal .a-field', { hasText: '排序' }).locator('input').first().fill(String(sort))
    await page.locator('.category-edit-modal .a-field', { hasText: '状态' }).locator('select').selectOption(status)
    await page.locator('.category-edit-modal .btn-save-category').click()
    await page.waitForSelector('.category-edit-modal', { state: 'hidden', timeout: 15000 })
    await waitPage(400)
  }
  await addFaqCat(FaqCatName, 'req52-faq-' + ts, 10, 'PUBLISHED')
  await addFaqCat(FaqCatName2, 'req52-faq2-' + ts, 11, 'PUBLISHED')
  const adminFaqCats = (await apiJson('/admin/faq/categories', {}, adminToken)).data || []
  const faqCat1 = adminFaqCats.find((c) => c.name === FaqCatName)
  const faqCat2 = adminFaqCats.find((c) => c.name === FaqCatName2)
  for (const c of [faqCat1, faqCat2]) if (c?.id) created.faqCategoryIds.push(c.id)
  check('A-L3 FAQ 类目在类目管理创建成功', Boolean(faqCat1?.id) && Boolean(faqCat2?.id) && String(faqCat1.slug).includes('req52-faq'), JSON.stringify(adminFaqCats.filter((c) => c.name.includes(ts))))
  // 编辑 FAQ 类目 + 下线二次确认
  const faqRow = page.locator('.a-table tbody tr', { hasText: FaqCatName }).first()
  await faqRow.locator('button', { hasText: '编辑' }).click()
  await page.waitForSelector('.category-edit-modal', { timeout: 10000 })
  const newFaqName = FaqCatName + ' Edited'
  await page.locator('.category-edit-modal .a-field', { hasText: '类别名称' }).locator('input').fill(newFaqName)
  await page.locator('.category-edit-modal .a-field', { hasText: '状态' }).locator('select').selectOption('DRAFT')
  await page.locator('.category-edit-modal .btn-save-category').click()
  await page.waitForSelector('.a-modal-overlay:has-text("下线确认")', { timeout: 10000 })
  check('A-L3 FAQ 类目下线触发二次确认', true)
  await page.locator('.a-modal-overlay').filter({ hasText: '下线确认' }).last().locator('button.a-btn-danger').click()
  await page.waitForSelector('.category-edit-modal', { state: 'hidden', timeout: 10000 })
  await waitPage(500)
  const afterOffline = (await apiJson('/admin/faq/categories', {}, adminToken)).data || []
  const faqCat1After = afterOffline.find((c) => c.id === faqCat1.id)
  check('A-L3 FAQ 类目编辑名称并下线成功', faqCat1After?.name === newFaqName && faqCat1After?.status === 'DRAFT', JSON.stringify({ name: faqCat1After?.name, status: faqCat1After?.status }))
  // 有关联问答时删除被拦截
  const faqItemRes = await apiJson('/admin/faq/items', { method: 'POST', body: JSON.stringify({ categoryId: faqCat1.id, question: 'REQ52 FAQ Q ' + ts, answer: '<p>REQ52 answer</p>', sort: 1, status: 'PUBLISHED' }) }, adminToken)
  if (faqItemRes.data?.id) created.faqItemIds.push(faqItemRes.data.id)
  check('A-L3 创建关联 FAQ 问答', faqItemRes.status === 200 && Boolean(faqItemRes.data?.id), String(faqItemRes.status))
  const faqRow2 = page.locator('.a-table tbody tr', { hasText: newFaqName }).first()
  await faqRow2.locator('button', { hasText: '删除' }).click()
  await page.waitForSelector('.a-modal-overlay:has-text("删除 FAQ 类别")', { timeout: 10000 })
  await page.locator('.a-modal-overlay:has-text("删除 FAQ 类别") button.a-btn-danger').click()
  await waitPage(700)
  const afterBlocked = (await apiJson('/admin/faq/categories', {}, adminToken)).data || []
  check('A-L3 有关联问答删除 FAQ 类目被拦截并提示', afterBlocked.some((c) => c.id === faqCat1.id) && (await page.locator('body').innerText()).includes('删除失败'), (await page.locator('.a-error-text').first().innerText().catch(() => '')))
  // 删除问答后再删空类别 2
  await apiJson('/admin/faq/items/' + created.faqItemIds[0], { method: 'DELETE' }, adminToken)
  created.faqItemIds = []
  const faqRowDel = page.locator('.a-table tbody tr', { hasText: FaqCatName2 }).first()
  await faqRowDel.locator('button', { hasText: '删除' }).click()
  await page.waitForSelector('.a-modal-overlay:has-text("删除 FAQ 类别")', { timeout: 10000 })
  await page.locator('.a-modal-overlay:has-text("删除 FAQ 类别") button.a-btn-danger').click()
  await page.waitForSelector('.a-modal-overlay:has-text("删除 FAQ 类别")', { state: 'hidden', timeout: 10000 }).catch(() => {})
  await waitPage(600)
  const afterDel = (await apiJson('/admin/faq/categories', {}, adminToken)).data || []
  check('A-L3 删除空 FAQ 类别成功', !afterDel.some((c) => c.id === faqCat2.id))
  if (!afterDel.some((c) => c.id === faqCat2.id)) created.faqCategoryIds = created.faqCategoryIds.filter((id) => id !== faqCat2.id)
  // 清理 faqCat1（下线+无问答后删除）
  await apiJson('/admin/faq/categories/' + faqCat1.id, { method: 'DELETE' }, adminToken)
  created.faqCategoryIds = created.faqCategoryIds.filter((id) => id !== faqCat1.id)
  // FAQ 页配置仍 2 页签，问答筛选可选 FAQ 类目
  await goto('/admin/faq')
  await page.waitForSelector('.faq-tab', { timeout: 20000 })
  const faqPageTabs = (await page.locator('.faq-tab').allTextContents()).map((t) => t.trim())
  check('A-L3 FAQ页配置 2 页签且无 FAQ 类别', JSON.stringify(faqPageTabs) === JSON.stringify(['问答管理', '页面文案']), faqPageTabs.join('|'))

  // ===== 只读角色 + 仅 faq.view 角色 =====
  const roleRo = await apiJson('/admin/roles', { method: 'POST', body: JSON.stringify({ roleName: 'Company只读' + ts, roleCode: 'COMPRO_' + ts, description: 'readonly', active: true, permissions: ['dashboard.view', 'settings.view'], dataScopes: {}, moduleCapabilities: [] }) }, adminToken)
  const roleRoId = roleRo.data?.id || 0
  if (roleRoId) created.roleIds.push(roleRoId)
  const userRo = await apiJson('/admin/users', { method: 'POST', body: JSON.stringify({ username: 'compro' + ts, displayName: 'Company RO', employeeNumber: '', workEmail: '', role: 'COMPRO_' + ts, roleId: roleRoId, password: 'Test@123456', active: true }) }, adminToken)
  const userRoId = userRo.data?.id || 0
  if (userRoId) created.userIds.push(userRoId)
  const roLogin = await apiJson('/auth/login', { method: 'POST', body: JSON.stringify({ username: 'compro' + ts, password: 'Test@123456' }) })
  const roToken = roLogin.data?.token || ''
  check('A-L1 只读角色创建', roleRoId > 0 && userRoId > 0 && Boolean(roToken))
  if (roToken) {
    const roCtx = await browser.newContext({ viewport: { width: 1440, height: 980 } })
    const roPage = await roCtx.newPage()
    await roPage.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
    await roPage.fill('input[autocomplete="username"]', 'compro' + ts)
    await roPage.fill('input[autocomplete="current-password"]', 'Test@123456')
    await roPage.click('.a-login-form .a-btn-primary')
    await roPage.waitForURL('**/admin/dashboard', { timeout: 20000 })
    await roPage.goto(BASE + '/admin/page-config/company', { waitUntil: 'domcontentloaded' })
    await roPage.waitForSelector('.field-group', { timeout: 20000 })
    await roPage.waitForTimeout(600)
    check('A-L1 只读账号可见 Company页配置', (await roPage.locator('.a-page-head h1, h1').first().innerText()).includes('Company页配置'))
    check('A-L1 只读账号显示只读提示', (await roPage.locator('body').innerText()).includes('只读账号，无保存权限'))
    check('A-L1 只读账号保存按钮禁用', await roPage.locator('.btn-save').isDisabled())
    check('A-L1 只读账号首图保存/上传禁用', await roPage.locator('.btn-save-hero').isDisabled() && (await roPage.locator('.hero-row .upload-btn.disabled').count()) === 1)
    await roCtx.close()
    const roPutConfig = await apiJson('/admin/page-content/company', { method: 'PUT', body: JSON.stringify({ 'company.page.title': 'ro-fail' }) }, roToken)
    const roPutHero = await apiJson('/admin/company-page/hero', { method: 'PUT', body: JSON.stringify({ imageUrl: '' }) }, roToken)
    const roPostImg = await apiJson('/admin/company-page/images', { method: 'POST', body: JSON.stringify({ categoryId: mfgCat?.id, imageUrl: '/uploads/x.jpg' }) }, roToken)
    check('A-L1 只读账号写接口 403（配置/首图/页面图）', roPutConfig.status === 403 && roPutHero.status === 403 && roPostImg.status === 403, `${roPutConfig.status}/${roPutHero.status}/${roPostImg.status}`)
  }
  const roleFaq = await apiJson('/admin/roles', { method: 'POST', body: JSON.stringify({ roleName: 'FAQ只看' + ts, roleCode: 'FAQVO_' + ts, description: 'faq view only', active: true, permissions: ['dashboard.view', 'faq.view'], dataScopes: {}, moduleCapabilities: [] }) }, adminToken)
  const roleFaqId = roleFaq.data?.id || 0
  if (roleFaqId) created.roleIds.push(roleFaqId)
  const userFaq = await apiJson('/admin/users', { method: 'POST', body: JSON.stringify({ username: 'faqvo' + ts, displayName: 'FAQ VO', employeeNumber: '', workEmail: '', role: 'FAQVO_' + ts, roleId: roleFaqId, password: 'Test@123456', active: true }) }, adminToken)
  const userFaqId = userFaq.data?.id || 0
  if (userFaqId) created.userIds.push(userFaqId)
  const fvLogin = await apiJson('/auth/login', { method: 'POST', body: JSON.stringify({ username: 'faqvo' + ts, password: 'Test@123456' }) })
  const fvToken = fvLogin.data?.token || ''
  if (fvToken) {
    const fvCtx = await browser.newContext({ viewport: { width: 1440, height: 980 } })
    const fvPage = await fvCtx.newPage()
    await fvPage.goto(BASE + '/admin/login', { waitUntil: 'domcontentloaded' })
    await fvPage.fill('input[autocomplete="username"]', 'faqvo' + ts)
    await fvPage.fill('input[autocomplete="current-password"]', 'Test@123456')
    await fvPage.click('.a-login-form .a-btn-primary')
    await fvPage.waitForURL('**/admin/dashboard', { timeout: 20000 })
    await fvPage.goto(BASE + '/admin/categories', { waitUntil: 'domcontentloaded' })
    await fvPage.waitForSelector('.cat-tab', { timeout: 20000 })
    await fvPage.waitForTimeout(600)
    const fvTabs = (await fvPage.locator('.cat-tab').allTextContents()).map((t) => t.trim())
    check('A-L3 仅 faq.view 账号可进类目管理且只见 FAQ 类目页签', JSON.stringify(fvTabs) === JSON.stringify(['FAQ 类目']), fvTabs.join('|'))
    check('A-L3 仅 faq.view 账号无新增类别按钮', (await fvPage.locator('.a-sticky-actions button', { hasText: '新增类别' }).count()) === 0)
    check('A-L3 仅 faq.view 账号 FAQ 类目列表加载', (await fvPage.locator('.a-table').count()) >= 1)
    await fvCtx.close()
    const fvPost = await apiJson('/admin/faq/categories', { method: 'POST', body: JSON.stringify({ name: 'fv-fail', status: 'PUBLISHED' }) }, fvToken)
    check('A-L3 仅 faq.view 账号创建 FAQ 类别 403', fvPost.status === 403, String(fvPost.status))
  }

  // ===== A-L4 Company页配置文案/首图 =====
  await goto('/admin/page-config/company')
  await page.waitForSelector('.hero-row', { timeout: 20000 })
  await waitPage(700)
  check('A-L4 页面标题 Company页配置', (await page.locator('h1').first().innerText()).includes('Company页配置'))
  const copyLabels = (await page.locator('.field-group').filter({ hasText: '页面文案与 SEO' }).locator('label.a-field .a-field-label').allTextContents()).map((t) => t.trim())
  check('A-L4 文案与 SEO 5 字段（无询盘字段）', copyLabels.length === 5 && ['页面标题', '面包屑：About Us', '空状态文案', 'SEO 标题', 'SEO 描述'].every((l) => copyLabels.includes(l)), copyLabels.join('|'))
  check('A-L4 页面无询盘提示/表单字段', !(await page.locator('body').innerText()).includes('询盘提示') && !(await page.locator('body').innerText()).includes('Write your message'))
  const copySection = page.locator('.field-group').filter({ hasText: '页面文案与 SEO' })
  const mTitle = 'CompanyEnv ' + ts
  const mCrumb = 'AboutMarker ' + ts
  const mEmpty = 'EmptyMarker ' + ts
  const mSeoTitle = 'CompanySEO ' + ts
  const mSeoDesc = 'CompanySEODesc ' + ts
  await copySection.locator('label.a-field', { hasText: '页面标题' }).locator('input').fill(mTitle)
  await copySection.locator('label.a-field', { hasText: '面包屑' }).locator('input').fill(mCrumb)
  await copySection.locator('label.a-field', { hasText: '空状态文案' }).locator('textarea').fill(mEmpty)
  await copySection.locator('label.a-field', { hasText: 'SEO 标题' }).locator('input').fill(mSeoTitle)
  await copySection.locator('label.a-field', { hasText: 'SEO 描述' }).locator('textarea').fill(mSeoDesc)
  await page.locator('.btn-save').click()
  await page.waitForSelector('.a-success-text.ok', { timeout: 20000 })
  await waitPage(400)
  const savedConfig = (await apiJson('/admin/page-content/company', {}, adminToken)).data || {}
  const pubSettings = (await apiJson('/settings/public', {}, adminToken)).data || {}
  check('A-L4 管理接口保存 5 字段', savedConfig['company.page.title'] === mTitle && savedConfig['company.page.breadcrumb.about'] === mCrumb && savedConfig['company.page.empty'] === mEmpty && savedConfig['seo.factory.title'] === mSeoTitle && savedConfig['seo.factory.description'] === mSeoDesc, JSON.stringify(COPY_KEYS.map((k) => savedConfig[k])))
  check('A-L4 公开接口同步 5 字段', COPY_KEYS.every((k) => pubSettings[k] === savedConfig[k]))
  const unknownCfg = await apiJson('/admin/page-content/company', { method: 'PUT', body: JSON.stringify({ 'company.page.unknown': 'x' }) }, adminToken)
  const longCfg = await apiJson('/admin/page-content/company', { method: 'PUT', body: JSON.stringify({ 'company.page.title': 'x'.repeat(201) }) }, adminToken)
  check('A-L4 未知键/超长 400', unknownCfg.status === 400 && longCfg.status === 400, `${unknownCfg.status}/${longCfg.status}`)
  // 首图上传 + 保存
  const heroFileInput = page.locator('.hero-row input[type=file]')
  await heroFileInput.setInputFiles('L:/AI Project/international trade website/frontend/public/images/about/factory-workshop-1.jpg')
  await page.waitForFunction(() => { const img = document.querySelector('.hero-preview img'); return img && (img.getAttribute('src') || '').includes('/uploads/') && img.complete && img.naturalWidth > 0 }, { timeout: 20000 })
  const uploadedHero = await page.locator('.hero-preview img').getAttribute('src')
  created.heroUploadedUrl = uploadedHero || ''
  check('A-L4 首图上传后预览为 /uploads/ 且加载成功', Boolean(uploadedHero && uploadedHero.includes('/uploads/')), String(uploadedHero))
  await page.locator('.btn-save-hero').click()
  await page.waitForSelector('.a-success-text.ok', { timeout: 20000 })
  await waitPage(500)
  const adminPageAfterHero = (await apiJson('/admin/company-page', {}, adminToken)).data || {}
  const pubPageAfterHero = (await apiJson('/company-page')).data || {}
  check('A-L4 首图保存为 page-hero/page=factory 并公开返回', adminPageAfterHero.hero?.imageUrl === uploadedHero && pubPageAfterHero.heroImage === uploadedHero, JSON.stringify({ hero: adminPageAfterHero.hero?.imageUrl, pub: pubPageAfterHero.heroImage }))
  const heroRecord = beforeFactoryImages.find((i) => i.type === 'page-hero' && i.page === 'factory')
  if (uploadedHero) {
    // verify record type/page via admin all list
    const allFactory = (await apiJson('/admin/factory-images', {}, adminToken)).data || []
    const rec = allFactory.find((i) => i.type === 'page-hero' && i.page === 'factory' && i.imageUrl === uploadedHero)
    check('A-L4 首图记录 type=page-hero, page=factory', Boolean(rec), JSON.stringify({ beforeHero: Boolean(heroRecord), found: Boolean(rec) }))
  }
  // 恢复默认清空
  await page.locator('.hero-row button', { hasText: '恢复默认' }).click()
  await page.locator('.btn-save-hero').click()
  await page.waitForSelector('.a-success-text.ok', { timeout: 20000 })
  await waitPage(400)
  const pubPageFallback = (await apiJson('/company-page')).data || {}
  check('A-L4 恢复默认后首图回退 /images/about/about-banner.jpg', pubPageFallback.heroImage === '/images/about/about-banner.jpg', String(pubPageFallback.heroImage))

  // ===== A-L5 页面图 CRUD/分组/排序/负向 =====
  const addPageImage = async (catName, caption, sort, mode) => {
    const block = page.locator('.category-block').filter({ hasText: catName }).first()
    await block.locator('.btn-add-page-image').click()
    await page.waitForSelector('.a-modal', { timeout: 10000 })
    if (mode === 'upload') {
      await page.locator('.a-modal input[type=file]').setInputFiles('L:/AI Project/international trade website/frontend/public/images/about/factory-workshop-2.jpg')
      await page.waitForFunction(() => { const img = document.querySelector('.modal-preview img'); return img && (img.getAttribute('src') || '').includes('/uploads/') && img.complete && img.naturalWidth > 0 }, { timeout: 20000 })
    } else {
      await page.locator('.a-modal button', { hasText: '从图片库选择' }).click()
      await page.waitForSelector('.picker .card', { timeout: 15000 })
      await page.waitForTimeout(400)
      await page.locator('.picker .card').first().click()
      await page.locator('.picker .btn-confirm').click()
      await page.waitForSelector('.picker', { state: 'hidden', timeout: 10000 }).catch(() => {})
    }
    await page.locator('.a-modal .a-field', { hasText: '说明' }).locator('input').fill(caption)
    await page.locator('.a-modal .a-field', { hasText: '排序' }).locator('input').fill(String(sort))
    await page.locator('.btn-save-image').click()
    await page.waitForSelector('.a-modal', { state: 'hidden', timeout: 20000 })
    await waitPage(500)
  }
  await addPageImage(MfgName, 'REQ52 Mfg Img A', 2, 'upload')
  await addPageImage(MfgName, 'REQ52 Mfg Img B', 1, 'picker')
  await addPageImage(MfgName, 'REQ52 Mfg Img C', 3, 'picker')
  await addPageImage(LabName, 'REQ52 Lab Img 1', 1, 'picker')
  await addPageImage(LabName, 'REQ52 Lab Img 2', 2, 'picker')
  const adminPageAfterImages = (await apiJson('/admin/company-page', {}, adminToken)).data || {}
  const mfgGroup = adminPageAfterImages.categories.find((c) => c.id === mfgCat.id)
  const labGroup = adminPageAfterImages.categories.find((c) => c.id === labCat.id)
  check('A-L5 Mfg 3 张按排序 1/2/3 且说明正确', mfgGroup?.images.length === 3 && mfgGroup.images[0].caption === 'REQ52 Mfg Img B' && mfgGroup.images[1].caption === 'REQ52 Mfg Img A' && mfgGroup.images[2].caption === 'REQ52 Mfg Img C', JSON.stringify(mfgGroup?.images.map((i) => `${i.sort}:${i.caption}`)))
  check('A-L5 Lab 2 张按排序', labGroup?.images.length === 2 && labGroup.images[0].caption === 'REQ52 Lab Img 1' && labGroup.images[1].caption === 'REQ52 Lab Img 2', JSON.stringify(labGroup?.images.map((i) => `${i.sort}:${i.caption}`)))
  for (const img of [...(mfgGroup?.images || []), ...(labGroup?.images || [])]) if (img.id) created.pageImageIds.push(img.id)
  const pubAfterImages = (await apiJson('/company-page')).data || {}
  const pubMfg = pubAfterImages.categories?.find((c) => c.id === mfgCat.id)
  const pubLab = pubAfterImages.categories?.find((c) => c.id === labCat.id)
  check('A-L5 公开接口按类目分组/排序/总数=5 且草稿类目不出现', pubMfg?.images.length === 3 && pubLab?.images.length === 2 && pubAfterImages.categories.length >= 2 && !pubAfterImages.categories.some((c) => c.id === draftCat.id), JSON.stringify(pubAfterImages.categories.map((c) => `${c.id}:${c.images.length}`)))
  const allImagesRefs = (await apiJson('/admin/factory-images/all', {}, adminToken)).data || []
  const mfgImageUrl = mfgGroup?.images[0]?.imageUrl || ''
  const fileName = mfgImageUrl.split('/').pop()
  const refEntry = allImagesRefs.find((i) => (i.url || '').endsWith(fileName) || i.filename === fileName)
  check('A-L5 图片引用统计含 Company页图片（非未引用）', Boolean(refEntry) && (refEntry.references || []).some((r) => String(r.label || '').includes('Company页图片')), JSON.stringify(refEntry?.references || []))
  await page.screenshot({ path: `${OUT}/company-config-1440.png`, fullPage: true })
  // 编辑页面图（改说明/排序）
  const mfgBlock = page.locator('.category-block').filter({ hasText: MfgName }).first()
  await mfgBlock.locator('.page-img-card', { hasText: 'REQ52 Mfg Img A' }).locator('button', { hasText: '编辑' }).click()
  await page.waitForSelector('.a-modal', { timeout: 10000 })
  await page.locator('.a-modal .a-field', { hasText: '说明' }).locator('input').fill('REQ52 Mfg Img A Edited')
  await page.locator('.a-modal .a-field', { hasText: '排序' }).locator('input').fill('0')
  await page.locator('.btn-save-image').click()
  await page.waitForSelector('.a-modal', { state: 'hidden', timeout: 20000 })
  await waitPage(500)
  const afterEdit = ((await apiJson('/admin/company-page', {}, adminToken)).data?.categories || []).find((c) => c.id === mfgCat.id)
  check('A-L5 编辑页面图说明/排序生效', afterEdit?.images[0]?.caption === 'REQ52 Mfg Img A Edited' && afterEdit.images[0].sort === 0, JSON.stringify(afterEdit?.images.map((i) => `${i.sort}:${i.caption}`)))
  // 删除页面图（确认）
  const labBlock = page.locator('.category-block').filter({ hasText: LabName }).first()
  await labBlock.locator('.page-img-card', { hasText: 'REQ52 Lab Img 2' }).locator('button', { hasText: '删除引用' }).click()
  await page.waitForSelector('.a-modal-overlay:has-text("删除图片引用")', { timeout: 10000 })
  await page.locator('.a-modal-overlay:has-text("删除图片引用") button.a-btn-danger').click()
  await page.waitForSelector('.a-modal-overlay:has-text("删除图片引用")', { state: 'hidden', timeout: 15000 }).catch(() => {})
  await waitPage(600)
  const afterDelImg = ((await apiJson('/admin/company-page', {}, adminToken)).data?.categories || []).find((c) => c.id === labCat.id)
  check('A-L5 删除页面图引用后 Lab 剩 1 张', afterDelImg?.images.length === 1 && afterDelImg.images[0].caption === 'REQ52 Lab Img 1', JSON.stringify(afterDelImg?.images.map((i) => i.caption)))
  const labDeleted = (labGroup?.images || []).find((i) => i.caption === 'REQ52 Lab Img 2')
  if (labDeleted && afterDelImg?.images.every((i) => i.id !== labDeleted.id)) created.pageImageIds = created.pageImageIds.filter((id) => id !== labDeleted.id)
  // 带图类目删除 409
  const delBlocked = await apiJson('/categories/' + mfgCat.id, { method: 'DELETE' }, adminToken)
  check('A-L2 删除带页面图的工厂页类目 409 且提示图片数', delBlocked.status === 409 && String(delBlocked.text || '').includes('张图片'), `${delBlocked.status} ${String(delBlocked.text || '').slice(0, 60)}`)
  // 负向 API
  const badCatRes = await apiJson('/admin/company-page/images', { method: 'POST', body: JSON.stringify({ categoryId: productCategoryId || 999999, imageUrl: '/images/about/about-banner.jpg', caption: '', sort: 1 }) }, adminToken)
  const badSortRes = await apiJson('/admin/company-page/images', { method: 'POST', body: JSON.stringify({ categoryId: mfgCat.id, imageUrl: '/images/about/about-banner.jpg', caption: '', sort: -1 }) }, adminToken)
  const badUrlRes = await apiJson('/admin/company-page/images', { method: 'POST', body: JSON.stringify({ categoryId: mfgCat.id, imageUrl: '', caption: '', sort: 1 }) }, adminToken)
  const longCapRes = await apiJson('/admin/company-page/images', { method: 'POST', body: JSON.stringify({ categoryId: mfgCat.id, imageUrl: '/images/about/about-banner.jpg', caption: 'x'.repeat(201), sort: 1 }) }, adminToken)
  const badHeroRes = await apiJson('/admin/company-page/hero', { method: 'PUT', body: JSON.stringify({ imageUrl: 'https://evil.example/x.jpg' }) }, adminToken)
  check('A-L5 负向：错类目/负排序/缺图/超长说明/非法首图均 400', [badCatRes, badSortRes, badUrlRes, longCapRes, badHeroRes].every((r) => r.status === 400), [badCatRes, badSortRes, badUrlRes, longCapRes, badHeroRes].map((r) => r.status).join('/'))

  // ===== A-L6 首页工厂展示合并 =====
  await goto('/admin/content/home?block=factory')
  await page.waitForSelector('.factory-manager', { timeout: 20000 })
  await waitPage(800)
  check('A-L6 首页工厂展示内嵌工厂图片管理器', (await page.locator('.factory-manager').count()) === 1 && (await page.locator('.factory-manager .fm-card').count()) >= 1)
  check('A-L6 首页配置图片区不再显示“这个区块没有图片”占位', !(await page.locator('.images').count()))
  // 添加 2 张临时工厂图片（1 上传 1 图片库）
  const addFactoryImage = async (caption, sort, upload) => {
    await page.locator('.btn-add-factory-image').click()
    await page.waitForSelector('.fm-modal-overlay', { timeout: 10000 })
    if (upload) {
      await page.locator('.fm-modal-overlay input[type=file]').setInputFiles('L:/AI Project/international trade website/frontend/public/images/about/factory-workshop-3.jpg')
      await page.waitForFunction(() => { const img = document.querySelector('.fm-preview img'); return img && (img.getAttribute('src') || '').includes('/uploads/') && img.complete && img.naturalWidth > 0 }, { timeout: 20000 })
    } else {
      await page.locator('.fm-modal-overlay button', { hasText: '从图片库选择' }).click()
      await page.waitForSelector('.picker .card', { timeout: 15000 })
      await page.waitForTimeout(400)
      await page.locator('.picker .card').first().click()
      await page.locator('.picker .btn-confirm').click()
      await page.waitForSelector('.picker', { state: 'hidden', timeout: 10000 }).catch(() => {})
    }
    await page.locator('.fm-modal-overlay .a-field', { hasText: '说明文字' }).locator('input').fill(caption)
    await page.locator('.fm-modal-overlay .a-field', { hasText: '排序' }).locator('input').fill(String(sort))
    await page.locator('.btn-save-factory-image').click()
    await page.waitForSelector('.fm-modal-overlay', { state: 'hidden', timeout: 20000 })
    await waitPage(700)
  }
  await addFactoryImage('REQ52 Factory Img 1', 90, true)
  await addFactoryImage('REQ52 Factory Img 2', 91, false)
  const allFactoryNow = (await apiJson('/admin/factory-images', {}, adminToken)).data || []
  const tempFactoryImgs = allFactoryNow.filter((i) => i.type === 'factory' && String(i.caption || '').startsWith('REQ52 Factory Img'))
  for (const img of tempFactoryImgs) created.factoryImageIds.push(img.id)
  check('A-L6 新增 2 张工厂图片（上传+图片库）成功', tempFactoryImgs.length === 2, JSON.stringify(tempFactoryImgs.map((i) => `${i.caption}:${i.sort}`)))
  check('A-L6 编辑说明/排序生效', tempFactoryImgs.find((i) => i.caption === 'REQ52 Factory Img 1')?.sort === 90 && tempFactoryImgs.find((i) => i.caption === 'REQ52 Factory Img 2')?.sort === 91)
  // 勾选首页展示：先勾选 temp1/temp2，再勾选至 4 张，验证第 5 张禁用
  const cardByCaption = (caption) => page.locator('.fm-card').filter({ hasText: caption }).first()
  // 依次勾选 temp1, temp2 以及其它未勾选的直到 4 张
  const selectCard = async (card) => {
    const cb = card.locator('.fm-select input')
    if (!(await cb.isChecked())) await cb.click()
    await waitPage(150)
  }
  // 找到所在页（temp 在最后 page）
  const pagerText = await page.locator('.a-pager-info').first().innerText().catch(() => '')
  if (await cardByCaption('REQ52 Factory Img 1').count() === 0) {
    for (let i = 0; i < 6; i++) { await page.locator('button', { hasText: '下一页' }).click().catch(() => {}); await waitPage(200); if (await cardByCaption('REQ52 Factory Img 1').count()) break }
  }
  // 取消当前所有已勾选，再重新选择（最多 4）
  const curChecked = page.locator('.fm-card .fm-select input:checked')
  for (let i = await curChecked.count(); i > 0; i--) {
    const first = page.locator('.fm-card .fm-select input:checked').first()
    if (await first.count()) await first.click()
    await waitPage(100)
  }
  await selectCard(cardByCaption('REQ52 Factory Img 1'))
  await selectCard(cardByCaption('REQ52 Factory Img 2'))
  // 选另外 2 张（从当前页未勾选卡片）
  let picked = 0
  const allCards = await page.locator('.fm-card').all()
  for (const card of allCards) {
    if (picked >= 2) break
    const cb = card.locator('.fm-select input')
    if (!(await cb.isChecked()) && !(await cb.isDisabled())) { await cb.click(); picked++; await waitPage(150) }
  }
  if (picked < 2) {
    // 到其它页补齐
    await page.locator('button', { hasText: '上一页' }).click().catch(() => {})
    await waitPage(250)
    const cards2 = await page.locator('.fm-card').all()
    for (const card of cards2) {
      if (picked >= 2) break
      const cb = card.locator('.fm-select input')
      if (!(await cb.isChecked()) && !(await cb.isDisabled())) { await cb.click(); picked++; await waitPage(150) }
    }
  }
  const selectedDigits = await page.locator('.factory-count').innerText()
  check('A-L6 已选达到 4 张上限提示', selectedDigits.includes('已选 4 / 4'), selectedDigits)
  const fifth = page.locator('.fm-card .fm-select input:not(:checked)').first()
  check('A-L6 已选 4 张后其余 checkbox 禁用', (await fifth.count()) > 0 && await fifth.isDisabled())
  await page.locator('button.btn-save').click()
  await page.waitForSelector('.a-success-text.ok', { timeout: 20000 })
  await waitPage(600)
  const homeImgs = (await apiJson('/factory-images/for-home')).data || []
  check('A-L6 保存后首页工厂图片=4 张且含两张临时图', homeImgs.length === 4 && homeImgs.some((i) => i.caption === 'REQ52 Factory Img 1') && homeImgs.some((i) => i.caption === 'REQ52 Factory Img 2'), JSON.stringify(homeImgs.map((i) => i.caption)))
  // 首页前台展示
  const front = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
  await front.goto(BASE + '/', { waitUntil: 'domcontentloaded' })
  await front.waitForSelector('.factory-band, .factory-card', { timeout: 20000 }).catch(() => {})
  await front.waitForTimeout(1200)
  const homeFactoryText = await front.locator('body').innerText()
  check('A-L6 首页前台展示选中的临时工厂图', homeFactoryText.includes('REQ52 Factory Img 1') && homeFactoryText.includes('REQ52 Factory Img 2'))
  await front.close()
  // 删除临时工厂图（UI 删除一张 + API 清理另一张）
  const blockNow = page.locator('.fm-card').filter({ hasText: 'REQ52 Factory Img 2' }).first()
  if (await blockNow.count()) {
    await blockNow.locator('button', { hasText: '删除引用' }).click()
    await page.waitForSelector('.a-modal-overlay:has-text("删除工厂图片引用")', { timeout: 10000 })
    await page.locator('.a-modal-overlay:has-text("删除工厂图片引用") button.a-btn-danger').click()
    await page.waitForSelector('.a-modal-overlay:has-text("删除工厂图片引用")', { state: 'hidden', timeout: 15000 }).catch(() => {})
    await waitPage(600)
  }
  const afterDeleteTemp2 = (await apiJson('/admin/factory-images', {}, adminToken)).data || []
  check('A-L6 删除工厂图片引用（UI）成功', !afterDeleteTemp2.some((i) => i.caption === 'REQ52 Factory Img 2'))
  if (!afterDeleteTemp2.some((i) => i.caption === 'REQ52 Factory Img 2')) {
    const t2 = tempFactoryImgs.find((i) => i.caption === 'REQ52 Factory Img 2')
    if (t2) created.factoryImageIds = created.factoryImageIds.filter((id) => id !== t2.id)
  }
  for (const id of created.factoryImageIds.slice()) {
    await apiJson('/admin/factory-images/' + id, { method: 'DELETE' }, adminToken)
    created.factoryImageIds = created.factoryImageIds.filter((x) => x !== id)
  }
  // 恢复原工厂图片 showOnHome
  for (const orig of Object.values(factorySnapshot)) {
    const cur = afterDeleteTemp2.find((i) => i.id === orig.id)
    if (!cur) continue
    if (Boolean(cur.showOnHome) !== Boolean(orig.showOnHome)) {
      await apiJson('/admin/factory-images/' + orig.id, { method: 'PUT', body: JSON.stringify({ ...orig, showOnHome: Boolean(orig.showOnHome) }) }, adminToken)
    }
  }
  // 图片管理 3 页签 & 页面单图 factory 选项
  await goto('/admin/image-manager')
  await page.waitForSelector('.block-tab', { timeout: 20000 })
  const imgTabs = (await page.locator('.block-tab').allTextContents()).map((t) => t.trim())
  check('A-L6 图片管理 3 页签且无工厂图片', JSON.stringify(imgTabs) === JSON.stringify(['导航 Logo', '页面单图', '所有图片']), imgTabs.join('|'))
  await page.locator('.block-tab', { hasText: '页面单图' }).click()
  await waitPage(600)
  const addPageHero = page.locator('.a-sticky-actions button', { hasText: '添加页面单图' })
  if (await addPageHero.count()) {
    await addPageHero.click()
    await page.waitForSelector('.a-modal', { timeout: 10000 })
    const pageOptions = await page.locator('.a-modal select option').allTextContents()
    check('A-L6 页面单图关联页面含 Factory/Company 选项', pageOptions.some((t) => t.includes('Factory / Company')), pageOptions.join('|'))
    check('A-L6 页面单图弹窗无旧 showOnFactory 勾选', !(await page.locator('.a-modal').innerText()).includes('工厂实景页面'))
    await page.locator('.a-modal-foot button', { hasText: '取消' }).click()
  }

  // 审计
  const audit = (await apiJson('/admin/audit-logs?page=1&size=40', {}, adminToken)).data || {}
  const records = audit.records || audit.data?.records || []
  check('A-L4 审计含「更新Company页配置」与「更新Company页首图」', records.some((r) => String(r.action || '').includes('更新Company页配置')) && records.some((r) => String(r.action || '').includes('更新Company页首图')), records.slice(0, 8).map((r) => r.action).join('|'))
  const audit2 = (await apiJson('/admin/audit-logs?page=1&size=80', {}, adminToken)).data || {}
  const records2 = audit2.records || audit2.data?.records || []
  check('A-L5 审计含新增/更新/删除页面图', records2.some((r) => String(r.action || '').includes('新增页面图')) && records2.some((r) => String(r.action || '').includes('更新页面图')) && records2.some((r) => String(r.action || '').includes('删除页面图')))

  // ===== 截图：FAQ 类目 & 首页工厂图片 =====
  await goto('/admin/categories?type=FAQ')
  await page.waitForSelector('.cat-tab', { timeout: 20000 })
  await page.waitForFunction(() => Array.from(document.styleSheets).length >= 1 && (!document.fonts || document.fonts.status === 'loaded'), { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${OUT}/categories-faq-1440.png`, fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await waitPage(400)
  await page.screenshot({ path: `${OUT}/categories-faq-390.png`, fullPage: false })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await goto('/admin/categories?type=FACTORY')
  await page.waitForSelector('.cat-tab', { timeout: 20000 })
  await waitPage(600)
  await page.screenshot({ path: `${OUT}/company-categories-1440.png`, fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await waitPage(400)
  await page.screenshot({ path: `${OUT}/company-categories-390.png`, fullPage: false })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await goto('/admin/content/home?block=factory')
  await page.waitForSelector('.factory-manager', { timeout: 20000 })
  await waitPage(600)
  await page.screenshot({ path: `${OUT}/home-factory-images-1440.png`, fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await waitPage(400)
  await page.screenshot({ path: `${OUT}/home-factory-images-390.png`, fullPage: false })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await goto('/admin/page-config/company')
  await page.waitForSelector('.hero-row', { timeout: 20000 })
  await waitPage(700)
  await page.screenshot({ path: `${OUT}/company-config-1440.png`, fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await waitPage(400)
  await page.screenshot({ path: `${OUT}/company-config-390.png`, fullPage: false })
  await page.setViewportSize({ width: 1440, height: 1000 })

  check('A 无 JS 错误', jsErrors.length === 0, jsErrors.slice(0, 2).join(' | '))
} catch (e) {
  check('EXCEPTION', false, e.message.split('\n')[0])
} finally {
  try {
    // 删除页面图 & 类目
    for (const id of created.pageImageIds) await apiJson('/admin/company-page/images/' + id, { method: 'DELETE' }, adminToken)
    for (const id of created.categoryIds) await apiJson('/categories/' + id, { method: 'DELETE' }, adminToken)
    // 删除 FAQ 项与类目
    for (const id of created.faqItemIds) await apiJson('/admin/faq/items/' + id, { method: 'DELETE' }, adminToken)
    for (const id of created.faqCategoryIds) await apiJson('/admin/faq/categories/' + id, { method: 'DELETE' }, adminToken)
    // 删除临时工厂图片
    for (const id of created.factoryImageIds) await apiJson('/admin/factory-images/' + id, { method: 'DELETE' }, adminToken)
    // 恢复工厂图片快照
    for (const orig of Object.values(factorySnapshot)) {
      const curList = (await apiJson('/admin/factory-images', {}, adminToken)).data || []
      const cur = curList.find((i) => i.id === orig.id)
      if (!cur) continue
      if (Boolean(cur.showOnHome) !== Boolean(orig.showOnHome) || cur.caption !== orig.caption || cur.sort !== orig.sort || cur.imageUrl !== orig.imageUrl) {
        await apiJson('/admin/factory-images/' + orig.id, { method: 'PUT', body: JSON.stringify({ ...orig }) }, adminToken)
      }
    }
    // 恢复 Company 配置
    const restoreCfg = {}
    for (const key of COPY_KEYS) restoreCfg[key] = beforeConfig[key] ?? ''
    await apiJson('/admin/page-content/company', { method: 'PUT', body: JSON.stringify(restoreCfg) }, adminToken)
    await apiJson('/admin/company-page/hero', { method: 'PUT', body: JSON.stringify({ imageUrl: beforeHeroUrl || '' }) }, adminToken)
    // 恢复 hero 记录 enabled（若原为空则保持空）
    // 清理临时上传文件（hero / page image 上传）
    for (const url of [created.heroUploadedUrl]) {
      if (!url || !url.startsWith('/uploads/')) continue
      const fn = url.split('/').pop()
      for (const dir of ['L:/AI Project/international trade website/backend/uploads-dev', 'L:/AI Project/international trade website/backend/uploads-original-dev']) {
        const p = dir + '/' + fn
        try { if (existsSync(p)) unlinkSync(p) } catch {}
      }
    }
    // 删除临时用户/角色
    for (const id of created.userIds) await apiJson('/admin/users/' + id, { method: 'DELETE' }, adminToken)
    for (const id of created.roleIds) await apiJson('/admin/roles/' + id, { method: 'DELETE' }, adminToken)
    // 断言恢复
    const afterCfg = (await apiJson('/admin/page-content/company', {}, adminToken)).data || {}
    const cfgDrift = COPY_KEYS.filter((k) => (beforeConfig[k] ?? '') !== (afterCfg[k] ?? ''))
    check('快照恢复：Company 页配置 drift=0', cfgDrift.length === 0, cfgDrift.join(','))
    const afterPub = (await apiJson('/settings/public', {}, adminToken)).data || {}
    const pubDrift = COPY_KEYS.filter((k) => (beforeSettings[k] ?? '') !== (afterPub[k] ?? ''))
    check('快照恢复：公开接口 drift=0', pubDrift.length === 0, pubDrift.join(','))
    const afterPage = (await apiJson('/admin/company-page', {}, adminToken)).data || {}
    check('快照恢复：首图 drift=0', (afterPage.hero?.imageUrl || '') === (beforeHeroUrl || ''), `${afterPage.hero?.imageUrl} vs ${beforeHeroUrl}`)
    const afterFactoryImgs = (await apiJson('/admin/factory-images', {}, adminToken)).data || []
    check('快照恢复：无临时工厂图片残留', !afterFactoryImgs.some((i) => String(i.caption || '').startsWith('REQ52 Factory Img')))
    const afterForHome = (await apiJson('/factory-images/for-home')).data || []
    const beforeHomeIds = beforeFactoryImages.filter((i) => i.type === 'factory' && i.showOnHome !== false && i.enabled !== false).map((i) => i.id).sort((a, b) => a - b)
    check('快照恢复：首页工厂图片 showOnHome 恢复', JSON.stringify(afterForHome.map((i) => i.id).sort((a, b) => a - b)) === JSON.stringify(beforeHomeIds), `${afterForHome.length}/${beforeHomeIds.length}`)
    const afterFaqCats = (await apiJson('/admin/faq/categories', {}, adminToken)).data || []
    check('快照恢复：FAQ 类目无残留', !afterFaqCats.some((c) => String(c.name || '').includes(ts)))
    const afterFactoryCats = (await apiJson('/categories/admin/list/FACTORY', {}, adminToken)).data || []
    check('快照恢复：工厂页类目无残留', !afterFactoryCats.some((c) => String(c.nameEn || '').includes(ts)))
  } catch (e) {
    check('快照恢复流程', false, e.message.split('\n')[0])
  }
  await browser.close()
  console.log(`\n==== REQ-52 后台 Company页配置/类目/工厂图片/FAQ类目: ${pass}/${pass + fail} 通过 ====`)
  if (failures.length) console.log('失败：' + failures.join(' / '))
  if (fail > 0) process.exitCode = 1
}
