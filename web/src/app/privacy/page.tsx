import Link from "next/link";

export const metadata = { title: "سياسة الخصوصية · Smart Registration Advisor" };

export default function Privacy() {
  return (
    <main className="mx-auto flex max-w-[760px] flex-col gap-4 px-5 py-12">
      <Link href="/" className="text-brand-ink text-sm">→ الرئيسية</Link>
      <h1 className="display text-[32px]">سياسة الخصوصية</h1>
      <p>المرشد الذكي للتسجيل مشروع مسابقة مجاني لجامعة نورثفيلد (جامعة خيالية). نجمع أقل قدر ممكن من البيانات.</p>
      <ul className="list-disc ps-6 flex flex-col gap-2">
        <li><b>الحساب:</b> اسم المستخدم والبريد الإلكتروني، وكلمة السر محفوظة مشفّرة (bcrypt) ولا يراها أحد. عند الدخول بجوجل نحفظ معرّف جوجل والاسم والصورة والبريد فقط.</li>
        <li><b>الخطة الدراسية:</b> نحذف الاسم والرقم الجامعي قبل أي إرسال للذكاء الاصطناعي (المادة 20). الخطة تُحفظ في كوكي مشفّر على جهازك، ويمكنك حذفها في أي وقت.</li>
        <li><b>المشاركة:</b> لا نبيع ولا نشارك بياناتك مع أحد. نستخدم Supabase للتخزين وGoogle Gemini لقراءة الخطة بعد إخفاء الهوية.</li>
        <li><b>الحذف:</b> راسلنا لحذف حسابك نهائياً.</li>
      </ul>
      <p className="text-muted text-sm">Privacy policy: we store only your username, email and a hashed password (or your Google ID, name, picture and email). Study plans are anonymized before any AI call and kept in an encrypted cookie. We never sell or share your data.</p>
    </main>
  );
}
