import { useState } from "react";

import { getApiErrorMessage } from "@/api/errorHandler";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { ContentForm } from "@/features/content/components/ContentForm";
import {
  useArchiveAnnouncement,
  useCreateAnnouncement,
  useManagementAnnouncements,
  usePublishAnnouncement,
  useUpdateAnnouncement,
} from "@/features/announcements/hooks/useAnnouncements";
import type { Announcement } from "@/features/announcements/types/announcement.types";

type FormMode = "create" | "edit" | null;

const PAGE_SIZE = 20;

function getStatusVariant(status: Announcement["status"]) {
  switch (status) {
    case "PUBLISHED":
      return "success" as const;
    case "ARCHIVED":
      return "default" as const;
    default:
      return "warning" as const;
  }
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function AnnouncementManagementPage() {
  const [page, setPage] = useState(1);
  const [formMode, setFormMode] = useState<FormMode>(null);
  const [selectedAnnouncement, setSelectedAnnouncement] =
    useState<Announcement | null>(null);

  const announcementsQuery = useManagementAnnouncements(page);
  const createAnnouncement = useCreateAnnouncement();
  const updateAnnouncement = useUpdateAnnouncement();
  const publishAnnouncement = usePublishAnnouncement();
  const archiveAnnouncement = useArchiveAnnouncement();

  const announcements = announcementsQuery.data?.results ?? [];
  const totalCount = announcementsQuery.data?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const mutationError = publishAnnouncement.error ?? archiveAnnouncement.error;

  function closeForm() {
    setFormMode(null);
    setSelectedAnnouncement(null);
  }

  function changePage(nextPage: number) {
    if (nextPage < 1 || nextPage > totalPages || nextPage === page) {
      return;
    }

    closeForm();
    setPage(nextPage);
  }

  async function handleSubmit(values: { title: string; body: string }) {
    try {
      if (formMode === "create") {
        const createdAnnouncement =
          await createAnnouncement.mutateAsync(values);

        setPage(1);
        setSelectedAnnouncement(createdAnnouncement);
        setFormMode("edit");
        return;
      }

      if (formMode === "edit" && selectedAnnouncement) {
        const updatedAnnouncement = await updateAnnouncement.mutateAsync({
          id: selectedAnnouncement.id,
          payload: values,
        });

        setSelectedAnnouncement(updatedAnnouncement);
      }
    } catch {
      // Mutation errors are displayed in the form.
    }
  }

  async function handlePublish(announcement: Announcement) {
    if (!window.confirm(`Publish "${announcement.title}"?`)) {
      return;
    }

    try {
      await publishAnnouncement.mutateAsync(announcement.id);
    } catch {
      // Error is displayed in the management panel.
    }
  }

  async function handleArchive(announcement: Announcement) {
    if (!window.confirm(`Archive "${announcement.title}"?`)) {
      return;
    }

    try {
      await archiveAnnouncement.mutateAsync(announcement.id);
    } catch {
      // Error is displayed in the management panel.
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">
          Announcement Management
        </h1>

        <p className="mt-1 text-sm text-text-secondary">
          Create, edit, publish, and archive church announcements.
        </p>
      </div>

      <Card>
        <CardHeader className="flex-wrap">
          <div>
            <CardTitle>Announcements</CardTitle>

            <CardDescription>
              {announcementsQuery.data
                ? `${totalCount} announcements found`
                : "Manage church announcements"}
            </CardDescription>
          </div>

          <Button
            onClick={() => {
              setSelectedAnnouncement(null);
              setFormMode("create");
            }}
          >
            Create announcement
          </Button>
        </CardHeader>

        {formMode && (
          <div className="mb-6">
            <ContentForm
              key={selectedAnnouncement?.id ?? "new-announcement"}
              initialValues={
                selectedAnnouncement
                  ? {
                      title: selectedAnnouncement.title,
                      body: selectedAnnouncement.body,
                    }
                  : undefined
              }
              submitLabel={
                formMode === "create" ? "Create draft" : "Save changes"
              }
              isSubmitting={
                createAnnouncement.isPending || updateAnnouncement.isPending
              }
              mediaParent={
                selectedAnnouncement
                  ? {
                      type: "announcement",
                      id: selectedAnnouncement.id,
                      isDraft: selectedAnnouncement.status === "DRAFT",
                    }
                  : undefined
              }
              errorMessage={
                createAnnouncement.isError
                  ? getApiErrorMessage(
                      createAnnouncement.error,
                      "Unable to create announcement.",
                    )
                  : updateAnnouncement.isError
                    ? getApiErrorMessage(
                        updateAnnouncement.error,
                        "Unable to update announcement.",
                      )
                    : undefined
              }
              onSubmit={handleSubmit}
              onCancel={closeForm}
            />
          </div>
        )}

        {mutationError && (
          <p className="mb-4 text-sm text-danger" role="alert">
            {getApiErrorMessage(
              mutationError,
              "Unable to complete the requested action.",
            )}
          </p>
        )}

        {announcementsQuery.isLoading ? (
          <div className="flex min-h-48 items-center justify-center">
            <Spinner size="lg" label="Loading announcements" />
          </div>
        ) : announcementsQuery.isError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-5 text-center">
            <p className="text-sm text-danger" role="alert">
              {getApiErrorMessage(
                announcementsQuery.error,
                "Unable to load announcements.",
              )}
            </p>

            <Button
              className="mt-4"
              variant="outline"
              size="sm"
              onClick={() => announcementsQuery.refetch()}
            >
              Try again
            </Button>
          </div>
        ) : announcements.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center text-center">
            <p className="font-medium text-text-primary">
              No announcements found
            </p>

            <p className="mt-1 text-sm text-text-secondary">
              Create your first announcement to get started.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-sage/40 text-text-secondary">
                  <th className="px-4 py-3 font-medium">Title</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Updated</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {announcements.map((announcement) => (
                  <tr
                    key={announcement.id}
                    className="transition-colors hover:bg-sage/20"
                  >
                    <td className="max-w-sm px-4 py-4">
                      <p className="font-medium text-text-primary">
                        {announcement.title}
                      </p>

                      <p className="mt-1 line-clamp-2 text-xs text-text-secondary">
                        {announcement.body}
                      </p>
                    </td>

                    <td className="px-4 py-4">
                      <Badge variant={getStatusVariant(announcement.status)}>
                        {announcement.status}
                      </Badge>
                    </td>

                    <td className="px-4 py-4 text-text-secondary">
                      {formatDate(announcement.updated_at)}
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex flex-wrap gap-2">
                        {announcement.status !== "ARCHIVED" && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={
                              updateAnnouncement.isPending ||
                              publishAnnouncement.isPending ||
                              archiveAnnouncement.isPending
                            }
                            onClick={() => {
                              setSelectedAnnouncement(announcement);
                              setFormMode("edit");
                            }}
                          >
                            Edit
                          </Button>
                        )}

                        {announcement.status === "DRAFT" && (
                          <Button
                            size="sm"
                            disabled={
                              publishAnnouncement.isPending ||
                              archiveAnnouncement.isPending
                            }
                            onClick={() => handlePublish(announcement)}
                          >
                            Publish
                          </Button>
                        )}

                        {announcement.status !== "ARCHIVED" && (
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={
                              archiveAnnouncement.isPending ||
                              publishAnnouncement.isPending
                            }
                            onClick={() => handleArchive(announcement)}
                          >
                            Archive
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!announcementsQuery.isLoading &&
          !announcementsQuery.isError &&
          totalCount > 0 && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <p className="text-sm text-text-secondary">
                Page {page} of {totalPages} · {totalCount} announcements
              </p>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 1 || announcementsQuery.isFetching}
                  onClick={() => changePage(page - 1)}
                >
                  Previous
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages || announcementsQuery.isFetching}
                  onClick={() => changePage(page + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
      </Card>
    </div>
  );
}
