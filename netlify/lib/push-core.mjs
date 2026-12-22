// النواة المشتركة لإشعارات الجوال: التشفير، اشتراكات الأجهزة، وجدول التذكيرات التلقائية.
// كل شي محفوظ في Netlify Blobs — ما فيه أي مفتاح سري يتعامل معه أحد.
import { getStore } from "@netlify/blobs";

export const PID = "eslah-isa-town";
export const SITE = process.env.URL || "https://eslahisatown.netlify.app";
const store = () => getStore({ name: "push", consistency: "strong" });
const enc = new TextEncoder();
const b64u = (buf) => Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s) => new Uint8Array(Buffer.from(String(s).replace(/-/g, "+").replace(/_/g, "/"), "base64"));
const cat = (...a) => { const n = a.reduce((x, y) => x + y.length, 0), o = new Uint8Array(n); let i = 0; for (const p of a) { o.set(p, i); i += p.length } return o };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8" } });

export async function vapidKeys() {
  const st = store();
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


// يتأكد إن رمز الدخول لعامل أو إداري في مشروعنا (Firestore يرفض غيرهم)
export async function verifyToken(token) {
  if (!token) return false;
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PID}/databases/(default)/documents/settings/main?mask.fieldPaths=updatedAt`, { headers: { Authorization: "Bearer " + token } });
  return r.status === 200 || r.status === 404;
}

const subKey = (who) => "subs/" + String(who).replace(/[^\w-]/g, "_").slice(0, 120);
export async function getSubs(who) { const v = await store().get(subKey(who), { type: "json" }); return (v && v.list) || [] }
export async function putSub(who, sub) {
  if (!sub || !sub.endpoint || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) return false;
  const list = (await getSubs(who)).filter((x) => x.endpoint !== sub.endpoint);
  list.push({ endpoint: String(sub.endpoint), keys: { p256dh: String(sub.keys.p256dh), auth: String(sub.keys.auth) }, at: new Date().toISOString() });
  await store().setJSON(subKey(who), { list: list.slice(-6) });
  return true;
}
async function dropSubs(who, endpoints) {
  if (!endpoints.length) return;
  const list = (await getSubs(who)).filter((x) => !endpoints.includes(x.endpoint));
  await store().setJSON(subKey(who), { list });
}
// '@admins' = كل الإداريين اللي مفعّلين الإشعارات
export async function expandTo(to) {
  const out = new Set();
  for (const w of to || []) {
    if (w === "@admins") { const { blobs } = await store().list({ prefix: "subs/admin_" }); blobs.forEach((b) => out.add(b.key.slice(5))) }
    else if (w) out.add(String(w));
  }
  return [...out];
}

// يرسل لشخص واحد على كل أجهزته، ويرجع عدد الأجهزة اللي وصلها
export async function sendTo(who, msg, extraSubs = []) {
  const k = await vapidKeys();
  const subs = [...(await getSubs(who))];
  for (const s of extraSubs) if (!subs.some((x) => x.endpoint === s.endpoint)) subs.push(s);
  const payload = JSON.stringify({ title: String(msg.title || "").slice(0, 120), body: String(msg.body || "").slice(0, 900), url: String(msg.url || "/"), tag: msg.tag ? String(msg.tag).slice(0, 80) : undefined });
  let ok = 0; const gone = [];
  await Promise.all(subs.map(async (s) => {
    try {
      const r = await fetch(s.endpoint, { method: "POST", headers: { Authorization: await vapidAuth(s.endpoint, k, SITE), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "high" }, body: await encryptPayload(s, payload) });
      if (r.status === 404 || r.status === 410) gone.push(s.endpoint); else if (r.ok) ok++;
    } catch { }
  }));
  await dropSubs(who, gone).catch(() => { });
  return { ok, gone };
}

// جدول التذكيرات: الموقع يحسبه من البيانات ويرفعه، والمؤقت يرسل اللي حان وقته مرة وحدة بس
const cleanPlan = (items) => (Array.isArray(items) ? items : []).slice(0, 3000).filter((i) => i && i.id && +i.at && Array.isArray(i.to)).map((i) => ({
  id: String(i.id).slice(0, 160), at: +i.at, exp: +i.exp || +i.at + 3 * 3600e3, to: i.to.slice(0, 60).map(String),
  title: String(i.title || "").slice(0, 120), body: String(i.body || "").slice(0, 900), url: String(i.url || "/").slice(0, 200),
}));
export async function savePlan(items) {
  const clean = cleanPlan(items);
  await store().setJSON("plan", { items: clean, at: Date.now() });
  return clean.length;
}
// تذكيرات المالية اليومية (الطلبات غير المغلقة): جدول منفصل يرفعه المسؤول المالي بس، عشان ما يمسحه جدول العمل الطلابي
export async function saveFinPlan(items) {
  const clean = cleanPlan(items).slice(0, 600);
  await store().setJSON("finplan", { items: clean, at: Date.now() });
  return clean.length;
}
export async function runDue(now = Date.now()) {
  const st = store();
  const plan0 = (await st.get("plan", { type: "json" })) || { items: [] };
  const fplan = (await st.get("finplan", { type: "json" })) || { items: [] };
  const plan = { items: [...plan0.items, ...fplan.items] };
  const sent = (await st.get("sent", { type: "json" })) || {};
  const due = plan.items.filter((i) => i.at <= now && now < i.exp && !sent[i.id]);
  let n = 0;
  for (const i of due) {
    sent[i.id] = now;
    for (const who of await expandTo(i.to)) n += (await sendTo(who, { ...i, tag: i.id })).ok;
  }
  for (const [id, t] of Object.entries(sent)) if (now - t > 60 * 864e5) delete sent[id];
  if (due.length) await st.setJSON("sent", sent);
  return { due: due.length, delivered: n };
}
