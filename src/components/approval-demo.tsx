"use client";

import { useReducer, useState } from "react";
import { ArrowUpRight, Check, GitBranch, RotateCcw, ShieldCheck } from "lucide-react";
import { approvalDemoReducer, initialDemo, type DemoRole } from "@/lib/approval-demo";
import styles from "./approval-demo.module.css";

export function ApprovalDemo() {
  const [state, dispatch] = useReducer(approvalDemoReducer, initialDemo);
  const [role, setRole] = useState<DemoRole>("Employee");
  const [days, setDays] = useState("3");
  const [reason, setReason] = useState("Personal leave");
  const [note, setNote] = useState("");
  const editable = state.status === "DRAFT" || state.status === "REVISION_REQUESTED";
  const pending = state.status === "WAITING_APPROVAL" || state.status === "PARTIALLY_APPROVED";
  const currentApprover = state.approved === 0 ? "Manager" : "HR";
  const canDecide = pending && role === currentApprover;
  const available = 12 - state.held - state.used;
  function reset() {
    dispatch({ type: "reset" }); setRole("Employee"); setDays("3"); setReason("Personal leave"); setNote("");
  }
  return (
    <section id="approval-demo" className={styles.demo} aria-labelledby="demo-title">
      <header className={styles.heading}>
        <div><span className={styles.eyebrow}>Interactive demo · Sample data</span><h3 id="demo-title">One request. Every decision matters.</h3><p>Step into both sides of a leave request. See what happens to approvals, reserved days, and attendance.</p></div>
        <button type="button" onClick={reset} className={styles.reset}><RotateCcw size={16} aria-hidden="true" /> Reset demo</button>
      </header>
      <fieldset className={styles.roles}><legend>Explore as</legend>{(["Employee", "Manager", "HR"] as const).map((item) => <label key={item} className={role === item ? styles.selected : ""}><input type="radio" name="demo-role" value={item} checked={role === item} onChange={() => { setRole(item); setNote(""); }} /><span>{item}</span></label>)}</fieldset>
      <div className={styles.workspace}>
        <div className={styles.request}>
          <div className={styles.cardHeading}><span>LEAVE / DEMO-001</span><span className={styles.status}>{state.status.replaceAll("_", " ")}</span></div>
          <h4>{role === "Employee" ? "Your leave request" : "Review the request"}</h4>
          <p className={styles.muted}>Annual leave · Sample employee</p>
          {role === "Employee" && editable ? <form onSubmit={(event) => { event.preventDefault(); dispatch({ type: "submit", role, days: Number(days), reason }); }}>
            <label className={styles.field}>Working days<input type="number" min="1" max="12" step="1" required value={days} onChange={(event) => setDays(event.target.value)} /></label>
            <label className={styles.field}>Reason<textarea required maxLength={300} rows={2} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
            {state.status === "REVISION_REQUESTED" && <p className={styles.feedback}>Revision note: {state.note}</p>}
            <button type="submit" className={styles.primary}>{state.status === "DRAFT" ? "Submit request" : "Submit revision"}<ArrowUpRight size={17} aria-hidden="true" /></button>
          </form> : <div className={styles.summary}><strong>{state.days} working days</strong><p>{state.reason}</p>{state.note && <p>Decision note: {state.note}</p>}</div>}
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
      <div className={styles.notice} role="status" aria-live="polite" aria-atomic="true"><ShieldCheck size={19} aria-hidden="true" /><span>{state.message}</span></div>
      <details className={styles.events}><summary>Follow the service events <span>{state.events.length.toString().padStart(2, "0")}</span></summary><ol>{state.events.map((event, index) => <li key={`${index}-${event}`}><span>{String(index + 1).padStart(2, "0")}</span>{event}</li>)}</ol></details>
      <p className={styles.disclaimer}>A local simulation of the verified leave workflow, not a live HR system. Two approvers and 12 days are sample configuration. Working days are entered directly here; production calculates them from schedules. This demo covers submission, sequential decisions, revision, and pending cancellation.</p>
    </section>
  );
}
