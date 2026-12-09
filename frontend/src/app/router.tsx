import { BrowserRouter, Route, Routes } from "react-router-dom";

import { ProtectedRoute } from "@/app/ProtectedRoute";
import { PublicRoute } from "@/app/routes/PublicRoute";

import { DashboardLayout } from "@/layouts/DashboardLayout";
import { PublicLayout } from "@/layouts/PublicLayout";

import { ForbiddenPage } from "@/pages/ForbiddenPage";
import { HomePage } from "@/pages/HomePage";
import { LoginPage } from "@/pages/LoginPage";
import { NotFoundPage } from "@/pages/NotfoundPage";

import { ROLE_ACCESS } from "@/permissions/roleAccess";

import { ProfilePage } from "@/features/profile/pages/ProfilePage";
import { SettingsPage } from "@/features/settings/pages/SettingsPage";

import { MemberListPage } from "@/features/members/pages/MemberListPage";
import { MemberDetailPage } from "@/features/members/pages/MemberDetailPage";

import { ZoneListPage } from "@/features/zones/pages/ZoneListPage";

import { ActivityManagementPage } from "@/features/activities/pages/ActivityManagementPage";
import { AnnouncementManagementPage } from "@/features/announcements/pages/AnnouncementManagementPage";

import { PublicActivitiesPage } from "@/features/activities/pages/PublicActivitiesPage";
import { PublicActivityDetailPage } from "@/features/activities/pages/PublicActivityDetailPage";

import { PublicAnnouncementsPage } from "@/features/announcements/pages/PublicAnnouncementsPage";
import { PublicAnnouncementDetailPage } from "@/features/announcements/pages/PublicAnnouncementDetailPage";

import { AttendanceManagementPage } from "@/features/attendance/pages/AttendanceManagementPage";

import FinanceDashboardPage from "@/features/finance/pages/FinanceDashboardPage";
import { FinancialAuditHistoryPage } from "@/features/finance/pages/FinancialAuditHistoryPage";
import { DonationManagementPage } from "@/features/finance/pages/DonationManagementPage";
import { FundTransactionManagementPage } from "@/features/finance/pages/FundTransactionManagementPage";
import { FinancialAuthorizationPage } from "@/features/finance/pages/FinancialAuthorizationPage";
import { FinancialTransactionHistoryPage } from "@/features/finance/pages/FinancialTransactionHistoryPage";
import { FinancialAdjustmentManagementPage } from "@/features/finance/pages/FinancialAdjustmentManagementPage";
import { FinancialReportsPage } from "@/features/finance/pages/FinancialReportsPage";

import { ReportsDashboardPage } from "@/features/reports/pages/ReportsDashboardPage";
import { DashboardPage } from "@/features/dashboard/pages/DashboardPage";

import { AdministrationPage } from "@/features/administration/pages/AdministrationPage";
import { GeneralAuditLogsPage } from "@/features/administration/pages/GeneralAuditLogsPage";
import { SystemConfigurationPage } from "@/features/administration/pages/SystemConfigurationPage";
import { RolesPermissionMatrixPage } from "@/features/administration/pages/RolesPermissionMatrixPage";
import { StaffManagementPage } from "@/features/administration/pages/StaffManagementPage";
import { StaffAccountDetailsPage } from "@/features/administration/pages/StaffAccountDetailsPage";

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public church website */}

        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />

          <Route path="/public/activities" element={<PublicActivitiesPage />} />

          <Route
            path="/public/activities/:id"
            element={<PublicActivityDetailPage />}
          />

          <Route
            path="/public/announcements"
            element={<PublicAnnouncementsPage />}
          />

          <Route
            path="/public/announcements/:id"
            element={<PublicAnnouncementDetailPage />}
          />
        </Route>

        {/* Authentication */}

        <Route element={<PublicRoute />}>
          <Route path="/login" element={<LoginPage />} />
        </Route>

        {/* Protected management system */}

        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            {/* Dashboard and personal account */}

            <Route
              element={<ProtectedRoute allowedRoles={ROLE_ACCESS.dashboard} />}
            >
              <Route path="/dashboard" element={<DashboardPage />} />

              <Route path="/settings" element={<SettingsPage />} />

              <Route path="/profile" element={<ProfilePage />} />
            </Route>

            {/* Member management */}

            <Route
              element={<ProtectedRoute allowedRoles={ROLE_ACCESS.members} />}
            >
              <Route path="/members" element={<MemberListPage />} />

              <Route path="/members/:id" element={<MemberDetailPage />} />
            </Route>

            {/* Attendance management */}

            <Route
              element={<ProtectedRoute allowedRoles={ROLE_ACCESS.attendance} />}
            >
              <Route
                path="/attendance"
                element={<AttendanceManagementPage />}
              />
            </Route>

            {/* Zone management */}

            <Route
              element={<ProtectedRoute allowedRoles={ROLE_ACCESS.zones} />}
            >
              <Route path="/zones" element={<ZoneListPage />} />
            </Route>

            {/* Activity management */}

            <Route
              element={<ProtectedRoute allowedRoles={ROLE_ACCESS.activities} />}
            >
              <Route path="/activities" element={<ActivityManagementPage />} />
            </Route>

            {/* Announcement management */}

            <Route
              element={
                <ProtectedRoute allowedRoles={ROLE_ACCESS.announcements} />
              }
            >
              <Route
                path="/announcements"
                element={<AnnouncementManagementPage />}
              />
            </Route>

            {/* Finance management */}

            <Route
              element={<ProtectedRoute allowedRoles={ROLE_ACCESS.finance} />}
            >
              <Route path="/finance" element={<FinanceDashboardPage />} />

              <Route
                path="/finance/audit-history"
                element={<FinancialAuditHistoryPage />}
              />

              <Route
                path="/finance/donations"
                element={<DonationManagementPage />}
              />

              <Route
                path="/finance/fund-transactions"
                element={<FundTransactionManagementPage />}
              />

              <Route
                path="/finance/authorisations"
                element={<FinancialAuthorizationPage />}
              />

              <Route
                path="/finance/history"
                element={<FinancialTransactionHistoryPage />}
              />

              <Route
                path="/finance/adjustments"
                element={<FinancialAdjustmentManagementPage />}
              />

              <Route
                path="/finance/reports"
                element={<FinancialReportsPage />}
              />
            </Route>

            {/* Operational reports */}

            <Route
              element={<ProtectedRoute allowedRoles={ROLE_ACCESS.reports} />}
            >
              <Route path="/reports" element={<ReportsDashboardPage />} />
            </Route>

            {/* Administrator-only management */}

            <Route
              element={
                <ProtectedRoute allowedRoles={ROLE_ACCESS.administration} />
              }
            >
              <Route path="/administration" element={<AdministrationPage />} />

              <Route
                path="/administration/audit-logs"
                element={<GeneralAuditLogsPage />}
              />

              <Route
                path="/administration/configuration"
                element={<SystemConfigurationPage />}
              />

              <Route
                path="/administration/roles"
                element={<RolesPermissionMatrixPage />}
              />

              <Route
                path="/administration/staff"
                element={<StaffManagementPage />}
              />

              <Route
                path="/administration/staff/:id"
                element={<StaffAccountDetailsPage />}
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
