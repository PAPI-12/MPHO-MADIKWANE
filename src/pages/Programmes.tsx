import { useEffect, useRef, useState } from "react";
import { Photo } from "../components/Photo";
import { VIDEOS } from "../data/media";

const MAX_LOOPS = 3;
const PILLAR_SLIDE_INTERVAL = 4800;

type PillarImage = { src: string; alt: string };

function PillarSlideshow({ images, className }: { images: PillarImage[]; className: string }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [reducedMotion] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  useEffect(() => {
    if (reducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % images.length);
    }, PILLAR_SLIDE_INTERVAL);
    return () => window.clearInterval(timer);
  }, [images.length, reducedMotion]);

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {images.map((image, index) => {
        const position = (index - activeIndex + images.length) % images.length;
        const offset = position === 0 ? "0%" : position === 1 ? "100%" : "-100%";
        return (
          <Photo
            key={image.src}
            src={image.src}
            alt={image.alt}
            eager={index === 0}
            sizes="(min-width: 768px) 50vw, 100vw"
            style={{ transform: `translate3d(${offset}, 0, 0)`, zIndex: index === activeIndex ? 2 : 1 }}
            className="pillar-slide-image absolute inset-0 h-full w-full object-cover"
          />
        );
      })}
      <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-5 bg-gradient-to-t from-ink/65 to-transparent px-5 pb-5 pt-12 text-paper md:px-7 md:pb-7">
        <span className="eyebrow text-[10px] text-paper/80">Field notes</span>
        <div className="flex items-center gap-3" aria-label={`Image ${activeIndex + 1} of ${images.length}`}>
          <span className="font-mono text-xs tabular-nums text-paper/80">
            {String(activeIndex + 1).padStart(2, "0")} / {String(images.length).padStart(2, "0")}
          </span>
          <div className="flex gap-1" aria-hidden="true">
            {images.map((image, index) => (
              <span
                key={image.src}
                className={`h-[2px] w-5 transition-colors duration-500 ${
                  activeIndex === index ? "bg-ochre" : "bg-paper/40"
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Programmes() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const loopsFinishedRef = useRef(0);
  const [isFinished, setIsFinished] = useState(false);
  const [reducedMotion] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  useEffect(() => {
    if (reducedMotion) return;
    const video = videoRef.current;
    if (!video) return;
    video.play().catch(() => {});
  }, [reducedMotion]);

  // As soon as the first frame is available, start playback right away.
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

  const video = VIDEOS["/images/programs-hero.mp4"];

  return (
    <>
      {/* PROGRAMMES HERO — video plays in the background, loops 3x, then stops on the original image */}
      <section className="relative min-h-[70vh] overflow-hidden border-t border-ink/20">
        <Photo
          src="/images/home-hero-b.jpg"
          alt="Mpho Madikwane mentoring a young trainee in a workshop"
          priority
          eager
          sizes="100vw"
          className="absolute inset-0 h-full w-full object-cover"
        />
        {!reducedMotion && video && (
          <video
            ref={videoRef}
            src={video.src}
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
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
              isFinished ? "pointer-events-none opacity-0" : "opacity-100"
            }`}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-ink/70 to-ink/30" />
        <div className="relative z-10 flex min-h-[70vh] flex-col justify-end px-6 pb-16 pt-28 md:px-12 md:pb-20 md:pt-36">
          <div className="mx-auto w-full max-w-[1600px]">
            <p className="eyebrow text-paper/60">Programmes</p>
            <h1 className="display mt-4 text-6xl text-paper md:text-[10vw] md:leading-[0.85]">Four pillars. One system.</h1>
          </div>
        </div>
      </section>

      {/* PILLAR 01 */}
      <section className="border-t border-ink/20">
        <div className="grid grid-cols-12">
          <PillarSlideshow
            className="col-span-12 min-h-[50vh] md:col-span-6 md:min-h-[80vh]"
            images={[
              { src: "/images/programmes/youth-01.jpg", alt: "Young woman learning a practical skill in a vocational workshop" },
              { src: "/images/programmes/youth-02.jpg", alt: "Young adults sharing ideas in a community learning room" },
              { src: "/images/programmes/youth-03.jpg", alt: "A mentor speaking with a young woman graduate" },
              { src: "/images/programmes/youth-04.jpg", alt: "Young people collaborating on an enterprise idea" },
            ]}
          />
          <div className="col-span-12 bg-paper px-6 py-12 md:col-span-6 md:px-12 md:py-16">
            <div className="mx-auto max-w-xl">
              <span className="eyebrow">Pillar 01</span>
              <h2 className="display mt-4 text-4xl md:text-6xl">Youth &amp; Human Development</h2>
              <p className="serif-i mt-4 text-xl opacity-70">Developing people and capabilities.</p>
              <p className="mt-6 text-xl leading-relaxed md:text-xl">
                We work with unemployed youth, students, graduates, under-skilled young people and aspiring entrepreneurs. Our programmes begin with understanding their lived realities — then design pathways that build real capability, not temporary activity.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* PILLAR 02 */}
      <section className="border-t border-ink/20">
        <div className="grid grid-cols-12">
          <div className="order-2 col-span-12 bg-paper px-6 py-12 md:order-1 md:col-span-6 md:px-12 md:py-16">
            <div className="mx-auto max-w-xl">
              <span className="eyebrow">Pillar 02</span>
              <h2 className="display mt-4 text-4xl md:text-6xl">Skills &amp; Economic Opportunity</h2>
              <p className="serif-i mt-4 text-xl opacity-70">Creating pathways into economic participation.</p>
              <p className="mt-6 text-xl leading-relaxed md:text-xl">
                Training alone is not enough. We design pathways that connect skills development to workplace exposure, experience, employment, enterprise or further education. Employers are part of the ecosystem — not an afterthought.
              </p>
            </div>
          </div>
          <PillarSlideshow
            className="order-1 col-span-12 min-h-[50vh] md:order-2 md:col-span-6 md:min-h-[80vh]"
            images={[
              { src: "/images/programmes/skills-01.jpg", alt: "A trainee developing practical skills in a welding workshop" },
              { src: "/images/programmes/skills-02.jpg", alt: "A young man learning digital skills with an instructor" },
              { src: "/images/programmes/skills-03.jpg", alt: "A job seeker practicing an interview with a career coach" },
              { src: "/images/programmes/skills-04.jpg", alt: "An artisan making a product at a neighbourhood workshop" },
            ]}
          />
        </div>
      </section>

      {/* PILLAR 03 */}
      <section className="border-t border-ink/20">
        <div className="grid grid-cols-12">
          <PillarSlideshow
            className="col-span-12 min-h-[50vh] md:col-span-6 md:min-h-[80vh]"
            images={[
              { src: "/images/programmes/community-01.jpg", alt: "A community leader sharing ideas with local residents" },
              { src: "/images/programmes/community-02.jpg", alt: "Neighbours working together in a community garden" },
              { src: "/images/programmes/community-03.jpg", alt: "A facilitator listening to local residents" },
              { src: "/images/programmes/community-04.jpg", alt: "Neighbours planning together around a community map" },
            ]}
          />
          <div className="col-span-12 bg-paper px-6 py-12 md:col-span-6 md:px-12 md:py-16">
            <div className="mx-auto max-w-xl">
              <span className="eyebrow">Pillar 03</span>
              <h2 className="display mt-4 text-4xl md:text-6xl">Community Development</h2>
              <p className="serif-i mt-4 text-xl opacity-70">Supporting communities to shape their own future.</p>
              <p className="mt-6 text-xl leading-relaxed md:text-xl">
                Communities are not objects of development — they are participants in it. We work with NPOs, CBOs, youth organisations and grassroots groups to build capability, coordination and access — from within, not above.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* PILLAR 04 */}
      <section className="border-t border-ink/20">
        <div className="grid grid-cols-12">
          <div className="order-2 col-span-12 bg-ink px-6 py-12 text-paper md:order-1 md:col-span-6 md:px-12 md:py-16">
            <div className="mx-auto max-w-xl">
              <span className="eyebrow opacity-60">Pillar 04</span>
              <h2 className="display mt-4 text-4xl md:text-6xl">Partnerships &amp; Social Investment</h2>
              <p className="serif-i mt-4 text-xl opacity-70">Connecting resources to measurable outcomes.</p>
              <p className="mt-6 text-xl leading-relaxed opacity-90 md:text-xl">
                We seek partners who want to create outcomes — not simply fund activities. Corporate, government, education, philanthropic and programme partnerships all feed into a single model: insight, design, connection, delivery, measurement, scale.
              </p>
            </div>
          </div>
          <PillarSlideshow
            className="order-1 col-span-12 min-h-[50vh] md:order-2 md:col-span-6 md:min-h-[80vh]"
            images={[
              { src: "/images/programmes/partnerships-01.jpg", alt: "Community and corporate partners reviewing a project together" },
              { src: "/images/programmes/partnerships-02.jpg", alt: "Community, education and public-service partners visiting a training centre" },
              { src: "/images/programmes/partnerships-03.jpg", alt: "A researcher listening to a local programme participant" },
              { src: "/images/programmes/partnerships-04.jpg", alt: "Educators and community partners talking outside a centre" },
            ]}
          />
        </div>
      </section>
    </>
  );
}
