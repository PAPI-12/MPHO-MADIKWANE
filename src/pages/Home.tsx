import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Arrow } from "../components/Frame";
import ProgrammeDeck, {
  type DeckDirection,
  type DeckImage,
} from "../components/ProgrammeDeck";
import { Photo } from "../components/Photo";

/** Hero headline — present on the first frame; a cheap CSS stagger gives it life. */
function HeroTitle() {
  return (
    <h1
      aria-label="From social insight to opportunity."
      className="display text-[13vw] leading-[0.82] text-paper md:text-[9.5vw]"
    >
      <span aria-hidden="true" className="block">
        <span className="ht-word" style={{ "--ht-i": 0 } as React.CSSProperties}>
          From
        </span>{" "}
        <span className="ht-word" style={{ "--ht-i": 1 } as React.CSSProperties}>
          social
        </span>
        <br />
        <span className="ht-word" style={{ "--ht-i": 2 } as React.CSSProperties}>
          insight
        </span>{" "}
        <span
          className="ht-word serif-i font-normal tracking-normal text-paper/80"
          style={{ "--ht-i": 3 } as React.CSSProperties}
        >
          to
        </span>{" "}
        <span className="ht-word" style={{ "--ht-i": 4 } as React.CSSProperties}>
          opportunity
          <span className="text-ochre">.</span>
        </span>
      </span>
    </h1>
  );
}

const heroImages = [
  {
    src: "/images/gen-social.jpg",
    alt: "Mpho Madikwane with a tablet, surrounded by children in a community courtyard",
  },
  {
    src: "/images/leader.jpg",
    alt: "Mpho Madikwane — leadership portrait, speaking at a wooden podium to a seated audience",
  },
];

const WHAT_WE_ARE_COPY =
  "We sit between community need and institutional opportunity — connecting people, knowledge, resources and institutions into practical pathways for development.";

type ProgrammeCard = {
  n: string;
  title: string;
  direction: DeckDirection;
  images: DeckImage[];
};

/**
 * The three home programme cards, each a deck of three photos. The shared
 * cycle shows index 1 of card 01 and index 2 of card 03 at the same time, so
 * the one photo they share (b1-youth) never appears on two cards at once.
 */
const PROGRAMME_CARDS: ProgrammeCard[] = [
  {
    n: "01",
    title: "Youth & Human Development",
    direction: "right",
    images: [
      {
        src: "/images/programmes/pillar-01.jpg",
        alt: "Young graduates embracing in celebration after their graduation ceremony",
      },
      {
        src: "/images/programmes/b1-youth.jpg",
        alt: "Young learners taking part in a youth session at a community hall",
      },
      {
        src: "/images/programmes/b2-digital.jpg",
        alt: "Students learning computer skills in a digital classroom",
      },
    ],
  },
  {
    n: "02",
    title: "Skills & Economic Opportunity",
    direction: "up",
    images: [
      {
        src: "/images/programmes/b1-skills.jpg",
        alt: "A young welder practising in a technical skills workshop",
      },
      {
        src: "/images/programmes/pillar-02.jpg",
        alt: "A learner wiring an electrical panel during technical training",
      },
      {
        src: "/images/programmes/pillar-04.jpg",
        alt: "A walkthrough of a busy skills development workshop floor",
      },
    ],
  },
  {
    n: "03",
    title: "Community Development",
    direction: "left",
    images: [
      {
        src: "/images/programmes/pillar-03.jpg",
        alt: "Community members tending a shared vegetable garden",
      },
      {
        src: "/images/programmes/b1-partnership.jpg",
        alt: "Community members and partners meeting around a shared table",
      },
      {
        src: "/images/programmes/b1-youth.jpg",
        alt: "Young people learning together at a community programme",
      },
    ],
  },
];

const SECTION_IMAGES = [
  "/images/home-section/portrait.jpg",
  "/images/home-section/school-visit.jpg",
  "/images/home-section/community-garden.jpg",
  "/images/home-section/community-table.jpg",
];

export default function Home() {
  const [currentHeroIndex, setCurrentHeroIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCurrentHeroIndex((prev) => (prev + 1) % heroImages.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, []);

  // Reveal for the three programme cards + shared photo cycle. The observer
  // starts both the moment the section nears the viewport and pauses the
  // cycle whenever it scrolls away (or the tab is hidden).
  const programmesSectionRef = useRef<HTMLElement>(null);
  const [cardsRevealed, setCardsRevealed] = useState(false);
  const [sectionInView, setSectionInView] = useState(false);

  useEffect(() => {
    const node = programmesSectionRef.current;
    if (!node) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) setCardsRevealed(true);
    if (!("IntersectionObserver" in window)) {
      setCardsRevealed(true);
      setSectionInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting) {
          setCardsRevealed(true);
          setSectionInView(true);
        } else {
          setSectionInView(false);
        }
      },
      { rootMargin: "200px 0px", threshold: 0.05 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const [cycleIndex, setCycleIndex] = useState(0);
  const [tabVisible, setTabVisible] = useState(
    () => typeof document === "undefined" || !document.hidden
  );

  useEffect(() => {
    const onVisibility = () => setTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const cycleActive = sectionInView && tabVisible;
  useEffect(() => {
    if (!cycleActive) return;
    const timer = window.setInterval(() => {
      setCycleIndex((prev) => (prev + 1) % PROGRAMME_CARDS.length);
    }, 4600);
    return () => window.clearInterval(timer);
  }, [cycleActive]);

  // WHAT WE ARE (2nd section) — the curtain sequence starts the moment the
  // viewer reaches the section; the copy is already on screen (CSS only, no
  // timed waits), so nothing is ever blank or held back.
  const sec2Ref = useRef<HTMLElement>(null);
  const [sec2Phase, setSec2Phase] = useState<"idle" | "active" | "final">("idle");

  useEffect(() => {
    const node = sec2Ref.current;
    if (!node) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !("IntersectionObserver" in window)) {
      setSec2Phase("final");
      return;
    }
    // Already on screen at mount (large displays / deep link): never flash the
    // hidden state — jump straight to the final frame synchronously.
    const rect = node.getBoundingClientRect();
    const viewportH = window.innerHeight || document.documentElement.clientHeight;
    if (rect.top < viewportH + 200 && rect.bottom > -200) {
      setSec2Phase("active");
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setSec2Phase("active");
          observer.disconnect();
        }
      },
      { rootMargin: "160px 0px", threshold: 0.05 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      {/* HERO — full editorial bleed with transitioning images in loop */}
      <section className="relative min-h-screen overflow-hidden bg-ink md:bg-transparent">
        <div className="relative h-[52svh] overflow-hidden md:absolute md:inset-0 md:h-full md:w-full">
          {heroImages.map((img, idx) => (
            <Photo
              key={img.src}
              src={img.src}
              alt={img.alt}
              priority={idx === 0}
              eager
              sizes="100vw"
              className={`hero-img absolute inset-0 h-full w-full object-cover ${
                currentHeroIndex === idx ? "opacity-100" : "opacity-0 pointer-events-none"
              }`}
            />
          ))}
          <div className="md:hidden absolute inset-x-0 bottom-0 z-[5] h-[30%] bg-gradient-to-t from-ink to-transparent pointer-events-none" />
        </div>
        <div className="hidden md:block absolute inset-0 bg-gradient-to-r from-ink/80 via-ink/40 to-transparent pointer-events-none" />
        <div className="hidden md:block absolute inset-0 bg-gradient-to-t from-ink/60 via-transparent to-ink/20 pointer-events-none" />
        <div className="relative z-10 flex min-h-[52svh] flex-col justify-end px-5 pb-10 pt-6 md:min-h-screen md:justify-between md:px-12 md:pb-20 md:pt-36">
          <div className="max-w-[1600px] mx-auto w-full">
            <div className="grid grid-cols-12 gap-8">
              <div className="col-span-12 md:col-span-7">
                <p className="eyebrow rise-in mb-6 text-paper/70">
                  Social Impact · Community Development · Skills · Partnerships
                </p>
                <HeroTitle />
              </div>
            </div>
          </div>
          <div className="rise-in-late max-w-[1600px] mx-auto w-full mt-auto pt-16 md:pt-24 flex flex-col md:flex-row items-start md:items-end justify-between gap-8 border-t border-paper/20">
            <p className="serif-i max-w-lg text-xl text-paper/80 md:text-2xl">
              Mpho Madikwane connects communities, institutions and resources to develop
              practical pathways toward skills, opportunity and sustainable social impact.
            </p>
            <Link
              to="/programmes"
              className="group inline-flex items-center gap-3 border border-paper/40 px-6 py-3 text-base font-medium uppercase tracking-[0.18em] text-paper transition-colors hover:bg-paper hover:text-ink"
            >
              Our programmes{" "}
              <Arrow className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </section>

      {/* WHAT WE ARE — four full-bleed photographs, revealed in a clean horizontal sequence. */}
      <section
        ref={sec2Ref}
        className={`relative min-h-[76vh] overflow-hidden border-t border-ink/20 bg-ink md:min-h-[88vh] ${
          sec2Phase === "active"
            ? "sec2-active"
            : sec2Phase === "final"
              ? "sec2-final"
              : "sec2-idle"
        }`}
      >
        <div className="relative h-[46svh] overflow-hidden md:absolute md:inset-0 md:h-full">
          {SECTION_IMAGES.map((src, index) => (
            <Photo
              key={src}
              src={src}
              alt=""
              eager
              sizes="100vw"
              className={`sec2-full-image absolute inset-0 h-full w-full object-cover ${
                index === 0
                  ? "sec2-image-base"
                  : `sec2-image-reveal sec2-image-reveal-${index}`
              }`}
            />
          ))}
          <div className="absolute inset-0 bg-gradient-to-b from-ink/15 via-ink/40 to-ink/75" />
        </div>
        <div className="relative z-20 flex min-h-[32svh] items-center justify-center px-6 py-12 text-center md:min-h-[88vh] md:px-12 md:py-20">
          <div className="max-w-4xl text-paper">
            <div className="copy-heading">
              <p className="eyebrow mb-6 text-paper/65">What we are</p>
              <h2 className="display text-5xl md:text-8xl">
                A connector.
                <br />
                Not a charity.
              </h2>
            </div>
            <p className="copy-body-live serif-i relative mx-auto mt-7 max-w-3xl text-2xl leading-[1.1] text-paper/90 md:text-4xl">
              {WHAT_WE_ARE_COPY}
            </p>
          </div>
        </div>
        <div className="eyebrow relative z-10 grid grid-cols-2 py-4 text-paper/70 md:absolute md:bottom-5 md:left-0 md:right-0 md:py-0">
          <span className="px-5 md:px-8">01&nbsp;&nbsp;Community participation</span>
          <span className="px-5 md:px-8">02&nbsp;&nbsp;Social insight</span>
        </div>
      </section>

      {/* PROGRAMMES — three-panel sequence */}
      <section
        ref={programmesSectionRef}
        className="border-t border-ink/20 bg-paper px-2 py-5 md:px-3 md:py-7"
      >
        <div className="mx-auto max-w-[1800px]">
          <div className="flex items-center justify-between gap-6 pb-5 md:pb-7">
            <h2 className="font-sans text-2xl font-medium tracking-[-0.04em] md:text-4xl">
              Practical pathways from insight to opportunity.
            </h2>
            <Link
              to="/programmes"
              className="hidden shrink-0 border border-ink px-6 py-2.5 text-sm font-semibold uppercase tracking-[0.13em] transition-colors hover:bg-ink hover:text-paper sm:inline-block"
            >
              Explore programmes
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-px bg-ink/20 md:grid-cols-3">
            {PROGRAMME_CARDS.map((item, index) => (
              <Link
                key={item.n}
                to="/programmes"
                className={`card-reveal group block bg-paper ${
                  cardsRevealed ? "" : "card-reveal-pending"
                }`}
                style={{ transitionDelay: cardsRevealed ? `${index * 110}ms` : "0ms" }}
              >
                <div className="aspect-[4/5] overflow-hidden bg-ink md:aspect-[4/5] lg:aspect-[3/4]">
                  <ProgrammeDeck
                    images={item.images}
                    direction={item.direction}
                    index={cycleIndex}
                    className="transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                </div>
                <div className="flex min-h-16 items-start gap-4 bg-paper py-4 pr-4 md:min-h-20">
                  <span className="mono-num text-sm font-medium opacity-55">{item.n}</span>
                  <h3 className="text-sm font-semibold uppercase leading-tight tracking-[0.08em] transition-colors group-hover:text-earth md:text-base">
                    {item.title}
                  </h3>
                </div>
              </Link>
            ))}
          </div>

          <Link
            to="/programmes"
            className="mt-5 block border border-ink px-5 py-3 text-center text-sm font-semibold uppercase tracking-[0.13em] transition-colors hover:bg-ink hover:text-paper sm:hidden"
          >
            Explore programmes
          </Link>
        </div>
      </section>

      {/* IMPACT TEASER — large image with text overlay */}
      <section className="relative overflow-hidden border-t border-ink/20 bg-ink md:bg-transparent">
        <div className="relative h-[42svh] overflow-hidden md:absolute md:inset-0 md:h-full">
          <Photo
            src="/images/gen-research2.jpg"
            alt="A community worker taking interview notes with an older woman — social research and impact measurement"
            sizes="100vw"
            className="absolute inset-0 h-full w-full object-cover object-left"
          />
          <div className="md:hidden absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-ink to-transparent pointer-events-none" />
        </div>
        <div className="hidden md:block absolute inset-0 bg-gradient-to-l from-ink/85 via-ink/40 to-transparent" />
        <div className="relative z-10 px-6 py-12 md:px-12 md:py-36">
          <div className="mx-auto max-w-[1600px] grid grid-cols-12 gap-8">
            <div className="col-span-12 md:col-span-4 md:col-start-9 md:pl-6">
              <p className="eyebrow text-paper/60">Impact</p>
              <h2 className="display mt-6 text-4xl text-paper md:text-5xl lg:text-6xl">
                Evidence before action.
              </h2>
              <p className="serif-i mt-6 max-w-md text-lg text-paper/85 md:text-xl">
                Every programme begins with understanding — and ends with measurement of
                real outcomes.
              </p>
              <Link
                to="/impact"
                className="mt-8 inline-block border border-paper/30 px-6 py-3 text-base font-medium uppercase tracking-[0.18em] text-paper transition-colors hover:bg-paper hover:text-ink"
              >
                Explore impact
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* PARTNERS STRIP */}
      <section className="border-t border-ink/20 bg-paper px-6 py-16 md:px-12 md:py-24">
        <div className="mx-auto max-w-[1600px]">
          <div className="flex items-end justify-between mb-12">
            <h2 className="display text-5xl md:text-7xl">Partners</h2>
            <Link
              to="/partners"
              className="hidden items-center gap-2 text-base font-medium uppercase tracking-[0.15em] transition-opacity hover:opacity-60 md:inline-flex"
            >
              The ecosystem <Arrow className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-12 gap-4 md:gap-8">
            {[
              { label: "Government", desc: "Programme implementation & engagement." },
              { label: "Private Sector", desc: "Social investment & employment pathways." },
              { label: "Education", desc: "Access to participants & development." },
              { label: "NPOs", desc: "Collaboration, resources & co-funding." },
            ].map((p) => (
              <Link
                key={p.label}
                to="/partners"
                className="col-span-6 md:col-span-3 border-t border-ink pt-4 group"
              >
                <h4 className="display text-2xl transition-colors group-hover:text-earth md:text-4xl">
                  {p.label}
                </h4>
                <p className="serif-i mt-2 text-lg opacity-60">{p.desc}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
