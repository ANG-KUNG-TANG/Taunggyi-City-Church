import { isAxiosError } from "axios";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { getApiErrorMessage } from "@/api/errorHandler";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useUpdateMember } from "@/features/members/hooks/useMembers";
import type { MemberDetail } from "@/features/members/types/member.types";

const editMemberSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(1, "Full name is required.")
    .max(200, "Full name cannot exceed 200 characters."),
  phone: z.string().trim().max(40, "Phone number is too long."),
  address: z.string().trim(),
  notes: z.string().trim(),
});

type EditMemberValues = z.infer<typeof editMemberSchema>;

interface EditMemberFormProps {
  member: MemberDetail;
  onCancel: () => void;
  onUpdated: () => void;
  onReload: () => Promise<void>;
}

export function EditMemberForm({
  member,
  onCancel,
  onUpdated,
  onReload,
}: EditMemberFormProps) {
  const updateMember = useUpdateMember();
  const [hasVersionConflict, setHasVersionConflict] = useState(false);
  const [isReloading, setIsReloading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EditMemberValues>({
    resolver: zodResolver(editMemberSchema),
    defaultValues: {
      full_name: member.full_name,
      phone: member.phone ?? "",
      address: member.address ?? "",
      notes: member.notes ?? "",
    },
  });

  async function onSubmit(values: EditMemberValues) {
    setHasVersionConflict(false);

    try {
      await updateMember.mutateAsync({
        id: member.id,
        payload: {
          ...values,
          expected_version: member.version,
        },
      });

      onUpdated();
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

  const isPending = updateMember.isPending;

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-5 rounded-xl border border-border bg-white p-5"
    >
      <div>
        <h2 className="text-lg font-semibold text-text-primary">
          Edit member information
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          Update the member's contact and personal information.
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
            Your changes have not been saved. Reload the latest member
            information before making further changes.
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

      <fieldset
        disabled={isPending || hasVersionConflict}
        className="space-y-5"
      >
        <Input
          label="Full name"
          placeholder="Enter full name"
          required
          {...register("full_name")}
          error={errors.full_name?.message}
        />

        <Input
          label="Phone number"
          placeholder="Enter phone number"
          {...register("phone")}
          error={errors.phone?.message}
        />

        <div className="space-y-1.5">
          <label
            htmlFor="edit-member-address"
            className="block text-sm font-medium text-text-primary"
          >
            Address
          </label>

          <textarea
            id="edit-member-address"
            rows={3}
            {...register("address")}
            className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            placeholder="Enter residential address"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="edit-member-notes"
            className="block text-sm font-medium text-text-primary"
          >
            Additional notes
          </label>

          <textarea
            id="edit-member-notes"
            rows={3}
            {...register("notes")}
            className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            placeholder="Optional information"
          />
        </div>
      </fieldset>

      {updateMember.isError && !hasVersionConflict && (
        <p className="text-sm text-danger" role="alert">
          {getApiErrorMessage(
            updateMember.error,
            "Unable to update member information.",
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
          Cancel
        </Button>

        <Button
          type="submit"
          isLoading={isPending}
          disabled={hasVersionConflict || isReloading}
        >
          Save changes
        </Button>
      </div>
    </form>
  );
}
