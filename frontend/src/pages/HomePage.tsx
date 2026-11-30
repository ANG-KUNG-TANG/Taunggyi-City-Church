import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, HeartHandshake, Users } from "lucide-react";

const features = [
  {
    icon: Users,
    title: "Our Community",
    description:
      "Discover the people and relationships that make up our church community.",
    href: "#about",
  },
  {
    icon: HeartHandshake,
    title: "Our Ministries",
    description:
      "Learn about opportunities to participate, serve, and grow together.",
    href: "#ministries",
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
  return (
    <>
      <section className="relative overflow-hidden bg-primary-dark">
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-gold/10 blur-3xl" />
        <div className="absolute -bottom-40 left-1/3 h-96 w-96 rounded-full bg-white/5 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-5 py-24 sm:py-32 lg:px-8 lg:py-40">
          <div className="max-w-3xl">
            <p className="mb-6 text-sm font-semibold uppercase tracking-[0.25em] text-gold">
              Welcome to Taunggyi City Church
            </p>

            <h1 className="text-4xl font-semibold leading-tight text-white sm:text-5xl lg:text-6xl">
              A place to belong, grow in faith, and serve together.
            </h1>

            <p className="mt-7 max-w-2xl text-base leading-8 text-white/70 sm:text-lg">
              We invite you to discover our church community, learn about our
              ministries, and connect with us as we grow together in faith.
            </p>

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
              Taunggyi City Church welcomes you to learn more about our church,
              our community, and the opportunities to connect with one another.
            </p>
            <p className="mt-4 leading-8 text-text-secondary">
              We believe that meaningful relationships and shared faith are
              important parts of a connected church community.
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

      <section
        id="ministries"
        className="scroll-mt-24 bg-sage px-5 py-20 lg:px-8 lg:py-24"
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
            Visit this section for church announcements, activities, and
            upcoming events.
          </p>
        </div>
      </section>

      <section
        id="contact"
        className="scroll-mt-24 border-t border-border px-5 py-16 lg:px-8"
      >
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-primary">
              Contact
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-primary-dark">
              We'd love to connect with you.
            </h2>
            <p className="mt-2 text-sm text-text-secondary">
              Get in touch with Taunggyi City Church.
            </p>
          </div>

          <Link
            to="/login"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-white hover:bg-primary-dark"
          >
            Member Sign In
            <ArrowRight size={17} />
          </Link>
        </div>
      </section>
    </>
  );
}
