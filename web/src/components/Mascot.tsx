"use client";

import { createAvatar } from "@bible-strong/avatar-react";
import cloudee from "@/assets/cloudee.avatar.json";

// Cloudee from Bible Strong Avatar Lab, recolored to the brand pastel blue (decision 002).
const Cloudee = createAvatar(cloudee as Parameters<typeof createAvatar>[0]);

/** Moods Cloudee can show. Each is a looping state of the avatar engine: it never stops moving. */
export type Mood =
  | "idle" | "listening" | "thinking" | "reading" | "working" | "searching" | "writing"
  | "happy" | "excited" | "celebrate" | "proud" | "approving" | "curious"
  | "confused" | "sad" | "failed" | "waiting" | "uploading" | "humming" | "playful" | "shy" | "logo";

export default function Mascot({
  mood,
  thinking = false,
  size = 96,
  followPointer = true,
  className = "",
}: { mood?: Mood; thinking?: boolean; size?: number; followPointer?: boolean; className?: string }) {
  const state = mood ?? (thinking ? "thinking" : "idle");
  return (
    <div style={{ width: size, height: size }} className={`shrink-0 ${className}`}>
      {/* settleAfterMs=0: keep animating forever, never freeze after the intro. */}
      <Cloudee state={state} size={size} ariaLabel="Cloudee" settleAfterMs={0} followPointer={followPointer} />
    </div>
  );
}
