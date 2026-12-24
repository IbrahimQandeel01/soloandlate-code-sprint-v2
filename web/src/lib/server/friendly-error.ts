// Turns raw AI/provider errors into one short Arabic sentence for the student.
// The full technical error goes to the server log only.

const BUSY = /503|UNAVAILABLE|429|RESOURCE_EXHAUSTED|overloaded|high demand/i;
const SLOW = /504|DEADLINE|timeout|timed out|abort/i;

export function friendlyAiError(e: unknown, where: "extract" | "chat"): string {
  const raw = e instanceof Error ? e.message : String(e);
  console.error(`[ai:${where}]`, raw);
  if (BUSY.test(raw)) return "المساعد مشغول الآن من كثرة الطلبات، جرّب بعد دقيقة.";
  if (SLOW.test(raw)) return "تأخّر الرد هذه المرة، جرّب مرة ثانية بعد قليل.";
  return where === "extract"
    ? "ما قدرت أقرأ الملف هذه المرة. جرّب مرة ثانية، أو ارفع صورة أوضح للخطة."
    : "صار خلل بسيط، جرّب ترسل رسالتك مرة ثانية.";
}
