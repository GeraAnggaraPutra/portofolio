import type { Project } from "@/data/portfolio";
import styles from "./portfolio-polish.module.css";
export function ProjectPreview({ project, technologiesOnly = false }: { project: Pick<Project,"title"|"stack"|"accent">; technologiesOnly?: boolean }) {
 const paths: Record<string, string[]> = {
  "UNARA People": ["Employee request", "Approval rules", "Recorded outcome"],
  "MyNusapala": ["Membership", "Payment providers", "Location sync"],
  "UNARA Asset": ["Asset register", "Inventory status", "Consistent records"],
 };
 const stages=paths[project.title] ?? (technologiesOnly ? project.stack.slice(0,3) : undefined);
 if(!stages) return null;
 return <div className={styles.preview} data-tone={project.accent}>
  <span className={styles.kicker}>{paths[project.title] ? "Conceptual workflow · Not a product screenshot" : "Technology overview · Not a product screenshot"}</span>
  <div className={styles.path}>{stages.map((stage,i)=><div key={stage}><span>0{i+1}</span><strong>{stage}</strong></div>)}</div>
  <div className={styles.tags}>{project.stack.slice(0,4).map(item=><span key={item}>{item}</span>)}</div>
 </div>;
}
export function ProjectStory({ project }: { project: Pick<Project,"problem"|"impact"|"bullets"> }) {
 return <div className={styles.story}>{[["01","Problem",project.problem],["02","Implementation",project.bullets[0]],["03","Delivered",project.impact]].map(([n,title,body])=><article key={title}><span className={styles.kicker}>{n} / {title}</span><p>{body}</p></article>)}</div>;
}
