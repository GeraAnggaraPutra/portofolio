"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Activity, Database, FileText, GitBranch, RotateCcw, ShieldCheck } from "lucide-react";
import { RequestFlow, DeliveryTrace } from "./request-flow";
import styles from "./system-explorer.module.css";

const services = [
  { name: "API Gateway", icon: ShieldCheck, label: "The public boundary", detail: "Routes public requests, introspects identity with Master Service, checks menu permissions, and signs upstream requests. Business calculations stay in their owning service.", why: "One controlled entry point keeps authentication and routing consistent." },
  { name: "Master Service", icon: Database, label: "Rules and reference data", detail: "Owns employees, company context, approval configuration, schedules, and the leave balance ledger. Transaction Service uses internal service contracts to obtain this context.", why: "Shared HR rules have an explicit owner instead of being reimplemented in each service." },
  { name: "Transaction Service", icon: GitBranch, label: "Business execution", detail: "Handles requests, approvals, attendance, patrol, and payroll. A separate performance worker processes persistent jobs and stores calculated results with delivery work in an outbox.", why: "The result can be committed locally even when its downstream delivery must wait. Performance processing is separate from payroll calculation." },
  { name: "Report Service", icon: FileText, label: "Read models and documents", detail: "Receives calculated performance batches through an internal API and stores them in its own database. It also receives payslip snapshots and runs asynchronous document generation.", why: "Dashboard reads use prepared results. Report does not recalculate performance or read another service’s database directly." },
  { name: "Observability", icon: Activity, label: "Signals across services", detail: "Prometheus measures worker activity and delivery outcomes. Structured logs and request IDs support investigation through Loki and Grafana.", why: "A pending delivery needs to be visible, not mistaken for successful synchronization." },
];
const journey = [
  { service: 0, title: "A protected request arrives", body: "Gateway validates access and routes the request to its business owner. This walkthrough follows a change that requires performance recalculation." },
  { service: 1, title: "Resolve the business context", body: "Master provides the relevant reference data and rules through service contracts. This is a dependency call, not a mandatory hop for every endpoint." },
  { service: 2, title: "Commit the business change", body: "Transaction handles the operational change. Persistent events and jobs decouple performance recalculation from the original request." },
  { service: 2, title: "Calculate, then queue delivery", body: "The performance worker claims work, computes results, and records delivery in a database outbox. The outbox is a durable list of results waiting to be sent." },
  { service: 3, title: "Publish a prepared read model", body: "A dispatcher sends a batch to Report’s internal API. Report upserts results by identity and version in its own database; Transaction marks successful delivery as sent." },
  { service: 4, title: "Observe the whole lifecycle", body: "Metrics distinguish delivery errors, retries, and successes. The original HTTP request and asynchronous delivery are separate stages, not one long synchronous call." },
];

export function SystemExplorer() {
  const [selected, setSelected] = useState(0);
  const [step, setStep] = useState(-1);
  const [mode, setMode] = useState<"duplicate" | "outbox">("duplicate");
  const [requests, setRequests] = useState(0);
  const [delivery, setDelivery] = useState<"idle" | "pending" | "retry" | "sent" | "sending">("idle");
  const [offline, setOffline] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    const navigate = () => { if (window.location.hash === "#delivery-recovery") setMode("outbox"); };
    navigate(); window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  const service = services[selected];
  const sending = delivery === "sending";
  useEffect(() => {
    if (delivery !== "sending") return;
    const timer = window.setTimeout(() => setDelivery(offline ? "retry" : "sent"), reduce ? 0 : 1350);
    return () => window.clearTimeout(timer);
  }, [delivery, offline, reduce]);
  function advance() { const next = (step + 1) % journey.length; setStep(next); setSelected(journey[next].service); }
  function reset() { setRequests(0); setDelivery("idle"); setOffline(false); setAttempts(0); }
  const status = mode === "duplicate"
    ? requests === 0 ? "Send a sample patrol inspection to begin." : requests === 1 ? "Inspection stored once. Send the identical request again." : "Existing inspection returned. Same employee, company, and idempotency key; no second inspection inserted."
    : delivery === "idle" ? "Queue a calculated performance result, then attempt delivery."
    : delivery === "sending" ? `Attempt ${attempts} in flight. The outbox retains the result until acknowledgement.`
    : delivery === "pending" ? "Result committed locally. One outbox item is awaiting delivery."
    : delivery === "retry" ? offline ? "Report is unavailable. Delivery failed; work remains in the outbox. Restore Report availability, then run the retry." : "Report is available again. The retained result is ready for an eligible retry."
    : "Report accepted the result. The read model is stored and the outbox item is marked sent.";
  return <section className={styles.explorer} id="system-explorer" aria-labelledby="explorer-title">
    <header><span className={styles.eyebrow}>Interactive architecture · Source-informed simulation</span><h2 id="explorer-title">Follow the work. Understand the boundaries.</h2><p>Select a service to explore its ownership, or walk through an operational change and its asynchronous reporting path.</p></header>
    <div className={styles.services} aria-label="Explore service responsibilities">{services.map(({name, icon: Icon}, index) => <button type="button" key={name} aria-pressed={selected === index} onClick={() => setSelected(index)}><Icon size={22} aria-hidden="true"/><span>0{index + 1}</span><strong>{name}</strong><i aria-hidden="true" /></button>)}</div>
    <RequestFlow step={step} onAdvance={advance} title={step < 0 ? "Follow one request, step by step" : journey[step].title} description={step < 0 ? "Use the control directly below the map. The highlighted connection shows what happens at each step." : journey[step].body} />
    <div className={styles.details}>
      <AnimatePresence mode="wait" initial={false}><motion.article key={selected} initial={{opacity: reduce ? 1 : 0, y: reduce ? 0 : 8}} animate={{opacity:1,y:0}} exit={{opacity:reduce ? 1 : 0}} transition={{duration:.18}}><span className={styles.eyebrow}>{service.label}</span><h3>{service.name}</h3><p>{service.detail}</p><div className={styles.reason}><strong>Why this boundary matters</strong><p>{service.why}</p></div></motion.article></AnimatePresence>

    </div>
    <div id="delivery-recovery" className={styles.lab}>
      <div className={styles.labHeading}><div><span className={styles.eyebrow}>Resilience lab</span><h3>Make something go wrong.</h3></div><button type="button" onClick={reset}><RotateCcw size={15} aria-hidden="true"/>Reset simulation</button></div>
      <div className={styles.modes}>{(["duplicate", "outbox"] as const).map(item => <button type="button" key={item} disabled={sending} aria-pressed={mode === item} onClick={() => setMode(item)}>{item === "duplicate" ? "01 · Duplicate inspection" : "02 · Report unavailable"}</button>)}</div>
      <p className={styles.scenarioHint}>{mode === "duplicate" ? "Try it: send the inspection twice. Compare requests sent with inspections stored." : "Try it: enable unavailability → queue a result → attempt delivery → restore availability → run the retry."}</p>
      <div className={styles.labGrid}>
        <div><h4>{mode === "duplicate" ? "Two sends. One inspection." : "A delivery failure is not a lost result."}</h4><p>{mode === "duplicate" ? "A mobile client may resend an inspection after losing the response. For this patrol path, Transaction looks up the existing inspection using employee context, company, and idempotency key; the database also prevents a duplicate insert." : "Transaction’s performance dispatcher sends calculated results in batches. If Report cannot accept them, failed delivery is recorded and retryable work remains in the database. Recovery does not require recalculating the original result."}</p>

        </div>
        <div className={styles.telemetry}><span className={styles.eyebrow}>Simulated state · Not production metrics</span>          {mode === "duplicate" ? <><code className={styles.key}>Sample key: same-inspection / same-company</code><button className={styles.primary} type="button" onClick={() => setRequests(n => n + 1)}>{requests ? "Resend identical request" : "Send inspection"}</button></> : <><label className={styles.toggle}><input type="checkbox" disabled={sending} checked={offline} onChange={event => setOffline(event.target.checked)}/> Simulate Report Service unavailable</label><div className={styles.controls}><button type="button" disabled={delivery !== "idle"} onClick={() => setDelivery("pending")}>Queue calculated result</button><button type="button" className={styles.primary} disabled={sending || delivery === "idle" || delivery === "sent" || (delivery === "retry" && offline)} onClick={() => {setAttempts(n => n + 1);setDelivery("sending");}}>{sending ? "Delivering…" : delivery === "retry" ? "Run eligible retry" : "Attempt delivery"}</button></div></>}
<div className={styles.counters}>{(mode === "duplicate" ? [[requests,"Requests sent"],[requests ? 1 : 0,"Inspections stored"]] : [[attempts,"Delivery attempts"],[delivery === "pending" || delivery === "retry" || sending ? 1 : 0,"Pending items"],[delivery === "sent" ? 1 : 0,"Report records"]]).map(([value,label]) => <div key={label}><motion.strong key={`${label}-${value}`} initial={{opacity:reduce ? 1 : .4, y:reduce ? 0 : 5}} animate={{opacity:1,y:0}}>{value}</motion.strong><span>{label}</span></div>)}</div>{mode === "outbox" && <DeliveryTrace sending={sending} offline={offline} state={delivery} attempt={attempts} />}<div className={styles.signal} data-error={mode === "outbox" && delivery === "retry"} role="status"><Activity size={18} aria-hidden="true"/><p>{status}</p></div></div>
      </div>
      <div className={styles.notes}><p><strong>{mode === "duplicate" ? "Idempotency has a scope." : "Retries have limits."}</strong> {mode === "duplicate" ? "This models the verified patrol inspection path, not a global guarantee for every API. The sample key is a readable label; production validates its UUID format." : "The real dispatcher uses configured retry timing and attempt limits. Exhausted work can become DEAD; this demo shows a transient failure before that limit. DEAD items are not continuously retried automatically."}</p><p><strong>{mode === "duplicate" ? "No extra broker is needed for this check." : "Why a database outbox?"}</strong> {mode === "duplicate" ? "The uniqueness constraint and existing-record lookup operate at the write boundary. They solve duplicate inspection creation, not message delivery." : "Durable delivery work is stored alongside local results. This implementation polls PostgreSQL rather than RabbitMQ. It avoids a separate broker here, while still requiring database capacity, retry handling, and monitoring."}</p>{mode === "outbox" && <p><strong>Replay protection at Report.</strong> Results are upserted by ID. Updates require a newer source version, or a newer metrics schema version at the same source version. Repeated delivery does not create another row. This is not an exactly-once delivery claim.</p>}</div>
    </div>
    <p className={styles.footnote}>Local, deterministic educational simulations. Timing is controlled by you. No production requests, credentials, customer data, or infrastructure changes.</p>
  </section>;
}
