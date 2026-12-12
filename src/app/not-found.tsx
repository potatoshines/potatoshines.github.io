import { MoreLink } from "@/components/more-link";

export default function NotFound() {
  return (
    <div className="flex min-h-[70svh] flex-col justify-center pt-32">
      <h1 className="display text-5xl">Nothing here.</h1>
      <MoreLink href="/">Back home</MoreLink>
    </div>
  );
}
