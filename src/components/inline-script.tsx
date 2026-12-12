"use client";

/**
 * Runs a small script while the HTML is parsed, before first paint. On the
 * client React keeps the server's script as is (see Next's "preventing flash
 * before hydration" guide).
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
