import styles from "./arcade-art.module.css";

export function ArcadeArt({ backdrop = false }: { backdrop?: boolean }) {
  return <div aria-hidden="true" className={backdrop ? styles.sky : styles.banner}>
    <svg viewBox="0 0 520 260" fill="none" stroke="currentColor">
      {Array.from({length: 13}, (_, i) => (
        <g key={i}>
          <path opacity=".32" d={`M-140 ${20*i} H50 L155 ${70+i*10} H365 L470 ${20*i} H700`} />
          <path className={styles.flow} style={{animationDelay: `-${i*.72}s`}}
            d={`M-140 ${20*i} H50 L155 ${70+i*10} H365 L470 ${20*i} H700`} />
          <circle cx={i%2 ? 470 : 50} cy={20*i} r="3" fill="currentColor" />
        </g>
      ))}
      {!backdrop && <g className={styles.pad}>
        <ellipse cx="260" cy="138" rx="161" ry="80" strokeDasharray="3 7" transform="rotate(-20 260 138)" />
        <path fill="#153ca1" strokeWidth="3" d="M140 161 Q151 61 201 61 H319 Q369 61 380 161 Q394 253 325 192 L301 171 H219 L195 192 Q126 253 140 161Z"/>
        <path fill="#ddf7ff" strokeWidth="3" d="M140 148 Q151 48 201 48 H319 Q369 48 380 148 Q394 240 325 179 L301 158 H219 L195 179 Q126 240 140 148Z"/>
        <path stroke="#102650" strokeWidth="14" d="M175 106 H225 M200 81 V131"/>
        {["#f76d46","#2263ed","#238985","#edab2e"].map((color,i)=>
          <circle key={color} cx={320+[0,21,0,-21][i]} cy={106+[21,0,-21,0][i]} r="9" fill={color} stroke="#122445"/>)}
        <g stroke="#245ad9" strokeWidth="2">
          <path d="M245 91 L275 104 L245 117 V91 L275 78 V104 L260 130 L245 117 L275 78"/>
          {[[245,91],[275,104],[245,117],[275,78],[260,130]].map(([x,y])=><circle key={y} cx={x} cy={y} r="4" fill="#769bff"/>)}
        </g>
      </g>}
    </svg>
  </div>;
}
