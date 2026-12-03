import { Link } from "react-router-dom";
import { CalendarDays, Image as ImageIcon, RefreshCw } from "lucide-react";

import { getApiErrorMessage } from "@/api/errorHandler";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { usePublicActivities } from "@/features/activities/hooks/useActivities";
import type { ContentItem } from "@/features/activities/types/content.types";

function formatDate(value: string | null) {
  if (!value) return "Date not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Date not available";

  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function ActivityCard({ activity }: { activity: ContentItem }) {
  const preview = activity.media.find((media) =>
    media.mime_type.startsWith("image/"),
  );

  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
      {preview?.file_url ? (
        <img
          src={preview.file_url}
          alt={preview.original_filename || activity.title}
          className="h-52 w-full object-cover"
          loading="lazy"
        />
      ) : (
        <div className="flex h-52 items-center justify-center bg-sage">
          <ImageIcon size={42} className="text-primary/40" />
        </div>
      )}

      <div className="p-6">
        <div className="flex items-center gap-2 text-xs text-text-secondary">
          <CalendarDays size={15} />
          <time dateTime={activity.published_at ?? undefined}>
            {formatDate(activity.published_at)}
          </time>
        </div>

        <h2 className="mt-4 text-xl font-semibold text-primary-dark">
          {activity.title}
        </h2>

        <p className="mt-3 line-clamp-3 text-sm leading-7 text-text-secondary">
          {activity.body}
        </p>

        <Link
          to={`/public/activities/${activity.id}`}
          className="mt-5 inline-flex items-center text-sm font-semibold text-primary hover:text-primary-dark"
        >
          Read more
        </Link>
      </div>
    </article>
  );
}

export function PublicActivitiesPage() {
  const activitiesQuery = usePublicActivities();
  const activities = activitiesQuery.data ?? [];

  return (
    <div>
      <section className="bg-primary-dark px-5 py-20 text-center text-white lg:py-28">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-gold">
          Church Community
        </p>

        <h1 className="mt-4 text-4xl font-semibold sm:text-5xl">
          Church Activities
        </h1>

        <p className="mx-auto mt-5 max-w-2xl leading-8 text-white/70">
          Discover the activities, gatherings, and events taking place within
          the Taunggyi City Church community.
        </p>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 lg:px-8 lg:py-20">
        <div className="mb-10">
          <h2 className="text-2xl font-semibold text-primary-dark">
            Published Activities
          </h2>
          <p className="mt-2 text-sm text-text-secondary">
            Stay informed about our church activities and community events.
          </p>
        </div>

        {activitiesQuery.isLoading ? (
          <div className="flex min-h-64 items-center justify-center">
            <Spinner size="lg" label="Loading activities" />
          </div>
        ) : activitiesQuery.isError ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-8 text-center">
            <p role="alert" className="text-sm text-danger">
              {getApiErrorMessage(
                activitiesQuery.error,
                "Unable to load published activities.",
              )}
            </p>

            <Button
              className="mt-5"
              variant="outline"
              onClick={() => activitiesQuery.refetch()}
            >
              <RefreshCw size={16} className="mr-2" />
              Try again
            </Button>
          </div>
        ) : activities.length === 0 ? (
          <div className="rounded-2xl border border-border bg-white px-6 py-16 text-center">
            <CalendarDays size={42} className="mx-auto text-primary/40" />

            <h3 className="mt-5 text-lg font-semibold text-primary-dark">
              No activities published yet
            </h3>

            <p className="mt-2 text-sm text-text-secondary">
              Please check back later for upcoming church activities.
            </p>
          </div>
        ) : (
          <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {activities.map((activity) => (
              <ActivityCard key={activity.id} activity={activity} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
