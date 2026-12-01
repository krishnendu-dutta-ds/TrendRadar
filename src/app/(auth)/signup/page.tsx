import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthForm } from "@/components/auth/auth-form";
import { getCurrentUser } from "@/lib/auth";
import { isFirebaseConfigured } from "@/lib/config";

export const metadata: Metadata = { title: "Create account" };
export const dynamic = "force-dynamic";

export default async function SignupPage() {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Create your account</h1>
        <p className="text-sm text-slate-500">
          Start tracking search trends and generating content opportunities.
        </p>
      </div>
      <AuthForm mode="signup" configured={isFirebaseConfigured()} next="/dashboard" />
    </div>
  );
}
