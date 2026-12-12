/* مشترك لموقع المالية: التحقق إن المستخدم له صلاحية على المالية (قواعد Firestore هي اللي تقرر) */
const PID = "eslah-isa-town";
export const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
export const bearer = (req) => (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
/* fin_settings/main مسموح قراءته بس للمسؤول المالي ومقدّمي الطلبات المسموح لهم */
export async function verifyFin(token) {
  if (!token || token.length > 4000) return false;
  try {
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PID}/databases/(default)/documents/fin_settings/main?mask.fieldPaths=low`, { headers: { Authorization: "Bearer " + token } });
    return r.status === 200 || r.status === 404;
  } catch { return false }
}
/* fin_private مسموح بس للمسؤول المالي — يثبت إن الرمز له */
export async function verifyFinAdmin(token) {
  if (!token || token.length > 4000) return false;
  try {
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PID}/databases/(default)/documents/fin_private/ai?mask.fieldPaths=x`, { headers: { Authorization: "Bearer " + token } });
    return r.status === 200 || r.status === 404;
  } catch { return false }
}
