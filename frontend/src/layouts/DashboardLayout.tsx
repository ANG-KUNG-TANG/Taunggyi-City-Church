import { useSharedLabels } from "@/i18n/sharedLabels";
import { useState } from "react";
import { Outlet } from "react-router-dom";

import { Sidebar } from "@/layouts/components/Sidebar";
import { Topbar } from "@/layouts/components/Topbar";

export function DashboardLayout() {
  const { labels: l } = useSharedLabels();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  function closeSidebar() {
    setIsSidebarOpen(false);
  }

  return (
    <div className="min-h-screen bg-ivory">
      {isSidebarOpen && (
        <button
          type="button"
          aria-label={l.closeNavigation}
          onClick={closeSidebar}
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
        />
      )}

      <Sidebar isOpen={isSidebarOpen} onClose={closeSidebar} />

      <div className="min-h-screen lg:ml-64">
        <Topbar onMenuClick={() => setIsSidebarOpen(true)} />

        <main className="p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
