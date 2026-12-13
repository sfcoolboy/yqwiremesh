// 需求16 线上后端功能测试脚本（token 方式，不占用用户浏览器）
// 用法：node scripts/online-test/req16-api-test.mjs
// 覆盖：新闻正文图被识别为已使用、资料库删文档后图因新闻引用保留、删新闻后图变未使用可删、被引用图拒绝删除、审计日志
const BASE = 'https://www.yqwiremesh.com';
const results = [];

function log(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${name}${detail ? '  -- ' + detail : ''}`);
}

const auth = {};
async function api(method, path, body, isForm = false) {
  const headers = { ...auth };
  let payload;
  if (body !== undefined) {
    if (isForm) {
      payload = body;
    } else {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
  }
  const res = await fetch(BASE + path, { method, headers, body: payload });
  let data = null;
  try { data = await res.json(); } catch { /* ignore */ }
  return { status: res.status, data };
}

(async () => {
  const STAMP = Date.now().toString().slice(-8);
  const DOC_NAME = `REQ16-在线测试资料-${STAMP}.md`;
  const NEWS_TITLE = `REQ16 在线测试新闻 ${STAMP}`;
  const PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

  // 1. 登录获取 token
  const login = await api('POST', '/api/auth/login', { username: 'admin', password: 'admin123' });
  if (login.status !== 200 || !login.data?.token) {
    log('登录获取token', false, JSON.stringify(login));
    process.exit(1);
  }
  auth.Authorization = 'Bearer ' + login.data.token;
  log('登录获取token', true);

  // 2. 上传测试图（返回 url 带 uuid 前缀，用返回 url 精确匹配）
  const blob = new Blob([Buffer.from(PNG_B64, 'base64')], { type: 'image/png' });
  const form = new FormData();
  form.append('file', blob, `req16-online-${STAMP}.png`);
  const up = await api('POST', '/api/admin/uploads/image', form, true);
  log('上传测试图片', up.status === 200 && !!up.data?.url, JSON.stringify(up.data));
  const imageUrl = up.data?.url;

  // 3. 创建新闻，正文以 <img> 引用该图（news-content 引用，需求16核心）
  const newsContent = `<p>需求16 在线测试新闻正文。</p><img src="${imageUrl}" alt="测试" />`;
  const news = await api('POST', '/api/news', { title: NEWS_TITLE, content: newsContent, category: 'company', deleted: false });
  log('创建新闻成功', news.status === 200 && !!news.data?.id, JSON.stringify(news.data));
  const newsId = news.data?.id;

  // 4. 创建资料库文档，同样引用该图（docs 引用）
  const doc = await api('POST', '/api/admin/docs', {
    fileName: DOC_NAME,
    content: `# 在线测试文档\n\n![测试图片](images/test-${STAMP}.png)\n`,
    images: [{ originalPath: `images/test-${STAMP}.png`, url: imageUrl }],
  });
  log('上传资料成功', doc.status === 200 && !!doc.data?.id, JSON.stringify(doc.data));
  const docId = doc.data?.id;

  // 5. 所有图片：该图应被识别为已使用，含新闻正文 + 资料库两类引用
  const all = await api('GET', '/api/admin/factory-images/all');
  const item = (all.data || []).find((img) => img.url === imageUrl);
  log('图片进入所有图片', !!item);
  log('图片标记为已使用', !!item && item.used === true);
  const refCats = (item?.references || []).map((r) => r.category);
  log('引用含新闻正文(news-content)', refCats.includes('news-content'), JSON.stringify(refCats));
  log('引用含资料库(docs)', refCats.includes('docs'), JSON.stringify(refCats));

  // 6. 删除资料库文档：图因被新闻正文引用而保留
  const delDoc = await api('DELETE', `/api/admin/docs/${docId}`);
  log('删除资料成功', delDoc.status === 200, JSON.stringify(delDoc.data));
  const allAfterDoc = await api('GET', '/api/admin/factory-images/all');
  const itemAfterDoc = (allAfterDoc.data || []).find((img) => img.url === imageUrl);
  log('删资料后图片仍在且仍被引用', !!itemAfterDoc && itemAfterDoc.used === true);
  const refCatsAfterDoc = (itemAfterDoc?.references || []).map((r) => r.category);
  log('删资料后仅剩新闻正文引用', refCatsAfterDoc.includes('news-content') && !refCatsAfterDoc.includes('docs'), JSON.stringify(refCatsAfterDoc));

  // 7. 新闻仍引用该图时，图片管理删除应被拒绝
  const refuseDel = await api('DELETE', `/api/admin/uploads/unused?url=${encodeURIComponent(imageUrl)}`);
  log('被引用图拒绝删除', refuseDel.status === 400, String(refuseDel.status));

  // 8. 删除新闻：图失去唯一引用，变为未使用
  const delNews = await api('DELETE', `/api/news/${newsId}`);
  log('删除新闻成功', delNews.status === 200, String(delNews.status));
  const allAfterNews = await api('GET', '/api/admin/factory-images/all');
  const itemAfterNews = (allAfterNews.data || []).find((img) => img.url === imageUrl);
  log('删新闻后图片变为未使用', !!itemAfterNews && itemAfterNews.used === false);

  // 9. 图已无引用，图片管理删除应成功
  const delOk = await api('DELETE', `/api/admin/uploads/unused?url=${encodeURIComponent(imageUrl)}`);
  log('未使用图删除成功', delOk.status === 200, JSON.stringify(delOk.data));
  const allAfterDel = await api('GET', '/api/admin/factory-images/all');
  log('删除后图片从所有图片移除', !(allAfterDel.data || []).some((img) => img.url === imageUrl));

  // 10. 审计日志核对
  const auditDoc = await api('GET', '/api/admin/audit-logs?page=1&size=20&action=删除资料');
  log('审计日志记录删除资料', (auditDoc.data?.records || []).some((r) => r.action === '删除资料'));
  const auditNews = await api('GET', '/api/admin/audit-logs?page=1&size=20&action=删除新闻');
  log('审计日志记录删除新闻', (auditNews.data?.records || []).some((r) => r.action === '删除新闻'));
  const auditImg = await api('GET', '/api/admin/audit-logs?page=1&size=20&action=删除图片');
  log('审计日志记录删除图片', (auditImg.data?.records || []).some((r) => r.action === '删除图片'));

  const passed = results.filter((r) => r.ok).length;
  console.log(`\n==== 汇总: ${passed}/${results.length} 通过 ====`);
  process.exitCode = passed === results.length ? 0 : 1;
})().catch((e) => {
  console.error('测试异常：', e);
  process.exit(1);
});
