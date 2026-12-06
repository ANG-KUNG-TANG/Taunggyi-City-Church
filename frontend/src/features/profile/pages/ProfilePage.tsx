import { Settings, UserCircle } from "lucide-react";
import { Link } from "react-router-dom";

import { useAuth } from "@/auth/hooks/useAuth";
import { useLanguage } from "@/i18n/useLanguage";
import { getRoleLabel } from "@/i18n/roleLabels";

export function ProfilePage() {
  const { user } = useAuth();
  const { translations: t } = useLanguage();

  if (!user) {
    return null;
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-text-primary">
          {t.profile.title}
        </h1>

        <p className="mt-2 text-sm text-text-secondary">
          {t.profile.description}
        </p>
      </header>

      <section
        aria-labelledby="account-information"
        className="rounded-xl border border-border bg-white p-6"
      >
        <div className="flex flex-wrap items-center gap-4 border-b border-border pb-6">
          <UserCircle
            size={64}
            className="shrink-0 text-primary"
            aria-hidden="true"
          />

          <h2
            id="account-information"
            className="text-lg font-semibold text-text-primary"
          >
            {t.profile.accountInformation}
          </h2>
        </div>

        <dl className="mt-6 grid gap-6 sm:grid-cols-2">
          <div>
            <dt className="text-sm font-medium text-text-secondary">
              {t.profile.email}
            </dt>

            <dd className="mt-2 break-all text-text-primary">{user.email}</dd>
          </div>

          <div>
            <dt className="text-sm font-medium text-text-secondary">
              {t.profile.roles}
            </dt>

            <dd className="mt-2 flex flex-wrap gap-2">
              {user.roles.length === 0 ? (
                <span className="text-sm text-text-secondary">
                  {t.profile.noRoles}
                </span>
              ) : (
                user.roles.map((role) => (
                  <span
                    key={role}
                    className="rounded-full bg-primary-light px-3 py-1 text-sm font-medium text-primary"
                  >
                    {getRoleLabel(role, t)}
                  </span>
                ))
              )}
            </dd>
          </div>
        </dl>

        <p className="mt-6 border-t border-border pt-4 text-xs text-text-secondary">
          {t.profile.readOnly}
        </p>

        <Link
          to="/settings"
          className="mt-6 inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-sage"
        >
          <Settings size={18} aria-hidden="true" />
          {t.settings.title}
        </Link>
      </section>
    </div>
  );
}
