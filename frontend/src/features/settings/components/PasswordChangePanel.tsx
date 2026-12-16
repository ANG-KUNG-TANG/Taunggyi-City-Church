import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { isAxiosError } from "axios";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Input } from "@/components/ui/Input";
import { useLanguage } from "@/i18n/useLanguage";
import { expireAuthSession, getAuthSessionVersion } from "@/auth/tokenStore";
import { passwordService } from "@/features/settings/services/passwordService";
import type { PasswordChangePayload } from "@/features/settings/services/passwordService";

const empty: PasswordChangePayload = {
  current_password: "",
  new_password: "",
  confirm_password: "",
};
const fields = [
  "current_password",
  "new_password",
  "confirm_password",
] as const;
type Field = (typeof fields)[number];
type ErrorKind =
  | "currentError"
  | "newError"
  | "mismatch"
  | "rateLimit"
  | "saveError"
  | "lengthError"
  | "different"
  | "required";

function errorKind(error: unknown): ErrorKind {
  if (isAxiosError(error)) {
    if (error.response?.status === 429) return "rateLimit";
    if (error.response?.status === 400) {
      const details = error.response.data?.error?.details;
      if (details?.current_password) return "currentError";
      if (details?.new_password) return "newError";
      if (details?.confirm_password) return "mismatch";
    }
  }
  return "saveError";
}

export function PasswordChangePanel() {
  const { translations: t } = useLanguage();
  const l = t.passwordSecurity;
  const navigate = useNavigate();
  const [session] = useState(getAuthSessionVersion);
  const [values, setValues] = useState<PasswordChangePayload>(empty);
  const [visible, setVisible] = useState<Record<Field, boolean>>({
    current_password: false,
    new_password: false,
    confirm_password: false,
  });
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState<ErrorKind | null>(null);
  const labels = {
    current_password: l.current,
    new_password: l.new,
    confirm_password: l.confirm,
  };
  const length = Array.from(values.new_password).length;

  function reset() {
    setValues(empty);
    setVisible({
      current_password: false,
      new_password: false,
      confirm_password: false,
    });
    setError(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || getAuthSessionVersion() !== session) return;
    setError(null);
    if (
      !values.current_password ||
      !values.new_password ||
      !values.confirm_password
    ) {
      setError("required");
      return;
    }
    if (length < 12 || length > 128) {
      setError("lengthError");
      return;
    }
    if (values.new_password !== values.confirm_password) {
      setError("mismatch");
      return;
    }
    if (values.current_password === values.new_password) {
      setError("different");
      return;
    }
    pending.current = true;
    setBusy(true);
    try {
      await passwordService.change(values, session);
      reset();
      // Never expire a different account's newer session.
      if (expireAuthSession(session)) {
        navigate("/login", { replace: true, state: { passwordChanged: true } });
      }
    } catch (failure) {
      if (getAuthSessionVersion() === session) setError(errorKind(failure));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="password-security-heading"
      className="w-full max-w-4xl min-w-0 rounded-xl border border-border bg-white p-3 sm:p-4"
    >
      <div className="flex items-start gap-3">
        <ShieldCheck
          size={24}
          className="shrink-0 text-primary"
          aria-hidden="true"
        />
        <div className="min-w-0">
          <h2
            id="password-security-heading"
            className="text-lg font-semibold text-text-primary"
          >
            {l.title}
          </h2>
          <p className="mt-1 text-sm text-text-secondary">{l.description}</p>
        </div>
      </div>
      <form
        onSubmit={(event) => void submit(event)}
        className="mt-4 max-w-xl space-y-3"
        noValidate
      >
        {fields.map((field) => (
          <div key={field} className="relative">
            <Input
              label={labels[field]}
              name={field}
              type={visible[field] ? "text" : "password"}
              autoComplete={
                field === "current_password"
                  ? "current-password"
                  : "new-password"
              }
              required
              disabled={busy}
              maxLength={field === "current_password" ? 4096 : 128}
              value={values[field]}
              className="pr-12"
              onChange={(event) => {
                setValues((previous) => ({
                  ...previous,
                  [field]: event.target.value,
                }));
                setError(null);
              }}
            />
            <button
              type="button"
              disabled={busy}
              aria-label={`${visible[field] ? l.hide : l.show}: ${labels[field]}`}
              aria-pressed={visible[field]}
              onClick={() =>
                setVisible((previous) => ({
                  ...previous,
                  [field]: !previous[field],
                }))
              }
              className="absolute right-3 top-9 rounded p-1 text-text-secondary hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
            >
              {visible[field] ? (
                <EyeOff size={18} aria-hidden="true" />
              ) : (
                <Eye size={18} aria-hidden="true" />
              )}
            </button>
          </div>
        ))}
        <div className="space-y-1">
          <p className="text-xs text-text-secondary">
            {l.length}: {length}/128
          </p>
          <progress
            aria-label={l.length}
            value={Math.min(length, 12)}
            max={12}
            className="h-2 w-full accent-primary"
          />
          <p className="text-xs text-text-secondary">{l.requirements}</p>
        </div>
        <p className="rounded-lg border border-border bg-sage p-3 text-sm text-text-secondary">
          {l.signOutNotice}
        </p>
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-danger/20 bg-danger/5 p-3 text-sm text-danger"
          >
            {l[error]}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {busy ? l.saving : l.update}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={reset}
            className="rounded-lg border border-border px-4 py-2 text-sm text-primary disabled:opacity-50"
          >
            {t.common.cancel}
          </button>
        </div>
      </form>
    </section>
  );
}
