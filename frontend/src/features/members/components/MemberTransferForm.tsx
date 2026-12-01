import { isAxiosError } from "axios";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { getApiErrorMessage } from "@/api/errorHandler";
import { Button } from "@/components/ui/Button";
import { useTransferMember } from "@/features/members/hooks/useMembers";
import { useZones } from "@/features/members/hooks/useZones";
import type { MemberDetail } from "@/features/members/types/member.types";

const transferSchema = z.object({
  destination_zone_id: z
    .string()
    .trim()
    .min(1, "Please select a destination zone."),
  reason: z.string().trim().min(1, "A transfer reason is required."),
});

type TransferValues = z.infer<typeof transferSchema>;

interface MemberTransferFormProps {
  member: MemberDetail;
  onCancel: () => void;
  onTransferred: () => void;
  onReload: () => Promise<void>;
}

export function MemberTransferForm({
  member,
  onCancel,
  onTransferred,
  onReload,
}: MemberTransferFormProps) {
  const transferMutation = useTransferMember();
  const zonesQuery = useZones();

  const [review, setReview] = useState<TransferValues | null>(null);
  const [hasVersionConflict, setHasVersionConflict] = useState(false);
  const [isReloading, setIsReloading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TransferValues>({
    resolver: zodResolver(transferSchema),
    defaultValues: {
      destination_zone_id: "",
      reason: "",
    },
  });

  const availableZones = (zonesQuery.data ?? []).filter(
    (zone) => zone.is_active && zone.id !== member.zone,
  );

  const selectedZone = availableZones.find(
    (zone) => zone.id === review?.destination_zone_id,
  );

  function handleReview(values: TransferValues) {
    setHasVersionConflict(false);
    setReview({
      destination_zone_id: values.destination_zone_id,
      reason: values.reason.trim(),
    });
  }

  async function handleConfirmTransfer() {
    if (!review || hasVersionConflict) {
      return;
    }

    try {
      await transferMutation.mutateAsync({
        id: member.id,
        payload: {
          destination_zone_id: review.destination_zone_id,
          reason: review.reason,
          expected_version: member.version,
        },
      });

      onTransferred();
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 409) {
        setHasVersionConflict(true);
      }
    }
  }

  async function handleReload() {
    setIsReloading(true);

    try {
      await onReload();
    } finally {
      setIsReloading(false);
    }
  }

  const isPending = transferMutation.isPending;

  return (
    <section className="space-y-5 rounded-xl border border-border bg-white p-5">
      <div>
        <h2 className="text-lg font-semibold text-text-primary">
          Transfer member to another zone
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          Select an active destination zone and provide a reason for this
          transfer.
        </p>
      </div>

      {hasVersionConflict && (
        <div
          className="space-y-3 rounded-lg border border-amber-300 bg-amber-50 p-4"
          role="alert"
        >
          <p className="text-sm font-medium text-amber-900">
            This member has been modified by another user.
          </p>

          <p className="text-sm text-amber-800">
            The transfer was not completed. Reload the latest member information
            before attempting another transfer.
          </p>

          <Button
            type="button"
            size="sm"
            onClick={handleReload}
            isLoading={isReloading}
          >
            Reload latest information
          </Button>
        </div>
      )}

      {zonesQuery.isError && (
        <div className="space-y-3 rounded-lg border border-danger/30 bg-red-50 p-4">
          <p className="text-sm text-danger" role="alert">
            Unable to load the available zones.
          </p>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void zonesQuery.refetch()}
          >
            Try again
          </Button>
        </div>
      )}

      {!review ? (
        <form onSubmit={handleSubmit(handleReview)} className="space-y-5">
          <fieldset
            disabled={
              isPending ||
              hasVersionConflict ||
              zonesQuery.isLoading ||
              zonesQuery.isError ||
              availableZones.length === 0
            }
            className="space-y-5"
          >
            <div className="space-y-1.5">
              <label
                htmlFor="transfer-destination-zone"
                className="block text-sm font-medium text-text-primary"
              >
                Destination zone
                <span className="ml-1 text-danger" aria-hidden="true">
                  *
                </span>
              </label>

              <select
                id="transfer-destination-zone"
                {...register("destination_zone_id")}
                aria-invalid={Boolean(errors.destination_zone_id)}
                aria-describedby="transfer-destination-error"
                className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm text-text-primary outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              >
                <option value="">
                  {zonesQuery.isLoading
                    ? "Loading zones..."
                    : "Select a destination zone"}
                </option>

                {availableZones.map((zone) => (
                  <option key={zone.id} value={zone.id}>
                    {zone.name}
                  </option>
                ))}
              </select>

              <p
                id="transfer-destination-error"
                className="text-xs text-danger"
                role={errors.destination_zone_id ? "alert" : undefined}
              >
                {errors.destination_zone_id?.message ?? ""}
              </p>

              {availableZones.length === 0 &&
                !zonesQuery.isLoading &&
                !zonesQuery.isError && (
                  <p className="text-xs text-text-secondary">
                    No other active zones are currently available.
                  </p>
                )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="transfer-reason"
                className="block text-sm font-medium text-text-primary"
              >
                Reason for transfer
                <span className="ml-1 text-danger" aria-hidden="true">
                  *
                </span>
              </label>

              <textarea
                id="transfer-reason"
                rows={4}
                {...register("reason")}
                aria-invalid={Boolean(errors.reason)}
                aria-describedby="transfer-reason-error"
                placeholder="Explain why this member needs to be transferred."
                className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm text-text-primary outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              />

              {errors.reason && (
                <p
                  id="transfer-reason-error"
                  className="text-xs text-danger"
                  role="alert"
                >
                  {errors.reason.message}
                </p>
              )}
            </div>
          </fieldset>

          <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isPending}
            >
              Cancel
            </Button>

            <Button
              type="submit"
              disabled={
                isPending ||
                hasVersionConflict ||
                zonesQuery.isLoading ||
                zonesQuery.isError ||
                availableZones.length === 0
              }
            >
              Review transfer
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-5">
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-4">
            <h3 className="font-semibold text-amber-900">
              Confirm member transfer
            </h3>

            <p className="mt-1 text-sm text-amber-800">
              Review the information below carefully. Confirming this action
              will change the member's current zone.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-lg border border-border p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-text-secondary">Member</p>
              <p className="mt-1 text-sm font-semibold text-text-primary">
                {member.full_name}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-text-secondary">
                Current zone
              </p>
              <p className="mt-1 text-sm font-semibold text-text-primary">
                {member.zone_name}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-text-secondary">
                Destination zone
              </p>
              <p className="mt-1 text-sm font-semibold text-text-primary">
                {selectedZone?.name ?? "Unavailable"}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-text-secondary">
                Record version
              </p>
              <p className="mt-1 text-sm font-semibold text-text-primary">
                {member.version}
              </p>
            </div>

            <div className="sm:col-span-2">
              <p className="text-xs font-medium text-text-secondary">
                Transfer reason
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-text-primary">
                {review.reason}
              </p>
            </div>
          </div>

          {transferMutation.isError && !hasVersionConflict && (
            <p className="text-sm text-danger" role="alert">
              {getApiErrorMessage(
                transferMutation.error,
                "Unable to transfer this member.",
              )}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isPending || isReloading}
            >
              Cancel transfer
            </Button>

            <Button
              type="button"
              variant="secondary"
              onClick={() => setReview(null)}
              disabled={isPending || hasVersionConflict}
            >
              Back to form
            </Button>

            <Button
              type="button"
              variant="danger"
              onClick={() => void handleConfirmTransfer()}
              isLoading={isPending}
              disabled={hasVersionConflict || isReloading || !selectedZone}
            >
              Confirm transfer
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
