import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, HeartHandshake, Users } from "lucide-react";

import { usePublicChurchInformation } from "@/features/churchInfo/hooks/useChurchInfo";
import {
  getValidServiceTimes,
  getValidSocialLinks,
  getValidWebsite,
} from "@/features/churchInfo/utils/churchInfo.utils";

const features = [
  {
    icon: Users,
    title: "Our Community",
    description:
      "Discover the people and relationships that make up our church community.",
    href: "#about",
  },
  {
    icon: CalendarDays,
    title: "Church Events",
    description:
      "Stay connected with church activities and community gatherings.",
    href: "#events",
  },
];

export function HomePage() {
  const { data: publishedData, isError } = usePublicChurchInformation();

  const data = isError ? undefined : publishedData;

  const serviceTimes = getValidServiceTimes(data?.service_times);
  const socialLinks = getValidSocialLinks(data?.social_links);
  const website = data?.website ? getValidWebsite(data.website) : null;

  const churchName = data?.church_name || "Taunggyi City Church";
  const description = data?.description?.trim();

  return (
    <>
      <section className="relative overflow-hidden bg-primary-dark">
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-gold/10 blur-3xl" />
        <div className="absolute -bottom-40 left-1/3 h-96 w-96 rounded-full bg-white/5 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-5 py-24 sm:py-32 lg:px-8 lg:py-40">
          <div className="max-w-3xl">
            <p className="mb-6 text-sm font-semibold uppercase tracking-[0.25em] text-gold">
              Welcome to {churchName}
            </p>

            <h1 className="text-4xl font-semibold leading-tight text-white sm:text-5xl lg:text-6xl">
              A place to belong, grow in faith, and serve together.
            </h1>

            <p className="mt-7 max-w-2xl text-base leading-8 text-white/70 sm:text-lg">
              {description ||
                "We invite you to discover our church community, learn about our activities, and connect with us."}
            </p>

            {isError && (
              <output className="mt-4 block text-sm text-white/60">
                Some church information is temporarily unavailable.
              </output>
            )}
            <div className="mt-10 flex flex-wrap gap-4">
              <a
                href="#about"
                className="inline-flex items-center gap-2 rounded-lg bg-gold px-6 py-3.5 text-sm font-semibold text-primary-dark transition hover:bg-white"
              >
                Discover Our Church
                <ArrowRight size={18} />
              </a>

              <a
                href="#contact"
                className="rounded-lg border border-white/30 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Get in Touch
              </a>
            </div>
          </div>
        </div>
      </section>

      <section id="about" className="scroll-mt-24 px-5 py-20 lg:px-8 lg:py-28">
        <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-primary">
              About Our Church
            </p>

            <h2 className="mt-4 text-3xl font-semibold leading-tight text-primary-dark sm:text-4xl">
              Growing together as one community.
            </h2>

            <p className="mt-6 leading-8 text-text-secondary">
              {description ||
                `${churchName} welcomes you to learn more about our church, our community, and the opportunities to connect with one another.`}
            </p>
          </div>

          <div className="flex min-h-72 items-center justify-center rounded-3xl border border-primary/10 bg-sage p-10">
            <div className="max-w-sm text-center">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-primary text-white">
                <HeartHandshake size={42} />
              </div>

              <h3 className="mt-6 text-xl font-semibold text-primary-dark">
                Faith. Fellowship. Service.
              </h3>

              <p className="mt-3 text-sm leading-7 text-text-secondary">
                United through community and a shared commitment to serving one
                another.
              </p>
            </div>
          </div>
        </div>
      </section>

      {serviceTimes.length > 0 && (
        <section className="border-t border-border px-5 py-16 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <p className="text-sm font-semibold uppercase tracking-widest text-primary">
              Worship
            </p>

            <h2 className="mt-3 text-3xl font-semibold text-primary-dark">
              Service Times
            </h2>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {serviceTimes.map((service, index) => (
                <div
                  key={`${service.day}-${service.time}-${index}`}
                  className="rounded-xl border border-border bg-white p-6"
                >
                  <p className="font-semibold text-primary-dark">
                    {service.day}
                  </p>
                  <p className="mt-2 text-sm text-text-secondary">
                    {service.time}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
      <section
        id="features"
        className="scroll-mt-24 border-t border-border bg-sage px-5 py-20 lg:px-8 lg:py-28"
      >
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-widest text-primary">
              Explore
            </p>

            <h2 className="mt-3 text-3xl font-semibold text-primary-dark sm:text-4xl">
              Discover our church community
            </h2>

            <p className="mt-4 leading-7 text-text-secondary">
              Find out more about the different aspects of church life.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {features.map((feature) => {
              const Icon = feature.icon;

              return (
                <a
                  key={feature.title}
                  href={feature.href}
                  className="group rounded-2xl border border-border bg-white p-7 transition hover:-translate-y-1 hover:shadow-lg"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-light text-primary">
                    <Icon size={25} />
                  </div>

                  <h3 className="mt-6 text-xl font-semibold text-primary-dark">
                    {feature.title}
                  </h3>

                  <p className="mt-3 text-sm leading-7 text-text-secondary">
                    {feature.description}
                  </p>

                  <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-primary">
                    Learn more
                    <ArrowRight
                      size={16}
                      className="transition group-hover:translate-x-1"
                    />
                  </span>
                </a>
              );
            })}
          </div>
        </div>
      </section>

      <section id="events" className="scroll-mt-24 px-5 py-20 lg:px-8">
        <div className="mx-auto max-w-7xl rounded-3xl bg-primary-dark px-8 py-12 text-center sm:px-14 sm:py-16">
          <CalendarDays className="mx-auto text-gold" size={36} />

          <h2 className="mt-5 text-3xl font-semibold text-white">
            Stay connected with our church
          </h2>

          <p className="mx-auto mt-4 max-w-xl leading-7 text-white/70">
            Visit our activities and announcements pages for published church
            information and upcoming events.
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link
              to="/public/activities"
              className="rounded-lg bg-gold px-5 py-3 text-sm font-semibold text-primary-dark transition hover:bg-white"
            >
              View Activities
            </Link>

            <Link
              to="/public/announcements"
              className="rounded-lg border border-white/30 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              View Announcements
            </Link>
          </div>
        </div>
      </section>

      <section
        id="contact"
        className="scroll-mt-24 border-t border-border px-5 py-16 lg:px-8"
      >
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-2">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-primary">
              Contact
            </p>

            <h2 className="mt-2 text-2xl font-semibold text-primary-dark">
              We'd love to connect with you.
            </h2>

            <p className="mt-2 text-sm text-text-secondary">
              Get in touch with {churchName}.
            </p>

            <div className="mt-6 space-y-3 text-sm text-text-secondary">
              {data?.address && (
                <p>
                  <span className="font-semibold text-primary-dark">
                    Address:
                  </span>{" "}
                  {data.address}
                </p>
              )}

              {data?.phone && (
                <p>
                  <span className="font-semibold text-primary-dark">
                    Phone:
                  </span>{" "}
                  <a href={`tel:${data.phone}`} className="hover:text-primary">
                    {data.phone}
                  </a>
                </p>
              )}

              {data?.email && (
                <p>
                  <span className="font-semibold text-primary-dark">
                    Email:
                  </span>{" "}
                  <a
                    href={`mailto:${data.email}`}
                    className="hover:text-primary"
                  >
                    {data.email}
                  </a>
                </p>
              )}

              {website && (
                <p>
                  <span className="font-semibold text-primary-dark">
                    Website:
                  </span>{" "}
                  <a
                    href={website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="break-all hover:text-primary"
                  >
                    {website}
                  </a>
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col items-start gap-6 lg:items-end">
            {socialLinks.length > 0 && (
              <div className="w-full lg:text-right">
                <h3 className="font-semibold text-primary-dark">Follow us</h3>

                <div className="mt-3 flex flex-wrap gap-3 lg:justify-end">
                  {socialLinks.map((social, index) => (
                    <a
                      key={`${social.platform}-${index}`}
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-border px-4 py-2 text-sm text-primary transition hover:bg-sage"
                    >
                      {social.platform}
                    </a>
                  ))}
                </div>
              </div>
            )}

            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-white hover:bg-primary-dark"
            >
              Member Sign In
              <ArrowRight size={17} />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
