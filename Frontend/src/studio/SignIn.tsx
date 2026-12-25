"use client";

import { useActionState } from "react";
import { signIn } from "@/lib/studio/actions";

export function SignIn() {
  const [problem, send, busy] = useActionState(signIn, null);
  return (
    <main className="door">
      <h1>Portfolio Studio</h1>
      <p>For the owner of this site.</p>
      <form action={send}>
        <div className="field"><label htmlFor="email">Email address</label><input id="email" name="email" type="email" autoComplete="username" required autoFocus /></div>
        <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required aria-describedby={problem ? "problem" : undefined} /></div>
        {problem && <p className="bad" id="problem" role="alert">{problem}</p>}
        <button className="button main" disabled={busy}>{busy ? "Signing in" : "Sign in"}</button>
      </form>
      <p className="help">Forgotten the password? Set a new one in the Supabase dashboard, under Authentication.</p>
    </main>
  );
}
