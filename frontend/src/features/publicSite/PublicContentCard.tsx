import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays } from "lucide-react";
import type { ContentItem } from "@/features/activities/types/content.types";
import { formatPublicDate, useSharedLabels } from "@/i18n/sharedLabels";
import "@/styles/city-church-content.css";

type Props = {
  item: ContentItem;
  kind: "activities" | "announcements";
  homepage?: boolean;
};

function PreviewImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <img
      className="tcc-content-preview"
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

export function PublicContentCard({ item, kind, homepage = false }: Props) {
  const { labels: l, locale } = useSharedLabels();
  const preview = item.media?.find(
    (media) => media.mime_type.startsWith("image/") && Boolean(media.file_url),
  );
  const Heading = homepage ? "h3" : "h2";
  return (
    <article className="tcc-content-card">
      {preview?.file_url && (
        <PreviewImage
          key={preview.file_url}
          src={preview.file_url}
          alt={preview.original_filename || item.title}
        />
      )}
      <div className="tcc-content-card-body">
        <div className="tcc-content-date">
          <CalendarDays size={15} aria-hidden="true" />
          <time dateTime={item.published_at ?? undefined}>
            {formatPublicDate(item.published_at, locale, l.dateUnavailable)}
          </time>
        </div>
        <Heading className="tcc-content-card-title">{item.title}</Heading>
        <p className="tcc-content-summary">{item.body}</p>
        <Link
          className="tcc-content-read"
          to={`/public/${kind}/${item.id}`}
          aria-label={homepage ? `${l.readMore}: ${item.title}` : undefined}
        >
          {l.readMore} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
