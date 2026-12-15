import { useState } from "react";
import { BookOpen, LayoutGrid } from "lucide-react";
import { ContentCarousel } from "@/features/publicSite/ContentCarousel";
import { Link } from "react-router-dom";
import { usePublicActivities } from "@/features/activities/hooks/useActivities";
import { usePublicAnnouncements } from "@/features/announcements/hooks/useAnnouncements";
import type { ContentItem } from "@/features/activities/types/content.types";
import { formatPublicDate, useSharedLabels } from "@/i18n/sharedLabels";

type Kind = "activities" | "announcements";

function PreviewImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <div className="home-preview-image">
      <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} />
    </div>
  );
}

function Preview({
  item,
  kind,
  featured = false,
}: {
  item: ContentItem;
  kind: Kind;
  featured?: boolean;
}) {
  const { labels: l, locale } = useSharedLabels();
  const activity = kind === "activities";
  const image = activity
    ? item.media?.find(
        (media) =>
          media.mime_type.startsWith("image/") && Boolean(media.file_url),
      )
    : undefined;
  return (
    <article
      className={`home-preview${featured ? " home-preview-featured" : ""}`}
    >
      {image?.file_url && (
        <PreviewImage
          key={image.file_url}
          src={image.file_url}
          alt={image.original_filename || item.title}
        />
      )}
      <div className="home-preview-copy">
        <div className="home-preview-meta">
          {activity && <span>{l.activity} · </span>}
          <time dateTime={item.published_at ?? undefined}>
            {formatPublicDate(item.published_at, locale, l.dateUnavailable)}
          </time>
        </div>
        <h3>{item.title}</h3>
        <p className="home-preview-summary">{item.body}</p>
        <Link
          className={
            featured
              ? "home-preview-read home-preview-gold"
              : "home-preview-read"
          }
          to={`/public/${kind}/${item.id}`}
          aria-label={`${l.readMore}: ${item.title}`}
        >
          {l.readMore} <BookOpen size={15} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

function Feed({
  kind,
  items,
  loading,
  failed,
  retry,
}: {
  kind: Kind;
  items: ContentItem[];
  loading: boolean;
  failed: boolean;
  retry: () => void;
}) {
  const { labels: l } = useSharedLabels();
  const activity = kind === "activities";
  const published = items.filter((item) => item.status === "PUBLISHED");
  return (
    <div className="home-public-feed">
      {failed ? (
        <div className="feed-state">
          <p role="alert">
            {activity ? l.activitiesError : l.announcementsError}
          </p>
          <button type="button" className="btn outline" onClick={retry}>
            {l.retry}
          </button>
        </div>
      ) : loading ? (
        <output className="feed-state block">
          {activity ? l.loadingActivities : l.loadingAnnouncements}
        </output>
      ) : published.length === 0 ? (
        <div className="feed-state">
          <h3>{activity ? l.noActivities : l.noAnnouncements}</h3>
          <p>{activity ? l.activitiesLater : l.announcementsLater}</p>
        </div>
      ) : (
        <ContentCarousel items={published} kind={kind} responsive>
          {(ordered, capacity) => (
            <div
              className={
                activity ? "home-activity-grid" : "home-announcement-grid"
              }
            >
              {ordered.slice(0, capacity).map((item, index) => (
                <Preview
                  key={item.id}
                  item={item}
                  kind={kind}
                  featured={activity && index === 0}
                />
              ))}
            </div>
          )}
        </ContentCarousel>
      )}
      <div className="home-feed-actions">
        <Link
          className={
            activity ? "home-feed-button" : "home-feed-button home-feed-outline"
          }
          to={`/public/${kind}`}
        >
          {activity ? l.viewActivities : l.viewAnnouncements}{" "}
          <LayoutGrid size={16} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

function ActivityFeed() {
  const query = usePublicActivities();
  return (
    <Feed
      kind="activities"
      items={query.data ?? []}
      loading={query.isLoading}
      failed={query.isError}
      retry={() => {
        void query.refetch();
      }}
    />
  );
}

function AnnouncementFeed() {
  const query = usePublicAnnouncements(1);
  return (
    <Feed
      kind="announcements"
      items={query.data?.results ?? []}
      loading={query.isLoading}
      failed={query.isError}
      retry={() => {
        void query.refetch();
      }}
    />
  );
}

export function PublishedFeed({ kind }: { kind: Kind }) {
  return kind === "activities" ? <ActivityFeed /> : <AnnouncementFeed />;
}
