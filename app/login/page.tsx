"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { clearSavedLogin, createAccount, findAccount, getSavedLogin, isLoggedIn, normalizeEmail, saveLogin, startSession } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [error, setError] = useState<string | null>(null);
  const [savePassword, setSavePassword] = useState(true);

  useEffect(() => {
    if (isLoggedIn()) {
      router.replace("/home");
      return;
    }
    const saved = getSavedLogin();
    if (saved) {
      setEmail(saved.email);
      setPassword(saved.password);
    }
  }, [router]);

  function switchMode(next: "signin" | "signup") {
    setMode(next);
    setError(null);
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError("Your password needs at least 6 characters.");
      return;
    }

    const cleanEmail = normalizeEmail(email);
    const account = findAccount(cleanEmail);

    if (mode === "signin") {
      if (!account) {
        setError("No account found for that email on this device. Tap Create account to make one.");
        return;
      }
      if (account.password !== password) {
        setError("That password doesn't match this account. Try again.");
        return;
      }
      startSession(cleanEmail, account.name);
    } else {
      if (account) {
        setError("An account with this email already exists. Switch to Sign in.");
        return;
      }
      const name = firstName.trim() || "Learner";
      createAccount(cleanEmail, name, password);
      startSession(cleanEmail, name);
    }
    if (savePassword) saveLogin(cleanEmail, password);
    else clearSavedLogin();
    router.push("/home");
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="pointer-events-none fixed -left-24 top-10 h-72 w-72 rounded-full bg-peach/70 blur-3xl animate-float" />
      <div className="pointer-events-none fixed -right-16 bottom-16 h-80 w-80 rounded-full bg-honey/20 blur-3xl animate-drift" />

      <div className="card-warm animate-fade-up relative w-full max-w-md p-8">
        <Link href="/" className="mb-8 flex items-center gap-2">
          <Image src="/logo.png" alt="SignSpeak" width={28} height={28} className="rounded-full shadow-warm-sm" />
          <h1 className="text-2xl font-extrabold tracking-tight">SignSpeak AI</h1>
        </Link>

        <div className="mb-6 grid grid-cols-2 rounded-full border border-espresso/10 bg-white/70 p-1 text-sm font-bold">
          {(["signin", "signup"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => switchMode(m)}
              className={`rounded-full py-2 transition ${mode === m ? "btn-sunset" : "text-espresso/60"}`}
            >
              {m === "signin" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>

        <h2 className="mb-1 text-lg font-bold">{mode === "signin" ? "Welcome back" : "Create your account"}</h2>
        <p className="mb-6 text-sm text-muted">
          {mode === "signin"
            ? "Pick up your sign language journey where you left off."
            : "It takes a few seconds. Your progress is saved on this device."}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "signup" && (
          <div>
            <label className="mb-1 block text-sm font-bold text-espresso/80">First name</label>
            <input
              type="text"
              required
              name="given-name"
              autoComplete="given-name"
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              placeholder="Jordan"
              className="w-full rounded-full border border-espresso/10 bg-white px-5 py-3 text-sm outline-none focus:border-coral focus:shadow-warm-sm"
            />
          </div>
          )}
          <div>
            <label className="mb-1 block text-sm font-bold text-espresso/80">Email</label>
            <input
              type="email"
              name="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-full border border-espresso/10 bg-white px-5 py-3 text-sm outline-none focus:border-coral focus:shadow-warm-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-bold text-espresso/80">Password</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                required
                minLength={6}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-full border border-espresso/10 bg-white py-3 pl-5 pr-12 text-sm outline-none focus:border-coral focus:shadow-warm-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-espresso/60 hover:text-coral"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                  {showPassword && <path d="M3 3l18 18" />}
                </svg>
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm font-medium text-espresso/80">
            <input
              type="checkbox"
              checked={savePassword}
              onChange={(event) => setSavePassword(event.target.checked)}
              className="h-4 w-4 accent-coral"
            />
            Save password on this device
          </label>

          {error && (
            <p className="rounded-2xl border border-rose/30 bg-rose/10 px-4 py-2.5 text-sm font-medium text-rose">
              {error}
            </p>
          )}

          <button type="submit" className="btn-sunset mt-2 w-full py-3 text-sm">
            {mode === "signin" ? "Sign in" : "Create account"}
          </button>
        </form>

        <Link href="/" className="mt-6 block text-center text-xs font-bold text-muted hover:text-coral">
          ← Back to home
        </Link>
      </div>
    </main>
  );
}
