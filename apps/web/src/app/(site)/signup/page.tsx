import type { Metadata } from "next";
import { brand } from "@/config/brand";
import AuthForm from "@/components/site/AuthForm";

export const metadata: Metadata = { title: `Sign up — ${brand.name}` };

export default function SignupPage() {
  return (
    <section className="px-4 py-16 sm:py-24">
      <AuthForm mode="signup" />
    </section>
  );
}
