// A local, deliberately scoped simulation of the verified leave approval lifecycle.
// Sample policy: 12 available days and two sequential approvers. No production API calls.
export type DemoRole = "Employee" | "Manager" | "HR";
export type DemoStatus = "DRAFT" | "WAITING_APPROVAL" | "PARTIALLY_APPROVED" | "REVISION_REQUESTED" | "APPROVED" | "REJECTED" | "CANCELLED";
export type DemoState = {
  startDate: string; endDate: string; status: DemoStatus; days: number; reason: string; held: number; used: number;
  approved: number; note: string; events: string[]; message: string;
};
export const initialDemo: DemoState = {
  startDate: "2027-01-04", endDate: "2027-01-06", status: "DRAFT", days: 3, reason: "Personal leave", held: 0, used: 0, approved: 0, note: "",
  events: ["Sample policy loaded · 12 days available · Manager → HR"],
  message: "Start as the employee. Submit a request, then switch to its assigned approver.",
};
export type DemoAction = { type: "reset" } | { type: "submit"; role: DemoRole; days: number; reason: string; startDate?: string; endDate?: string } | { type: "approve" | "reject" | "revise" | "cancel"; role: DemoRole; note?: string };
export function approvalDemoReducer(state: DemoState, action: DemoAction): DemoState {
  if (action.type === "reset") return { ...initialDemo, events: [...initialDemo.events] };
  const fail = (message: string) => ({ ...state, message });
  const finish = (patch: Partial<DemoState>, message: string): DemoState => ({ ...state, ...patch, message, events: [...state.events, message].slice(-16) });
  const pending = state.status === "WAITING_APPROVAL" || state.status === "PARTIALLY_APPROVED";
  if (action.type === "submit") {
    if (action.role !== "Employee" || !["DRAFT", "REVISION_REQUESTED"].includes(state.status)) return fail("Only the employee can submit a draft or requested revision.");
    if (!Number.isInteger(action.days) || action.days < 1 || action.days > 12 - state.used) return fail("Choose 1–12 working days within the sample available balance.");
    if ((action.startDate || action.endDate) && countWorkingDays(action.startDate ?? "", action.endDate ?? "") !== action.days) return fail("Choose a valid date range.");
    if (!action.reason.trim()) return fail("Add a reason before submitting.");
    return finish({ startDate: action.startDate ?? state.startDate, endDate: action.endDate ?? state.endDate, days: action.days, reason: action.reason.trim(), held: action.days, status: state.approved ? "PARTIALLY_APPROVED" : "WAITING_APPROVAL" }, state.status === "DRAFT" ? `Request submitted · Master holds ${action.days} days · Manager is next.` : `Revision submitted · Hold adjusted to ${action.days} days · Earlier approvals preserved.`);
  }
  if (action.type === "cancel") {
    if (action.role !== "Employee" || !(pending || state.status === "REVISION_REQUESTED")) return fail("This demo supports employee cancellation of pending requests only.");
    return finish({ status: "CANCELLED", held: 0 }, "Request cancelled · Reserved days released.");
  }
  const expected = state.approved === 0 ? "Manager" : "HR";
  if (!pending || action.role !== expected) return fail(`This action requires the current assigned approver (${expected}) and a pending request.`);
  const note = action.note?.trim() ?? "";
  if (action.type !== "approve" && !note) return fail("A note is required to reject or request a revision.");
  if (action.type === "reject") return finish({ status: "REJECTED", held: 0, note }, `${expected} rejected the request · Reserved days released.`);
  if (action.type === "revise") return finish({ status: "REVISION_REQUESTED", note }, `${expected} requested a revision · Reserved days remain held.`);
  if (state.approved === 0) return finish({ status: "PARTIALLY_APPROVED", approved: 1, note }, "Manager approved · HR is next · Days remain held.");
  return finish({ status: "APPROVED", approved: 2, used: state.days, held: 0, note }, "HR approved · Leave balance committed · Working-day attendance applied · Performance recalculation queued.");
}

export function countWorkingDays(start: string, end: string): number {
  const parse = (value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
    const time = Date.parse(`${value}T00:00:00Z`);
    return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value ? time : NaN;
  };
  const from = parse(start), to = parse(end);
  if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) return 0;
  const total = Math.floor((to - from) / 86400000) + 1;
  const weeks = Math.floor(total / 7);
  let days = weeks * 5;
  for (let i = weeks * 7; i < total; i++) {
    const weekday = new Date(from + i * 86400000).getUTCDay();
    if (weekday !== 0 && weekday !== 6) days++;
  }
  return days;
}
