// إشعارات الجوال (Web Push) — دالة Netlify مجانية بدون أي خدمة مدفوعة.
// مفاتيح VAPID تتولد تلقائياً أول مرة وتنحفظ في Netlify Blobs (ما يحتاج أحد يتعامل مع مفاتيح سرية).
// الإرسال يتطلب رمز دخول Firebase صالح: الدالة تقرأ اشتراكات الأجهزة من Firestore بنفس صلاحية المرسل.
import { getStore } from "@netlify/blobs";

const enc = new TextEncoder();
const b64u = (buf) => Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s) => new Uint8Array(Buffer.from(String(s).replace(/-/g, "+").replace(/_/g, "/"), "base64"));
const cat = (...a) => { const n = a.reduce((x, y) => x + y.length, 0), o = new Uint8Array(n); let i = 0; for (const p of a) { o.set(p, i); i += p.length } return o };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8" } });

async function vapidKeys() {
  const st = getStore("push");
  let k = await st.get("vapid", { type: "json" });
  if (!k) {
    const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const jwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
    const pub = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
    k = { jwk, pub: b64u(pub) };
    await st.setJSON("vapid", k);
  }
  return k;
}

async function hmac(key, data) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}

// RFC 8291 (aes128gcm)
export async function encryptPayload(sub, payload) {
  const uaPub = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  const as = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", as.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, as.privateKey, 256));
  const prkKey = await hmac(auth, shared);
  const ikm = (await hmac(prkKey, cat(enc.encode("WebPush: info\0"), uaPub, asPub, new Uint8Array([1])))).slice(0, 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, cat(enc.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, cat(enc.encode("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, cat(enc.encode(payload), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]);
  return cat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}

export async function vapidAuth(endpoint, k, subject) {
  const aud = new URL(endpoint).origin;
  const h = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const c = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })));
  const key = await crypto.subtle.importKey("jwk", k.jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(h + "." + c)));
  return `vapid t=${h}.${c}.${b64u(sig)}, k=${k.pub}`;
}

async function readSubs(pid, token, who) {
  const u = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(pid)}/databases/(default)/documents/pushsubs/${encodeURIComponent(who)}`;
  const r = await fetch(u, { headers: { Authorization: "Bearer " + token } });
  if (r.status === 404) return [];
  if (r.status === 401 || r.status === 403) throw new Error("auth");
  if (!r.ok) return [];
  const d = await r.json();
  try { return JSON.parse(d.fields?.json?.stringValue || "[]") } catch { return [] }
}

export default async (req) => {
  const url = new URL(req.url);
  if (req.method === "GET" && url.searchParams.get("op") === "key") return json({ key: (await vapidKeys()).pub });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let body; try { body = await req.json() } catch { return json({ error: "bad" }, 400) }
  if (body.op !== "send") return json({ error: "op" }, 400);
  const { token, pid, msgs } = body;
  if (!token || !pid || !Array.isArray(msgs) || msgs.length > 300) return json({ error: "bad" }, 400);
  const k = await vapidKeys(), subject = "https://" + (url.host || "eslahisatown.netlify.app");
  const sent = {}, gone = [];
  try {
    await Promise.all(msgs.map(async (m) => {
      const subs = await readSubs(pid, token, String(m.to || ""));
      const payload = JSON.stringify({ title: String(m.title || "").slice(0, 120), body: String(m.body || "").slice(0, 900), url: String(m.url || "/") });
      await Promise.all(subs.map(async (s) => {
        try {
          const r = await fetch(s.endpoint, { method: "POST", headers: { Authorization: await vapidAuth(s.endpoint, k, subject), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "high" }, body: await encryptPayload(s, payload) });
          if (r.status === 404 || r.status === 410) gone.push({ to: m.to, endpoint: s.endpoint });
          else if (r.ok) sent[m.to] = (sent[m.to] || 0) + 1;
        } catch { }
      }));
    }));
  } catch (e) { if (e.message === "auth") return json({ error: "auth" }, 401); throw e }
  return json({ sent, gone });
};

export const config = { path: "/api/push" };
