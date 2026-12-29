// ربط التسجيل بمنصة «واحات القرآن»: زر بالمفضلة يرسل جدول المسجلين من جوال المسؤول (وهو داخل بحسابه).
// الرمز هنا خاص بالاستقبال فقط (يكتب قائمة المسجلين، ما يقرأ شي ولا يدخل أي حساب).
// التوليد والقراءة بصلاحية Firebase: الإداري يولّد الرمز، والعاملون يقرؤون القائمة.
import { getStore } from "@netlify/blobs";
import { verifyToken, PID } from "../lib/push-core.mjs";

const store = () => getStore({ name: "reg", consistency: "strong" });
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type", "access-control-allow-methods": "POST, OPTIONS" };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...CORS } });
const rnd = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, "0")).join("");
const clip = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);

// access/<أي uid> يقرأه الإداري بس (قواعد Firestore) — يثبت إن الرمز لإداري
async function verifyAdmin(token) {
  if (!token || token.length > 4000) return false;
  try {
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PID}/databases/(default)/documents/access/_admin_probe?mask.fieldPaths=x`, { headers: { Authorization: "Bearer " + token } });
    return r.status === 200 || r.status === 404;
  } catch { return false }
}
const getToken = async (mk) => { let t = await store().get("token", { type: "json" }); if (!t?.k && mk) { t = { k: rnd(), at: Date.now() }; await store().setJSON("token", t) } return t?.k || "" };

export default async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let b; try { b = JSON.parse(await req.text()) } catch { return json({ error: "bad" }, 400) }
  if (b.op === "ingest") {
    const k = await getToken(false);
    if (!k || String(b.key || "") !== k) return json({ error: "key" }, 401);
    const rows = (Array.isArray(b.rows) ? b.rows : []).slice(0, 5000).map((r) => ({ name: clip(r.name, 120), grade: clip(r.grade, 60), center: clip(r.center, 80) })).filter((r) => r.name);
    if (!rows.length) return json({ error: "empty" }, 400);
    await store().setJSON("data", { rows, label: clip(b.label, 120), at: Date.now() });
    return json({ ok: true, n: rows.length });
  }
  if (b.op === "token" || b.op === "rotate") {
    if (!(await verifyAdmin(b.token))) return json({ error: "auth" }, 401);
    if (b.op === "rotate") await store().delete("token");
    return json({ key: await getToken(true) });
  }
  if (b.op === "get") {
    if (!(await verifyToken(b.token))) return json({ error: "auth" }, 401);
    return json((await store().get("data", { type: "json" })) || { rows: [], at: 0 });
  }
  if (b.op === "paste") { // بديل: لصق الجدول يدويًا (إداري)
    if (!(await verifyAdmin(b.token))) return json({ error: "auth" }, 401);
    const rows = (Array.isArray(b.rows) ? b.rows : []).slice(0, 5000).map((r) => ({ name: clip(r.name, 120), grade: clip(r.grade, 60), center: clip(r.center, 80) })).filter((r) => r.name);
    if (!rows.length) return json({ error: "empty" }, 400);
    await store().setJSON("data", { rows, label: clip(b.label, 120), at: Date.now() });
    return json({ ok: true, n: rows.length });
  }
  return json({ error: "op" }, 400);
};
export const config = { path: "/api/reg" };
