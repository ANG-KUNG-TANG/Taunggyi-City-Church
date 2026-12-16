import { useEffect, useId, useRef, useState } from "react";
import { ChevronUp, LogOut, Settings, UserCircle } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/auth/hooks/useAuth";
import { useLanguage } from "@/i18n/useLanguage";
import { getRoleLabel } from "@/i18n/roleLabels";
import { getAccessToken, getAuthSessionVersion } from "@/auth/tokenStore";
import { AccountIdentity } from "@/features/profile/components/AccountIdentity";

interface UserDropdownProps {
  onNavigate?: () => void;
}
export function UserDropdown({ onNavigate }: UserDropdownProps) {
  const { user, logout, isLoading } = useAuth();
  const { translations: t } = useLanguage();
  const location = useLocation();
  const [openAt, setOpenAt] = useState<string | null>(null);
  const isOpen = openAt === location.key;
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  useEffect(() => {
    if (!isOpen) return;
    function outside(event: Event) {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      )
        setOpenAt(null);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (
        event.key === "Escape" &&
        event.target instanceof Node &&
        containerRef.current?.contains(event.target)
      ) {
        event.preventDefault();
        event.stopPropagation();
        setOpenAt(null);
        triggerRef.current?.focus();
      }
    }

    function handleFocusOut(event: FocusEvent) {
      if (
        event.target instanceof Node &&
        containerRef.current?.contains(event.target) &&
        !(
          event.relatedTarget instanceof Node &&
          containerRef.current.contains(event.relatedTarget)
        )
      ) {
        setOpenAt(null);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("focusout", handleFocusOut);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("focusout", handleFocusOut);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [isOpen]);
  function navigate() {
    setOpenAt(null);
    onNavigate?.();
  }
  function handleLogout() {
    navigate();
    void logout().catch(() => undefined);
  }
  if (!user) return null;
  const roleLabels =
    user.roles.map((role) => getRoleLabel(role, t)).join(", ") ||
    t.profile.noRoles;
  return (
    <div ref={containerRef} className="relative w-full">
      <button
        ref={triggerRef}
        type="button"
        aria-label={t.profile.accountMenu}
        aria-expanded={isOpen}
        aria-controls={panelId}
        disabled={isLoading}
        onClick={() => setOpenAt(isOpen ? null : location.key)}
        className="tcc-account-trigger flex w-full items-center gap-2 rounded-lg p-2 text-left hover:bg-sage focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50"
      >
        {getAccessToken() ? (
          <AccountIdentity
            key={`${user.id}:${getAuthSessionVersion()}`}
            accountId={user.id}
            email={user.email}
            roles={roleLabels}
          />
        ) : (
          <>
            <UserCircle
              size={34}
              className="shrink-0 text-primary"
              aria-hidden="true"
            />
            <span className="tcc-account-text min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-text-primary">
                {user.email}
              </span>
              <span className="block truncate text-xs text-text-secondary">
                {roleLabels}
              </span>
            </span>
          </>
        )}
        <ChevronUp
          size={16}
          aria-hidden="true"
          className={`tcc-account-chevron shrink-0 ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
      <section
        id={panelId}
        aria-label={t.profile.accountMenu}
        hidden={!isOpen}
        className="tcc-account-panel absolute inset-x-0 bottom-full z-50 mb-2 max-h-[60dvh] overflow-y-auto rounded-xl border border-border bg-white p-2 shadow-lg"
      >
        <div className="border-b border-border px-3 py-3">
          <p className="break-all text-sm font-medium text-text-primary">
            {user.email}
          </p>
          <p className="mt-1 break-words text-xs text-text-secondary">
            {roleLabels}
          </p>
        </div>
        <Link
          to="/profile"
          onClick={navigate}
          className="mt-2 flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-text-primary hover:bg-sage focus-visible:outline-2 focus-visible:outline-primary"
        >
          <UserCircle size={18} aria-hidden="true" />
          {t.profile.title}
        </Link>
        <Link
          to="/settings"
          onClick={navigate}
          className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-text-primary hover:bg-sage focus-visible:outline-2 focus-visible:outline-primary"
        >
          <Settings size={18} aria-hidden="true" />
          {t.common.settings}
        </Link>
        <div className="mt-2 border-t border-border pt-2">
          <button
            type="button"
            disabled={isLoading}
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50"
          >
            <LogOut size={18} aria-hidden="true" />
            {t.common.logout}
          </button>
        </div>
      </section>
    </div>
  );
}
