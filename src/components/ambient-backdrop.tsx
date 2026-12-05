"use client";
import { useEffect, useRef } from "react";
export function AmbientBackdrop() {
 const canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{let cancelled=false;let cleanup:(()=>void)|undefined;
 import("three").then(T=>{if(cancelled||!canvas.current)return;
 const compact=matchMedia("(max-width:700px), (pointer:coarse)").matches;
 const reduced=matchMedia("(prefers-reduced-motion:reduce)");
 const renderer=new T.WebGLRenderer({canvas:canvas.current,alpha:true,antialias:!compact,powerPreference:"low-power"});
 renderer.setPixelRatio(Math.min(devicePixelRatio,compact?1:1.5));
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(42,1,.1,80);
 const positions:number[]=[],colors:number[]=[]; const gold=new T.Color();const rows=compact?24:40,steps=compact?64:100;
 const height=(x:number,z:number)=>Math.sin(x*.25+z*.3)*1.2+Math.cos(x*.4-z*.16)*.65;
 for(let row=0;row<rows;row++){const z=-16+row*32/(rows-1);for(let i=0;i<steps;i++){const x=-22+i*44/steps,n=x+44/steps;positions.push(x,height(x,z),z,n,height(n,z),z); for(const px of [x,n]){const ridge=(height(px,z)+1.85)/3.7;const edge=Math.max(0,1-Math.pow(Math.abs(px)/22,4));gold.setRGB((.35+ridge*.4)*edge,(.24+ridge*.28)*edge,(.11+ridge*.14)*edge);colors.push(gold.r,gold.g,gold.b);}}}
 const geometry=new T.BufferGeometry();geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3)); const material=new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.2,depthWrite:false});scene.add(new T.LineSegments(geometry,material));
 let frame=0,current=0,target=0,lastTime=0;
 const draw=(now:number)=>{frame=0;if(document.hidden){lastTime=0;return;}const dt=lastTime?Math.min((now-lastTime)/1000,.05):1/60;lastTime=now;current=reduced.matches?target:current+(target-current)*(1-Math.exp(-8.5*dt));camera.position.set(Math.sin(current*Math.PI*1.2)*3.6,9+current*2,20-current*8.5);camera.lookAt(0,-1,-2-current*6);const game=document.getElementById("unwind")?.getBoundingClientRect();material.opacity=game&&game.top<innerHeight*.6&&game.bottom>innerHeight*.4?.06:.2;renderer.render(scene,camera);if(!reduced.matches&&Math.abs(target-current)>.0001)frame=requestAnimationFrame(draw);};
 const wake=()=>{target=scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight);if(!frame&&!document.hidden)frame=requestAnimationFrame(draw);};
 const resize=()=>{renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();wake();};resize();
 addEventListener("scroll",wake,{passive:true});addEventListener("resize",resize);document.addEventListener("visibilitychange",wake);reduced.addEventListener("change",wake);
 cleanup=()=>{cancelAnimationFrame(frame);removeEventListener("scroll",wake);removeEventListener("resize",resize);document.removeEventListener("visibilitychange",wake);reduced.removeEventListener("change",wake);geometry.dispose();material.dispose();renderer.dispose();};
 }).catch(()=>{});return()=>{cancelled=true;cleanup?.();};},[]);
 return <div className="ambient-backdrop" aria-hidden="true"><div className="ambient-light ambient-light-gold" style={{animation:"none"}}/><canvas ref={canvas} style={{width:"100%",height:"100%",display:"block",opacity:.7}}/></div>;
}
