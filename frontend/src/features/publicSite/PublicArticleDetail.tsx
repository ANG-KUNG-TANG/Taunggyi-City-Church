import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import {
  ChevronLeft,
  ExternalLink,
  MessageCircle,
  LayoutGrid,
  CalendarDays,
  FileText,
  Image as ImageIcon,
  Video,
} from "lucide-react";
import type {
  ContentItem,
  ContentMedia,
} from "@/features/activities/types/content.types";
import type { ChurchInformation } from "@/features/churchInfo/types/churchInfo.types";
import { useLanguage } from "@/i18n/useLanguage";
import {
  useSharedLabels,
  formatPublicDate,
  interpolateShared,
} from "@/i18n/sharedLabels";
import "@/styles/city-church-article.css";

type Kind = "activities" | "announcements";

function ArticleImage({
  media,
  title,
  cover = false,
}: {
  media: ContentMedia;
  title: string;
  cover?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const { labels: l } = useSharedLabels();
  if (!media.file_url) return null;
  return (
    <a
      className={
        cover && !failed ? "tcc-article-cover" : "tcc-article-image-link"
      }
      href={media.file_url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {failed ? (
        <span>
          {media.original_filename || title} · {l.openAttachment}
        </span>
      ) : (
        <img
          src={media.file_url}
          alt={media.original_filename || title}
          loading={cover ? "eager" : "lazy"}
          onError={() => setFailed(true)}
        />
      )}
    </a>
  );
}

export function PublicArticleDetail({
  item,
  kind,
}: {
  item: ContentItem;
  kind: Kind;
}) {
  const { labels: l, locale } = useSharedLabels();
  const { language, translations: t } = useLanguage();
  const info = useOutletContext<ChurchInformation | null | undefined>();
  const copy = (en: string, my: string) => (language === "my" ? my : en);
  const activity = kind === "activities";
  const category = activity ? l.activity : l.announcement;
  const directory = `/public/${kind}`;
  const backLabel = activity ? l.backActivities : l.backAnnouncements;
  const listLabel = activity ? l.activities : l.announcements;
  const date = formatPublicDate(item.published_at, locale, l.dateUnavailable);
  const media = item.media ?? [];
  const cover = media.find(
    (entry) => entry.mime_type.startsWith("image/") && Boolean(entry.file_url),
  );
  const attachments = media.filter((entry) => entry.id !== cover?.id);

  return (
    <div className="tcc-article-page wrap">
      <Link className="tcc-article-back" to={directory}>
        <ChevronLeft size={16} aria-hidden="true" />
        {backLabel}
      </Link>
      <nav
        className="tcc-article-crumbs"
        aria-label={copy("Breadcrumb", "စာမျက်နှာ လမ်းကြောင်း")}
      >
        <Link to="/">{t.public.home}</Link>
        <span aria-hidden="true">/</span>
        <Link to={directory}>{listLabel}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{item.title}</span>
      </nav>
      <div className="tcc-article-layout">
        <article className="tcc-article-main">
          {cover?.file_url && (
            <ArticleImage
              key={`${cover.id}-${cover.file_url}`}
              media={cover}
              title={item.title}
              cover
            />
          )}
          <header className="tcc-article-heading">
            <p className="tcc-article-tag">{category}</p>
            <h1>{item.title}</h1>
            <div className="tcc-article-date">
              <CalendarDays size={16} aria-hidden="true" />
              <time dateTime={item.published_at ?? undefined}>
                {interpolateShared(l.publishedDate, "date", date)}
              </time>
            </div>
          </header>
          <div className="tcc-article-body">
            <p>{item.body}</p>
          </div>
          {attachments.length > 0 && (
            <section className="tcc-article-attachments">
              <h2>{activity ? l.activityMedia : l.announcementMedia}</h2>
              <div className="tcc-article-media-grid">
                {attachments.map((entry) => (
                  <div key={entry.id} className="tcc-article-media">
                    {entry.file_url && entry.mime_type.startsWith("image/") ? (
                      <ArticleImage
                        key={entry.file_url}
                        media={entry}
                        title={item.title}
                      />
                    ) : (
                      <div className="tcc-article-file">
                        {entry.mime_type.startsWith("video/") ? (
                          <Video size={24} aria-hidden="true" />
                        ) : entry.mime_type.startsWith("image/") ? (
                          <ImageIcon size={24} aria-hidden="true" />
                        ) : (
                          <FileText size={24} aria-hidden="true" />
                        )}
                        <p>{entry.original_filename}</p>
                        {entry.file_url && (
                          <a
                            href={entry.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {l.openAttachment}
                            <ExternalLink size={14} aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
          <footer className="tcc-article-footer">
            <Link className="tcc-article-back" to={directory}>
              <ChevronLeft size={16} aria-hidden="true" />
              {activity ? l.allActivities : l.allAnnouncements}
            </Link>
          </footer>
        </article>
        <aside
          className="tcc-article-sidebar"
          aria-label={copy("Content information", "အကြောင်းအရာ အချက်အလက်များ")}
        >
          <section className="tcc-article-panel">
            <h2>
              {activity
                ? copy("Activity details", "လှုပ်ရှားမှု အသေးစိတ်")
                : copy("Announcement details", "ကြေညာချက် အသေးစိတ်")}
            </h2>
            <dl>
              <div>
                <dt>{copy("Content type", "အကြောင်းအရာ အမျိုးအစား")}</dt>
                <dd>{category}</dd>
              </div>
              <div>
                <dt>{copy("Publication date", "ထုတ်ပြန်သည့် ရက်စွဲ")}</dt>
                <dd>{date}</dd>
              </div>
            </dl>
            <Link className="tcc-article-action" to="/#contact">
              {copy("Contact the church", "အသင်းတော်သို့ ဆက်သွယ်ရန်")}
              <MessageCircle size={16} aria-hidden="true" />
            </Link>
            {info?.email && (
              <a className="tcc-article-contact" href={`mailto:${info.email}`}>
                {info.email}
              </a>
            )}
            {info?.phone && (
              <a className="tcc-article-contact" href={`tel:${info.phone}`}>
                {info.phone}
              </a>
            )}
          </section>
          <section className="tcc-article-panel tcc-article-related">
            <h2>{activity ? l.latestAnnouncements : l.activities}</h2>
            <Link
              className="tcc-article-back"
              to={activity ? "/public/announcements" : "/public/activities"}
            >
              {activity ? l.viewAnnouncements : l.viewActivities}
              <LayoutGrid size={16} aria-hidden="true" />
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
