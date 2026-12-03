"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const LENGTH = 6;

/**
 * "Check your email" screen with a 6-digit code.
 * TODO(backend): send the code via Gmail SMTP and check it with Better Auth email OTP.
 */
export default function VerifyForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [digits, setDigits] = useState<string[]>(Array(LENGTH).fill(""));
  const [message, setMessage] = useState<{ kind: "error" | "info"; text: string } | null>(null);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    const e = new URLSearchParams(window.location.search).get("email") ?? "";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the URL on mount
    setEmail(e);
    boxes.current[0]?.focus();
  }, []);

  const put = (i: number, value: string) => {
    const clean = value.replace(/\D/g, "");
    if (!clean) {
      setDigits((d) => d.map((x, j) => (j === i ? "" : x)));
      return;
    }
    // Typing or pasting several digits fills the next boxes too
    setDigits((d) => {
      const next = [...d];
      clean.slice(0, LENGTH - i).split("").forEach((c, k) => (next[i + k] = c));
      return next;
    });
    boxes.current[Math.min(LENGTH - 1, i + clean.length)]?.focus();
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (digits.some((d) => !d)) return setMessage({ kind: "error", text: "Enter all 6 digits from the email." });
    // preview: the code isn't checked yet; a verified account lands in its Workspace
    setMessage({ kind: "info", text: "Email verification is not live yet — opening your Workspace…" });
    router.push("/workspace");
  };

  return (
    <div className="mx-auto w-full max-w-sm text-center">
      <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-dark)]">
        <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m3 7 9 6 9-6" />
        </svg>
      </div>
      <h1 className="mt-5 text-2xl font-bold tracking-tight text-neutral-900">Check your email</h1>
      <p className="mt-2 text-sm text-neutral-500">
        We sent a 6-digit code to <span className="font-medium text-neutral-800">{email || "your email"}</span>. It expires in 10 minutes.
      </p>

      <form onSubmit={submit} className="mt-8">
        <div className="flex justify-center gap-2" role="group" aria-label="Verification code">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => {
                boxes.current[i] = el;
              }}
              value={d}
              inputMode="numeric"
              autoComplete={i === 0 ? "one-time-code" : "off"}
              aria-label={`Digit ${i + 1}`}
              maxLength={LENGTH}
              onChange={(e) => put(i, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Backspace" && !d && i > 0) boxes.current[i - 1]?.focus();
              }}
              className="h-14 w-11 rounded-lg border border-neutral-300 text-center text-xl font-semibold tabular-nums outline-none focus:border-[var(--brand)]"
            />
          ))}
        </div>
        {message && (
          <p className={`mt-4 rounded-lg px-3 py-2 text-sm ${message.kind === "error" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>{message.text}</p>
        )}
        <button type="submit" className="mt-6 h-11 w-full rounded-lg bg-[var(--brand)] font-semibold text-white hover:bg-[var(--brand-dark)]">
          Verify email
        </button>
      </form>
      <button
        type="button"
        onClick={() => setMessage({ kind: "info", text: "Resending codes will work once email is live." })}
        className="mt-4 h-10 text-sm font-medium text-[var(--brand-dark)] hover:underline"
      >
        Didn&apos;t get it? Send a new code
      </button>
    </div>
  );
}
