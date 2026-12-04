import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { careerCompanies } from "@/data/career";
import { SectionHeader } from "./section-header";
import styles from "./career-timeline.module.css";

export function CareerTimeline() {
  return (
    <section id="experience" className="container-x py-24 sm:py-32" aria-label="Work experience">
      <SectionHeader eyebrow="Experience" title="The work behind the projects."
        description="From client applications at PLABS.ID to independently engineering HR services at Nusapala. Two teams, with a closer look at what I built in each." />
      <div className={styles.timeline}>
        {careerCompanies.map((company, index) => (
          <article className={styles.company} key={company.id} aria-labelledby={company.id + "-title"}>
            <div className={styles.meta}>
              <span className={styles.period}>{company.period}</span>
              <span className={styles.role}>{company.role}</span>
              <span className={styles.tenure}>{index === 0 ? "Current role" : "Intern → Junior → Software Engineer"}</span>
            </div>
            <div className={styles.content}>
              <h3 id={company.id + "-title"}>{company.name}</h3>
              <p className={styles.summary}>{company.summary}</p>
              <ul className={styles.stack} aria-label="Technologies used">
                {company.stack.map(tech => <li key={tech}>{tech}</li>)}
              </ul>
              <details className={styles.details}>
                <summary><span className={styles.closed}>View responsibilities & projects</span><span className={styles.open}>Hide responsibilities & projects</span><ChevronDown size={18} aria-hidden="true" /></summary>
                <div className={styles.responsibilities}>
                  {company.details.map(([title, body]) => (
                    <div key={title}><h4>{title}</h4><p>{body}</p></div>
                  ))}
                  {index === 0 && <Link href="/projects/unara-people" className={styles.caseLink}>Read the UNARA People case study</Link>}
                </div>
              </details>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
