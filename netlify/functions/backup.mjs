// نسخ احتياطية تلقائية: الموقع (عند دخول مسؤول) يرفع نسخة مضغوطة كل أسبوع، وتنحفظ في Netlify Blobs.
// كل العمليات تتطلب رمز دخول مسؤول Google (اللي يقدر يقرأ قائمة access كاملة في Firestore).
import { getStore } from "@netlify/blobs";
const PID = "eslah-isa-town", KEEP = 12, PART_MAX = 4.5 * 1024 * 1024;
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const store = () => getStore({ name: "backups", consistency: "strong" });
const bearer = (req) => (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
const okId = (s) => /^[0-9TZ:.\-]{10,40}$/.test(String(s || ""));
async function isAdmin(token) {
  if (!token || token.length > 4000) return false;
  try {
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PID}/databases/(default)/documents/access?pageSize=1&mask.fieldPaths=sid`, { headers: { Authorization: "Bearer " + token } });
    return r.status === 200;
  } catch { return false }
}
async function list(st) {
  const { blobs } = await st.list({ prefix: "m/" });
  const out = [];
  for (const b of blobs) { const m = await st.get(b.key, { type: "json" }); if (m) out.push(m) }
  return out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
}
async function drop(st, m) { for (let i = 0; i < (m.n || 0); i++) await st.delete(`b/${m.id}/${i}`); await st.delete(`m/${m.id}`) }

export default async (req) => {
  const url = new URL(req.url), op = url.searchParams.get("op"), id = url.searchParams.get("id");
  if (!(await isAdmin(bearer(req)))) return json({ error: "auth" }, 401);
  const st = store();
  if (req.method === "GET" && op === "list") return json({ list: await list(st) });
  if (req.method === "GET" && op === "part") {
    const i = +url.searchParams.get("i");
    if (!okId(id) || !(i >= 0 && i < 100)) return json({ error: "bad" }, 400);
    const b = await st.get(`b/${id}/${i}`, { type: "arrayBuffer" });
    return b ? new Response(b, { headers: { "content-type": "application/octet-stream", "cache-control": "no-store" } }) : json({ error: "gone" }, 404);
  }
  if (req.method === "POST" && op === "put") {
    const i = +url.searchParams.get("i"), n = +url.searchParams.get("n");
    if (!okId(id) || !(n >= 1 && n <= 40) || !(i >= 0 && i < n)) return json({ error: "bad" }, 400);
    const body = await req.arrayBuffer();
    if (!body.byteLength || body.byteLength > PART_MAX) return json({ error: "size" }, 413);
    await st.set(`b/${id}/${i}`, body);
    if (i === n - 1) {
      const meta = { id, at: new Date().toISOString(), n, size: +url.searchParams.get("size") || 0, auto: url.searchParams.get("auto") === "1", by: String(url.searchParams.get("by") || "").slice(0, 80), counts: String(url.searchParams.get("counts") || "").slice(0, 300) };
      await st.setJSON(`m/${id}`, meta);
      const all = await list(st);
      for (const m of all.slice(KEEP)) await drop(st, m);
      return json({ ok: true, meta });
    }
    return json({ ok: true });
  }
  if (req.method === "POST" && op === "del") { if (!okId(id)) return json({ error: "bad" }, 400); const m = await st.get(`m/${id}`, { type: "json" }); if (m) await drop(st, m); return json({ ok: true }) }
  return json({ error: "op" }, 400);
};
export const config = { path: "/api/backup" };
