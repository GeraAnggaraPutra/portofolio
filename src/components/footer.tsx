import { ArrowUp } from "lucide-react";
import styles from "./footer.module.css";

/** A fresh morning valley drawn in SVG; the sky fades out of the page so there is no seam. */
export function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.scene} aria-hidden="true">
        <span className={styles.sun} />
        <span className={`${styles.cloud} ${styles.c1}`} />
        <span className={`${styles.cloud} ${styles.c2}`} />
        <span className={`${styles.cloud} ${styles.c3}`} />
        <svg className={styles.birds} viewBox="0 0 120 40"><path d="M4 18q6-6 12 0q6-6 12 0M44 8q5-5 10 0q5-5 10 0M80 24q4-4 8 0q4-4 8 0" /></svg>
        <svg className={styles.hills} viewBox="0 0 1440 420" preserveAspectRatio="none">
          <path className={styles.far} d="M0 230 C160 170 300 200 430 160 C560 120 700 190 840 150 C980 110 1120 170 1250 140 C1340 120 1400 130 1440 125 V420 H0Z" />
          <path className={styles.mid} d="M0 290 C140 240 280 270 420 235 C600 190 720 270 900 230 C1060 195 1200 250 1440 205 V420 H0Z" />
          <path className={styles.near} d="M0 350 C200 300 360 340 560 310 C760 280 900 340 1100 315 C1260 296 1360 320 1440 305 V420 H0Z" />
        </svg>
        <span className={`${styles.mist} ${styles.m1}`} />
        <span className={`${styles.mist} ${styles.m2}`} />
      </div>
      <a href="#" className={styles.backToTop}>
        Back to the top
        <span className={styles.arrow} aria-hidden="true">
          <ArrowUp strokeWidth={1.25} />
        </span>
      </a>
    </footer>
  );
}
