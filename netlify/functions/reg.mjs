// ربط تسجيل «واحات القرآن»: مهمة GitHub اليومية (متصفح حقيقي) ترسل قائمة الطلاب هنا، والموقع يقرأها.
// مفتاح الإرسال ما هو مكتوب هنا: نخزّن بصمته (SHA-256) فقط، والمفتاح نفسه سر في GitHub.
import { getStore } from "@netlify/blobs";
import { verifyToken } from "../lib/push-core.mjs";
import { createHash } from "node:crypto";

const KEY_SHA256 = "a6478decf95e038501778182a648455761ed4e249ce60cf0735a28e59847e6d8";
const store = () => getStore({ name: "reg", consistency: "strong" });
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const clip = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const ph = (v) => String(v ?? "").replace(/\D/g, "").slice(-8);

export default async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let b; try { b = JSON.parse(await req.text()) } catch { return json({ error: "bad" }, 400) }
  if (b.op === "ingest") {
    if (createHash("sha256").update(String(b.key || "")).digest("hex") !== KEY_SHA256) return json({ error: "key" }, 401);
    const rows = (Array.isArray(b.rows) ? b.rows : []).slice(0, 5000).map((r) => ({
      id: clip(r.id, 20), name: clip(r.name, 120), grade: clip(r.grade, 60), center: clip(r.center, 80), branch: clip(r.branch, 60), section: clip(r.section, 40),
      teacher: clip(r.teacher, 120), gov: clip(r.gov, 20), stu: ph(r.stu), g1: ph(r.g1), g2: ph(r.g2),
    })).filter((r) => r.name);
    if (!rows.length) return json({ error: "empty" }, 400);
    await store().setJSON("data", { rows, label: clip(b.label, 120), at: Date.now() });
    return json({ ok: true, n: rows.length });
  }
  if (b.op === "get") {
    if (!(await verifyToken(b.token))) return json({ error: "auth" }, 401);
    return json((await store().get("data", { type: "json" })) || { rows: [], at: 0 });
  }
  return json({ error: "op" }, 400);
};
export const config = { path: "/api/reg" };
