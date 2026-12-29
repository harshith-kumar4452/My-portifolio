"use client";

import { useState, type FormEvent } from "react";
import { MESSAGE, NAME, reachable } from "@/lib/rules";

type Status = { kind: "idle" | "sending" | "ok" | "err"; text: string };

/** Sends a message to the owner. While the site has no place to keep one, it opens the visitor's mail app with it instead. */
export function ContactForm({ email, open }: { email: string; open: boolean }) {
  const [status, setStatus] = useState<Status>({ kind: "idle", text: "" });
  const [mail, setMail] = useState("");

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (status.kind === "sending") return;
    const form = e.currentTarget, data = Object.fromEntries(new FormData(form)) as Record<string, string>, field = form.elements.namedItem("email") as HTMLInputElement;
    const wrong = reachable(data.email.trim()) ? "" : "Please enter a complete e-mail address.";
    if (wrong) { setMail(""); setStatus({ kind: "err", text: wrong }); field.focus(); return; }
    const letter = `mailto:${email}?subject=${encodeURIComponent(`Message from ${data.name}`)}&body=${encodeURIComponent(`${data.message}\n\n${data.name}\n${data.email}`)}`;
    if (!open) { location.href = letter; setStatus({ kind: "ok", text: "Your mail app has your message now. Press send there, and it reaches me." }); return; }
    setMail(""); setStatus({ kind: "sending", text: "Sending your message." });
    try {
      const r = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data), signal: AbortSignal.timeout(15_000) });
      const answer = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (r.ok && answer.ok) { form.reset(); setStatus({ kind: "ok", text: "Thank you. Your message was sent." }); return; }
      setStatus({ kind: "err", text: answer.error ?? "Your message could not be sent." });
    } catch {
      setStatus({ kind: "err", text: "Your message could not be sent. Are you online?" });
    }
    setMail(letter);
  };

  return (
    <form onInput={() => { if (status.kind === "ok" || status.kind === "err") { setMail(""); setStatus({kind:"idle",text:""}); } }} className="contact-form" action="/api/contact" method="post" onSubmit={submit}>
      <label>Name<input name="name" required minLength={NAME[0]} maxLength={NAME[1]} autoComplete="name" /></label>
      <label>Email<input name="email" type="email" required maxLength={200} autoComplete="email" /></label>
      <label className="wide">Message<textarea name="message" rows={4} required minLength={MESSAGE[0]} maxLength={MESSAGE[1]} /></label>
      <input className="trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <button className="btn solid" data-send={status.kind} aria-busy={status.kind === "sending"} aria-disabled={status.kind === "sending"}>{status.kind === "sending" ? "Sending…" : status.kind === "ok" ? open ? "Sent ✓" : "Open mail app" : status.kind === "err" ? "Try again" : "Send message"}</button>
      <p className={status.kind} role="status">{status.text}{mail && <> It is still here. <a href={mail}>Send it by e-mail</a></>}</p>
    </form>
  );
}
