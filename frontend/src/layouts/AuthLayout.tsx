import { ArrowLeft, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { LanguageSelector } from "@/components/ui/LanguageSelector";
import { useSharedLabels } from "@/i18n/sharedLabels";
import { useLanguage } from "@/i18n/useLanguage";
import "@/styles/city-church-auth.css";

interface AuthLayoutProps {
  children: ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  const { labels: l } = useSharedLabels();
  const { language } = useLanguage();
  const copy = (en: string, my: string) => (language === "my" ? my : en);

  return (
    <main className="tcc-auth">
      <div className="tcc-auth-grid">
        <section className="tcc-auth-brand" aria-labelledby="tcc-auth-story">
          <img
            className="tcc-auth-landscape"
            src={`${import.meta.env.BASE_URL}tcc/landscape.jpg`}
            alt=""
            aria-hidden="true"
          />
          <div className="tcc-auth-brand-inner">
            <Link to="/" className="tcc-auth-identity">
              <img
                src={`${import.meta.env.BASE_URL}tcc/logo.jpg`}
                alt=""
                width={64}
                height={64}
              />
              <div>
                <span>{l.churchName}</span>
                <small>{l.communityManagement}</small>
              </div>
            </Link>
            <div className="tcc-auth-story">
              <p className="tcc-auth-kicker">{l.faithFellowship}</p>
              <p id="tcc-auth-story" className="tcc-auth-headline">
                {copy("One Church.", "အသင်းတော်တစ်ခု။")}{" "}
                <span>{copy("Three Communities.", "နေရာသုံးခု။")}</span>{" "}
                <span>{copy("One Family.", "မိသားစုတစ်ခု။")}</span>
              </p>
              <p>{l.authHeading}</p>
              <p className="tcc-auth-description">{l.authDescription}</p>
            </div>
            <div className="tcc-auth-meta">
              <span>{copy("Est. 2017", "၂၀၁၇ ခုနှစ်တွင် စတင်ခဲ့သည်")}</span>
              <span>
                {copy(
                  "Taunggyi · Pinpet · Ban Yin",
                  "တောင်ကြီး · Pinpet · Ban Yin",
                )}
              </span>
            </div>
          </div>
        </section>
        <section className="tcc-auth-panel">
          <div className="tcc-auth-toolbar">
            <Link to="/" className="tcc-auth-back">
              <ArrowLeft size={18} aria-hidden="true" />
              {copy("Return to church website", "အသင်းတော်ဝက်ဘ်ဆိုက်သို့ ပြန်ရန်")}
            </Link>
            <LanguageSelector />
          </div>
          <div className="tcc-auth-content">
            <div className="tcc-auth-form">{children}</div>
            <p className="tcc-auth-secure">
              <ShieldCheck size={18} aria-hidden="true" />
              <span>{l.secureAccess}</span>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
