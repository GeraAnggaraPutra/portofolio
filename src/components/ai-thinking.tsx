"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Sparkles } from "lucide-react";
import { useT } from "@/lib/i18n";
import styles from "./ai-thinking.module.css";

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Runs `play` once the element is on screen; `play` should check `alive()` between steps. */
function useOnScreen(play: (alive: () => boolean) => Promise<void> | void) {
  const ref = useRef<HTMLDivElement>(null);
  const run = useRef(play); run.current = play;
  useEffect(() => {
    const el = ref.current; if (!el) return;
    let alive = true, started = false;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !started) { started = true; void run.current(() => alive); }
    }, { threshold: .35 });
    io.observe(el);
    return () => { alive = false; io.disconnect(); };
  }, []);
  return ref;
}

function Shimmer({ text }: { text: string }) {
  return <span className={styles.shimmer} aria-hidden="true">{[...text].map((c, i) => <span key={i} style={{ animationDelay: `${i * .035}s` }}>{c}</span>)}</span>;
}

const heroThoughts = ["Reading the failure modes…", "Making retries idempotent…", "Drawing service boundaries…", "Adding the signals to debug it…"];

export function HeroThinking() {
  const t = useT();
  const [i, setI] = useState(0);
  const [done, setDone] = useState(false);
  const ref = useOnScreen(async alive => {
    if (reducedMotion()) { setDone(true); return; }
    while (alive()) {
      for (let k = 0; k < heroThoughts.length && alive(); k++) { setDone(false); setI(k); await sleep(1800); }
      if (!alive()) return;
      setDone(true); await sleep(4200);
    }
  });
  return (
    <div ref={ref} className="mono mt-6 flex min-h-6 items-center gap-2 text-[0.78rem] sm:text-sm" role="status" aria-live="polite">
      <Sparkles size={15} className="shrink-0 text-amber-300" aria-hidden="true" />
      {done
        ? <span className="text-zinc-400">Thought for 7.2s <span className="text-zinc-600">·</span> <span className="text-zinc-300">correct, observable, recoverable</span></span>
        : <><span className="sr-only">Thinking</span><Shimmer text={t(heroThoughts[i])} /></>}
    </div>
  );
}

export function ThoughtProcess({ thoughts, seconds }: { thoughts: readonly string[]; seconds: string }) {
  const [shown, setShown] = useState(0);
  const [done, setDone] = useState(false);
  const [open, setOpen] = useState(true);
  const ref = useOnScreen(async alive => {
    if (reducedMotion()) { setShown(thoughts.length); setDone(true); return; }
    await sleep(350);
    for (let k = 1; k <= thoughts.length && alive(); k++) { setShown(k); await sleep(850); }
    if (alive()) setDone(true);
  });
  return (
    <div ref={ref} className="border-t border-white/[0.07] px-6 py-4 sm:px-8">
      <button type="button" onClick={() => done && setOpen(o => !o)} aria-expanded={open} className="mono inline-flex min-h-8 items-center gap-2 text-xs text-amber-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300">
        {done
          ? <>Thought for {seconds} <ChevronDown size={14} className={`transition-transform ${open ? "" : "-rotate-90"}`} aria-hidden="true" /></>
          : <><span className={styles.dot} /><span className={styles.dot} /><span className={styles.dot} /> <Shimmer text="Thinking…" /></>}
      </button>
      {open && <ol className="mt-3 space-y-1.5 border-l border-amber-300/20 pl-4">
        {thoughts.map((t, k) => <li key={t} data-on={k < shown} className={`${styles.line} text-sm leading-6 text-zinc-400`}>{t}</li>)}
      </ol>}
    </div>
  );
}

const qa = [
  {
    q: "How do you make a retried request safe?",
    steps: ["Looking for side effects…", "Choosing the idempotency boundary…"],
    a: "I give the operation a stable key, enforce it with a unique constraint, and do the write and its state change in one transaction. A retry then finds the existing result instead of applying the change twice.",
  },
  {
    q: "Queue or database jobs?",
    steps: ["Weighing delivery against state…", "Checking what must stay consistent…"],
    a: "If the work needs durable state, merging, or must commit with my data, I start with database jobs claimed with SKIP LOCKED plus an outbox. I add a broker when fan-out or throughput needs it, not before.",
  },
  {
    q: "How do you debug a production incident?",
    steps: ["Finding the request ID…", "Correlating logs, metrics, and queries…"],
    a: "Start from evidence: the request ID across service logs, then latency and error metrics around that time, then the slow or failing query. I fix the cause, add the signal that was missing, and write down what we learned.",
  },
  {
    q: "How do you design a service boundary?",
    steps: ["Asking who owns the rule…", "Separating policy from transactions…"],
    a: "Each rule has one owner. The service that owns the data owns its writes; others ask through an API instead of reading its database. That keeps changes local and stops two copies of the truth from drifting.",
  },
  {
    q: "What makes an API pleasant to integrate?",
    steps: ["Thinking like the client…", "Reviewing errors and contracts…"],
    a: "Predictable names, consistent error shapes with clear messages, pagination and filtering that behave the same everywhere, and documentation that is generated from the code so it never goes stale.",
  },
  {
    q: "How do you keep payroll calculations correct?",
    steps: ["Listing every input to the run…", "Checking what can change mid-period…"],
    a: "I treat a payroll run as a snapshot: inputs are locked when the run starts, each component is calculated from that snapshot, and the result is stored with the rules that produced it. Re-running gives the same answer, and corrections become a new, traceable run.",
  },
  {
    q: "How do you stop two people taking the last item in stock?",
    steps: ["Finding the race…", "Moving the check into the database…"],
    a: "The stock check and the deduction happen in one statement or one locked transaction, never as a read in the app followed by a write. A constraint stops the count from going below zero, so the second request fails cleanly instead of overselling.",
  },
  {
    q: "How do you design an approval workflow?",
    steps: ["Mapping who can approve what…", "Modelling states and transitions…"],
    a: "I model it as a state machine with explicit transitions, so a request can only move forward through allowed steps. Every decision is recorded with who made it and when, and the approver is resolved from rules rather than hard-coded names.",
  },
  {
    q: "How do you handle recurring billing, like memberships?",
    steps: ["Separating plans from charges…", "Planning for failed payments…"],
    a: "Plans, subscriptions and charges are separate records. A scheduled job creates each charge once using an idempotency key, payment results update the subscription state, and failed payments follow a clear retry and grace-period path instead of silently expiring access.",
  },
  {
    q: "What do you add before a service goes to production?",
    steps: ["Thinking about the first incident…", "Checking what we can see…"],
    a: "Structured logs with a request ID, metrics for latency and errors, health checks, sensible timeouts, and a dashboard someone can read at 3 a.m. Then migrations that can roll forward safely, and a short note on how to operate it.",
  },
  {
    q: "How do you handle a large export without timing out?",
    steps: ["Estimating the size…", "Moving work out of the request…"],
    a: "The request only starts a job and returns an ID. A worker streams rows in batches, writes the file to storage, and reports progress, so the user can follow it, leave the page, and download the result when it is ready.",
  },
] as const;

export function AskBackend() {
  const t = useT();
  const [showAll, setShowAll] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const [step, setStep] = useState("");
  const [answer, setAnswer] = useState("");
  const [phase, setPhase] = useState<"idle" | "thinking" | "typing" | "done">("idle");
  const token = useRef(0);

  const ask = async (k: number) => {
    const id = ++token.current, live = () => id === token.current;
    setActive(k); setAnswer("");
    const steps = qa[k].steps.map(t), a = t(qa[k].a);
    if (reducedMotion()) { setAnswer(a); setPhase("done"); return; }
    setPhase("thinking");
    for (const s of steps) { if (!live()) return; setStep(s); await sleep(1000); }
    if (!live()) return;
    setPhase("typing");
    for (let n = 1; n <= a.length; n += 2) { if (!live()) return; setAnswer(a.slice(0, n)); await sleep(14); }
    if (live()) { setAnswer(a); setPhase("done"); }
  };
  useEffect(() => () => { token.current++; }, []);

  return (
    <section id="ask" className="container-x pt-24 sm:pt-32" aria-labelledby="ask-heading">
      <div className="grid gap-8 rounded-[1.75rem] border border-white/10 bg-[#eeeeee]/90 p-6 sm:p-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-12">
        <div>
          <p className="mono text-[0.68rem] font-medium uppercase tracking-[0.24em] text-amber-400">Ask my backend</p>
          <h2 id="ask-heading" className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">How I think about backend work.</h2>
          <p className="mt-4 text-sm leading-7 text-zinc-400">Pick a question. The answers are written by me from systems I have built, not generated on the fly.</p>
          <div className="mt-6 flex flex-col gap-2">
            {qa.slice(0, showAll ? qa.length : 4).map(({ q }, k) => (
              <button key={q} type="button" onClick={() => void ask(k)} aria-pressed={active === k}
                className={`min-h-11 rounded-xl border px-4 py-2.5 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 ${active === k ? "border-amber-300/50 bg-amber-300/10 text-amber-100" : "border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/25 hover:text-white"}`}>
                {q}
              </button>
            ))}
            <button type="button" onClick={() => setShowAll(v => !v)} aria-expanded={showAll}
              className="group mono mt-1 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 text-[0.68rem] uppercase tracking-[0.18em] text-zinc-400 transition-colors hover:border-white/30 hover:text-white">
              <ChevronDown size={15} className={`transition-transform duration-500 ${showAll ? "rotate-180" : "group-hover:translate-y-0.5"}`} aria-hidden="true" />
              {showAll ? "Show fewer questions" : `Show ${qa.length - 4} more questions`}
            </button>
          </div>
        </div>
        <div className="min-h-[18rem] rounded-2xl border border-white/10 bg-black/30 p-5 sm:p-7">
          <div className="mono flex items-center gap-2 border-b border-white/10 pb-3 text-[0.65rem] uppercase tracking-[0.2em] text-zinc-500">
            <span className="size-2 rounded-full bg-emerald-400/80" aria-hidden="true" /> gera@backend ~ answers
          </div>
          {active === null
            ? <p className="mt-6 text-sm leading-7 text-zinc-500">Choose a question on the left to see how I reason about it.</p>
            : <div className="mt-5">
              <p className="text-sm font-medium text-white">{qa[active].q}</p>
              <p className="mono mt-3 min-h-6 text-xs text-amber-300" aria-hidden="true">
                {phase === "thinking"
                  ? <><span className={styles.dot} /><span className={styles.dot} /><span className={styles.dot} /> <Shimmer text={step} /></>
                  : "Thought for 2.1s"}
              </p>
              <p className={`mt-3 text-sm leading-7 text-zinc-300 ${phase === "typing" ? styles.caret : ""}`}>{answer}</p>
              <p className="sr-only" aria-live="polite" aria-atomic="true">{phase === "done" ? t(qa[active].a) : ""}</p>
            </div>}
        </div>
      </div>
    </section>
  );
}

const trace = [
  ["Client", "request received with a session token"],
  ["Strip", "client-supplied identity headers removed"],
  ["Introspect", "session valid · user and company injected"],
  ["RBAC", "menu and control permission allowed"],
  ["Sign", "HMAC over method, path, time, and nonce"],
  ["Service", "signature fresh · company-scoped query · 200 OK"],
] as const;

export function GatewayTrace() {
  const [at, setAt] = useState(-1);
  const ref = useOnScreen(async alive => {
    if (reducedMotion()) { setAt(trace.length - 1); return; }
    while (alive()) {
      for (let k = 0; k < trace.length && alive(); k++) { setAt(k); await sleep(950); }
      await sleep(2200);
    }
  });
  return (
    <div ref={ref} className="mt-6 rounded-2xl border border-white/10 bg-[#eeeeee]/80 p-5 sm:p-6">
      <p className="mono text-[0.62rem] uppercase tracking-[0.2em] text-amber-300">Live request trace · illustrative</p>
      <ol className="mt-4 flex gap-1.5 sm:gap-2" aria-label="Gateway steps">
        {trace.map(([label], k) => <li key={label} className={styles.stage} data-on={k === at} data-done={k < at}>{label}</li>)}
      </ol>
      <p className="mono mt-4 min-h-6 text-xs text-zinc-400 sm:text-sm" aria-hidden="true">
        {at >= 0 && <><span className="text-amber-300">›</span> {trace[at][1]}</>}
      </p>
    </div>
  );
}
