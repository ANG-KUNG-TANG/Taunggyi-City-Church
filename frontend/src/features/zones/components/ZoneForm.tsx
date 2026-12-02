import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { getApiErrorMessage } from "@/api/errorHandler";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  useCreateZone,
  useUpdateZone,
} from "@/features/zones/hooks/useZoneMutations";
import type { Zone } from "@/features/members/services/zoneService";

const zoneSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Zone name is required.")
    .max(100, "Zone name cannot exceed 100 characters."),
  description: z.string().trim(),
});

type ZoneFormValues = z.infer<typeof zoneSchema>;

interface ZoneFormProps {
  zone?: Zone;
  onCancel: () => void;
  onSaved: () => void;
}

export function ZoneForm({ zone, onCancel, onSaved }: ZoneFormProps) {
  const createZone = useCreateZone();
  const updateZone = useUpdateZone();

  const isEditing = Boolean(zone);
  const isPending = createZone.isPending || updateZone.isPending;
  const mutationError = isEditing ? updateZone.error : createZone.error;
  const isError = isEditing ? updateZone.isError : createZone.isError;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ZoneFormValues>({
    resolver: zodResolver(zoneSchema),
    defaultValues: {
      name: zone?.name ?? "",
      description: zone?.description ?? "",
    },
  });

  async function onSubmit(values: ZoneFormValues) {
    try {
      if (zone) {
        await updateZone.mutateAsync({
          id: zone.id,
          payload: values,
        });
      } else {
        await createZone.mutateAsync(values);
      }

      onSaved();
    } catch {
      // The mutation error is displayed below.
    }
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-5 rounded-xl border border-border bg-sage/20 p-5"
    >
      <div>
        <h3 className="text-lg font-semibold text-text-primary">
          {isEditing ? "Edit zone" : "Create a new zone"}
        </h3>
        <p className="mt-1 text-sm text-text-secondary">
          {isEditing
            ? "Update the zone information below."
            : "Enter the details for the new church zone."}
        </p>
      </div>

      <Input
        label="Zone name"
        placeholder="Enter zone name"
        required
        maxLength={100}
        {...register("name")}
        error={errors.name?.message}
      />

      <div className="space-y-1.5">
        <label
          htmlFor="zone-description"
          className="block text-sm font-medium text-text-primary"
        >
          Description
        </label>

        <textarea
          id="zone-description"
          rows={4}
          {...register("description")}
          className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm text-text-primary outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
          placeholder="Enter an optional description"
        />
        <p className="text-xs text-text-secondary">
          Optional information about this zone.
        </p>
      </div>

      {isError && (
        <p className="text-sm text-danger" role="alert">
          {getApiErrorMessage(
            mutationError,
            `Unable to ${isEditing ? "update" : "create"} this zone. Please try again.`,
          )}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
        <Button variant="outline" onClick={onCancel} disabled={isPending}>
          Cancel
        </Button>

        <Button type="submit" isLoading={isPending}>
          {isEditing ? "Save changes" : "Create zone"}
        </Button>
      </div>
    </form>
  );
}
