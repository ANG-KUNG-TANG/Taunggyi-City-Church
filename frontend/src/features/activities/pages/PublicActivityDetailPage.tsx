import {
  useSharedLabels,
  formatPublicDate,
  interpolateShared,
} from "@/i18n/sharedLabels";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  FileText,
  Image as ImageIcon,
} from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { usePublicActivity } from "@/features/activities/hooks/useActivities";

export function PublicActivityDetailPage() {
  const { labels: l, locale } = useSharedLabels();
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

  if (activityQuery.isError || !activityQuery.data) {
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

  const activity = activityQuery.data;

  return (
    <article className="mx-auto max-w-5xl px-5 py-12 lg:px-8 lg:py-16">
      <Link
        to="/public/activities"
        className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft size={16} />
        {l.backActivities}
      </Link>

      <header className="mt-8 border-b border-border pb-8">
        <p className="text-sm font-semibold uppercase tracking-widest text-primary">
          {l.activity}
        </p>

        <h1 className="mt-4 text-3xl font-semibold leading-tight text-primary-dark sm:text-4xl">
          {activity.title}
        </h1>

        <div className="mt-5 flex items-center gap-2 text-sm text-text-secondary">
          <CalendarDays size={17} />
          <time dateTime={activity.published_at ?? undefined}>
            {interpolateShared(
              l.publishedDate,
              "date",
              formatPublicDate(
                activity.published_at,
                locale,
                l.dateUnavailable,
              ),
            )}
          </time>
        </div>
      </header>

      <div className="py-10">
        <p className="whitespace-pre-line text-base leading-8 text-text-secondary">
          {activity.body}
        </p>
      </div>

      {activity.media.length > 0 && (
        <section className="border-t border-border pt-8">
          <h2 className="mb-6 text-xl font-semibold text-primary-dark">
            {l.activityMedia}
          </h2>

          <div className="grid gap-6 sm:grid-cols-2">
            {activity.media.map((media) => (
              <div
                key={media.id}
                className="overflow-hidden rounded-xl border border-border bg-white"
              >
                {media.file_url && media.mime_type.startsWith("image/") ? (
                  <a
                    href={media.file_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <img
                      src={media.file_url}
                      alt={media.original_filename}
                      loading="lazy"
                      className="max-h-96 w-full object-contain"
                    />
                  </a>
                ) : (
                  <div className="flex min-h-40 flex-col items-center justify-center gap-3 bg-sage p-6">
                    {media.mime_type.startsWith("video/") ? (
                      <ImageIcon size={32} className="text-primary" />
                    ) : (
                      <FileText size={32} className="text-primary" />
                    )}
                    <p className="break-all text-sm font-medium text-primary-dark">
                      {media.original_filename}
                    </p>
                    {media.file_url && (
                      <a
                        href={media.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-semibold text-primary hover:underline"
                      >
                        {l.openAttachment}
                      </a>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mt-12 border-t border-border pt-6">
        <Link
          to="/public/activities"
          className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft size={16} />
          {l.allActivities}
        </Link>
      </div>
    </article>
  );
}
