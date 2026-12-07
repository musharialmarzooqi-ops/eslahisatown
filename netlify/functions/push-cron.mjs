// مؤقت كل ١٠ دقايق: يرسل التذكيرات التلقائية اللي حان وقتها (قبل النشاط، الحضور، الملخص الشهري)
import { runDue } from "../lib/push-core.mjs";
export default async () => { const r = await runDue(); console.log("push-cron", JSON.stringify(r)); };
export const config = { schedule: "*/10 * * * *" };
