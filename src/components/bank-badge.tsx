import Image from "next/image";
import type { ReactNode } from "react";
import { findBank } from "@/lib/banks";

/**
 * Shows the bank's real logo for a wallet name. Wordmarks are wide, so the logo sits
 * in a white pill at its natural aspect ratio; a white surface keeps logos legible in
 * both themes. Banks without a logo file get a monogram in the account colour, and
 * names that match no bank render the caller's fallback icon.
 */
export function BankBadge({
  name,
  color,
  size = 40,
  fallback,
}: {
  name: string;
  color?: string;
  size?: number;
  fallback: ReactNode;
}) {
  const bank = findBank(name);
  if (!bank) return <>{fallback}</>;

  if (bank.logo) {
    // Wordmarks are wide, so they sit smaller; square marks need more height to read at the same size.
    const logoHeight = Math.round(size * (bank.square ? 0.72 : 0.55));
    return (
      <span
        className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white px-2 shadow-sm ring-1 ring-black/5"
        style={{ height: size, minWidth: size, maxWidth: size * 3 }}
      >
        <Image
          src={bank.logo}
          alt=""
          width={logoHeight * 4}
          height={logoHeight}
          unoptimized
          className="block max-w-full"
          style={{ height: logoHeight, width: "auto" }}
        />
      </span>
    );
  }

  const accent = color ?? "#64748b";
  return (
    <span
      aria-hidden="true"
      className="inline-grid shrink-0 place-items-center rounded-xl px-1.5 font-bold leading-none"
      style={{ height: size, minWidth: size, backgroundColor: `${accent}22`, color: accent, fontSize: Math.round(size * 0.3) }}
    >
      {bank.short}
    </span>
  );
}
