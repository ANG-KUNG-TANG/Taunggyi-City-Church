import { Menu, LogOut, UserCircle } from "lucide-react";

import { useAuth } from "@/auth/hooks/useAuth";

interface TopbarProps {
  onMenuClick: () => void;
}

export function Topbar({ onMenuClick }: TopbarProps) {
  const { user, logout } = useAuth();

  function handleLogout() {
    void logout().catch(() => undefined);
  }

  return (
    <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-border bg-white px-4 sm:px-6 lg:px-8">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation menu"
          className="rounded-lg p-2 text-text-secondary hover:bg-sage lg:hidden"
        >
          <Menu size={22} />
        </button>

        <div>
          <h2 className="text-lg font-semibold text-text-primary">
            Community Management
          </h2>
          <p className="hidden text-xs text-text-secondary sm:block">
            Taunggyi City Church
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 sm:gap-5">
        <div className="hidden items-center gap-2 sm:flex">
          <UserCircle size={34} className="text-primary" />

          <div>
            <p className="text-sm font-medium text-text-primary">
              {user?.email ?? "User"}
            </p>
            <p className="text-xs text-text-secondary">
              {user?.roles.join(", ")}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-sage hover:text-primary"
        >
          <LogOut size={17} />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
}
