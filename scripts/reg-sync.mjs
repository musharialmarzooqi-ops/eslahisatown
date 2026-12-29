// يدخل منصة المعلم (واحات القرآن) بمتصفح حقيقي ويقرأ قائمة الطلاب وأرقام التواصل ثم يرسلها للموقع.
// الأسرار تجي من متغيرات البيئة (أسرار GitHub): REG_CPR, REG_PASS, REG_KEY — ما تنكتب بالكود.
import { chromium } from "playwright";
const { REG_CPR, REG_PASS, REG_KEY } = process.env;
const SITE = process.env.SITE || "https://eslahisatown.netlify.app", PLAT = "https://teacher.wahatalquran.org";
if (!REG_CPR || !REG_PASS || !REG_KEY) { console.error("missing secrets"); process.exit(2) }
const b = await chromium.launch();
const ctx = await b.newContext({ locale: "ar", viewport: { width: 1200, height: 900 } });
const pg = await ctx.newPage();
try {
  await pg.goto(PLAT + "/login", { waitUntil: "load", timeout: 60000 });
  console.log("login page:", pg.url());
  await pg.fill("#username", REG_CPR); await pg.fill("#password", REG_PASS);
  await pg.click("#bttnSmt");
  await pg.waitForURL(/\/main/, { timeout: 30000 }).catch(() => {});
  if (!/\/main/.test(pg.url())) { console.error("login failed at", pg.url(), (await pg.innerText("body").catch(() => "")).replace(/\s+/g, " ").slice(0, 200)); process.exit(3) }
  console.log("logged in");
  await pg.goto(PLAT + "/table", { waitUntil: "load" });
  const rows = await pg.$$eval("#datatable tbody tr", (trs) => trs.map((tr) => {
    const c = [...tr.cells].map((x) => x.innerText.trim()), a = tr.querySelector("a.studentContact"); if (!a) return null;
    const m = String(a.dataset.smob || "").split("-");
    return { id: a.dataset.id || "", name: a.dataset.name || c[1], grade: a.dataset.class || c[2], teacher: c[7] || "", center: c[8] || "", branch: c[9] || "", section: c[10] || "", stu: m[0] || "", g1: m[1] || "", g2: m[2] || "" };
  }).filter(Boolean));
  const hasTable = !!(await pg.$("#datatable"));
  console.log("students:", rows.length, "table:", hasTable);
  await pg.goto(PLAT + "/gov", { waitUntil: "load" });
  const gov = await pg.$$eval("#datatable tbody tr a.gov-id", (as) => Object.fromEntries(as.map((a) => [a.dataset.id, a.dataset.gov])));
  for (const r of rows) r.gov = gov[r.id] || "";
  if (!rows.length && !hasTable) { console.error("no table"); process.exit(4) }
  const m = (await pg.innerText("body").catch(() => "")).match(/الفصل[^\n]{0,50}/);
  const r = await fetch(SITE + "/api/reg", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op: "ingest", key: REG_KEY, rows, label: m ? m[0] : "" }) });
  console.log("site:", r.status, await r.text());
  if (!r.ok) process.exit(5);
} finally { await b.close() }
