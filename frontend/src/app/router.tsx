import { lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";

import { ProtectedRoute } from "@/app/ProtectedRoute";
import { PublicRoute } from "@/app/routes/PublicRoute";
import { RouteContent } from "@/app/routes/RouteContent";

import { DashboardLayout } from "@/layouts/DashboardLayout";
import { PublicLayout } from "@/layouts/PublicLayout";

import { ForbiddenPage } from "@/pages/ForbiddenPage";
import { HomePage } from "@/pages/HomePage";

import { NotFoundPage } from "@/pages/NotfoundPage";

import { ROLE_ACCESS } from "@/permissions/roleAccess";

const ProfilePage = lazy(() =>
  import("@/features/profile/pages/ProfilePage").then((module) => ({
    default: module.ProfilePage,
  })),
);

const SettingsPage = lazy(() =>
  import("@/features/settings/pages/SettingsPage").then((module) => ({
    default: module.SettingsPage,
  })),
);

const MemberListPage = lazy(() =>
  import("@/features/members/pages/MemberListPage").then((module) => ({
    default: module.MemberListPage,
  })),
);

const MemberDetailPage = lazy(() =>
  import("@/features/members/pages/MemberDetailPage").then((module) => ({
    default: module.MemberDetailPage,
  })),
);

const ZoneListPage = lazy(() =>
  import("@/features/zones/pages/ZoneListPage").then((module) => ({
    default: module.ZoneListPage,
  })),
);

const ActivityManagementPage = lazy(() =>
  import("@/features/activities/pages/ActivityManagementPage").then(
    (module) => ({ default: module.ActivityManagementPage }),
  ),
);

const AnnouncementManagementPage = lazy(() =>
  import("@/features/announcements/pages/AnnouncementManagementPage").then(
    (module) => ({ default: module.AnnouncementManagementPage }),
  ),
);

const PublicActivitiesPage = lazy(() =>
  import("@/features/activities/pages/PublicActivitiesPage").then((module) => ({
    default: module.PublicActivitiesPage,
  })),
);

const PublicActivityDetailPage = lazy(() =>
  import("@/features/activities/pages/PublicActivityDetailPage").then(
    (module) => ({ default: module.PublicActivityDetailPage }),
  ),
);

const PublicAnnouncementsPage = lazy(() =>
  import("@/features/announcements/pages/PublicAnnouncementsPage").then(
    (module) => ({ default: module.PublicAnnouncementsPage }),
  ),
);

const PublicAnnouncementDetailPage = lazy(() =>
  import("@/features/announcements/pages/PublicAnnouncementDetailPage").then(
    (module) => ({ default: module.PublicAnnouncementDetailPage }),
  ),
);

const AttendanceManagementPage = lazy(() =>
  import("@/features/attendance/pages/AttendanceManagementPage").then(
    (module) => ({ default: module.AttendanceManagementPage }),
  ),
);

const FinanceDashboardPage = lazy(
  () => import("@/features/finance/pages/FinanceDashboardPage"),
);

const FinancialAuditHistoryPage = lazy(() =>
  import("@/features/finance/pages/FinancialAuditHistoryPage").then(
    (module) => ({ default: module.FinancialAuditHistoryPage }),
  ),
);

const DonationManagementPage = lazy(() =>
  import("@/features/finance/pages/DonationManagementPage").then((module) => ({
    default: module.DonationManagementPage,
  })),
);

const FundTransactionManagementPage = lazy(() =>
  import("@/features/finance/pages/FundTransactionManagementPage").then(
    (module) => ({ default: module.FundTransactionManagementPage }),
  ),
);

const FinancialAuthorizationPage = lazy(() =>
  import("@/features/finance/pages/FinancialAuthorizationPage").then(
    (module) => ({ default: module.FinancialAuthorizationPage }),
  ),
);

const FinancialTransactionHistoryPage = lazy(() =>
  import("@/features/finance/pages/FinancialTransactionHistoryPage").then(
    (module) => ({ default: module.FinancialTransactionHistoryPage }),
  ),
);

const FinancialAdjustmentManagementPage = lazy(() =>
  import("@/features/finance/pages/FinancialAdjustmentManagementPage").then(
    (module) => ({ default: module.FinancialAdjustmentManagementPage }),
  ),
);

const FinancialReportsPage = lazy(() =>
  import("@/features/finance/pages/FinancialReportsPage").then((module) => ({
    default: module.FinancialReportsPage,
  })),
);

const ReportsDashboardPage = lazy(() =>
  import("@/features/reports/pages/ReportsDashboardPage").then((module) => ({
    default: module.ReportsDashboardPage,
  })),
);

const DashboardPage = lazy(() =>
  import("@/features/dashboard/pages/DashboardPage").then((module) => ({
    default: module.DashboardPage,
  })),
);

const AdministrationPage = lazy(() =>
  import("@/features/administration/pages/AdministrationPage").then(
    (module) => ({ default: module.AdministrationPage }),
  ),
);

const GeneralAuditLogsPage = lazy(() =>
  import("@/features/administration/pages/GeneralAuditLogsPage").then(
    (module) => ({ default: module.GeneralAuditLogsPage }),
  ),
);

const SystemConfigurationPage = lazy(() =>
  import("@/features/administration/pages/SystemConfigurationPage").then(
    (module) => ({ default: module.SystemConfigurationPage }),
  ),
);

const RolesPermissionMatrixPage = lazy(() =>
  import("@/features/administration/pages/RolesPermissionMatrixPage").then(
    (module) => ({ default: module.RolesPermissionMatrixPage }),
  ),
);

const StaffManagementPage = lazy(() =>
  import("@/features/administration/pages/StaffManagementPage").then(
    (module) => ({ default: module.StaffManagementPage }),
  ),
);

const StaffAccountDetailsPage = lazy(() =>
  import("@/features/administration/pages/StaffAccountDetailsPage").then(
    (module) => ({ default: module.StaffAccountDetailsPage }),
  ),
);

const LoginPage = lazy(() =>
  import("@/pages/LoginPage").then((module) => ({
    default: module.LoginPage,
  })),
);

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public church website */}

        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />

          <Route
            path="/public/activities"
            element={
              <RouteContent>
                <PublicActivitiesPage />
              </RouteContent>
            }
          />

          <Route
            path="/public/activities/:id"
            element={
              <RouteContent>
                <PublicActivityDetailPage />
              </RouteContent>
            }
          />

          <Route
            path="/public/announcements"
            element={
              <RouteContent>
                <PublicAnnouncementsPage />
              </RouteContent>
            }
          />

          <Route
            path="/public/announcements/:id"
            element={
              <RouteContent>
                <PublicAnnouncementDetailPage />
              </RouteContent>
            }
          />
        </Route>

        {/* Authentication */}

        <Route element={<PublicRoute />}>
          <Route
            path="/login"
            element={
              <RouteContent>
                <LoginPage />
              </RouteContent>
            }
          />
        </Route>

        {/* Protected management system */}

        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            {/* Dashboard and personal account */}

            <Route
              element={<ProtectedRoute allowedRoles={ROLE_ACCESS.dashboard} />}
            >
              <Route
                path="/dashboard"
                element={
                  <RouteContent>
                    <DashboardPage />
                  </RouteContent>
                }
              />

              <Route
                path="/settings"
                element={
                  <RouteContent>
                    <SettingsPage />
                  </RouteContent>
                }
              />

              <Route
                path="/profile"
                element={
                  <RouteContent>
                    <ProfilePage />
                  </RouteContent>
                }
              />
            </Route>

            {/* Member management */}

            <Route
              element={<ProtectedRoute allowedRoles={ROLE_ACCESS.members} />}
            >
              <Route
                path="/members"
                element={
                  <RouteContent>
                    <MemberListPage />
                  </RouteContent>
                }
              />

              <Route
                path="/members/:id"
                element={
                  <RouteContent>
                    <MemberDetailPage />
                  </RouteContent>
                }
              />
            </Route>

            {/* Attendance management */}

            <Route
              element={<ProtectedRoute allowedRoles={ROLE_ACCESS.attendance} />}
            >
              <Route
                path="/attendance"
                element={
                  <RouteContent>
                    <AttendanceManagementPage />
                  </RouteContent>
                }
              />
            </Route>

            {/* Zone management */}

            <Route
              element={<ProtectedRoute allowedRoles={ROLE_ACCESS.zones} />}
            >
              <Route
                path="/zones"
                element={
                  <RouteContent>
                    <ZoneListPage />
                  </RouteContent>
                }
              />
            </Route>

            {/* Activity management */}

            <Route
              element={<ProtectedRoute allowedRoles={ROLE_ACCESS.activities} />}
            >
              <Route
                path="/activities"
                element={
                  <RouteContent>
                    <ActivityManagementPage />
                  </RouteContent>
                }
              />
            </Route>

            {/* Announcement management */}

            <Route
              element={
                <ProtectedRoute allowedRoles={ROLE_ACCESS.announcements} />
              }
            >
              <Route
                path="/announcements"
                element={
                  <RouteContent>
                    <AnnouncementManagementPage />
                  </RouteContent>
                }
              />
            </Route>

            {/* Finance management */}

            <Route
              element={<ProtectedRoute allowedRoles={ROLE_ACCESS.finance} />}
            >
              <Route
                path="/finance"
                element={
                  <RouteContent>
                    <FinanceDashboardPage />
                  </RouteContent>
                }
              />

              <Route
                path="/finance/audit-history"
                element={
                  <RouteContent>
                    <FinancialAuditHistoryPage />
                  </RouteContent>
                }
              />

              <Route
                path="/finance/donations"
                element={
                  <RouteContent>
                    <DonationManagementPage />
                  </RouteContent>
                }
              />

              <Route
                path="/finance/fund-transactions"
                element={
                  <RouteContent>
                    <FundTransactionManagementPage />
                  </RouteContent>
                }
              />

              <Route
                path="/finance/authorisations"
                element={
                  <RouteContent>
                    <FinancialAuthorizationPage />
                  </RouteContent>
                }
              />

              <Route
                path="/finance/history"
                element={
                  <RouteContent>
                    <FinancialTransactionHistoryPage />
                  </RouteContent>
                }
              />

              <Route
                path="/finance/adjustments"
                element={
                  <RouteContent>
                    <FinancialAdjustmentManagementPage />
                  </RouteContent>
                }
              />

              <Route
                path="/finance/reports"
                element={
                  <RouteContent>
                    <FinancialReportsPage />
                  </RouteContent>
                }
              />
            </Route>

            {/* Operational reports */}

            <Route
              element={<ProtectedRoute allowedRoles={ROLE_ACCESS.reports} />}
            >
              <Route
                path="/reports"
                element={
                  <RouteContent>
                    <ReportsDashboardPage />
                  </RouteContent>
                }
              />
            </Route>

            {/* Administrator-only management */}

            <Route
              element={
                <ProtectedRoute allowedRoles={ROLE_ACCESS.administration} />
              }
            >
              <Route
                path="/administration"
                element={
                  <RouteContent>
                    <AdministrationPage />
                  </RouteContent>
                }
              />

              <Route
                path="/administration/audit-logs"
                element={
                  <RouteContent>
                    <GeneralAuditLogsPage />
                  </RouteContent>
                }
              />

              <Route
                path="/administration/configuration"
                element={
                  <RouteContent>
                    <SystemConfigurationPage />
                  </RouteContent>
                }
              />

              <Route
                path="/administration/roles"
                element={
                  <RouteContent>
                    <RolesPermissionMatrixPage />
                  </RouteContent>
                }
              />

              <Route
                path="/administration/staff"
                element={
                  <RouteContent>
                    <StaffManagementPage />
                  </RouteContent>
                }
              />

              <Route
                path="/administration/staff/:id"
                element={
                  <RouteContent>
                    <StaffAccountDetailsPage />
                  </RouteContent>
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
