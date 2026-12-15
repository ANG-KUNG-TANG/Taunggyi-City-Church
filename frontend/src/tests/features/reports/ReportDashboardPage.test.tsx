import { fireEvent, screen, within } from "@testing-library/react";
import { renderEnglish as render } from "@/tests/support/renderEnglish";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ReportsDashboardPage } from "@/features/reports/pages/ReportsDashboardPage";

const mocks = vi.hoisted(() => ({
  useMemberSummary: vi.fn(),
  useAttendanceSummary: vi.fn(),
  exportMembers: vi.fn(),
  exportAttendance: vi.fn(),
  memberRefetch: vi.fn(),
  attendanceRefetch: vi.fn(),
}));

vi.mock("@/features/reports/hooks/useReports", () => ({
  useMemberSummary: mocks.useMemberSummary,
  useAttendanceSummary: mocks.useAttendanceSummary,
}));

vi.mock("@/features/reports/services/reportService", () => ({
  reportService: {
    exportMembers: mocks.exportMembers,
    exportAttendance: mocks.exportAttendance,
  },
}));

const memberSummary = {
  total: 10,
  active: 8,
  inactive: 2,
  by_zone: [
    {
      zone_id: "zone-1",
      zone: "North Zone",
      total: 10,
      active: 8,
      inactive: 2,
    },
  ],
};

const attendanceSummary = {
  start_date: null,
  end_date: null,
  session_count: 4,
  present_count: 30,
  absent_count: 5,
  visitor_count: 3,
  recorded_members: 35,
  attendance_rate: 85.7,
};

describe("ReportsDashboardPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mocks.useMemberSummary.mockReturnValue({
      data: memberSummary,
      isLoading: false,
      isError: false,
      error: null,
      refetch: mocks.memberRefetch,
    });

    mocks.useAttendanceSummary.mockReturnValue({
      data: attendanceSummary,
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: mocks.attendanceRefetch,
    });
  });

  it("renders membership and attendance summaries", () => {
    render(<ReportsDashboardPage />);

    expect(
      screen.getByRole("heading", { name: "Operational Reports" }),
    ).toBeInTheDocument();

    expect(screen.getByText("Membership Summary")).toBeInTheDocument();
    expect(screen.getByText("Attendance Summary")).toBeInTheDocument();
    expect(screen.getByText("North Zone")).toBeInTheDocument();
  });

  it("keeps the membership table accessible with all four columns and live totals", () => {
    render(<ReportsDashboardPage />);

    const membership = screen.getByRole("region", {
      name: "Membership Summary",
    });
    const table = within(membership).getByRole("table", {
      name: "Membership by Zone",
    });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((header) => header.textContent),
    ).toEqual(["Zone", "Total", "Active", "Inactive"]);
    const zone = within(table).getByRole("row", { name: /North Zone/ });
    expect(
      within(zone)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual(["North Zone", "10", "8", "2"]);
  });

  it("keeps all six attendance metrics and CSV export in the attendance region", () => {
    render(<ReportsDashboardPage />);

    const attendance = screen.getByRole("region", {
      name: "Attendance Summary",
    });
    for (const label of [
      "Attendance Rate",
      "Sessions",
      "Recorded Attendance Entries",
      "Present",
      "Absent",
      "Visitors",
    ]) {
      // The reporting period may also contain the word Present.
      expect(
        within(attendance).getAllByText(label, { exact: true }).length,
      ).toBeGreaterThan(0);
    }
    expect(within(attendance).getByText("85.7%")).toBeInTheDocument();
    expect(within(attendance).getByText("35")).toBeInTheDocument();
    expect(
      within(attendance).getByRole("button", { name: "Export Attendance CSV" }),
    ).toBeEnabled();
  });

  it("does not apply draft dates before the Apply button is clicked", async () => {
    const user = userEvent.setup();

    render(<ReportsDashboardPage />);

    const startDate = screen.getByLabelText("Start date");
    const endDate = screen.getByLabelText("End date");

    await user.type(startDate, "2026-11-01");
    await user.type(endDate, "2026-11-30");

    expect(mocks.useAttendanceSummary).toHaveBeenLastCalledWith({});

    await user.click(screen.getByRole("button", { name: "Apply date range" }));

    expect(mocks.useAttendanceSummary).toHaveBeenLastCalledWith({
      start_date: "2026-11-01",
      end_date: "2026-11-30",
    });
  });

  it("clears both draft and applied dates", async () => {
    const user = userEvent.setup();

    render(<ReportsDashboardPage />);

    const startDate = screen.getByLabelText("Start date");
    const endDate = screen.getByLabelText("End date");

    await user.type(startDate, "2026-11-01");
    await user.type(endDate, "2026-11-30");

    await user.click(screen.getByRole("button", { name: "Apply date range" }));

    await user.click(screen.getByRole("button", { name: "Clear dates" }));

    expect(startDate).toHaveValue("");
    expect(endDate).toHaveValue("");
    expect(mocks.useAttendanceSummary).toHaveBeenLastCalledWith({});
  });

  it("rejects a date range where the start date is after the end date", () => {
    render(<ReportsDashboardPage />);

    fireEvent.change(screen.getByLabelText("Start date"), {
      target: { value: "2026-11-30" },
    });

    fireEvent.change(screen.getByLabelText("End date"), {
      target: { value: "2026-11-01" },
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "The start date must not be later than the end date.",
    );

    expect(
      screen.getByRole("button", { name: "Apply date range" }),
    ).toBeDisabled();
  });

  it("exports attendance using the applied date range, not draft dates", async () => {
    const user = userEvent.setup();
    const blob = new Blob(["attendance"], { type: "text/csv" });

    mocks.exportAttendance.mockResolvedValue(blob);

    render(<ReportsDashboardPage />);

    const startDate = screen.getByLabelText("Start date");
    const endDate = screen.getByLabelText("End date");

    await user.type(startDate, "2026-11-01");
    await user.type(endDate, "2026-11-30");

    await user.click(screen.getByRole("button", { name: "Apply date range" }));

    await user.clear(startDate);
    await user.type(startDate, "2026-11-05");

    await user.click(
      screen.getByRole("button", { name: /export attendance/i }),
    );

    expect(mocks.exportAttendance).toHaveBeenCalledWith({
      start_date: "2026-11-01",
      end_date: "2026-11-30",
    });
  });
});
