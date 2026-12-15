import { useSharedLabels } from "@/i18n/sharedLabels";
import { Link, useParams } from "react-router-dom";
import { PublicArticleDetail } from "@/features/publicSite/PublicArticleDetail";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { usePublicAnnouncement } from "@/features/announcements/hooks/useAnnouncements";

export function PublicAnnouncementDetailPage() {
  const { labels: l } = useSharedLabels();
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

  if (
    announcementQuery.isError ||
    !announcementQuery.data ||
    announcementQuery.data.status !== "PUBLISHED"
  ) {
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

  return (
    <PublicArticleDetail item={announcementQuery.data} kind="announcements" />
  );
}
