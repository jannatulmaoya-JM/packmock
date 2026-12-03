"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Log in / sign up form. The backend is not built yet, so this checks the
 * input and walks through the screens without creating a real account.
 * TODO(backend): call Better Auth (email + password, Google, email OTP).
 */
export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const signup = mode === "signup";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (signup && name.trim().length < 2) return setError("Please enter your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError("Please enter a valid email address.");
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    if (signup) router.push(`/verify?email=${encodeURIComponent(email)}`);
    // preview: no real account yet, so logging in just opens the Workspace (projects saved in this browser)
    else router.push("/workspace");
  };

  const field = "h-11 w-full rounded-lg border border-neutral-300 px-3 text-[16px] outline-none focus:border-[var(--brand)]";

  return (
    <div className="mx-auto w-full max-w-sm">
      <h1 className="text-2xl font-bold tracking-tight text-neutral-900">{signup ? "Create your account" : "Welcome back"}</h1>
      <p className="mt-1 text-sm text-neutral-500">{signup ? "Save projects and get Pro features when they launch." : "Log in to open your saved projects."}</p>

      <button
        type="button"
        onClick={() => setNotice("Google sign-in is coming soon.")}
        className="mt-6 flex h-11 w-full items-center justify-center gap-3 rounded-lg border border-neutral-300 text-sm font-medium hover:border-neutral-400"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
          <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7Z" />
          <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
          <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1Z" />
          <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
        </svg>
        Continue with Google
      </button>

      <div className="my-5 flex items-center gap-3 text-xs text-neutral-400">
        <span className="h-px flex-1 bg-neutral-200" />
        or with email
        <span className="h-px flex-1 bg-neutral-200" />
      </div>

      <form onSubmit={submit} noValidate className="grid gap-4">
        {signup && (
          <label className="grid gap-1.5 text-sm font-medium text-neutral-800">
            Name
            <input className={field} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </label>
        )}
        <label className="grid gap-1.5 text-sm font-medium text-neutral-800">
          Email
          <input className={field} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-neutral-800">
          Password
          <input
            className={field}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={signup ? "new-password" : "current-password"}
          />
          {signup && <span className="text-xs font-normal text-neutral-500">At least 8 characters.</span>}
        </label>

        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {notice && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{notice}</p>}

        <button type="submit" className="h-11 rounded-lg bg-[var(--brand)] font-semibold text-white hover:bg-[var(--brand-dark)]">
          {signup ? "Create account" : "Log in"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-neutral-500">
        {signup ? "Already have an account? " : "New here? "}
        <Link href={signup ? "/login" : "/signup"} className="font-semibold text-[var(--brand-dark)] hover:underline">
          {signup ? "Log in" : "Create an account"}
        </Link>
      </p>
    </div>
  );
}
