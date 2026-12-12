/* صور فواتير المالية: تنحفظ في Netlify Blobs برقم عشوائي طويل */
import { getStore } from "@netlify/blobs";
import { json, bearer, verifyFin } from "../lib/fin-core.mjs";
const store = () => getStore({ name: "finfiles", consistency: "strong" });
const okId = (s) => /^[a-f0-9]{32}$/.test(String(s || ""));

export default async (req) => {
  const u = new URL(req.url), id = u.searchParams.get("id");
  if (req.method === "GET") {
    if (!okId(id)) return new Response("not found", { status: 404 });
    const r = await store().getWithMetadata(id, { type: "arrayBuffer" });
    if (!r || !r.data) return new Response("not found", { status: 404 });
    return new Response(r.data, { headers: { "content-type": (r.metadata && r.metadata.type) || "image/jpeg", "cache-control": "private, max-age=31536000, immutable" } });
  }
  if (req.method !== "POST") return json({ error: "method" }, 405);
  if (!(await verifyFin(bearer(req)))) return json({ error: "unauthorized" }, 401);
  if (u.searchParams.get("op") === "del") { if (okId(id)) await store().delete(id); return json({ ok: true }) }
  const type = (req.headers.get("content-type") || "image/jpeg").split(";")[0];
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(type)) return json({ error: "type" }, 415);
  const buf = await req.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > 4 * 1024 * 1024) return json({ error: "size" }, 413);
  const nid = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
  await store().set(nid, buf, { metadata: { type, at: new Date().toISOString() } });
  return json({ id: nid });
};
export const config = { path: "/api/fin-file" };
