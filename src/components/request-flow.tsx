"use client";

import { useRef } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import styles from "./request-flow.module.css";

const labels = ["Client", "API Gateway", "Master", "Transaction", "Outbox", "Report", "Observability"];
const subtitles = ["Public request", "Access & routing", "Reference rules", "Business + worker", "Durable delivery", "Own read model", "Cross-service signals"];
const edges = [[0, 1], [1, 2], [1, 3], [3, 4], [4, 5], [5, 6]];
const captions = ["HTTP request enters the gateway", "Internal context lookup · illustrative dependency", "Route to the business owner", "Background calculation → durable outbox", "Internal batch delivery → Report database", "Telemetry is a side channel, not a request hop"];
const desktop = [[65, 65], [240, 65], [420, 65], [240, 175], [420, 175], [595, 175], [595, 65]];
const mobile = [[78, 42], [242, 42], [78, 155], [242, 155], [242, 268], [78, 268], [78, 380]];

export function RequestFlow({ step, onAdvance, title, description }: { title: string; description: string; step: number; onAdvance: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { amount: .2 });
  const reduced = useReducedMotion();
  return <div ref={ref} className={styles.map}>
    <div className={styles.legend}><span>REQUEST TRACE / {step < 0 ? "READY" : `0${step + 1}`}</span><span>Solid: HTTP / local work · Dashed: telemetry</span></div>
    <div className={styles.explanation} aria-live="polite"><h3>{title}</h3><p>{description}</p></div>
    {[desktop, mobile].map((positions, layout) => <svg key={layout} className={layout ? styles.mobile : styles.desktop} viewBox={layout ? "0 0 320 425" : "0 0 660 230"} role="img" aria-label={`Service flow. ${step < 0 ? "Start the walkthrough below." : captions[step]}`}>
      {edges.map(([from, to], index) => {
        const [x1, y1] = positions[from], [x2, y2] = positions[to];
        const active = step === index;
        return <g key={index}>
          <path d={`M${x1},${y1} L${x2},${y2}`} stroke={active ? "#e9cb78" : "#494332"} strokeWidth={active ? 2 : 1} strokeDasharray={index === 5 ? "4 6" : undefined}/>
          {active && <motion.circle key={`${step}-${layout}`} r="5" fill="#ffe39b" initial={{cx:x1,cy:y1}} animate={reduced || !visible ? {cx:x2,cy:y2,opacity:1} : {cx:[x1,x2],cy:[y1,y2],opacity:[0,1,1,0]}} transition={{duration:reduced ? 0 : 1.6, repeat:reduced ? 0 : 1, ease:"easeInOut"}}/>}
        </g>;
      })}
      {positions.map(([x,y], index) => <g key={index} transform={`translate(${x},${y})`}>
        <rect x="-65" y="-25" width="130" height="50" rx="11" fill={step >= 0 && edges[step].includes(index) ? "#342b17" : "#171813"} stroke={step >= 0 && edges[step].includes(index) ? "#bca15e" : "#484335"}/>
        <text y="-3" textAnchor="middle" fill="#f2e4bc" fontSize="12" fontWeight="600">{labels[index]}</text><text y="13" textAnchor="middle" fill="#a8a28f" fontSize="9">{subtitles[index]}</text>
      </g>)}
    </svg>)}
    <button type="button" onClick={onAdvance} className={styles.advance}>{step < 0 ? "Send request" : step === 5 ? "Replay trace" : "Advance trace"}<span aria-hidden="true"> →</span></button>
    <p className={styles.caption}>{step < 0 ? "Start the walkthrough to send a request across the map." : captions[step]}</p>
    <p className={styles.note}>A simplified trace. Master is called for context; background delivery and telemetry are separate from the original HTTP request.</p>
  </div>;
}

export function DeliveryTrace({ sending, offline, state, attempt }: { sending: boolean; offline: boolean; state: string; attempt: number }) {
  const reduced = useReducedMotion();
  return <div className={styles.delivery} aria-label={`Outbox delivery ${state}. Attempt ${attempt}`}>
    <div className={styles.endpoints}><span>Transaction outbox</span><span data-offline={offline}>Report {offline ? "· unavailable" : "· available"}</span></div>
    <div className={styles.track} data-failed={state === "retry"}>
      <div className={styles.packetLane}>{sending && <motion.span key={attempt} className={styles.packet} initial={{left:"0%"}} animate={{left:reduced ? "100%" : offline ? ["0%","100%","0%"] : ["0%","100%"]}} transition={{duration:reduced ? 0 : 1.2,ease:"easeInOut"}}/>}</div>
      <span className={styles.source} data-held={state !== "sent" && state !== "idle"}/><span className={styles.target} data-sent={state === "sent"}/>
    </div>
    <div className={styles.receipt}>{sending ? `Attempt ${attempt} · ${attempt > 1 ? "Retrying the retained result" : "Sending the calculated result"}` : state === "retry" ? "Failed delivery · work retained · restore Report to retry" : state === "sent" ? `Attempt ${attempt} acknowledged · outbox marked SENT` : state === "pending" ? "Result queued · waiting for a delivery attempt" : "No result queued"}</div>
    <small>The returning marker represents failure feedback; the durable item stays in Transaction until delivery succeeds.</small>
  </div>;
}
