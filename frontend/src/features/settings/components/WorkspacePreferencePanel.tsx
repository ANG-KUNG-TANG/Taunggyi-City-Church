import { useState } from "react";
import { useLanguage } from "@/i18n/useLanguage";
import { useAuth } from "@/auth/hooks/useAuth";
import { hasRole, ROLE_ACCESS } from "@/permissions/roleAccess";
import { useWorkspacePreferenceState } from "../hooks/WorkspacePreferenceContext";
import {
  DEFAULT_WORKSPACE_PREFERENCES,
  type WorkspacePreferences,
  type PreferenceFlag,
} from "../services/workspacePreferenceService";
import { workspacePreferenceLabels } from "../i18n/workspacePreferenceLabels";

export function WorkspacePreferencePanel() {
  const state = useWorkspacePreferenceState();
  const { language } = useLanguage();
  const l = workspacePreferenceLabels[language];
  if (!state) return null;
  return (
    <section
      aria-labelledby="workspace-preferences-heading"
      className="w-full max-w-4xl rounded-xl border border-border bg-white p-3 sm:p-4 space-y-4"
    >
      <h2
        id="workspace-preferences-heading"
        className="text-lg font-semibold text-text-primary"
      >
        {l.appearance} / {l.notifications}
      </h2>
      {state.failed ? (
        <div>
          <p role="alert">{l.loadFailed}</p>
          <button
            type="button"
            onClick={state.reload}
            className="text-primary underline"
          >
            {l.retry}
          </button>
        </div>
      ) : !state.ready ? (
        <p>{l.load}</p>
      ) : (
        <PreferenceForm
          key={JSON.stringify(state.values)}
          values={state.values}
          pending={state.pending}
          save={state.save}
        />
      )}
      {state.saved && (
        <output className="block text-sm text-success">{l.saved}</output>
      )}
      {state.saveFailed && (
        <p role="alert" className="text-sm text-danger">
          {l.failed}
        </p>
      )}
    </section>
  );
}
function PreferenceForm({
  values,
  pending,
  save,
}: {
  values: WorkspacePreferences;
  pending: boolean;
  save: (values: Partial<WorkspacePreferences>) => void;
}) {
  const { language } = useLanguage();
  const { user } = useAuth();
  const l = workspacePreferenceLabels[language];
  const admin = hasRole(user, ROLE_ACCESS.administration);
  const [draft, setDraft] = useState(values);
  const dirty = JSON.stringify(draft) !== JSON.stringify(values);
  function toggle(field: PreferenceFlag, label: string, disabled = false) {
    return (
      <label className="flex items-center justify-between gap-3 rounded-md border border-border p-3 text-sm">
        <span>{label}</span>
        <input
          type="checkbox"
          className="size-5 accent-primary"
          checked={draft[field]}
          disabled={pending || disabled}
          onChange={(e) =>
            setDraft((old) => ({ ...old, [field]: e.target.checked }))
          }
        />
      </label>
    );
  }
  function submit() {
    const changes = Object.fromEntries(
      Object.entries(draft).filter(
        ([key, value]) => values[key as keyof WorkspacePreferences] !== value,
      ),
    ) as Partial<WorkspacePreferences>;
    if (dirty && !pending) save(changes);
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="space-y-4 text-text-primary"
    >
      <fieldset className="space-y-2" disabled={pending}>
        <legend className="font-semibold">{l.notifications}</legend>
        {toggle("notify_announcements", l.announcement)}
        {toggle("notify_activities", l.activity)}
        {toggle("notify_administration", l.administration, !admin)}
        {!admin && <p className="text-xs text-text-secondary">{l.adminOnly}</p>}
        <p className="text-xs text-text-secondary">{l.notice}</p>
      </fieldset>
      <fieldset
        className="space-y-3 border-t border-border pt-3"
        disabled={pending}
      >
        <legend className="font-semibold">{l.appearance}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span>{l.theme}</span>
            <select
              className="block w-full rounded-md border border-border bg-white p-2"
              value={draft.workspace_theme}
              onChange={(e) =>
                setDraft((old) => ({
                  ...old,
                  workspace_theme: e.target
                    .value as WorkspacePreferences["workspace_theme"],
                }))
              }
            >
              <option value="light">{l.light}</option>
              <option value="dark">{l.dark}</option>
              <option value="system">{l.system}</option>
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span>{l.density}</span>
            <select
              className="block w-full rounded-md border border-border bg-white p-2"
              value={draft.workspace_density}
              onChange={(e) =>
                setDraft((old) => ({
                  ...old,
                  workspace_density: e.target
                    .value as WorkspacePreferences["workspace_density"],
                }))
              }
            >
              <option value="compact">{l.compact}</option>
              <option value="comfortable">{l.comfortable}</option>
            </select>
          </label>
        </div>
        {toggle("sidebar_collapsed", l.collapse)}
        {toggle("reduce_motion", l.motion)}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={!dirty || pending}
          className="rounded-md bg-primary px-4 py-2 text-sm text-white disabled:opacity-50"
        >
          {l.save}
        </button>
        <button
          type="button"
          disabled={!dirty || pending}
          onClick={() => setDraft(values)}
          className="rounded-md border border-border px-3 py-2 text-sm disabled:opacity-50"
        >
          {l.cancel}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            setDraft({
              ...DEFAULT_WORKSPACE_PREFERENCES,
              notify_administration: admin
                ? DEFAULT_WORKSPACE_PREFERENCES.notify_administration
                : values.notify_administration,
            })
          }
          className="rounded-md border border-border px-3 py-2 text-sm"
        >
          {l.reset}
        </button>
      </div>
    </form>
  );
}
