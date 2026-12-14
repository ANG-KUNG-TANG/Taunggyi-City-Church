import { Link } from "react-router-dom";
import { usePublicActivities } from "@/features/activities/hooks/useActivities";
import { usePublicAnnouncements } from "@/features/announcements/hooks/useAnnouncements";
import type { ContentItem } from "@/features/activities/types/content.types";
import { formatPublicDate, useSharedLabels } from "@/i18n/sharedLabels";

type Kind = "activities" | "announcements";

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
  const { labels: l, locale } = useSharedLabels();
  const activity = kind === "activities";
  const published = items
    .filter((item) => item.status === "PUBLISHED")
    .slice(0, 3);
  return (
    <div>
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
      ) : activity ? (
        <div className="events feed-feature">
          {published.slice(0, 1).map((item) => (
            <article className="event-feature" key={item.id}>
              <div>
                <time className="tag" dateTime={item.published_at ?? undefined}>
                  {formatPublicDate(
                    item.published_at,
                    locale,
                    l.dateUnavailable,
                  )}
                </time>
                <h3>{item.title}</h3>
                <p className="summary">{item.body}</p>
              </div>
              <Link
                className="btn primary"
                to={`/public/${kind}/${item.id}`}
                aria-label={`${l.readMore}: ${item.title}`}
              >
                {l.readMore} →
              </Link>
            </article>
          ))}
          {published.length > 1 && (
            <div className="event-side">
              {published.slice(1).map((item) => (
                <article className="event" key={item.id}>
                  <time
                    className="tag"
                    dateTime={item.published_at ?? undefined}
                  >
                    {formatPublicDate(
                      item.published_at,
                      locale,
                      l.dateUnavailable,
                    )}
                  </time>
                  <h3>{item.title}</h3>
                  <p className="summary">{item.body}</p>
                  <Link
                    to={`/public/${kind}/${item.id}`}
                    aria-label={`${l.readMore}: ${item.title}`}
                  >
                    {l.readMore} →
                  </Link>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="feed-grid">
          {published.map((item) => (
            <article className="feed-card" key={item.id}>
              <time className="tag" dateTime={item.published_at ?? undefined}>
                {formatPublicDate(item.published_at, locale, l.dateUnavailable)}
              </time>
              <h3>{item.title}</h3>
              <p className="summary">{item.body}</p>
              <Link
                to={`/public/${kind}/${item.id}`}
                aria-label={`${l.readMore}: ${item.title}`}
              >
                {l.readMore} →
              </Link>
            </article>
          ))}
        </div>
      )}
      <div className="actions">
        <Link className="btn teal" to={`/public/${kind}`}>
          {activity ? l.viewActivities : l.viewAnnouncements}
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
