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
import { usePublicAnnouncement } from "@/features/announcements/hooks/useAnnouncements";

export function PublicAnnouncementDetailPage() {
  const { labels: l, locale } = useSharedLabels();
  const { id } = useParams<{ id: string }>();
  const announcementQuery = usePublicAnnouncement(id ?? "");

  if (!id) {
    return (
      <Card>
        <div className="p-8 text-center">
          <h1 className="text-xl font-semibold text-primary-dark">
            {l.invalidAnnouncement}
          </h1>
          <p className="mt-2 text-sm text-text-secondary">
            {l.invalidAnnouncementId}
          </p>
          <Link
            to="/public/announcements"
            className="mt-5 inline-block text-sm font-semibold text-primary hover:underline"
          >
            {l.returnAnnouncements}
          </Link>
        </div>
      </Card>
    );
  }

  if (announcementQuery.isLoading) {
    return (
      <div className="flex min-h-96 items-center justify-center">
        <Spinner size="lg" label={l.loadingAnnouncement} />
      </div>
    );
  }

  if (announcementQuery.isError || !announcementQuery.data) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-16">
        <Card>
          <div className="p-8 text-center">
            <h1 className="text-xl font-semibold text-primary-dark">
              {l.announcementError}
            </h1>
            <p className="mt-3 text-sm leading-7 text-text-secondary">
              {l.announcementUnavailable}
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Button
                variant="outline"
                onClick={() => void announcementQuery.refetch()}
              >
                {l.retry}
              </Button>
              <Link
                to="/public/announcements"
                className="inline-flex items-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark"
              >
                {l.backAnnouncements}
              </Link>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  const announcement = announcementQuery.data;

  return (
    <article className="mx-auto max-w-5xl px-5 py-12 lg:px-8 lg:py-16">
      <Link
        to="/public/announcements"
        className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft size={16} />
        {l.backAnnouncements}
      </Link>

      <header className="mt-8 border-b border-border pb-8">
        <p className="text-sm font-semibold uppercase tracking-widest text-primary">
          {l.announcement}
        </p>

        <h1 className="mt-4 text-3xl font-semibold leading-tight text-primary-dark sm:text-4xl">
          {announcement.title}
        </h1>

        <div className="mt-5 flex items-center gap-2 text-sm text-text-secondary">
          <CalendarDays size={17} />
          <time dateTime={announcement.published_at ?? undefined}>
            {interpolateShared(
              l.publishedDate,
              "date",
              formatPublicDate(
                announcement.published_at,
                locale,
                l.dateUnavailable,
              ),
            )}
          </time>
        </div>
      </header>

      <div className="py-10">
        <p className="whitespace-pre-line text-base leading-8 text-text-secondary">
          {announcement.body}
        </p>
      </div>

      {announcement.media.length > 0 && (
        <section className="border-t border-border pt-8">
          <h2 className="mb-6 text-xl font-semibold text-primary-dark">
            {l.announcementMedia}
          </h2>

          <div className="grid gap-6 sm:grid-cols-2">
            {announcement.media.map((media) => (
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
          to="/public/announcements"
          className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft size={16} />
          {l.allAnnouncements}
        </Link>
      </div>
    </article>
  );
}
