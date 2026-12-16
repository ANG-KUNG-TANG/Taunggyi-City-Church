import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { useLanguage } from "@/i18n/useLanguage";
import {
  editableProfileFields,
  profileService,
  type EditableProfile,
  type ProfileChanges,
} from "../services/profileService";

export function PersonalProfileEditor({ accountId }: { accountId: string }) {
  const { translations: t, language } = useLanguage();
  const [session] = useState(getAuthSessionVersion);
  const client = useQueryClient();
  const key = ["personal-profile", accountId, session] as const;
  const [draft, setDraft] = useState<EditableProfile | null>(null);
  const [original, setOriginal] = useState<EditableProfile | null>(null);
  const [saved, setSaved] = useState(false);
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => profileService.get(accountId, session, signal),
    retry: false,
    refetchOnMount: "always",
  });
  const update = useMutation({
    mutationFn: (changes: ProfileChanges) =>
      profileService.update(accountId, session, changes),
    retry: false,
    onMutate: async () => {
      await client.cancelQueries({ queryKey: key, exact: true });
    },
    onSuccess: (data) => {
      if (getAuthSessionVersion() !== session) return;
      client.setQueryData(key, data);
      setDraft(null);
      setOriginal(null);
      setSaved(true);
    },
  });
  const changes: ProfileChanges = {};
  if (draft && original) {
    for (const field of editableProfileFields) {
      const value = draft[field].trim();
      if (value !== original[field]) changes[field] = value;
    }
  }
  const phone = draft?.phone_number.trim() ?? "";
  const phoneValid =
    !phone ||
    (/^\+?[0-9(). -]+$/.test(phone) &&
      (phone.match(/[0-9]/g)?.length ?? 0) >= 3 &&
      (phone.match(/[0-9]/g)?.length ?? 0) <= 20);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !draft ||
      !phoneValid ||
      update.isPending ||
      Object.keys(changes).length === 0 ||
      getAuthSessionVersion() !== session
    )
      return;
    update.mutate(changes);
  }
  const profile = query.isError ? undefined : query.data;
  const inputClass =
    "mt-1 w-full min-w-0 rounded-lg border border-border bg-white px-3 py-2 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-primary";
  const actionClass =
    "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-sage disabled:opacity-50";
  return (
    <section
      aria-labelledby="personal-information-heading"
      className="w-full max-w-4xl min-w-0 rounded-xl border border-border bg-white p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h2
            id="personal-information-heading"
            className="text-lg font-semibold text-text-primary"
          >
            {t.profile.personalInformation}
          </h2>
          <p className="mt-1 text-sm text-text-secondary">
            {t.profile.personalDescription}
          </p>
        </div>
        {profile && !draft && (
          <button
            type="button"
            className={actionClass}
            onClick={() => {
              const names = {
                first_name: profile.first_name,
                last_name: profile.last_name,
                display_name: profile.display_name,
                phone_number: profile.phone_number,
                biography: profile.biography,
              };
              setDraft(names);
              setOriginal(names);
              setSaved(false);
              update.reset();
            }}
          >
            <Pencil size={16} aria-hidden="true" />
            {t.profile.editInformation}
          </button>
        )}
      </div>
      {query.isPending && (
        <output className="mt-3 block text-sm text-text-secondary">
          {t.common.loading}
        </output>
      )}
      {query.isError && !draft && (
        <div className="mt-3 space-y-2">
          <p role="alert" className="text-sm text-red-700">
            {t.profile.loadError}
          </p>
          <button
            type="button"
            className={actionClass}
            onClick={() => {
              void query.refetch();
            }}
          >
            {t.settings.retry}
          </button>
        </div>
      )}
      {draft ? (
        <form className="mt-3 space-y-3" onSubmit={submit}>
          <fieldset
            disabled={update.isPending}
            className="grid min-w-0 gap-3 sm:grid-cols-2"
          >
            <label className="min-w-0 text-sm font-medium text-text-secondary">
              {t.profile.firstName}
              <input
                className={inputClass}
                maxLength={150}
                value={draft.first_name}
                onChange={(event) =>
                  setDraft({ ...draft, first_name: event.target.value })
                }
              />
            </label>
            <label className="min-w-0 text-sm font-medium text-text-secondary">
              {t.profile.lastName}
              <input
                className={inputClass}
                maxLength={150}
                value={draft.last_name}
                onChange={(event) =>
                  setDraft({ ...draft, last_name: event.target.value })
                }
              />
            </label>
            <label className="min-w-0 text-sm font-medium text-text-secondary">
              {t.profile.displayName}
              <input
                className={inputClass}
                maxLength={150}
                value={draft.display_name}
                onChange={(event) =>
                  setDraft({ ...draft, display_name: event.target.value })
                }
              />
              <span className="mt-1 block text-xs font-normal">
                {t.profile.displayNameHelp}
              </span>
            </label>
            <label className="min-w-0 text-sm font-medium text-text-secondary">
              {t.profile.phoneNumber}
              <input
                type="tel"
                className={inputClass}
                maxLength={40}
                value={draft.phone_number}
                onChange={(event) =>
                  setDraft({ ...draft, phone_number: event.target.value })
                }
              />
            </label>
            <label className="min-w-0 text-sm font-medium text-text-secondary sm:col-span-2">
              {t.profile.biography}
              <textarea
                className={inputClass}
                rows={4}
                maxLength={500}
                value={draft.biography}
                onChange={(event) =>
                  setDraft({ ...draft, biography: event.target.value })
                }
              />
              <span className="mt-1 block text-xs font-normal">
                {draft.biography.length}/500
              </span>
            </label>
          </fieldset>
          {!phoneValid && (
            <p role="alert" className="text-sm text-red-700">
              {t.profile.invalidPhone}
            </p>
          )}
          {update.isError && (
            <p role="alert" className="text-sm text-red-700">
              {t.profile.saveError}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={
                update.isPending ||
                !phoneValid ||
                Object.keys(changes).length === 0
              }
              className="inline-flex min-h-10 items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {update.isPending ? t.profile.saving : t.common.save}
            </button>
            <button
              type="button"
              disabled={update.isPending}
              className={actionClass}
              onClick={() => {
                setDraft(null);
                setOriginal(null);
                update.reset();
              }}
            >
              {t.common.cancel}
            </button>
          </div>
        </form>
      ) : (
        profile && (
          <dl className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-sm font-medium text-text-secondary">
                {t.profile.firstName}
              </dt>
              <dd className="mt-1 break-words text-text-primary">
                {profile.first_name || t.profile.notProvided}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-text-secondary">
                {t.profile.lastName}
              </dt>
              <dd className="mt-1 break-words text-text-primary">
                {profile.last_name || t.profile.notProvided}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-text-secondary">
                {t.profile.displayName}
              </dt>
              <dd className="mt-1 break-words text-text-primary">
                {profile.display_name || t.profile.notProvided}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-text-secondary">
                {t.profile.phoneNumber}
              </dt>
              <dd className="mt-1 break-words text-text-primary">
                {profile.phone_number || t.profile.notProvided}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-sm font-medium text-text-secondary">
                {t.profile.biography}
              </dt>
              <dd className="mt-1 whitespace-pre-wrap break-words text-text-primary">
                {profile.biography || t.profile.notProvided}
              </dd>
            </div>
          </dl>
        )
      )}
      {profile && (
        <dl className="mt-4 grid gap-3 border-t border-border pt-3 sm:grid-cols-2">
          <div>
            <dt className="text-sm font-medium text-text-secondary">
              {t.profile.accountCreated}
            </dt>
            <dd className="mt-1 text-sm text-text-primary">
              <time dateTime={profile.created_at}>
                {new Intl.DateTimeFormat(language === "my" ? "my-MM" : "en", {
                  dateStyle: "medium",
                }).format(new Date(profile.created_at))}
              </time>
            </dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-text-secondary">
              {t.profile.accountStatus}
            </dt>
            <dd className="mt-1 text-sm text-text-primary">
              {profile.is_active
                ? t.profile.activeAccount
                : t.profile.inactiveAccount}
            </dd>
          </div>
        </dl>
      )}
      {saved && (
        <output className="mt-3 block text-sm text-primary">
          {t.profile.saved}
        </output>
      )}
    </section>
  );
}
