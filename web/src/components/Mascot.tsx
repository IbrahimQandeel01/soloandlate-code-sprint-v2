"use client";

import { createAvatar } from "@bible-strong/avatar-react";
import cloudee from "@/assets/cloudee.avatar.json";

// Cloudee from Bible Strong Avatar Lab, recolored to the brand pastel blue (decision 002).
const Cloudee = createAvatar(cloudee as Parameters<typeof createAvatar>[0]);

export default function Mascot({ thinking = false, size = 96 }: { thinking?: boolean; size?: number }) {
  return (
    <div style={{ width: size, height: size }} className="shrink-0">
      <Cloudee state={thinking ? "thinking" : "idle"} size={size} ariaLabel="Cloudee" settleAfterMs={thinking ? 0 : 4000} />
    </div>
  );
}
