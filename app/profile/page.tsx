"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import { TabKey } from "@/lib/types";
import { clearSavedLogin, endSession, getCurrentUser, getSavedLogin, updateName } from "@/lib/auth";

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<{ email: string; name: string } | null>(null);
  const [name, setName] = useState("");
  const [saved, setSaved] = useState(false);
  const [hasSavedPassword, setHasSavedPassword] = useState(false);

  useEffect(() => {
    const current = getCurrentUser();
    if (!current) {
      router.replace("/login");
      return;
    }
    setUser(current);
    setName(current.name);
    setHasSavedPassword(getSavedLogin() !== null);
  }, [router]);

  function handleNavigate(tab: TabKey) {
    router.push(tab === "lessons" ? "/lessons" : tab === "ai-tutor" ? "/tutor" : `/home?tab=${tab}`);
  }

  function handleLogout() {
    endSession();
    router.push("/login");
  }

  function handleSaveName(event: React.FormEvent) {
    event.preventDefault();
    if (!user) return;
    const clean = name.trim() || "Learner";
    updateName(user.email, clean);
    setName(clean);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function handleForgetPassword() {
    clearSavedLogin();
    setHasSavedPassword(false);
  }

  if (!user) return null;

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Sidebar activeTab="dashboard" onNavigate={handleNavigate} onLogout={handleLogout} />

      <main className="flex-1 px-6 py-8 pb-28 sm:px-10 md:pb-8">
        <div className="animate-fade-up mx-auto max-w-lg">
          <h1 className="mb-6 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Your <span className="text-sunset">Profile</span>
          </h1>

          <div className="card-warm p-6">
            <div className="mb-6 flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-peach text-2xl font-extrabold text-coral-deep">
                {(user.name[0] ?? "L").toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xl font-extrabold">{user.name}</p>
                <p className="truncate text-sm text-muted">{user.email}</p>
              </div>
            </div>

            <form onSubmit={handleSaveName} className="space-y-3">
              <label className="block text-sm font-bold text-espresso/80">Name</label>
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="w-full rounded-full border border-espresso/10 bg-white px-5 py-3 text-sm outline-none focus:border-coral focus:shadow-warm-sm"
              />
              <button type="submit" className="btn-sunset w-full py-3 text-sm">
                {saved ? "Saved ✓" : "Save name"}
              </button>
            </form>

            {hasSavedPassword && (
              <button
                type="button"
                onClick={handleForgetPassword}
                className="mt-4 w-full text-center text-xs font-bold text-muted hover:text-coral"
              >
                Forget saved password on this device
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="mt-6 w-full rounded-full border border-rose/30 bg-rose/10 py-3 text-sm font-bold text-rose transition hover:bg-rose hover:text-white"
          >
            Log out
          </button>
        </div>
      </main>
    </div>
  );
}
