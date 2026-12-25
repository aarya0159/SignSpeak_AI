/**
 * Local-only demo auth. Accounts and the logged-in session are stored separately,
 * so logging out ends the session but never deletes an account.
 * (Per-device demo state in localStorage — not real security.)
 */

const ACCOUNTS_KEY = "signspeak_accounts";
const SESSION_KEY = "signspeak_session";
const COOKIE = "signspeak_session";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

interface Account {
  name: string;
  password: string;
}
type Accounts = Record<string, Account>;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function readCookie(): string | null {
  const match = document.cookie.split("; ").find((c) => c.startsWith(`${COOKIE}=`));
  return match ? decodeURIComponent(match.slice(COOKIE.length + 1)) : null;
}

function readAccounts(): Accounts {
  let accounts: Accounts = {};
  try {
    accounts = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) ?? "{}") as Accounts;
  } catch {
    accounts = {};
  }

  // Migrate the single-account keys used by earlier versions.
  const legacyEmail = localStorage.getItem("signspeak_user_email");
  const legacyPassword = localStorage.getItem("signspeak_user_password");
  if (legacyEmail && legacyPassword && !accounts[legacyEmail]) {
    accounts[legacyEmail] = { name: localStorage.getItem("signspeak_user_name") ?? "Learner", password: legacyPassword };
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  }
  return accounts;
}

export function findAccount(email: string): Account | null {
  return readAccounts()[normalizeEmail(email)] ?? null;
}

export function createAccount(email: string, name: string, password: string): void {
  const accounts = readAccounts();
  accounts[normalizeEmail(email)] = { name, password };
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export function startSession(email: string, name: string): void {
  const clean = normalizeEmail(email);
  localStorage.setItem(SESSION_KEY, clean);
  // Display keys read by the app screens
  localStorage.setItem("signspeak_user_email", clean);
  localStorage.setItem("signspeak_user_name", name);
  document.cookie = `${COOKIE}=${encodeURIComponent(clean)}; max-age=${COOKIE_MAX_AGE}; path=/; SameSite=Lax`;
}

/** True if a session exists (localStorage, or the backup cookie if the WebView cleared storage). */
export function isLoggedIn(): boolean {
  const session = localStorage.getItem(SESSION_KEY) ?? localStorage.getItem("signspeak_user_email");
  if (session) return true;
  const fromCookie = readCookie();
  if (fromCookie) {
    const account = readAccounts()[fromCookie];
    startSession(fromCookie, account?.name ?? "Learner");
    return true;
  }
  return false;
}

export function endSession(): void {
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem("signspeak_user_email");
  localStorage.removeItem("signspeak_user_name");
  document.cookie = `${COOKIE}=; max-age=0; path=/; SameSite=Lax`;
}

const SAVED_KEY = "signspeak_saved_login";

/** "Save password": remember email + password on this device to prefill the sign-in form. */
export function saveLogin(email: string, password: string): void {
  localStorage.setItem(SAVED_KEY, JSON.stringify({ email: normalizeEmail(email), password }));
}

export function getSavedLogin(): { email: string; password: string } | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(SAVED_KEY) ?? "null");
    return parsed && parsed.email && parsed.password ? parsed : null;
  } catch {
    return null;
  }
}

export function clearSavedLogin(): void {
  localStorage.removeItem(SAVED_KEY);
}

export function getCurrentUser(): { email: string; name: string } | null {
  const email = localStorage.getItem(SESSION_KEY) ?? localStorage.getItem("signspeak_user_email");
  if (!email) return null;
  const name = readAccounts()[email]?.name ?? localStorage.getItem("signspeak_user_name") ?? "Learner";
  return { email, name };
}

export function updateName(email: string, name: string): void {
  const accounts = readAccounts();
  if (accounts[email]) {
    accounts[email].name = name;
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  }
  localStorage.setItem("signspeak_user_name", name);
}
