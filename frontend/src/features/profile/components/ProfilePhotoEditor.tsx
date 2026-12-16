import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Camera } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { useLanguage } from "@/i18n/useLanguage";
import {
  photoKey,
  useDisplayName,
  usePersonalPhoto,
} from "../hooks/usePersonalPhoto";
import {
  MAX_PHOTO_BYTES,
  PHOTO_TYPES,
  photoService,
  photoSrc,
} from "../services/photoService";

export function ProfilePhotoEditor({
  accountId,
  email,
}: {
  accountId: string;
  email: string;
}) {
  const { translations: t } = useLanguage();
  const [session] = useState(getAuthSessionVersion);
  const client = useQueryClient();
  const query = usePersonalPhoto(accountId, session);
  const name = useDisplayName(accountId, session, email);
  const key = photoKey(accountId, session);
  const [selection, setSelection] = useState<{
    file: File;
    preview: string;
  } | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [saved, setSaved] = useState(false);
  const preview = selection?.preview;
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  const mutation = useMutation({
    mutationFn: (file: File | null) =>
      file
        ? photoService.upload(accountId, session, file)
        : photoService.remove(accountId, session),
    retry: false,
    onMutate: async () => {
      await client.cancelQueries({ queryKey: key, exact: true });
    },
    onSuccess: (data) => {
      if (getAuthSessionVersion() !== session) return;
      client.setQueryData(key, data);
      setSelection(null);
      setSaved(true);
    },
  });
  function choose(file?: File) {
    setSelection(null);
    setInvalid(false);
    setSaved(false);
    mutation.reset();
    if (!file) return;
    if (
      !PHOTO_TYPES.includes(file.type) ||
      file.size === 0 ||
      file.size > MAX_PHOTO_BYTES
    ) {
      setInvalid(true);
      return;
    }
    setSelection({ file, preview: URL.createObjectURL(file) });
  }
  function submit(file: File | null) {
    if (mutation.isPending || getAuthSessionVersion() !== session) return;
    setSaved(false);
    mutation.mutate(file);
  }
  const actionClass =
    "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-primary hover:bg-sage disabled:opacity-50";
  return (
    <section
      aria-labelledby="profile-photo-heading"
      className="w-full max-w-4xl min-w-0 overflow-hidden rounded-xl border border-border bg-white"
    >
      <div className="h-12 bg-primary" aria-hidden="true" />
      <div className="space-y-3 p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Avatar
            name={name}
            size="lg"
            src={preview || photoSrc(query.data)}
            className="shrink-0"
            alt={t.profile.photoTitle}
          />
          <div className="min-w-0 flex-1">
            <h2
              id="profile-photo-heading"
              className="text-lg font-semibold text-text-primary"
            >
              {t.profile.photoTitle}
            </h2>
            <p className="break-words text-sm text-text-primary">{name}</p>
            <p className="text-xs text-text-secondary">
              {t.profile.photoPrivate}
            </p>
          </div>
        </div>
        {query.isError ? (
          <div className="space-y-2">
            <p role="alert" className="text-sm text-red-700">
              {t.profile.photoLoadError}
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
        ) : query.isPending ? (
          <output className="block text-sm text-text-secondary">
            {t.common.loading}
          </output>
        ) : (
          <div className="space-y-2 border-t border-border pt-3">
            <label className="block text-sm font-medium text-text-primary">
              <span className="flex items-center gap-2">
                <Camera size={16} aria-hidden="true" />
                {t.profile.choosePhoto}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={mutation.isPending}
                className="mt-2 block w-full min-w-0 max-w-md rounded-lg border border-border p-2 text-sm text-text-primary"
                onChange={(event) => {
                  choose(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
            </label>
            <p className="text-xs text-text-secondary">{t.profile.photoHelp}</p>
            {selection && (
              <p className="break-all text-sm text-text-secondary">
                {selection.file.name}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {selection && (
                <>
                  <button
                    type="button"
                    className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                    disabled={mutation.isPending}
                    onClick={() => submit(selection.file)}
                  >
                    {t.profile.uploadPhoto}
                  </button>
                  <button
                    type="button"
                    className={actionClass}
                    disabled={mutation.isPending}
                    onClick={() => {
                      setSelection(null);
                      mutation.reset();
                    }}
                  >
                    {t.common.cancel}
                  </button>
                </>
              )}
              {query.data?.photo && !selection && (
                <button
                  type="button"
                  className={actionClass}
                  disabled={mutation.isPending}
                  onClick={() => submit(null)}
                >
                  {t.profile.removePhoto}
                </button>
              )}
            </div>
          </div>
        )}
        {invalid && (
          <p role="alert" className="text-sm text-red-700">
            {t.profile.photoInvalid}
          </p>
        )}
        {mutation.isError && (
          <p role="alert" className="text-sm text-red-700">
            {t.profile.photoSaveError}
          </p>
        )}
        {mutation.isPending && (
          <output className="block text-sm text-text-secondary">
            {t.profile.saving}
          </output>
        )}
        {saved && (
          <output className="block text-sm text-primary">
            {t.profile.photoSaved}
          </output>
        )}
      </div>
    </section>
  );
}
