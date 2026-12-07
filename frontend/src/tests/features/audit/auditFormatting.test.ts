import { describe, expect, it } from "vitest";
import { auditLabels } from "@/features/audit/i18n/auditLabels";
import {
  buildFilters,
  compareSnapshots,
  EMPTY_FILTERS,
  formatAuditTime,
  formatExactDecimal,
  formatSnapshotValue,
  labelFor,
  validateFilters,
} from "@/features/audit/utils/auditFormatting";
const l = auditLabels.en;

describe("Audit formatting and filters", () => {
  it("omits empty filters without changing historical entity names", () => {
    expect(buildFilters(EMPTY_FILTERS)).toEqual({});
    expect(
      buildFilters({
        ...EMPTY_FILTERS,
        entity_type: "Legacy Type",
        actor_id: " 11111111-1111-4111-8111-111111111111 ",
      }),
    ).toEqual({
      entity_type: "Legacy Type",
      actor_id: "11111111-1111-4111-8111-111111111111",
    });
  });
  it("validates UUIDs, invalid dates and reversed date ranges", () => {
    expect(
      validateFilters(
        { ...EMPTY_FILTERS, actor_id: "bad", start_date: "2026-02-30" },
        l,
      ),
    ).toEqual({ actor_id: l.invalidUuid, start_date: l.invalidDate });
    expect(
      validateFilters(
        { ...EMPTY_FILTERS, start_date: "2026-12-07", end_date: "2026-12-01" },
        l,
      ),
    ).toEqual({ end_date: l.invalidRange });
  });
  it("formats precise decimals and signed zero without binary float rounding", () => {
    expect(formatExactDecimal("999999999999.99", "en")).toBe(
      "999,999,999,999.99",
    );
    expect(formatExactDecimal("-0.50", "en")).toBe("-0.50");
    expect(formatExactDecimal("1500.00", "my-MM")).toContain(
      new Intl.NumberFormat("my-MM", { useGrouping: false }).format(0),
    );
  });
  it("uses UTC timestamps and preserves unknown action labels", () => {
    expect(formatAuditTime("2026-12-07T23:59:59.123456Z", "en")).toContain(
      "(UTC)",
    );
    expect(labelFor(l.actions, "toString")).toBe("toString");
  });
  it("filters unapproved fields and distinguishes missing from changed", () => {
    const rows = compareSnapshots(
      "Donation",
      {
        amount: "100.00",
        status: "PENDING",
        payment_method: "CASH",
        donor_identity: "private",
      },
      { amount: "100", status: "AUTHORISED", notes: "secret" },
    );
    expect(rows).toEqual([
      {
        field: "amount",
        before: "100.00",
        after: "100",
        comparison: "unchanged",
      },
      {
        field: "status",
        before: "PENDING",
        after: "AUTHORISED",
        comparison: "changed",
      },
      {
        field: "payment_method",
        before: "CASH",
        after: undefined,
        comparison: "unavailableComparison",
      },
    ]);
  });
  it("distinguishes null from absent and rejects nested values", () => {
    const rows = compareSnapshots("FinancialAdjustment", null, {
      donation_id: null,
      reason: { secret: "x" },
      amount_delta: "-0.50",
      currency_code: "USD",
    });
    expect(rows.map((r) => r.field)).toEqual(["donation_id", "amount_delta"]);
    expect(formatSnapshotValue("donation_id", rows[0].after, l, "en")).toBe(
      l.explicitNull,
    );
    expect(formatSnapshotValue("donation_id", rows[0].before, l, "en")).toBe(
      l.notRecorded,
    );
  });
});
