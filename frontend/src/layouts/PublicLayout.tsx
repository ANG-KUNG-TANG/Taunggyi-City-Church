import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { LanguageSelector } from "@/components/ui/LanguageSelector";
import { useLanguage } from "@/i18n/useLanguage";
import { usePublicChurchInformation } from "@/features/churchInfo/hooks/useChurchInfo";
import {
  getValidSocialLinks,
  getValidWebsite,
} from "@/features/churchInfo/utils/churchInfo.utils";
import "@/styles/city-church.css";

const CURRENT_YEAR = new Date().getFullYear();

export function PublicLayout() {
  const { translations: t, language } = useLanguage();
  const { pathname } = useLocation();
  const copy = (en: string, my: string) => (language === "my" ? my : en);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
        document.getElementById("city-menu-toggle")?.focus();
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [mobileMenuOpen]);
  const { data: publishedData, isError } = usePublicChurchInformation();
  const data = isError ? undefined : publishedData;
  const churchName = data?.church_name || t.common.appName;
  const socialLinks = getValidSocialLinks(data?.social_links);
  const website = data?.website ? getValidWebsite(data.website) : null;
  const logo = `${import.meta.env.BASE_URL}tcc/logo.jpg`;
  const navigation = [
    { label: t.public.aboutUs, href: "/#about" },
    { label: copy("Locations", "ဝတ်ပြုရာနေရာများ"), href: "/#locations" },
    { label: copy("Children & youth", "ကလေးနှင့် လူငယ်"), href: "/#ministries" },
    { label: t.common.activities, href: "/#events" },
    { label: t.common.announcements, href: "/#updates" },
  ];
  const closeMenu = () => setMobileMenuOpen(false);
  return (
    <div className={`tcc-city ${language === "my" ? "my" : ""}`}>
      <a className="skip" href="#main-content">
        {copy("Skip to content", "အကြောင်းအရာသို့ ကျော်ရန်")}
      </a>
      <header className="header">
        <div className="wrap nav">
          <Link
            to="/"
            onClick={closeMenu}
            className="brand"
            aria-label={`${churchName} · ${t.public.home}`}
          >
            <img src={logo} alt="" width={58} height={58} />
            <span>
              <strong>{churchName.toUpperCase()}</strong>
              <small>
                {copy("Faith · Hope · Family", "ယုံကြည်ခြင်း · မျှော်လင့်ခြင်း · မိသားစု")}
              </small>
            </span>
          </Link>
          <nav
            id="city-navigation"
            aria-label={
              mobileMenuOpen
                ? t.public.mobileNavigation
                : t.public.mainNavigation
            }
            className={`links ${mobileMenuOpen ? "open" : ""}`}
          >
            {navigation.map((item) => (
              <Link key={item.href} to={item.href} onClick={closeMenu}>
                {item.label}
              </Link>
            ))}
            <Link className="mobile-visit" to="/#contact" onClick={closeMenu}>
              {copy("Plan a visit", "လာရောက်ရန်")}
            </Link>
          </nav>
          <div className="controls">
            <LanguageSelector />
            <Link className="btn teal visit-nav" to="/#contact">
              {copy("Plan a visit", "လာရောက်ရန်")} ↗
            </Link>
            <button
              type="button"
              id="city-menu-toggle"
              className="menu"
              aria-label={
                mobileMenuOpen ? t.public.closeMenu : t.public.openMenu
              }
              aria-expanded={mobileMenuOpen}
              aria-controls="city-navigation"
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </header>
      <main id="main-content" tabIndex={-1}>
        <Outlet context={data} />
      </main>
      <footer className="footer">
        <div className="wrap">
          <div className="footer-grid">
            <Link to="/" className="brand">
              <img src={logo} alt="" width={44} height={44} />
              <span>
                <strong>
                  <span>{churchName}</span>
                </strong>
                <small>
                  {copy(
                    "Faith · Hope · Family",
                    "ယုံကြည်ခြင်း · မျှော်လင့်ခြင်း · မိသားစု",
                  )}
                </small>
              </span>
            </Link>
            {pathname === "/" && (
              <nav
                className="home-footer-nav"
                aria-label={copy("Footer navigation", "အောက်ခြေ လမ်းညွှန်ချက်များ")}
              >
                {navigation.map((item) => (
                  <Link key={item.href} to={item.href}>
                    {item.label}
                  </Link>
                ))}
              </nav>
            )}
            <div className="footer-links">
              <Link to="/#home">{copy("Back to top", "အပေါ်သို့")} ↑</Link>
              <Link to="/login">{copy("Staff login", "ဝန်ထမ်း ဝင်ရောက်ရန်")}</Link>
            </div>
          </div>
          <p className="footer-description">
            {data?.description || t.public.defaultDescription}
          </p>
          <p className="footer-contact-heading">{t.public.connectWithUs}</p>
          <div className="footer-contact">
            {data?.address && <span>{data.address}</span>}
            {data?.phone && <a href={`tel:${data.phone}`}>{data.phone}</a>}
            {data?.email && <a href={`mailto:${data.email}`}>{data.email}</a>}
            {website && (
              <a href={website} target="_blank" rel="noopener noreferrer">
                {t.public.visitWebsite}
              </a>
            )}
            {socialLinks.map((social, index) => (
              <a
                key={`${social.platform}-${index}`}
                href={social.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {social.platform}
              </a>
            ))}
          </div>
          <p className="note">
            © {CURRENT_YEAR} {churchName}. {t.public.allRightsReserved}
          </p>
        </div>
      </footer>
    </div>
  );
}
