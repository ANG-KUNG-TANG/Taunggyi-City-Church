import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { getApiErrorMessage } from "@/api/errorHandler";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  useCreateZoneLeaderAssignment,
  useEligibleZoneLeaders,
} from "@/features/zones/hooks/useZoneAssignments";

import type {
  EligibleZoneLeader,
  ZoneLeaderAssignment,
} from "@/features/zones/services/zoneAssignmentService";

const assignmentSchema = z
  .object({
    userId: z.string().min(1, "Please select a Zone Leader."),
    effectiveFrom: z.string(),
    effectiveTo: z.string(),
  })
  .superRefine((values, context) => {
    const start = values.effectiveFrom
      ? new Date(values.effectiveFrom).getTime()
      : null;

    const end = values.effectiveTo
      ? new Date(values.effectiveTo).getTime()
      : null;

    if (start !== null && !Number.isFinite(start)) {
      context.addIssue({
        code: "custom",
        path: ["effectiveFrom"],
        message: "Please provide a valid start date.",
      });
    }

    if (end !== null && !Number.isFinite(end)) {
      context.addIssue({
        code: "custom",
        path: ["effectiveTo"],
        message: "Please provide a valid end date.",
      });
      return;
    }

    if (
      start !== null &&
      end !== null &&
      Number.isFinite(start) &&
      end <= start
    ) {
      context.addIssue({
        code: "custom",
        path: ["effectiveTo"],
        message: "The end date must be later than the start date.",
      });
    }
  });

type AssignmentFormValues = z.infer<typeof assignmentSchema>;

interface ZoneLeaderAssignmentFormProps {
  zoneId: string;
  assignments: ZoneLeaderAssignment[];
}

/**
 * Assignment periods use half-open intervals:
 * [effective_from, effective_to)
 *
 * An assignment ending exactly when another begins is valid.
 */
function hasOverlappingAssignment(
  leaderId: string,
  assignments: ZoneLeaderAssignment[],
  proposedStart: number,
  proposedEnd: number | null,
): boolean {
  if (
    !Number.isFinite(proposedStart) ||
    (proposedEnd !== null && !Number.isFinite(proposedEnd))
  ) {
    return true;
  }

  return assignments.some((assignment) => {
    if (assignment.user !== leaderId) {
      return false;
    }

    const existingStart = new Date(assignment.effective_from).getTime();

    const existingEnd =
      assignment.effective_to === null
        ? null
        : new Date(assignment.effective_to).getTime();

    // Treat malformed historical records conservatively.
    if (
      !Number.isFinite(existingStart) ||
      (existingEnd !== null && !Number.isFinite(existingEnd))
    ) {
      return true;
    }

    const startsBeforeProposedEnd =
      proposedEnd === null || existingStart < proposedEnd;

    const endsAfterProposedStart =
      existingEnd === null || existingEnd > proposedStart;

    return startsBeforeProposedEnd && endsAfterProposedStart;
  });
}

export function ZoneLeaderAssignmentForm({
  zoneId,
  assignments,
}: ZoneLeaderAssignmentFormProps) {
  const leadersQuery = useEligibleZoneLeaders();
  const createMutation = useCreateZoneLeaderAssignment();

  // Keep the reference time stable across renders.
  const [referenceNow] = useState(() => Date.now());

  const {
    control,
    register,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<AssignmentFormValues>({
    resolver: zodResolver(assignmentSchema),
    defaultValues: {
      userId: "",
      effectiveFrom: "",
      effectiveTo: "",
    },
  });

  const effectiveFrom = useWatch({
    control,
    name: "effectiveFrom",
  });

  const effectiveTo = useWatch({
    control,
    name: "effectiveTo",
  });

  const selectedUserId = useWatch({
    control,
    name: "userId",
  });

  const leaders: EligibleZoneLeader[] = leadersQuery.data ?? [];

  const proposedStart = effectiveFrom
    ? new Date(effectiveFrom).getTime()
    : referenceNow;

  const proposedEnd = effectiveTo ? new Date(effectiveTo).getTime() : null;

  const dateRangeError =
    effectiveTo &&
    (proposedEnd === null ||
      !Number.isFinite(proposedStart) ||
      !Number.isFinite(proposedEnd) ||
      proposedEnd <= proposedStart)
      ? "The end date must be later than the start date."
      : null;

  const proposedPeriodIsValid =
    Number.isFinite(proposedStart) &&
    (proposedEnd === null ||
      (Number.isFinite(proposedEnd) && proposedEnd > proposedStart));

  // Keep leaders visible while the user corrects an invalid date range.
  const availableLeaders = proposedPeriodIsValid
    ? leaders.filter(
        (leader) =>
          !hasOverlappingAssignment(
            leader.id,
            assignments,
            proposedStart,
            proposedEnd,
          ),
      )
    : leaders;

  const selectedLeader = leaders.find((leader) => leader.id === selectedUserId);

  const selectedLeaderIsAvailable = availableLeaders.some(
    (leader) => leader.id === selectedUserId,
  );

  const selectedLeaderHasConflict =
    proposedPeriodIsValid &&
    Boolean(selectedUserId) &&
    !selectedLeaderIsAvailable;

  useEffect(() => {
    if (selectedUserId && selectedLeaderIsAvailable) {
      clearErrors("userId");
    }
  }, [selectedUserId, selectedLeaderIsAvailable, clearErrors]);

  async function onSubmit(values: AssignmentFormValues) {
    const start = values.effectiveFrom
      ? new Date(values.effectiveFrom).getTime()
      : referenceNow;

    const end = values.effectiveTo
      ? new Date(values.effectiveTo).getTime()
      : null;

    if (
      !Number.isFinite(start) ||
      (end !== null && (!Number.isFinite(end) || end <= start))
    ) {
      setError("effectiveTo", {
        type: "validate",
        message: "The end date must be later than the start date.",
      });
      return;
    }

    if (hasOverlappingAssignment(values.userId, assignments, start, end)) {
      setError("userId", {
        type: "validate",
        message:
          "This Zone Leader already has an assignment that overlaps the selected period. Choose another leader or adjust the dates.",
      });
      return;
    }

    try {
      await createMutation.mutateAsync({
        zoneId,
        payload: {
          user_id: values.userId,
          ...(values.effectiveFrom && {
            effective_from: new Date(values.effectiveFrom).toISOString(),
          }),
          ...(values.effectiveTo && {
            effective_to: new Date(values.effectiveTo).toISOString(),
          }),
        },
      });

      reset();
    } catch {
      // The mutation error is displayed below.
    }
  }

  const userField = register("userId");

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-4 rounded-lg border border-border bg-sage/20 p-4"
    >
      <div>
        <h4 className="font-semibold text-text-primary">
          Assign a Zone Leader
        </h4>

        <p className="mt-1 text-sm text-text-secondary">
          Select an eligible Zone Leader account and define its assignment
          period.
        </p>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="zone-leader-user"
          className="block text-sm font-medium text-text-primary"
        >
          Zone Leader <span className="text-danger">*</span>
        </label>

        <select
          id="zone-leader-user"
          {...userField}
          onChange={(event) => {
            userField.onChange(event);
          }}
          disabled={
            leadersQuery.isLoading ||
            leadersQuery.isError ||
            leaders.length === 0 ||
            createMutation.isPending
          }
          className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm text-text-primary outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:bg-sage/50"
          aria-invalid={Boolean(errors.userId)}
        >
          <option value="">
            {leadersQuery.isLoading
              ? "Loading eligible leaders..."
              : "Select a Zone Leader"}
          </option>

          {selectedLeader && !selectedLeaderIsAvailable && (
            <option value={selectedLeader.id} disabled>
              {selectedLeader.email} — overlapping assignment
            </option>
          )}

          {availableLeaders.map((leader) => {
            const fullName = [leader.first_name, leader.last_name]
              .filter(Boolean)
              .join(" ");

            return (
              <option key={leader.id} value={leader.id}>
                {fullName ? `${fullName} (${leader.email})` : leader.email}
              </option>
            );
          })}
        </select>

        {errors.userId && (
          <p className="text-xs text-danger" role="alert">
            {errors.userId.message}
          </p>
        )}

        {selectedLeaderHasConflict && (
          <p className="text-xs text-danger" role="alert">
            This leader has an existing assignment that conflicts with the
            selected period. Choose another leader or adjust the dates.
          </p>
        )}
      </div>

      {leadersQuery.isError && (
        <div className="space-y-2" role="alert">
          <p className="text-sm text-danger">
            {getApiErrorMessage(
              leadersQuery.error,
              "Unable to load eligible Zone Leaders.",
            )}
          </p>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => leadersQuery.refetch()}
          >
            Retry loading leaders
          </Button>
        </div>
      )}

      {!leadersQuery.isLoading &&
        !leadersQuery.isError &&
        leaders.length === 0 && (
          <p className="text-sm text-text-secondary">
            No eligible Zone Leader accounts are currently available.
          </p>
        )}

      {!leadersQuery.isLoading &&
        !leadersQuery.isError &&
        leaders.length > 0 &&
        availableLeaders.length === 0 &&
        proposedPeriodIsValid && (
          <p className="text-sm text-text-secondary">
            All eligible Zone Leaders already have assignments that overlap the
            selected period. Try changing the assignment dates.
          </p>
        )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Effective from"
          type="datetime-local"
          {...register("effectiveFrom")}
          error={errors.effectiveFrom?.message}
          disabled={createMutation.isPending}
        />

        <Input
          label="Effective to"
          type="datetime-local"
          {...register("effectiveTo")}
          error={errors.effectiveTo?.message}
          hint="Leave empty for an ongoing assignment."
          disabled={createMutation.isPending}
        />
      </div>

      {dateRangeError && (
        <p className="text-sm text-danger" role="alert">
          {dateRangeError}
        </p>
      )}

      {createMutation.isError && (
        <p className="text-sm text-danger" role="alert">
          {getApiErrorMessage(
            createMutation.error,
            "Unable to create this Zone Leader assignment.",
          )}
        </p>
      )}

      <div className="flex justify-end border-t border-border pt-3">
        <Button
          type="submit"
          isLoading={createMutation.isPending}
          disabled={
            leadersQuery.isLoading ||
            leadersQuery.isError ||
            availableLeaders.length === 0 ||
            Boolean(dateRangeError) ||
            createMutation.isPending
          }
        >
          Create assignment
        </Button>
      </div>
    </form>
  );
}
