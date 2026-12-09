// Skate au château : petit jeu 3D (three.js r128) autour du modèle du Plan du Château.
// Une grande rampe de départ, des tremplins, un funbox, une quarter et le ravin derrière le château.
// But : marquer un maximum de points en figures et trouver les 10 bouteilles cachées.
// Chargé à la demande par l'app (page « skate ») : window.lancerSkate(boite).
(function(){
"use strict";
const NOM_MAISON="Château de Ravignan";
const APPELLATION="Bas-Armagnac";
const RECORD_CLE="skate-record";
const G=9.8, DT=1/120;

/* ---------- relief : sol du décor + modules de skate ---------- */
// u : 0 → 1 le long du module, renvoie la hauteur (m) au-dessus du sol
const smooth=t=>.5*(1+Math.cos(Math.PI*t));
const PROFILS={
  // départ : plateau, puis longue descente en douceur
  depart:(u,h)=>u<.22?h:h*smooth((u-.22)/.78),
  // tremplin : courbe qui monte jusqu'à la lèvre, puis vide
  kicker:(u,h)=>h*u*u,
  // funbox : montée, plateau, descente
  funbox:(u,h)=>u<.25?h*(1-smooth(u/.25))*1:u>.75?h*(1-smooth((1-u)/.25)):h,
  // quarter : arc de cercle jusqu'à 70°, puis plateforme
  quarter:(u,h)=>{const ux=.72;if(u>=ux)return h;const R=h/(1-Math.cos(70*Math.PI/180)),x=u/ux*R*Math.sin(70*Math.PI/180);return R-Math.sqrt(R*R-x*x);},
};
// x,z : début du module ; a : direction (0 = vers +x) ; L longueur, W largeur, h hauteur
const MODULES=[
  {type:"depart",x:-100,z:40,a:0,L:62,W:9,h:12},
  {type:"kicker",x:-14,z:40,a:0,L:5.5,W:5,h:1.7},
  {type:"funbox",x:14,z:40,a:0,L:15,W:7,h:1.4},
  {type:"kicker",x:42,z:40,a:0,L:5,W:5,h:1.5},
  {type:"quarter",x:68,z:40,a:0,L:8,W:12,h:3},
  {type:"kicker",x:-8,z:-22,a:-Math.PI/2,L:5,W:5,h:1.6},
  {type:"funbox",x:-60,z:-10,a:Math.PI/2,L:14,W:6,h:1.2},
];
MODULES.forEach(m=>{m.c=Math.cos(m.a);m.s=Math.sin(m.a);});
function hModule(m,x,z){
  const dx=x-m.x,dz=z-m.z,u=(dx*m.c+dz*m.s)/m.L,w=-dx*m.s+dz*m.c;
  if(u<0||u>1||Math.abs(w)>m.W/2)return -Infinity;
  return PROFILS[m.type](u,m.h);
}
function H(x,z){let h=hSol(x,z);for(const m of MODULES){const v=hModule(m,x,z);if(v>h)h=v;}return h;}

/* ---------- obstacles : château, perron, arbres, buis ---------- */
const MURS=[...Object.values(CH3).map(v=>({x0:v.x0-.4,x1:v.x1+.4,z0:v.z0-.4,z1:v.z1+.4,h:v.h+9})),{x0:-2.6,x1:2.6,z0:6.7,z1:8.1,h:.8}];
const RONDS=[[-30,-24,1.2],[8,-38,1.3],[34,-14,1],[-40,6,1.1],[-26,-44,1],[22,-48,1.1],[60,-6,1.1],[-50,-14,1],[-30,34,1],
  [-52,-62,1.2],[-20,-66,1],[80,-60,1.1],[18,-118,1.2],[78,-112,1]].map(([x,z,s])=>({x,z,r:.9*s,h:20}))
  .concat([0,1,2,3,4,5].map(i=>({x:-17.5+i*7,z:27,r:1.1,h:1.6})));
function bloque(x,z,y){
  if(Math.abs(x)>165||Math.abs(z)>165)return true;
  for(const b of MURS)if(x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1&&y<b.h)return true;
  for(const r of RONDS)if((x-r.x)**2+(z-r.z)**2<(r.r+.45)**2&&y<H(r.x,r.z)+r.h)return true;
  return false;
}

/* ---------- les 10 bouteilles ---------- */
// [x, z, hauteur au-dessus du sol, indice]
const CACHETTES=[
  [-70,40,1.2,"Sur la rampe de départ"],
  [-3,40,4.6,"En l'air, au-dessus du premier tremplin"],
  [21.5,40,2.8,"Sur le funbox"],
  [76.5,40,4.4,"Sur la plateforme de la quarter"],
  [0,-36,1.2,"Au fond du ravin"],
  [-8,-34,3.2,"Au-dessus du tremplin du ravin"],
  [0,12.5,1.4,"Devant le perron"],
  [36,-69,1.2,"Au milieu des vaches"],
  [58,-84,1.6,"Au-dessus de la piscine"],
  [44,-104,2.6,"Au-dessus du filet de tennis"],
];

/* ---------- textures des bouteilles (étiquettes dessinées) ---------- */
function toile(w,h,dessin){const c=document.createElement("canvas");c.width=w;c.height=h;dessin(c.getContext("2d"),w,h);const t=new THREE.CanvasTexture(c);t.anisotropy=4;return t;}
function lignesNom(){const p=NOM_MAISON.split(" de ");return p.length===2?[p[0].toUpperCase(),"de",p[1].toUpperCase()]:[NOM_MAISON.toUpperCase()];}
function texEtiquette(annee){
  return toile(256,300,(g,w,h)=>{
    g.fillStyle="#f1e8d2";g.fillRect(0,0,w,h);
    g.strokeStyle="#6b4a2f";g.lineWidth=4;g.strokeRect(8,8,w-16,h-16);g.lineWidth=1.5;g.strokeRect(15,15,w-30,h-30);
    g.fillStyle="#3b2a20";g.textAlign="center";
    g.font="600 22px Georgia, serif";g.fillText(APPELLATION.toUpperCase().replace("-"," "),w/2,48);
    g.font="italic 26px Georgia, serif";g.fillStyle="#6b2a1c";g.fillText(annee,w/2,82);
    // vignette : le château en sépia
    g.save();g.beginPath();g.ellipse(w/2,135,78,36,0,0,Math.PI*2);g.clip();
    g.fillStyle="#d8c7a4";g.fillRect(40,95,176,80);g.fillStyle="#8aa06a";g.fillRect(40,150,176,30);
    g.fillStyle="#efe3c8";g.fillRect(80,122,96,30);g.fillRect(64,116,22,36);g.fillRect(170,116,22,36);
    g.fillStyle="#4c3a30";[[64,116,22],[170,116,22]].forEach(([x,y,l])=>{g.beginPath();g.moveTo(x-2,y);g.lineTo(x+l/2,y-18);g.lineTo(x+l+2,y);g.fill();});
    g.beginPath();g.moveTo(84,122);g.lineTo(96,110);g.lineTo(160,110);g.lineTo(172,122);g.fill();
    g.fillStyle="#2f2a26";for(let i=0;i<5;i++)g.fillRect(88+i*17,130,6,8);
    g.fillStyle="#4f6b3a";[[52,150,12],[205,148,13]].forEach(([x,y,r])=>{g.beginPath();g.arc(x,y,r,0,7);g.fill();});
    g.restore();g.strokeStyle="#6b4a2f";g.lineWidth=1.5;g.beginPath();g.ellipse(w/2,135,78,36,0,0,Math.PI*2);g.stroke();
    g.fillStyle="#3b2a20";const l=lignesNom();
    if(l.length===3){g.font="600 30px Georgia, serif";g.fillText(l[0],w/2,212);g.font="italic 20px Georgia, serif";g.fillText(l[1],w/2,236);g.font="600 30px Georgia, serif";g.fillText(l[2],w/2,266);}
    else{g.font="600 26px Georgia, serif";g.fillText(l[0],w/2,240);}
  });
}
function texEcusson(){
  return toile(128,128,(g,w)=>{
    g.fillStyle="#fbfaf6";g.beginPath();g.arc(w/2,w/2,62,0,7);g.fill();g.strokeStyle="#b99a5b";g.lineWidth=4;g.stroke();
    // couronne
    g.fillStyle="#b99a5b";g.beginPath();g.moveTo(42,40);g.lineTo(48,24);g.lineTo(56,36);g.lineTo(64,20);g.lineTo(72,36);g.lineTo(80,24);g.lineTo(86,40);g.closePath();g.fill();
    // écu à la croix rouge
    g.fillStyle="#fff";g.strokeStyle="#2b2b2b";g.lineWidth=3;g.beginPath();g.moveTo(40,44);g.lineTo(88,44);g.lineTo(88,74);g.quadraticCurveTo(88,98,64,108);g.quadraticCurveTo(40,98,40,74);g.closePath();g.fill();g.stroke();
    g.fillStyle="#b3261e";g.fillRect(59,50,10,52);g.fillRect(46,64,36,10);
  });
}

/* ---------- modèle de bouteille (70 cl, épaules hautes, long col, capsule verte) ---------- */
function creerBouteille(annee,ecusson){
  const T=THREE,b=new T.Group();
  const profil=[[0,0],[.15,0],[.168,.02],[.17,.56],[.162,.61],[.12,.69],[.072,.75],[.056,.79],[.055,.97],[.061,.98],[.06,1]].map(([r,y])=>new T.Vector2(r,y));
  const verre=new T.Mesh(new T.LatheGeometry(profil,28),new T.MeshPhongMaterial({color:0xdfeee8,transparent:true,opacity:.32,shininess:120,specular:0xffffff,depthWrite:false}));
  const liq=new T.Mesh(new T.LatheGeometry([[0,.012],[.158,.012],[.16,.56],[.153,.6],[.11,.67],[0,.67]].map(([r,y])=>new T.Vector2(r,y)),28),new T.MeshPhongMaterial({color:0x9a3a1a,emissive:0x3a0d02,shininess:80}));
  const capsule=new T.Mesh(new T.CylinderGeometry(.064,.062,.19,20),new T.MeshPhongMaterial({color:0x2e8a5a,shininess:70}));capsule.position.y=.905;
  const etiquette=new T.Mesh(new T.CylinderGeometry(.173,.173,.34,32,1,true,-1.15,2.3),new T.MeshLambertMaterial({map:texEtiquette(annee)}));etiquette.position.y=.29;
  const col=new T.Mesh(new T.CircleGeometry(.055,24),new T.MeshLambertMaterial({map:ecusson,transparent:true}));col.position.set(0,.665,.128);col.rotation.x=-.62;
  [liq,verre,capsule,etiquette,col].forEach(o=>b.add(o));
  // halo doré pour la repérer de loin
  const halo=new T.Mesh(new T.RingGeometry(.32,.42,32),new T.MeshBasicMaterial({color:0xf5c560,transparent:true,opacity:.55,side:T.DoubleSide,depthWrite:false}));
  halo.rotation.x=-Math.PI/2;halo.position.y=.02;b.add(halo);b.userData.halo=halo;
  return b;
}

/* ---------- skateur ---------- */
function creerSkateur(){
  const T=THREE,M=c=>new T.MeshLambertMaterial({color:c}),box=(g,w,h,d,x,y,z,m)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;g.add(o);return o;};
  const s=new T.Group(),planche=new T.Group(),corps=new T.Group();s.add(planche);s.add(corps);
  box(planche,.26,.04,.9,0,.12,0,M(0x2b2b2b));box(planche,.24,.012,.86,0,.145,0,M(0xe0b35a));
  [[.3],[-.3]].forEach(([z])=>{box(planche,.2,.04,.05,0,.08,z,M(0xb8bcc2));[-.11,.11].forEach(x=>{const r=new T.Mesh(new T.CylinderGeometry(.035,.035,.04,10),M(0xf3efe6));r.rotation.z=Math.PI/2;r.position.set(x,.04,z);planche.add(r);});});
  const peau=M(0xe8b896),jean=M(0x2e3f5c),haut=M(0x7b2a22),casq=M(0x1f2a33);
  const jg=box(corps,.13,.78,.13,0,.55,.17,jean),jd=box(corps,.13,.78,.13,0,.55,-.17,jean);
  box(corps,.24,.54,.42,0,1.2,0,haut);
  const tete=new T.Mesh(new T.SphereGeometry(.14,14,10),peau);tete.position.set(0,1.62,0);tete.castShadow=true;corps.add(tete);
  const casque=new T.Mesh(new T.SphereGeometry(.155,14,8,0,Math.PI*2,0,Math.PI/2),casq);casque.position.set(0,1.64,0);corps.add(casque);
  const bg=box(corps,.1,.5,.1,0,1.2,.3,haut),bd=box(corps,.1,.5,.1,0,1.2,-.3,haut);
  bg.rotation.x=-1.1;bd.rotation.x=1.1;bg.position.set(0,1.28,.42);bd.position.set(0,1.28,-.42);
  s.userData={planche,corps,jg,jd,bg,bd};
  return s;
}

/* ---------- géométrie des modules ---------- */
function meshModule(m){
  const T=THREE,nu=m.type==="kicker"?16:m.type==="quarter"?28:m.type==="depart"?48:24,pos=[],idx=[];
  const pt=(u,w,top)=>{const lx=u*m.L,y=top?PROFILS[m.type](u,m.h):0;return [m.x+lx*m.c-w*m.s,y+.02,m.z+lx*m.s+w*m.c];};
  const W=m.W/2,add=p=>{pos.push(...p);return pos.length/3-1;};
  // dessus
  for(let i=0;i<nu;i++){const u0=i/nu,u1=(i+1)/nu;const a=add(pt(u0,-W,1)),b=add(pt(u1,-W,1)),c=add(pt(u1,W,1)),d=add(pt(u0,W,1));idx.push(a,c,b,a,d,c);}
  // côtés
  [-W,W].forEach(w=>{for(let i=0;i<nu;i++){const u0=i/nu,u1=(i+1)/nu;const a=add(pt(u0,w,0)),b=add(pt(u1,w,0)),c=add(pt(u1,w,1)),d=add(pt(u0,w,1));if(w<0)idx.push(a,b,c,a,c,d);else idx.push(a,c,b,a,d,c);}});
  // bouts
  [0,1].forEach(u=>{const a=add(pt(u,-W,0)),b=add(pt(u,W,0)),c=add(pt(u,W,1)),d=add(pt(u,-W,1));if(u)idx.push(a,b,c,a,c,d);else idx.push(a,c,b,a,d,c);});
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  const o=new T.Mesh(g,new T.MeshLambertMaterial({color:m.type==="depart"?0xb98a5c:0xc9a57a,side:T.DoubleSide}));o.castShadow=true;o.receiveShadow=true;
  return o;
}

/* ---------- le jeu ---------- */
window.lancerSkate=function(box){
  window.lancerSkate.bouteille=()=>creerBouteille("1983",texEcusson());
  const T=THREE;
  box.innerHTML="";
  const renderer=new T.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  box.appendChild(renderer.domElement);
  const scene=new T.Scene();scene.background=new T.Color(0xcfe3f2);scene.fog=new T.Fog(0xcfe3f2,90,260);
  const camera=new T.PerspectiveCamera(62,16/10,.1,600);
  const {sun}=decorChateau(scene);sun.shadow.camera.left=sun.shadow.camera.bottom=-40;sun.shadow.camera.right=sun.shadow.camera.top=40;sun.shadow.camera.updateProjectionMatrix();scene.add(sun.target);
  MODULES.forEach(m=>scene.add(meshModule(m)));
  // lisse métallique en haut de la quarter, poteaux sous la plateforme de départ
  {const q=MODULES[4],r=new T.Mesh(new T.CylinderGeometry(.06,.06,q.W,10),new T.MeshPhongMaterial({color:0xcfd4da,shininess:90}));r.rotation.x=Math.PI/2;r.position.set(q.x+q.L*.72,q.h+.05,q.z);scene.add(r);}

  const ecusson=texEcusson();
  const annees=(typeof MILL!=="undefined"?MILL.map(m=>m.an):[]).concat(["1981","1983","1985","1989","1991","1992","1993","1999","2004","2010"]);
  const bouteilles=CACHETTES.map(([x,z,dy,indice],i)=>{const b=creerBouteille(annees[i%annees.length],ecusson);b.scale.setScalar(1.35);const y=H(x,z)+dy;b.position.set(x,y,z);b.userData.y0=y;b.userData.indice=indice;scene.add(b);return b;});

  const sk=creerSkateur();scene.add(sk);const {planche,corps,jg,jd,bg,bd}=sk.userData;

  // HUD
  const hud=document.createElement("div");hud.className="sk-hud";
  hud.innerHTML=`<div class="sk-score"><b id="sk-pts">0</b><small>points</small></div><div class="sk-info"><span id="sk-btl">🍾 0 / 10</span><span id="sk-temps">0:00</span><span id="sk-pres"></span></div><div class="sk-msg" id="sk-msg"></div>`;
  box.appendChild(hud);
  const tactile=document.createElement("div");tactile.className="sk-touches";
  tactile.innerHTML=`<div><button data-k="gauche" aria-label="Tourner à gauche">◀</button><button data-k="droite" aria-label="Tourner à droite">▶</button></div><div><button data-k="haut" aria-label="Pousser ou kickflip">▲</button><button data-k="bas" aria-label="Freiner ou grab">▼</button><button data-k="saut" class="sk-saut" aria-label="Sauter">Saut</button></div>`;
  box.appendChild(tactile);
  const outils=document.createElement("div");outils.className="sk-outils";
  outils.innerHTML=`<button id="sk-depart" title="Revenir en haut de la rampe (R)">↺ Départ</button><button id="sk-plein" title="Plein écran">⛶</button>`;
  box.appendChild(outils);
  const ecran=document.createElement("div");ecran.className="sk-ecran";box.appendChild(ecran);
  const $=id=>box.querySelector("#"+id);

  // commandes
  const touches={gauche:0,droite:0,haut:0,bas:0,saut:0};
  const CLAVIER={ArrowLeft:"gauche",KeyA:"gauche",KeyQ:"gauche",ArrowRight:"droite",KeyD:"droite",ArrowUp:"haut",KeyW:"haut",KeyZ:"haut",ArrowDown:"bas",KeyS:"bas",Space:"saut"};
  const actif=()=>box.isConnected&&!ecran.classList.contains("on");
  const kd=e=>{if(!box.isConnected)return;const k=CLAVIER[e.code];if(e.code==="KeyR"&&actif()){depart();return;}if(!k||!actif())return;e.preventDefault();if(!touches[k]&&k==="saut")ollie();if(!touches[k]&&k==="haut")flipDemande();touches[k]=1;};
  const ku=e=>{const k=CLAVIER[e.code];if(k)touches[k]=0;};
  window.addEventListener("keydown",kd);window.addEventListener("keyup",ku);
  tactile.querySelectorAll("button").forEach(b=>{const k=b.dataset.k;
    b.addEventListener("pointerdown",e=>{e.preventDefault();b.setPointerCapture?.(e.pointerId);if(k==="saut")ollie();if(k==="haut")flipDemande();touches[k]=1;});
    ["pointerup","pointercancel","pointerleave"].forEach(ev=>b.addEventListener(ev,()=>{touches[k]=0;}));});
  $("sk-depart").onclick=()=>depart();
  $("sk-plein").onclick=()=>{const f=document.fullscreenElement;if(f)document.exitFullscreen?.();else (box.requestFullscreen||box.webkitRequestFullscreen)?.call(box);};

  // état
  const DEP=MODULES[0];
  let J,score=0,trouvees=0,t0=0,tJeu=0,enCours=false,msgT=0;
  function depart(){
    J={x:DEP.x+DEP.L*.2,z:DEP.z,y:DEP.h,cap:Math.atan2(DEP.c,DEP.s),s:0,sol:true,vx:0,vy:0,vz:0,pente:0,spin:0,spinV:0,flip:0,flips:0,enFlip:false,grab:0,air:0,chute:0,figures:[]};
    J.y=H(J.x,J.z);J.s=2;
  }
  function ollie(){if(!J||J.chute>0||!J.sol)return;decolle(6.2);J.figures.push("Ollie");}
  function flipDemande(){if(J&&!J.sol&&!J.enFlip&&J.chute<=0){J.enFlip=true;J.flip=0;}}
  function decolle(saut){const dx=Math.sin(J.cap),dz=Math.cos(J.cap);J.vx=dx*J.s;J.vz=dz*J.s;J.vy=J.s*J.pente+saut;J.sol=false;J.air=0;J.spin=0;J.flips=0;J.grab=0;J.enFlip=false;J.figures=J.figures.filter(f=>f==="Ollie"&&saut>0);}
  function message(t,ms=1600){const m=$("sk-msg");m.textContent=t;m.classList.add("on");msgT=performance.now()+ms;}
  function atterrit(h){
    const k=Math.round(J.spin/Math.PI),err=Math.abs(J.spin-k*Math.PI);
    if(J.enFlip||err>.62){J.y=h;J.sol=true;J.s=0;J.chute=1.3;J.spin=0;J.figures=[];message("💥 Chute !");return;}
    J.cap+=k*Math.PI;J.spin=0;
    J.s=J.vx*Math.sin(J.cap)+J.vz*Math.cos(J.cap);J.y=h;J.sol=true;
    const f=[],pts=[];
    if(J.figures.includes("Ollie")&&J.air>.35){f.push("Ollie");pts.push(100);}
    if(Math.abs(k)>=1){f.push((Math.abs(k)*180)+"°");pts.push(Math.abs(k)*200);}
    if(J.flips){f.push(J.flips>1?J.flips+"× Kickflip":"Kickflip");pts.push(J.flips*300);}
    if(J.grab>.15){f.push("Grab");pts.push(150+Math.round(J.grab*400));}
    if(J.air>.9){f.push("Air "+J.air.toFixed(1)+" s");pts.push(Math.round(J.air*80));}
    if(f.length){const tot=pts.reduce((a,b)=>a+b,0)*f.length;score+=tot;message(f.join(" + ")+(f.length>1?` ×${f.length}`:"")+`  +${tot.toLocaleString("fr-FR")}`);}
    if(k%2)message((f.length?$("sk-msg").textContent+" · ":"")+"Fakie");
    J.figures=[];J.flips=0;J.grab=0;
  }
  function pas(dt){
    if(J.chute>0){J.chute-=dt;J.s*=.9;return;}
    const dx=Math.sin(J.cap),dz=Math.cos(J.cap);
    if(J.sol){
      const tourne=(touches.droite-touches.gauche)*(2.1-Math.min(1.1,Math.abs(J.s)/20));J.cap-=tourne*dt;
      // pente mesurée derrière soi (dans le sens de la marche) : juste avant une lèvre, on garde la pente du tremplin
      const e=.35*(J.s<0?-1:1),pente=(H(J.x,J.z)-H(J.x-dx*e,J.z-dz*e))/e;J.pente=pente;
      let a=-G*pente/Math.sqrt(1+pente*pente);
      if(touches.haut&&Math.abs(pente)<.25&&J.s<11)a+=6;
      if(touches.bas)a-=Math.sign(J.s)*10;
      a-=Math.sign(J.s)*(.12+.003*J.s*J.s);
      J.s+=a*dt;if(touches.bas&&Math.abs(J.s)<.3)J.s=0;J.s=Math.max(-20,Math.min(24,J.s));
      const nx=J.x+dx*J.s*dt,nz=J.z+dz*J.s*dt,nh=H(nx,nz);
      if(nh-J.y>.9||bloque(nx,nz,J.y+.5)){J.s=-.35*J.s;return;}
      // la piste s'arrête net (lèvre d'un tremplin, bord de plateforme) : on décolle
      if(nh<J.y-.3){J.x=nx;J.z=nz;decolle(0);J.y+=J.vy*dt;return;}
      J.x=nx;J.z=nz;J.y=nh;
    }else{
      J.air+=dt;J.vy-=G*dt;
      const sp=touches.droite-touches.gauche;J.spin-=sp*5.2*dt;
      if(J.enFlip){J.flip+=dt/.42;if(J.flip>=1){J.flip=0;J.enFlip=false;J.flips++;}}
      if(touches.bas)J.grab+=dt;
      const nx=J.x+J.vx*dt,nz=J.z+J.vz*dt;
      if(bloque(nx,nz,J.y+.5)){J.vx*=-.3;J.vz*=-.3;}else{J.x=nx;J.z=nz;}
      J.y+=J.vy*dt;const h=H(J.x,J.z);
      if(J.y<=h&&J.vy<=0)atterrit(h);
      else if(J.y<h){J.y=h;J.vy=Math.max(J.vy,0);}
    }
  }
  function ramasser(){
    bouteilles.forEach(b=>{if(!b.visible)return;const d=Math.hypot(b.position.x-J.x,b.position.y+.6-(J.y+.9),b.position.z-J.z);
      if(d<1.9){b.visible=false;trouvees++;score+=1000;message(`🍾 Bouteille ${trouvees}/10 : ${b.userData.indice}  +1 000`,2200);son();if(trouvees===10)fin();}});
  }
  let audio=null;function son(){try{audio=audio||new Audio("sons/yippee.mp3");audio.currentTime=1;audio.volume=.6;audio.play().catch(()=>{});setTimeout(()=>audio.pause(),1400);}catch(e){}}
  const fmtT=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
  function record(){try{return JSON.parse(localStorage.getItem(RECORD_CLE)||"null");}catch(e){return null;}}
  function ecranAccueil(){
    const r=record();
    ecran.innerHTML=`<div class="sk-carte"><p class="sk-titre">🛹 Skate au château</p>
      <p>Descends la grande rampe, enchaîne les figures autour du château et trouve les <b>10 bouteilles</b> cachées.</p>
      <ul><li><b>▲</b> pousser · <b>▼</b> freiner · <b>◀ ▶</b> tourner</li><li><b>Espace</b> (ou « Saut ») : ollie</li><li>En l'air : <b>▲</b> kickflip · <b>▼</b> grab · <b>◀ ▶</b> rotations (180°, 360°…)</li><li>Atterris droit (ou en fakie), sinon c'est la chute !</li><li><b>R</b> : revenir au départ</li></ul>
      ${r?`<p class="sk-rec">🏆 Record : <b>${r.score.toLocaleString("fr-FR")}</b> points${r.temps?` · 10 bouteilles en ${fmtT(r.temps)}`:""}</p>`:""}
      <button class="btn primary" id="sk-go">Jouer</button></div>`;
    ecran.classList.add("on");$("sk-go").onclick=jouer;
  }
  function jouer(){ecran.classList.remove("on");score=0;trouvees=0;tJeu=0;bouteilles.forEach(b=>b.visible=true);depart();enCours=true;message("C'est parti ! Trouve les 10 bouteilles 🍾");}
  function fin(){
    enCours=false;const r=record();const nouveau=!r||score>r.score;
    if(nouveau)try{localStorage.setItem(RECORD_CLE,JSON.stringify({score,temps:tJeu}));}catch(e){}
    setTimeout(()=>{ecran.innerHTML=`<div class="sk-carte"><p class="sk-titre">🍾 Les 10 bouteilles !</p><p>Score : <b>${score.toLocaleString("fr-FR")}</b> points · temps : <b>${fmtT(tJeu)}</b></p>${nouveau?"<p class=\"sk-rec\">🏆 Nouveau record !</p>":`<p class="sk-rec">Record : ${r.score.toLocaleString("fr-FR")} points</p>`}<button class="btn primary" id="sk-go">Rejouer</button></div>`;ecran.classList.add("on");$("sk-go").onclick=jouer;},1200);
  }

  // rendu
  const camPos=new T.Vector3(),camVise=new T.Vector3(),tmp=new T.Vector3();let lw=0,lh=0,dernier=performance.now(),acc=0;
  depart();ecranAccueil();
  box.__etat=()=>({J,score,trouvees});
  function poser(){
    sk.position.set(J.x,J.y,J.z);
    const pitch=J.sol?-Math.atan(J.pente):-Math.atan2(J.vy,Math.hypot(J.vx,J.vz))*.5;
    sk.rotation.set(0,0,0);sk.rotation.order="YXZ";sk.rotation.y=J.cap+J.spin;sk.rotation.x=pitch;
    planche.rotation.z=J.enFlip?J.flip*Math.PI*2:0;
    const accroupi=!J.sol&&touches.bas||J.chute>0?1:J.sol&&touches.bas?.5:0;
    corps.position.y=-.28*accroupi;jg.scale.y=jd.scale.y=1-.3*accroupi;
    bg.rotation.x=-1.1+accroupi*.9;bd.rotation.x=1.1-accroupi*.9*(J.sol?0:1);
    corps.rotation.z=J.chute>0?-1.2:0;
  }
  function boucle(now){
    if(!box.isConnected){window.removeEventListener("keydown",kd);window.removeEventListener("keyup",ku);renderer.dispose();return;}
    const w=box.clientWidth,h=box.clientHeight;
    if(w&&h&&(w!==lw||h!==lh)){lw=w;lh=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
    let dt=Math.min(.1,(now-dernier)/1000);dernier=now;
    if(enCours){tJeu+=dt;acc+=dt;while(acc>=DT){pas(DT);acc-=DT;}ramasser();}
    poser();
    // bouteilles qui tournent et flottent
    const t=now/1000;bouteilles.forEach((b,i)=>{if(!b.visible)return;b.rotation.y=t*1.4+i;b.position.y=b.userData.y0+Math.sin(t*2+i)*.15;b.userData.halo.material.opacity=.35+.25*Math.sin(t*3+i);});
    // caméra derrière le skateur
    const d=Math.sin(J.cap),e=Math.cos(J.cap),recul=6.5+Math.min(4,Math.abs(J.s)*.15);
    tmp.set(J.x-d*recul,Math.max(J.y,H(J.x-d*recul,J.z-e*recul))+3.2,J.z-e*recul);
    camPos.lerp(tmp,camPos.lengthSq()?Math.min(1,dt*4):1);camera.position.copy(camPos);
    camVise.lerp(tmp.set(J.x+d*2,J.y+1.1,J.z+e*2),camVise.lengthSq()?Math.min(1,dt*6):1);camera.lookAt(camVise);
    sun.position.set(J.x+34,J.y+58,J.z+46);sun.target.position.set(J.x,J.y,J.z);
    // HUD
    $("sk-pts").textContent=score.toLocaleString("fr-FR");$("sk-btl").textContent=`🍾 ${trouvees} / 10`;$("sk-temps").textContent="⏱ "+fmtT(tJeu);
    let pr=Infinity;bouteilles.forEach(b=>{if(b.visible)pr=Math.min(pr,Math.hypot(b.position.x-J.x,b.position.z-J.z));});
    $("sk-pres").textContent=pr<Infinity?(pr<12?"🔥 Brûlant !":pr<30?"♨️ Chaud":pr<60?"🌤 Tiède":"❄️ Froid"):"";
    if(msgT&&now>msgT){$("sk-msg").classList.remove("on");msgT=0;}
    renderer.render(scene,camera);
    requestAnimationFrame(boucle);
  }
  requestAnimationFrame(boucle);
};
})();
