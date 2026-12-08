import { LanguageSelector } from "@/components/ui/LanguageSelector";
import { useSharedLabels } from "@/i18n/sharedLabels";
import type { ReactNode } from "react";
import { Church, ShieldCheck } from "lucide-react";

interface AuthLayoutProps {
  children: ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  const { labels: l } = useSharedLabels();
  return (
    <main className="min-h-screen bg-ivory">
      <div className="grid min-h-screen lg:grid-cols-2">
        <section className="flex flex-col justify-between bg-primary-dark p-8 text-white lg:p-12">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10">
              <Church size={25} />
            </div>

            <div>
              <h1 className="font-semibold tracking-wide">{l.churchName}</h1>
              <p className="text-xs text-white/65">{l.communityManagement}</p>
            </div>
          </div>

          <div className="my-12 max-w-lg">
            <p className="mb-4 text-sm font-medium uppercase tracking-[0.2em] text-gold">
              {l.faithFellowship}
            </p>

            <h2 className="text-4xl font-semibold leading-tight lg:text-5xl">
              {l.authHeading}
            </h2>

            <p className="mt-6 max-w-md leading-7 text-white/70">
              {l.authDescription}
            </p>
          </div>

          <div className="flex items-center gap-2 text-sm text-white/60">
            <ShieldCheck size={17} />
            <span>{l.secureAccess}</span>
          </div>
        </section>

        <section className="flex items-center justify-center px-6 py-12 lg:px-12">
          <div className="w-full max-w-md">
            <div className="mb-6 flex justify-end">
              <LanguageSelector />
            </div>
            {children}
          </div>
        </section>
      </div>
    </main>
  );
}
