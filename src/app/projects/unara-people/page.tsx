import type { Metadata } from "next";
import Link from "next/link";
import { LangSwitch } from "@/components/lang-layer";
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  Calculator,
  ClipboardCheck,
  Database,
  Fingerprint,
  FileText,
  GitBranch,
  ScanLine,
  ShieldCheck,
} from "lucide-react";
import { ProjectStory } from "@/components/project-preview";
import { ProjectLinks } from "@/components/project-links";
import { ApprovalDemo } from "@/components/approval-demo";
import { SystemExplorer } from "@/components/system-explorer";
import { GatewayTrace, ThoughtProcess } from "@/components/ai-thinking";
import { projects } from "@/data/portfolio";

export const metadata: Metadata = {
  title: "UNARA People | Backend Case Study",
  description:
    "How I built UNARA People's Go HRIS backend: multi-company approvals, offline attendance, patrol, payroll, performance workers, reporting, and observability.",
};

const project = projects[0];

const caseSections = [
  ["Architecture", "architecture-title"],
  ["Security", "security-title"],
  ["Explore the system", "system-explorer"],
  ["Approvals", "approvals-title"],
  ["Try the workflow", "approval-demo"],
  ["Attendance", "attendance-title"],
  ["Patrol", "patrol-title"],
  ["Performance", "performance-title"],
  ["Payroll", "payroll-title"],
  ["Report", "report-title"],
  ["People", "people-title"],
  ["Hard problem", "hard-problem-title"],
  ["Decisions", "decisions-title"],
  ["Reliability", "integrity-title"],
  ["Practice", "practice-title"],
] as const;

const services = [
  {
    number: "01",
    title: "API Gateway",
    icon: ShieldCheck,
    purpose: "Trust and traffic",
    detail:
      "A Go reverse proxy routes requests by longest prefix, validates sessions through Master Service, checks menu permissions, and signs requests sent upstream.",
  },
  {
    number: "02",
    title: "Master Service",
    icon: Database,
    purpose: "Rules and reference data",
    detail:
      "The source of truth for companies, employees and dated career transitions, organization, shifts, approval flows, payroll definitions, patrol setup, and leave balances.",
  },
  {
    number: "03",
    title: "Transaction Service",
    icon: ScanLine,
    purpose: "Transactional workflows",
    detail:
      "Runs attendance, leave, WFH, overtime, work permit and correction requests, approvals, patrol, payroll, and performance calculation using Master Service rules.",
  },
  {
    number: "04",
    title: "Report Service",
    icon: FileText,
    purpose: "Read models and documents",
    detail:
      "Stores performance results and published payslip snapshots in its own database. Serves dashboards, reports, and payslip documents.",
  },
  {
    number: "05",
    title: "Observability",
    icon: Activity,
    purpose: "Operational evidence",
    detail:
      "Prometheus metrics, Grafana dashboards, Loki logs, Alloy collection, and alerts support investigation across the services.",
  },
];

const approvalSteps = [
  {
    number: "01",
    title: "Configure the route",
    detail: "Master Service defines approval levels, eligible approvers, and scope. Transaction Service resolves the applicable flow when a request is submitted.",
  },
  {
    number: "02",
    title: "Submit the request",
    detail: "Employees can draft and submit leave, overtime, WFH, work permit, or attendance correction requests. Transaction Service stores the request and its approval steps.",
  },
  {
    number: "03",
    title: "Act at the right level",
    detail: "The approver is checked against the request's assigned step. Approve, reject, and revision actions move the request through its lifecycle; supported approval lists also offer batch actions.",
  },
  {
    number: "04",
    title: "Apply the outcome",
    detail: "For leave, submission holds balance, final approval commits it and updates eligible attendance days, while rejection or cancellation releases it. The next approver or employee is notified as appropriate.",
  },
];

const patrolSteps = [
  {
    number: "01",
    title: "Define the round",
    detail:
      "Master Service owns areas, asset checklists, QR codes, shift assignments, eligible employees, and location rules. Transaction Service takes a snapshot for the active round.",
  },
  {
    number: "02",
    title: "Inspect in the field",
    detail:
      "The mobile flow shows area progress, validates QR scans, and records checklists, location attempts, photos, found items, and notes. An area can be inspected more than once; its latest inspection drives the visible status.",
  },
  {
    number: "03",
    title: "Complete and reconcile",
    detail:
      "An offline package contains the authorized round snapshot. Sync validates ownership, shift time, package expiry, and QR membership; an idempotency key prevents duplicate inspections on retries.",
  },
];

const attendanceSteps = [
  {
    number: "01",
    title: "Resolve the working context",
    detail:
      "Master Service supplies the employee's current shift, schedule changes, OFF day, geolocation, and flexible-location rules before a clock action is evaluated.",
  },
  {
    number: "02",
    title: "Clock in, online or offline",
    detail:
      "The normal clock flow validates time and location. For a lost connection, the app can record an event with its capture time using a scoped offline token and a signed event payload.",
  },
  {
    number: "03",
    title: "Sync without double counting",
    detail:
      "On reconnect, Transaction Service checks the token, signature, event age, and employee identity; deduplicates the client event ID; then runs the shared clock processing path and keeps both capture and receipt times.",
  },
];

const performanceSteps = [
  {
    number: "01",
    title: "Capture changes",
    detail: "Master Service publishes employee changes through an outbox into Transaction Service's persistent inbox. Daily background sync keeps periods current; attendance and assignment changes also schedule recalculation.",
  },
  {
    number: "02",
    title: "Coalesce and calculate",
    detail: "One database job per employee and period merges repeated changes by date range and requested version. Workers claim batches with SKIP LOCKED, calculate attendance, discipline, absence, corrections, overtime, and early arrivals, then record results or failures.",
  },
  {
    number: "03",
    title: "Publish a versioned result",
    detail: "A single SQL statement saves each result and its delivery outbox entry. The dispatcher sends batches to Report Service through an internal API; Report accepts newer versions for dashboards and summaries. Queue and delivery metrics reveal backlog and failures.",
  },
];

const reportCapabilities = [
  {
    number: "01",
    title: "Performance read model",
    detail: "Transaction Service calculates and sends performance results. Report Service stores newer result versions in its own database, then serves summaries, dashboards, performance and attendance detail, and dashboard export without recalculating performance.",
  },
  {
    number: "02",
    title: "Payslip documents",
    detail: "A Transaction Service outbox publishes payslip snapshots and components through an internal API. Report Service saves them, then its document worker claims available work, builds a PDF, uploads it through the storage integration, updates its status and path, and triggers a notification.",
  },
  {
    number: "03",
    title: "Reports across boundaries",
    detail: "Overtime reporting combines employee and rule context from Master Service with overtime source data from Transaction Service through service APIs, without reading either service's database directly.",
  },
];

const payrollSteps = [
  ["01", "Select", "Choose the payroll period and employees; reject locked or already-running periods."],
  ["02", "Resolve", "Read effective-dated salary and PAYFIELD values against the pay date, plus attendance metrics and approved overrides."],
  ["03", "Evaluate", "Sort component dependencies, evaluate formulas, and apply configured rounding."],
  ["04", "Tax", "Calculate TER-based PPh21 with GROSS, NET gross-up, or TAX_BORNE treatment."],
  ["05", "Persist", "Save component-level results and the formula context as an auditable snapshot."],
  ["06", "Deliver", "Stream progress through SSE and inspect per-employee failures. Transaction Service retains payroll results for reports, bank files, and Coretax exports; a separate outbox publishes payslip data to Report Service."],
] as const;

const designDecisions = [
  {
    number: "01", category: "Domain ownership", title: "Keep policy in one place.",
    constraint: "An employee's shift, location rules, approval route, and company context can change. A transaction needs the rules effective for that decision.",
    decision: "Master Service owns policy and reference data. Transaction Service requests that context and stores the event or result it produces.",
    consequence: "Operational records do not depend on a second, drifting copy of HR policy.",
    seconds: "3.1s",
    thoughts: ["Shift, location, approver, and company can all change after setup.", "Copying policy into Transaction Service would drift silently.", "So Transaction asks Master for the rules in effect at decision time.", "And stores only the event or result it produced."],
  },
  {
    number: "02", category: "Offline attendance", title: "Reconnect without rewriting the rules.",
    constraint: "A clock event may arrive after capture, out of network order, or more than once after a retry.",
    decision: "Use a scoped offline token, signed event data, time and identity checks, and a client event ID. Valid events enter the shared clock processing path.",
    consequence: "The system preserves when the action happened and when it was received, while rejecting duplicate submissions.",
    seconds: "3.4s",
    thoughts: ["A device can reconnect late, out of order, or retry the same event.", "A separate offline rule path would be a second source of truth.", "Sign the event, scope the token, check age and identity.", "Deduplicate by client event ID, then reuse the normal clock path."],
  },
  {
    number: "03", category: "Payroll accuracy", title: "Make the result explainable.",
    constraint: "Effective-dated pay, attendance, dependent formulas, tax modes, and partial failures all affect the final amount.",
    decision: "Order formula dependencies, save calculated components and context as a snapshot, expose progress, and allow failed employees to be retried.",
    consequence: "Reports and exports use the stored payroll result instead of silently recalculating it later.",
    seconds: "4.2s",
    thoughts: ["Formulas depend on each other, and tax can change the gross-up bracket.", "A wrong order or a hidden recalculation changes money quietly.", "Sort dependencies, iterate the tax allowance, round by rule.", "Persist components with their context, so every amount can be explained."],
  },
  {
    number: "04", category: "Performance processing", title: "Why PostgreSQL jobs instead of RabbitMQ?",
    constraint: "Repeated changes for one employee and period must merge into the latest requested calculation, while results and delivery state remain traceable.",
    decision: "Keep versioned jobs in PostgreSQL, claim batches with SKIP LOCKED, and save each calculated result with its outbox entry in one SQL statement.",
    consequence: "A broker could distribute messages, but would not replace the calculation state or the result-to-outbox consistency boundary. Queue age and delivery failures remain visible in metrics.",
    seconds: "3.6s",
    thoughts: ["Ten changes for one employee should mean one calculation, not ten.", "A broker moves messages but keeps no calculation state.", "Versioned jobs in PostgreSQL, claimed with SKIP LOCKED.", "Result and outbox saved in one statement: no lost or phantom delivery."],
  },
];

const scale = [
  ["4", "Go services behind one gateway"],
  ["5", "request types on one approval lifecycle"],
  ["Tens of thousands", "records streamed in a single export"],
  ["14", "report types: Excel, PDF, bank, DJP"],
  ["50", "per-employee PAYFIELD slots for formulas"],
] as const;

const securityCards = [
  {
    title: "Identity is injected, never trusted",
    detail: "The gateway strips any identity headers a client sends, introspects the session with Master Service under a short timeout, then injects user, company, session, and employee context. Upstream services rely on that context instead of re-validating tokens.",
  },
  {
    title: "Signed, replay-resistant service calls",
    detail: "Every upstream request carries an HMAC-SHA256 signature over method, path, timestamp, and a random nonce, so services reject requests that bypass the gateway or replay an old one. Internal endpoints additionally require an internal API key, and the gateway refuses to start without its secret.",
  },
  {
    title: "Revocable sessions, not stateless JWTs",
    detail: "Sessions live in Master Service, so logout and access removal take effect immediately. Login issues access and refresh tokens; password recovery uses OTP, onboarding uses invitations, and administrators sign in through a separate flow.",
  },
  {
    title: "Tenancy enforced in every query",
    detail: "Company scope comes only from the gateway's company header, never from a request body, and every repository filters by it. One user can work across several companies through explicit company access, while each company's data stays isolated.",
  },
  {
    title: "Traffic that degrades gracefully",
    detail: "A two-layer token bucket limits per client IP (using the trusted right-most forwarded address) and per user. Per-upstream circuit breakers, proxy timeouts, upload limits, and a connection pool keep one slow dependency from taking the gateway down with it.",
  },
  {
    title: "Files through short-lived URLs",
    detail: "Services stay stateless with no local disk. Clients receive signed URLs that expire in minutes, uploads go through presigned PUT or server-side multipart, and the database stores paths, never URLs. Exports land in a temporary location and are promoted only on success, so a failed job never exposes a corrupt file.",
  },
];

const payrollEngine = [
  ["Exact money arithmetic", "The formula engine evaluates with decimal arithmetic instead of floats, supports comparisons, AND/OR, IIF, DATEDIFF, and date helpers, and resolves conditional $VARIABLES by first match."],
  ["Dependency-ordered components", "Components reference each other with @CODE. A dependency graph is sorted with Kahn's algorithm before evaluation, and a cycle is rejected with an explicit error instead of producing a wrong amount."],
  ["Overrides with an audit trail", "Per-employee overrides follow a fixed priority (fixed value, default, override formula, master formula) and every change keeps a before-and-after log."],
  ["Tax mode per employee", "GROSS deducts PPh21, TAX_BORNE calculates without deducting, and NET grosses up iteratively, capped at ten passes, because the allowance can move income into another TER bracket."],
  ["One run per period", "A second process request for a running period returns 409. Employees are processed independently, so one failure is recorded and retried without stopping the rest."],
  ["Missing data is a failure, not zero", "An employee without attendance results fails visibly. Results are upserted per cycle with formula context, attendance breakdown, PTKP, TER category, and rate stored as a snapshot."],
] as const;

const attendanceMetrics = [
  "Day metrics such as TCD, TWD, and AWD respect join and end dates, holidays, OFF days, and attendance statuses; admin overrides win over raw facts.",
  "Overtime is converted per approved day: minimum minutes, deductions, rounding with a cap, then hours, with separate rules for holidays and normal days.",
  "Lateness and early leave are stored as TARDINESS and UNDERTIME minutes, both before and after overrides.",
  "Metrics are stored as key-value rows, so a new attendance code becomes a formula token without a schema change.",
];

const payrollOutputs = [
  {
    title: "Period close and the next cycle",
    detail: "Closing checks that no run is active and every eligible employee has a result, then locks the cycle, advances dates by the period frequency with end-of-month handling (31 Aug becomes 30 Sep), opens the next cycle, and resets one-off overrides such as bonuses or THR.",
  },
  {
    title: "Bank transfer files",
    detail: "A four-step flow filters, selects, previews, and exports files in BCA, BRI, and MCM formats, split per company account, with an exception report for rows that cannot be paid.",
  },
  {
    title: "Coretax reporting",
    detail: "Tax exports produce BPMP XML or Excel, use NPWP with NIK as fallback, and split files per tax location into a ZIP archive when a company reports under several employer IDs.",
  },
];

const peopleCards = [
  { title: "Career history with effective dates", detail: "Promotions, transfers, status changes, and resignations are recorded as career transitions, individually or by bulk upload, instead of editing an employee's department in place." },
  { title: "Contracts and offboarding", detail: "Contract PDFs are generated from templates with placeholders, expiring contracts are reported and notified to HR, and offboarding uses a pay-through date. Employees are deactivated, never hard-deleted." },
  { title: "Notifications that lead somewhere", detail: "Push notifications through FCM, an in-app inbox with unread badges and deep links, and email for invitations, OTP, and resets. A device registers for push when the user signs in on it." },
];

const practice = [
  ["Clean architecture", "Domain, application, presentation, and infrastructure layers in every service; one use case per file and no interface that has only one implementation."],
  ["Service-owned data", "Each service has its own PostgreSQL database and module. Cross-service data moves through internal APIs, never direct queries."],
  ["Safe writes", "Every create, update, and delete runs inside a transaction helper that rolls back on error; soft delete is the default, with hard delete reserved for deliberate, guarded cases."],
  ["Repeatable changes", "golang-migrate up/down migrations, generated Swagger aggregated at the gateway, race-detector tests, and a pull request checklist."],
] as const;

function SectionHeading({ id, eyebrow, title, description }: { id: string; eyebrow: string; title: string; description: string }) {
  return (
    <div className="max-w-3xl">
      <p className="mono text-[0.68rem] font-medium uppercase tracking-[0.24em] text-amber-400">{eyebrow}</p>
      <h2 id={id} className="mt-3 scroll-mt-28 text-3xl font-semibold tracking-tight text-white sm:text-4xl">{title}</h2>
      <p className="mt-4 text-sm leading-7 text-zinc-400 sm:text-base">{description}</p>
    </div>
  );
}

export default function UnaraPeopleCaseStudy() {
  return (
    <main id="main-content" className="relative z-10 min-h-screen overflow-x-clip pb-20">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[660px] bg-[radial-gradient(ellipse_at_52%_0%,rgba(135, 135, 135,0.17),transparent_62%)]" aria-hidden="true" />

      <div className="container-x relative">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 py-6">
          <Link href="/#projects" className="inline-flex items-center gap-2 text-sm font-medium text-zinc-300 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400">
            <ArrowLeft size={16} aria-hidden="true" /> Back to selected work
          </Link>
          <div className="flex items-center gap-5">
            <span className="mono text-[0.65rem] uppercase tracking-[0.2em] text-zinc-500">Gera Anggara Putra / Case study</span>
            <LangSwitch />
          </div>
        </header>

        <section className="max-w-5xl pb-16 pt-16 sm:pb-24 sm:pt-24" aria-labelledby="case-title">
          <p className="mono text-xs font-medium uppercase tracking-[0.25em] text-amber-400">Flagship backend project · Multi-company HRIS</p>
          <h1 id="case-title" className="mt-5 max-w-4xl text-5xl font-semibold leading-[1.05] tracking-tight text-white sm:text-7xl">
            UNARA <span className="text-amber-300">People.</span>
          </h1>
          <p className="mt-7 max-w-3xl text-lg leading-8 text-zinc-300 sm:text-xl sm:leading-9">
            An HR platform where policy, daily operations, and payroll outcomes must stay consistent across company boundaries.
          </p>
          <p className="mt-5 max-w-3xl text-sm leading-7 text-zinc-400 sm:text-base">
            I designed, built, and integrated the API Gateway, Master Service, Transaction Service, Report Service, and observability stack. My work spans the approval lifecycle, online and offline attendance, patrol from setup to field evidence, payroll accuracy, data import/export, access control, reporting, and production visibility.
          </p>
          <div className="mt-8 grid max-w-4xl gap-3 rounded-2xl border border-amber-300/20 bg-[radial-gradient(circle_at_0%_0%,rgba(62, 62, 62,0.12),transparent_55%)] p-5 sm:grid-cols-2 sm:p-6">
            <div><span className="mono text-[0.62rem] uppercase tracking-[0.18em] text-amber-300">My scope</span><p className="mt-2 text-sm font-medium text-zinc-200">Four application services</p></div>
            <div className="border-t border-white/10 pt-3 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0"><span className="mono text-[0.62rem] uppercase tracking-[0.18em] text-amber-300">Operations</span><p className="mt-2 text-sm font-medium text-zinc-200">One observability stack</p></div>
          </div>
          <dl className="mt-4 grid max-w-4xl grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 lg:grid-cols-6">
            {scale.map(([value, label]) => (
              <div key={label} className={`bg-[#f1f1f1] p-4 sm:p-5 ${value.length > 4 ? "col-span-2" : ""}`}>
                <dt className="sr-only">{label}</dt>
                <dd><span className="block text-2xl font-semibold tracking-tight text-amber-200 sm:text-3xl">{value}</span><span className="mt-1 block text-xs leading-5 text-zinc-400">{label}</span></dd>
              </div>
            ))}
          </dl>
          <div className="mt-8 flex flex-wrap gap-2">
            {project.stack.map((item) => <span key={item} className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-zinc-300">{item}</span>)}
          </div>
          <div className="mt-8"><ProjectLinks links={project.links} projectTitle={project.title} /></div>
        </section>

        <nav aria-label="Case study sections" className="sticky top-0 z-30 -mx-4 flex items-center gap-4 overflow-x-auto border-y border-white/10 bg-[#f1f1f1]/95 px-4 py-3 backdrop-blur-md scrollbar-hide sm:mx-0 sm:rounded-xl sm:border sm:px-5">
          <span className="mono shrink-0 text-[0.6rem] uppercase tracking-[0.17em] text-amber-300">Explore</span>
          {caseSections.map(([label, id]) => (
            <a key={id} href={`#${id}`} className="shrink-0 rounded-full px-3 py-2 text-xs font-medium text-zinc-400 transition-colors hover:bg-white/[0.07] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300">{label}</a>
          ))}
        </nav>

        <section className="border-t border-white/10 py-16 sm:py-20" aria-labelledby="architecture-title">
          <SectionHeading id="architecture-title" eyebrow="System architecture" title="Four application services, one observability stack." description="The gateway controls public access. Master Service owns rules and reference data; Transaction Service owns business events and results. Report Service owns reporting read models and payslip documents, while observability monitors the service boundaries." />
          <div className="mt-9 grid gap-3 md:grid-cols-2 lg:grid-cols-6">
            {services.map(({ number, title, icon: Icon, purpose, detail }, index) => (
              <article key={title} className={`rounded-2xl border border-white/10 bg-[#eaeaea]/80 p-6 transition-colors hover:border-amber-400/30 ${index < 3 ? "lg:col-span-2" : "lg:col-span-3"} ${index === 4 ? "md:col-span-2 lg:col-span-3" : ""}`}>
                <div className="flex items-center justify-between text-amber-300"><Icon size={22} aria-hidden="true" /><span className="mono text-xs text-zinc-600">{number} / 05</span></div>
                <h3 className="mt-7 text-xl font-semibold text-white">{title}</h3>
                <p className="mono mt-1 text-[0.62rem] uppercase tracking-[0.16em] text-amber-400/80">{purpose}</p>
                <p className="mt-4 text-sm leading-6 text-zinc-400">{detail}</p>
              </article>
            ))}
          </div>
          <p className="mt-5 text-xs leading-6 text-zinc-500">Client → API Gateway → domain service · Master outbox → Transaction inbox → recalculation job → result + outbox → Report read model · metrics and logs → observability</p>
        </section>

        <section className="border-t border-white/10 py-16 sm:py-20" aria-labelledby="security-title">
          <SectionHeading id="security-title" eyebrow="Security and tenancy" title="Every request proves where it came from." description="I built the gateway as the only way into the system. Trust is established once at the edge, carried as signed context, and enforced again in every company-scoped query." />
          <div className="mt-9 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {securityCards.map(({ title, detail }) => (
              <article key={title} className="rounded-2xl border border-white/10 bg-[#eaeaea]/80 p-6 transition-colors hover:border-amber-400/30">
                <ShieldCheck size={20} className="text-amber-300" aria-hidden="true" />
                <h3 className="mt-4 text-base font-semibold text-white">{title}</h3>
                <p className="mt-2 text-sm leading-7 text-zinc-400">{detail}</p>
              </article>
            ))}
          </div>
          <GatewayTrace />
          <p className="mt-5 text-sm leading-7 text-zinc-400">Permissions are modelled as menu and control pairs per role. The gateway checks them before proxying, the web app builds its sidebar from the same rules, and Report Service applies separate read and export levels.</p>
        </section>

        <section className="border-t border-white/10 py-16 sm:py-20" aria-labelledby="approvals-title">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)] lg:items-end">
            <div className="flex items-start gap-4">
              <ClipboardCheck className="mt-1 shrink-0 text-amber-400" size={25} aria-hidden="true" />
              <SectionHeading id="approvals-title" eyebrow="Requests and approvals" title="A request is more than a status change." description="I built the workflows that connect employee requests, configured approvers, company boundaries, attendance, and leave balances. Master Service defines who may decide; Transaction Service records each request and action." />
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-5 sm:p-6">
              <p className="mono text-[0.65rem] uppercase tracking-[0.18em] text-zinc-400">Request types</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {["Leave", "Overtime", "WFH", "Work permit", "Attendance correction"].map((item) => <span key={item} className="rounded-full border border-amber-300/15 bg-amber-300/[0.07] px-3 py-1.5 text-xs font-medium text-amber-100/90">{item}</span>)}
              </div>
            </div>
          </div>
          <div className="mt-9 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {approvalSteps.map(({ number, title, detail }) => (
              <article key={number} className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#ececec]/90 p-6 transition-[transform,border-color] duration-300 hover:-translate-y-1 hover:border-amber-400/35 motion-reduce:transform-none">
                <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-amber-300/70 via-amber-300/15 to-transparent" aria-hidden="true" />
                <span className="mono text-xs text-amber-400">{number} / 04</span>
                <h3 className="mt-5 text-lg font-semibold text-white">{title}</h3>
                <p className="mt-3 text-sm leading-7 text-zinc-400">{detail}</p>
              </article>
            ))}
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <article className="rounded-2xl border border-cyan-400/15 bg-cyan-400/[0.045] p-5 sm:p-6">
              <GitBranch size={20} className="text-cyan-300" aria-hidden="true" />
              <h3 className="mt-4 text-base font-semibold text-white">The request owns its company context</h3>
              <p className="mt-2 text-sm leading-7 text-zinc-400">An approver can belong to another company. Identity is checked against the assigned approval step, while leave and attendance changes use the request&apos;s company.</p>
            </article>
            <article className="rounded-2xl border border-emerald-400/15 bg-emerald-400/[0.045] p-5 sm:p-6">
              <Database size={20} className="text-emerald-300" aria-hidden="true" />
              <h3 className="mt-4 text-base font-semibold text-white">Leave balance follows the decision</h3>
              <p className="mt-2 text-sm leading-7 text-zinc-400">Master Service keeps the balance ledger: submitted days are held, final approval commits them, rejection or cancellation releases them, and revisions adjust the allocation. The hold, commit, and release protocol spans two services, so a balance cannot be booked twice.</p>
            </article>
          </div>
          <p className="mt-5 text-sm leading-7 text-zinc-400">Approval flows are configured per company and request type, with levels resolved by position, specific employee, or company scope. Drafts stay private to the employee, submitted requests can be cancelled until a decision, and HR sees every request type in one submission view with export.</p>
        </section>

        <ProjectStory project={project} />
        <ApprovalDemo />
        <SystemExplorer />

        <section className="border-t border-white/10 py-16 sm:py-20" aria-labelledby="attendance-title">
          <SectionHeading id="attendance-title" eyebrow="Daily operations" title="Attendance that follows the real working day." description="I built clock-in and clock-out around shift and location context, support connectivity gaps, and produce records that can be audited and used by payroll. Offline attendance follows the same business processing path when the device reconnects." />
          <div className="mt-9 grid gap-3 lg:grid-cols-3">
            {attendanceSteps.map(({ number, title, detail }) => (
              <article key={number} className="rounded-2xl border border-white/10 bg-white/[0.025] p-6">
                <span className="mono text-xs text-cyan-400">{number} / 03</span>
                <h3 className="mt-5 text-lg font-semibold text-white">{title}</h3>
                <p className="mt-3 text-sm leading-7 text-zinc-400">{detail}</p>
              </article>
            ))}
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <article className="rounded-2xl border border-cyan-400/15 bg-cyan-400/[0.045] p-5 sm:p-6">
              <h3 className="text-base font-semibold text-white">The shift is fixed at clock-in</h3>
              <p className="mt-2 text-sm leading-7 text-zinc-400">Clock-in reads fresh shift context, bypassing the cache, and stores the shift it used. Clock-out evaluates against that stored shift, so a schedule edit in the middle of the day cannot rewrite how the day is judged. GPS radius rules apply unless an approved WFH or a flexible-location rule says otherwise.</p>
            </article>
            <article className="rounded-2xl border border-white/10 bg-white/[0.025] p-5 sm:p-6">
              <h3 className="text-base font-semibold text-white">From raw clocks to payroll metrics</h3>
              <ul className="mt-3 space-y-2 text-sm leading-7 text-zinc-400">
                {attendanceMetrics.map((item) => <li key={item} className="flex gap-3"><span className="mt-3 h-1 w-1 shrink-0 rounded-full bg-cyan-300" aria-hidden="true" />{item}</li>)}
              </ul>
            </article>
          </div>
          <p className="mt-5 text-sm leading-7 text-zinc-400">Daily summaries, attendance reports, and audited corrections complete the operational flow; attendance metrics also feed payroll calculation.</p>
        </section>

        <section className="border-t border-white/10 py-16 sm:py-20" aria-labelledby="patrol-title">
          <SectionHeading id="patrol-title" eyebrow="End-to-end ownership" title="Patrol from setup to field evidence." description="I designed and implemented the patrol feature across master configuration, mobile inspections, offline synchronization, scheduled follow-up, and permission controls." />
          <div className="mt-9 grid gap-3 lg:grid-cols-3">
            {patrolSteps.map(({ number, title, detail }) => (
              <article key={number} className="rounded-2xl border border-white/10 bg-white/[0.025] p-6">
                <span className="mono text-xs text-amber-400">{number} / 03</span>
                <h3 className="mt-5 text-lg font-semibold text-white">{title}</h3>
                <p className="mt-3 text-sm leading-7 text-zinc-400">{detail}</p>
              </article>
            ))}
          </div>
          <div className="mt-4 rounded-2xl border border-emerald-400/15 bg-emerald-400/[0.055] p-5 text-sm leading-7 text-zinc-300 sm:p-6">
            Scheduled work marks unfinished or missed rounds only for eligible, assigned employees. Inspection results distinguish safe conditions, findings, and missing items, making the latest field evidence visible to supervisors.
          </div>
        </section>

        <section className="border-t border-white/10 py-16 sm:py-20" aria-labelledby="performance-title">
          <SectionHeading id="performance-title" eyebrow="Transaction Service" title="Performance moves from events to evidence." description="I built a worker that maintains performance periods and recalculates affected employees in the background. Its database-backed inbox, jobs, and outbox separate calculation from delivery; payroll follows its own processing path." />
          <div className="mt-9 grid gap-3 lg:grid-cols-3">
            {performanceSteps.map(({ number, title, detail }) => (
              <article key={number} className="rounded-2xl border border-white/10 bg-white/[0.025] p-6">
                <span className="mono text-xs text-cyan-400">{number} / 03</span>
                <h3 className="mt-5 text-lg font-semibold text-white">{title}</h3>
                <p className="mt-3 text-sm leading-7 text-zinc-400">{detail}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="border-t border-white/10 py-16 sm:py-20" aria-labelledby="payroll-title">
          <div className="flex items-start gap-4"><Calculator className="mt-1 shrink-0 text-amber-400" size={25} aria-hidden="true" /><SectionHeading id="payroll-title" eyebrow="Accuracy at scale" title="Payroll is a process, not a sum." description="The calculation path combines dated HR data, attendance, formulas, tax rules, and an auditable result. I built this flow and fixed cases that affected result accuracy, including attendance status interpretation and duplicate overtime payment." /></div>
          <ol className="mt-9 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {payrollSteps.map(([number, title, detail]) => (
              <li key={number} className="rounded-2xl border border-white/10 bg-white/[0.025] p-5 sm:p-6">
                <span className="mono text-xs text-amber-400">{number} / 06</span>
                <h3 className="mt-4 text-lg font-semibold text-white">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-zinc-400">{detail}</p>
              </li>
            ))}
          </ol>
          <h3 className="mt-12 text-xl font-semibold text-white">Inside the calculation engine</h3>
          <div className="mt-5 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {payrollEngine.map(([title, detail]) => (
              <article key={title} className="rounded-2xl border border-amber-300/15 bg-amber-300/[0.04] p-5 sm:p-6">
                <h4 className="text-base font-semibold text-white">{title}</h4>
                <p className="mt-2 text-sm leading-7 text-zinc-400">{detail}</p>
              </article>
            ))}
          </div>
          <h3 className="mt-12 text-xl font-semibold text-white">After the numbers are right</h3>
          <div className="mt-5 grid gap-3 lg:grid-cols-3">
            {payrollOutputs.map(({ title, detail }) => (
              <article key={title} className="rounded-2xl border border-white/10 bg-[#ececec]/90 p-6">
                <h4 className="text-base font-semibold text-white">{title}</h4>
                <p className="mt-2 text-sm leading-7 text-zinc-400">{detail}</p>
              </article>
            ))}
          </div>
          <p className="mt-5 text-xs leading-6 text-zinc-500">NET mode iterates the tax allowance because gross-up can move taxable income into a different TER bracket. A failed employee can be inspected and reprocessed before the period is closed.</p>
        </section>

        <section className="border-t border-white/10 py-16 sm:py-20" aria-labelledby="report-title">
          <SectionHeading id="report-title" eyebrow="Report Service" title="Calculated once. Presented where it matters." description="I built this service to own its reporting data and document workflow. It receives published results through internal contracts and also assembles overtime reports using service APIs." />
          <div className="mt-9 grid gap-3 lg:grid-cols-3">
            {reportCapabilities.map(({ number, title, detail }) => (
              <article key={number} className="rounded-2xl border border-white/10 bg-[#eaeaea]/80 p-6">
                <span className="mono text-xs text-amber-400">{number} / 03</span>
                <h3 className="mt-5 text-lg font-semibold text-white">{title}</h3>
                <p className="mt-3 text-sm leading-7 text-zinc-400">{detail}</p>
              </article>
            ))}
          </div>
          <p className="mt-5 text-sm leading-7 text-zinc-400">Payslips are available only for closed cycles and sit behind a second password that issues a short-lived token. A wrong payslip password returns 422 rather than 401, so the app does not sign the employee out. A database unique constraint prevents duplicate publication, the worker pool skips employees already published, and if a ready file is missing, the endpoint schedules regeneration and reports that the document is being recreated.</p>
        </section>

        <section className="border-t border-white/10 py-16 sm:py-20" aria-labelledby="people-title">
          <SectionHeading id="people-title" eyebrow="Around the core workflows" title="The records that make HR decisions defensible." description="I also built the employee history, contract, and notification flows that connect the daily workflows to the people they affect." />
          <div className="mt-9 grid gap-3 md:grid-cols-2">
            {peopleCards.map(({ title, detail }) => (
              <article key={title} className="rounded-2xl border border-white/10 bg-white/[0.025] p-6">
                <h3 className="text-lg font-semibold text-white">{title}</h3>
                <p className="mt-3 text-sm leading-7 text-zinc-400">{detail}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="border-t border-white/10 py-16 sm:py-20" aria-labelledby="hard-problem-title">
          <SectionHeading id="hard-problem-title" eyebrow="Debugging story" title="When a large export stopped halfway." description="Large exports and payroll progress stream over SSE through the gateway I built. Long streams were being cut off mid-response, although the upstream service was still working." />
          <ol className="mt-9 grid gap-3 lg:grid-cols-3">
            {[
              ["Symptom", "Exports covering tens of thousands of attendance records take more than a minute. Streams through the gateway ended early, and users received an incomplete download or a stalled progress bar."],
              ["Cause", "The HTTP server's write timeout applies to the whole response. For a stream that legitimately runs longer than the timeout, Go closed the connection mid-stream."],
              ["Fix", "Only for GET stream and download paths, the gateway clears the write deadline through http.ResponseController. The logging wrapper implements Unwrap() so the controller still reaches the real connection; every other route keeps its timeout."],
            ].map(([title, detail], index) => (
              <li key={title} className="rounded-2xl border border-white/10 bg-[#eaeaea]/80 p-6">
                <span className="mono text-xs text-amber-400">0{index + 1} / {title}</span>
                <p className="mt-4 text-sm leading-7 text-zinc-300">{detail}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-t border-white/10 py-16 sm:py-20" aria-labelledby="decisions-title">
          <SectionHeading id="decisions-title" eyebrow="Engineering decisions" title="What the implementation had to get right." description="These choices connect the architecture to the real constraints of multi-company HR workflows: changing policy, unreliable connections, and results that must be explainable." />
          <div className="mt-9 space-y-3">
            {designDecisions.map((item) => (
              <article key={item.number} className="overflow-hidden rounded-2xl border border-white/10 bg-[#ececec]/85">
                <div className="grid gap-5 p-6 sm:p-8 lg:grid-cols-[0.8fr_1fr_1fr] lg:gap-8">
                  <div>
                    <p className="mono text-[0.65rem] uppercase tracking-[0.2em] text-amber-300">{item.number} / {item.category}</p>
                    <h3 className="mt-3 max-w-xs text-2xl font-semibold leading-tight tracking-tight text-white">{item.title}</h3>
                  </div>
                  <div><p className="mono text-[0.6rem] uppercase tracking-[0.2em] text-zinc-500">Constraint</p><p className="mt-2 text-sm leading-7 text-zinc-300">{item.constraint}</p></div>
                  <div><p className="mono text-[0.6rem] uppercase tracking-[0.2em] text-zinc-500">Decision</p><p className="mt-2 text-sm leading-7 text-zinc-300">{item.decision}</p></div>
                </div>
                <div className="border-t border-white/[0.07] bg-amber-300/[0.045] px-6 py-4 text-sm leading-6 text-amber-100/80 sm:px-8"><span className="mono mr-3 text-[0.6rem] uppercase tracking-[0.16em] text-amber-300">Why it matters</span>{item.consequence}</div>
                <ThoughtProcess thoughts={item.thoughts} seconds={item.seconds} />
              </article>
            ))}
          </div>
        </section>

        <section className="border-t border-white/10 py-16 sm:py-20" aria-labelledby="integrity-title">
          <SectionHeading id="integrity-title" eyebrow="Cross-service consistency" title="The details behind a reliable HR workflow." description="Several smaller decisions matter as much as the headline features: who owns a rule, what happens on retry, and how an administrator investigates an exception." />
          <div className="mt-9 grid gap-3 md:grid-cols-2">
            <article className="rounded-2xl border border-white/10 bg-[#eaeaea]/70 p-6 sm:p-7">
              <Fingerprint className="text-amber-400" size={23} aria-hidden="true" />
              <h3 className="mt-5 text-xl font-semibold text-white">Trust at the service boundary</h3>
              <p className="mt-3 text-sm leading-7 text-zinc-400">The gateway introspects sessions, enriches identity context, asks Master Service for menu-level RBAC decisions, and signs upstream requests. Rate limits, timeouts, upload limits, and a circuit breaker guard traffic when dependencies degrade.</p>
            </article>
            <article className="rounded-2xl border border-white/10 bg-[#eaeaea]/70 p-6 sm:p-7">
              <Database className="text-amber-400" size={23} aria-hidden="true" />
              <h3 className="mt-5 text-xl font-semibold text-white">Employee history with effective dates</h3>
              <p className="mt-3 text-sm leading-7 text-zinc-400">Master Service records career transitions with effective dates and history. Employment endings and reinstatements publish events that can trigger performance recalculation in Transaction Service.</p>
            </article>
            <article className="rounded-2xl border border-white/10 bg-[#eaeaea]/70 p-6 sm:p-7">
              <ArrowUpRight className="text-amber-400" size={23} aria-hidden="true" />
              <h3 className="mt-5 text-xl font-semibold text-white">Bulk operations with a review step</h3>
              <p className="mt-3 text-sm leading-7 text-zinc-400">Employee and HR reference imports use templates, row validation, and confirmation. Attendance, PAYFIELD, and payroll component uploads expose per-row outcomes and async progress so an uploaded file is not mistaken for a fully applied change.</p>
            </article>
            <article className="rounded-2xl border border-white/10 bg-[#eaeaea]/70 p-6 sm:p-7">
              <Activity className="text-amber-400" size={23} aria-hidden="true" />
              <h3 className="mt-5 text-xl font-semibold text-white">Evidence in production</h3>
              <p className="mt-3 text-sm leading-7 text-zinc-400">I built a provisioned Grafana, Prometheus, Loki, and Alloy stack with service and host metrics, clock and payroll panels, searchable logs, and alerts for availability, a 5xx rate above 5%, p95 latency above 2 seconds, and disk capacity. Eleven dashboards are provisioned from JSON, and a propagated request ID connects one request across services in Loki. Performance panels track ready jobs, oldest queue age, version lag, worker cycles, delivery outcomes, and calculation-to-delivery latency.</p>
            </article>
          </div>
        </section>

        <section className="border-t border-white/10 py-16 sm:py-20" aria-labelledby="practice-title">
          <SectionHeading id="practice-title" eyebrow="Engineering practice" title="Conventions that keep four services readable." description="I gave the services one structure and one set of rules, so a change in one domain looks familiar in the others." />
          <div className="mt-9 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            {practice.map(([title, detail]) => (
              <article key={title} className="rounded-2xl border border-white/10 bg-white/[0.025] p-6">
                <h3 className="text-base font-semibold text-white">{title}</h3>
                <p className="mt-3 text-sm leading-7 text-zinc-400">{detail}</p>
              </article>
            ))}
          </div>
        </section>

        <footer className="flex flex-col items-start justify-between gap-6 border-t border-white/10 pt-12 sm:flex-row sm:items-end">
          <div>
            <p className="mono text-xs uppercase tracking-[0.2em] text-amber-400">From implementation to explanation</p>
            <p className="mt-3 max-w-xl text-lg leading-7 text-zinc-300">The work spans security, business correctness, mobile resilience, and the tools needed to understand a running system.</p>
          </div>
          <Link href="/contact" className="inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-400/10 px-5 py-3 text-sm font-semibold text-amber-100 transition hover:bg-amber-400/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400">
            Let&apos;s talk backend <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </footer>
      </div>
    </main>
  );
}
