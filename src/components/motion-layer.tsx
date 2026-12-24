"use client";

import { useEffect } from "react";
import { getLang, translateDom } from "@/lib/i18n";

/**
 * Site-wide scroll motion in the plabs spirit, added once instead of per section:
 * - section headings rise word by word out of a mask when they enter the viewport;
 * - a hairline progress bar tracks reading position.
 * Only text nodes are wrapped, so headings keep their own markup and styles.
 */
export function MotionLayer() {
  useEffect(() => {
    if (getLang() === "id") translateDom(document.body);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const headings = Array.from(document.querySelectorAll<HTMLElement>("main section h2:not([data-no-split])"));
    for (const h of headings) {
      let i = 0;
      const walker = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
      const nodes: Text[] = [];
      while (walker.nextNode()) nodes.push(walker.currentNode as Text);
      for (const node of nodes) {
        if (!node.textContent?.trim()) continue;
        const frag = document.createDocumentFragment();
        for (const part of node.textContent.split(/(\s+)/)) {
          if (!part) continue;
          if (/^\s+$/.test(part)) { frag.append(part); continue; }
          const outer = document.createElement("span");
          outer.className = "split-word";
          const inner = document.createElement("span");
          inner.textContent = part;
          inner.style.setProperty("--i", String(i++));
          outer.append(inner);
          frag.append(outer);
        }
        node.replaceWith(frag);
      }
      h.classList.add("split-ready");
    }
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("split-in"); io.unobserve(e.target); }
    }), { threshold: 0.3 });
    headings.forEach(h => io.observe(h));

    // Paragraphs, cards and lists rise softly into place, staggered within each block.
    const blocks = Array.from(document.querySelectorAll<HTMLElement>("main section p, main section li, main section article, main section dl > div"))
      .filter(el => !el.closest("[data-no-reveal], #opening-film, #unwind") && el.getBoundingClientRect().top > innerHeight);
    blocks.forEach(el => {
      const siblings = el.parentElement ? Array.from(el.parentElement.children) : [];
      el.style.setProperty("--d", `${Math.min(siblings.indexOf(el), 6) * 70}ms`);
      el.classList.add("rise");
    });
    const rio = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target as HTMLElement;
      el.classList.add("rise-in"); rio.unobserve(el);
      // Hand the element back to its own transitions (hover effects) once it has landed.
      setTimeout(() => { el.classList.remove("rise", "rise-in"); el.style.removeProperty("--d"); }, 1500);
    }), { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    blocks.forEach(el => rio.observe(el));

    const bar = document.createElement("i");
    bar.className = "scroll-progress";
    document.body.append(bar);
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - innerHeight;
        bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
      });
    };
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => { io.disconnect(); rio.disconnect(); removeEventListener("scroll", onScroll); bar.remove(); };
  }, []);
  return null;
}
