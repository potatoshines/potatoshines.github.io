import Link from "next/link";

/** "shinanigans" (all lowercase), with "shin" set heavier and brighter so the name stands out. */
export function Wordmark() {
  return (
    <Link
      href="/"
      aria-label="shinanigans, home"
      className="display text-[1.375rem] leading-none tracking-[-0.02em]"
    >
      <span className="font-semibold text-text">shin</span>
      <span className="text-muted">anigans</span>
    </Link>
  );
}
