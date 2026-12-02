"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useReducer, useState } from "react";
import { ArrowUpRight, Check, GitBranch, RotateCcw, ShieldCheck } from "lucide-react";
import { approvalDemoReducer, initialDemo, countWorkingDays, type DemoRole } from "@/lib/approval-demo";
import styles from "./approval-demo.module.css";

export function ApprovalDemo() {
  const reduceMotion = useReducedMotion();
  const [scenario, setScenario] = useState<"approve" | "revise">("approve");
  const [state, dispatch] = useReducer(approvalDemoReducer, initialDemo);
  const [role, setRole] = useState<DemoRole>("Employee");
  const [startDate, setStartDate] = useState("2027-01-04");
  const [endDate, setEndDate] = useState("2027-01-06");
  const days = countWorkingDays(startDate, endDate);
  const [reason, setReason] = useState("Personal leave");
  const [note, setNote] = useState("");
  const editable = state.status === "DRAFT" || state.status === "REVISION_REQUESTED";
  const pending = state.status === "WAITING_APPROVAL" || state.status === "PARTIALLY_APPROVED";
  const currentApprover = state.approved === 0 ? "Manager" : "HR";
  const canDecide = pending && role === currentApprover;
  const available = 12 - state.held - state.used;
  function reset() {
    dispatch({ type: "reset" }); setRole("Employee"); setStartDate("2027-01-04"); setEndDate("2027-01-06"); setReason("Personal leave"); setNote("");
  }
  return (
    <section id="approval-demo" className={styles.demo} aria-labelledby="demo-title">
      <header className={styles.heading}>
        <div><span className={styles.eyebrow}>Interactive demo · Sample data</span><h3 id="demo-title">One request. Every decision matters.</h3><p>Step into both sides of a leave request. See what happens to approvals, reserved days, and attendance.</p></div>
        <button type="button" onClick={reset} className={styles.reset}><RotateCcw size={16} aria-hidden="true" /> Reset demo</button>
      </header>
      <div className={styles.guide}>
        <span className={styles.eyebrow}>Choose a guided scenario</span>
        <div className={styles.scenarios}>
          <button type="button" aria-pressed={scenario === "approve"} onClick={() => { reset(); setScenario("approve"); }}>01 · Approve a request</button>
          <button type="button" aria-pressed={scenario === "revise"} onClick={() => { reset(); setScenario("revise"); }}>02 · Handle a revision</button>
          <a href="#delivery-recovery">03 · Recover a delivery ↗</a>
        </div>
        <p aria-live="polite"><strong>Next step. </strong>{state.status === "DRAFT" ? "Choose dates and submit as Employee. The balance will be reserved." : state.status === "REVISION_REQUESTED" ? "Switch to Employee, adjust the dates, and submit the revision. Earlier approvals remain." : pending ? scenario === "revise" && state.approved === 1 && !state.events.some(event => event.startsWith("Revision submitted")) ? "Switch to HR, add a note, and choose Request revision. Watch the reserved balance stay in place." : `Switch to ${currentApprover} and approve. ${state.approved === 0 ? "The request then moves to HR." : "Final approval commits the reserved days."}` : state.status === "APPROVED" ? "Complete. Reserved days are now used. Try the revision scenario or explore delivery recovery." : "This request has ended. Reset to try another scenario."}</p>
      </div>
      <fieldset className={styles.roles}><legend>Explore as</legend>{(["Employee", "Manager", "HR"] as const).map((item) => <label key={item} className={role === item ? styles.selected : ""}><input type="radio" name="demo-role" value={item} checked={role === item} onChange={() => { setRole(item); setNote(""); }} /><span>{item}</span></label>)}</fieldset>
      <div className={styles.workspace}>
        <div className={styles.request}>
          <div className={styles.cardHeading}><span>LEAVE / DEMO-001</span><span className={styles.status}>{state.status.replaceAll("_", " ")}</span></div>
          <h4>{role === "Employee" ? "Your leave request" : "Review the request"}</h4>
          <p className={styles.muted}>Annual leave · Sample employee</p>
          {role === "Employee" && editable ? <form onSubmit={(event) => { event.preventDefault(); dispatch({ type: "submit", role, days: Number(days), reason, startDate, endDate }); }}>
            <div className={styles.dateRange}><label className={styles.field}>Start date<input type="date" required value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label><label className={styles.field}>End date<input type="date" required min={startDate} value={endDate} onChange={(event) => setEndDate(event.target.value)} /></label></div><p className={styles.feedback}>{days} working days - Weekends excluded</p><p className={styles.muted}>Sample schedule: Monday-Friday, no holidays. Choose a range within the 12-day balance.</p>
            <label className={styles.field}>Reason<textarea required maxLength={300} rows={2} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
            {state.status === "REVISION_REQUESTED" && <p className={styles.feedback}>Revision note: {state.note}</p>}
            <button type="submit" className={styles.primary}>{state.status === "DRAFT" ? "Submit request" : "Submit revision"}<ArrowUpRight size={17} aria-hidden="true" /></button>
          </form> : <div className={styles.summary}><strong>{state.days} working days</strong><p>{state.startDate} to {state.endDate}</p><p>{state.reason}</p>{state.note && <p>Decision note: {state.note}</p>}</div>}
          {role !== "Employee" && <div className={styles.decision}>
            <label className={styles.field}>Decision note<textarea rows={2} maxLength={300} value={note} disabled={!canDecide} placeholder="Required for revision or rejection" onChange={(event) => setNote(event.target.value)} /></label>
            <div className={styles.actions}>{(["approve", "revise", "reject"] as const).map((type) => <button key={type} type="button" disabled={!canDecide} className={type === "approve" ? styles.primary : ""} onClick={() => { dispatch({ type, role, note }); setNote(""); }}>{type === "approve" ? "Approve" : type === "revise" ? "Request revision" : "Reject"}</button>)}</div>
            {!canDecide && <p className={styles.muted}>{pending ? `Waiting for ${currentApprover}. Earlier steps must be approved first.` : "Decisions become available when this request is awaiting your approval."}</p>}
          </div>}
          {role === "Employee" && (pending || state.status === "REVISION_REQUESTED") && <button className={styles.cancel} type="button" onClick={() => dispatch({ type: "cancel", role })}>Cancel pending request</button>}
          {role === "Employee" && pending && <button className={styles.switch} type="button" onClick={() => setRole(currentApprover)}>Continue as {currentApprover} <ArrowUpRight size={15} aria-hidden="true" /></button>}
        </div>
        <aside className={styles.flow} aria-label="Approval route and balance">
          <div className={styles.routeTitle}><GitBranch size={18} aria-hidden="true" /><h4>The approval route</h4></div>
          <ol className={styles.route}>{["Employee", "Manager", "HR"].map((item, index) => {
            const done = index === 0 ? state.status !== "DRAFT" : state.approved >= index;
            const active = index === 0 ? editable : pending && index === state.approved + 1;
            return <li key={item} data-active={active}><span className={styles.node}>{done ? <Check size={16} aria-hidden="true" /> : `0${index + 1}`}</span><div><strong>{item}</strong><p>{index === 0 ? "Create & revise" : state.approved >= index ? "Approved" : active ? "Awaiting decision" : "Sequential approval"}</p></div></li>;
          })}</ol>
          <div className={styles.balance}><span className={styles.eyebrow}>Master Service · Balance ledger</span><div className={styles.numbers}><div><strong>{available}</strong><span>Available</span></div><div><strong>{state.held}</strong><span>Reserved</span></div><div><strong>{state.used}</strong><span>Used</span></div></div><div className={styles.balanceTrack} aria-hidden="true"><span style={{ width: `${available / 12 * 100}%` }} /><span style={{ width: `${state.held / 12 * 100}%` }} /><span style={{ width: `${state.used / 12 * 100}%` }} /></div><p className={styles.muted}>12 days in this sample policy. Submission reserves days; final approval commits them.</p></div>
        </aside>
      </div>
      <div className={styles.notice} role="status" aria-live="polite" aria-atomic="true"><ShieldCheck size={19} aria-hidden="true" /><motion.span key={state.message} initial={{opacity: reduceMotion ? 1 : 0, y: reduceMotion ? 0 : 5}} animate={{opacity:1,y:0}} transition={{duration:.25}}>{state.message}</motion.span></div>
      <details className={styles.events}><summary>Follow the service events <span>{state.events.length.toString().padStart(2, "0")}</span></summary><ol>{state.events.map((event, index) => <li key={`${index}-${event}`}><span>{String(index + 1).padStart(2, "0")}</span>{event}</li>)}</ol></details>
      <p className={styles.disclaimer}>A local simulation of the verified leave workflow, not a live HR system. Two approvers and 12 days are sample configuration. This sample counts Monday-Friday inclusively; production uses employee schedules, OFF days, and applicable rules. This demo covers submission, sequential decisions, revision, and pending cancellation.</p>
    </section>
  );
}
