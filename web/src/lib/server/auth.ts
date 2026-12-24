import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";

// Our own login (decision 004). Users live in Supabase table app_users (bcrypt hashes);
// only this server can call the auth functions (APP_DB_KEY). The session is an encrypted httpOnly cookie.

export interface AppUser { id: string; username: string; display_name: string | null; avatar_url: string | null }

const COOKIE = "sra_user";
const enc = new TextEncoder();

export const db = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });

export async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await db().rpc(fn, { p_key: process.env.APP_DB_KEY, ...args });
  if (error) throw new Error(error.message);
  return data as T;
}

async function key(): Promise<CryptoKey> {
  const secret = process.env.SESSION_SECRET || "dev-only-secret-change-me-dev-only-secret";
  const hash = await crypto.subtle.digest("SHA-256", enc.encode("user:" + secret));
  return crypto.subtle.importKey("raw", hash, "AES-GCM", false, ["encrypt", "decrypt"]);
}
const b64 = (u: Uint8Array) => Buffer.from(u).toString("base64url");
const unb64 = (s: string) => new Uint8Array(Buffer.from(s, "base64url"));

export async function setUser(user: AppUser) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = JSON.stringify({ ...user, exp: Date.now() + 1000 * 60 * 60 * 24 * 14 });
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(), enc.encode(body)));
  (await cookies()).set(COOKIE, `${b64(iv)}.${b64(data)}`, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 14,
  });
}

export async function getUser(): Promise<AppUser | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  try {
    const [iv, data] = raw.split(".");
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, await key(), unb64(data));
    const u = JSON.parse(new TextDecoder().decode(plain));
    return u.exp > Date.now() ? { id: u.id, username: u.username, display_name: u.display_name, avatar_url: u.avatar_url } : null;
  } catch { return null; }
}

export async function clearUser() { (await cookies()).delete(COOKIE); }

/** Registrar accounts (user ids). Override with ADMIN_USER_IDS (comma-separated). */
const ADMIN_IDS = (process.env.ADMIN_USER_IDS ?? "43f6c68a-b106-4709-8490-e41b4d73c13d").split(",").map((s) => s.trim()).filter(Boolean);
export const isAdmin = (u: AppUser | null) => !!u && ADMIN_IDS.includes(u.id);
