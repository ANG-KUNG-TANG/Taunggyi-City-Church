import { useId, useState } from "react";
import type { FormEvent } from "react";

import { useMutation, useQuery } from "@tanstack/react-query";

import { useLanguage } from "@/i18n/useLanguage";
import { getRoleLabel } from "@/i18n/roleLabels";

import { staffManagementService } from "../services/staffManagementService";

import type { StaffAccount } from "../types/staffManagement.types";

interface StaffAccountFormProps {
  account: StaffAccount | null;
  accountKey: readonly unknown[];
  onCancel: () => void;
  onSaved: (created: boolean) => Promise<void>;
}

const inputClass =
  "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60";

export function StaffAccountForm({
  account,
  accountKey,
  onCancel,
  onSaved,
}: StaffAccountFormProps) {
  const { translations: t } = useLanguage();
  const s = t.staffManagement;

  const formId = useId();

  const isEditing = account !== null;

  const [email, setEmail] = useState(account?.email ?? "");
  const [firstName, setFirstName] = useState(account?.first_name ?? "");
  const [lastName, setLastName] = useState(account?.last_name ?? "");
  const [password, setPassword] = useState("");
  const [roles, setRoles] = useState<string[]>(account?.roles ?? []);
  const [roleError, setRoleError] = useState(false);

  const rolesQuery = useQuery({
    queryKey: [...accountKey, "role-definitions"],
    queryFn: () => staffManagementService.listRoles(),
    enabled: !isEditing,
    retry: false,
  });

  const mutation = useMutation({
    retry: false,

    // Do not retain credential-bearing mutation data longer than necessary.
    gcTime: 0,

    mutationFn: async () => {
      const names = {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
      };

      if (account) {
        return staffManagementService.updateStaff(account.id, names);
      }

      return staffManagementService.createStaff({
        ...names,
        email: email.trim(),
        password,
        roles,
      });
    },

    onSuccess: async () => {
      setPassword("");
      await onSaved(!isEditing);
    },
  });

  function toggleRole(code: string) {
    setRoleError(false);

    setRoles((current) =>
      current.includes(code)
        ? current.filter((role) => role !== code)
        : [...current, code],
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (mutation.isPending) return;

    if (!isEditing && roles.length === 0) {
      setRoleError(true);
      return;
    }

    mutation.mutate();
  }

  return (
    <section
      aria-labelledby={`${formId}-title`}
      className="w-full max-w-4xl space-y-3 rounded-xl border border-border bg-white p-3 sm:p-4"
    >
      <h2 id={`${formId}-title`} className="text-lg font-semibold text-primary">
        {isEditing ? s.editStaff : s.createStaff}
      </h2>

      {isEditing && (
        <p className="text-sm text-text-secondary">{s.editableNamesOnly}</p>
      )}

      <form className="space-y-3" onSubmit={handleSubmit}>
        <fieldset disabled={mutation.isPending} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <label
                htmlFor={`${formId}-first-name`}
                className="text-sm font-medium text-text-primary"
              >
                {s.firstName}
              </label>

              <input
                id={`${formId}-first-name`}
                className={inputClass}
                maxLength={150}
                autoComplete="off"
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor={`${formId}-last-name`}
                className="text-sm font-medium text-text-primary"
              >
                {s.lastName}
              </label>

              <input
                id={`${formId}-last-name`}
                className={inputClass}
                maxLength={150}
                autoComplete="off"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor={`${formId}-email`}
              className="text-sm font-medium text-text-primary"
            >
              {s.email}
            </label>

            <input
              id={`${formId}-email`}
              type="email"
              required
              readOnly={isEditing}
              autoComplete="off"
              maxLength={254}
              className={`${inputClass} ${isEditing ? "bg-ivory" : ""}`}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>

          {!isEditing && (
            <div className="space-y-2">
              <label
                htmlFor={`${formId}-password`}
                className="text-sm font-medium text-text-primary"
              >
                {s.initialPassword}
              </label>

              <input
                id={`${formId}-password`}
                type="password"
                required
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
                aria-describedby={`${formId}-password-hint`}
                className={inputClass}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />

              <p
                id={`${formId}-password-hint`}
                className="text-xs text-text-secondary"
              >
                {s.passwordHint}
              </p>

              <p className="text-xs text-text-secondary">
                {s.credentialNotice}
              </p>
            </div>
          )}

          <fieldset className="space-y-3 rounded-lg border border-border p-4">
            <legend className="px-2 text-sm font-medium text-primary">
              {isEditing ? s.roles : s.selectRoles}
            </legend>

            {isEditing ? (
              <div className="flex flex-wrap gap-2">
                {roles.length === 0 ? (
                  <p className="text-sm text-text-secondary">{s.noRoles}</p>
                ) : (
                  roles.map((code) => (
                    <span
                      key={code}
                      className="rounded-full bg-sage px-3 py-1 text-sm text-primary"
                    >
                      {getRoleLabel(code, t)}
                    </span>
                  ))
                )}
              </div>
            ) : rolesQuery.isPending ? (
              <output className="text-sm text-text-secondary">
                {t.common.loading}
              </output>
            ) : rolesQuery.isError ? (
              <div className="space-y-2">
                <p role="alert" className="text-sm text-red-700">
                  {s.roleLoadError}
                </p>

                <button
                  type="button"
                  className="text-sm font-medium text-primary underline"
                  onClick={() => void rolesQuery.refetch()}
                >
                  {s.retry}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {rolesQuery.data.map((role) => (
                  <label
                    key={role.id}
                    htmlFor={`${formId}-${role.code}`}
                    className="flex cursor-pointer items-center gap-3 rounded-lg border border-border p-3 text-sm text-text-primary"
                  >
                    <input
                      id={`${formId}-${role.code}`}
                      type="checkbox"
                      checked={roles.includes(role.code)}
                      onChange={() => toggleRole(role.code)}
                      className="h-4 w-4 accent-primary"
                    />

                    {getRoleLabel(role.code, t)}
                  </label>
                ))}
              </div>
            )}

            {roleError && (
              <p role="alert" className="text-sm text-red-700">
                {s.roleRequired}
              </p>
            )}

            {!isEditing && roles.includes("ZONE_LEADER") && (
              <p className="text-xs text-text-secondary">
                {s.zoneAssignmentNotice}
              </p>
            )}
          </fieldset>
        </fieldset>

        {mutation.isError && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {s.saveError}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
          <button
            type="button"
            disabled={mutation.isPending}
            onClick={onCancel}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary disabled:opacity-50"
          >
            {s.cancel}
          </button>

          <button
            type="submit"
            disabled={
              mutation.isPending || (!isEditing && !rolesQuery.isSuccess)
            }
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {mutation.isPending ? s.saving : isEditing ? s.save : s.create}
          </button>
        </div>
      </form>
    </section>
  );
}
