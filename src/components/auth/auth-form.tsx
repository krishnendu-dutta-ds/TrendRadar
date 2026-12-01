"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Globe, Loader2, Mail, Radar } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/sonner";
import { getFirebaseAuth } from "@/lib/firebase-client";

type Mode = "login" | "signup";

const ERROR_MESSAGES: Record<string, string> = {
  "auth/invalid-email": "That email address is not valid.",
  "auth/user-not-found": "No account exists with that email.",
  "auth/wrong-password": "Incorrect password. Try again.",
  "auth/invalid-credential": "Incorrect email or password.",
  "auth/email-already-in-use": "An account with that email already exists. Sign in instead.",
  "auth/weak-password": "Choose a password with at least 6 characters.",
  "auth/popup-closed-by-user": "The Google sign-in window was closed.",
  "auth/popup-blocked": "Your browser blocked the sign-in popup. Allow popups and retry.",
  "auth/operation-not-allowed": "This sign-in method is not enabled in your Firebase project.",
  "auth/too-many-requests": "Too many attempts. Please wait a minute and try again.",
  "auth/unauthorized-domain": "This domain is not authorized in Firebase Authentication settings.",
};

export function AuthForm({
  mode,
  configured,
  next,
}: {
  mode: Mode;
  configured: boolean;
  next: string;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"email" | "google" | "demo" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function exchangeSession(idToken: string) {
    const response = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(body.error ?? "Could not create a server session.");
    }
    router.push(next);
    router.refresh();
  }

  async function submitEmail(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const auth = getFirebaseAuth();
    if (!auth) {
      setError("Firebase is not configured. Use demo mode below.");
      return;
    }
    setBusy("email");
    try {
      const { createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile } = await import(
        "firebase/auth"
      );
      const credential =
        mode === "signup"
          ? await createUserWithEmailAndPassword(auth, email, password)
          : await signInWithEmailAndPassword(auth, email, password);

      if (mode === "signup" && name.trim()) {
        await updateProfile(credential.user, { displayName: name.trim() });
      }

      const idToken = await credential.user.getIdToken();
      await exchangeSession(idToken);
      toast.success(mode === "signup" ? "Account created" : "Welcome back");
    } catch (caught) {
      const code = (caught as { code?: string }).code ?? "";
      setError(ERROR_MESSAGES[code] ?? (caught instanceof Error ? caught.message : "Sign-in failed."));
      setBusy(null);
    }
  }

  async function submitGoogle() {
    setError(null);
    const auth = getFirebaseAuth();
    if (!auth) {
      setError("Firebase is not configured. Use demo mode below.");
      return;
    }
    setBusy("google");
    try {
      const { GoogleAuthProvider, signInWithPopup } = await import("firebase/auth");
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      const credential = await signInWithPopup(auth, provider);
      const idToken = await credential.user.getIdToken();
      await exchangeSession(idToken);
      toast.success("Signed in with Google");
    } catch (caught) {
      const code = (caught as { code?: string }).code ?? "";
      if (code !== "auth/popup-closed-by-user") {
        setError(ERROR_MESSAGES[code] ?? (caught instanceof Error ? caught.message : "Google sign-in failed."));
      }
      setBusy(null);
    }
  }

  async function startDemo() {
    setError(null);
    setBusy("demo");
    try {
      const response = await fetch("/api/auth/demo", { method: "POST" });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Demo mode is unavailable.");
      }
      router.push(next);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Demo mode is unavailable.");
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      {!configured && (
        <Alert variant="info">
          <Radar />
          <AlertTitle>Firebase is not configured yet</AlertTitle>
          <AlertDescription>
            Add the <code className="rounded bg-white/70 px-1">NEXT_PUBLIC_FIREBASE_*</code> and{" "}
            <code className="rounded bg-white/70 px-1">FIREBASE_SERVICE_ACCOUNT_KEY</code> variables to
            enable Google and email sign-in. Demo mode uses a local file store so you can explore the
            product now.
          </AlertDescription>
        </Alert>
      )}

      <form onSubmit={submitEmail} className="space-y-4">
        {mode === "signup" && (
          <div className="space-y-1.5">
            <Label htmlFor="name">Full name</Label>
            <Input
              id="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ada Lovelace"
              autoComplete="name"
              disabled={!configured}
            />
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@company.com"
            autoComplete="email"
            disabled={!configured}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            {mode === "login" && configured && (
              <Link href="/login" className="text-[11px] text-slate-400 hover:text-slate-600">
                Forgot password?
              </Link>
            )}
          </div>
          <Input
            id="password"
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="At least 6 characters"
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            disabled={!configured}
          />
        </div>

        {error && (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 ring-1 ring-inset ring-rose-100">
            {error}
          </p>
        )}

        <Button type="submit" className="w-full" disabled={!configured || busy !== null}>
          {busy === "email" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Mail className="h-4 w-4" />
          )}
          {mode === "signup" ? "Create account" : "Sign in with email"}
        </Button>
      </form>

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-[10px] uppercase tracking-widest text-slate-400">
          <span className="bg-white px-2">or</span>
        </div>
      </div>

      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={submitGoogle}
        disabled={!configured || busy !== null}
      >
        {busy === "google" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
        Continue with Google
      </Button>

      <Button
        type="button"
        variant={configured ? "ghost" : "default"}
        className="w-full"
        onClick={startDemo}
        disabled={busy !== null}
      >
        {busy === "demo" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radar className="h-4 w-4" />}
        Continue in demo mode
      </Button>

      <p className="text-center text-xs text-slate-500">
        {mode === "signup" ? (
          <>
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-brand-600 hover:underline">
              Sign in
            </Link>
          </>
        ) : (
          <>
            New to TrendRadar?{" "}
            <Link href="/signup" className="font-medium text-brand-600 hover:underline">
              Create an account
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
