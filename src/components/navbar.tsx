"use client";

import styles from "./navbar-mist.module.css";
import { Menu, X } from "lucide-react";
import { useState } from "react";
import { motion, useScroll, useSpring } from "framer-motion";
import Link from "next/link";
import { LangSwitch } from "./lang-layer";
import { navItems } from "@/data/portfolio";
import { cn } from "@/lib/cn";

export function Navbar() {
  const [open, setOpen] = useState(false);
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 30 });

  return (
    <header className="fixed inset-x-0 top-5 z-50 px-4 sm:px-8 xl:px-14">
      {/* Floating bar */}
      <div className="mx-auto max-w-screen-2xl">
        <nav className={`${styles.bar} flex h-14 items-center justify-between rounded-xl border border-white/[0.1] bg-[#eeeeee]/90 px-5 shadow-[0_8px_32px_rgba(255, 255, 255,0.5)] backdrop-blur-md sm:px-8`}>
          <span className={styles.mist} aria-hidden="true" />
          {/* Logo */}
          <Link
            href="/#home"
            className="py-3 text-sm font-semibold tracking-tight text-white transition hover:text-amber-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300"
          >
            Gera Anggara<span className="text-amber-400">.</span>
          </Link>

          {/* Nav links — desktop */}
          <div className="hidden items-center gap-8 lg:flex">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="py-3 text-sm text-zinc-300 transition hover:text-amber-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300"
              >
                {item.label}
              </Link>
            ))}
          </div>

          {/* Right spacer keeps links centered */}
          <LangSwitch className="w-28 justify-end max-lg:ml-auto max-lg:mr-2 max-lg:w-auto" />

          {/* Hamburger — mobile */}
          <button
            type="button"
            aria-label="Toggle menu"
            aria-expanded={open}
            aria-controls="mobile-navigation"
            onClick={() => setOpen((v) => !v)}
            className="grid size-11 place-items-center text-zinc-300 transition hover:text-white lg:hidden"
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </nav>

        {/* Scroll progress bar — sits flush under the nav */}
        <motion.div
          style={{ scaleX, transformOrigin: "left" }}
          className="h-[2px] rounded-full bg-amber-400/60"
        />

        {/* Mobile drawer */}
        <div
          id="mobile-navigation"
          aria-hidden={!open}
          className={cn(
            "overflow-hidden rounded-b-xl border-x border-b border-white/[0.12] bg-[#eeeeee] transition-all duration-300 lg:hidden",
            open ? "max-h-72 opacity-100" : "max-h-0 opacity-0",
          )}
        >
          <div className="flex flex-col gap-0.5 px-5 pb-4 pt-2">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                tabIndex={open ? 0 : -1}
                className="py-2.5 text-sm text-zinc-100 transition hover:text-white"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </header>
  );
}
