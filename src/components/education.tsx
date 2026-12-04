"use client";

import { GraduationCap } from "lucide-react";
import { education } from "@/data/portfolio";
import { SectionHeader } from "./section-header";
import { Reveal } from "./reveal";

export function Education() {
  const edu = education[0];

  return (
    <section id="education" className="container-x py-24 sm:py-32">
      <SectionHeader
        eyebrow="Education"
        title="Education & foundations."
        description="Vocational training in Bandung, Indonesia, with a focus on web applications and relational databases."
      />

      <Reveal>
        <div className="group relative overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02] p-6 transition hover:border-amber-500/20 hover:bg-amber-950/10 sm:p-8">
          {/* Top accent */}
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-500/40 to-transparent" />

          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="grid size-11 shrink-0 place-items-center rounded-2xl border border-amber-500/20 bg-amber-950/20 text-amber-300">
                <GraduationCap size={20} />
              </div>
              <div>
                <p className="mono text-[0.6rem] uppercase tracking-[0.2em] text-zinc-400">
                  {edu.major}
                </p>
                <h3 className="mt-1 text-lg font-semibold text-white sm:text-xl">
                  {edu.school}
                </h3>
              </div>
            </div>

            <p className="mono shrink-0 text-xs text-zinc-400 sm:mt-1">{edu.period}</p>
          </div>

          <p className="mt-5 text-sm leading-6 text-zinc-400 sm:pl-[3.75rem]">
            {edu.description}
          </p>
          <div className="mt-6 border-t border-white/10 pt-5 sm:ml-[3.75rem]">
            <h4 className="font-semibold text-white">School project · Car Rental System</h4>
            <p className="mt-2 max-w-3xl text-sm leading-7 text-zinc-300">
              A classmate and I built a Laravel application for managing bookings, vehicle availability
              and customer records. We connected a MySQL database to a Blade and Bootstrap interface
              so an administrator could track reservations and update a vehicle’s status in one place.
            </p>
            <a className="mt-3 inline-flex min-h-11 items-center text-sm text-amber-300 underline underline-offset-4" href="https://github.com/GeraAnggaraPutra/Rental-Mobil">View the school project on GitHub</a>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
