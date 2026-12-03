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

export function ActivityManagementPage() {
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
    if (!window.confirm(`Publish "${activity.title}"?`)) {
      return;
    }

    try {
      await publishActivity.mutateAsync(activity.id);
    } catch {
      // Error is displayed in the management panel.
    }
  }

  async function handleArchive(activity: ContentItem) {
    if (!window.confirm(`Archive "${activity.title}"?`)) {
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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">
          Activity Management
        </h1>

        <p className="mt-1 text-sm text-text-secondary">
          Create, edit, publish, and archive church activities.
        </p>
      </div>

      <Card>
        <CardHeader className="flex-wrap">
          <div>
            <CardTitle>Activities</CardTitle>

            <CardDescription>
              {activitiesQuery.data
                ? `${activities.length} activities found`
                : "Manage church activities"}
            </CardDescription>
          </div>

          <Button
            onClick={() => {
              setSelectedActivity(null);
              setFormMode("create");
            }}
          >
            Create activity
          </Button>
        </CardHeader>

        {formMode && (
          <div className="mb-6">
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
                formMode === "create" ? "Create draft" : "Save changes"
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
                  ? getApiErrorMessage(
                      createActivity.error,
                      "Unable to create activity.",
                    )
                  : updateActivity.isError
                    ? getApiErrorMessage(
                        updateActivity.error,
                        "Unable to update activity.",
                      )
                    : undefined
              }
              onSubmit={handleSubmit}
              onCancel={closeForm}
            />
          </div>
        )}

        {activitiesQuery.isLoading ? (
          <div className="flex min-h-48 items-center justify-center">
            <Spinner size="lg" label="Loading activities" />
          </div>
        ) : activitiesQuery.isError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-5 text-center">
            <p className="text-sm text-danger" role="alert">
              {getApiErrorMessage(
                activitiesQuery.error,
                "Unable to load activities.",
              )}
            </p>

            <Button
              className="mt-4"
              variant="outline"
              size="sm"
              onClick={() => activitiesQuery.refetch()}
            >
              Try again
            </Button>
          </div>
        ) : activities.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center text-center">
            <p className="font-medium text-text-primary">No activities found</p>

            <p className="mt-1 text-sm text-text-secondary">
              Create your first activity to get started.
            </p>
          </div>
        ) : (
          <>
            {mutationError && (
              <p className="mb-4 text-sm text-danger" role="alert">
                {getApiErrorMessage(
                  mutationError,
                  "Unable to complete the requested action.",
                )}
              </p>
            )}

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
                  {activities.map((activity) => (
                    <tr
                      key={activity.id}
                      className="transition-colors hover:bg-sage/20"
                    >
                      <td className="max-w-sm px-4 py-4">
                        <p className="font-medium text-text-primary">
                          {activity.title}
                        </p>
                        <p className="mt-1 line-clamp-2 text-xs text-text-secondary">
                          {activity.body}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <Badge variant={getStatusVariant(activity.status)}>
                          {activity.status}
                        </Badge>
                      </td>

                      <td className="px-4 py-4 text-text-secondary">
                        {formatDate(activity.updated_at)}
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex flex-wrap gap-2">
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
                              Edit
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
                              Publish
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
          </>
        )}
      </Card>
    </div>
  );
}
