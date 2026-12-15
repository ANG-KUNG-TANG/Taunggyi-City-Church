import { useState } from "react";
import { ContentCarousel } from "@/features/publicSite/ContentCarousel";
import { Link, useOutletContext } from "react-router-dom";
import {
  BookOpen,
  CalendarDays,
  Home,
  MessageCircle,
  LayoutGrid,
  List,
  Search,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import type { ContentItem } from "@/features/activities/types/content.types";
import type { ChurchInformation } from "@/features/churchInfo/types/churchInfo.types";
import {
  useSharedLabels,
  formatPublicDate,
  publicErrorMessage,
} from "@/i18n/sharedLabels";
import { useLanguage } from "@/i18n/useLanguage";
import "@/styles/city-church-editorial.css";

type Kind = "activities" | "announcements";
type Paging = {
  total: number;
  hasPrevious: boolean;
  hasNext: boolean;
  fetching: boolean;
  previous: () => void;
  next: () => void;
};
type Props = {
  kind: Kind;
  items: ContentItem[];
  loading: boolean;
  failed: boolean;
  error: unknown;
  retry: () => void;
  paging?: Paging;
};

function Cover({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? null : (
    <img
      className="tcc-editorial-cover"
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

function Story({
  item,
  kind,
  featured = false,
}: {
  item: ContentItem;
  kind: Kind;
  featured?: boolean;
}) {
  const { labels: l, locale } = useSharedLabels();
  const image = item.media?.find(
    (media) => media.mime_type.startsWith("image/") && Boolean(media.file_url),
  );
  return (
    <article
      className={`tcc-editorial-story${featured ? " tcc-editorial-feature" : ""}`}
    >
      {image?.file_url && (
        <Cover
          key={image.file_url}
          src={image.file_url}
          alt={image.original_filename || item.title}
        />
      )}
      <div className="tcc-editorial-story-body">
        <span className="tcc-editorial-tag">
          {kind === "activities" ? l.activity : l.announcement}
        </span>
        <h2>{item.title}</h2>
        <div className="tcc-editorial-date">
          <CalendarDays size={15} aria-hidden="true" />
          <time dateTime={item.published_at ?? undefined}>
            {formatPublicDate(item.published_at, locale, l.dateUnavailable)}
          </time>
        </div>
        <p className="tcc-editorial-summary">{item.body}</p>
        <Link className="tcc-editorial-read" to={`/public/${kind}/${item.id}`}>
          {l.readMore}
          <BookOpen size={15} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

function Sidebar({ kind }: { kind: Kind }) {
  const { language, translations: t } = useLanguage();
  const { labels: l } = useSharedLabels();
  const information = useOutletContext<ChurchInformation | null | undefined>();
  const times = information?.service_times ?? [];
  const copy = (en: string, my: string) => (language === "my" ? my : en);
  return (
    <aside
      className="tcc-editorial-sidebar"
      aria-label={copy("Church information", "အသင်းတော် အချက်အလက်များ")}
    >
      {times.length > 0 && (
        <section className="tcc-editorial-side-panel">
          <h2>{copy("Service times", "ဝတ်ပြုချိန်များ")}</h2>
          <dl>
            {times.map((entry, index) => (
              <div key={`${entry.day}-${index}`}>
                <dt>{entry.day}</dt>
                <dd>{entry.time}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <section className="tcc-editorial-side-panel">
        <h2>
          {kind === "activities"
            ? l.latestAnnouncements
            : l.publishedActivities}
        </h2>
        <p>
          {kind === "activities"
            ? l.announcementsDescription
            : l.activitiesDescription}
        </p>
        <Link
          className="tcc-editorial-read"
          to={
            kind === "activities"
              ? "/public/announcements"
              : "/public/activities"
          }
        >
          {kind === "activities" ? l.viewAnnouncements : l.viewActivities}
          <LayoutGrid size={15} aria-hidden="true" />
        </Link>
      </section>
      <section className="tcc-editorial-side-panel">
        <h2>{copy("Connect with us", "ဆက်သွယ်ရန်")}</h2>
        <Link className="tcc-editorial-read" to="/#contact">
          {copy("Plan a visit", "လာရောက်ရန်")}
          <MessageCircle size={15} aria-hidden="true" />
        </Link>
        <Link className="tcc-editorial-read" to="/">
          {t.public.home}
          <Home size={15} aria-hidden="true" />
        </Link>
      </section>
    </aside>
  );
}

export function PublicEditorialDirectory({
  kind,
  items,
  loading,
  failed,
  error,
  retry,
  paging,
}: Props) {
  const { labels: l, locale } = useSharedLabels();
  const { language, translations: t } = useLanguage();
  const [search, setSearch] = useState("");
  const [view, setView] = useState<"grid" | "list">("grid");
  const copy = (en: string, my: string) => (language === "my" ? my : en);
  const activity = kind === "activities";
  const title = activity ? l.activities : l.announcements;
  const term = search.trim().toLocaleLowerCase(locale);
  const published = items.filter((item) => item.status === "PUBLISHED");
  const visible = published.filter((item) =>
    `${item.title} ${item.body}`.toLocaleLowerCase(locale).includes(term),
  );
  const showFeatured = view === "grid" && !term;
  return (
    <div className="tcc-editorial">
      <header className="tcc-editorial-intro">
        <div className="wrap">
          <nav
            className="tcc-editorial-breadcrumb"
            aria-label={copy("Breadcrumb", "စာမျက်နှာ လမ်းကြောင်း")}
          >
            <Link to="/">{t.public.home}</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{title}</span>
          </nav>
          <h1>{title}</h1>
          <p>{activity ? l.activitiesIntro : l.announcementsIntro}</p>
        </div>
      </header>
      <div className="tcc-editorial-toolbar">
        <div className="wrap tcc-editorial-tools">
          <label className="tcc-editorial-search">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={
                activity
                  ? copy("Search activities…", "လှုပ်ရှားမှုများ ရှာရန်…")
                  : copy("Search announcements…", "ကြေညာချက်များ ရှာရန်…")
              }
              aria-label={
                activity
                  ? copy("Search activities", "လှုပ်ရှားမှုများ ရှာရန်")
                  : copy("Search announcements", "ကြေညာချက်များ ရှာရန်")
              }
            />
          </label>
          <nav
            className="tcc-editorial-tabs"
            aria-label={copy("Public content", "ထုတ်ပြန်ထားသော အကြောင်းအရာ")}
          >
            <Link
              to="/public/activities"
              aria-current={activity ? "page" : undefined}
            >
              {t.common.activities}
            </Link>
            <Link
              to="/public/announcements"
              aria-current={!activity ? "page" : undefined}
            >
              {t.common.announcements}
            </Link>
          </nav>
          <div className="tcc-editorial-views">
            <button
              type="button"
              aria-pressed={view === "grid"}
              onClick={() => setView("grid")}
            >
              <LayoutGrid size={16} aria-hidden="true" />
              {copy("Grid", "ကွက်ပုံစံ")}
            </button>
            <button
              type="button"
              aria-pressed={view === "list"}
              onClick={() => setView("list")}
            >
              <List size={16} aria-hidden="true" />
              {copy("List", "စာရင်း")}
            </button>
          </div>
        </div>
      </div>
      <div className="wrap tcc-editorial-layout">
        <section className="tcc-editorial-main">
          <h2 className="tcc-editorial-section-title">
            {activity ? l.publishedActivities : l.latestAnnouncements}
          </h2>
          <p className="tcc-editorial-section-description">
            {activity ? l.activitiesDescription : l.announcementsDescription}
          </p>
          {paging && term && (
            <p className="tcc-editorial-section-description">
              {copy(
                "Search applies to the current page. Use Previous or Next to search other pages.",
                "လက်ရှိစာမျက်နှာတွင်သာ ရှာဖွေပါသည်။ အခြားစာမျက်နှာများအတွက် ယခင် သို့မဟုတ် နောက်တစ်ခုကို နှိပ်ပါ။",
              )}
            </p>
          )}
          {loading ? (
            <div className="tcc-editorial-state">
              <Spinner
                size="lg"
                label={activity ? l.loadingActivities : l.loadingAnnouncements}
              />
            </div>
          ) : failed ? (
            <div className="tcc-editorial-state">
              <p role="alert">
                {publicErrorMessage(
                  error,
                  l,
                  activity ? l.activitiesError : l.announcementsError,
                )}
              </p>
              <Button variant="outline" onClick={retry}>
                <RefreshCw size={16} aria-hidden="true" />
                {l.retry}
              </Button>
            </div>
          ) : published.length === 0 ? (
            <div className="tcc-editorial-state">
              <h3>{activity ? l.noActivities : l.noAnnouncements}</h3>
              <p>{activity ? l.activitiesLater : l.announcementsLater}</p>
            </div>
          ) : visible.length === 0 ? (
            <div className="tcc-editorial-state">
              <p>{copy("No matching results.", "ကိုက်ညီသော ရလဒ် မရှိပါ။")}</p>
              <Button variant="outline" onClick={() => setSearch("")}>
                {copy("Clear search", "ရှာဖွေမှု ရှင်းရန်")}
              </Button>
            </div>
          ) : (
            <>
              {showFeatured ? (
                <ContentCarousel items={visible} kind={kind}>
                  {(ordered) => (
                    <>
                      <Story
                        key={ordered[0].id}
                        item={ordered[0]}
                        kind={kind}
                        featured
                      />
                      {ordered.length > 1 && (
                        <div className="tcc-editorial-items tcc-editorial-grid">
                          {ordered.slice(1).map((item) => (
                            <Story key={item.id} item={item} kind={kind} />
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </ContentCarousel>
              ) : (
                <div className={`tcc-editorial-items tcc-editorial-${view}`}>
                  {visible.map((item) => (
                    <Story key={item.id} item={item} kind={kind} />
                  ))}
                </div>
              )}
            </>
          )}
          {paging && !loading && !failed && paging.total > 0 && (
            <div className="tcc-editorial-pagination">
              <p>
                {(paging.total === 1
                  ? l.announcementCountOne
                  : l.announcementCount
                ).replace(
                  "{count}",
                  new Intl.NumberFormat(locale).format(paging.total),
                )}
              </p>
              <div>
                <Button
                  variant="outline"
                  disabled={!paging.hasPrevious || paging.fetching}
                  onClick={paging.previous}
                >
                  {l.previous}
                </Button>
                <Button
                  variant="outline"
                  disabled={!paging.hasNext || paging.fetching}
                  onClick={paging.next}
                >
                  {l.next}
                </Button>
              </div>
            </div>
          )}
        </section>
        <Sidebar kind={kind} />
      </div>
    </div>
  );
}
