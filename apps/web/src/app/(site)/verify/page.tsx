import type { Metadata } from "next";
import { brand } from "@/config/brand";
import VerifyForm from "@/components/site/VerifyForm";

export const metadata: Metadata = { title: `Verify your email — ${brand.name}` };

export default function VerifyPage() {
  return (
    <section className="px-4 py-16 sm:py-24">
      <VerifyForm />
    </section>
  );
}
