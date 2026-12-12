/* الذكاء الاصطناعي لموقع المالية عبر Netlify AI Gateway (بدون مفاتيح: Netlify يعطي الصلاحية ويخصم من رصيد الاشتراك) */
import Anthropic from "@anthropic-ai/sdk";
import { getStore } from "@netlify/blobs";
import { json, bearer, verifyFin } from "../lib/fin-core.mjs";

const DAILY_LIMIT = 150; // حد يومي حتى ما يخلص رصيد Netlify
const MODELS = { fast: ["claude-haiku-5-5", "claude-sonnet-5-5"], smart: ["claude-sonnet-5-5", "claude-haiku-5-5"] };

export default async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  if (!(await verifyFin(bearer(req)))) return json({ error: "unauthorized" }, 401);
  let body; try { body = await req.json() } catch { return json({ error: "bad json" }, 400) }
  const { prompt, images = [], json: wantJson } = body || {};
  if (!prompt || typeof prompt !== "string" || prompt.length > 200000) return json({ error: "bad prompt" }, 400);
  const imgs = (Array.isArray(images) ? images : []).slice(0, 4).filter((x) => typeof x === "string" && x.length < 4_000_000);

  const st = getStore({ name: "ai", consistency: "strong" }), day = "day:" + new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
  const used = +((await st.get(day)) || 0);
  if (used >= DAILY_LIMIT) return json({ error: "limit" }, 429);
  await st.set(day, String(used + 1));

  const content = [
    ...imgs.map((b64) => ({ type: "image", source: { type: "base64", media_type: b64.startsWith("/9j/") ? "image/jpeg" : b64.startsWith("iVBOR") ? "image/png" : "image/webp", data: b64 } })),
    { type: "text", text: prompt + (wantJson ? "\n\nأرجع JSON صالحًا فقط بدون أي نص آخر." : "") },
  ];
  const ai = new Anthropic();
  let lastErr = null;
  for (const model of MODELS[imgs.length || wantJson ? "fast" : "smart"]) {
    try {
      const d = await ai.messages.create({ model, max_tokens: wantJson ? 2000 : 3000, messages: [{ role: "user", content }] });
      const text = (d.content || []).filter((c) => c.type === "text").map((c) => c.text).join("");
      return json({ text });
    } catch (e) { lastErr = e; if (e && e.status && e.status !== 404 && e.status !== 400) break }
  }
  console.error("ai error", lastErr && (lastErr.status || ""), lastErr && lastErr.message);
  return json({ error: "upstream" }, 502);
};
export const config = { path: "/api/ai" };
