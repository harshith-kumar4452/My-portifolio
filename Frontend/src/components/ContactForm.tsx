"use client";

import { useState, type FormEvent } from "react";
import { SITE } from "@/lib/site";

type Status = { kind: "idle" | "sending" | "ok" | "err"; msg: string };

/** Posts to the existing /api/contact endpoint, which validates and stores the message. */
export function ContactForm() {
  const [status, setStatus] = useState<Status>({ kind: "idle", msg: "" });

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setStatus({ kind: "sending", msg: "Sending…" });
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || "Your message could not be sent.");
      form.reset();
      setStatus({ kind: "ok", msg: "Thank you. Your message was sent." });
    } catch (err) {
      const reason = err instanceof Error ? err.message : "Your message could not be sent.";
      setStatus({ kind: "err", msg: `${reason} You can also email ${SITE.email}.` });
    }
  };

  return (
    <form className="contact-form" onSubmit={submit}>
      <label>Name<input name="name" required minLength={2} maxLength={100} autoComplete="name" /></label>
      <label>Email<input name="email" type="email" required maxLength={200} autoComplete="email" /></label>
      <label className="wide">Message<textarea name="message" rows={4} required minLength={10} maxLength={5000} /></label>
      <input className="trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <button className="btn solid" disabled={status.kind === "sending"}>Send message</button>
      <p className={status.kind} role="status">{status.msg}</p>
    </form>
  );
}
