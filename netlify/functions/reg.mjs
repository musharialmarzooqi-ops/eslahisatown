// ربط تسجيل «واحات القرآن»: مهمة GitHub اليومية (متصفح حقيقي) ترسل قائمة الطلاب هنا، والموقع يقرأها.
// مفتاح الإرسال ما هو مكتوب هنا: نخزّن بصمته (SHA-256) فقط، والمفتاح نفسه سر في GitHub.
import { getStore } from "@netlify/blobs";
import { verifyToken } from "../lib/push-core.mjs";
import { createHash } from "node:crypto";

const KEY_SHA256 = "a6478decf95e038501778182a648455761ed4e249ce60cf0735a28e59847e6d8";
const store = () => getStore({ name: "reg", consistency: "strong" });
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const clip = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
async function load() { // يقبل الشكل القديم (قائمة وحدة) ويحوّله للقطات
  const d = (await store().get("data", { type: "json" })) || {};
  if (Array.isArray(d.snaps)) return d;
  if (Array.isArray(d.rows) && d.rows.length) return { snaps: [{ from: new Date(d.at || Date.now()).toISOString().slice(0, 10), at: d.at || Date.now(), label: d.label || "", sig: d.rows.map((r) => r.name + "|" + r.grade).sort().join("\n"), rows: d.rows }] };
  return { snaps: [] };
}
const ph = (v) => String(v ?? "").replace(/\D/g, "").slice(-8);

export default async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let b; try { b = JSON.parse(await req.text()) } catch { return json({ error: "bad" }, 400) }
  if (b.op === "ingest") {
    if (createHash("sha256").update(String(b.key || "")).digest("hex") !== KEY_SHA256) return json({ error: "key" }, 401);
    if (!Array.isArray(b.rows)) return json({ error: "bad" }, 400);
    const rows = b.rows.slice(0, 5000).map((r) => ({
      id: clip(r.id, 20), name: clip(r.name, 120), grade: clip(r.grade, 60), center: clip(r.center, 80), branch: clip(r.branch, 60), section: clip(r.section, 40),
      teacher: clip(r.teacher, 120), gov: clip(r.gov, 20), stu: ph(r.stu), g1: ph(r.g1), g2: ph(r.g2),
    })).filter((r) => r.name);
    // التسجيل يتصفّر كل فصل: نحفظ لقطة جديدة كل ما تغيّرت القائمة (حتى لو صارت فاضية) ونحدّث وقت آخر مشاهدة لو ما تغيّرت
    const d = await load(), today = new Date().toISOString().slice(0, 10), sig = rows.map((r) => r.name + "|" + r.grade).sort().join("\n");
    const last = d.snaps[d.snaps.length - 1];
    if (last && last.sig === sig) { last.at = Date.now(); last.label = clip(b.label, 120) || last.label }
    else d.snaps.push({ from: today, at: Date.now(), label: clip(b.label, 120), sig, rows });
    d.snaps = d.snaps.slice(-60);
    await store().setJSON("data", d);
    return json({ ok: true, n: rows.length, snaps: d.snaps.length });
  }
  if (b.op === "get") {
    if (!(await verifyToken(b.token))) return json({ error: "auth" }, 401);
    const d = await load();
    return json({ snaps: d.snaps.map(({ sig, ...x }) => x) });
  }
  return json({ error: "op" }, 400);
};
export const config = { path: "/api/reg" };
