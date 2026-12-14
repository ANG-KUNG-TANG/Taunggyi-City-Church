import { useSharedLabels } from "@/i18n/sharedLabels";
import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";

import { Sidebar } from "@/layouts/components/Sidebar";
import { Topbar } from "@/layouts/components/Topbar";
import "@/styles/city-church-workspace.css";
import "@/styles/city-church-density.css";

export function DashboardLayout() {
  const { labels: l } = useSharedLabels();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  function closeSidebar() {
    setIsSidebarOpen(false);
  }

  useEffect(() => {
    if (!isSidebarOpen) return;
    const sidebar = document.getElementById("tcc-workspace-sidebar");
    const opener = document.getElementById("tcc-mobile-menu");
    const desktop = window.matchMedia?.("(min-width: 1024px)");
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.getElementById("tcc-mobile-close")?.focus();

    function onResize() {
      if (desktop?.matches) setIsSidebarOpen(false);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented) return;
      if (event.key === "Escape") {
        event.preventDefault();
        setIsSidebarOpen(false);
        return;
      }
      if (event.key !== "Tab" || !sidebar) return;
      const controls = Array.from(
        sidebar.querySelectorAll<HTMLElement>(
          "a[href], button:not([disabled])",
        ),
      ).filter(
        (element) =>
          !element.closest("[hidden]") &&
          !element.classList.contains("tcc-workspace-desktop-toggle"),
      );
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (!first || !last) return;
      if (
        event.shiftKey &&
        (document.activeElement === first ||
          !sidebar.contains(document.activeElement))
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last ||
          !sidebar.contains(document.activeElement))
      ) {
        event.preventDefault();
        first.focus();
      }
    }

    desktop?.addEventListener?.("change", onResize);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      desktop?.removeEventListener?.("change", onResize);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (!desktop?.matches) opener?.focus();
    };
  }, [isSidebarOpen]);

  return (
    <div className="tcc-workspace" data-collapsed={isCollapsed}>
      {isSidebarOpen && (
        <button
          type="button"
          aria-label={l.closeNavigation}
          tabIndex={-1}
          onClick={closeSidebar}
          className="tcc-workspace-backdrop"
        />
      )}
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={closeSidebar}
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed((previous) => !previous)}
      />
      <div className="tcc-workspace-content" inert={isSidebarOpen}>
        <Topbar
          isOpen={isSidebarOpen}
          onMenuClick={() => setIsSidebarOpen(true)}
        />
        <main className="tcc-workspace-main p-3 sm:p-4 lg:p-5">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
