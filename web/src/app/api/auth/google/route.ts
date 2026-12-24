import { NextResponse } from "next/server";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { rpc, setUser, type AppUser } from "@/lib/server/auth";

// Google Identity Services gives the browser a signed ID token; we verify it here with Google's public keys.
const JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

export async function POST(req: Request) {
  const { credential } = await req.json().catch(() => ({}));
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  if (!clientId || typeof credential !== "string") return NextResponse.json({ error: "تسجيل جوجل غير مفعّل بعد." }, { status: 400 });
  try {
    const { payload } = await jwtVerify(credential, JWKS, { issuer: ["https://accounts.google.com", "accounts.google.com"], audience: clientId });
    if (!payload.sub || payload.email_verified === false) throw new Error("unverified");
    const user = await rpc<AppUser>("app_google", {
      p_sub: payload.sub, p_email: (payload.email as string) ?? null, p_name: (payload.name as string) ?? null, p_picture: (payload.picture as string) ?? null,
    });
    await setUser(user);
    return NextResponse.json({ user });
  } catch {
    return NextResponse.json({ error: "تعذّر الدخول بجوجل، حاول مرة أخرى." }, { status: 401 });
  }
}
