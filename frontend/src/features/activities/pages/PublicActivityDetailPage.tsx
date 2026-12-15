import { useSharedLabels } from "@/i18n/sharedLabels";
import { Link, useParams } from "react-router-dom";
import { PublicArticleDetail } from "@/features/publicSite/PublicArticleDetail";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { usePublicActivity } from "@/features/activities/hooks/useActivities";

export function PublicActivityDetailPage() {
  const { labels: l } = useSharedLabels();
  const { id } = useParams<{ id: string }>();
  const activityQuery = usePublicActivity(id ?? "");

  if (!id) {
    return (
      <Card>
        <div className="p-8 text-center">
          <h1 className="text-xl font-semibold text-primary-dark">
            {l.invalidActivity}
          </h1>
          <p className="mt-2 text-sm text-text-secondary">
            {l.invalidActivityId}
          </p>
          <Link
            to="/public/activities"
            className="mt-5 inline-block text-sm font-semibold text-primary hover:underline"
          >
            {l.returnActivities}
          </Link>
        </div>
      </Card>
    );
  }

  if (activityQuery.isLoading) {
    return (
      <div className="flex min-h-96 items-center justify-center">
        <Spinner size="lg" label={l.loadingActivity} />
      </div>
    );
  }

  if (
    activityQuery.isError ||
    !activityQuery.data ||
    activityQuery.data.status !== "PUBLISHED"
  ) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-16">
        <Card>
          <div className="p-8 text-center">
            <h1 className="text-xl font-semibold text-primary-dark">
              {l.activityError}
            </h1>
            <p className="mt-3 text-sm leading-7 text-text-secondary">
              {l.activityUnavailable}
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Button
                variant="outline"
                onClick={() => void activityQuery.refetch()}
              >
                {l.retry}
              </Button>
              <Link
                to="/public/activities"
                className="inline-flex items-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark"
              >
                {l.backActivities}
              </Link>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return <PublicArticleDetail item={activityQuery.data} kind="activities" />;
}
