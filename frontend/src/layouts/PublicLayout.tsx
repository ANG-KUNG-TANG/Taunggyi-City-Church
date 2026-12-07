import { useState } from "react";
import { Link, Outlet } from "react-router-dom";
import { Church, Menu, X } from "lucide-react";

import { LanguageSelector } from "@/components/ui/LanguageSelector";
import { useLanguage } from "@/i18n/useLanguage";

import { usePublicChurchInformation } from "@/features/churchInfo/hooks/useChurchInfo";
import {
  getValidSocialLinks,
  getValidWebsite,
} from "@/features/churchInfo/utils/churchInfo.utils";

const CURRENT_YEAR = 2026;

export function PublicLayout() {
  const { translations: t } = useLanguage();

  const navigation = [
    { label: t.public.home, href: "/" },
    { label: t.public.aboutUs, href: "/#about" },
    { label: t.public.events, href: "/#events" },
    { label: t.common.activities, href: "/public/activities" },
    { label: t.public.contact, href: "/#contact" },
    { label: t.common.announcements, href: "/public/announcements" },
  ];
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { data: publishedData, isError } = usePublicChurchInformation();

  const data = isError ? undefined : publishedData;

  const churchName = data?.church_name || t.common.appName;
  const socialLinks = getValidSocialLinks(data?.social_links);
  const website = data?.website ? getValidWebsite(data.website) : null;

  function closeMenu() {
    setMobileMenuOpen(false);
  }

  return (
    <div className="min-h-screen bg-ivory">
      <header className="sticky top-0 z-40 border-b border-border bg-ivory/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 py-4 lg:px-8">
          <Link
            to="/"
            onClick={closeMenu}
            className="flex min-w-0 items-center gap-3"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-white">
              <Church size={25} />
            </div>

            <div>
              <span className="block font-semibold tracking-wide text-primary-dark">
                {churchName.toUpperCase()}
              </span>
              <span className="text-xs text-text-secondary">
                {t.public.churchSubtitle}
              </span>
            </div>
          </Link>

          <nav
            aria-label={t.public.mainNavigation}
            className="hidden items-center gap-4 xl:flex"
          >
            {navigation.map((item) => (
              <Link
                key={item.href}
                to={item.href}
                className="text-sm font-medium text-text-secondary transition hover:text-primary"
              >
                {item.label}
              </Link>
            ))}

            <div className="group relative">
              <button
                type="button"
                className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark"
              >
                {t.public.login}
              </button>

              <div className="invisible absolute right-0 top-full w-64 translate-y-2 pt-3 opacity-0 transition group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100">
                <div className="rounded-xl border border-border bg-white p-3 shadow-xl">
                  <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-text-secondary">
                    {t.public.login}
                  </p>

                  <Link
                    to="/login"
                    className="block rounded-lg px-3 py-3 text-sm font-medium text-primary-dark hover:bg-sage"
                  >
                    {t.public.login}
                    <span className="mt-1 block text-xs font-normal text-text-secondary">
                      {t.public.staffLoginDescription}
                    </span>
                  </Link>
                </div>
              </div>
            </div>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <LanguageSelector />

            <button
              type="button"
              aria-label={
                mobileMenuOpen ? t.public.closeMenu : t.public.openMenu
              }
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="rounded-lg p-2 text-primary xl:hidden"
            >
              {mobileMenuOpen ? <X size={25} /> : <Menu size={25} />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            id="mobile-navigation"
            aria-label={t.public.mobileNavigation}
            className="border-t border-border bg-white px-5 py-4 xl:hidden"
          >
            <div className="flex flex-col gap-1">
              {navigation.map((item) => (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={closeMenu}
                  className="rounded-lg px-3 py-3 text-sm font-medium text-text-primary hover:bg-sage"
                >
                  {item.label}
                </Link>
              ))}

              <Link
                to="/login"
                onClick={closeMenu}
                className="mt-2 rounded-lg bg-primary px-3 py-3 text-center text-sm font-semibold text-white"
              >
                {t.public.login}
              </Link>
            </div>
          </nav>
        )}
      </header>

      <main>
        <Outlet />
      </main>

      <footer className="bg-primary-dark px-5 py-12 text-white lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-8 md:grid-cols-2">
          <div>
            <div className="mb-3 flex items-center gap-3">
              <Church size={26} className="text-gold" />
              <span className="font-semibold tracking-wide">{churchName}</span>
            </div>

            <p className="max-w-md text-sm leading-7 text-white/65">
              {data?.description || t.public.defaultDescription}
            </p>
          </div>

          <div className="space-y-3 md:text-right">
            <p className="font-semibold">{t.public.connectWithUs}</p>

            {data?.address && (
              <p className="text-sm text-white/70">{data.address}</p>
            )}

            {data?.phone && (
              <p>
                <a
                  href={`tel:${data.phone}`}
                  className="text-sm text-white/70 hover:text-gold"
                >
                  {data.phone}
                </a>
              </p>
            )}

            {data?.email && (
              <p>
                <a
                  href={`mailto:${data.email}`}
                  className="text-sm text-white/70 hover:text-gold"
                >
                  {data.email}
                </a>
              </p>
            )}

            {website && (
              <p>
                <a
                  href={website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="break-all text-sm text-white/70 hover:text-gold"
                >
                  {t.public.visitWebsite}
                </a>
              </p>
            )}

            {socialLinks.length > 0 && (
              <div className="flex flex-wrap gap-3 md:justify-end">
                {socialLinks.map((social, index) => (
                  <a
                    key={`${social.platform}-${index}`}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-white/70 hover:text-gold"
                  >
                    {social.platform}
                  </a>
                ))}
              </div>
            )}

            <Link
              to="/login"
              className="inline-block text-sm text-white/70 hover:text-gold"
            >
              {t.public.login}
            </Link>
          </div>
        </div>

        <div className="mx-auto mt-10 max-w-7xl border-t border-white/15 pt-5 text-xs text-white/50">
          © {CURRENT_YEAR} {churchName}. {t.public.allRightsReserved}{" "}
        </div>
      </footer>
    </div>
  );
}
