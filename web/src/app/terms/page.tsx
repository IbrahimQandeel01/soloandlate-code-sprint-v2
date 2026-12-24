import Link from "next/link";

export const metadata = { title: "شروط الاستخدام · Smart Registration Advisor" };

export default function Terms() {
  return (
    <main className="mx-auto flex max-w-[760px] flex-col gap-4 px-5 py-12">
      <Link href="/" className="text-brand-ink text-sm">→ الرئيسية</Link>
      <h1 className="display text-[32px]">شروط الاستخدام</h1>
      <ul className="list-disc ps-6 flex flex-col gap-2">
        <li>الخدمة مجانية، وهي مساعد يقترح جدولاً ويجيب من دليل التسجيل فقط.</li>
        <li>القرار النهائي للطالب ولدائرة القبول والتسجيل. إذا لم يجد المساعد الجواب في الدليل فراجع دائرة القبول والتسجيل.</li>
        <li>لا ترفع بيانات غيرك، ولا تستخدم الخدمة لإيذاء أحد.</li>
        <li>قد تتغير الخدمة أو تتوقف في أي وقت لأنها مشروع مسابقة.</li>
      </ul>
      <p className="text-muted text-sm">Terms: free advisory tool for a fictional university; final decisions belong to the student and the Admissions &amp; Registration Department; provided as is.</p>
    </main>
  );
}
