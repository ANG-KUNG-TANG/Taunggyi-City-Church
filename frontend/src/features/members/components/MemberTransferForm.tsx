import { useOperationalLabels } from "@/i18n/operationalLabels";
import { isAxiosError } from "axios";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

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
  const { l, errorMessage, validationMessage, formatNumber } =
    useOperationalLabels();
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
    <section className="tcc-member-form space-y-4 rounded-lg border border-border bg-white p-4">
      <div>
        <h2 className="text-lg font-semibold text-text-primary">
          {l.transferHeading}
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          {l.transferDescription}
        </p>
      </div>

      {hasVersionConflict && (
        <div
          className="space-y-3 rounded-lg border border-amber-300 bg-amber-50 p-4"
          role="alert"
        >
          <p className="text-sm font-medium text-amber-900">
            {l.memberConflict}
          </p>

          <p className="text-sm text-amber-800">{l.transferConflict}</p>

          <Button
            type="button"
            size="sm"
            onClick={handleReload}
            isLoading={isReloading}
          >
            {l.reloadLatest}
          </Button>
        </div>
      )}

      {zonesQuery.isError && (
        <div className="space-y-3 rounded-lg border border-danger/30 bg-red-50 p-4">
          <p className="text-sm text-danger" role="alert">
            {l.loadAvailableZonesError}
          </p>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void zonesQuery.refetch()}
          >
            {l.retry}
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
                {l.destinationZone}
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
                    ? l.loadingZonesDots
                    : l.selectDestination}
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
                {validationMessage(errors.destination_zone_id?.message) ?? ""}
              </p>

              {availableZones.length === 0 &&
                !zonesQuery.isLoading &&
                !zonesQuery.isError && (
                  <p className="text-xs text-text-secondary">
                    {l.noOtherZones}
                  </p>
                )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="transfer-reason"
                className="block text-sm font-medium text-text-primary"
              >
                {l.reasonForTransfer}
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
                placeholder={l.reasonPlaceholder}
                className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm text-text-primary outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              />

              {errors.reason && (
                <p
                  id="transfer-reason-error"
                  className="text-xs text-danger"
                  role="alert"
                >
                  {validationMessage(errors.reason?.message)}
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
              {l.cancel}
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
              {l.reviewTransfer}
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-5">
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-4">
            <h3 className="font-semibold text-amber-900">
              {l.confirmTransferHeading}
            </h3>

            <p className="mt-1 text-sm text-amber-800">
              {l.confirmTransferDescription}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-lg border border-border p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-text-secondary">
                {l.member}
              </p>
              <p className="mt-1 text-sm font-semibold text-text-primary">
                {member.full_name}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-text-secondary">
                {l.currentZone}
              </p>
              <p className="mt-1 text-sm font-semibold text-text-primary">
                {member.zone_name}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-text-secondary">
                {l.destinationZone}
              </p>
              <p className="mt-1 text-sm font-semibold text-text-primary">
                {selectedZone?.name ?? l.unavailable}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-text-secondary">
                {l.version}
              </p>
              <p className="mt-1 text-sm font-semibold text-text-primary">
                {formatNumber(member.version)}
              </p>
            </div>

            <div className="sm:col-span-2">
              <p className="text-xs font-medium text-text-secondary">
                {l.transferReason}
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-text-primary">
                {review.reason}
              </p>
            </div>
          </div>

          {transferMutation.isError && !hasVersionConflict && (
            <p className="text-sm text-danger" role="alert">
              {errorMessage(transferMutation.error, l.transferError)}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isPending || isReloading}
            >
              {l.cancelTransfer}
            </Button>

            <Button
              type="button"
              variant="secondary"
              onClick={() => setReview(null)}
              disabled={isPending || hasVersionConflict}
            >
              {l.backForm}
            </Button>

            <Button
              type="button"
              variant="danger"
              onClick={() => void handleConfirmTransfer()}
              isLoading={isPending}
              disabled={hasVersionConflict || isReloading || !selectedZone}
            >
              {l.confirmTransfer}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
