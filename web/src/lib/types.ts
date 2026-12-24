// Shared data shapes. The engine (src/lib/engine) and the API/UI both use these.

export type Day = "Sat" | "Sun" | "Mon" | "Tue" | "Wed" | "Thu" | "Fri";

export interface Course {
  code: string;
  name: string;
  credits: number;
  /** Course codes that must be passed first. Hour gates like "90CH" go in minCompletedHours. */
  prerequisites: string[];
  /** Completed credit hours required ("80CH" -> 80). */
  minCompletedHours?: number;
  corequisites: string[];
  difficulty: number; // 1..5
  year?: number;
  notes?: string;
}

export interface Meeting {
  day: Day;
  start: number; // minutes from midnight
  end: number;
}

export interface Section {
  term: string;
  code: string;
  name: string;
  credits: number;
  section: string;
  /** Empty when the section has no fixed time: it never clashes. */
  meetings: Meeting[];
  room?: string;
  instructor?: string;
  /** null = unknown (blank in the file). 0 = full. */
  seats: number | null;
}

export interface SemesterData {
  term: string;
  catalog: Course[];
  sections: Section[];
  loadedAt: string;
  source: string;
}

/** Grades as letters. W, I, P, IP (in progress, "تدرس") are not in the GPA. */
export type Grade =
  | "A" | "A-" | "B+" | "B" | "B-" | "C+" | "C" | "C-" | "D+" | "D" | "F"
  | "W" | "I" | "P" | "IP" | "EX";

export interface PlanRecord {
  code: string;
  name?: string;
  credits: number;
  grade: Grade;
  term?: string;
}

export interface StudentPlan {
  records: PlanRecord[];
  /** GPA stated on the document, if any (we also compute our own). */
  statedGpa?: number;
  statedHours?: number;
  planHours?: number;
  currentTerm?: string;
}

export interface StudentRequest {
  /** Target credit hours (hard). */
  targetHours?: number;
  /** Hard: no class starts before this minute of day (e.g. 9*60 to avoid 8am). */
  earliestStart?: number;
  /** Hard: days that must stay empty. */
  blockedDays?: Day[];
  /** Soft: days preferred empty. */
  preferFreeDays?: Day[];
  /** Courses the student asked for / does not want. */
  wantCourses?: string[];
  avoidCourses?: string[];
  /** Advisor approval for >18h (Article 4). */
  advisorApproval?: boolean;
}

export type RuleId = "R1" | "R2" | "R3" | "R4" | "R5" | "R6" | "R7" | "R8" | "R9";

export interface Violation {
  rule: RuleId;
  article: string; // e.g. "المادة 6"
  message_ar: string;
  message_en: string;
  codes: string[];
}

export interface Eligibility {
  code: string;
  name: string;
  credits: number;
  difficulty: number;
  allowed: boolean;
  /** Allowed only if an in-progress course is passed. */
  conditional?: boolean;
  reasons: { rule: RuleId | "INFO"; article: string; ar: string; en: string }[];
}

export interface StudentStatus {
  gpa: number;
  completedHours: number;
  onProbation: boolean;
  maxHours: number;
  maxHard: number;
}

export interface Schedule {
  sections: Section[];
  totalHours: number;
  hardCount: number;
  /** Soft preferences that were not met. */
  unmetPreferences: string[];
  conditionalCodes: string[];
}
