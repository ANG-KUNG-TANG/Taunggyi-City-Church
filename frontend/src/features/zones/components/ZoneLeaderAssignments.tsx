import { getApiErrorMessage } from "@/api/errorHandler";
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

function formatDate(value: string | null): string {
  if (!value) {
    return "No end date";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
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
  const assignmentsQuery = useZoneAssignments(zoneId);
  const endMutation = useEndZoneLeaderAssignment();

  const assignments = assignmentsQuery.data ?? [];

  function handleEndAssignment(assignment: ZoneLeaderAssignment) {
    const confirmed = window.confirm(
      `End the leadership assignment for ${assignment.user_email} in ${zoneName}? This will preserve the assignment history.`,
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
    <section className="space-y-4 rounded-xl border border-border bg-white p-5">
      <div>
        <h3 className="text-lg font-semibold text-text-primary">
          Leader assignments
        </h3>

        <p className="mt-1 text-sm text-text-secondary">
          Assignment history for {zoneName}.
        </p>
      </div>

      {!isActive ? (
        <p className="rounded-lg border border-border bg-sage/20 p-4 text-sm text-text-secondary">
          This zone is inactive. New Zone Leader assignments cannot be created.
        </p>
      ) : assignmentsQuery.isSuccess ? (
        <ZoneLeaderAssignmentForm zoneId={zoneId} assignments={assignments} />
      ) : (
        <p className="rounded-lg border border-border bg-sage/20 p-4 text-sm text-text-secondary">
          Assignment history must be loaded successfully before creating new
          assignments. Please wait or retry if loading fails.
        </p>
      )}

      {assignmentsQuery.isLoading ? (
        <div className="flex min-h-32 items-center justify-center">
          <Spinner size="lg" label="Loading leader assignments" />
        </div>
      ) : assignmentsQuery.isError ? (
        <div className="space-y-3" role="alert">
          <p className="text-sm text-danger">
            {getApiErrorMessage(
              assignmentsQuery.error,
              "Unable to load leader assignments.",
            )}
          </p>

          <Button
            size="sm"
            variant="outline"
            onClick={() => assignmentsQuery.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : assignments.length === 0 ? (
        <div className="py-6 text-center">
          <p className="font-medium text-text-primary">No leader assignments</p>

          <p className="mt-1 text-sm text-text-secondary">
            No leader assignments have been recorded for this zone.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-text-secondary">
                <th className="px-3 py-3 font-medium">Leader email</th>
                <th className="px-3 py-3 font-medium">Assigned by</th>
                <th className="px-3 py-3 font-medium">Effective from</th>
                <th className="px-3 py-3 font-medium">Effective to</th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="px-3 py-3 font-medium">Action</th>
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
                    <td className="px-3 py-4 font-medium text-text-primary">
                      {assignment.user_email}
                    </td>

                    <td className="px-3 py-4 text-text-secondary">
                      {assignment.assigned_by_email}
                    </td>

                    <td className="px-3 py-4 text-text-secondary">
                      {formatDate(assignment.effective_from)}
                    </td>

                    <td className="px-3 py-4 text-text-secondary">
                      {formatDate(assignment.effective_to)}
                    </td>

                    <td className="px-3 py-4">
                      <Badge variant={getStatusVariant(status)}>{status}</Badge>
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
                          End assignment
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
            {getApiErrorMessage(
              endMutation.error,
              "Unable to end this leader assignment.",
            )}
          </p>
        </div>
      )}
    </section>
  );
}
