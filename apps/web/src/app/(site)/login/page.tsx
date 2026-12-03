import type { Metadata } from "next";
import { brand } from "@/config/brand";
import AuthForm from "@/components/site/AuthForm";

export const metadata: Metadata = { title: `Log in — ${brand.name}` };

export default function LoginPage() {
  return (
    <section className="px-4 py-16 sm:py-24">
      <AuthForm mode="login" />
    </section>
  );
}
