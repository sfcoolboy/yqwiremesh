import { createRequire } from "node:module";

const require = createRequire("D:/Program Files/codex-tools/playwright/package.json");
const { chromium } = require("playwright");

const BASE = "https://www.yqwiremesh.com";
let pass = 0, fail = 0;
function check(name, ok, detail = "") {
  if (ok) { pass++; console.log("PASS", name); }
  else { fail++; console.log("FAIL", name, detail); }
}

async function main() {
  // 1. 通过 API 获取线上 token
  const loginRes = await fetch(BASE + "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "admin", password: "admin123" }),
  });
  if (!loginRes.ok) { console.error("登录失败 HTTP", loginRes.status); process.exit(1); }
  const { token, user, role } = await loginRes.json();
  console.log("token 获取成功, len=" + token.length);

  const browser = await chromium.launch({
    executablePath: "D:/Program Files/ms-playwright/chromium-1255/chrome-win64/chrome.exe",
    headless: true,
    args: ["--proxy-server=direct://", "--proxy-bypass-list=*"],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    // 2. 注入 token 后访问管理后台
    await page.goto(BASE + "/admin/login", { waitUntil: "domcontentloaded" });
    await page.evaluate((data) => {
      localStorage.setItem("yqmetals_token", data.t);
      localStorage.setItem("yqmetals_user", JSON.stringify(data.u));
      localStorage.setItem("yqmetals_role", data.r);
    }, { t: token, u: user, r: role });
    await page.goto(BASE + "/admin/products", { waitUntil: "networkidle" });

    // 3. 产品添加弹窗按钮右对齐
    await page.locator("button", { hasText: "+ 添加产品" }).first().click();
    await page.waitForTimeout(800);
    const actionsStyle = await page.locator(".form-modal .modal-footer .actions").first().evaluate((el) => getComputedStyle(el).justifyContent);
    check("线上-产品添加弹窗按钮区右对齐", ["flex-end", "flow-end"].includes(actionsStyle), "got " + actionsStyle);
    await page.locator(".form-modal .btn-cancel").first().click();
    await page.waitForTimeout(400);

    // 4. 产品删除弹窗（ConfirmDialog 样式）
    const delBtn = page.locator("button.btn-del").first();
    if (await delBtn.count()) {
      await delBtn.click();
      await page.waitForTimeout(800);
      const headerBg = await page.locator(".confirm-header").first().evaluate((el) => getComputedStyle(el).backgroundImage);
      check("线上-删除弹窗标题头渐变", headerBg.includes("gradient"), "got " + headerBg);
      const footerBorder = await page.locator(".confirm-footer").first().evaluate((el) => getComputedStyle(el).borderTopColor);
      check("线上-删除弹窗底部绿线", footerBorder === "rgb(238, 243, 238)", "got " + footerBorder);
      const ca = await page.locator(".confirm-dialog .confirm-actions").first().evaluate((el) => getComputedStyle(el).justifyContent);
      check("线上-删除弹窗按钮区右对齐", ["flex-end", "flow-end"].includes(ca), "got " + ca);
      await page.locator(".confirm-dialog .btn-cancel").first().click();
      await page.waitForTimeout(400);
    } else {
      check("线上-删除弹窗验证", false, "无产品行");
    }

    // 5. 类目删除走 ConfirmDialog
    await page.goto(BASE + "/admin/categories", { waitUntil: "networkidle" });
    const catDel = page.locator("button.btn-del").first();
    if (await catDel.count()) {
      await catDel.click();
      await page.waitForTimeout(800);
      const visible = await page.locator(".confirm-dialog").first().isVisible();
      check("线上-类目删除走 ConfirmDialog", visible, "无 .confirm-dialog");
      const hb = await page.locator(".confirm-header").first().evaluate((el) => getComputedStyle(el).backgroundImage);
      check("线上-类目删除弹窗标题头渐变", hb.includes("gradient"), "got " + hb);
      await page.locator(".confirm-dialog .btn-cancel").first().click();
    } else {
      check("线上-类目删除走 ConfirmDialog", false, "无类目行");
    }

    console.log(`\n==== 汇总: ${pass}/${pass + fail} 通过 ====`);
    if (fail > 0) process.exitCode = 1;
  } finally {
    await browser.close();
  }
}

main().catch((e) => { console.error("ERR:", e); process.exit(1); });
