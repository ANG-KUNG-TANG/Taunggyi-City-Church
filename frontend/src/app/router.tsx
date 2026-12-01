import { BrowserRouter, Route, Routes } from "react-router-dom";

import { ProtectedRoute } from "@/app/ProtectedRoute";
import { PublicRoute } from "@/app/routes/PublicRoute";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { PublicLayout } from "@/layouts/PublicLayout";
import { ForbiddenPage } from "@/pages/ForbiddenPage";
import { HomePage } from "@/pages/HomePage";
import { LoginPage } from "@/pages/LoginPage";
import { NotFoundPage } from "@/pages/NotfoundPage";
import { PlaceholderPage } from "@/pages/PlaceholderPage";
import { ROLE_ACCESS } from "@/permissions/roleAccess";
import { MemberListPage } from "@/features/members/pages/MemberListPage";
import { MemberDetailPage } from "@/features/members/pages/MemberDetailPage";

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public church website */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
        </Route>

        {/* Authentication */}
        <Route element={<PublicRoute />}>
          <Route path="/login" element={<LoginPage />} />
        </Route>

        {/* Protected management system */}
        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route
              element={<ProtectedRoute allowedRoles={ROLE_ACCESS.dashboard} />}
            >
              <Route
                path="/dashboard"
                element={
                  <PlaceholderPage
                    title="Dashboard"
                    description="Welcome to Taunggyi City Church Community Management System."
                  />
                }
              />
            </Route>

            <Route
              element={<ProtectedRoute allowedRoles={ROLE_ACCESS.members} />}
            >
              <Route path="/members" element={<MemberListPage />} />
              <Route path="/members/:id" element={<MemberDetailPage />} />
            </Route>

            <Route
              element={<ProtectedRoute allowedRoles={ROLE_ACCESS.attendance} />}
            >
              <Route
                path="/attendance"
                element={
                  <PlaceholderPage
                    title="Attendance"
                    description="Manage church attendance records."
                  />
                }
              />
            </Route>

            <Route
              element={<ProtectedRoute allowedRoles={ROLE_ACCESS.zones} />}
            >
              <Route
                path="/zones"
                element={
                  <PlaceholderPage
                    title="Zones"
                    description="Manage church zones."
                  />
                }
              />
            </Route>

            <Route
              element={<ProtectedRoute allowedRoles={ROLE_ACCESS.finance} />}
            >
              <Route
                path="/finance"
                element={
                  <PlaceholderPage
                    title="Finance"
                    description="Manage church financial records."
                  />
                }
              />
            </Route>

            <Route
              element={
                <ProtectedRoute allowedRoles={ROLE_ACCESS.administration} />
              }
            >
              <Route
                path="/administration"
                element={
                  <PlaceholderPage
                    title="Administration"
                    description="Manage system administration."
                  />
                }
              />
            </Route>
          </Route>
        </Route>

        {/* Other routes */}
        <Route path="/forbidden" element={<ForbiddenPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
