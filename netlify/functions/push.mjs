// إشعارات الجوال (Web Push) — دالة Netlify مجانية بدون أي خدمة مدفوعة.
// كل العمليات (عدا جلب المفتاح العام) تتطلب رمز دخول Firebase صالح لعامل أو إداري.
import { verifyFinAdmin } from "../lib/fin-core.mjs";
import { vapidKeys, verifyToken, putSub, sendTo, expandTo, savePlan, saveFinPlan, PID } from "../lib/push-core.mjs";
export { encryptPayload, vapidAuth } from "../lib/push-core.mjs";

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8" } });

// اشتراكات قديمة محفوظة في Firestore (قبل نقلها)
async function fsSubs(token, who) {
  try {
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PID}/databases/(default)/documents/pushsubs/${encodeURIComponent(who)}`, { headers: { Authorization: "Bearer " + token } });
    if (!r.ok) return [];
    const d = await r.json(); return JSON.parse(d.fields?.json?.stringValue || "[]");
  } catch { return [] }
}

export default async (req) => {
  const url = new URL(req.url);
  if (req.method === "GET" && url.searchParams.get("op") === "key") return json({ key: (await vapidKeys()).pub });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let body; try { body = await req.json() } catch { return json({ error: "bad" }, 400) }
  const who0 = String(body.who || "");
  // المسؤول المالي (مب من مستخدمي العمل الطلابي): يقدر يسجّل جهازه كـ fin_admin ويرسل بس
  // وما أحد غيره يقدر يسجّل جهاز باسم fin_admin
  if (body.op === "sub" && who0 === "fin_admin") {
    if (!(await verifyFinAdmin(body.token))) return json({ error: "auth" }, 401);
    return json({ ok: await putSub(who0, body.sub) });
  }
  // جدول تذكيرات المالية اليومية: بس المسؤول المالي يرفعه
  if (body.op === "finplan") {
    if (!(await verifyFinAdmin(body.token))) return json({ error: "auth" }, 401);
    return json({ ok: true, n: await saveFinPlan(body.items) });
  }
  const student = await verifyToken(body.token);
  if (!student && !(body.op === "send" && (await verifyFinAdmin(body.token)))) return json({ error: "auth" }, 401);
  if (body.op === "sub") return json({ ok: await putSub(who0, body.sub) });
  if (body.op === "plan") return json({ ok: true, n: await savePlan(body.items) });
  if (body.op !== "send") return json({ error: "op" }, 400);
  const msgs = body.msgs;
  if (!Array.isArray(msgs) || msgs.length > 300) return json({ error: "bad" }, 400);
  const sent = {};
  await Promise.all(msgs.map(async (m) => {
    for (const who of await expandTo([String(m.to || "")])) {
      const r = await sendTo(who, m, await fsSubs(body.token, who));
      if (r.ok) sent[m.to] = (sent[m.to] || 0) + r.ok;
    }
  }));
  return json({ sent, gone: [] });
};

export const config = { path: "/api/push" };
