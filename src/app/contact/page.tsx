import type { Metadata } from "next";
import { ContactLinks } from "@/components/contact-links";
import { Reveal } from "@/components/reveal";

export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <div className="flex min-h-[70svh] flex-col justify-center pt-32">
      <Reveal>
        <h1 className="display text-5xl sm:text-6xl">Contact</h1>
        <div className="mt-10 text-lg">
          <ContactLinks />
        </div>
      </Reveal>
    </div>
  );
}
