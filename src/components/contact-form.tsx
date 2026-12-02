"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, Check, LoaderCircle } from "lucide-react";
import styles from "./contact-form.module.css";

// Web3Forms access keys are public form identifiers, not secret API credentials.
const accessKey = process.env.NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY || "e961d04c-96c8-4539-883d-0490c21bc3b4";

export function ContactForm() {
  const [state, setState] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [feedback, setFeedback] = useState("");
  const busy = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; controller.current?.abort(); };
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    const email = String(data.get("email") || "").trim();
    const message = String(data.get("message") || "").trim();
    if (data.get("botcheck") || !name || !email || !message) {
      setState("error"); setFeedback("Please complete your name, email, and message."); return;
    }
    busy.current = true; setState("sending"); setFeedback("Sending your message…");
    const abort = new AbortController(); controller.current = abort;
    const timer = window.setTimeout(() => abort.abort(), 15000);
    try {
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
        signal: abort.signal,
        body: JSON.stringify({ access_key: accessKey, name, email, message, subject: "New portfolio message", from_name: "Gera Portfolio", botcheck: "" }),
      });
      const result = await response.json();
      if (!response.ok || result?.success !== true) throw new Error("Submission not accepted");
      if (mounted.current) {
        setState("success"); setFeedback("Thank you. Your message has been submitted. I'll reply to your email."); form.reset();
      }
    } catch {
      if (mounted.current) { setState("error"); setFeedback("We couldn't confirm delivery. Your message is still here. Please try again later or email me directly."); }
    } finally {
      window.clearTimeout(timer); busy.current = false; controller.current = null;
    }
  }
  return <div className={styles.panel}>
    <span className={styles.eyebrow}>A conversation starts here</span>
    <h3>What are you building?</h3>
    <p className={styles.intro}>A role, a project, or a technical challenge. Tell me a little about it.</p>
    <form onSubmit={submit} aria-label="Send Gera a message" aria-busy={state === "sending"}>
      <fieldset disabled={state === "sending"}>
        <div className={styles.row}>
          <label htmlFor="contact-name">Name<input id="contact-name" name="name" autoComplete="name" required maxLength={100} placeholder="Your name" /></label>
          <label htmlFor="contact-email">Email<input id="contact-email" name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@company.com" /></label>
        </div>
        <label htmlFor="contact-message">Message<textarea id="contact-message" name="message" required maxLength={5000} rows={4} placeholder="I'd like to talk about…" /></label>
        <input className={styles.honeypot} type="checkbox" name="botcheck" tabIndex={-1} aria-hidden="true" autoComplete="off" />
        <button type="submit">{state === "sending" ? <><LoaderCircle size={17} className={styles.spinner} aria-hidden="true"/> Sending…</> : <>Send message <ArrowUpRight size={17} aria-hidden="true"/></>}</button>
      </fieldset>
      <div className={styles.feedback} data-state={state} role="status" aria-live="polite" aria-atomic="true">{state === "success" && <Check size={16} aria-hidden="true"/>}{feedback}</div>
      <p className={styles.privacy}>Your details are used to respond to this message. Submissions are processed by <a href="https://web3forms.com/privacy" target="_blank" rel="noopener noreferrer">Web3Forms</a>. Prefer email? <a href="mailto:anggaragera@gmail.com">Write directly.</a></p>
    </form>
  </div>;
}
