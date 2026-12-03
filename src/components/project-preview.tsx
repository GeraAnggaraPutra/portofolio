import type { Project } from "@/data/portfolio";
import styles from "./portfolio-polish.module.css";
export function ProjectStory({ project }: { project: Pick<Project,"problem"|"impact"|"bullets"> }) {
 return <div className={styles.story}>{[["01","Problem",project.problem],["02","Implementation",project.bullets[0]],["03","Delivered",project.impact]].map(([n,title,body])=><article key={title}><span className={styles.kicker}>{n} / {title}</span><p>{body}</p></article>)}</div>;
}
