import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { ContentItem } from "@/features/activities/types/content.types";
import { useLanguage } from "@/i18n/useLanguage";
import "@/styles/city-church-interactions.css";

type Kind = "activities" | "announcements";
const INTERVAL = 7000;

function useMedia(query: string) {
  const [matches, setMatches] = useState(
    () => window.matchMedia?.(query).matches ?? false,
  );
  useEffect(() => {
    const media = window.matchMedia?.(query);
    if (!media) return;
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener?.("change", update);
    return () => media.removeEventListener?.("change", update);
  }, [query]);
  return matches;
}

export function ContentCarousel({
  items,
  kind,
  responsive = false,
  children,
}: {
  items: ContentItem[];
  kind: Kind;
  responsive?: boolean;
  children: (ordered: ContentItem[], capacity: number) => ReactNode;
}) {
  const { language } = useLanguage();
  const copy = (en: string, my: string) => (language === "my" ? my : en);
  const narrow = useMedia("(max-width: 640px)");
  const tablet = useMedia("(max-width: 900px)");
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(() => !document.hidden);
  const helpId = useId();
  const regionRef = useRef<HTMLElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const count = items.length;
  const current = count ? index % count : 0;
  const capacity = responsive
    ? narrow
      ? 1
      : kind === "activities" || tablet
        ? 2
        : 3
    : count;
  const ordered = [...items.slice(current), ...items.slice(0, current)];
  const rotating =
    count > 1 && !paused && !reduced && !hover && !focused && visible;
  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  useEffect(() => {
    if (!rotating) return;
    const timer = window.setInterval(
      () => setIndex((value) => (value + 1) % count),
      INTERVAL,
    );
    return () => window.clearInterval(timer);
  }, [rotating, count]);
  // Observe interaction without assigning interactive semantics to the region.
  useEffect(() => {
    const region = regionRef.current;
    if (!region || count <= 1) return;
    const enter = () => setHover(true);
    const leave = () => setHover(false);
    const focusIn = () => setFocused(true);
    const focusOut = (event: FocusEvent) => {
      if (
        !(event.relatedTarget instanceof Node) ||
        !region.contains(event.relatedTarget)
      ) {
        setFocused(false);
      }
    };
    region.addEventListener("mouseenter", enter);
    region.addEventListener("mouseleave", leave);
    region.addEventListener("focusin", focusIn);
    region.addEventListener("focusout", focusOut);
    return () => {
      region.removeEventListener("mouseenter", enter);
      region.removeEventListener("mouseleave", leave);
      region.removeEventListener("focusin", focusIn);
      region.removeEventListener("focusout", focusOut);
    };
  }, [count]);
  function choose(next: number) {
    setPaused(true);
    setIndex((next + count) % count);
  }
  if (!count) return null;
  if (count === 1) return <>{children(ordered, capacity)}</>;
  return (
    <section
      className="tcc-content-slider"
      aria-label={
        kind === "activities"
          ? copy("Activity slides", "လှုပ်ရှားမှု ဆလိုက်များ")
          : copy("Announcement slides", "ကြေညာချက် ဆလိုက်များ")
      }
      aria-describedby={helpId}
      ref={regionRef}
    >
      <div
        className="tcc-slide-content"
        key={items[current].id}
        onTouchStart={(event) => {
          const point = event.touches[0];
          touch.current =
            event.touches.length === 1 && point
              ? { x: point.clientX, y: point.clientY }
              : null;
        }}
        onTouchCancel={() => {
          touch.current = null;
        }}
        onTouchEnd={(event) => {
          const start = touch.current;
          touch.current = null;
          const point = event.changedTouches[0];
          if (!start || !point) return;
          const dx = point.clientX - start.x;
          const dy = point.clientY - start.y;
          if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5)
            choose(current + (dx < 0 ? 1 : -1));
        }}
      >
        {children(ordered, capacity)}
      </div>
      <div className="tcc-slide-controls">
        <span id={helpId} className="sr-only">
          {copy(
            "Select a slide to stop automatic rotation.",
            "အလိုအလျောက် ပြောင်းလဲမှုကို ရပ်ရန် ဆလိုက်တစ်ခု ရွေးပါ။",
          )}
        </span>
        {count <= 9 ? (
          <div className="tcc-slide-pills">
            {items.map((item, position) => (
              <button
                key={item.id}
                type="button"
                className="tcc-slide-pill"
                aria-label={`${copy("Show", "ပြသရန်")}: ${item.title}`}
                aria-pressed={position === current}
                onClick={() => choose(position)}
              >
                <span aria-hidden="true" />
              </button>
            ))}
          </div>
        ) : (
          <select
            aria-label={copy("Choose slide", "ဆလိုက် ရွေးရန်")}
            value={current}
            onChange={(event) => choose(Number(event.target.value))}
          >
            {items.map((item, position) => (
              <option key={item.id} value={position}>
                {item.title}
              </option>
            ))}
          </select>
        )}
        <span
          className="tcc-slide-count"
          aria-live={rotating ? "off" : "polite"}
        >
          {current + 1} / {count}
        </span>
      </div>
    </section>
  );
}
