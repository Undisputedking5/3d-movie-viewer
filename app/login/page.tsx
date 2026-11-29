export const dynamic = "force-dynamic";

import { Suspense } from "react";
import LoginForm from "@/components/LoginForm";
import { githubEnabled } from "@/lib/auth";
import { DEMO_ACCOUNT } from "@/lib/userStore";

export const metadata = { title: "Sign in — Viti254" };

export default function LoginPage() {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-12">
      <Suspense>
        <LoginForm github={githubEnabled} demo={DEMO_ACCOUNT ? { email: DEMO_ACCOUNT.email, password: DEMO_ACCOUNT.password } : null} />
      </Suspense>
    </div>
  );
}
