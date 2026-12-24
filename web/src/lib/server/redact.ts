// Removes student identity (name, university ID) from plan text before any AI call.
// Article 20 + judging condition S4. Images are redacted in the browser (canvas)
// before upload; this handles text extracted from PDFs.

const HEADER_KEYS = [
  /اسم\s*الطالب/,
  /الرقم\s*الجامعي/,
  /رقم\s*الطالب/,
  /student\s*(name|id|number)/i,
  /university\s*id/i,
];

// IDs like 2024-0457, 7+ digit numbers in Latin or Arabic-Indic digits next to an ID label.
// Course codes are 9-10 digits; a 6-8 digit number is a student number.
const ID_PATTERNS = [
  /\b\d{4}-\d{4}\b/g,
  /[٠-٩]{4}-[٠-٩]{4}/g,
  /(?<![0-9٠-٩])[0-9٠-٩]{6,8}(?![0-9٠-٩])/g,
];

export interface RedactionResult {
  text: string;
  removedLines: number;
}

/**
 * Some PDFs store Arabic as "presentation forms" (U+FB50–U+FEFF): ﺭﻗﻢ ﺍﻟﻄﺎﻟﺐ instead of رقم الطالب.
 * They look the same but no regex for normal letters matches them, so a name line could slip
 * through. NFKC turns them back into normal letters (and also helps the model read the text).
 */
export function normalizeArabic(s: string): string {
  return s.normalize("NFKC").replace(/\u0640/g, ""); // NFKC + drop tatweel (ـ)
}

export function redactPlanText(raw: string): RedactionResult {
  let removedLines = 0;
  const lines = normalizeArabic(raw).split(/\r?\n/).map((line) => {
    if (HEADER_KEYS.some((re) => re.test(line))) {
      removedLines++;
      return "[REDACTED: student identity line]";
    }
    return line;
  });
  // Header block (before the first course code): keep only lines with GPA / hours / term info.
  const firstCourse = lines.findIndex((l) => /[0-9٠-٩]{9,}/.test(l));
  const KEEP = /(المعدل|الساعات|ساعات|الفصل|GPA|hours|term|سنة)/i;
  for (let i = 0; i < (firstCourse === -1 ? 0 : firstCourse); i++) {
    if (!KEEP.test(lines[i]) && !lines[i].startsWith("[REDACTED")) {
      lines[i] = "[REDACTED: header]";
      removedLines++;
    }
  }
  let text = lines.join("\n");
  for (const re of ID_PATTERNS) text = text.replace(re, "[ID]");
  return { text, removedLines };
}

/** Last line of defence: refuse to send anything that still has an identity label. */
export function assertNoIdentity(text: string): void {
  if (HEADER_KEYS.some((re) => re.test(normalizeArabic(text).replace(/\[REDACTED[^\]]*\]/g, "")))) {
    throw new Error("Identity label still present after redaction");
  }
}
