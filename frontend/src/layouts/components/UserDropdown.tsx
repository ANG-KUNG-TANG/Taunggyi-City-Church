import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, LogOut, Settings, UserCircle } from "lucide-react";
import { Link } from "react-router-dom";

import { useAuth } from "@/auth/hooks/useAuth";
import { useLanguage } from "@/i18n/useLanguage";
import { getRoleLabel } from "@/i18n/roleLabels";

export function UserDropdown() {
  const { user, logout, isLoading } = useAuth();
  const { translations: t } = useLanguage();

  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function handleOutsideInteraction(event: Event) {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handleOutsideInteraction);

    document.addEventListener("focusin", handleOutsideInteraction);

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handleOutsideInteraction);

      document.removeEventListener("focusin", handleOutsideInteraction);

      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  function closeMenu() {
    setIsOpen(false);
  }

  function handleLogout() {
    closeMenu();
    void logout().catch(() => undefined);
  }

  if (!user) {
    return null;
  }

  const roleLabels = user.roles.map((role) => getRoleLabel(role, t)).join(", ");

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-label={t.profile.accountMenu}
        aria-expanded={isOpen}
        aria-controls={panelId}
        disabled={isLoading}
        onClick={() => setIsOpen((previous) => !previous)}
        className="flex items-center gap-2 rounded-lg p-2 text-text-primary hover:bg-sage focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50"
      >
        <UserCircle
          size={32}
          className="shrink-0 text-primary"
          aria-hidden="true"
        />

        <span className="hidden max-w-40 truncate text-sm font-medium xl:block">
          {user.email}
        </span>

        <ChevronDown
          size={16}
          aria-hidden="true"
          className={`shrink-0 transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      <section
        id={panelId}
        aria-label={t.profile.accountMenu}
        hidden={!isOpen}
        className="absolute right-0 top-full z-50 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-white p-2 shadow-lg"
      >
        <div className="border-b border-border px-3 py-3">
          <p className="break-all text-sm font-medium text-text-primary">
            {user.email}
          </p>

          <p className="mt-1 break-words text-xs leading-relaxed text-text-secondary">
            {roleLabels || t.profile.noRoles}
          </p>
        </div>

        <Link
          to="/profile"
          onClick={closeMenu}
          className="mt-2 flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-text-primary hover:bg-sage focus-visible:outline-2 focus-visible:outline-primary"
        >
          <UserCircle size={18} aria-hidden="true" />
          {t.profile.title}
        </Link>

        <Link
          to="/settings"
          onClick={closeMenu}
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
