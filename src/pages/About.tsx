import { useEffect, useRef, useState } from "react";
import { Photo } from "../components/Photo";
import { VIDEOS } from "../data/media";

const MAX_LOOPS = 2;

export default function About() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const loopsFinishedRef = useRef(0);
  const [isFinished, setIsFinished] = useState(false);
  const [reducedMotion] = useState(() =>
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  useEffect(() => {
    if (reducedMotion) return;
    const video = videoRef.current;
    if (!video) return;
    video.play().catch(() => {});
  }, [reducedMotion]);

  // as soon as the first frame is available, start playback right away
  const handleLoadedData = () => {
    if (reducedMotion) return;
    videoRef.current?.play().catch(() => {});
  };

  const handleVideoEnded = () => {
    loopsFinishedRef.current += 1;
    const video = videoRef.current;
    if (!video) return;
    if (loopsFinishedRef.current >= MAX_LOOPS) {
      setIsFinished(true);
      return;
    }
    video.currentTime = 0;
    video.play().catch(() => {});
  };

  const video = VIDEOS["/images/about-hero.mp4"];

  return (
    <>
      {/* ABOUT HERO — video plays in the background, 2 loops, then settles on the original image */}
      <section className="relative border-t border-ink/20 min-h-[82vh] w-full overflow-hidden md:min-h-[90vh]">
        {/* original image — paints instantly (hashed WebP + LQIP), poster + resting state */}
        <Photo
          src="/images/about-hero.jpg"
          alt="Mpho Madikwane, dressed in a suit, smiling while listening to a woman as they plant a sapling, with workers in blue uniforms behind a Community Building banner"
          priority
          eager
          sizes="100vw"
          className="absolute inset-0 h-full w-full object-cover object-[center_20%]"
        />
        {!reducedMotion && video && (
          <video
            ref={videoRef}
            src={video.src}
            poster={video.src /* the <Photo> underneath is the real poster */}
            width={video.w}
            height={video.h}
            muted
            autoPlay
            playsInline
            controls={false}
            preload="auto"
            onLoadedData={handleLoadedData}
            onEnded={handleVideoEnded}
            aria-hidden="true"
            className={`absolute inset-0 h-full w-full object-cover object-[center_20%] transition-opacity duration-1000 ${
              isFinished ? "pointer-events-none opacity-0" : "opacity-100"
            }`}
          />
        )}
        {/* gentle bottom scrim for legibility; upper area (the subject) stays bright */}
        <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/15 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 px-6 pb-12 md:px-12 md:pb-16">
          <p className="eyebrow text-paper/70">About Mpho Madikwane</p>
          <h1 className="display mt-5 max-w-[18ch] text-5xl leading-[0.9] text-paper sm:text-6xl md:max-w-none md:text-[6vw] md:leading-[0.85]">
            Social-science rooted.
            <br />
            Community-connected.
            <br />
            Evidence-led.
          </h1>
        </div>
      </section>

      {/* FOUNDER BIO */}
      <section className="grid grid-cols-12 border-t border-ink/20">
        <div className="col-span-12 bg-ink px-6 py-16 text-paper md:col-span-6 md:py-24 md:px-12">
          <p className="eyebrow opacity-60">The founder</p>
          <h2 className="display mt-4 text-5xl md:text-7xl">Mpho Madikwane</h2>
          <p className="eyebrow mt-6 opacity-80">
            Social Scientist · Social Impact Practitioner · Philanthropist
          </p>
        </div>
        <div className="col-span-12 bg-paper px-6 py-12 md:col-span-6 md:px-12 md:py-16">
          <p className="serif text-2xl leading-[1.1] md:text-3xl">
            Mpho Madikwane brings together social science, community experience, programme
            thinking, partnership development and philanthropic intent — with a simple
            philosophy:{" "}
            <span className="serif-i">understand people, build systems, connect opportunity.</span>
          </p>
        </div>
      </section>

      {/* PHILOSOPHY — mobile: full-bleed image with copy in front; desktop: split editorial layout */}
      <section className="relative min-h-[84vh] overflow-hidden border-t border-ink/20 bg-ink lg:min-h-[88vh] lg:bg-paper">
        {/* image — full-bleed on mobile, right-half on desktop */}
        <div className="absolute inset-0 lg:left-[46%] lg:right-0 lg:w-auto">
          <Photo
            src="/images/about-purpose.jpg"
            alt="Mpho Madikwane at his desk in an office, reviewing development plans and data on a laptop"
            sizes="(min-width: 1024px) 54vw, 100vw"
            className="absolute inset-0 h-full w-full object-cover object-[center_22%] lg:object-[50%_center]"
          />
          {/* soft bottom scrim for legibility — subject (the man, upper frame) stays bright */}
          <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/20 to-transparent pointer-events-none lg:hidden" />
        </div>
        {/* copy — bottom overlay on mobile; full-height paper panel on desktop */}
        <div className="relative z-10 flex min-h-[84vh] flex-col justify-end px-6 pb-14 pt-28 lg:absolute lg:inset-y-0 lg:left-0 lg:flex lg:min-h-0 lg:max-w-[46%] lg:flex-col lg:justify-center lg:border-r lg:border-ink/10 lg:bg-paper lg:px-12 lg:py-24 xl:px-16">
          <p className="eyebrow text-paper/60 lg:text-ink/55">Our purpose</p>
          <h2 className="display mt-5 text-5xl leading-[0.88] text-paper lg:mt-6 lg:max-w-none lg:text-6xl xl:text-7xl lg:text-ink">
            Not charity. Connection.
          </h2>
          <p className="serif mt-7 max-w-xl text-2xl leading-[1.12] text-paper/90 lg:mt-8 lg:max-w-none lg:text-[1.9rem] lg:text-ink/90">
            To understand the social and economic realities affecting communities — and turn
            that understanding into practical opportunities for development, skills,
            participation and sustainable change.
          </p>
          <p className="mt-6 max-w-xl text-xl leading-relaxed text-paper/75 lg:mt-8 lg:max-w-none lg:border-t lg:border-ink/10 lg:pt-8 lg:text-xl lg:text-ink/70">
            We believe communities should not simply receive solutions. They should
            participate in creating them. That belief shapes every programme we design, every
            partnership we build, and every measurement we publish.
          </p>
        </div>
      </section>

      {/* OPERATING PHILOSOPHY — full-bleed image, translucent rounded tiles in front */}
      <section className="relative overflow-hidden border-t border-ink/20 bg-ink text-paper">
        <Photo
          src="/images/home-hero-a.jpg"
          alt="Mpho Madikwane facilitating a community skills workshop"
          sizes="100vw"
          className="absolute inset-0 h-full w-full object-cover object-[68%_center]"
        />
        {/* scrim — lighter, leaves the image visible while the copy stays legible */}
        <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/40 to-ink/10" />
        <div className="relative z-10 flex min-h-[72vh] flex-col justify-end px-6 py-16 md:px-12 md:py-20 lg:px-16">
          <div className="mx-auto w-full max-w-[1600px]">
            <div className="pb-10 md:pb-12">
              <h2 className="display text-4xl leading-[0.95] sm:text-5xl md:text-7xl">
                Operating
                <br />
                philosophy
              </h2>
              <p className="serif-i mt-4 max-w-xl text-xl text-paper/85">
                Six moves. One loop. Everything feeds back into understanding.
              </p>
            </div>
            <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 md:mt-12 md:grid-cols-3 md:grid-rows-2">
              {[
                ["Understand", "Research the context. Know the people before designing anything."],
                ["Design", "Build the appropriate response — not a generic template."],
                ["Connect", "Bring government, business, education and communities together."],
                ["Deliver", "Turn resources into action — with clarity and accountability."],
                ["Measure", "Determine what changed — for participants, communities, partners."],
                ["Scale", "Replicate what creates value. Leave what doesn't."],
              ].map(([k, v], i) => (
                <div
                  key={k}
                  className="flex min-h-[160px] flex-col justify-between gap-3 rounded-2xl border border-paper/20 bg-ink/75 p-6 md:min-h-[200px] md:p-7"
                >
                  <span className="block text-sm font-medium tracking-[0.22em] text-paper/60">
                    STEP 0{i + 1}
                  </span>
                  <h3 className="display text-2xl text-paper md:text-3xl">{k}</h3>
                  <p className="serif-i text-lg leading-relaxed text-paper/90">{v}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* WHAT WE ARE NOT — editorial strike-through */}
      <section className="border-t border-ink/20 bg-paper px-6 py-16 md:px-12 md:py-24">
        <div className="mx-auto max-w-[1600px] grid grid-cols-12 gap-8">
          <div className="col-span-12 md:col-span-7">
            <h2 className="display text-4xl md:text-6xl">What we are not</h2>
            <div className="mt-8">
              {[
                "A charity that asks without offering.",
                "A consultancy detached from communities.",
                "A training provider acting alone.",
                "A government programme with no independence.",
                "A grant-seeking organisation.",
              ].map((t) => (
                <p
                  key={t}
                  className="border-t border-ink/20 py-3 text-xl opacity-30 line-through md:text-2xl md:py-4 md:line-through"
                >
                  {t}
                </p>
              ))}
            </div>
          </div>
          <div className="col-span-12 md:col-span-5 md:pl-8 md:border-l md:border-ink/10">
            <h2 className="display text-4xl md:text-6xl">What we are</h2>
            <p className="serif-i mt-6 text-2xl md:text-3xl">
              A social-impact connector and implementation partner.
            </p>
            <p className="mt-6 text-xl leading-relaxed md:text-xl">
              We sit between community need and institutional opportunity — connecting people,
              knowledge, resources and institutions into practical pathways for development.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
