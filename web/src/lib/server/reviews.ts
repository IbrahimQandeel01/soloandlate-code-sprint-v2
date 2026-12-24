import { getStore } from "@netlify/blobs";

// O2 / Article 18: a student may ask the Student Union advisor to review a schedule.
// The advisor sees only schedules the student sent (no name, no student ID: just numbers + picks).
// Approval is the only way past 18 hours (Article 4), and it is bound to the student's own
// session id and the exact picks, so it can't be reused for another student or another schedule.

export interface Review {
  id: string;
  sessionId: string;
  picks: { code: string; section: string }[];
  hours: number;
  gpa: number;
  completedHours: number;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

const memory = new Map<string, Review>();
function store() {
  try { return getStore("reviews"); } catch { return null; }
}

export async function saveReview(r: Review) {
  memory.set(r.id, r);
  try { await store()?.setJSON(r.id, r); } catch { /* local dev: memory only */ }
}

export async function getReview(id: string): Promise<Review | null> {
  try {
    const v = (await store()?.get(id, { type: "json" })) as Review | null | undefined;
    if (v) return v;
  } catch { /* fall back */ }
  return memory.get(id) ?? null;
}

export async function listReviews(): Promise<Review[]> {
  const out = new Map(memory);
  try {
    const s = store();
    if (s) {
      const { blobs } = await s.list();
      for (const b of blobs) {
        const v = (await s.get(b.key, { type: "json" })) as Review | null;
        if (v) out.set(v.id, v);
      }
    }
  } catch { /* memory only */ }
  return [...out.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export const samePicks = (a: Review["picks"], b: Review["picks"]) => {
  const k = (p: Review["picks"]) => p.map((x) => `${x.code}/${x.section}`).sort().join(",");
  return k(a) === k(b);
};
