import {
  useContentLabels,
  contentStatusLabel,
  formatContentDate,
} from "@/features/content/i18n/contentLabels";
import { useState } from "react";
import "@/styles/city-church-announcements.css";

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

export function AnnouncementManagementPage() {
  const { l, locale, errorMessage, formatMessage } = useContentLabels();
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
    if (
      !window.confirm(
        formatMessage(l.publishConfirm, { title: announcement.title }),
      )
    ) {
      return;
    }

    try {
      await publishAnnouncement.mutateAsync(announcement.id);
    } catch {
      // Error is displayed in the management panel.
    }
  }

  async function handleArchive(announcement: Announcement) {
    if (
      !window.confirm(
        formatMessage(l.archiveConfirm, { title: announcement.title }),
      )
    ) {
      return;
    }

    try {
      await archiveAnnouncement.mutateAsync(announcement.id);
    } catch {
      // Error is displayed in the management panel.
    }
  }

  return (
    <div className="min-w-0 space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">
          {l.announcementManagement}
        </h1>

        <p className="mt-1 text-sm text-text-secondary">
          {l.announcementDescription}
        </p>
      </div>

      <Card padding="sm">
        <CardHeader className="flex-wrap gap-y-2">
          <div>
            <CardTitle>{l.announcements}</CardTitle>

            <CardDescription>
              {announcementsQuery.data
                ? formatMessage(l.announcementCount, { count: totalCount })
                : l.manageAnnouncements}
            </CardDescription>
          </div>

          <Button
            onClick={() => {
              setSelectedAnnouncement(null);
              setFormMode("create");
            }}
          >
            {l.createAnnouncement}
          </Button>
        </CardHeader>

        {formMode && (
          <div className="tcc-announcement-editor mb-4">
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
                formMode === "create" ? l.createDraft : l.saveChanges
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
                  ? errorMessage(
                      createAnnouncement.error,
                      l.createAnnouncementError,
                    )
                  : updateAnnouncement.isError
                    ? errorMessage(
                        updateAnnouncement.error,
                        l.updateAnnouncementError,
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
            {errorMessage(mutationError, l.actionError)}
          </p>
        )}

        {announcementsQuery.isLoading ? (
          <div className="flex min-h-48 items-center justify-center">
            <Spinner size="lg" label={l.loadingAnnouncements} />
          </div>
        ) : announcementsQuery.isError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-5 text-center">
            <p className="text-sm text-danger" role="alert">
              {errorMessage(announcementsQuery.error, l.loadAnnouncementsError)}
            </p>

            <Button
              className="mt-4"
              variant="outline"
              size="sm"
              onClick={() => announcementsQuery.refetch()}
            >
              {l.retry}
            </Button>
          </div>
        ) : announcements.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center text-center">
            <p className="font-medium text-text-primary">{l.noAnnouncements}</p>

            <p className="mt-1 text-sm text-text-secondary">
              {l.firstAnnouncement}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table
              aria-label={l.announcements}
              className="tcc-announcement-directory w-full min-w-[760px] text-left text-sm"
            >
              <thead>
                <tr className="border-b border-border bg-sage/40 text-text-secondary">
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.title}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.status}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.updated}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.actions}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {announcements.map((announcement) => (
                  <tr
                    key={announcement.id}
                    className="transition-colors hover:bg-sage/20"
                  >
                    <td className="max-w-sm px-3 py-2">
                      <p className="break-words font-medium text-text-primary">
                        {announcement.title}
                      </p>

                      <p className="mt-0.5 line-clamp-2 text-xs text-text-secondary">
                        {announcement.body}
                      </p>
                    </td>

                    <td className="px-4 py-4">
                      <Badge variant={getStatusVariant(announcement.status)}>
                        {contentStatusLabel(announcement.status, l)}
                      </Badge>
                    </td>

                    <td className="px-4 py-4 text-text-secondary">
                      {formatContentDate(announcement.updated_at, locale)}
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex flex-wrap items-center gap-1.5">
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
                            {l.edit}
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
                            {l.publish}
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
                            {l.archive}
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
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <p className="text-sm text-text-secondary">
                {formatMessage(l.announcementPage, {
                  page,
                  total: totalPages,
                  count: totalCount,
                })}
              </p>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 1 || announcementsQuery.isFetching}
                  onClick={() => changePage(page - 1)}
                >
                  {l.previous}
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages || announcementsQuery.isFetching}
                  onClick={() => changePage(page + 1)}
                >
                  {l.next}
                </Button>
              </div>
            </div>
          )}
      </Card>
    </div>
  );
}
