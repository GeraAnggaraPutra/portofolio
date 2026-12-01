// A local, deliberately scoped simulation of the verified leave approval lifecycle.
// Sample policy: 12 available days and two sequential approvers. No production API calls.
export type DemoRole = "Employee" | "Manager" | "HR";
export type DemoStatus = "DRAFT" | "WAITING_APPROVAL" | "PARTIALLY_APPROVED" | "REVISION_REQUESTED" | "APPROVED" | "REJECTED" | "CANCELLED";
export type DemoState = {
  status: DemoStatus; days: number; reason: string; held: number; used: number;
  approved: number; note: string; events: string[]; message: string;
};
export const initialDemo: DemoState = {
  status: "DRAFT", days: 3, reason: "Personal leave", held: 0, used: 0, approved: 0, note: "",
  events: ["Sample policy loaded · 12 days available · Manager → HR"],
  message: "Start as the employee. Submit a request, then switch to its assigned approver.",
};
export type DemoAction = { type: "reset" } | { type: "submit"; role: DemoRole; days: number; reason: string } | { type: "approve" | "reject" | "revise" | "cancel"; role: DemoRole; note?: string };
export function approvalDemoReducer(state: DemoState, action: DemoAction): DemoState {
  if (action.type === "reset") return { ...initialDemo, events: [...initialDemo.events] };
  const fail = (message: string) => ({ ...state, message });
  const finish = (patch: Partial<DemoState>, message: string): DemoState => ({ ...state, ...patch, message, events: [...state.events, message].slice(-16) });
  const pending = state.status === "WAITING_APPROVAL" || state.status === "PARTIALLY_APPROVED";
  if (action.type === "submit") {
    if (action.role !== "Employee" || !["DRAFT", "REVISION_REQUESTED"].includes(state.status)) return fail("Only the employee can submit a draft or requested revision.");
    if (!Number.isInteger(action.days) || action.days < 1 || action.days > 12 - state.used) return fail("Choose 1–12 working days within the sample available balance.");
    if (!action.reason.trim()) return fail("Add a reason before submitting.");
    return finish({ days: action.days, reason: action.reason.trim(), held: action.days, status: state.approved ? "PARTIALLY_APPROVED" : "WAITING_APPROVAL" }, state.status === "DRAFT" ? `Request submitted · Master holds ${action.days} days · Manager is next.` : `Revision submitted · Hold adjusted to ${action.days} days · Earlier approvals preserved.`);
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
