import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, Image as ImageIcon, RefreshCw } from "lucide-react";

import { getApiErrorMessage } from "@/api/errorHandler";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { usePublicAnnouncements } from "@/features/announcements/hooks/useAnnouncements";
import type { Announcement } from "@/features/announcements/types/announcement.types";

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

function AnnouncementCard({ announcement }: { announcement: Announcement }) {
  const preview = announcement.media.find((media) =>
    media.mime_type.startsWith("image/"),
  );

  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
      {preview?.file_url && preview.mime_type.startsWith("image/") ? (
        <img
          src={preview.file_url}
          alt={preview.original_filename || announcement.title}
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
          <time dateTime={announcement.published_at ?? undefined}>
            {formatDate(announcement.published_at)}
          </time>
        </div>

        <h2 className="mt-4 text-xl font-semibold text-primary-dark">
          {announcement.title}
        </h2>

        <p className="mt-3 line-clamp-3 text-sm leading-7 text-text-secondary">
          {announcement.body}
        </p>

        <Link
          to={`/public/announcements/${announcement.id}`}
          className="mt-5 inline-flex items-center text-sm font-semibold text-primary hover:text-primary-dark"
        >
          Read more
        </Link>
      </div>
    </article>
  );
}

export function PublicAnnouncementsPage() {
  const [page, setPage] = useState(1);
  const announcementsQuery = usePublicAnnouncements(page);

  const announcements = announcementsQuery.data?.results ?? [];
  const totalCount = announcementsQuery.data?.count ?? 0;
  const hasPrevious = Boolean(announcementsQuery.data?.previous);
  const hasNext = Boolean(announcementsQuery.data?.next);

  return (
    <div>
      <section className="bg-primary-dark px-5 py-20 text-center text-white lg:py-28">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-gold">
          Stay Connected
        </p>

        <h1 className="mt-4 text-4xl font-semibold sm:text-5xl">
          Church Announcements
        </h1>

        <p className="mx-auto mt-5 max-w-2xl leading-8 text-white/70">
          Keep up to date with the latest news, notices, and important
          information from Taunggyi City Church.
        </p>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 lg:px-8 lg:py-20">
        <div className="mb-10">
          <h2 className="text-2xl font-semibold text-primary-dark">
            Latest Announcements
          </h2>

          <p className="mt-2 text-sm text-text-secondary">
            Browse our published church announcements and updates.
          </p>
        </div>

        {announcementsQuery.isLoading ? (
          <div className="flex min-h-64 items-center justify-center">
            <Spinner size="lg" label="Loading announcements" />
          </div>
        ) : announcementsQuery.isError ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-8 text-center">
            <p role="alert" className="text-sm text-danger">
              {getApiErrorMessage(
                announcementsQuery.error,
                "Unable to load published announcements.",
              )}
            </p>

            <Button
              className="mt-5"
              variant="outline"
              onClick={() => announcementsQuery.refetch()}
            >
              <RefreshCw size={16} className="mr-2" />
              Try again
            </Button>
          </div>
        ) : announcements.length === 0 ? (
          <div className="rounded-2xl border border-border bg-white px-6 py-16 text-center">
            <CalendarDays size={42} className="mx-auto text-primary/40" />

            <h3 className="mt-5 text-lg font-semibold text-primary-dark">
              No announcements published yet
            </h3>

            <p className="mt-2 text-sm text-text-secondary">
              Please check back later for church news and updates.
            </p>
          </div>
        ) : (
          <>
            <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
              {announcements.map((announcement) => (
                <AnnouncementCard
                  key={announcement.id}
                  announcement={announcement}
                />
              ))}
            </div>

            <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 sm:flex-row">
              <p className="text-sm text-text-secondary">
                {totalCount} published announcement
                {totalCount === 1 ? "" : "s"}
              </p>

              <div className="flex gap-3">
                <Button
                  variant="outline"
                  disabled={!hasPrevious || announcementsQuery.isFetching}
                  onClick={() => setPage((current) => current - 1)}
                >
                  Previous
                </Button>

                <Button
                  variant="outline"
                  disabled={!hasNext || announcementsQuery.isFetching}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
