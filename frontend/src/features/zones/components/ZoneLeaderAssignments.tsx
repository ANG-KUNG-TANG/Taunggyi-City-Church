import { useOperationalLabels } from "@/i18n/operationalLabels";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import {
  useEndZoneLeaderAssignment,
  useZoneAssignments,
} from "@/features/zones/hooks/useZoneAssignments";
import { ZoneLeaderAssignmentForm } from "@/features/zones/components/ZoneLeaderAssignmentForm";

import type { ZoneLeaderAssignment } from "@/features/zones/services/zoneAssignmentService";

interface ZoneLeaderAssignmentsProps {
  zoneId: string;
  zoneName: string;
  isActive: boolean;
}

type AssignmentStatus = "Upcoming" | "Active" | "Ended" | "Unknown";

function formatDate(
  value: string | null,
  locale: string,
  noEndDate: string,
): string {
  if (!value) {
    return noEndDate;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    dateStyle: "medium",
    timeStyle: "long",
  }).format(date);
}

function getAssignmentStatus(
  assignment: ZoneLeaderAssignment,
): AssignmentStatus {
  const now = Date.now();
  const start = new Date(assignment.effective_from).getTime();

  if (Number.isNaN(start)) {
    return "Unknown";
  }

  const end =
    assignment.effective_to === null
      ? null
      : new Date(assignment.effective_to).getTime();

  if (end !== null && Number.isNaN(end)) {
    return "Unknown";
  }

  if (start > now) {
    return "Upcoming";
  }

  if (end !== null && end <= now) {
    return "Ended";
  }

  return "Active";
}

function getStatusVariant(status: AssignmentStatus) {
  switch (status) {
    case "Active":
      return "success" as const;
    case "Upcoming":
      return "info" as const;
    case "Ended":
      return "default" as const;
    default:
      return "warning" as const;
  }
}

export function ZoneLeaderAssignments({
  zoneId,
  zoneName,
  isActive,
}: ZoneLeaderAssignmentsProps) {
  const { l, locale, errorMessage } = useOperationalLabels();
  const assignmentsQuery = useZoneAssignments(zoneId);
  const endMutation = useEndZoneLeaderAssignment();

  const assignments = assignmentsQuery.data ?? [];

  function handleEndAssignment(assignment: ZoneLeaderAssignment) {
    const confirmed = window.confirm(
      l.endConfirm.replace(/\{(email|zone)\}/g, (_, key: string) =>
        key === "email" ? assignment.user_email : zoneName,
      ),
    );

    if (!confirmed) {
      return;
    }

    endMutation.mutate({
      zoneId,
      assignmentId: assignment.id,
    });
  }

  return (
    <section className="min-w-0 space-y-3 rounded-xl border border-border bg-white p-4">
      <div>
        <h3 className="text-lg font-semibold text-text-primary">
          {l.leaderAssignments}
        </h3>

        <p className="mt-1 text-sm text-text-secondary">
          {l.assignmentHistory.replace("{zone}", () => zoneName)}
        </p>
      </div>

      {!isActive ? (
        <p className="rounded-lg border border-border bg-sage/20 p-4 text-sm text-text-secondary">
          {l.inactiveZoneNotice}
        </p>
      ) : assignmentsQuery.isSuccess ? (
        <ZoneLeaderAssignmentForm zoneId={zoneId} assignments={assignments} />
      ) : (
        <p className="rounded-lg border border-border bg-sage/20 p-4 text-sm text-text-secondary">
          {l.loadHistoryFirst}
        </p>
      )}

      {assignmentsQuery.isLoading ? (
        <div className="flex min-h-32 items-center justify-center">
          <Spinner size="lg" label={l.loadingAssignments} />
        </div>
      ) : assignmentsQuery.isError ? (
        <div className="space-y-3" role="alert">
          <p className="text-sm text-danger">
            {errorMessage(assignmentsQuery.error, l.loadAssignmentsError)}
          </p>

          <Button
            size="sm"
            variant="outline"
            onClick={() => assignmentsQuery.refetch()}
          >
            {l.retry}
          </Button>
        </div>
      ) : assignments.length === 0 ? (
        <div className="py-6 text-center">
          <p className="font-medium text-text-primary">{l.noAssignments}</p>

          <p className="mt-1 text-sm text-text-secondary">
            {l.noAssignmentHistory}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table
            aria-label={l.leaderAssignments}
            className="w-full min-w-[850px] text-left text-sm"
          >
            <thead>
              <tr className="border-b border-border text-text-secondary">
                <th scope="col" className="px-3 py-3 font-medium">
                  {l.leaderEmail}
                </th>
                <th scope="col" className="px-3 py-3 font-medium">
                  {l.assignedBy}
                </th>
                <th scope="col" className="px-3 py-3 font-medium">
                  {l.effectiveFrom}
                </th>
                <th scope="col" className="px-3 py-3 font-medium">
                  {l.effectiveTo}
                </th>
                <th scope="col" className="px-3 py-3 font-medium">
                  {l.status}
                </th>
                <th scope="col" className="px-3 py-3 font-medium">
                  {l.action}
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-border">
              {assignments.map((assignment) => {
                const status = getAssignmentStatus(assignment);
                const canEnd = status === "Active";

                const isEnding =
                  endMutation.isPending &&
                  endMutation.variables?.assignmentId === assignment.id;

                return (
                  <tr key={assignment.id}>
                    <td className="break-all px-3 py-4 font-medium text-text-primary">
                      {assignment.user_email}
                    </td>

                    <td className="break-all px-3 py-4 text-text-secondary">
                      {assignment.assigned_by_email}
                    </td>

                    <td className="px-3 py-4 text-text-secondary">
                      {formatDate(
                        assignment.effective_from,
                        locale,
                        l.noEndDate,
                      )}
                    </td>

                    <td className="px-3 py-4 text-text-secondary">
                      {formatDate(assignment.effective_to, locale, l.noEndDate)}
                    </td>

                    <td className="px-3 py-4">
                      <Badge variant={getStatusVariant(status)}>
                        {
                          {
                            Active: l.active,
                            Upcoming: l.upcoming,
                            Ended: l.ended,
                            Unknown: l.unknown,
                          }[status]
                        }
                      </Badge>
                    </td>

                    <td className="px-3 py-4">
                      {canEnd && (
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={endMutation.isPending}
                          isLoading={isEnding}
                          onClick={() => handleEndAssignment(assignment)}
                        >
                          {l.endAssignment}
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {endMutation.isError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3">
          <p className="text-sm text-danger" role="alert">
            {errorMessage(endMutation.error, l.endAssignmentError)}
          </p>
        </div>
      )}
    </section>
  );
}
