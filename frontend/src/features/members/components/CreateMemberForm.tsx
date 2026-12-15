import { useOperationalLabels } from "@/i18n/operationalLabels";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useCreateMember } from "@/features/members/hooks/useMembers";
import { useZones } from "@/features/members/hooks/useZones";

const memberSchema = z.object({
  zone_id: z.string().min(1, "Please select a zone."),
  full_name: z
    .string()
    .trim()
    .min(1, "Full name is required.")
    .max(200, "Full name cannot exceed 200 characters."),
  phone: z.string().trim().max(40, "Phone number is too long."),
  address: z.string().trim(),
  notes: z.string().trim(),
});

type MemberFormValues = z.infer<typeof memberSchema>;

interface CreateMemberFormProps {
  onCancel: () => void;
  onCreated: () => void;
}

export function CreateMemberForm({
  onCancel,
  onCreated,
}: CreateMemberFormProps) {
  const { l, errorMessage, validationMessage } = useOperationalLabels();
  const zonesQuery = useZones();
  const createMember = useCreateMember();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<MemberFormValues>({
    resolver: zodResolver(memberSchema),
    defaultValues: {
      zone_id: "",
      full_name: "",
      phone: "",
      address: "",
      notes: "",
    },
  });

  async function onSubmit(values: MemberFormValues) {
    try {
      await createMember.mutateAsync(values);
      reset();
      onCreated();
    } catch {
      // The mutation error is displayed below.
    }
  }

  const activeZones = (zonesQuery.data ?? []).filter((zone) => zone.is_active);

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="tcc-member-form mb-4 space-y-4 rounded-lg border border-border bg-sage/20 p-4"
    >
      <div>
        <h3 className="text-lg font-semibold text-text-primary">
          {l.registerHeading}
        </h3>
        <p className="mt-1 text-sm text-text-secondary">
          {l.registerDescription}
        </p>
      </div>

      {zonesQuery.isLoading ? (
        <p className="text-sm text-text-secondary">{l.loadingAvailableZones}</p>
      ) : zonesQuery.isError ? (
        <p className="text-sm text-danger" role="alert">
          {l.loadZonesRetry}
        </p>
      ) : activeZones.length === 0 ? (
        <p className="text-sm text-danger" role="alert">
          {l.noActiveZones}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="member-zone"
              className="block text-sm font-medium text-text-primary"
            >
              {l.zone} <span className="text-danger">*</span>
            </label>

            <select
              id="member-zone"
              {...register("zone_id")}
              aria-invalid={Boolean(errors.zone_id)}
              className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            >
              <option value="">{l.selectZone}</option>

              {activeZones.map((zone) => (
                <option key={zone.id} value={zone.id}>
                  {zone.name}
                </option>
              ))}
            </select>

            {errors.zone_id && (
              <p className="text-xs text-danger" role="alert">
                {validationMessage(errors.zone_id?.message)}
              </p>
            )}
          </div>

          <Input
            label={l.fullName}
            placeholder={l.enterFullName}
            required
            {...register("full_name")}
            error={validationMessage(errors.full_name?.message)}
          />

          <Input
            label={l.phoneNumber}
            placeholder={l.enterPhone}
            {...register("phone")}
            error={validationMessage(errors.phone?.message)}
          />

          <div className="space-y-1.5">
            <label
              htmlFor="member-address"
              className="block text-sm font-medium text-text-primary"
            >
              {l.address}
            </label>

            <textarea
              id="member-address"
              rows={3}
              {...register("address")}
              className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              placeholder={l.enterAddress}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="member-notes"
              className="block text-sm font-medium text-text-primary"
            >
              {l.notes}
            </label>

            <textarea
              id="member-notes"
              rows={3}
              {...register("notes")}
              className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              placeholder={l.optionalInfo}
            />
          </div>
        </div>
      )}

      {createMember.isError && (
        <p className="text-sm text-danger" role="alert">
          {errorMessage(createMember.error, l.registerError)}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
        <Button
          variant="outline"
          onClick={onCancel}
          disabled={createMember.isPending}
        >
          {l.cancel}
        </Button>

        <Button
          type="submit"
          isLoading={createMember.isPending}
          disabled={
            zonesQuery.isLoading ||
            zonesQuery.isError ||
            activeZones.length === 0
          }
        >
          {l.registerMember}
        </Button>
      </div>
    </form>
  );
}
