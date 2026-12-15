import { Mark } from "../components/Logo";
import { Photo } from "../components/Photo";

export default function Partners() {
  return (
    <>
      {/* PARTNERS HERO */}
      <section className="relative min-h-[70vh] border-t border-ink/20">
        <Photo src="/images/city.jpg" alt="South African urban landscape" priority eager sizes="100vw" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/30 to-ink/60" />
        <div className="relative z-10 flex min-h-[70vh] flex-col justify-end px-6 pb-16 pt-28 md:px-12 md:pb-20 md:pt-36">
          <div className="mx-auto max-w-[1600px] w-full">
            <p className="eyebrow text-paper/60">Partners</p>
            <h1 className="display mt-4 text-6xl text-paper md:text-[10vw] md:leading-[0.85]">The ecosystem. Not the island.</h1>
          </div>
        </div>
      </section>

      {/* ECOSYSTEM */}
      <section className="border-t border-ink/20 bg-paper px-6 py-16 md:px-12 md:py-28">
        <div className="mx-auto max-w-[1600px] grid grid-cols-12 gap-8 md:gap-16">
          <div className="col-span-12 md:col-span-5">
            <h2 className="display text-5xl md:text-7xl">Our partner ecosystem</h2>
            <p className="serif-i mt-6 text-2xl opacity-70 md:text-3xl">We connect government, private sector, education, NPOs and communities — not above them, but between them.</p>
          </div>
          <div className="col-span-12 md:col-span-7">
            {/* DESKTOP — hub-and-spoke connector diagram */}
            <div className="relative hidden min-h-[540px] w-full md:block lg:min-h-[600px]">
              {/* spokes */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 h-full w-full text-ink/20"
                fill="none"
                aria-hidden="true"
              >
                <line x1="50" y1="52" x2="50" y2="12" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
                <line x1="50" y1="52" x2="17" y2="47" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
                <line x1="50" y1="52" x2="83" y2="47" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
                <line x1="50" y1="52" x2="25" y2="88" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
                <line x1="50" y1="52" x2="75" y2="88" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
              </svg>

              {/* centre hub */}
              <div className="absolute left-1/2 top-[52%] z-10 w-[28%] min-w-[168px] max-w-[240px] -translate-x-1/2 -translate-y-1/2">
                <div className="flex h-full flex-col items-center gap-3 border border-ink bg-ink px-5 py-6 text-center text-paper">
                  <span className="h-[3px] w-10 self-stretch bg-earth" aria-hidden="true" />
                  <Mark className="h-8 w-auto text-paper" stroke={16} />
                  <p className="font-sans text-sm font-semibold uppercase tracking-[0.22em]">Mpho Madikwane</p>
                  <p className="serif-i text-base text-paper/70">Not above — between them.</p>
                </div>
              </div>

              {/* sector nodes */}
              {[
                { n: "01", label: "Government", x: 50, y: 12 },
                { n: "02", label: "Private Sector", x: 17, y: 47 },
                { n: "03", label: "Education", x: 83, y: 47 },
                { n: "04", label: "NPOs", x: 25, y: 89 },
                { n: "05", label: "Communities", x: 75, y: 89 },
              ].map((node) => (
                <div
                  key={node.label}
                  className="absolute z-10 flex h-[78px] w-[34%] max-w-[220px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-1.5 border border-ink/25 bg-paper px-3 py-3 text-center transition-colors duration-300 hover:border-ink hover:bg-ink hover:text-paper"
                  style={{ left: `${node.x}%`, top: `${node.y}%` }}
                >
                  <span className="eyebrow mono-num text-xs opacity-50">{node.n}</span>
                  <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.14em] md:text-xs">{node.label}</span>
                </div>
              ))}
            </div>

            {/* MOBILE — stacked hub + node cards */}
            <div className="flex flex-col items-center md:hidden">
              <div className="flex w-full flex-col items-center gap-3 border border-ink bg-ink px-6 py-8 text-center text-paper">
                <span className="h-[3px] w-10 bg-earth" aria-hidden="true" />
                <Mark className="h-8 w-auto" stroke={16} />
                <p className="font-sans text-sm font-semibold uppercase tracking-[0.22em]">Mpho Madikwane</p>
                <p className="serif-i text-base text-paper/70">Not above — between them.</p>
              </div>
              <div className="h-8 w-px bg-ink/25" aria-hidden="true" />
              <div className="grid w-full grid-cols-2 gap-3">
                {[
                  { n: "01", label: "Government" },
                  { n: "02", label: "Private Sector" },
                  { n: "03", label: "Education" },
                  { n: "04", label: "NPOs" },
                  { n: "05", label: "Communities" },
                ].map((node, i) => (
                  <div
                    key={node.label}
                    className={`flex flex-col items-center justify-center gap-1.5 border border-ink/25 bg-paper px-3 py-4 text-center transition-colors duration-300 hover:border-ink hover:bg-ink hover:text-paper ${
                      i === 4 ? "col-span-2" : ""
                    }`}
                  >
                    <span className="eyebrow mono-num text-xs opacity-50">{node.n}</span>
                    <span className="font-sans text-sm font-semibold uppercase tracking-[0.14em]">{node.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PARTNER CATEGORIES */}
      <section className="border-t border-ink/20 bg-paper px-6 py-16 md:px-12 md:py-24">
        <div className="mx-auto max-w-[1600px]">
          <h2 className="display text-4xl md:text-6xl">Who we work with</h2>
          <div className="mt-10 grid grid-cols-1 gap-px bg-ink md:grid-cols-4">
            {[
              { title: "Government", desc: "Community-connected partner for programme implementation, stakeholder coordination, and alignment with development objectives.", img: "/images/city.jpg" },
              { title: "Private Sector", desc: "Social investment to measurable community outcomes — from funding and expertise to employment pathways and mentorship.", img: "/images/enterprise.jpg" },
              { title: "Education & Training", desc: "A pathway to community participants — connecting institutions with the people and programmes they serve.", img: "/images/skills.jpg" },
              { title: "NPOs & CBOs", desc: "Not competitors. Implementation partners, community partners, specialist partners, knowledge partners and referral partners.", img: "/images/community.jpg" },
            ].map((p) => (
              <a key={p.title} href="#" className="group relative overflow-hidden bg-paper min-h-[380px] md:min-h-[520px]">
                <Photo src={p.img} alt={p.title} sizes="(min-width: 768px) 25vw, 100vw" className="absolute inset-0 h-full w-full object-cover opacity-20 transition-opacity duration-500 group-hover:opacity-10" />
                <div className="relative z-10 flex h-full flex-col justify-between p-6 md:p-8">
                  <span className="eyebrow opacity-40">Partner</span>
                  <div>
                    <h3 className="display text-3xl md:text-5xl">{p.title}</h3>
                    <p className="serif-i mt-4 text-xl md:text-xl opacity-70">{p.desc}</p>
                  </div>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
