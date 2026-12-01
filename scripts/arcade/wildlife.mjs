import * as T from "three";

// Articulated animals baked into small sheets for the existing canvas renderer.
function animal(rabbit) {
  const root = new T.Group();
  const furCanvas = document.createElement("canvas");
  furCanvas.width = 256;
  furCanvas.height = 128;
  const ctx = furCanvas.getContext("2d");
  ctx.fillStyle = rabbit ? "#87745e" : "#b17a4c";
  ctx.fillRect(0, 0, 256, 128);
  let seed = 721;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 7000; i++) {
    ctx.strokeStyle = rand() > .5 ? "#e1c49c40" : "#3d2a2630";
    const x = rand() * 256, y = rand() * 128;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 1, y + 3); ctx.stroke();
  }
  if (!rabbit) {
    ctx.fillStyle = "#f0dfb2";
    for (let i = 0; i < 70; i++) {
      ctx.beginPath(); ctx.ellipse(rand() * 256, 30 + rand() * 68, 2.4, 1.8, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  const texture = new T.CanvasTexture(furCanvas);
  texture.colorSpace = T.SRGBColorSpace;
  const fur = new T.MeshStandardMaterial({map:texture, roughness:.96});
  const plain = color => new T.MeshStandardMaterial({color,roughness:.88});
  const dark = plain("#28231f"), cream = plain("#cbbf9e"), pink = plain("#987c73");
  const sphere = new T.SphereGeometry(1, 20, 14);
  function oval(parent, material, x,y,z, sx,sy,sz) {
    const mesh=new T.Mesh(sphere,material);
    mesh.position.set(x,y,z); mesh.scale.set(sx,sy,sz);parent.add(mesh);return mesh;
  }
  function joint(parent,x,y,z) {
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
  }
  const torso = joint(root,0,rabbit ? .38 : .73,0);
  oval(torso,fur,0,0,0,rabbit?.27:.25,rabbit?.28:.31,rabbit?.44:.53);
  oval(torso,cream,0,-.13,-.07,.19,.13,.34);
  const neck=joint(torso,0,.12,-.36);
  oval(neck,fur,0,.11,-.06,.16,rabbit?.16:.29,.17);
  const head=joint(neck,0,rabbit?.12:.31,-.13);
  oval(head,fur,0,0,-.08,.17,.17,.22);
  oval(head,cream,0,-.06,-.23,.11,.09,.16);
  oval(head,dark,0,-.03,-.37,.055,.04,.025);
  const ears=[];
  for(const side of [-1,1]){
    oval(head,dark,side*.145,.045,-.17,.026,.035,.03);
    oval(head,plain("#fff4d6"),side*.157,.057,-.183,.006,.008,.005);
    const ear=joint(head,side*.11,.12,.015);
    ear.rotation.z=-side*.35;
    oval(ear,fur,0,rabbit?.22:.14,0,.065,rabbit?.25:.16,.045);
    oval(ear,pink,0,rabbit?.24:.15,-.035,.035,rabbit?.19:.11,.012);
    ears.push(ear);
  }
  const tail=joint(torso,0,.08,.43);
  oval(tail,cream,0,.02,.045,rabbit?.1:.06,.08,rabbit?.1:.17);
  const legs=[];
  for(const side of [-1,1])for(const rear of [false,true]){
    const leg=joint(torso,side*.19,-.08,rear?.32:-.32);
    const upper=rabbit?.17:.29, lower=rabbit?.14:.29;
    oval(leg,fur,0,-upper/2,0,rabbit&&rear?.12:.055,upper*.68,rabbit&&rear?.14:.07);
    const knee=joint(leg,0,-upper,0);
    oval(knee,fur,0,-lower/2,.015,.035,lower*.6,.04);
    oval(knee,rabbit?fur:dark,0,-lower,-.05,rabbit?.065:.044,.045,rabbit?.14:.075);
    legs.push({leg,knee,side,rear});
  }
  root.position.y=-.56;
  return {root,pose(phase,grazing=false){
    torso.position.y=(rabbit?.38:.73)+(grazing?Math.sin(phase)*.004:Math.cos(phase*2)*.012);
    torso.rotation.x=grazing?.04:Math.sin(phase)*.018;
    for(const {leg,knee,side,rear} of legs){
      const step=phase+(side===1?Math.PI:0)+(rear?Math.PI:0);
      leg.rotation.x=grazing?0:Math.sin(step)*(rabbit?.42:.36);
      knee.rotation.x=grazing?.06:Math.max(0,-Math.sin(step))*.58;
    }
    neck.rotation.x=grazing?-.8+Math.sin(phase)*.08:Math.sin(phase)*.025;
    head.rotation.y=Math.sin(phase*.5)*.12;
    head.rotation.x=grazing?-.25:0;
    ears.forEach((e,i)=>e.rotation.x=Math.sin(phase+i*2)*.13);
    tail.rotation.y=Math.sin(phase*2)*.22;
  }};
}

export const rabbit = () => animal(true);
export const fawn = () => animal(false);
