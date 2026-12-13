// 需求14 线上后端功能测试脚本（token 方式，不占用用户浏览器）
// 覆盖：登录、水印配置读取、全局配置保存、模块级配置保存、上传带水印、审计日志、测试数据清理
const BASE = 'https://www.yqwiremesh.com';
// 1x1 红色 PNG，足够验证上传链路
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

let pass = 0;
let fail = 0;
const results = [];
function log(name, ok, extra = '') {
  if (ok) { pass++; results.push(`PASS ${name}`); }
  else { fail++; results.push(`FAIL ${name} ${extra}`); }
  console.log((ok ? 'PASS' : 'FAIL') + ' | ' + name + (extra ? ' | ' + extra : ''));
}

async function api(method, path, body, auth, isForm = false) {
  const headers = {};
  if (auth) headers.Authorization = 'Bearer ' + auth;
  let payload;
  if (isForm) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(BASE + path, { method, headers, body: payload });
  let data = null;
  try { data = await res.json(); } catch { /* 非 JSON 响应 */ }
  return { status: res.status, data };
}

async function main() {
  // 1. 登录获取 token
  const login = await api('POST', '/api/auth/login', { username: 'admin', password: 'admin123' });
  if (login.status !== 200 || !login.data?.token) {
    log('登录获取token', false, JSON.stringify(login).slice(0, 200));
    console.log(`==== 汇总: ${pass}/${pass + fail + 1} 通过 ====`);
    return;
  }
  const auth = login.data.token;
  log('登录获取token', true);

  // 2. 读取水印配置：全局 + 模块结构完整
  const cfg = await api('GET', '/api/admin/watermark/config', undefined, auth);
  const cfgOk = cfg.status === 200
    && cfg.data?.global
    && Array.isArray(cfg.data?.modules) && cfg.data.modules.length >= 7;
  log('读取水印配置(global+模块)', cfgOk, JSON.stringify(cfg.data).slice(0, 200));
  const g = cfg.data?.global || {};
  log('全局配置字段齐全', ['text', 'color', 'opacity', 'fontScale', 'mode', 'angle', 'spacing', 'enabled']
    .every(k => k in g), JSON.stringify(g).slice(0, 150));

  // 3. 保存全局配置并回读验证
  const globalSave = await api('PUT', '/api/admin/watermark/config/global', {
    text: 'YQ Wire Mesh', color: '#000000', opacity: 0.2, fontScale: 0.05,
    mode: 'tile', angle: -30, spacing: 3, enabled: true,
  }, auth);
  const cfg2 = await api('GET', '/api/admin/watermark/config', undefined, auth);
  const g2 = cfg2.data?.global || {};
  log('保存全局配置', globalSave.status === 200, JSON.stringify(globalSave).slice(0, 150));
  log('全局配置回读一致',
    Number(g2.opacity) === 0.2 && g2.mode === 'tile' && g2.enabled === true,
    JSON.stringify(g2).slice(0, 150));

  // 4. 保存模块级配置（product）并回读验证
  const moduleSave = await api('PUT', '/api/admin/watermark/config/product', {
    text: 'ProductTest', color: '#000000', opacity: 0.2, fontScale: 0.05,
    mode: 'center', angle: 0, spacing: 3, enabled: true,
  }, auth);
  const cfg3 = await api('GET', '/api/admin/watermark/config', undefined, auth);
  const productCfg = (cfg3.data?.modules || []).find(m => m.moduleCode === 'product');
  log('保存模块级配置(product)', moduleSave.status === 200, JSON.stringify(moduleSave).slice(0, 150));
  log('模块级配置回读一致',
    productCfg?.config?.text === 'ProductTest' && productCfg?.config?.mode === 'center',
    JSON.stringify(productCfg).slice(0, 150));

  // 5. 上传带 module 的图片，校验返回 url 且可访问
  const form1 = new FormData();
  form1.append('file', new Blob([PNG], { type: 'image/png' }), 'req14-test.png');
  form1.append('module', 'product');
  const up1 = await api('POST', '/api/admin/uploads/image', form1, auth, true);
  const url1 = up1.data?.url;
  log('上传图片(module=product)', up1.status === 200 && !!url1, JSON.stringify(up1).slice(0, 150));
  if (url1) {
    const img1 = await fetch(BASE + url1);
    const ctype1 = img1.headers.get('content-type') || '';
    log('带水印图可访问', img1.status === 200 && ctype1.startsWith('image/'), `${img1.status} ${ctype1}`);
  } else {
    log('带水印图可访问', false, '无 url');
  }

  // 6. 上传无 module 图片（走全局配置），校验可访问
  const form2 = new FormData();
  form2.append('file', new Blob([PNG], { type: 'image/png' }), 'req14-test2.png');
  const up2 = await api('POST', '/api/admin/uploads/image', form2, auth, true);
  const url2 = up2.data?.url;
  log('上传图片(无module,走全局)', up2.status === 200 && !!url2, JSON.stringify(up2).slice(0, 150));
  if (url2) {
    const img2 = await fetch(BASE + url2);
    log('全局水印图可访问', img2.status === 200, String(img2.status));
  } else {
    log('全局水印图可访问', false, '无 url');
  }

  // 7. 清理测试图片（未被引用，走 unused 删除，同步删原图目录）
  if (url1) {
    const del1 = await api('DELETE', '/api/admin/uploads/unused?url=' + encodeURIComponent(url1), undefined, auth);
    log('清理测试图1', del1.status === 200, String(del1.status));
  }
  if (url2) {
    const del2 = await api('DELETE', '/api/admin/uploads/unused?url=' + encodeURIComponent(url2), undefined, auth);
    log('清理测试图2', del2.status === 200, String(del2.status));
  }

  // 8. 恢复默认配置，不留脏数据
  await api('PUT', '/api/admin/watermark/config/global', {
    text: 'YQ Wire Mesh', color: '#000000', opacity: 0.1, fontScale: 0.05,
    mode: 'tile', angle: -30, spacing: 3, enabled: true,
  }, auth);
  await api('PUT', '/api/admin/watermark/config/product', {
    text: 'YQ Wire Mesh', color: '#000000', opacity: 0.1, fontScale: 0.05,
    mode: 'tile', angle: -30, spacing: 3, enabled: true,
  }, auth);
  const cfg4 = await api('GET', '/api/admin/watermark/config', undefined, auth);
  const productCfg2 = (cfg4.data?.modules || []).find(m => m.moduleCode === 'product');
  log('恢复默认配置', Number(cfg4.data?.global?.opacity) === 0.1 && productCfg2?.config?.mode === 'tile',
    JSON.stringify({ g: cfg4.data?.global, p: productCfg2 }).slice(0, 150));

  // 9. 审计日志包含水印设置记录
  const logs = await api('GET', '/api/admin/audit-logs?page=1&size=50&username=admin', undefined, auth);
  const logList = logs.data?.records || logs.data?.list || logs.data || [];
  const hasWmLog = Array.isArray(logList) && logList.some(
    item => JSON.stringify(item).includes('水印设置')
  );
  log('审计日志含水印设置', hasWmLog, JSON.stringify(logs.data).slice(0, 150));

  console.log(`==== 汇总: ${pass}/${pass + fail} 通过 ====`);
  process.exit(fail === 0 ? 0 : 1);
}

main().catch(e => { console.error('脚本异常', e); process.exit(2); });
