"use client";

import { Music2 } from "lucide-react";
import { gradientFor } from "@/lib/format";

type Props = {
  src?: string | null;
  seed: string;
  alt?: string;
  className?: string;
  rounded?: string;
};

// Album/track artwork with a deterministic gradient fallback.
export default function Cover({ src, seed, alt = "", className = "h-12 w-12", rounded = "rounded-lg" }: Props) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} loading="lazy" draggable={false} className={`${className} ${rounded} shrink-0 object-cover`} />;
  }
  return (
    <div
      className={`${className} ${rounded} grid shrink-0 place-items-center text-white/80`}
      style={{ background: gradientFor(seed || "waveline") }}
    >
      <Music2 className="h-1/3 w-1/3" />
    </div>
  );
}
