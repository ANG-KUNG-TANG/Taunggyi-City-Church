import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { usePublicChurchInformation } from "@/features/churchInfo/hooks/useChurchInfo";
import {
  getValidServiceTimes,
  getValidSocialLinks,
  getValidWebsite,
} from "@/features/churchInfo/utils/churchInfo.utils";
import { useSharedLabels, interpolateShared } from "@/i18n/sharedLabels";
import { useLanguage } from "@/i18n/useLanguage";
import { PublishedFeed } from "@/features/publicSite/PublishedFeed";
import { MapPin, Phone, Mail, Globe, Link2 } from "lucide-react";
import "@/styles/city-church-home-refinement.css";

export function HomePage() {
  const { labels: l } = useSharedLabels();
  const { language } = useLanguage();
  const copy = (en: string, my: string) => (language === "my" ? my : en);
  const churchQuery = usePublicChurchInformation();
  const data = churchQuery.isError ? undefined : churchQuery.data;
  const serviceTimes = getValidServiceTimes(data?.service_times);
  const socialLinks = getValidSocialLinks(data?.social_links);
  const website = data?.website ? getValidWebsite(data.website) : null;
  const churchName = data?.church_name || l.churchName;
  const description = data?.description?.trim();
  const { hash } = useLocation();
  useEffect(() => {
    const target = document.getElementById(hash ? hash.slice(1) : "home");
    if (target && typeof target.scrollIntoView === "function") {
      target.scrollIntoView({
        behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)")
          ?.matches
          ? "auto"
          : "smooth",
        block: "start",
      });
    }
  }, [hash]);
  return (
    <div className="tcc-home" id="home">
      <section className="hero">
        <div className="wrap">
          <div className="kicker">
            {interpolateShared(l.welcomeChurch, "churchName", churchName)}
          </div>
          <h1
            id="city-hero-heading"
            aria-label={copy(
              "Faith. Hope. Community.",
              "ယုံကြည်ခြင်း။ မျှော်လင့်ခြင်း။ အသိုင်းအဝိုင်း။",
            )}
          >
            <span style={{ color: "white" }}>
              {copy("Faith.", "ယုံကြည်ခြင်း။")}
            </span>{" "}
            <span style={{ color: "white" }}>
              {copy("Hope.", "မျှော်လင့်ခြင်း။")}
            </span>
            <br />
            <span>{copy("Community.", "အသိုင်းအဝိုင်း။")}</span>
          </h1>
          <p>
            {description ||
              copy(
                "One church family across three communities, growing together in Christ. Rooted in a ministry with children, welcoming every generation.",
                "ခရစ်တော်၌ အတူတကွ ကြီးထွားနေသော နေရာသုံးခုမှ အသင်းတော်မိသားစုတစ်ခု။ ကလေးသာသနာမှ စတင်ခဲ့ပြီး မျိုးဆက်တိုင်းကို ကြိုဆိုပါသည်။",
              )}
          </p>
          {churchQuery.isError && (
            <output className="block">{l.churchInfoError}</output>
          )}
          <div className="actions">
            <a className="btn primary" href="#locations">
              {copy("Find your gathering →", "ဝတ်ပြုရာနေရာ ရှာရန် →")}
            </a>
            <a className="btn outline" href="#about">
              {copy("Our story", "ကျွန်ုပ်တို့အကြောင်း")}
            </a>
          </div>
        </div>
        <div className="hero-note">
          {copy("Taunggyi · Shan State · Myanmar", "တောင်ကြီး၊ ရှမ်းပြည်နယ်၊ မြန်မာ")}
        </div>
      </section>
      <section
        aria-label={copy("Visitor information", "လာရောက်သူများအတွက် အချက်အလက်")}
        className="visit-strip"
      >
        <div className="wrap visit-grid">
          <div className="visit-cell">
            <span className="num">{"01"}</span>
            <div>
              <strong>{copy("Sunday worship", "တနင်္ဂနွေ ဝတ်ပြုခြင်း")}</strong>
              <small>
                {copy(
                  "Every Sunday · local gatherings",
                  "တနင်္ဂနွေနေ့တိုင်း · သက်ဆိုင်ရာနေရာတွင် ဝတ်ပြုခြင်း",
                )}
              </small>
            </div>
          </div>
          <div className="visit-cell">
            <span className="num">{"02"}</span>
            <div>
              <strong>
                {copy("One church, three communities", "အသင်းတော်တစ်ခု၊ နေရာသုံးခု")}
              </strong>
              <small>
                {copy(
                  "Taunggyi · Pinpet · Ban Yin",
                  "တောင်ကြီး · Pinpet · Ban Yin",
                )}
              </small>
            </div>
          </div>
          <div className="visit-cell">
            <span className="num">{"03"}</span>
            <div>
              <strong>{copy("Monthly Communion", "လစဉ် ပွဲတော်မင်္ဂလာ")}</strong>
              <small>{copy("First week of each month", "လစဉ် ပထမပတ်")}</small>
            </div>
          </div>
        </div>
      </section>
      <section className="section" id="about">
        <div className="wrap story-grid">
          <div>
            <div className="kicker">
              {copy("Our story", "ကျွန်ုပ်တို့၏ အကြောင်းအရာ")}
            </div>
            <h2>
              {copy(
                "From four homes. One church family.",
                "ကလေးဂေဟာလေးခုမှ အသင်းတော်မိသားစုတစ်ခုသို့။",
              )}
            </h2>
            <p>
              {copy(
                "Taunggyi City Church began in the first week of January 2017 at Acts Mission, when four orphanage communities came together to worship.",
                "တောင်ကြီးမြို့ အသင်းတော်ကို ၂၀၁၇ ခုနှစ် ဇန်နဝါရီလ ပထမပတ်တွင် Acts Mission ၌ ကလေးဂေဟာလေးခု အတူတကွ ဝတ်ပြုခြင်းဖြင့် စတင်ခဲ့ပါသည်။",
              )}
            </p>
            <p>
              {copy(
                "Children and young people remain at the heart of our mission. Today, we worship as one church family across Taunggyi, Pinpet and Ban Yin, welcoming children, youth and adults.",
                "ကလေးများနှင့် လူငယ်များသည် ကျွန်ုပ်တို့၏ သာသနာလုပ်ငန်းတွင် အဓိကနေရာမှ ပါဝင်နေဆဲဖြစ်ပါသည်။ ယနေ့တွင် တောင်ကြီး၊ Pinpet နှင့် Ban Yin တို့၌ အသင်းတော်မိသားစုတစ်ခုအဖြစ် အတူဝတ်ပြုကြပြီး ကလေးများ၊ လူငယ်များနှင့် လူကြီးများကို ကြိုဆိုပါသည်။",
              )}
            </p>
            {description && <p>{description}</p>}
            <div className="actions">
              <a className="btn teal" href="#ministries">
                {copy("Explore our ministries →", "အမှုတော်လုပ်ငန်းများကို ကြည့်ရန် →")}
              </a>
            </div>
          </div>
          <div>
            <div className="logo-panel">
              <img
                alt={copy(
                  "Original Taunggyi City Church logo",
                  "တောင်ကြီးမြို့ အသင်းတော် မူရင်းအမှတ်တံဆိပ်",
                )}
                src={`${import.meta.env.BASE_URL}tcc/logo.jpg`}
              />
            </div>
            <p className="caption">
              {copy(
                "Original TCC logo · Faith, love and family",
                "မူရင်း TCC အမှတ်တံဆိပ် • သင်္ကေတများ — ယုံကြည်ခြင်း၊ မေတ္တာနှင့် မိသားစု",
              )}
            </p>
          </div>
        </div>
      </section>
      <section className="section locations" id="locations">
        <div className="wrap">
          <div className="section-head">
            <div>
              <div className="kicker">
                {copy("Our worship communities", "ကျွန်ုပ်တို့၏ ဝတ်ပြုရာနေရာများ")}
              </div>
              <h2>
                {copy("One church. Three communities.", "အသင်းတော်တစ်ခု။ နေရာသုံးခု။")}
              </h2>
            </div>
            <p>
              {copy(
                "We gather on Sundays in our local communities. Contact the church to confirm each location’s current service time and address.",
                "တနင်္ဂနွေနေ့တိုင်း သက်ဆိုင်ရာနေရာများ၌ ဝတ်ပြုကြပါသည်။ ဝတ်ပြုချိန်နှင့် လိပ်စာအသေးစိတ်အတွက် အသင်းတော်သို့ ဆက်သွယ်ပါ။",
              )}
            </p>
          </div>
          <div className="cards zone-cards">
            <article className="zone-card">
              <span className="zone-number">{"01"}</span>
              <div className="tag">
                {copy("Worship community", "ဝတ်ပြုရာနေရာ")}
              </div>
              <h3>{"Taunggyi"}</h3>
              <p>{copy("Sunday worship", "တနင်္ဂနွေ ဝတ်ပြုခြင်း")}</p>
              <a
                className="zone-link taunggyi-map-link"
                href="https://maps.app.goo.gl/wgjjGQNzdUxXhaHq8"
                target="_blank"
                rel="noopener noreferrer"
              >
                {copy("Get directions ↗", "လမ်းညွှန်ကြည့်ရန် ↗")}
              </a>
            </article>
            <article className="zone-card">
              <span className="zone-number">{"02"}</span>
              <div className="tag">
                {copy("Worship community", "ဝတ်ပြုရာနေရာ")}
              </div>
              <h3>{"Pinpet"}</h3>
              <p>{copy("Sunday worship", "တနင်္ဂနွေ ဝတ်ပြုခြင်း")}</p>
              <a className="zone-link" href="#contact">
                {copy("Contact the church →", "အသင်းတော်သို့ ဆက်သွယ်ရန် →")}
              </a>
            </article>
            <article className="zone-card">
              <span className="zone-number">{"03"}</span>
              <div className="tag">
                {copy("Worship community", "ဝတ်ပြုရာနေရာ")}
              </div>
              <h3>{"Ban Yin"}</h3>
              <p>{copy("Sunday worship", "တနင်္ဂနွေ ဝတ်ပြုခြင်း")}</p>
              <a className="zone-link" href="#contact">
                {copy("Contact the church →", "အသင်းတော်သို့ ဆက်သွယ်ရန် →")}
              </a>
            </article>
          </div>
          <div className="communion">
            <span aria-hidden="true" className="communion-icon">
              {"✝"}
            </span>
            <div>
              <strong>
                {copy(
                  "Communion · First week of every month",
                  "လစဉ် ပထမပတ်တွင် ပွဲတော်မင်္ဂလာ",
                )}
              </strong>
              <p>
                {copy(
                  "Check church announcements for gathering details.",
                  "ကျင်းပမည့် နေရာနှင့် အချိန်အသေးစိတ်ကို အသင်းတော်၏ ထုတ်ပြန်ချက်များမှ သိရှိနိုင်ပါသည်။",
                )}
              </p>
            </div>
            <a className="btn outline" href="#updates">
              {copy("Church updates", "ကြေညာချက်များ")}
            </a>
          </div>
          {serviceTimes.length > 0 && (
            <div className="service-grid-wrap">
              <h3 className="service-heading">{l.serviceTimes}</h3>
              <div className="service-grid">
                {serviceTimes.map((service, index) => (
                  <article key={`${service.day}-${service.time}-${index}`}>
                    <strong>{service.day}</strong>
                    <p>{service.time}</p>
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
      <section className="section ministry" id="ministries">
        <div className="wrap">
          <div className="section-head">
            <div>
              <div className="kicker">
                {copy("Children & family", "ကလေးများနှင့် မိသားစု")}
              </div>
              <h2>
                {copy("Children at the heart.", "ကလေးများကို ဦးစားပေးသော သာသနာ။")}
              </h2>
            </div>
            <p>
              {copy(
                "Our children and youth take part in worship, creative activities, camps and celebrations. Every generation has a place in our church family.",
                "ကလေးများနှင့် လူငယ်များသည် ဝတ်ပြုခြင်း၊ ဖန်တီးမှုဆိုင်ရာ လှုပ်ရှားမှုများ၊ စခန်းသွင်းအစီအစဉ်များနှင့် ပွဲလမ်းသဘင်များတွင် ပါဝင်ကြပါသည်။ မျိုးဆက်တိုင်းအတွက် အသင်းတော်မိသားစုတွင် နေရာရှိပါသည်။",
              )}
            </p>
          </div>
          <div className="cards">
            <article className="feature">
              <div className="symbol">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 6c-3-3-7-3-10-2v15c3-1 7-1 10 2 3-3 7-3 10-2V4c-3-1-7-1-10 2zM12 6v15" />
                </svg>
              </div>
              <h3>{copy("Worship & faith", "ဝတ်ပြုခြင်းနှင့် ယုံကြည်ခြင်း")}</h3>
              <p>
                {copy(
                  "Children and young people join in worship alongside the church family.",
                  "ကလေးများနှင့် လူငယ်များသည် အသင်းတော်မိသားစုနှင့်အတူ ဝတ်ပြုခြင်းတွင် ပါဝင်ကြပါသည်။",
                )}
              </p>
            </article>
            <article className="feature">
              <div
                className="symbol"
                style={{ background: "#fae9c8", color: "#93651f" }}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z" />
                </svg>
              </div>
              <h3>
                {copy("Camps & activities", "စခန်းသွင်းအစီအစဉ်များနှင့် လှုပ်ရှားမှုများ")}
              </h3>
              <p>
                {copy(
                  "Children’s camps and special activities throughout the year create space for friendship and growth.",
                  "တစ်နှစ်တာအတွင်း ကလေးစခန်းများနှင့် အထူးလှုပ်ရှားမှုများက မိတ်သဟာယဖွဲ့၍ ကြီးထွားနိုင်ရန် အခွင့်အလမ်းပေးပါသည်။",
                )}
              </p>
            </article>
            <article className="feature">
              <div
                className="symbol"
                style={{ background: "#f7e2dc", color: "#aa4d3b" }}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20.8 8.6c0 5.5-8.8 11.4-8.8 11.4S3.2 14.1 3.2 8.6A4.6 4.6 0 0 1 12 6.2a4.6 4.6 0 0 1 8.8 2.4z" />
                </svg>
              </div>
              <h3>{copy("One church family", "အသင်းတော်မိသားစုတစ်ခု")}</h3>
              <p>
                {copy(
                  "Sharing faith, fellowship and care across our three communities.",
                  "နေရာသုံးခုမှ အသိုင်းအဝိုင်းများအကြား ယုံကြည်ခြင်း၊ မိတ်သဟာယနှင့် စောင့်ရှောက်မှုကို မျှဝေကြပါသည်။",
                )}
              </p>
            </article>
          </div>
        </div>
      </section>
      <section className="section home-events" id="events">
        <div className="wrap">
          <div className="section-head">
            <div>
              <div className="kicker">
                {copy("Life at TCC", "အသင်းတော်၏ လှုပ်ရှားမှုများ")}
              </div>
              <h2>{copy("Life together.", "အတူတကွ အသက်ရှင်ခြင်း။")}</h2>
            </div>
            <p>
              {copy(
                "Sunday worship, Communion, children’s camps and special celebrations are part of life at TCC.",
                "တနင်္ဂနွေ ဝတ်ပြုခြင်း၊ ပွဲတော်မင်္ဂလာ၊ ကလေးစခန်းများနှင့် အထူးပွဲများသည် TCC အသင်းတော်၏ လှုပ်ရှားမှုများ ဖြစ်ပါသည်။",
              )}
            </p>
          </div>
          <PublishedFeed kind="activities" />
        </div>
      </section>
      <section className="section home-updates" id="updates">
        <div className="wrap">
          <div className="home-updates-heading">
            <div className="kicker">{copy("Stay informed", "သတင်းများ")}</div>
            <h2>{copy("Church updates.", "အသင်းတော် ကြေညာချက်များ")}</h2>
            <p>
              {copy(
                "Official announcements, shared by the church.",
                "အသင်းတော်မှ ထုတ်ပြန်ထားသည့် ကြေညာချက်များကိုသာ ပြသမည်။",
              )}
            </p>
          </div>
          <PublishedFeed kind="announcements" />
        </div>
      </section>
      <section className="section contact home-contact" id="contact">
        <div className="wrap contact-grid">
          <div>
            <div className="kicker">
              {copy("You're welcome here", "နွေးထွေးစွာ ကြိုဆိုပါသည်")}
            </div>
            <h2>{copy("Come as you are.", "လာရောက် တွေ့ဆုံကြပါစို့။")}</h2>
            <p>
              {copy(
                "Whether this is your first visit or you're reconnecting with the church, we'd love to hear from you.",
                "ပထမဆုံး လာရောက်သူဖြစ်စေ၊ မိတ်ဆွေဟောင်းဖြစ်စေ ကျွန်ုပ်တို့နှင့် ဆက်သွယ်နိုင်ပါသည်။",
              )}
            </p>
            {serviceTimes.length > 0 && (
              <a className="home-service-note" href="#locations">
                {l.serviceTimes}:{" "}
                {serviceTimes
                  .slice(0, 2)
                  .map((service) => `${service.day} ${service.time}`)
                  .join(" · ")}
              </a>
            )}
          </div>
          <div className="contact-card">
            <h3>{churchName}</h3>
            {data?.address && (
              <div className="contact-group">
                <strong>
                  <MapPin size={15} aria-hidden="true" />
                  {l.address}
                </strong>
                <p>{data.address}</p>
              </div>
            )}
            {data?.phone && (
              <div className="contact-group">
                <strong>
                  <Phone size={15} aria-hidden="true" />
                  {l.phone}
                </strong>
                <p>
                  <a href={`tel:${data.phone}`}>{data.phone}</a>
                </p>
              </div>
            )}
            {data?.email && (
              <div className="contact-group">
                <strong>
                  <Mail size={15} aria-hidden="true" />
                  {l.email}
                </strong>
                <p>
                  <a href={`mailto:${data.email}`}>{data.email}</a>
                </p>
              </div>
            )}
            {website && (
              <div className="contact-group">
                <strong>
                  <Globe size={15} aria-hidden="true" />
                  {l.website}
                </strong>
                <p>
                  <a href={website} target="_blank" rel="noopener noreferrer">
                    {website}
                  </a>
                </p>
              </div>
            )}
            {socialLinks.length > 0 && (
              <div className="contact-group">
                <strong>
                  <Link2 size={15} aria-hidden="true" />
                  {l.followUs}
                </strong>
                {socialLinks.map((social, index) => (
                  <p key={`${social.platform}-${index}`}>
                    <a
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {social.platform}
                    </a>
                  </p>
                ))}
              </div>
            )}
            {!data && (
              <p>
                {copy(
                  "Contact details will appear when published by the church.",
                  "အသင်းတော်မှ ထုတ်ပြန်သည့်အခါ ဆက်သွယ်ရန် အချက်အလက်များကို ပြသပါမည်။",
                )}
              </p>
            )}
            <a className="home-visit-link" href="#locations">
              {copy("Plan your visit", "လာရောက်ရန် စီစဉ်ပါ")}{" "}
              <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
