"use client";

import { useEffect } from "react";
import { getLang, translateDom, useLang } from "@/lib/i18n";

/** Applies the saved language to static text, including content React renders later. */
export function LangLayer() {
  useEffect(() => {
    if (getLang() !== "id") return;
    document.documentElement.lang = "id";
    translateDom(document.body);
    const mo = new MutationObserver(records => {
      for (const r of records) {
        if (r.type === "characterData") { if (r.target.parentNode) translateDom(r.target.parentNode); }
        else r.addedNodes.forEach(n => { if (n.nodeType === 1) translateDom(n as Element); else if (n.parentNode) translateDom(n.parentNode); });
      }
    });
    mo.observe(document.body, { subtree: true, childList: true, characterData: true });
    return () => mo.disconnect();
  }, []);
  return null;
}

export function LangSwitch({ className = "" }: { className?: string }) {
  const lang = useLang();
  const set = (l: "en" | "id") => { if (getLang() !== l) { localStorage.setItem("lang", l); sessionStorage.setItem("skip-intro", "1"); location.reload(); } };
  return (
    <div className={`mono flex items-center gap-1 text-xs ${className}`} role="group" aria-label="Language">
      {(["en", "id"] as const).map((l, i) => (
        <span key={l} className="flex items-center gap-1">
          {i > 0 && <span className="text-zinc-500" aria-hidden="true">/</span>}
          <button type="button" onClick={() => set(l)} lang={l} aria-label={l === "en" ? "English" : "Bahasa Indonesia"}
            className="langbtn min-h-8 px-1 uppercase tracking-[0.12em] text-zinc-500 transition-colors hover:text-white data-[on=true]:text-white" data-on={lang === l} aria-pressed={lang === l}>{l}</button>
        </span>
      ))}
    </div>
  );
}
