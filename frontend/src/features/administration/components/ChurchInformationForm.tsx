import { useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { isAxiosError } from "axios";

import { getAuthSessionVersion } from "@/auth/tokenStore";
import { useLanguage } from "@/i18n/useLanguage";

import { systemConfigurationLabels } from "../i18n/systemConfigurationLabels";
import { systemConfigurationService } from "../services/systemConfigurationService";
import type {
  ChurchInformationConfiguration,
  ChurchInformationFields,
  ChurchInformationWritePayload,
} from "../types/systemConfiguration.types";

type TextKey =
  "church_name" | "description" | "address" | "phone" | "email" | "website";
type Field = keyof ChurchInformationFields;
type Draft = Omit<ChurchInformationFields, "service_times" | "social_links"> & {
  service_times: { key: number; day: string; time: string }[];
  social_links: { key: number; platform: string; url: string }[];
};

type Confirmation = "save" | "discard" | "reload" | null;

interface Props {
  information: ChurchInformationConfiguration | null;
  timezone: string;
  sessionVersion: number;
  onSaved: (information: ChurchInformationConfiguration) => void;
  onReload: () => Promise<ChurchInformationConfiguration | null>;
}

const control =
  "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60";
const secondary =
  "rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary disabled:opacity-40";
const primary =
  "rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-40";

const textFields: {
  key: TextKey;
  max: number;
  type?: string;
  multiline?: boolean;
}[] = [
  { key: "church_name", max: 200 },
  { key: "description", max: 10000, multiline: true },
  { key: "address", max: 2000, multiline: true },
  { key: "phone", max: 30, type: "tel" },
  { key: "email", max: 254, type: "email" },
  { key: "website", max: 200, type: "url" },
];

function draftFrom(record: ChurchInformationConfiguration | null): Draft {
  // Use empty inputs for malformed legacy nested values, so they can
  // be repaired explicitly rather than crashing the editor.
  return {
    church_name: record?.church_name ?? "",
    description: record?.description ?? "",
    address: record?.address ?? "",
    phone: record?.phone ?? "",
    email: record?.email ?? "",
    website: record?.website ?? "",
    service_times: Array.isArray(record?.service_times)
      ? record.service_times.map((row, i) => ({
          key: i,
          day: typeof row?.day === "string" ? row.day : "",
          time: typeof row?.time === "string" ? row.time : "",
        }))
      : [],
    social_links: Array.isArray(record?.social_links)
      ? record.social_links.map((row, i) => ({
          key: i,
          platform: typeof row?.platform === "string" ? row.platform : "",
          url: typeof row?.url === "string" ? row.url : "",
        }))
      : [],
    is_published: record?.is_published ?? false,
  };
}

function hasInvalidListShape(value: unknown, keys: string[]): boolean {
  return (
    !Array.isArray(value) ||
    value.some((row: unknown) => {
      if (!row || typeof row !== "object" || Array.isArray(row)) return true;
      const entry = row as Record<string, unknown>;
      return (
        Object.keys(entry).length !== keys.length ||
        keys.some((key) => typeof entry[key] !== "string")
      );
    })
  );
}

function payloadFrom(
  draft: Draft,
  version: string | null,
): ChurchInformationWritePayload {
  return {
    church_name: draft.church_name.trim(),
    description: draft.description.trim(),
    address: draft.address.trim(),
    phone: draft.phone.trim(),
    email: draft.email.trim(),
    website: draft.website.trim(),
    service_times: draft.service_times.map(({ day, time }) => ({
      day: day.trim(),
      time: time.trim(),
    })),
    social_links: draft.social_links.map(({ platform, url }) => ({
      platform: platform.trim(),
      url: url.trim(),
    })),
    is_published: draft.is_published,
    expected_updated_at: version,
  };
}

function validURL(value: string, max: number): boolean {
  if (value.length > max) return false;
  try {
    const url = new URL(value);
    return (
      /^https?:\/\//i.test(value) &&
      ["http:", "https:"].includes(url.protocol) &&
      !!url.hostname &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

function validate(payload: ChurchInformationWritePayload): Field[] {
  const invalid = new Set<Field>();
  for (const { key, max } of textFields) {
    if (payload[key].length > max) invalid.add(key);
  }
  if (!payload.church_name) invalid.add("church_name");
  if (payload.email && !/^[^\s@]+@[^\s@]+$/.test(payload.email))
    invalid.add("email");
  if (payload.website && !validURL(payload.website, 200))
    invalid.add("website");
  if (
    payload.service_times.length > 30 ||
    payload.service_times.some(
      ({ day, time }) => !day || day.length > 60 || !time || time.length > 120,
    )
  )
    invalid.add("service_times");
  if (
    payload.social_links.length > 30 ||
    payload.social_links.some(
      ({ platform, url }) =>
        !platform || platform.length > 80 || !validURL(url, 2048),
    )
  )
    invalid.add("social_links");
  return [...invalid];
}

function serverFields(
  error: unknown,
  payload: ChurchInformationWritePayload,
): Field[] {
  if (!isAxiosError(error)) return [];
  const data: unknown = error.response?.data;
  if (!data || typeof data !== "object" || !("error" in data)) return [];
  const envelope = data.error;
  if (!envelope || typeof envelope !== "object" || !("details" in envelope))
    return [];
  const details = envelope.details;
  if (!details || typeof details !== "object") return [];
  return Object.keys(details).filter(
    (key): key is Field =>
      key !== "expected_updated_at" && Object.hasOwn(payload, key),
  );
}

export function ChurchInformationForm({
  information,
  timezone,
  sessionVersion,
  onSaved,
  onReload,
}: Props) {
  const { language, locale } = useLanguage();
  const s = systemConfigurationLabels[language];
  const id = useId();
  const [baseline, setBaseline] = useState(information);
  const [draft, setDraft] = useState(() => draftFrom(information));
  const rowKey = useRef(100000);
  const [confirmation, setConfirmation] = useState<Confirmation>(null);
  const [errors, setErrors] = useState<Field[]>([]);
  const [saved, setSaved] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [reloadError, setReloadError] = useState(false);

  const version = baseline?.updated_at ?? null;
  const payload = payloadFrom(draft, version);
  const legacy =
    baseline !== null &&
    (hasInvalidListShape(baseline.service_times, ["day", "time"]) ||
      hasInvalidListShape(baseline.social_links, ["platform", "url"]));
  const dirty =
    JSON.stringify(payload) !==
    JSON.stringify(payloadFrom(draftFrom(baseline), version));

  const mutation = useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: (value: ChurchInformationWritePayload) =>
      systemConfigurationService.saveInformation(value, sessionVersion),
    onSuccess: (record) => {
      onSaved(record);
      if (getAuthSessionVersion() !== sessionVersion) return;
      setBaseline(record);
      setDraft(draftFrom(record));
      setErrors([]);
      setSaved(true);
    },
    onError: (error, value) => {
      if (getAuthSessionVersion() !== sessionVersion) return;
      setErrors(serverFields(error, value));
    },
  });

  const status = isAxiosError(mutation.error)
    ? mutation.error.response?.status
    : undefined;
  const conflict = status === 409;
  const busy = mutation.isPending || reloading;

  function change(next: Draft) {
    setDraft(next);
    setErrors([]);
    setSaved(false);
    setReloadError(false);
    // Keep conflict state until explicit reload; changing a field does
    // not turn the stale version into a valid one.
    if (!conflict) mutation.reset();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || conflict || confirmation || (baseline && !dirty && !legacy))
      return;
    const invalid = validate(payload);
    setErrors(invalid);
    setSaved(false);
    mutation.reset();
    if (invalid.length === 0) setConfirmation("save");
  }

  async function reload() {
    setConfirmation(null);
    setReloading(true);
    setReloadError(false);
    try {
      const record = await onReload();
      if (getAuthSessionVersion() !== sessionVersion) return;
      setBaseline(record);
      setDraft(draftFrom(record));
      setErrors([]);
      setSaved(false);
      mutation.reset();
    } catch {
      if (getAuthSessionVersion() === sessionVersion) setReloadError(true);
    } finally {
      if (getAuthSessionVersion() === sessionVersion) setReloading(false);
    }
  }

  function confirm() {
    if (busy) return;
    if (confirmation === "save") {
      setConfirmation(null);
      mutation.mutate(payload);
    } else if (confirmation === "discard") {
      setConfirmation(null);
      change(draftFrom(baseline));
    } else if (confirmation === "reload") {
      void reload();
    }
  }

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="min-w-0 space-y-3 rounded-xl border border-border bg-white p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 id={`${id}-title`} className="text-lg font-semibold text-primary">
          {s.churchInformation}
        </h2>
        <span className="rounded-full bg-sage px-3 py-1 text-xs font-medium text-primary">
          {baseline?.is_published ? s.published : s.unpublished}
        </span>
      </div>
      {baseline ? (
        <p className="text-sm text-text-secondary">
          {s.updatedAt}:{" "}
          {new Intl.DateTimeFormat(locale, {
            dateStyle: "medium",
            timeStyle: "medium",
            timeZone: timezone,
          }).format(new Date(baseline.updated_at))}
        </p>
      ) : (
        <p className="text-sm text-text-secondary">{s.notConfigured}</p>
      )}
      <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
        {s.publicationNotice}
      </p>
      {legacy && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {s.legacyNotice}
        </p>
      )}
      {saved && (
        <output className="block rounded-lg bg-green-50 p-3 text-sm text-green-800">
          {s.saved}
        </output>
      )}
      {errors.length > 0 && (
        <div
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-red-800"
        >
          <p>{s.validation}</p>
          <ul className="mt-2 list-disc pl-5">
            {errors.map((field) => (
              <li key={field}>{s.fields[field]}</li>
            ))}
          </ul>
        </div>
      )}
      {mutation.isError && (status !== 400 || errors.length === 0) && (
        <div
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-red-800"
        >
          {conflict ? s.conflict : status === 400 ? s.validation : s.saveError}
        </div>
      )}
      {reloadError && (
        <p role="alert" className="text-sm text-red-700">
          {s.reloadError}
        </p>
      )}
      <form noValidate onSubmit={submit} className="w-full max-w-5xl space-y-3">
        <fieldset
          disabled={busy || confirmation !== null}
          className="min-w-0 space-y-3"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {textFields.map(({ key, max, type, multiline }) => (
              <div
                key={key}
                className={
                  multiline || key === "church_name"
                    ? "min-w-0 space-y-1 sm:col-span-2"
                    : "min-w-0 space-y-1"
                }
              >
                <label
                  htmlFor={`${id}-${key}`}
                  className="text-sm font-medium text-text-primary"
                >
                  {s.fields[key]}
                </label>
                {multiline ? (
                  <textarea
                    id={`${id}-${key}`}
                    rows={3}
                    className={control}
                    maxLength={max}
                    value={draft[key]}
                    aria-invalid={errors.includes(key)}
                    onChange={(event) =>
                      change({ ...draft, [key]: event.target.value })
                    }
                  />
                ) : (
                  <input
                    id={`${id}-${key}`}
                    type={type ?? "text"}
                    className={control}
                    maxLength={max}
                    required={key === "church_name"}
                    value={draft[key]}
                    aria-invalid={errors.includes(key)}
                    onChange={(event) =>
                      change({ ...draft, [key]: event.target.value })
                    }
                  />
                )}
              </div>
            ))}
          </div>
          <fieldset className="min-w-0 space-y-3 rounded-lg border border-border p-4">
            <legend className="px-1 font-medium text-primary">
              {s.fields.service_times}
            </legend>
            <p className="text-xs text-text-secondary">
              {s.scheduleHint} {s.listLimit}
            </p>
            {draft.service_times.length === 0 && (
              <p className="text-sm text-text-secondary">{s.noServices}</p>
            )}
            {draft.service_times.map((row, index) => (
              <div
                key={row.key}
                className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_1fr_auto]"
              >
                <div className="min-w-0 space-y-1">
                  <label htmlFor={`${id}-day-${row.key}`} className="text-sm">
                    {s.day} {index + 1}
                  </label>
                  <input
                    id={`${id}-day-${row.key}`}
                    className={control}
                    maxLength={60}
                    required
                    value={row.day}
                    aria-invalid={errors.includes("service_times")}
                    onChange={(event) =>
                      change({
                        ...draft,
                        service_times: draft.service_times.map((item) =>
                          item.key === row.key
                            ? { ...item, day: event.target.value }
                            : item,
                        ),
                      })
                    }
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <label htmlFor={`${id}-time-${row.key}`} className="text-sm">
                    {s.time} {index + 1}
                  </label>
                  <input
                    id={`${id}-time-${row.key}`}
                    className={control}
                    maxLength={120}
                    required
                    value={row.time}
                    aria-invalid={errors.includes("service_times")}
                    onChange={(event) =>
                      change({
                        ...draft,
                        service_times: draft.service_times.map((item) =>
                          item.key === row.key
                            ? { ...item, time: event.target.value }
                            : item,
                        ),
                      })
                    }
                  />
                </div>
                <button
                  type="button"
                  className={secondary}
                  onClick={() =>
                    change({
                      ...draft,
                      service_times: draft.service_times.filter(
                        (item) => item.key !== row.key,
                      ),
                    })
                  }
                >
                  {s.removeService} {index + 1}
                </button>
              </div>
            ))}
            <button
              type="button"
              className={secondary}
              disabled={draft.service_times.length >= 30}
              onClick={() =>
                change({
                  ...draft,
                  service_times: [
                    ...draft.service_times,
                    { key: rowKey.current++, day: "", time: "" },
                  ],
                })
              }
            >
              {s.addService}
            </button>
          </fieldset>
          <fieldset className="min-w-0 space-y-3 rounded-lg border border-border p-4">
            <legend className="px-1 font-medium text-primary">
              {s.fields.social_links}
            </legend>
            <p className="text-xs text-text-secondary">{s.listLimit}</p>
            {draft.social_links.length === 0 && (
              <p className="text-sm text-text-secondary">{s.noSocial}</p>
            )}
            {draft.social_links.map((row, index) => (
              <div
                key={row.key}
                className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_1fr_auto]"
              >
                <div className="min-w-0 space-y-1">
                  <label
                    htmlFor={`${id}-platform-${row.key}`}
                    className="text-sm"
                  >
                    {s.platform} {index + 1}
                  </label>
                  <input
                    id={`${id}-platform-${row.key}`}
                    className={control}
                    maxLength={80}
                    required
                    value={row.platform}
                    aria-invalid={errors.includes("social_links")}
                    onChange={(event) =>
                      change({
                        ...draft,
                        social_links: draft.social_links.map((item) =>
                          item.key === row.key
                            ? { ...item, platform: event.target.value }
                            : item,
                        ),
                      })
                    }
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <label htmlFor={`${id}-url-${row.key}`} className="text-sm">
                    {s.url} {index + 1}
                  </label>
                  <input
                    id={`${id}-url-${row.key}`}
                    type="url"
                    className={control}
                    maxLength={2048}
                    required
                    value={row.url}
                    aria-invalid={errors.includes("social_links")}
                    onChange={(event) =>
                      change({
                        ...draft,
                        social_links: draft.social_links.map((item) =>
                          item.key === row.key
                            ? { ...item, url: event.target.value }
                            : item,
                        ),
                      })
                    }
                  />
                </div>
                <button
                  type="button"
                  className={secondary}
                  onClick={() =>
                    change({
                      ...draft,
                      social_links: draft.social_links.filter(
                        (item) => item.key !== row.key,
                      ),
                    })
                  }
                >
                  {s.removeSocial} {index + 1}
                </button>
              </div>
            ))}
            <button
              type="button"
              className={secondary}
              disabled={draft.social_links.length >= 30}
              onClick={() =>
                change({
                  ...draft,
                  social_links: [
                    ...draft.social_links,
                    { key: rowKey.current++, platform: "", url: "" },
                  ],
                })
              }
            >
              {s.addSocial}
            </button>
          </fieldset>
          <label
            htmlFor={`${id}-published`}
            className="flex items-start gap-3 rounded-lg border border-border p-4 text-sm font-medium text-primary"
          >
            <input
              id={`${id}-published`}
              type="checkbox"
              className="mt-1 accent-primary"
              checked={draft.is_published}
              onChange={(event) =>
                change({ ...draft, is_published: event.target.checked })
              }
            />
            {s.fields.is_published}
          </label>
        </fieldset>
        {confirmation && (
          <section
            aria-label={s.confirmTitle}
            className="space-y-3 rounded-lg border border-border bg-ivory p-4"
          >
            <h3 className="font-medium text-primary">{s.confirmTitle}</h3>
            <p className="text-sm">
              {confirmation === "save"
                ? draft.is_published
                  ? s.confirmPublished
                  : s.confirmUnpublished
                : confirmation === "discard"
                  ? s.discardConfirm
                  : s.reloadConfirm}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={primary} onClick={confirm}>
                {confirmation === "save"
                  ? s.confirmSave
                  : confirmation === "discard"
                    ? s.confirmDiscard
                    : s.confirmReload}
              </button>
              <button
                type="button"
                className={secondary}
                onClick={() => setConfirmation(null)}
              >
                {s.cancel}
              </button>
            </div>
          </section>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            className={secondary}
            disabled={busy || confirmation !== null || !dirty}
            onClick={() => setConfirmation("discard")}
          >
            {s.discard}
          </button>
          {conflict && (
            <button
              type="button"
              className={secondary}
              disabled={busy || confirmation !== null}
              onClick={() => setConfirmation("reload")}
            >
              {s.reload}
            </button>
          )}
          <button
            type="submit"
            className={primary}
            disabled={
              busy ||
              confirmation !== null ||
              conflict ||
              (baseline !== null && !dirty && !legacy)
            }
          >
            {mutation.isPending ? s.saving : s.save}
          </button>
        </div>
      </form>
    </section>
  );
}
