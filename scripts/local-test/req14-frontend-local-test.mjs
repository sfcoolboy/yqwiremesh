import { createRequire } from 'module';
import { mkdirSync } from 'fs';

const require = createRequire('D:/Program Files/codex-tools/playwright/');
const { chromium } = require('playwright');

const BASE = 'http://localhost:5173';
const OUT = 'L:/AI Project/international trade website/scripts/local-test';
mkdirSync(OUT, { recursive: true });

let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; console.log(`PASS | ${name}`); } else { fail++; console.log(`FAIL | ${name}`); } };

const browser = await chromium.launch({
  args: ['--proxy-server=direct://', '--proxy-bypass-list=*'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('console', (m) => { if (m.type() === 'error') console.log('  [page error]', m.text()); });

try {
  // 1. 登录
  await page.goto(`${BASE}/admin/login`, { waitUntil: 'networkidle' });
  await page.fill('input[placeholder="请输入用户名"]', 'admin');
  await page.fill('input[placeholder="请输入密码"]', 'admin123');
  await page.click('button.btn-login');
  await page.waitForURL(/\/admin\/(?!login)/, { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(800);
  ok('登录成功并跳转后台', !page.url().includes('/admin/login'));

  // 2. 进入图片管理
  await page.goto(`${BASE}/admin/image-manager`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  ok('图片管理页加载', await page.locator('text=水印设置').count() > 0);

  // 3. 打开水印设置弹窗
  await page.click('button.btn-wm');
  await page.waitForTimeout(800);
  const modalVisible = await page.locator('.watermark-modal').count() > 0;
  ok('水印设置弹窗打开', modalVisible);
  await page.screenshot({ path: `${OUT}/req14-wm-modal-global.png`, fullPage: true });

  // 4. 全局设置字段存在
  ok('全局设置-水印文字字段', await page.locator('.watermark-modal input[placeholder="如 YQ Wire Mesh"]').count() > 0);
  ok('全局设置-透明度滑块', await page.locator('.watermark-modal input[type=range]').count() >= 3);
  ok('全局设置-排列模式', await page.locator('.watermark-modal select').count() >= 1);

  // 5. 保存全局配置（改文字）
  await page.fill('.watermark-modal input[placeholder="如 YQ Wire Mesh"]', 'Yuanquan WM Local');
  await page.click('.watermark-modal .btn-save');
  await page.waitForTimeout(1000);
  const stillOpen = await page.locator('.watermark-modal').count() > 0;
  ok('保存全局配置后弹窗仍在(可继续操作)', stillOpen);

  // 6. 切换到按模块设置
  await page.click('.watermark-modal button:has-text("按模块设置")');
  await page.waitForTimeout(600);
  const moduleCards = await page.locator('.wm-module-card').count();
  ok('按模块设置-7个模块卡片', moduleCards === 7);
  await page.screenshot({ path: `${OUT}/req14-wm-modal-modules.png`, fullPage: true });

  // 7. 保存一个模块配置
  const firstCard = page.locator('.wm-module-card').first();
  await firstCard.locator('.btn-save').click();
  await page.waitForTimeout(1000);
  ok('保存模块配置成功(无报错)', (await page.locator('.watermark-modal').count()) > 0);

  // 8. 关闭弹窗
  await page.click('.watermark-modal .btn-cancel');
  await page.waitForTimeout(400);
  ok('关闭水印弹窗', (await page.locator('.watermark-modal').count()) === 0);

  // 9. 重新打开确认保存的值已回显
  await page.click('button.btn-wm');
  await page.waitForTimeout(800);
  const textVal = await page.locator('.watermark-modal input[placeholder="如 YQ Wire Mesh"]').inputValue().catch(() => '');
  ok('重新打开-全局文字已回显', textVal === 'Yuanquan WM Local');
  await page.screenshot({ path: `${OUT}/req14-wm-modal-reopen.png`, fullPage: true });
} catch (e) {
  fail++;
  console.log('FAIL | 异常: ' + e.message);
  await page.screenshot({ path: `${OUT}/req14-wm-error.png`, fullPage: true }).catch(() => {});
} finally {
  await browser.close();
}

console.log(`==== 汇总: ${pass}/${pass + fail} 通过 ====`);
process.exit(fail === 0 ? 0 : 1);
