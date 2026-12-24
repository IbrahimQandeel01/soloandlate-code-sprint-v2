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
const ID_PATTERNS = [/\b\d{4}-\d{4}\b/g, /[٠-٩]{4}-[٠-٩]{4}/g];

export interface RedactionResult {
  text: string;
  removedLines: number;
}

export function redactPlanText(raw: string): RedactionResult {
  let removedLines = 0;
  const lines = raw.split(/\r?\n/).map((line) => {
    if (HEADER_KEYS.some((re) => re.test(line))) {
      removedLines++;
      return "[REDACTED: student identity line]";
    }
    return line;
  });
  let text = lines.join("\n");
  for (const re of ID_PATTERNS) text = text.replace(re, "[ID]");
  return { text, removedLines };
}

/** Last line of defence: refuse to send anything that still has an identity label. */
export function assertNoIdentity(text: string): void {
  if (HEADER_KEYS.some((re) => re.test(text.replace(/\[REDACTED[^\]]*\]/g, "")))) {
    throw new Error("Identity label still present after redaction");
  }
}
