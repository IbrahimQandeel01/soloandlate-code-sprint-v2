import { describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: async () => ({ set() {}, get() {}, delete() {} }) }));

import { assertNoIdentity, redactPlanText } from "../redact";
import { packSession, unpackSession } from "../session";

// Arabic "presentation forms" as some PDFs store them (looks like normal Arabic, different code points).
const PRES = "ﻫﻨﺪﺳﺔ ﺍﻟﺒﺮﻣﺠﻴﺎﺕ ٢٣٣٢٥١٣ ﺭﻗﻢ ﺍﻟﻄﺎﻟﺐ :ﺳﺎﻣﻲ ﺧﺎﻟﺪ ﺍﻟﻌﻠﻲ";

describe("redactPlanText with presentation-form Arabic", () => {
  it("removes the whole identity line, name included", () => {
    const raw = ["ﺧﻄﺔ ﺍﻟﻄﺎﻟﺐ ﺍﻟﺪﺭﺍﺳﻴﺔ", "١٧١٤٠٤١١١٨٢١١٤٠٤١١٢٣", PRES, "ﺍﻟﻤﻌﺪﻝ ٣٫٣١"].join("\n");
    const { text } = redactPlanText(raw);
    expect(text).not.toMatch(/سامي|ﺳﺎﻣﻲ|العلي|ﺍﻟﻌﻠﻲ/);
    expect(text).not.toMatch(/٢٣٣٢٥١٣/);
    expect(() => assertNoIdentity(text)).not.toThrow();
  });

  it("assertNoIdentity catches a presentation-form label", () => {
    expect(() => assertNoIdentity(PRES)).toThrow();
  });
});

describe("session packing", () => {
  it("keeps a 120-course plan well under the 4 KB cookie limit and round-trips", () => {
    const records = Array.from({ length: 120 }, (_, i) => ({ code: String(1904041100 + i), credits: 3, grade: "B+", term: `202${i % 5}-${(i % 2) + 1}` }));
    const session = { id: crypto.randomUUID(), plan: { records, statedGpa: 2.83, statedHours: 110, planHours: 132 } };
    const packed = packSession(session as never);
    // AES-GCM adds 16 bytes; base64 grows by 4/3; plus iv and prefix.
    const cookieLen = Math.ceil(((packed.length + 16) * 4) / 3) + 20;
    expect(cookieLen).toBeLessThan(3800);
    expect(unpackSession(packed, true)).toEqual(session);
  });
});
