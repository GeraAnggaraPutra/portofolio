// Run with Node 22.6+: node --experimental-strip-types scripts/test-approval-demo.mjs
import assert from "node:assert/strict";
import { countWorkingDays, initialDemo, approvalDemoReducer as reduce } from "../src/lib/approval-demo.ts";

const submit = (state = initialDemo, days = 3) => reduce(state, { type: "submit", role: "Employee", days, reason: "Sample leave" });
let state = submit();
assert.equal(state.held, 3);
assert.equal(reduce(state, { type: "approve", role: "HR" }).approved, 0);
state = reduce(state, { type: "approve", role: "Manager" });
assert.equal(state.status, "PARTIALLY_APPROVED");
assert.equal(reduce(state, { type: "approve", role: "Manager" }).approved, 1);
assert.equal(reduce(state, { type: "revise", role: "HR", note: " " }).status, state.status);
state = reduce(state, { type: "revise", role: "HR", note: "Adjust duration" });
assert.equal(state.held, 3);
state = submit(state, 2);
assert.equal(state.approved, 1);
assert.equal(state.held, 2);
state = reduce(state, { type: "approve", role: "HR" });
assert.equal(state.used, 2);
assert.equal(state.held, 0);
assert.equal(state.status, "APPROVED");
assert.equal(reduce(state, { type: "approve", role: "HR" }).used, 2);
for (const type of ["reject", "cancel"]) {
  const result = reduce(submit(), { type, role: type === "cancel" ? "Employee" : "Manager", note: "Sample decision" });
  assert.equal(result.held, 0);
  assert.equal(result.used, 0);
}
for (const days of [0, 13, 1.5, NaN]) assert.equal(submit(initialDemo, days).status, "DRAFT");
assert.equal(reduce(initialDemo, { type: "submit", role: "Employee", days: 2, reason: " " }).status, "DRAFT");
assert.equal(reduce(submit(), { type: "cancel", role: "HR" }).held, 3);
assert.deepEqual(reduce(state, { type: "reset" }), initialDemo);
console.log("Approval demo checks passed: ordered access, revision preservation, balance lifecycle, validation, replay guards, reset.");

assert.equal(countWorkingDays("2027-01-08", "2027-01-11"), 2);
assert.equal(countWorkingDays("2027-01-09", "2027-01-10"), 0);
assert.equal(countWorkingDays("2027-01-11", "2027-01-08"), 0);
assert.equal(countWorkingDays("2027-02-30", "2027-03-01"), 0);
assert.equal(countWorkingDays("2028-02-28", "2028-03-01"), 3);
assert.equal(countWorkingDays("", "2027-01-01"), 0);
const dated = reduce(initialDemo, {type:"submit", role:"Employee", days:2, reason:"Sample", startDate:"2027-01-08", endDate:"2027-01-11"});
assert.equal(dated.startDate, "2027-01-08");
assert.equal(dated.held, 2);
console.log("Date range checks passed: inclusive working days, weekends, leap year, invalid and reversed ranges.");
