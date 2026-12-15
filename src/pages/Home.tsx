import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Arrow } from "../components/Frame";
import { ProgrammeDeck, type DeckImage, type DeckVariant } from "../components/ProgrammeDeck";

/* Home · 3rd section — three programme cards, each with a deck of three photos
   from the Google Drive "Programmes" folder. The photos rotate in step; each
   card assembles the incoming photo with its own choreography. */
const PROGRAMME_DECK_INTERVAL = 4600;
const PROGRAMME_CARDS: {
  n: string;
  title: string;
  variant: DeckVariant;
  images: DeckImage[];
}[] = [
  {
    n: "01",
    title: "Youth & Human Development",
    variant: "cascade",
    images: [
      {
        src: "/images/programmes/pillar-01.jpg",
        alt: "Young South African graduates embracing at a graduation ceremony",
      },
      {
        src: "/images/programmes/b1-youth.jpg",
        alt: "Four young South Africans walking together with books outside a community hall",
      },
      {
        src: "/images/programmes/b2-digital.jpg",
        alt: "Young people learning digital skills at computers with a mentor guiding them",
      },
    ],
  },
  {
    n: "02",
    title: "Skills & Economic Opportunity",
    variant: "curtain",
    images: [
      {
        src: "/images/programmes/b1-skills.jpg",
        alt: "A young South African woman welding in a technical workshop",
      },
      {
        src: "/images/programmes/pillar-02.jpg",
        alt: "A young South African woman wiring an electrical panel in a workshop",
      },
      {
        src: "/images/programmes/pillar-04.jpg",
        alt: "A supervisor walking through a workshop with two apprentices",
      },
    ],
  },
  {
    n: "03",
    title: "Community Development",
    variant: "converge",
    images: [
      {
        src: "/images/programmes/pillar-03.jpg",
        alt: "Neighbours harvesting vegetables at a community garden",
      },
      {
        src: "/images/programmes/b1-partnership.jpg",
        alt: "A community facilitator addressing residents at a community meeting",
      },
      {
        src: "/images/programmes/b1-youth.jpg",
        alt: "Four young South Africans walking together with books outside a community hall",
      },
    ],
  },
];

type TitleChar = { ch: string; className?: string };

/* Flattened, per-character model of the hero title — line 1 plain, line 2 with styled fragments */
const TITLE_CHARS: TitleChar[] = [
  ..."From social".split("").map((ch) => ({ ch })),
  { ch: "\n" },
  ..."insight ".split("").map((ch) => ({ ch })),
  ..."to".split("").map((ch) => ({ ch, className: "serif-i font-normal tracking-normal text-paper/80" })),
  ..." opportunity".split("").map((ch) => ({ ch })),
  { ch: ".", className: "text-ochre" },
];
const HERO_TITLE_TOTAL = TITLE_CHARS.length;
const WHAT_WE_ARE_COPY = "We sit between community need and institutional opportunity — connecting people, knowledge, resources and institutions into practical pathways for development.";

function useTypedTitle(totalChars: number) {
  const [visibleCount, setVisibleCount] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisibleCount(totalChars);
      return;
    }
    let i = 0;
    let timer: number | undefined;

    const step = () => {
      i += 1;
      setVisibleCount(i);
      if (i >= totalChars) return;

      // A measured, human typing rhythm: clear character pacing, occasional
      // hesitations, and a longer breath at the line break.
      const justTyped = TITLE_CHARS[i - 1];
      const r = Math.random();
      let delay = 45 + Math.random() * 45;
      if (r < 0.05) delay = 320 + Math.random() * 220;      // thinking pause
      else if (r < 0.2) delay = 140 + Math.random() * 100;  // hesitation

      if (justTyped && justTyped.ch === " " && Math.random() < 0.3) {
        delay = Math.max(delay, 190 + Math.random() * 150); // breathe at the word boundary
      }
      if (justTyped && justTyped.ch === "\n") {
        delay = 500 + Math.random() * 300;                  // pause before the next line
      }

      timer = window.setTimeout(step, delay);
    };

    timer = window.setTimeout(step, 0); // first character on the very first frame
    return () => clearTimeout(timer);
  }, [totalChars]);

  return visibleCount;
}

function useTypedBody(enabled: boolean) {
  const [visibleCount, setVisibleCount] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setVisibleCount(0);
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisibleCount(WHAT_WE_ARE_COPY.length);
      return;
    }

    let index = 0;
    let timer: number | undefined;
    const step = () => {
      index += 1;
      setVisibleCount(index);
      if (index >= WHAT_WE_ARE_COPY.length) return;

      // Keep the hero's human, slightly jittered typing feel, tuned for a paragraph.
      const typed = WHAT_WE_ARE_COPY[index - 1];
      const chance = Math.random();
      let delay = 26 + Math.random() * 26;
      if (chance < 0.035) delay = 210 + Math.random() * 130;
      else if (chance < 0.14) delay = 85 + Math.random() * 75;
      if (typed === " " && Math.random() < 0.16) delay = Math.max(delay, 95 + Math.random() * 70);
      if (typed === "," || typed === "—") delay = Math.max(delay, 150 + Math.random() * 100);
      if (typed === ".") delay = Math.max(delay, 230 + Math.random() * 120);
      timer = window.setTimeout(step, delay);
    };

    timer = window.setTimeout(step, 0);
    return () => clearTimeout(timer);
  }, [enabled]);

  return visibleCount;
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

export default function Home() {
  const [currentHeroIndex, setCurrentHeroIndex] = useState(0);
  const titleVisibleCount = useTypedTitle(HERO_TITLE_TOTAL);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentHeroIndex((prev) => (prev + 1) % heroImages.length);
    }, 5500);
    return () => clearInterval(timer);
  }, []);

  // Reveal effect for the three programme cards — fires once when the section enters the viewport
  const programmesSectionRef = useRef<HTMLElement>(null);
  const [cardsRevealed, setCardsRevealed] = useState(false);

  useEffect(() => {
    const node = programmesSectionRef.current;
    if (!node) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !("IntersectionObserver" in window)) {
      setCardsRevealed(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setCardsRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Programme decks — one shared index keeps the three cards in step. The
  // cycle runs only while the section is on screen and the tab is visible
  // (the first card's three photos are preloaded, and the alternating
  // 01 → 02 → 03 → 01 pattern means the second and third cards are already
  // warm when their turn comes). With reduced motion the decks stay still.
  const [deckIndex, setDeckIndex] = useState(0);
  const [decksInView, setDecksInView] = useState(false);
  const [pageVisible, setPageVisible] = useState(
    () => typeof document === "undefined" || !document.hidden
  );
  const [reducedMotion] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  useEffect(() => {
    if (reducedMotion || !("IntersectionObserver" in window)) {
      setDecksInView(true);
      return;
    }
    const node = programmesSectionRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => setDecksInView(entries[0].isIntersecting),
      { threshold: 0.12 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [reducedMotion]);

  useEffect(() => {
    const onVisibility = () => setPageVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    if (reducedMotion || !decksInView || !pageVisible) return;
    const timer = window.setInterval(
      () => setDeckIndex((i) => (i + 1) % 3),
      PROGRAMME_DECK_INTERVAL
    );
    return () => window.clearInterval(timer);
  }, [reducedMotion, decksInView, pageVisible]);

  // WHAT WE ARE (2nd section) — the cinematic sequence must start the moment
  // the viewer REACHES the section, never on page load (no blank waiting, no
  // already-finished animation by the time they scroll to it).
  const sec2Ref = useRef<HTMLElement>(null);
  const [sec2Phase, setSec2Phase] = useState<"idle" | "active" | "final">("idle");
  const [sectionCopyReady, setSectionCopyReady] = useState(false);
  const sectionCopyVisibleCount = useTypedBody(sectionCopyReady);

  useEffect(() => {
    const node = sec2Ref.current;
    if (!node) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !("IntersectionObserver" in window)) {
      setSec2Phase("final");
      setSectionCopyReady(true);
      return;
    }

    let bodyTimer: number | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setSec2Phase("active");
          observer.disconnect();
          // Let the four image wipes and title land before the paragraph types in.
          bodyTimer = window.setTimeout(() => setSectionCopyReady(true), 8100);
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      if (bodyTimer !== undefined) window.clearTimeout(bodyTimer);
    };
  }, []);

  return (
    <>
      {/* HERO — full editorial bleed with transitioning images in loop */}
      <section className="relative min-h-screen overflow-hidden bg-ink md:bg-transparent">
        <div className="relative h-[52svh] overflow-hidden md:absolute md:inset-0 md:h-full md:w-full">
        {heroImages.map((img, idx) => (
          <img
            key={img.src}
            src={img.src}
            alt={img.alt}
            loading="eager"
            fetchPriority={idx === 0 ? "high" : "auto"}
            className={`img-mono absolute inset-0 h-full w-full object-cover transition-opacity duration-1500 ease-in-out ${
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
                <p className="eyebrow mb-6 text-paper/70">Social Impact · Community Development · Skills · Partnerships</p>
                <h1 aria-label="From social insight to opportunity." className="display relative text-[13vw] leading-[0.82] text-paper md:text-[9.5vw]">
                  {/* invisible placeholder — reserves the EXACT final size so typing never moves the layout */}
                  <span aria-hidden="true" className="invisible">
                    From social<br />
                    insight <span className="serif-i font-normal tracking-normal text-paper/80">to</span> opportunity
                    <span className="text-ochre">.</span>
                  </span>
                  {/* the typed text, laid on top of the placeholder */}
                  <span aria-hidden="true" className="absolute inset-0">
                    {TITLE_CHARS.slice(0, titleVisibleCount).map((c, i) =>
                      c.ch === "\n" ? (
                        <br key={i} />
                      ) : (
                        <span key={i} className={c.className}>
                          {c.ch}
                        </span>
                      )
                    )}
                    <span className="typing-caret" />
                  </span>
                </h1>
              </div>
            </div>
          </div>
          <div className="max-w-[1600px] mx-auto w-full mt-auto pt-16 md:pt-24 flex flex-col md:flex-row items-start md:items-end justify-between gap-8 border-t border-paper/20">
            <p className="serif-i max-w-lg text-xl text-paper/80 md:text-2xl">
              Mpho Madikwane connects communities, institutions and resources to develop practical pathways toward skills, opportunity and sustainable social impact.
            </p>
            <Link
              to="/programmes"
              className="group inline-flex items-center gap-3 border border-paper/40 px-6 py-3 text-base font-medium uppercase tracking-[0.18em] text-paper transition-all hover:bg-paper hover:text-ink"
            >
              Our programmes <Arrow className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </section>

      {/* WHAT WE ARE — four full-bleed photographs, revealed in a clean horizontal sequence. */}
      <section
        ref={sec2Ref}
        className={`relative min-h-[76vh] overflow-hidden border-t border-ink/20 bg-ink md:min-h-[88vh] ${
          sec2Phase === "active" ? "sec2-active" : sec2Phase === "final" ? "sec2-final" : ""
        }`}
      >
        <div className="relative h-[46svh] overflow-hidden md:absolute md:inset-0 md:h-full">
          {/* Each photo owns the full frame; alternating horizontal shutters reveal them in sequence. */}
          {[
            "/images/home-section/portrait.jpg",
            "/images/home-section/school-visit.jpg",
            "/images/home-section/community-garden.jpg",
            "/images/home-section/community-table.jpg",
          ].map((src, index) => (
            <img
              key={src}
              loading="eager"
              src={src}
              alt=""
              aria-hidden="true"
              className={`sec2-full-image img-mono absolute inset-0 h-full w-full object-cover ${
                index === 0 ? "sec2-image-base" : `sec2-image-reveal sec2-image-reveal-${index}`
              }`}
            />
          ))}
          <div className="absolute inset-0 bg-gradient-to-b from-ink/15 via-ink/40 to-ink/75" />
        </div>
        {/* The heading fades in after the image sequence; body copy types in after the title settles. */}
        <div className="relative z-20 flex min-h-[32svh] items-center justify-center px-6 py-12 text-center md:min-h-[88vh] md:px-12 md:py-20">
          <div className="max-w-4xl text-paper">
            <div className="copy-heading">
              <p className="eyebrow mb-6 text-paper/65">What we are</p>
              <h2 className="display text-5xl md:text-8xl">A connector.<br />Not a charity.</h2>
            </div>
            <p className="serif-i relative mx-auto mt-7 max-w-3xl text-2xl leading-[1.1] text-paper/90 md:text-4xl" aria-label={WHAT_WE_ARE_COPY}>
              <span className="invisible" aria-hidden="true">{WHAT_WE_ARE_COPY}</span>
              <span className={`copy-body-live absolute inset-0 ${sectionCopyReady ? "is-started" : ""}`} aria-hidden="true">
                {WHAT_WE_ARE_COPY.slice(0, sectionCopyVisibleCount)}
                {sectionCopyReady && sectionCopyVisibleCount < WHAT_WE_ARE_COPY.length && <span className="typing-caret" />}
              </span>
            </p>
          </div>
        </div>
        <div className="eyebrow relative z-10 grid grid-cols-2 py-4 text-paper/70 md:absolute md:bottom-5 md:left-0 md:right-0 md:py-0"><span className="px-5 md:px-8">01&nbsp;&nbsp;Community participation</span><span className="px-5 md:px-8">02&nbsp;&nbsp;Social insight</span></div>
      </section>

      {/* PROGRAMMES — three-panel sequence from the supplied reference */}
      <section ref={programmesSectionRef} className="border-t border-ink/20 bg-paper px-2 py-5 md:px-3 md:py-7">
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
                className={`group block bg-paper transition-all duration-[1800ms] ease-out will-change-transform ${
                  cardsRevealed ? "translate-y-0 opacity-100 blur-0" : "translate-y-24 opacity-0 blur-md"
                }`}
                style={{ transitionDelay: cardsRevealed ? `${index * 450}ms` : "0ms" }}
              >
                <div className="aspect-[4/5] overflow-hidden bg-ink md:aspect-[4/5] lg:aspect-[3/4]">
                  <ProgrammeDeck
                    images={item.images}
                    variant={item.variant}
                    index={deckIndex}
                    reduced={reducedMotion}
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
        <img loading="lazy" src="/images/gen-research2.jpg" alt="A community worker taking interview notes with an older woman — social research and impact measurement" className="img-mono absolute inset-0 h-full w-full object-cover object-left" />
        <div className="md:hidden absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-ink to-transparent pointer-events-none" />
        </div>
        <div className="hidden md:block absolute inset-0 bg-gradient-to-l from-ink/85 via-ink/40 to-transparent" />
        <div className="relative z-10 px-6 py-12 md:px-12 md:py-36">
          <div className="mx-auto max-w-[1600px] grid grid-cols-12 gap-8">
            <div className="col-span-12 md:col-span-4 md:col-start-9 md:pl-6">
              <p className="eyebrow text-paper/60">Impact</p>
              <h2 className="display mt-6 text-4xl text-paper md:text-5xl lg:text-6xl">Evidence before action.</h2>
              <p className="serif-i mt-6 max-w-md text-lg text-paper/85 md:text-xl">Every programme begins with understanding — and ends with measurement of real outcomes.</p>
              <Link to="/impact" className="mt-8 inline-block border border-paper/30 px-6 py-3 text-base font-medium uppercase tracking-[0.18em] text-paper hover:bg-paper hover:text-ink transition-all">Explore impact</Link>
            </div>
          </div>
        </div>
      </section>

      {/* PARTNERS STRIP — horizontal scroll feel */}
      <section className="border-t border-ink/20 bg-paper px-6 py-16 md:px-12 md:py-24">
        <div className="mx-auto max-w-[1600px]">
          <div className="flex items-end justify-between mb-12">
            <h2 className="display text-5xl md:text-7xl">Partners</h2>
            <Link to="/partners" className="hidden items-center gap-2 text-base font-medium uppercase tracking-[0.15em] md:inline-flex hover:opacity-60 transition-opacity">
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
              <Link key={p.label} to="/partners" className="col-span-6 md:col-span-3 border-t border-ink pt-4 group">
                <h4 className="display text-2xl md:text-4xl group-hover:text-earth transition-colors">{p.label}</h4>
                <p className="serif-i mt-2 text-lg opacity-60">{p.desc}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
