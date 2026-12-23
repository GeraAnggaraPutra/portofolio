import { ArrowUp, ArrowUpRight } from "lucide-react";
import { FooterTerrain } from "./footer-terrain";
import { HoverScramble } from "./scramble-text";
import styles from "./footer.module.css";

const channels = [
  { label: "GitHub", href: "https://github.com/GeraAnggaraPutra" },
  { label: "LinkedIn", href: "https://linkedin.com/in/gera-anggara-putra" },
  { label: "Instagram", href: "https://www.instagram.com/anggaragera" },
];

function BackToTop() {
  return (
    <a href="#" className={styles.backToTop}>
      Back to the top
      <span className={styles.arrow} aria-hidden="true"><ArrowUp strokeWidth={1.25} /></span>
    </a>
  );
}

export function Footer({ variant = "default" }: { variant?: "default" | "contact" }) {
  if (variant === "contact") {
    const words = ["Reliable systems", "Clear APIs", "Calm production", "Built in Go"];
    return (
      <footer className={styles.contactFooter}>
        <div className={styles.mailBand} aria-hidden="true">
          <span className={styles.mailTrack}>
            {[0, 1, 2].flatMap(n => words.map(w => <span key={`${n}-${w}`}>{w}<i>✳</i></span>))}
          </span>
        </div>
        <div className={styles.contactRow}>
          <p className={styles.sign}>Gera Anggara Putra · Go backend engineer</p>
          <nav aria-label="Social links" className={styles.socials}>
            {channels.map(c => (
              <a key={c.label} href={c.href} target="_blank" rel="noopener noreferrer">
                <HoverScramble text={c.label} /><ArrowUpRight size={16} aria-hidden="true" />
              </a>
            ))}
          </nav>
        </div>
      </footer>
    );
  }
  return (
    <footer className={styles.footer}>
      <FooterTerrain />
      <BackToTop />
    </footer>
  );
}
