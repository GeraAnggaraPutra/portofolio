import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { WORLDS } from "@/lib/worlds/list";

const choices = [
  { href: "/drive" as const, title: "Ngurilingan Bandung", region: "Jalan kota · Bandung", image: "bandung" },
  ...WORLDS.map(w => ({ href: `/games/${w.slug}` as const, title: w.title, region: w.region, image: w.image })),
];

export function GameArcade() {
  return <section id="unwind" aria-labelledby="arcade-title" className="container-x py-12 sm:py-16">
    <p className="text-[.7rem] font-semibold uppercase tracking-[.17em] text-[#737373]">Arcade   /   06 interactive worlds</p>
    <h2 id="arcade-title" className="mt-4 text-[clamp(2.4rem,5vw,5rem)] leading-none tracking-[-.05em]">Where to <em className="font-serif text-[#275ee4]">next?</em></h2>
    <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {choices.map((choice, index) => <li className={index === 0 || index === choices.length - 1 ? "lg:col-span-2" : undefined} key={choice.title}>
        <Link href={choice.href} prefetch={false} className="group relative block aspect-[2/1] w-full overflow-hidden rounded-xl border border-white/15 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current motion-safe:transition-transform motion-safe:hover:-translate-y-1 sm:aspect-auto sm:h-60 lg:h-64">
          {/* eslint-disable-next-line @next/next/no-img-element -- local, precompressed screenshots */}
          <img src={`/games/${choice.image}.webp`} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105" />
          <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_top,rgba(6,12,18,.92),transparent_80%)]" />
          <span className="absolute inset-x-0 bottom-0 p-5 text-[#fff]">
            <span className="mono block text-[.65rem] uppercase tracking-[.16em]">{choice.region}</span>
            <span className="mt-1 flex items-center justify-between gap-2 text-xl font-medium tracking-tight">{choice.title}<ArrowRight size={18} aria-hidden="true" /></span>
          </span>
        </Link>
      </li>)}
    </ul>
  </section>;
}
