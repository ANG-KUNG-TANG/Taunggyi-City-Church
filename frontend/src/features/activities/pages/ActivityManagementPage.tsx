import {
  useContentLabels,
  contentStatusLabel,
  formatContentDate,
} from "@/features/content/i18n/contentLabels";
import { useState } from "react";
import "@/styles/city-church-activities.css";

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
  useArchiveActivity,
  useCreateActivity,
  useManagementActivities,
  usePublishActivity,
  useUpdateActivity,
} from "@/features/activities/hooks/useActivities";
import type { ContentItem } from "@/features/activities/types/content.types";

type FormMode = "create" | "edit" | null;

function getStatusVariant(status: ContentItem["status"]) {
  switch (status) {
    case "PUBLISHED":
      return "success" as const;
    case "ARCHIVED":
      return "default" as const;
    default:
      return "warning" as const;
  }
}

export function ActivityManagementPage() {
  const { l, locale, errorMessage, formatMessage } = useContentLabels();
  const activitiesQuery = useManagementActivities();
  const createActivity = useCreateActivity();
  const updateActivity = useUpdateActivity();
  const publishActivity = usePublishActivity();
  const archiveActivity = useArchiveActivity();

  const [formMode, setFormMode] = useState<FormMode>(null);
  const [selectedActivity, setSelectedActivity] = useState<ContentItem | null>(
    null,
  );

  const activities = activitiesQuery.data ?? [];

  function closeForm() {
    setFormMode(null);
    setSelectedActivity(null);
  }

  async function handleSubmit(values: { title: string; body: string }) {
    try {
      if (formMode === "create") {
        const createdActivity = await createActivity.mutateAsync(values);

        setSelectedActivity(createdActivity);
        setFormMode("edit");
        return;
      }

      if (formMode === "edit" && selectedActivity) {
        const updatedActivity = await updateActivity.mutateAsync({
          id: selectedActivity.id,
          payload: values,
        });

        setSelectedActivity(updatedActivity);
      }
    } catch {
      // Mutation errors are displayed in the form.
    }
  }

  async function handlePublish(activity: ContentItem) {
    if (
      !window.confirm(
        formatMessage(l.publishConfirm, { title: activity.title }),
      )
    ) {
      return;
    }

    try {
      await publishActivity.mutateAsync(activity.id);
    } catch {
      // Error is displayed in the management panel.
    }
  }

  async function handleArchive(activity: ContentItem) {
    if (
      !window.confirm(
        formatMessage(l.archiveConfirm, { title: activity.title }),
      )
    ) {
      return;
    }

    try {
      await archiveActivity.mutateAsync(activity.id);
    } catch {
      // Error is displayed in the management panel.
    }
  }

  const mutationError = publishActivity.error ?? archiveActivity.error;

  return (
    <div className="min-w-0 space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">
          {l.activityManagement}
        </h1>

        <p className="mt-1 text-sm text-text-secondary">
          {l.activityDescription}
        </p>
      </div>

      <Card padding="sm">
        <CardHeader className="flex-wrap gap-y-2">
          <div>
            <CardTitle>{l.activities}</CardTitle>

            <CardDescription>
              {activitiesQuery.data
                ? formatMessage(l.activityCount, { count: activities.length })
                : l.manageActivities}
            </CardDescription>
          </div>

          <Button
            onClick={() => {
              setSelectedActivity(null);
              setFormMode("create");
            }}
          >
            {l.createActivity}
          </Button>
        </CardHeader>

        {formMode && (
          <div className="tcc-activity-editor mb-4">
            <ContentForm
              key={selectedActivity?.id ?? "new-activity"}
              initialValues={
                selectedActivity
                  ? {
                      title: selectedActivity.title,
                      body: selectedActivity.body,
                    }
                  : undefined
              }
              submitLabel={
                formMode === "create" ? l.createDraft : l.saveChanges
              }
              isSubmitting={
                createActivity.isPending || updateActivity.isPending
              }
              mediaParent={
                selectedActivity
                  ? {
                      type: "activity",
                      id: selectedActivity.id,
                      isDraft: selectedActivity.status === "DRAFT",
                    }
                  : undefined
              }
              errorMessage={
                createActivity.isError
                  ? errorMessage(createActivity.error, l.createActivityError)
                  : updateActivity.isError
                    ? errorMessage(updateActivity.error, l.updateActivityError)
                    : undefined
              }
              onSubmit={handleSubmit}
              onCancel={closeForm}
            />
          </div>
        )}

        {activitiesQuery.isLoading ? (
          <div className="flex min-h-48 items-center justify-center">
            <Spinner size="lg" label={l.loadingActivities} />
          </div>
        ) : activitiesQuery.isError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-5 text-center">
            <p className="text-sm text-danger" role="alert">
              {errorMessage(activitiesQuery.error, l.loadActivitiesError)}
            </p>

            <Button
              className="mt-4"
              variant="outline"
              size="sm"
              onClick={() => activitiesQuery.refetch()}
            >
              {l.retry}
            </Button>
          </div>
        ) : activities.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center text-center">
            <p className="font-medium text-text-primary">{l.noActivities}</p>

            <p className="mt-1 text-sm text-text-secondary">
              {l.firstActivity}
            </p>
          </div>
        ) : (
          <>
            {mutationError && (
              <p className="mb-4 text-sm text-danger" role="alert">
                {errorMessage(mutationError, l.actionError)}
              </p>
            )}

            <div className="overflow-x-auto rounded-lg border border-border">
              <table
                aria-label={l.activities}
                className="tcc-activity-directory w-full min-w-[760px] text-left text-sm"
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
                  {activities.map((activity) => (
                    <tr
                      key={activity.id}
                      className="transition-colors hover:bg-sage/20"
                    >
                      <td className="max-w-sm px-3 py-2">
                        <p className="break-words font-medium text-text-primary">
                          {activity.title}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-xs text-text-secondary">
                          {activity.body}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <Badge variant={getStatusVariant(activity.status)}>
                          {contentStatusLabel(activity.status, l)}
                        </Badge>
                      </td>

                      <td className="px-4 py-4 text-text-secondary">
                        {formatContentDate(activity.updated_at, locale)}
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {activity.status !== "ARCHIVED" && (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={
                                updateActivity.isPending ||
                                publishActivity.isPending ||
                                archiveActivity.isPending
                              }
                              onClick={() => {
                                setSelectedActivity(activity);
                                setFormMode("edit");
                              }}
                            >
                              {l.edit}
                            </Button>
                          )}

                          {activity.status === "DRAFT" && (
                            <Button
                              size="sm"
                              disabled={
                                publishActivity.isPending ||
                                archiveActivity.isPending
                              }
                              onClick={() => handlePublish(activity)}
                            >
                              {l.publish}
                            </Button>
                          )}

                          {activity.status !== "ARCHIVED" && (
                            <Button
                              variant="danger"
                              size="sm"
                              disabled={
                                archiveActivity.isPending ||
                                publishActivity.isPending
                              }
                              onClick={() => handleArchive(activity)}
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
          </>
        )}
      </Card>
    </div>
  );
}
