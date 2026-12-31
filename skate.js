// ArmaRace : jeu de course 3D éducatif (three.js r128) autour du modèle du Plan du Château.
// On choisit son véhicule dans le chai (skate, vélo, tracteur, sanglier ou chevreuil), puis course à 4 en 3 tours :
// allée d'honneur, traversée du château, saut du ravin, saut de la piscine, vignes. Chaque bouteille d'armagnac donne un boost,
// chaque framboise ramassée se lance sur les autres pour les ralentir. En solo ou à plusieurs dans le salon en ligne.
// Le jeu raconte aussi l'armagnac : anecdotes pendant la course, panneaux au bord de la piste, question à l'arrivée.
// Chargé à la demande par l'app (page « skate ») et par la page /armarace, après decor3d.js : window.lancerSkate(boite) → promesse.
(function(){
"use strict";
const NOM_MAISON="Château de Ravignan";
const APPELLATION="Bas-Armagnac";
const NOM_JEU=["Arma","Race"];
const LOGO="images/blason.jpg";
const POLICE="fonts/racing-sans-one.woff2";
const RECORD_CLE="course-record", QUIZ_CLE="course-quiz", NOM_CLE="course-nom", MUSIQUE_CLE="course-musique", PRENOM_CLE="course-prenom";
const G=22, DT=1/60, TOURS=3;
const doigt=!!window.matchMedia&&matchMedia("(pointer:coarse)").matches; // téléphone ou tablette : décor allégé, accélération automatique
const borne=(v,a,b)=>Math.max(a,Math.min(b,v));
const lisse=(a,b,v)=>{const t=borne((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const ecartAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
// tirage reproductible, pour que le décor soit le même à chaque partie
function des(g){return()=>{g|=0;g=g+0x6D2B79F5|0;let t=Math.imul(g^g>>>15,1|g);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

/* ---------- anecdotes et questions (sources : contenu/region.json et contenu/aide-vente.json) ---------- */
// t : texte ; q : question posée à l'arrivée ; r : réponses, la première est la bonne
const FAITS_METIER=[
  {t:"L'armagnac est présenté comme la plus ancienne eau-de-vie de France."},
  {t:"En 1310, le cardinal Vital du Four vantait déjà les « 40 vertus » de l'eau ardente.",q:"Combien de « vertus » le cardinal Vital du Four prêtait-il à l'eau ardente en 1310 ?",r:["40","12","100"]},
  {t:"L'armagnac naît en Gascogne, dans trois départements : Gers, Landes et Lot-et-Garonne.",q:"Dans quelle région historique naît l'armagnac ?",r:["La Gascogne","La Bourgogne","La Provence"]},
  {t:"Trois terroirs : le Bas-Armagnac, l'Armagnac-Ténarèze et le Haut-Armagnac.",q:"Lequel est un terroir de l'armagnac ?",r:["La Ténarèze","La Grande Champagne","Le Médoc"]},
  {t:"L'appellation d'origine contrôlée Armagnac date de 1936.",q:"De quand date l'appellation d'origine contrôlée Armagnac ?",r:["1936","1789","1995"]},
  {t:"Dix cépages blancs sont autorisés. Quatre dominent : ugni blanc, baco, colombard et folle blanche.",q:"Lequel est un cépage de l'armagnac ?",r:["La folle blanche","Le merlot","La syrah"]},
  {t:"En Armagnac, la tradition veut une seule distillation. Le cognac, lui, est distillé deux fois.",q:"Selon la tradition en Armagnac, combien de fois distille-t-on ?",r:["Une fois","Deux fois","Trois fois"]},
  {t:"Il faut environ 5 litres de vin pour obtenir 1 litre d'eau-de-vie.",q:"Combien de litres de vin faut-il, environ, pour 1 litre d'eau-de-vie ?",r:["5 litres","1 litre","50 litres"]},
  {t:"La « part des anges » s'évapore des fûts : jusqu'à 20 % du volume en dix ans.",q:"Qu'est-ce que la « part des anges » ?",r:["Ce qui s'évapore du fût","Le premier verre servi","Le raisin laissé aux oiseaux"]},
  {t:"Un millésime ne contient que l'eau-de-vie d'une seule récolte.",q:"Que contient un armagnac millésimé ?",r:["Une seule récolte","Un mélange de dix années","Du vin de l'année"]},
  {t:"VSOP : au moins 4 ans de fût. XO : au moins 10 ans.",q:"Combien d'années de fût, au minimum, pour un XO ?",r:["10 ans","2 ans","50 ans"]},
  {t:"Une fois en bouteille, l'armagnac ne vieillit plus.",q:"Que fait l'armagnac une fois en bouteille ?",r:["Il ne vieillit plus","Il double de degré","Il devient du floc"]},
  {t:"Une bouteille d'armagnac se garde debout, à l'abri de la lumière.",q:"Comment garder une bouteille d'armagnac ?",r:["Debout","Couchée","Au congélateur"]},
  {t:"Il se vend environ 3 millions de bouteilles d'armagnac par an, contre près de 200 millions de cognac."},
  {t:"L'armagnac se déguste dans un verre tulipe, à température ambiante et sans glaçon.",q:"Dans quel verre déguster un armagnac ?",r:["Un verre tulipe","Une chope","Une flûte"]},
];
const FAITS_MAISON=[
  {t:"À Ravignan, les livres de comptes sont conservés depuis 1732.",q:"Depuis quelle année Ravignan conserve-t-il ses livres de comptes ?",r:["1732","1936","1880"]},
  {t:"« Marie-Jeanne », l'alambic ambulant de 1880, distille au domaine jour et nuit pendant au moins 3 jours.",q:"Qui est « Marie-Jeanne » ?",r:["L'alambic de 1880","La jument du domaine","Une variété de raisin"]},
  {t:"Les vignes de Ravignan poussent sur les sables fauves, des sols légers et ferrugineux.",q:"Sur quels sols poussent les vignes de Ravignan ?",r:["Des sables fauves","De la craie","Du basalte"]},
  {t:"Les millésimes de Ravignan ont au moins 12 ans quand ils sont mis en vente."},
  {t:"L'eau-de-vie sort de l'alambic autour de 55° : souple et fruitée, on l'appelle « la blanche ».",q:"Comment appelle-t-on l'eau-de-vie qui sort de l'alambic ?",r:["La blanche","La rousse","La cuvée"]},
];
const FAITS=FAITS_METIER.concat(FAITS_MAISON);
// anecdotes liées à un lieu, au premier passage : [part du tour, texte]
const FAITS_LIEUX=[[.045,"Tu traverses le château : ce manoir Louis XIII date du milieu du XVIIe siècle."],[.1,"Le nom de Ravignan viendrait des ravins qui l'entourent."],[.72,"Te voilà dans les vignes : environ 5 hectares à Ravignan."]];
// panneaux au bord de la piste : [part du tour, grand texte, petit texte]
const PANNEAUX=[[.165,"1310","Les « 40 vertus » de l'eau ardente"],[.24,"1 seule","distillation, la tradition en Armagnac"],[.385,"5 L → 1 L","5 litres de vin, 1 litre d'eau-de-vie"],[.47,"3 terroirs","Bas-Armagnac, Ténarèze, Haut-Armagnac"],[.575,"20 %","La part des anges, en dix ans de fût"],[.68,"1936","Appellation d'origine contrôlée"],[.79,"10 ans","de fût au moins pour un XO"],[.935,"1732","Les premiers livres de comptes conservés"]];
const MODERATION="L'abus d'alcool est dangereux pour la santé, à consommer avec modération. Et dans la vraie vie, boire ou conduire, il faut choisir.";

/* ---------- les 5 véhicules (4 au départ de chaque course) ---------- */
// vmax en m/s ; acc : reprise ; tour : maniabilité (rad/s) ; herbe : part de vitesse gardée hors piste ; poids : pour les chocs
const VEHICULES=[
  {id:"sanglier",nom:"Le sanglier",ico:"🐗",couleur:"#8a5a34",vmax:18.8,acc:12,tour:2.1,herbe:.8,poids:1.6,phrase:"Départ foudroyant, et il encaisse bien les chocs.",notes:[4,5,3,4]},
  {id:"chevreuil",nom:"Le chevreuil",ico:"🦌",couleur:"#e0a030",vmax:18.9,acc:10,tour:2.3,herbe:.72,poids:.9,phrase:"Vif et agile, il bondit d'un virage à l'autre.",notes:[4,4,4,3]},
  {id:"skate",nom:"Le skate",ico:"🛹",couleur:"#c0392b",vmax:18.6,acc:9,tour:2.5,herbe:.5,poids:.8,phrase:"Très maniable, mais il craint les chocs.",notes:[3,4,5,1]},
  {id:"tracteur",nom:"Le tracteur",ico:"🚜",couleur:"#3f8f4a",vmax:18.3,acc:6,tour:2.05,herbe:.95,poids:3,phrase:"Lent à lancer, mais il encaisse tout et pousse tout le monde.",notes:[2,2,3,5]},
  {id:"velo",nom:"Le vélo",ico:"🚲",couleur:"#2f6fb0",vmax:19.4,acc:7,tour:2.15,herbe:.58,poids:.8,phrase:"Le plus rapide une fois lancé.",notes:[5,3,3,2]},
];
const NOTES=["Vitesse","Reprise","Maniabilité","Solidité"];

/* ---------- circuit ---------- */
// points de passage [x, z] ; le premier est la ligne de départ, dans l'axe du château
const TRACE=[[0,40],[0,24],[0,8],[0,-8],[0,-30],[0,-54],[4,-70],[17,-82],[34,-84],[58,-84],[76,-83],[89,-75],[92,-62],[84,-50],[70,-45],[57,-38],[49,-25],[47,-8],[52,8],[63,20],[69,34],[63,47],[49,47],[38,37],[28,36],[22,45],[27,57],[38,66],[40,80],[29,92],[14,92],[3,82],[0,66],[0,54]];
const BORD=.2; // on peut dépasser de 20 cm avant de rebondir
const DEMI=5, DEMI_CH=3.3; // demi-largeur de la piste, dehors et dans le château (m)
const BASSIN={x0:52,x1:64,z0:-86.6,z1:-81.4}; // eau de la piscine
const DECK={x0:50.5,x1:65.5};                  // margelle : pas de revêtement de piste dessus
// tremplins : s = distance depuis le départ (m), L longueur, W largeur, h hauteur
const TREMPLINS=[{x:0,z:-10.3,L:5,W:6.4,h:1.15},{x:43.5,z:-84,L:7,W:9.4,h:2},{x:47.6,z:-15,L:4.5,W:6,h:.95},{x:39.5,z:70,L:4.5,W:6,h:.9}];
let MODULES=[];
function hModule(m,x,z){
  const dx=x-m.x,dz=z-m.z,u=(dx*m.c+dz*m.s)/m.L,w=-dx*m.s+dz*m.c;
  return u<0||u>1||Math.abs(w)>m.W/2?-Infinity:m.h*u*u;
}
const dansBassin=(x,z)=>x>BASSIN.x0&&x<BASSIN.x1&&z>BASSIN.z0&&z<BASSIN.z1;
function H(x,z){let h=hSol(x,z);for(const m of MODULES){const v=hModule(m,x,z);if(v>h)h=v;}return h;}

/* ---------- obstacles fixes ---------- */
const PASSAGE=3.6; // demi-largeur du passage percé dans le château (voir decorChateau)
const MURS_FIXES=[{...CH3.pg,h:30},{...CH3.pd,h:30},{x0:-12,x1:-PASSAGE,z0:-6,z1:6,h:30},{x0:PASSAGE,x1:12,z0:-6,z1:6,h:30},{x0:-4.7,x1:-PASSAGE,z0:6,z1:7.2,h:30},{x0:PASSAGE,x1:4.7,z0:6,z1:7.2,h:30}];
// arbres : [x, z, échelle, essence]
const ARBRES=[[-30,-24,1.2,"sapin"],[10,-39,1.2,"b"],[34,-14,1,"a"],[-40,6,1.1,"b"],[-26,-44,1,"a"],[22,-50,1.1,"b"],[61,-6,1.1,"sapin"],[-50,-14,1,"a"],[-30,34,1,"b"],
  [-52,-62,1.2,"sapin"],[-20,-66,1,"a"],[80,-62,1.1,"b"],[18,-118,1.2,"sapin"],[80,-112,1,"a"],[-15,-80,1.1,"a"],[108,-70,1.2,"b"],[100,-40,1.1,"a"],[76,-28,1.2,"b"],[-34,-4,.9,"a"],[82,2,1.2,"a"]];
const BUIS=[-17.5,-10.5,10.5,17.5].map(x=>[x,27]);
// bouteilles : [part du tour (0 à 1), décalage latéral en m]
const BOUTEILLES=[[.045,0],[.135,-2.4],[.135,2.4],[.19,0],[.245,-2.5],[.33,2.6],[.335,-2.6],[.39,0],[.45,-2.6],[.5,2.4],[.55,-2],[.55,2],[.62,0],[.675,-2.5],[.73,2.5],[.78,0],[.835,-2.4],[.835,2.4],[.89,0],[.95,-2],[.95,2]];

// framboises à lancer : mêmes repères que les bouteilles
const FRAMBOISES=[[.075,-1.5],[.075,1.5],[.16,0],[.215,2.4],[.285,-1.8],[.285,1.8],[.36,0],[.42,2.3],[.475,-2.3],[.585,-1.6],[.585,1.6],[.65,2.2],[.705,0],[.76,-2.2],[.81,2.2],[.865,-1.4],[.865,1.4],[.92,0]];
const FMAX=5,ENGLUE=2.3; // réserve, durée du ralentissement (s)

/* ---------- textures des bouteilles (étiquettes dessinées) ---------- */
function toile(w,h,dessin,rep){const c=document.createElement("canvas");c.width=w;c.height=h;dessin(c.getContext("2d"),w,h);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=8;if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;}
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

/* ---------- matières (rendu physique) ---------- */
const lin=c=>new THREE.Color(c).convertSRGBToLinear();
const MATS=new Map(); // une matière par réglage : les pièces qui la partagent sont ensuite fondues ensemble
const mat=(c,rough=.75,metal=0,plus)=>{const k=[c,rough,metal,plus&&plus.map?plus.map.uuid:"",plus&&plus.side||0].join();if(!MATS.has(k))MATS.set(k,new THREE.MeshStandardMaterial(Object.assign({color:lin(c),roughness:rough,metalness:metal},plus)));return MATS.get(k);};
// réunit les pièces fixes d'un groupe qui ont la même matière : beaucoup moins d'appels de dessin
function fondre(g){
  const lots=new Map();
  g.children.slice().forEach(o=>{
    if(!o.isMesh){if(o.isGroup)fondre(o);return;}
    if(o.isInstancedMesh||o.userData.mobile||o.children.length||Array.isArray(o.material)||o.material.transparent||!o.geometry.attributes.normal)return;
    const k=o.material.uuid+(o.castShadow?1:0)+(o.receiveShadow?1:0)+(o.geometry.attributes.color?"c":"");if(!lots.has(k))lots.set(k,[]);lots.get(k).push(o);
  });
  lots.forEach(l=>{if(l.length<2)return;const A={position:3,normal:3,uv:2},T=THREE,col=!!l[0].geometry.attributes.color;if(col)A.color=3;
    const geos=l.map(o=>{o.updateMatrix();const q=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();q.applyMatrix4(o.matrix);return q;}),n=geos.reduce((a,q)=>a+q.attributes.position.count,0),r=new T.BufferGeometry();
    Object.entries(A).forEach(([nom,t])=>{const d=new Float32Array(n*t);let i=0;geos.forEach(q=>{if(q.attributes[nom])d.set(q.attributes[nom].array,i);i+=q.attributes.position.count*t;});r.setAttribute(nom,new T.BufferAttribute(d,t));});
    const m=new T.Mesh(r,l[0].material);m.castShadow=l[0].castShadow;m.receiveShadow=l[0].receiveShadow;l.forEach(o=>g.remove(o));g.add(m);});
}
// bruit lissé qui se raccorde sur les bords (période p)
function bruit(p,g){const r=des(g),t=[];for(let i=0;i<p*p;i++)t.push(r());return(x,y)=>{const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b,s=u*u*(3-2*u),q=v*v*(3-2*v),k=(i,j)=>t[((i%p+p)%p)+((j%p+p)%p)*p];return (k(a,b)*(1-s)+k(a+1,b)*s)*(1-q)+(k(a,b+1)*(1-s)+k(a+1,b+1)*s)*q;};}
function fractal(g,oct,p0=4){const l=[];for(let i=0;i<oct;i++)l.push(bruit(p0<<i,g+i*17));return(u,v)=>{let s=0,a=.5,n=0;l.forEach((f,i)=>{s+=a*f(u*(p0<<i),v*(p0<<i));n+=a;a*=.55;});return s/n;};}
// texture calculée pixel par pixel : f(u,v) → [r,g,b] ou [r,g,b,a]
function pixels(w,h,f,rep){
  return toile(w,h,g=>{const d=g.createImageData(w,h);for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){const c=f(x/w,y/h,x,y);d.data[i]=c[0];d.data[i+1]=c[1];d.data[i+2]=c[2];d.data[i+3]=c[3]===undefined?255:c[3];}g.putImageData(d,0,0);},rep);
}
const T_={}; // textures partagées, créées une fois
const tex=(n,f)=>T_[n]||(T_[n]=f());
const texHerbe=()=>tex("herbe",()=>{const a=fractal(3,4,4),b=bruit(128,9),c=bruit(64,5);return pixels(512,512,(u,v)=>{const n=a(u,v),k=b(u*128,v*128),m=c(u*64,v*32),l=.55+.3*n+.32*k*m;return [118*l+18*n,142*l+6,62*l];},true);});
const texGravier=()=>tex("gravier",()=>{const a=fractal(21,4,4),b=bruit(170,8),c=bruit(85,2);return pixels(512,512,(u,v)=>{const l=.72+.2*a(u,v)+.24*(b(u*170,v*170)-.5)+.12*(c(u*85,v*85)-.5);return [222*l,190*l,140*l];},true);});
// piste : terre et gravier, avec deux traces de roues plus sombres
const texPiste=()=>tex("piste",()=>{const a=fractal(33,4,4),b=bruit(170,18),c=bruit(64,12);return pixels(512,512,(u,v)=>{
  const o=Math.exp(-(((u-.31)/.07)**2))+Math.exp(-(((u-.69)/.07)**2)),h=lisse(.09,0,Math.min(u,1-u)+.05*(a(u,v)-.5)),l=.74+.2*a(u,v)+.22*(b(u*170,v*170)-.5)+.12*(c(u*64,v*16)-.5)-.1*o;
  return [214*l*(1-h)+112*h*l*1.2,178*l*(1-h)+128*h*l*1.2,130*l*(1-h)+62*h*l*1.2];},true);});
const texPierre=()=>tex("pierre",()=>{const a=fractal(41,5,4),b=bruit(128,3),r=des(5),ton=[...Array(64)].map(r);return pixels(512,512,(u,v)=>{
  const ry=Math.floor(v*8),x=u*4+(ry%2)*.5,ix=Math.floor(x)%4,fx=x%1,fy=v*8%1,j=Math.min(Math.min(fx,1-fx)*2,Math.min(fy,1-fy)),m=lisse(.0,.05,j),l=(.86+.14*ton[ry*8+ix])*(.8+.24*a(u,v))+.07*(b(u*128,v*128)-.5);
  return [236*l*(.72+.28*m),226*l*(.7+.3*m),204*l*(.68+.32*m)];},true);});
const texArdoise=()=>tex("ardoise",()=>{const r=des(8),ton=[...Array(512)].map(r),b=bruit(128,6);return pixels(512,512,(u,v)=>{
  const ry=Math.floor(v*20),x=u*16+(ry%2)*.5,ix=Math.floor(x)%16,fx=x%1,fy=v*20%1,m=lisse(0,.09,Math.min(fx,1-fx))*lisse(0,.16,fy),l=(.8+.24*ton[(ry*16+ix)%512])*(.6+.4*m)+.12*(b(u*128,v*128)-.5);return [84*l,95*l,110*l];},true);});
const texBois=()=>tex("bois",()=>{const a=bruit(64,4),b=bruit(128,7);return pixels(256,256,(u,v)=>{const p=Math.floor(u*4),f=u*4%1,l=(.72+.12*((p*7)%4)/4+.25*a(u*64,v*4)+.1*b(u*128,v*8))*(.6+.4*lisse(0,.05,Math.min(f,1-f)));return [150*l,102*l,62*l];},true);});
const texFenetre=()=>tex("fenetre",()=>toile(128,256,(g,w,h)=>{const d=g.createLinearGradient(0,0,w,h);d.addColorStop(0,"#5d7488");d.addColorStop(.45,"#26333f");d.addColorStop(1,"#141c24");g.fillStyle=d;g.fillRect(0,0,w,h);
  g.fillStyle="#efe9db";[0,w/2-5,w-7].forEach(x=>g.fillRect(x,0,x?10:7,h));[0,h*.27-4,h*.51,h*.75,h-7].forEach(y=>g.fillRect(0,y,w,7));}));
// projette une texture à l'échelle du monde sur une géométrie dont les faces ne partagent pas leurs sommets (boîtes, toits)
function uvMonde(geo,ech){
  const p=geo.attributes.position,n=geo.attributes.normal,uv=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++){const x=Math.abs(n.getX(i)),y=Math.abs(n.getY(i)),z=Math.abs(n.getZ(i)),pente=Math.max(.3,Math.hypot(x,z));
    if(y>.92){uv[i*2]=p.getX(i)/ech;uv[i*2+1]=p.getZ(i)/ech;}else{uv[i*2]=(x>z?p.getZ(i):p.getX(i))/ech;uv[i*2+1]=p.getY(i)/pente/ech;}}
  geo.setAttribute("uv",new THREE.BufferAttribute(uv,2));
}
// passe un objet du décor partagé (matériaux simples) en rendu physique
const HABITS={ebe8e1:{map:texPierre,ech:3.2,rough:.92},d9d4c8:{map:texPierre,ech:3.2,rough:.9},c4bdae:{map:texPierre,ech:3.2,rough:.95},"4b555f":{map:texArdoise,ech:3.4,rough:.55,metal:.1},dccba6:{map:texGravier,ech:4,rough:1},
  "2b3945":{map:texFenetre,rough:.12,metal:.35},e9e2d3:{map:texPierre,ech:2.4,rough:.85},"5a2f28":{map:texBois,ech:1.2,teinte:0x9a5a45,rough:.6}};
function realiser(racine){
  const vus=new Map();
  racine.traverse(o=>{
    const m=o.material;if(!o.isMesh||!m||m.isMeshStandardMaterial||!(m.isMeshLambertMaterial||m.isMeshPhongMaterial))return;
    const h=HABITS[m.color.getHexString()]&&!m.map?HABITS[m.color.getHexString()]:null;
    if(h&&h.ech){if(!o.geometry.attributes.normal)o.geometry.computeVertexNormals();uvMonde(o.geometry,h.ech);}
    let s=vus.get(m);
    if(!s){s=new THREE.MeshStandardMaterial({color:h?lin(h.teinte||0xffffff):m.color.clone().convertSRGBToLinear(),map:h?h.map():m.map,roughness:h?h.rough:m.isMeshPhongMaterial?.22:.85,metalness:h&&h.metal||0,transparent:m.transparent,opacity:m.opacity,side:m.side,depthWrite:m.depthWrite,vertexColors:m.vertexColors});
      if(h&&h.ech&&h.map!==texFenetre){s.bumpMap=s.map;s.bumpScale=.03;}if(m.emissive)s.emissive.copy(m.emissive).convertSRGBToLinear();vus.set(m,s);}
    o.material=s;
  });
}

/* ---------- le blason de la maison ---------- */
let imgMarque=null; // canevas : trait noir sur fond transparent, recadré
async function chargerMarque(){
  const im=new Image();im.src=LOGO;await im.decode();
  const c=document.createElement("canvas"),g=c.getContext("2d");c.width=im.naturalWidth;c.height=im.naturalHeight;g.drawImage(im,0,0);
  const d=g.getImageData(0,0,c.width,c.height),p=d.data;let x0=c.width,x1=0,y0=c.height,y1=0;
  for(let i=0;i<p.length;i+=4){const a=borne((225-(p[i]*.3+p[i+1]*.59+p[i+2]*.11))/110,0,1);if(a>.6){const x=i/4%c.width,y=Math.floor(i/4/c.width);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}p[i]=p[i+1]=p[i+2]=0;p[i+3]=a*255;}
  g.putImageData(d,0,0);
  imgMarque=document.createElement("canvas");imgMarque.width=Math.max(1,x1-x0+1);imgMarque.height=Math.max(1,y1-y0+1);imgMarque.getContext("2d").drawImage(c,-x0,-y0);
}
// blason teinté dans la couleur voulue
function marqueTeinte(couleur){const c=document.createElement("canvas");if(!imgMarque){c.width=c.height=1;return c;}c.width=imgMarque.width;c.height=imgMarque.height;const g=c.getContext("2d");g.drawImage(imgMarque,0,0);g.globalCompositeOperation="source-in";g.fillStyle=couleur;g.fillRect(0,0,c.width,c.height);return c;}
function poserMarque(g,couleur,cx,cy,h){const b=marqueTeinte(couleur),w=h*b.width/b.height;g.drawImage(b,cx-w/2,cy-h/2,w,h);}
const texLogo=()=>tex("logo",()=>toile(256,320,(g,w,h)=>{g.beginPath();g.ellipse(w/2,h/2,w/2-6,h/2-6,0,0,7);g.fillStyle="#fbf6ea";g.fill();g.lineWidth=9;g.strokeStyle="#b99a5b";g.stroke();poserMarque(g,"#5a2f28",w/2,h/2-6,h*.74);}));
// médaillon au blason, posé à plat ; ry/rx l'orientent (face vers +z par défaut)
function logo(g,haut,x,y,z,ry=0,rx=0){const o=new THREE.Mesh(new THREE.PlaneGeometry(haut*.8,haut),new THREE.MeshStandardMaterial({map:texLogo(),alphaTest:.5,roughness:.5,side:THREE.DoubleSide}));o.position.set(x,y,z);o.rotation.order="YXZ";o.rotation.set(rx,ry,0);g.add(o);return o;}
const ecrireTitre=(g,x,y,taille,c1,c2)=>{g.font=`400 ${taille}px "ArmaRace", "Arial Black", Impact, sans-serif`;g.textAlign="left";const a=g.measureText(NOM_JEU[0]).width,b=g.measureText(NOM_JEU[1]).width;let px=x-(a+b)/2;g.fillStyle=c1;g.fillText(NOM_JEU[0],px,y);g.fillStyle=c2;g.fillText(NOM_JEU[1],px+a,y);return a+b;};

/* ---------- petites briques 3D ---------- */
function ajoute(g,geo,m,x=0,y=0,z=0){const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;g.add(o);return o;}
const bloc=(g,w,h,d,x,y,z,m)=>ajoute(g,new THREE.BoxGeometry(w,h,d),m,x,y,z);
// bloc aux arêtes arrondies
function blocR(g,w,h,d,x,y,z,m,r=.04){
  r=Math.min(r,w/2.05,h/2.05,d/2.05);const a=w/2-r,b=h/2-r,s=new THREE.Shape(),k=Math.min(r,a*.8,b*.8);
  s.moveTo(-a+k,-b);s.lineTo(a-k,-b);s.quadraticCurveTo(a,-b,a,-b+k);s.lineTo(a,b-k);s.quadraticCurveTo(a,b,a-k,b);s.lineTo(-a+k,b);s.quadraticCurveTo(-a,b,-a,b-k);s.lineTo(-a,-b+k);s.quadraticCurveTo(-a,-b,-a+k,-b);
  const q=new THREE.ExtrudeGeometry(s,{depth:Math.max(.001,d-2*r),bevelEnabled:true,bevelThickness:r,bevelSize:r,bevelSegments:3,curveSegments:4});q.translate(0,0,-(d-2*r)/2);return ajoute(g,q,m,x,y,z);
}
const boule=(g,r,x,y,z,m,sx=1,sy=1,sz=1)=>{const o=ajoute(g,new THREE.SphereGeometry(r,r>.1?20:10,r>.1?14:8),m,x,y,z);o.scale.set(sx,sy,sz);return o;};
const HAUT=()=>new THREE.Vector3(0,1,0);
function tube(g,a,b,r,m,r2=r){
  const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A),o=ajoute(g,new THREE.CylinderGeometry(r2,r,d.length(),12),m);
  o.position.copy(A).add(B).multiplyScalar(.5);o.quaternion.setFromUnitVectors(HAUT(),d.normalize());return o;
}
// membre : tube conique aux bouts arrondis
function membre(g,a,b,r1,r2,m){const o=tube(g,a,b,r1,m,r2);boule(g,r1,...a,m);boule(g,r2,...b,m);return o;}
// volume de révolution le long de z : profil = [[z, rayon, hauteur du centre], …]
function fuseau(profil,sx=1,sy=1,n=28){
  const c=new THREE.CatmullRomCurve3(profil.map(p=>new THREE.Vector3(...p))),q=c.getPoints(profil.length*5),pos=[],uv=[],idx=[];
  q.forEach((p,i)=>{for(let j=0;j<=n;j++){const a=j/n*Math.PI*2,r=Math.max(0,p.y);pos.push(Math.sin(a)*r*sx,p.z-Math.cos(a)*r*sy,p.x);uv.push(j/n,i/q.length);}});
  for(let i=0;i<q.length-1;i++)for(let j=0;j<n;j++){const a=i*(n+1)+j,b=a+n+1;idx.push(a,b,a+1,b,b+1,a+1);}
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
// roue (axe le long de x) : on fait tourner le groupe renvoyé autour de x
function roue(g,r,l,x,y,z,mPneu,mJante,crampons){
  const w=new THREE.Group();w.position.set(x,y,z);g.add(w);w.userData.r=r;
  const b=Math.min(l*.3,r*.2),pneu=ajoute(w,new THREE.LatheGeometry([[r*.6,-l/2],[r-b,-l/2],[r-b*.3,-l/2+b*.4],[r,-l/2+b],[r,l/2-b],[r-b*.3,l/2-b*.4],[r-b,l/2],[r*.6,l/2]].map(p=>new THREE.Vector2(...p)),32),mPneu);pneu.rotation.z=Math.PI/2;
  const cyl=(rr,ll,m)=>{const o=ajoute(w,new THREE.CylinderGeometry(rr,rr,ll,28),m);o.rotation.z=Math.PI/2;};
  cyl(r*.62,l*.72,mJante);cyl(r*.2,l*1.02,mJante);
  if(r>.2)for(let i=0;i<6;i++){const a=i/6*Math.PI*2;[-1,1].forEach(k=>boule(w,r*.045,k*l*.38,Math.cos(a)*r*.36,Math.sin(a)*r*.36,mPneu));}
  if(crampons)for(let i=0;i<20;i++)[-1,1].forEach(k=>{const a=(i+(k>0?.5:0))/20*Math.PI*2,o=blocR(w,l*.54,.07,.07,k*l*.24,Math.cos(a)*r,Math.sin(a)*r,mPneu,.015);o.rotation.order="XYZ";o.rotation.set(a,k*.55,0);});
  return w;
}
const PEAU=0xd9a07c;
function tete(g,x,y,z,coiffe,couleur,cheveux=0x3a2618){
  const t=new THREE.Group();t.position.set(x,y,z);g.add(t);const p=mat(PEAU,.6),ch=mat(cheveux,.95);
  boule(t,.135,0,0,0,p,.92,1.12,1);boule(t,.09,0,-.075,.035,p,.95,.8,.95);const nez=boule(t,.026,0,-.015,.136,p,.85,1.25,1.1);nez.rotation.x=-.2;
  [-1,1].forEach(k=>{boule(t,.018,k*.048,.022,.118,mat(0xf5f2ec,.3));boule(t,.0105,k*.048,.022,.133,mat(0x2a1a12,.2));const s=bloc(t,.045,.009,.012,k*.048,.053,.13,ch);s.rotation.z=-k*.12;boule(t,.03,k*.125,-.01,0,p,.45,1.1,.8);});
  const b=bloc(t,.055,.008,.008,0,-.075,.121,mat(0x9a4f43,.6));b.castShadow=false;boule(t,.14,0,.02,-.022,ch,.95,1.05,.95);
  if(coiffe==="beret"){const m=mat(couleur,.98);boule(t,.19,.025,.125,-.02,m,1.02,.33,1.05);ajoute(t,new THREE.CylinderGeometry(.128,.132,.035,24),m,0,.09,-.008);tube(t,[.025,.17,-.02],[.03,.2,-.02],.008,m);}
  else{const m=mat(couleur,.28);const c=ajoute(t,new THREE.SphereGeometry(.168,28,14,0,Math.PI*2,0,Math.PI*.52),m,0,.03,-.012);c.scale.set(.96,1,1.1);[-.06,0,.06].forEach(k=>{const f=blocR(t,.022,.02,.17,k,.183-Math.abs(k)*.25,-.02,mat(0x111315,.6),.008);f.castShadow=false;});
    [-1,1].forEach(k=>tube(t,[k*.125,.03,.03],[k*.04,-.145,.06],.007,mat(0x15171a)));}
  return t;
}
// pilote assis : hanches en (0,y,z), mains en (eMain,yMain,zMain), pieds en (ePied,yPied,zPied)
function pilote(g,{y,z,buste=.35,yMain,zMain,eMain=.25,yPied,zPied,ePied=.2,haut,bas,coiffe,couleur,cheveux}){
  const c=haut.isMaterial?haut:mat(haut,.9),j=mat(bas,.92),p=mat(PEAU,.6),ye=y+.5,ze=z+buste,inc=Math.atan2(buste,.5);
  const t=new THREE.Group();t.position.set(0,y,z);t.rotation.x=inc;g.add(t);const l=Math.hypot(buste,.5);
  const q=new THREE.LatheGeometry([[0,-.1],[.15,-.08],[.165,.02],[.155,.14],[.175,l*.62],[.185,l*.82],[.14,l*.97],[.06,l*1.04],[0,l*1.05]].map(v=>new THREE.Vector2(...v)),24);const tr=ajoute(t,q,c);tr.scale.set(1.12,1,.8);
  boule(g,.17,0,y,z,j,1.05,.75,1);logo(t,.27,0,l*.6,-.152,Math.PI,0);
  tube(g,[0,ye,ze],[0,ye+.12,ze+.04],.05,p);
  [-1,1].forEach(s=>{
    const ep=[s*.2,ye-.05,ze],m=[s*eMain,yMain,zMain],co=[s*(Math.max(.2,eMain)+.09),(ye-.05+yMain)/2-.07,(ze+zMain)/2-.05];
    membre(g,ep,co,.062,.05,c);membre(g,co,m,.047,.036,c);boule(g,.048,...m,p,1,.9,1.2);
    if(yPied!=null){const ge=[s*ePied,Math.max(y+.02,yPied+.38),(z+zPied)/2+.2];membre(g,[s*.09,y,z],ge,.088,.066,j);membre(g,ge,[s*ePied,yPied+.06,zPied],.062,.045,j);blocR(g,.1,.08,.25,s*ePied,yPied,zPied+.06,mat(0x2a1c14,.5),.035);}
  });
  return tete(g,0,ye+.29,ze+.075,coiffe,couleur,cheveux);
}

/* ---------- véhicules : tournés vers +z, posés sur y=0 ; userData.anime(distance, temps, vitesse) ---------- */
const MODELES={
  skate(){
    const s=new THREE.Group(),pl=new THREE.Group(),corps=new THREE.Group();s.add(pl);s.add(corps);
    // planche relevée aux deux bouts
    const f=new THREE.BoxGeometry(.27,.022,1,10,1,24),p=f.attributes.position;for(let i=0;i<p.count;i++){const z=p.getZ(i),a=Math.max(0,Math.abs(z)-.34),t=Math.abs(z)>.38?Math.sqrt(Math.max(0,1-((Math.abs(z)-.38)/.122)**2)):1;p.setY(i,p.getY(i)+a*a*2.6+.02*(p.getX(i)/.135)**2);p.setX(i,p.getX(i)*Math.max(.12,t));}f.computeVertexNormals();
    ajoute(pl,f,mat(0xb07a45,.6),0,.13,0);const gr=ajoute(pl,f.clone(),mat(0x1c1c1e,1),0,.143,0);gr.scale.set(.97,.4,.985);logo(pl,.2,0,.162,.02,0,-Math.PI/2);
    const roues=[],acier=mat(0xc4c8cc,.3,.9);[.32,-.32].forEach(z=>{blocR(pl,.08,.05,.09,0,.105,z,acier,.015);tube(pl,[-.12,.055,z],[.12,.055,z],.013,acier);[-.125,.125].forEach(x=>roues.push(roue(pl,.052,.05,x,.052,z,mat(0xf1e9d8,.5),acier)));});
    const jean=mat(0x33466a,.95),haut=mat(0xb5352a,.9),peau=mat(PEAU,.6),bask=mat(0xf1eee6,.6),sem=mat(0x9c2f25,.8);
    // de profil sur la planche, genoux fléchis
    [.27,-.27].forEach(z=>{blocR(corps,.28,.08,.115,.03,.215,z,bask,.035);blocR(corps,.29,.025,.12,.03,.18,z,sem,.01);membre(corps,[-.03,.25,z],[.14,.55,z*.95],.05,.068,jean);membre(corps,[.14,.55,z*.95],[-.08,.88,z*.35],.07,.095,jean);});
    boule(corps,.155,-.08,.9,0,jean,1,.8,1.05);
    const tr=ajoute(corps,new THREE.LatheGeometry([[0,-.06],[.15,-.04],[.16,.08],[.165,.3],[.18,.42],[.14,.52],[.055,.57],[0,.57]].map(v=>new THREE.Vector2(...v)),24),haut,-.08,.92,0);tr.rotation.z=-.26;tr.scale.set(.82,1,1.12);
    // le blason se voit du dos (côté caméra) comme de côté
    const dos=new THREE.Group();dos.position.set(-.08,.92,0);dos.rotation.z=-.26;corps.add(dos);logo(dos,.27,-.148,.3,0,-Math.PI/2);logo(dos,.22,.142,.32,0,Math.PI/2);
    [1,-1].forEach(k=>{membre(corps,[.05,1.38,k*.19],[.07,1.27,k*.46],.058,.05,haut);membre(corps,[.07,1.27,k*.46],[.13,1.4,k*.68],.042,.032,peau);boule(corps,.045,.14,1.43,k*.73,peau,.8,1,1.2);});
    tube(corps,[.055,1.44,0],[.08,1.56,.01],.05,peau);const t=tete(corps,.1,1.69,.02,"casque",0x7b2a22);t.rotation.y=.35;logo(t,.13,0,.09,-.198,Math.PI,.25);
    s.userData={roues,anime(d,t){corps.position.y=Math.sin(t*3)*.012;corps.rotation.y=Math.sin(t*1.7)*.05;}};return s;
  },
  velo(){
    const s=new THREE.Group(),cadre=mat(0x1f5a94,.25,.35),noir=mat(0x1b1a19,.8),gris=mat(0xc9cdd1,.25,.95),cuir=mat(0x6b3f22,.6),roues=[];
    [.55,-.55].forEach(z=>{
      const w=new THREE.Group();w.position.set(0,.36,z);s.add(w);w.userData.r=.36;roues.push(w);
      ajoute(w,new THREE.TorusGeometry(.335,.024,10,44),noir).rotation.y=Math.PI/2;ajoute(w,new THREE.TorusGeometry(.308,.011,8,44),gris).rotation.y=Math.PI/2;
      for(let i=0;i<14;i++){const a=i/14*Math.PI*2;tube(w,[(i%2?-1:1)*.03,Math.cos(a+.4)*.02,Math.sin(a+.4)*.02],[0,Math.cos(a)*.305,Math.sin(a)*.305],.0028,gris).castShadow=false;}
      tube(w,[-.05,0,0],[.05,0,0],.022,gris);
      const gb=ajoute(s,new THREE.TorusGeometry(.375,.018,6,24,Math.PI*.8),cadre,0,.36,z);gb.rotation.set(0,Math.PI/2,0);gb.rotation.order="YXZ";gb.rotation.z=z>0?.55:.15;
    });
    const ped=[0,.31,-.04],r=.021;
    tube(s,ped,[0,.92,-.22],r,cadre);tube(s,ped,[0,.72,.4],.024,cadre);tube(s,[0,.8,-.185],[0,.82,.375],r,cadre);[-1,1].forEach(k=>{tube(s,[k*.02,.31,-.04],[k*.055,.36,-.55],.012,cadre);tube(s,[k*.015,.8,-.185],[k*.055,.36,-.55],.01,cadre);tube(s,[k*.045,.36,.55],[k*.035,.7,.42],.014,cadre);});
    tube(s,[0,.68,.42],[0,.97,.35],r,cadre);boule(s,.07,0,.945,-.27,cuir,1.35,.42,1.4);boule(s,.04,0,.945,-.14,cuir,.8,.6,2);
    membre(s,[-.05,.98,.35],[-.25,1,.24],.013,.013,gris);membre(s,[.05,.98,.35],[.25,1,.24],.013,.013,gris);[-1,1].forEach(k=>tube(s,[k*.23,1,.25],[k*.27,1,.18],.02,cuir));
    const pl=ajoute(s,new THREE.CylinderGeometry(.085,.085,.012,24),gris,.02,.31,-.04);pl.rotation.z=Math.PI/2;boule(s,.05,0,.82,.45,gris);boule(s,.038,0,.82,.475,new THREE.MeshStandardMaterial({color:lin(0xfff4d0),emissive:lin(0xffe9a8),emissiveIntensity:.6}));
    // panier d'osier avec deux bouteilles : on livre l'armagnac
    const osier=mat(0xb98a4e,.95,0,{map:texBois()});[[.36,.17,.015,0,.7],[.36,.17,.015,0,.48],[.015,.17,.22,-.175,.59],[.015,.17,.22,.175,.59]].forEach(([w,h,d,x,z])=>blocR(s,w,h,d,x,.93,z,osier,.006));bloc(s,.34,.015,.22,0,.85,.59,osier);
    logo(s,.15,0,.93,.71);[-.08,.08].forEach(x=>{tube(s,[x,.86,.59],[x,1.06,.59],.042,mat(0x8a3514,.08,.1));tube(s,[x,1.06,.59],[x,1.12,.59],.04,mat(0x8a3514,.08,.1),.015);tube(s,[x,1.12,.59],[x,1.22,.59],.016,mat(0x2e8a5a,.35,.3));});
    // sacoche arrière au blason
    bloc(s,.14,.012,.42,0,.76,-.6,gris);[-1,1].forEach(k=>{blocR(s,.09,.3,.32,k*.13,.6,-.62,cuir,.03);logo(s,.2,k*.178,.6,-.62,k*Math.PI/2);});blocR(s,.18,.13,.03,0,.7,-.81,cuir,.01);logo(s,.12,0,.7,-.828,Math.PI);
    const raye=toile(64,256,(g,w,h)=>{g.fillStyle="#f3eee2";g.fillRect(0,0,w,h);g.fillStyle="#27406b";for(let y=8;y<h;y+=28)g.fillRect(0,y,w,11);});
    pilote(s,{y:1.03,z:-.24,buste:.3,yMain:1.03,zMain:.23,yPied:null,zPied:0,haut:new THREE.MeshStandardMaterial({map:raye,roughness:.95}),bas:0x3a3a44,coiffe:"beret",couleur:0x1d1b1a});
    const j=mat(0x3d3b40,.92),jambes=[-1,1].map(k=>({k,cu:tube(s,[0,0,0],[0,.46,0],.082,j,.062),ti:tube(s,[0,0,0],[0,.46,0],.06,j,.042),ge:boule(s,.064,0,0,0,j),pi:blocR(s,.09,.07,.24,0,0,0,mat(0x2a1c14,.5),.03),ma:tube(s,[0,0,0],[0,.46,0],.011,gris)}));jambes.forEach(j=>[j.cu,j.ti,j.ge,j.pi,j.ma].forEach(o=>o.userData.mobile=1));
    const A=new THREE.Vector3(),B=new THREE.Vector3(),C=new THREE.Vector3(),D=new THREE.Vector3(),E=new THREE.Vector3(),Y=HAUT();
    const os=(o,p,q)=>{o.position.copy(p).add(q).multiplyScalar(.5);D.copy(q).sub(p);o.scale.y=D.length()/.46;o.quaternion.setFromUnitVectors(Y,D.normalize());};
    s.userData={roues,anime(d){const a=d*1.1;jambes.forEach(({k,cu,ti,ge,pi,ma})=>{
      const f=a+(k>0?Math.PI:0);A.set(k*.09,1.01,-.2);C.set(k*.12,.31+Math.cos(f)*.165,-.04+Math.sin(f)*.165);E.set(k*.07,.31,-.04);
      const dy=A.y-C.y,dz=C.z-A.z,l=Math.hypot(dy,dz),h=Math.sqrt(Math.max(.01,.46*.46-l*l/4));
      B.set(k*.13,(A.y+C.y)/2+dz/l*h,(A.z+C.z)/2+dy/l*h);os(cu,A,B);ge.position.copy(B);D.copy(C);C.y+=.05;os(ti,B,C);C.y-=.05;pi.position.set(C.x,C.y+.02,C.z+.05);os(ma,E,C);});}};
    s.userData.anime(0);return s;
  },
  tracteur(){
    const s=new THREE.Group(),caisse=new THREE.Group();s.add(caisse);
    const vert=new THREE.MeshPhysicalMaterial({color:lin(0x2f7d3c),roughness:.35,metalness:.1,clearcoat:.8,clearcoatRoughness:.15}),noir=mat(0x1d1c1b,.9),fonte=mat(0x43474b,.55,.6),jaune=mat(0xe2b43a,.4,.1),gris=mat(0xb4b8bc,.3,.9),roues=[];
    blocR(caisse,.46,.34,1.9,0,.64,.1,fonte,.06);tube(caisse,[-.55,.66,-.42],[.55,.66,-.42],.13,fonte);tube(caisse,[-.45,.38,.88],[.45,.38,.88],.05,fonte);
    const capot=blocR(caisse,.62,.46,1.2,0,1.03,.62,vert,.16);capot.scale.x=1;blocR(caisse,.5,.36,.05,0,1,1.225,noir,.03);
    for(let i=0;i<7;i++)bloc(caisse,.44,.014,.02,0,.86+i*.046,1.256,gris);
    [-1,1].forEach(k=>{const c=ajoute(caisse,new THREE.CylinderGeometry(.075,.06,.07,20),gris,k*.36,1.12,1.16);c.rotation.x=Math.PI/2;boule(caisse,.066,k*.36,1.12,1.195,new THREE.MeshStandardMaterial({color:lin(0xfff6dd),emissive:lin(0xffeeb8),emissiveIntensity:.8,roughness:.1}),1,1,.35);
      logo(caisse,.34,k*.315,1.03,.7,k*Math.PI/2);for(let i=0;i<4;i++)bloc(caisse,.01,.02,.2,k*.313,.95+i*.05,.3,noir);
      // ailes au-dessus des grandes roues
      const a=ajoute(caisse,new THREE.CylinderGeometry(.78,.78,.36,24,1,true,Math.PI*.18,Math.PI*.72),new THREE.MeshPhysicalMaterial({color:lin(0x2f7d3c),roughness:.35,clearcoat:.8,side:THREE.DoubleSide}),k*.63,.68,-.42);a.rotation.set(0,0,Math.PI/2);a.rotation.order="XYZ";a.rotation.x=0;
      roues.push(roue(s,.66,.34,k*.64,.67,-.42,noir,jaune,true),roue(s,.36,.2,k*.52,.36,.88,noir,jaune));});
    tube(caisse,[.2,1.2,.85],[.2,1.8,.85],.032,fonte);tube(caisse,[.2,1.45,.85],[.2,1.72,.85],.05,fonte);
    blocR(caisse,.46,.09,.4,0,1.03,-.42,noir,.04);const ds=blocR(caisse,.46,.36,.08,0,1.22,-.64,noir,.04);ds.rotation.x=-.12;
    tube(caisse,[0,1.15,.05],[0,1.42,-.08],.02,fonte);const v=ajoute(caisse,new THREE.TorusGeometry(.17,.018,10,28),noir,0,1.43,-.085);v.rotation.x=-1.1;
    // attelage et plaque au blason, face à la caméra
    blocR(caisse,.34,.12,.3,0,.6,-.95,fonte,.03);tube(caisse,[0,.6,-1.05],[0,.6,-1.24],.03,gris);[-1,1].forEach(k=>tube(caisse,[k*.2,.7,-.8],[k*.3,.46,-1.18],.025,fonte));
    blocR(caisse,.4,.46,.04,0,.98,-.9,vert,.03);logo(caisse,.38,0,.98,-.925,Math.PI);
    pilote(caisse,{y:1.14,z:-.42,buste:.08,yMain:1.45,zMain:-.12,eMain:.14,yPied:.86,zPied:.06,ePied:.25,haut:0x9c3a2c,bas:0x34507c,coiffe:"beret",couleur:0x1d1b1a,cheveux:0x8d8a86});
    s.userData={roues,anime(d,t){caisse.position.y=Math.sin(t*46)*.005;caisse.rotation.z=Math.sin(t*39)*.002;}};return s;
  },
  sanglier(){
    const s=new THREE.Group(),c=new THREE.Group();s.add(c);
    const poil=mat(0x3d2b1f,1),fonce=mat(0x231812,1),groin=mat(0x8d6558,.5),ivoire=mat(0xefe4c8,.35);
    const prof=[[-1.02,.02,.86],[-.95,.22,.87],[-.7,.39,.87],[-.3,.47,.88],[.1,.5,.92],[.45,.49,.96],[.72,.38,.95],[.95,.28,.9],[1.15,.2,.83],[1.35,.145,.765],[1.5,.13,.745],[1.55,.12,.742],[1.56,.0,.742]];
    const geo=fuseau(prof,.8,.95);ajoute(c,geo,poil);
    const gn=ajoute(c,new THREE.CylinderGeometry(.12,.128,.07,20),groin,0,.742,1.54);gn.rotation.x=Math.PI/2-.05;gn.scale.x=.9;[-1,1].forEach(k=>boule(c,.026,k*.045,.745,1.576,mat(0x1a0f0c,.6),.8,1.2,.4));
    [-1,1].forEach(k=>{
      const co=new THREE.CatmullRomCurve3([[k*.1,.7,1.32],[k*.17,.71,1.36],[k*.2,.79,1.37],[k*.185,.87,1.33]].map(p=>new THREE.Vector3(...p)));ajoute(c,new THREE.TubeGeometry(co,12,.02,8),ivoire);
      boule(c,.03,k*.205,1.02,1.04,mat(0x0b0706,.05));
      const o=ajoute(c,new THREE.ConeGeometry(.095,.27,14),fonce,k*.2,1.27,.8);o.scale.z=.45;o.rotation.set(-.25,k*.4,-k*.3);});
    // le pelage : soies couchées vers l'arrière, plus longues sur l'échine
    const n=doigt?900:2200,h=new THREE.ConeGeometry(.0085,1,3);h.translate(0,.5,0);const im=new THREE.InstancedMesh(h,mat(0xffffff,.95),n),P=geo.attributes.position,N=geo.attributes.normal,r=des(77),m4=new THREE.Matrix4(),q=new THREE.Quaternion(),v=new THREE.Vector3(),w=new THREE.Vector3(),e=new THREE.Vector3(),tons=[0x2b1d14,0x47331f,0x5f472d,0x35251a].map(lin);
    for(let i=0;i<n;i++){let j;do{j=Math.floor(r()*P.count);}while(P.getZ(j)>1.25||Math.hypot(N.getX(j),N.getY(j),N.getZ(j))<.5);const jj=Math.min(P.count-1,j+1),k=r();v.set(P.getX(j)*(1-k)+P.getX(jj)*k,P.getY(j)*(1-k)+P.getY(jj)*k,P.getZ(j)*(1-k)+P.getZ(jj)*k+(r()-.5)*.06);
      const ech=N.getY(j)>.86&&v.z>-.6;w.set(N.getX(j),N.getY(j)*(ech?1.3:.7),N.getZ(j)*.5-(ech?.7:1.5)).normalize();q.setFromUnitVectors(HAUT(),w);m4.compose(v,q,e.set(1,ech?.17+r()*.08:.08+r()*.06,1));im.setMatrixAt(i,m4);im.setColorAt(i,tons[Math.floor(r()*4)]);}
    im.castShadow=!doigt;im.frustumCulled=false;c.add(im);
    const qu=new THREE.CatmullRomCurve3([[0,.98,-.98],[0,.9,-1.1],[.03,.72,-1.12]].map(p=>new THREE.Vector3(...p)));ajoute(c,new THREE.TubeGeometry(qu,10,.018,8),fonce);boule(c,.04,.03,.68,-1.12,fonce,.7,1.4,.7);
    const pattes=[[-.22,.48],[.22,.48],[-.22,-.58],[.22,-.58]].map(([x,z],i)=>{const g=new THREE.Group(),b=new THREE.Group();g.position.set(x,.72,z);s.add(g);boule(g,.17,0,.02,0,poil,.7,1.25,1);membre(g,[0,0,0],[0,-.33,.02],.105,.058,poil);b.position.set(0,-.33,.02);g.add(b);membre(b,[0,0,0],[0,-.28,0],.052,.036,fonce);[-1,1].forEach(k=>blocR(b,.038,.09,.1,k*.024,-.34,.025,mat(0x0f0b09,.4),.015));g.userData={ph:[0,.5,3.4,3.9][i],b};return g;});
    // tapis de selle au blason des deux côtés, selle de cuir et cavalier
    const tapis=mat(0x7b2a22,.95),dore=mat(0xc9a04e,.5,.4),cuir=mat(0x5b341d,.5);
    const ta=(ra,larg,m,dy)=>{const o=ajoute(c,new THREE.CylinderGeometry(ra,ra,larg,28,1,true,-1.75+Math.PI/2+Math.PI/2,3.5),m,0,.9+dy,-.2);o.rotation.x=Math.PI/2;o.rotation.y=0;o.scale.x=.82;m.side=THREE.DoubleSide;return o;};
    ta(.515,.62,tapis,0);[-.31,.31].forEach(z=>{const o=ajoute(c,new THREE.TorusGeometry(.515,.014,8,36,3.5),dore,0,.9,-.2+z);o.scale.x=.82;o.rotation.z=Math.PI/2-1.75;});
    [-1,1].forEach(k=>logo(c,.36,k*.44,.86,-.2,k*Math.PI/2,0));
    boule(c,.24,0,1.42,-.2,cuir,.8,.32,1.25);boule(c,.09,0,1.5,.06,cuir,.9,.9,.7);boule(c,.15,0,1.5,-.44,cuir,1.1,.7,.5);
    const re=mat(0x3a2114,.6);[-1,1].forEach(k=>{tube(c,[k*.13,.88,1.2],[k*.1,1.5,.22],.009,re);tube(c,[k*.36,1.2,-.05],[k*.47,.92,.02],.01,re);});const mu=ajoute(c,new THREE.TorusGeometry(.178,.012,8,24),re,0,.83,1.17);mu.rotation.x=.15;mu.scale.x=.85;
    pilote(c,{y:1.54,z:-.2,buste:.16,yMain:1.52,zMain:.24,eMain:.1,yPied:.88,zPied:.0,ePied:.47,haut:0x4f5d36,bas:0x6f5638,coiffe:"beret",couleur:0x7b2a22});
    s.userData={roues:[],anime(d,t,v){const a=d*1.05,k=borne(Math.abs(v)/8,0,1);pattes.forEach(g=>{const f=a+g.userData.ph;g.rotation.x=Math.sin(f)*.85*k;g.userData.b.rotation.x=Math.max(0,Math.cos(f))*1.2*k;});c.position.y=Math.sin(a)*.07*k;c.rotation.x=Math.cos(a)*.07*k;}};return s;
  },
  chevreuil(){
    const s=new THREE.Group(),c=new THREE.Group();s.add(c);
    // robe rousse, ventre et miroir clairs
    const robe=tex("robe",()=>{const b=bruit(128,23),q=bruit(32,24);return pixels(256,256,(u,v)=>{const y=-Math.cos(u*Math.PI*2),cl=lisse(-.55,-.95,y),l=.82+.3*(b(u*128,v*48)-.5)+.2*(q(u*32,v*32)-.5)-.12*lisse(.6,1,y);return [158*l*(1-cl)+214*cl*l,98*l*(1-cl)+188*cl*l,54*l*(1-cl)+150*cl*l];});});
    const poil=new THREE.MeshStandardMaterial({map:robe,roughness:.95}),roux=mat(0x9a6238,.95),brun=mat(0x4a2f1f,.9),clair=mat(0xeee4d0,1),noir=mat(0x120d0b,.35),bois=mat(0x7a6248,.8),ivoire=mat(0xd9ccb0,.6);
    ajoute(c,fuseau([[-.86,.01,1.06],[-.8,.2,1.07],[-.55,.32,1.09],[-.2,.31,1.07],[.15,.32,1.06],[.45,.31,1.09],[.68,.22,1.16],[.8,.08,1.22],[.83,0,1.23]],.78,1.02),poil);
    membre(c,[0,1.16,.55],[0,1.66,.88],.2,.115,roux);
    const t=new THREE.Group();t.position.set(0,1.76,.92);t.rotation.x=.3;c.add(t);
    ajoute(t,fuseau([[-.17,.01,0],[-.12,.105,0],[.02,.125,0],[.14,.095,-.02],[.27,.062,-.04],[.35,.052,-.045],[.375,0,-.045]],.88,1.05),roux);
    boule(t,.04,0,-.03,.365,noir,1.1,.85,.6);boule(t,.045,0,-.085,.3,clair,.9,.6,1.4);
    [-1,1].forEach(k=>{boule(t,.029,k*.094,.03,.1,mat(0x0b0706,.05));
      const o=boule(t,.1,k*.17,.12,-.09,roux,.52,1.5,.3);o.rotation.set(-.2,k*.35,-k*.75);const p=boule(t,.075,k*.172,.12,-.072,clair,.45,1.45,.22);p.rotation.copy(o.rotation);
      // bois courts à trois pointes
      const h=[[k*.05,.1,-.04],[k*.085,.24,-.06],[k*.1,.37,-.08]];tube(t,h[0],h[1],.022,bois,.017);tube(t,h[1],h[2],.017,bois,.012);tube(t,h[2],[k*.09,.49,-.05],.012,ivoire,.003);tube(t,h[1],[k*.1,.34,.05],.012,ivoire,.003);tube(t,h[2],[k*.13,.44,-.17],.011,ivoire,.003);boule(t,.032,...h[0],bois,1,.6,1);});
    boule(c,.17,0,1.12,-.76,clair,1,1.15,.55);boule(c,.05,0,1.24,-.84,clair,.8,1.2,.8);
    const pattes=[[-.15,.46],[.15,.46],[-.16,-.56],[.16,-.56]].map(([x,z],i)=>{const av=i<2,g=new THREE.Group(),b=new THREE.Group();g.position.set(x,1,z);s.add(g);boule(g,.15,0,0,0,roux,.65,1.35,av?.85:1.15);
      membre(g,[0,-.05,0],[0,-.48,av?.02:-.1],av?.075:.095,.036,roux);b.position.set(0,-.48,av?.02:-.1);g.add(b);membre(b,[0,0,0],[0,-.42,av?0:.08],.032,.02,brun);[-1,1].forEach(k=>blocR(b,.026,.08,.075,k*.016,-.475,av?.015:.095,noir,.011));g.userData={ph:[0,.45,3.3,3.75][i],b,av};return g;});
    // tapis de selle au blason des deux côtés, selle et cavalier
    const tapis=mat(0x27406b,.95,0,{side:THREE.DoubleSide}),dore=mat(0xc9a04e,.5,.4),cuir=mat(0x5b341d,.5),re=mat(0x3a2114,.6);
    const ta=ajoute(c,new THREE.CylinderGeometry(.35,.35,.52,28,1,true,-1.75+Math.PI,3.5),tapis,0,1.07,-.1);ta.rotation.x=Math.PI/2;ta.scale.x=.8;
    [-.26,.26].forEach(z=>{const o=ajoute(c,new THREE.TorusGeometry(.35,.011,8,36,3.5),dore,0,1.07,-.1+z);o.scale.x=.8;o.rotation.z=Math.PI/2-1.75;});
    [-1,1].forEach(k=>{logo(c,.3,k*.295,1.05,-.1,k*Math.PI/2,0);tube(c,[k*.07,1.68,1.18],[k*.1,1.66,.28],.008,re);tube(c,[k*.24,1.3,0],[k*.38,.92,.08],.009,re);});
    boule(c,.2,0,1.42,-.1,cuir,.8,.3,1.25);boule(c,.12,0,1.48,-.31,cuir,1.1,.7,.5);
    pilote(c,{y:1.51,z:-.1,buste:.2,yMain:1.62,zMain:.33,eMain:.1,yPied:.88,zPied:.06,ePied:.38,haut:0x2f5d8c,bas:0xcdbb98,coiffe:"beret",couleur:0x27406b,cheveux:0x8a5a2c});
    s.userData={roues:[],anime(d,t,v){const a=d*.95,k=borne(Math.abs(v)/8,0,1);pattes.forEach(g=>{const f=a+g.userData.ph;g.rotation.x=Math.sin(f)*.8*k;g.userData.b.rotation.x=(g.userData.av?1:-.55)*Math.max(0,Math.cos(f))*1.2*k;});c.position.y=Math.max(0,Math.sin(a))*.16*k;c.rotation.x=Math.cos(a)*.08*k;}};return s;
  },
};

/* ---------- tonneaux (axe vertical, 1,1 m de haut, centrés) ---------- */
let GEO_FUT=null;
function geosTonneau(){
  if(GEO_FUT)return GEO_FUT;const T=THREE,pts=[],ray=y=>.45-.11*Math.pow(y/.55,2);
  for(let i=0;i<=14;i++){const y=-.55+i/14*1.1;pts.push(new T.Vector2(ray(y),y));}
  pts.push(new T.Vector2(.315,.55),new T.Vector2(.315,.5));pts.unshift(new T.Vector2(.315,-.5),new T.Vector2(.315,-.55));
  const cercles=[-.49,-.36,-.17,.17,.36,.49].map(y=>{const g=new T.CylinderGeometry(ray(y+.025)+.006,ray(y-.025)+.006,.052,28,1,true);g.translate(0,y,0);return g;});
  return GEO_FUT={bois:new T.LatheGeometry(pts,28),cercles,fond:new T.CircleGeometry(.318,28)};
}
const texDouelle=()=>tex("douelle",()=>{const a=bruit(128,14),b=fractal(15,3,4),r=des(4),t=[...Array(24)].map(r);return pixels(768,128,(u,v)=>{const p=Math.floor(u*24),f=u*24%1,l=(.62+.3*t[p]+.22*(a(u*128,v*3)-.5)+.3*(b(u,v)-.5))*(.55+.45*lisse(0,.07,Math.min(f,1-f)));return [172*l,118*l,72*l];});});
const texFond=(annee,marque)=>tex("fond"+annee+(marque?"*":""),()=>toile(256,256,(g,w)=>{const r=des(annee?+annee:7);
  for(let i=0;i<9;i++){g.fillStyle=`hsl(28,${36+r()*8}%,${29+r()*9}%)`;g.fillRect(0,i*w/9,w,w/9-1);for(let j=0;j<26;j++){g.fillStyle=`rgba(35,18,8,${r()*.2})`;g.fillRect(r()*w,i*w/9+r()*26,30+r()*90,1.3);}}
  if(marque){g.beginPath();g.ellipse(w/2,w/2,72,88,0,0,7);g.fillStyle="#f8f1e0";g.fill();g.lineWidth=5;g.strokeStyle="#b99a5b";g.stroke();poserMarque(g,"#5a2f28",w/2,w/2-3,132);}
  else if(annee){g.fillStyle="#191310";g.fillRect(62,58,132,54);g.fillStyle="#f3ecdc";g.textAlign="center";g.font="700 47px Georgia, serif";g.fillText(annee,w/2,101);g.font="600 32px Georgia, serif";g.fillStyle="rgba(243,236,220,.8)";g.fillText("420",w/2,158);}}));
const matBoisFut=()=>new THREE.MeshStandardMaterial({map:texDouelle(),bumpMap:texDouelle(),bumpScale:.012,roughness:.82}),matFer=()=>mat(0x54585c,.5,.75);
function tonneau(annee,marque){
  const g=new THREE.Group(),q=geosTonneau();ajoute(g,q.bois,matBoisFut());const fer=matFer();q.cercles.forEach(c=>ajoute(g,c,fer));
  const f=new THREE.MeshStandardMaterial({map:texFond(annee,marque),roughness:.8});[1,-1].forEach(k=>{const o=ajoute(g,q.fond,f,0,k*.515,0);o.rotation.x=-k*Math.PI/2;});return g;
}
// beaucoup de tonneaux d'un coup : poses = [{p:[x,y,z], q:Quaternion, e:échelle, an, marque}]
function lotTonneaux(scene,poses,ombre){
  if(!poses.length)return;const T=THREE,q=geosTonneau(),m=new T.Matrix4(),v=new T.Vector3(),s=new T.Vector3(),un=new T.Quaternion(),dec=new T.Matrix4().makeRotationX(-Math.PI/2).setPosition(0,.515,0);
  const lot=(geo,ma,l,avant)=>{const o=new T.InstancedMesh(geo,ma,l.length);l.forEach((p,i)=>{m.compose(v.set(...p.p),p.q||un,s.setScalar(p.e||1));if(avant)m.multiply(avant);o.setMatrixAt(i,m);});o.castShadow=!!ombre;o.receiveShadow=true;o.frustumCulled=false;scene.add(o);};
  lot(q.bois,matBoisFut(),poses);const fer=matFer();q.cercles.forEach(c=>lot(c,fer,poses));
  const par={};poses.forEach(p=>{const k=p.marque?"*":p.an||"";(par[k]=par[k]||[]).push(p);});
  Object.entries(par).forEach(([k,l])=>lot(q.fond,new T.MeshStandardMaterial({map:texFond(k==="*"?"":k,k==="*"),roughness:.8}),l,dec));
}
/* ---------- le chai : choix du véhicule ---------- */
function creerChai(modeles){
  const T=THREE,scene=new T.Scene();scene.background=lin(0x0c0705);scene.fog=new T.Fog(lin(0x0c0705),13,30);
  const pave=pixels(512,512,(()=>{const a=fractal(61,4,4),r=des(3),t=[...Array(64)].map(r),b=bruit(128,2);return(u,v)=>{const ry=Math.floor(v*8),x=u*8+(ry%2)*.5,ix=Math.floor(x)%8,fx=x%1,fy=v*8%1,m=lisse(.0,.12,Math.min(fx,1-fx,fy,1-fy)),l=(.55+.35*t[ry*8+ix]+.3*(a(u,v)-.5)+.1*(b(u*128,v*128)-.5))*(.4+.6*m);return [158*l,134*l,108*l];};})(),true);pave.repeat.set(4,3.4);
  const pm=texPierre().clone();pm.needsUpdate=true;pm.repeat.set(5,1.6);const mMur=new T.MeshStandardMaterial({map:pm,bumpMap:pm,bumpScale:.05,color:lin(0xb89a78),roughness:.95});
  const bois=mat(0x7a5638,.85,0,{map:texBois()}),X=11,Z0=-7.5,Z1=11,Y=6;
  const pan=(w,h,x,y,z,ry,m)=>{const o=ajoute(scene,new T.PlaneGeometry(w,h),m,x,y,z);o.castShadow=false;o.rotation.y=ry;return o;};
  pan(X*2,Z1-Z0,0,0,(Z0+Z1)/2,0,new T.MeshStandardMaterial({map:pave,bumpMap:pave,bumpScale:.04,roughness:.62})).rotation.x=-Math.PI/2;
  pan(X*2,Y,0,Y/2,Z0,0,mMur);pan(Z1-Z0,Y,-X,Y/2,(Z0+Z1)/2,Math.PI/2,mMur);pan(Z1-Z0,Y,X,Y/2,(Z0+Z1)/2,-Math.PI/2,mMur);
  pan(X*2,Z1-Z0,0,Y,(Z0+Z1)/2,0,mat(0x2c1d14,1)).rotation.x=Math.PI/2;
  for(let z=Z0+1;z<Z1;z+=2.4)blocR(scene,X*2,.34,.3,0,Y-.2,z,bois,.03);
  [-7.4,7.4].forEach(x0=>[-3.6,3.6].forEach(z=>{const x=z>0?Math.sign(x0)*8.5:x0;blocR(scene,.36,Y,.36,x,Y/2,z,bois,.04);[-1,1].forEach(k=>tube(scene,[x,Y-1.5,z],[x+k*1.1,Y-.4,z],.1,bois));}));
  // tonneaux : 3 étages au fond (fonds face à nous) et le long des murs
  const ans=["1983","1985","1989","1993","1999","2004","2010","2015","2018"],poses=[],E=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z)),face=E(Math.PI/2,0,0),versD=E(Math.PI/2,0,-Math.PI/2),versG=E(Math.PI/2,0,Math.PI/2);
  let k=0;const an=()=>ans[(k++*5)%ans.length];
  for(let n=0;n<3;n++){const y=.78+n*1.5;
    for(let i=0;i<13;i++)poses.push({p:[-8.7+i*1.45,y,-6.2],q:face,e:1.4,an:an(),marque:(i+n*2)%5===2});
    bloc(scene,20,.16,.3,0,y-.7,-5.85,bois);bloc(scene,20,.16,.3,0,y-.7,-6.6,bois);
    for(let i=0;i<9;i++){const z=-4.2+i*1.5;poses.push({p:[-9.7,y,z],q:versD,e:1.4,an:an()},{p:[9.7,y,z],q:versG,e:1.4,an:an()});}
    [-9.4,-10.1,9.4,10.1].forEach(x=>bloc(scene,.3,.16,14,x,y-.7,2,bois));}
  const ec=texEcusson();
  [[-7,-3.9],[0,-4.3],[6.9,-4]].forEach(([x,z],i)=>{poses.push({p:[x,.55,z]});const b=creerBouteille(ans[i*2],ec);realiser(b);b.userData.halo.visible=false;b.scale.setScalar(.8);b.position.set(x,1.06,z);scene.add(b);[-.2,.2].forEach(d=>{const v=ajoute(scene,new T.LatheGeometry([[.055,0],[.055,.008],[.008,.014],[.007,.1],[.03,.13],[.052,.18],[.046,.24],[.034,.29]].map(p=>new T.Vector2(...p)),20),new T.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.28,roughness:.04,side:T.DoubleSide}),x+d,1.06,z+.16);v.castShadow=false;boule(scene,.045,x+d,1.225,z+.16,mat(0xb4540f,.08),1,.6,1);});});
  lotTonneaux(scene,poses,false);
  // lanternes suspendues
  scene.add(new T.HemisphereLight(lin(0xffdcb0),lin(0x4a3524),.5));
  const fer=mat(0x1a1716,.6,.5);
  [-6.2,0,6.2].forEach(x=>{const l=new T.PointLight(lin(0xffb765),2.6,17,1.7);l.position.set(x,4.1,-2);scene.add(l);tube(scene,[x,Y,-2],[x,4.62,-2],.012,fer);
    boule(scene,.1,x,4.4,-2,new T.MeshBasicMaterial({color:lin(0xffe3ad),toneMapped:false})).castShadow=false;const ab=ajoute(scene,new T.ConeGeometry(.3,.2,24,1,true),fer,x,4.6,-2);ab.material.side=T.DoubleSide;ab.castShadow=false;});
  const spot=new T.SpotLight(lin(0xfff0d8),4.4,17,.4,.65,1);spot.position.set(0,5.6,4.6);spot.castShadow=true;spot.shadow.mapSize.set(1024,1024);spot.shadow.bias=-.0015;spot.shadow.normalBias=.02;scene.add(spot);scene.add(spot.target);
  const contre=new T.DirectionalLight(lin(0xffd9a8),.55);contre.position.set(3,3,8);scene.add(contre);
  const socles=modeles.map((m,i)=>{const g=new T.Group();g.position.set((i-(modeles.length-1)/2)*3.2,0,0);
    const plat=toile(512,512,(q,w)=>{q.fillStyle="#6e482b";q.fillRect(0,0,w,w);const r=des(i+1);for(let j=0;j<10;j++){q.fillStyle=`hsl(27,42%,${27+r()*9}%)`;q.fillRect(0,j*w/10,w,w/10-2);for(let n=0;n<20;n++){q.fillStyle=`rgba(35,18,8,${r()*.2})`;q.fillRect(r()*w,j*w/10+r()*48,60+r()*180,1.6);}}});
    const s=ajoute(g,new T.CylinderGeometry(1.42,1.5,.18,48),[mat(0x6b4629,.8),new T.MeshStandardMaterial({map:plat,roughness:.6}),mat(0x3a2414)],0,.09,0);s.castShadow=false;
    ajoute(g,new T.CylinderGeometry(1.5,1.5,.06,48,1,true),matFer(),0,.09,0);g.userData.i=i;g.add(m);scene.add(g);return g;});
  return {scene,socles,spot};
}

/* ---------- la piste ---------- */
function creerPiste(){
  const T=THREE,c=new T.CatmullRomCurve3(TRACE.map(([x,z])=>new T.Vector3(x,0,z)),true,"centripetal");c.arcLengthDivisions=1500;
  const N=Math.round(c.getLength()),pts=c.getSpacedPoints(N).slice(0,N),P=[];
  for(let i=0;i<N;i++){const a=pts[(i+N-1)%N],b=pts[(i+1)%N],d=Math.hypot(b.x-a.x,b.z-a.z),x=pts[i].x,z=pts[i].z;
    P.push({x,z,tx:(b.x-a.x)/d,tz:(b.z-a.z)/d,demi:Math.abs(x)<5&&z>-16&&z<18?DEMI_CH+(DEMI-DEMI_CH)*Math.max(lisse(8,18,z),lisse(-7,-16,z)):DEMI});}
  // courbure signée (> 0 : virage à droite)
  for(let i=0;i<N;i++){const a=P[(i+N-4)%N],b=P[(i+4)%N];P[i].k=-ecartAngle(Math.atan2(b.tx,b.tz)-Math.atan2(a.tx,a.tz))/8;}
  const at=i=>P[((i%N)+N)%N];
  // point à la distance s et au décalage latéral l (> 0 : à droite)
  const point=(s,l=0)=>{const i=Math.floor(s),f=s-i,a=at(i),b=at(i+1);return {x:a.x+(b.x-a.x)*f-a.tz*l,z:a.z+(b.z-a.z)*f+a.tx*l,cap:Math.atan2(a.tx,a.tz)};};
  const proche=(x,z)=>{let m=Infinity,j=0;for(let i=0;i<N;i+=2){const p=P[i],d=(p.x-x)**2+(p.z-z)**2;if(d<m){m=d;j=i;}}return {d:Math.sqrt(m),i:j};};
  MODULES=TREMPLINS.map(t=>{const j=proche(t.x,t.z).i,p=at(j+1);return {...t,x:P[j].x,z:P[j].z,c:p.tx,s:p.tz};});
  return {N,P,at,point,proche};
}
const dansChateau=p=>Math.abs(p.x)<5&&p.z<7.6&&p.z>-6.4;
function meshPiste(piste){
  const T=THREE,{N,at}=piste,g=new T.Group(),pos=[],uv=[],pb=[],cb=[],ib=[],coul=[lin(0x7b2a22),lin(0xf1eadb)];
  const pt=(i,l,dy=.08)=>{const p=at(i),x=p.x-p.tz*l,z=p.z+p.tx*l;return [x,hSol(x,z)+dy,z];};
  const ns=10;
  for(let i=0;i<N;i++){
    const m=at(i),n=at(i+1);if(m.x>DECK.x0-1&&m.x<DECK.x1+1&&Math.abs(m.z+84)<3||dansChateau(m)&&dansChateau(n))continue;
    const A=m.demi+.9,B=n.demi+.9;
    for(let j=0;j<ns;j++){const u=j/ns,w=(j+1)/ns,y0=j===0?-.02:.08,y1=j===ns-1?-.02:.08,a=pt(i,(u*2-1)*A,y0),b=pt(i,(w*2-1)*A,y1),d=pt(i+1,(w*2-1)*B,y1),e=pt(i+1,(u*2-1)*B,y0),v0=i/9,v1=(i+1)/9;
      pos.push(...a,...b,...d,...a,...d,...e);uv.push(u,v0,w,v0,w,v1,u,v0,w,v1,u,v1);}
    // vibreurs aux couleurs de la maison dans les virages
    if(Math.max(Math.abs(at(i-3).k),Math.abs(m.k),Math.abs(at(i+3).k))>.035)[-1,1].forEach(k=>{
      const q=[[m.demi-.1,.09],[m.demi+.12,.16],[m.demi+.5,.16],[m.demi+.72,.02]],c=coul[(i>>1)%2];
      for(let j=0;j<3;j++){const a=pt(i,k*q[j][0],q[j][1]),b=pt(i,k*q[j+1][0],q[j+1][1]),d=pt(i+1,k*q[j+1][0],q[j+1][1]),e=pt(i+1,k*q[j][0],q[j][1]);
        (k>0?[a,b,d,a,d,e]:[a,d,b,a,e,d]).forEach(v=>{pb.push(...v);cb.push(c.r,c.g,c.b);});}});
  }
  const lisser=(geo)=>{// normales issues du relief, pour ne pas voir les facettes
    const p=geo.attributes.position,n=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),a=hSol(x-.5,z)-hSol(x+.5,z),b=hSol(x,z-.5)-hSol(x,z+.5),l=Math.hypot(a,1,b);n[i*3]=a/l;n[i*3+1]=1/l;n[i*3+2]=b/l;}geo.setAttribute("normal",new T.BufferAttribute(n,3));};
  const a=new T.BufferGeometry();a.setAttribute("position",new T.Float32BufferAttribute(pos,3));a.setAttribute("uv",new T.Float32BufferAttribute(uv,2));lisser(a);
  const o=ajoute(g,a,new T.MeshStandardMaterial({map:texPiste(),bumpMap:texPiste(),bumpScale:.03,roughness:.98,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));o.castShadow=false;
  const b=new T.BufferGeometry();b.setAttribute("position",new T.Float32BufferAttribute(pb,3));b.setAttribute("color",new T.Float32BufferAttribute(cb,3));b.computeVertexNormals();
  ajoute(g,b,new T.MeshStandardMaterial({vertexColors:true,roughness:.6,side:T.DoubleSide})).castShadow=false;return g;
}
function meshTremplin(m){
  const T=THREE,n=14,W=m.W/2,pos=[],uv=[],y0=(x,z)=>Math.max(-.2,hSol(x,z));
  const pt=(u,w,haut)=>{const x=m.x+u*m.L*m.c-w*m.s,z=m.z+u*m.L*m.s+w*m.c;return [x,haut?m.h*u*u+.1:y0(x,z)-.1,z];},tri=(a,b,c,ua=[0,0],ub=[.2,0],uc=[.2,.2])=>{pos.push(...a,...b,...c);uv.push(...ua,...ub,...uc);};
  for(let i=0;i<n;i++){const u=i/n,v=(i+1)/n;
    tri(pt(u,-W,1),pt(u,W,1),pt(v,W,1),[0,u],[1,u],[1,v]);tri(pt(u,-W,1),pt(v,W,1),pt(v,-W,1),[0,u],[1,v],[0,v]);
    [-W,W].forEach(w=>{tri(pt(u,w,0),pt(v,w,0),pt(v,w,1));tri(pt(u,w,0),pt(v,w,1),pt(u,w,1));});}
  tri(pt(1,-W,0),pt(1,W,0),pt(1,W,1));tri(pt(1,-W,0),pt(1,W,1),pt(1,-W,1));
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  const t=tex("tremplin",()=>toile(512,512,(x,w,h)=>{const r=des(9);for(let i=0;i<12;i++){x.fillStyle=`hsl(29,${34+r()*8}%,${45+r()*10}%)`;x.fillRect(0,i*h/12,w,h/12-3);for(let j=0;j<30;j++){x.fillStyle=`rgba(60,32,14,${r()*.22})`;x.fillRect(r()*w,i*h/12+r()*38,50+r()*160,1.5);}[14,w-20].forEach(c=>{x.fillStyle="#3b3836";x.beginPath();x.arc(c,i*h/12+20,4,0,7);x.fill();});}
    x.globalAlpha=.9;x.strokeStyle="#7b2a22";x.lineWidth=30;x.lineJoin="miter";[170,290,410].forEach(y=>{x.beginPath();x.moveTo(130,y+45);x.lineTo(256,y-45);x.lineTo(382,y+45);x.stroke();});}));
  return ajoute(new T.Group(),g,new T.MeshStandardMaterial({map:t,bumpMap:t,bumpScale:.02,side:T.DoubleSide,roughness:.8}));
}

/* ---------- végétation : feuillages en touffes de feuilles découpées ---------- */
const texFeuilles=(n,g0,forme)=>tex(n,()=>toile(256,256,(g,w)=>{const r=des(g0);g.clearRect(0,0,w,w);
  for(let i=0;i<(forme==="aiguille"?230:150);i++){const a=r()*6.28,d=Math.sqrt(r())*w*.42,x=w/2+Math.cos(a)*d,y=w/2+Math.sin(a)*d,l=48+r()*48-d*.08,t=forme==="vigne"?20+r()*9:11+r()*8;g.save();g.translate(x,y);g.rotate(r()*6.28);g.fillStyle=`hsl(${forme==="aiguille"?105:82},${forme==="aiguille"?16:20}%,${l}%)`;g.beginPath();
    if(forme==="aiguille"){g.rect(-22,-1.6,44,3.2);}
    else if(forme==="vigne"){for(let j=0;j<=10;j++){const b=j/10*6.28,q=t*(j%2?.62:1);g[j?"lineTo":"moveTo"](Math.cos(b)*q,Math.sin(b)*q);}}
    else g.ellipse(0,0,t,t*.55,0,0,7);
    g.fill();g.strokeStyle="rgba(20,30,8,.35)";g.lineWidth=1;g.stroke();g.restore();}}));
// touffes : [[x,y,z,taille, nx,ny,nz], …] → géométrie de cartes à deux faces éclairées comme un volume
function geoTouffes(l,g0){
  const r=des(g0),pos=[],nor=[],uv=[],T=THREE,q=new T.Quaternion(),e=new T.Euler(),v=new T.Vector3();
  l.forEach(([x,y,z,t,nx,ny,nz])=>{q.setFromEuler(e.set(r()*6.3,r()*6.3,r()*6.3));const c=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{v.set(a*t/2,b*t/2,0).applyQuaternion(q);return [x+v.x,y+v.y,z+v.z];}),U=[[0,0],[1,0],[1,1],[0,1]];
    [0,1,2,0,2,3,2,1,0,3,2,0].forEach(i=>{pos.push(...c[i]);nor.push(nx,ny,nz);uv.push(...U[i]);});});
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.setAttribute("normal",new T.Float32BufferAttribute(nor,3));g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));return g;
}
function matFeuilles(t){return new THREE.MeshStandardMaterial({map:t,alphaTest:.4,roughness:.9});}
function ombreFeuilles(o,t){o.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:t,alphaTest:.4});o.castShadow=true;}
function semer(scene,geo,ma,l,t){ // l = [{x,y,z,e,ey,r,c}]
  const T=THREE,o=new T.InstancedMesh(geo,ma,l.length),m=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),s=new T.Vector3(),v=new T.Vector3();
  l.forEach((p,i)=>{m.compose(v.set(p.x,p.y,p.z),q.setFromEuler(e.set(0,p.r||0,0)),s.set(p.e,p.ey||p.e,p.e));o.setMatrixAt(i,m);if(p.c)o.setColorAt(i,p.c);});
  o.frustumCulled=false;o.receiveShadow=!t;if(t)ombreFeuilles(o,t);else o.castShadow=true;scene.add(o);return o;
}
function planter(scene,piste,evite){
  const T=THREE,r=des(2024),dens=doigt?.55:1;
  // couronnes : feuillu en boules irrégulières, conifère en étages
  const feuillu=g0=>{const q=des(g0),l=[],b=[...Array(7)].map((_,i)=>i?[Math.cos(i*1.05)*2.1,5.6+q()*2.6,Math.sin(i*1.05)*2.1,1.7+q()*.8]:[0,8.2,0,2.4]);b.forEach(([bx,by,bz,br])=>{for(let i=0;i<34*dens;i++){const u=q()*2-1,a=q()*6.28,k=Math.sqrt(1-u*u),d=br*(.72+.3*q());const n=[Math.cos(a)*k,u,Math.sin(a)*k];const x=bx+n[0]*d,y=by+n[1]*d,z=bz+n[2]*d,L=Math.hypot(x,y-6.4,z)||1;l.push([x,y,z,1.7+q()*.7,(n[0]+x/L)/2,(n[1]+(y-6.4)/L)/2+.25,(n[2]+z/L)/2]);}});return geoTouffes(l,g0);};
  const conifere=g0=>{const q=des(g0),l=[];for(let i=0;i<300*dens;i++){const h=q(),y=2.3+h*11.4,R=(1-h)*3.3*(.72+.28*Math.cos(y*4.4))+.15,a=q()*6.28,d=R*(.45+.55*q());l.push([Math.cos(a)*d,y-d*.18,Math.sin(a)*d,1.05+(1-h)*.9,Math.cos(a)*.8,.45,Math.sin(a)*.8]);}return geoTouffes(l,g0);};
  const tF=texFeuilles("feuilles",11,"feuille"),tA=texFeuilles("aiguilles",12,"aiguille"),tV=texFeuilles("vigne",13,"vigne");
  const tronc=mat(0x6b5f52,1),gt=new T.CylinderGeometry(.22,.46,5.6,9);gt.translate(0,2.6,0);
  const couleurs=[0xc99a3c,0xb7832f,0x9da046,0x7f9340,0xa86a2c,0x8d9c48].map(lin),sapins=[0x4c6b45,0x3f5e40,0x56714a].map(lin),A=[[],[],[]],t=[];
  const arbre=(x,z,s,type)=>{const y=hSol(x,z),k=type==="sapin"?2:r()<.5?0:1;A[k].push({x,y,z,e:s*(type==="sapin"?1.15:.92),ey:s*(.9+r()*.25),r:r()*6.3,c:type==="sapin"?sapins[Math.floor(r()*3)]:couleurs[type==="a"?Math.floor(r()*2):type==="b"?2+Math.floor(r()*2):Math.floor(r()*6)]});t.push({x,y,z,e:s});};
  ARBRES.forEach(a=>arbre(...a));
  // lisière de forêt tout autour du parc
  const n=doigt?95:190;for(let i=0;i<n;i++){const a=i/n*6.283+r()*.03,R=128+r()*34,x=20+Math.cos(a)*R,z=Math.sin(a)*R;if(Math.abs(x)>168||Math.abs(z)>168||piste.proche(x,z).d<26)continue;arbre(x,z,.95+r()*.6,r()<.28?"sapin":"");}
  const mF=matFeuilles(tF),mA=matFeuilles(tA);semer(scene,feuillu(1),mF,A[0],tF);semer(scene,feuillu(2),mF,A[1],tF);semer(scene,conifere(3),mA,A[2],tA);semer(scene,gt,tronc,t);
  // vignes en rangs, partout où la piste laisse la place
  const rangs=[],ceps=[],pas=1.15;
  const zone=(x0,x1,z0,z1,ecart)=>{for(let x=x0;x<=x1;x+=ecart){let deb=null;for(let z=z0;z<=z1+pas;z+=pas){const p=piste.proche(x,z),ok=z<=z1&&p.d>DEMI+2.1&&p.d<(doigt?26:40)&&!evite.some(a=>Math.hypot(a.x-x,a.z-z)<2.8);if(ok){if(deb===null)deb=z;}else if(deb!==null){if(z-deb>pas*3.5){rangs.push({x0:x-.3,x1:x+.3,z0:deb-.4,z1:z-pas+.4});for(let q=deb;q<z-.1;q+=pas)ceps.push([x,q]);}deb=null;}}}};
  zone(9.5,112,30,108,2.7);zone(-52,-9.5,42,104,2.7);zone(66,104,-34,26,2.7);
  const lv=[];{const q=des(5);for(let i=0;i<(doigt?9:15);i++){const y=.72+q()*.95,z=(q()-.5)*1.2,x=(q()-.5)*.42;lv.push([x,y,z,.5+q()*.2,x*1.6,.55,(q()-.5)*.5]);}}
  const verts=[0x6d8f35,0x7f9a3a,0x9b9a3c,0x5f8332,0xa98f38].map(lin),gc=new T.CylinderGeometry(.03,.055,.9,6);gc.translate(0,.42,0);const gp=new T.CylinderGeometry(.035,.035,1.75,6);gp.translate(0,.87,0);
  const mV=semer(scene,geoTouffes(lv,8),matFeuilles(tV),ceps.map(([x,z])=>({x,y:hSol(x,z),z,e:1,ey:.92+r()*.2,r:r()<.5?0:Math.PI,c:verts[Math.floor(r()*5)]})),tV);if(doigt)mV.castShadow=false;
  semer(scene,gc,mat(0x4f3a2b,1),ceps.map(([x,z])=>({x,y:hSol(x,z),z,e:1,r:r()*6}))).castShadow=false;
  semer(scene,gp,mat(0x8f7a62,.95),rangs.flatMap(q=>{const l=[];for(let z=q.z0;z<=q.z1+.1;z+=Math.max(3,(q.z1-q.z0)/Math.max(1,Math.round((q.z1-q.z0)/5))))l.push({x:(q.x0+q.x1)/2,y:0,z,e:1});return l;}));
  // grappes de raisin blanc
  {const gg=[];const q=des(6);for(let i=0;i<13;i++)gg.push([(q()-.5)*.1,-i*.013,(q()-.5)*.1]);const geo=new T.SphereGeometry(.036,6,4),l=[];ceps.forEach(([x,z],i)=>{if(i%(doigt?4:2)||piste.proche(x,z).d>DEMI+5)return;const k=r()<.5?-1:1,zz=z+(r()-.5)*.6;gg.forEach(([a,b,c])=>l.push({x:x+k*.27+a,y:.72+b*1.3,z:zz+c,e:1}));});const o=semer(scene,geo,mat(0xb9b64c,.25),l);o.castShadow=false;}
  // buis taillés
  const lb=[];{const q=des(15);for(let i=0;i<110;i++){const u=q()*2-1,a=q()*6.28,k=Math.sqrt(1-u*u);lb.push([Math.cos(a)*k*.84,.86+u*.8,Math.sin(a)*k*.84,.42,Math.cos(a)*k,u+.2,Math.sin(a)*k]);}}
  semer(scene,geoTouffes(lb,4),matFeuilles(tF),BUIS.map(([x,z],i)=>({x,y:0,z,e:1.08,r:i,c:lin(0x5a7a3c)})),tF);BUIS.forEach(([x,z])=>boule(scene,.82,x,.86,z,mat(0x24341a,1)));
  // brins d'herbe le long de la piste
  const th=tex("brins",()=>toile(128,64,(g,w,h)=>{const q=des(3);g.clearRect(0,0,w,h);for(let i=0;i<46;i++){const x=q()*w,l=20+q()*42,d=(q()-.5)*22;g.fillStyle=`hsl(${74+q()*16},${30+q()*12}%,${36+q()*24}%)`;g.beginPath();g.moveTo(x-2.2,h);g.quadraticCurveTo(x,h-l*.6,x+d,h-l);g.quadraticCurveTo(x+2,h-l*.5,x+2.4,h);g.fill();}}));
  const brins=[0x8f9c62,0x7d8f55,0xa09a63].map(lin),lg=[];for(let i=0;i<piste.N;i++){const p=piste.at(i);if(p.x>49&&p.x<67&&Math.abs(p.z+84)<4||Math.abs(p.x)<6&&p.z<27&&p.z>-9)continue;for(const k of [-1,1])for(let j=0;j<(doigt?1:3);j++){const l=k*(p.demi+.75+r()*r()*6),x=p.x-p.tz*l+(r()-.5),z=p.z+p.tx*l+(r()-.5);if(piste.proche(x,z).d<p.demi+.6)continue;lg.push({x,y:hSol(x,z)-.03,z,e:.7+r()*.6,ey:.4+r()*.55,r:r()*6.3,c:brins[Math.floor(r()*3)]});}}
  const gh=(()=>{const pos=[],nor=[],uv=[];[0,1.05,2.1].forEach(a=>{const c=Math.cos(a)*.6,s=Math.sin(a)*.6,q=[[-c,0,-s,0,0],[c,0,s,1,0],[c,.55,s,1,1],[-c,.55,-s,0,1]];[0,1,2,0,2,3,2,1,0,3,2,0].forEach(i=>{pos.push(...q[i].slice(0,3));nor.push(0,1,0);uv.push(q[i][3],q[i][4]);});});const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.setAttribute("normal",new T.Float32BufferAttribute(nor,3));g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));return g;})();
  const oh=semer(scene,gh,matFeuilles(th),lg);oh.castShadow=false;oh.receiveShadow=true;
  // les vaches au pré
  const robe=toile(256,256,(g,w)=>{g.fillStyle="#ece4d6";g.fillRect(0,0,w,w);const q=des(12);g.fillStyle="#4a2f20";for(let i=0;i<9;i++){g.beginPath();const x=q()*w,y=q()*w;for(let a=0;a<6.3;a+=.5)g.lineTo(x+Math.cos(a)*(20+q()*24),y+Math.sin(a)*(20+q()*24));g.fill();}});
  const mr=new T.MeshStandardMaterial({map:robe,roughness:.95}),corps=fuseau([[-1.25,.02,1.3],[-1.2,.34,1.28],[-.8,.5,1.24],[0,.56,1.18],[.7,.48,1.25],[1.05,.34,1.38],[1.3,.22,1.5]],.82,1),corne=mat(0xd8cbb0,.5),mus=mat(0xc79a8c,.6);
  [[26,-66,.4,1],[33,-62,2.1,0],[40,-68,-.6,1],[24,-73,1.2,1],[47,-60,3,0],[33,-74,-2.2,1],[-30,-90,1,1],[-12,-100,2,0]].forEach(([x,z,ry,broute])=>{const g=new T.Group();g.position.set(x,hSol(x,z),z);g.rotation.y=ry;scene.add(g);ajoute(g,corps,mr);const h=broute?.35:1.55;membre(g,[0,1.45,1.15],[0,h+.12,1.62],.22,.15,mr);const t=ajoute(g,fuseau([[-.2,.02,0],[-.12,.15,0],[.1,.15,-.02],[.32,.105,-.06],[.42,.1,-.07],[.45,0,-.07]],.9,1.1),mr,0,h+.12,1.68);t.rotation.x=broute?.9:.25;boule(t,.1,0,-.07,.4,mus,1,.85,.6);[-1,1].forEach(k=>{boule(t,.09,k*.2,.06,-.08,mr,1.3,.5,.5);tube(t,[k*.08,.12,-.1],[k*.19,.27,-.05],.022,corne,.006);});
    [[-.27,.8],[.27,.8],[-.27,-.95],[.27,-.95]].forEach(([a,b])=>{membre(g,[a,.95,b],[a,.45,b],.13,.07,mr);membre(g,[a,.45,b],[a,.06,b],.065,.055,mr);});tube(g,[0,1.5,-1.24],[0,.6,-1.34],.02,mr);boule(g,.055,0,.55,-1.34,mat(0x4a2f20,1),.8,1.7,.8);});
  return rangs;
}

/* ---------- ciel ---------- */
function creerCiel(renderer,scene){
  const T=THREE,f=fractal(90,5,4),W=1024,Hh=512,sx=.62,sy=.27;
  const t=pixels(W,Hh,(u,v)=>{const h=1-v*2; // h : 1 au zénith, 0 à l'horizon
    if(h<0)return [124,132,96];const k=Math.pow(1-h,2.6);let c=[58+158*k,122+108*k,206+34*k];
    const n=f(u*1,Math.pow(v*2,2.2)*.9),nu=lisse(.52,.74,n)*lisse(.02,.2,h)*(1-.5*h),om=.86+.14*lisse(.75,.55,n);c=c.map((x,i)=>x*(1-nu)+[255,250,243][i]*om*nu);
    const du=Math.min(Math.abs(u-sx),1-Math.abs(u-sx))*2,d=Math.hypot(du,(v-sy)*1),s=Math.exp(-d*d*260)*150+Math.exp(-d*16)*42;return [c[0]+s,c[1]+s*.93,c[2]+s*.72];});
  t.mapping=T.EquirectangularReflectionMapping;scene.background=t;
  const p=new T.PMREMGenerator(renderer);scene.environment=p.fromEquirectangular(t).texture;p.dispose();
}

/* ---------- la grande salle traversée ---------- */
function creerSalle(scene){
  const T=THREE,g=new T.Group(),L=PASSAGE,Hs=4.28,Z0=-6,Z1=6.7,z=(Z0+Z1)/2,l=Z1-Z0;scene.add(g);
  const dallage=toile(512,512,(c,w)=>{const r=des(31);for(let y=0;y<8;y++)for(let x=0;x<8;x++){const n=(x+y)%2,k=r()*7;c.fillStyle=n?`hsl(20,6%,${19+k}%)`:`hsl(38,28%,${80+k}%)`;c.fillRect(x*64,y*64,63,63);for(let i=0;i<4;i++){c.strokeStyle=n?"rgba(255,255,255,.07)":"rgba(110,90,60,.14)";c.beginPath();c.moveTo(x*64+r()*64,y*64+r()*64);c.lineTo(x*64+r()*64,y*64+r()*64);c.stroke();}}},true);dallage.repeat.set(1.2,2.1);
  const sol=ajoute(g,new T.PlaneGeometry(L*2,l+1.2),new T.MeshStandardMaterial({map:dallage,roughness:.18,metalness:.05}),0,.09,z+.2);sol.rotation.x=-Math.PI/2;sol.castShadow=false;
  const tapis=toile(256,1024,(c,w,h)=>{c.fillStyle="#7b2a22";c.fillRect(0,0,w,h);c.strokeStyle="#c9a04e";c.lineWidth=9;c.strokeRect(16,16,w-32,h-32);c.lineWidth=3;c.strokeRect(30,30,w-60,h-60);[.2,.5,.8].forEach(y=>poserMarque(c,"#d9b464",w/2,h*y,170));});
  const ta=ajoute(g,new T.PlaneGeometry(2.6,11.4),new T.MeshStandardMaterial({map:tapis,roughness:1}),0,.105,z);ta.rotation.x=-Math.PI/2;ta.castShadow=false;
  const creme=mat(0xeadfc8,.85),lambris=mat(0x8a5e3c,.55,0,{map:texBois()}),or=mat(0xc79c48,.35,.75),plafond=mat(0xe6dcc6,.95);
  const pf=ajoute(g,new T.PlaneGeometry(L*2,l),plafond,0,Hs,z);pf.rotation.x=Math.PI/2;pf.castShadow=false;for(let q=Z0+.7;q<Z1;q+=1.3)blocR(g,L*2,.2,.22,0,Hs-.1,q,lambris,.02);
  const toiles=["1732","1880","1936"].map((an,i)=>toile(256,320,(c,w,h)=>{const d=c.createLinearGradient(0,0,0,h);[["#3b2a1c","#6b4c2c"],["#c9a56a","#5d6b3a"],["#8fa7b3","#6f7d42"]][i].forEach((k,j)=>d.addColorStop(j,k));c.fillStyle=d;c.fillRect(0,0,w,h);
    if(i===0)poserMarque(c,"#d9b464",w/2,h*.45,190);else if(i===1){c.fillStyle="#b4622c";c.beginPath();c.ellipse(w*.36,h*.6,42,46,0,0,7);c.fill();c.fillRect(w*.32,h*.28,20,90);c.fillRect(w*.32,h*.27,110,13);c.fillRect(w*.68,h*.28,13,120);c.fillRect(w*.6,h*.5,56,84);c.fillStyle="#3a2517";c.fillRect(w*.18,h*.74,170,18);}
    else{for(let k=0;k<7;k++){c.strokeStyle="#41541f";c.lineWidth=6;c.beginPath();c.moveTo(w/2+(k-3)*14,h*.52);c.lineTo(w/2+(k-3)*76,h);c.stroke();}c.fillStyle="#ece1c8";c.fillRect(w*.32,h*.4,92,34);c.fillStyle="#46525e";c.beginPath();c.moveTo(w*.3,h*.4);c.lineTo(w*.38,h*.3);c.lineTo(w*.62,h*.3);c.lineTo(w*.7,h*.4);c.fill();}
    c.fillStyle="rgba(243,234,212,.92)";c.textAlign="center";c.font="700 30px Georgia, serif";c.fillText(an,w/2,h-18);}));
  const flamme=new T.MeshBasicMaterial({color:lin(0xffdf9a),toneMapped:false});
  [-1,1].forEach(k=>{const x=k*(L-.02),ry=-k*Math.PI/2;
    const m=ajoute(g,new T.PlaneGeometry(l,Hs),creme,x,Hs/2,z);m.rotation.y=ry;blocR(g,.06,1.05,l,k*(L-.04),.55,z,lambris,.01);blocR(g,.1,.09,l,k*(L-.05),1.1,z,or,.02);
    [-4.2,.35,4.6].forEach((q,i)=>{const c=ajoute(g,new T.PlaneGeometry(1.15,1.45),new T.MeshStandardMaterial({map:toiles[(i+(k>0?1:0))%3],roughness:.6}),k*(L-.09),2.35,q);c.rotation.y=ry;blocR(g,.06,1.68,1.38,k*(L-.06),2.35,q,or,.02);});
    [-2,2.5].forEach(q=>{tube(g,[k*(L-.03),2,q],[k*(L-.25),2.1,q],.018,or);[-.09,.09].forEach(d=>{tube(g,[k*(L-.25),2.1,q],[k*(L-.25),2.22,q+d],.01,or);tube(g,[k*(L-.25),2.2,q+d],[k*(L-.25),2.36,q+d],.016,mat(0xf4ecd8));boule(g,.028,k*(L-.25),2.41,q+d,flamme,.8,1.7,.8).castShadow=false;});});
    // portail de pierre et vantaux ouverts vers l'extérieur
    const pi=mat(0xffffff,.9,0,{map:texPierre()});[[6.75,.95],[-6.1,.4]].forEach(([q,p])=>{const b=bloc(g,1.1,Hs+.5,p,k*(L+.55),(Hs+.5)/2,q,pi);uvMonde(b.geometry,3.2);const s=bloc(g,1.26,.4,p+.14,k*(L+.55),.2,q,pi);uvMonde(s.geometry,3.2);const c=bloc(g,1.3,.26,p+.18,k*(L+.55),Hs-.15,q,pi);uvMonde(c.geometry,3.2);});
    const v=new T.Group();v.position.set(k*(L+.12),0,7.3);v.rotation.y=k*.22;g.add(v);blocR(v,1.75,3.7,.1,k*.9,1.9,0,lambris,.02);[.95,2.6].forEach(y=>blocR(v,1.35,1.25,.05,k*.9,y,.06,mat(0x5a2f28,.5,0,{map:texBois()}),.02));boule(v,.06,k*.22,1.75,.12,or);
  });
  const li=bloc(g,(L+1.1)*2,.8,1.05,0,Hs+.42,6.75,mat(0xffffff,.9,0,{map:texPierre()}));uvMonde(li.geometry,3.2);logo(g,1.15,0,Hs+.72,7.32);
  // lustres
  [-2.6,3.2].forEach(q=>{tube(g,[0,Hs,q],[0,3.9,q],.012,or);const c=ajoute(g,new T.TorusGeometry(.6,.022,8,36),or,0,3.72,q);c.rotation.x=Math.PI/2;for(let i=0;i<8;i++){const a=i/8*6.283,x=Math.cos(a)*.6,y=Math.sin(a)*.6;tube(g,[0,3.95,q],[x,3.72,q+y],.007,or);tube(g,[x,3.72,q+y],[x,3.86,q+y],.015,mat(0xf4ecd8));boule(g,.026,x,3.91,q+y,flamme,.8,1.7,.8).castShadow=false;}});
  const lum=new T.PointLight(lin(0xffcf8f),2.3,14,1.5);lum.position.set(0,3.3,.2);scene.add(lum);
}

/* ---------- décor de course ---------- */
function decorerCourse(scene,piste){
  const T=THREE,durs=[];
  scene.traverse(o=>{ // pré : herbe texturée, légères variations de teinte
    if(o.isMesh&&o.material.vertexColors&&o.geometry.type==="PlaneGeometry"){const t=texHerbe();t.repeat.set(75,75);o.material=new T.MeshStandardMaterial({map:t,vertexColors:true,roughness:1});const p=o.geometry.attributes.position,c=o.geometry.attributes.color,f=fractal(55,4,6);
      for(let i=0;i<p.count;i++){const n=f((p.getX(i)+170)/340,(p.getY(i)+170)/340),b=borne(-p.getZ(i)/9.5,0,1),l=(.72+.75*(n-.2))*(1-.22*b);c.setXYZ(i,l*(1.02+.35*(n-.5)),l,l*.82);}}
    // eau de la piscine
    if(o.isMesh&&o.material.color&&o.material.color.getHexString()==="47a9d8"){const a=fractal(71,3,6),t=pixels(256,256,(u,v)=>{const k=Math.pow(1-Math.abs(a(u,v)*2-1),7);return [54+120*k,158+86*k,196+58*k];},true);t.repeat.set(3,1.3);o.material=new T.MeshStandardMaterial({map:t,bumpMap:t,bumpScale:.05,roughness:.06,metalness:.1});scene.userData.eau=t;}
  });
  realiser(scene);
  scene.add(meshPiste(piste));MODULES.forEach(m=>scene.add(meshTremplin(m)));creerSalle(scene);
  ARBRES.forEach(([x,z,s])=>durs.push({x,z,r:.5*s,h:20}));BUIS.forEach(([x,z])=>durs.push({x,z,r:.9,h:1.6}));
  // panneaux d'anecdotes, face aux coureurs
  PANNEAUX.forEach(([part,grand,petit],i)=>{const s=part*piste.N;let fait=false;
    for(let d=0;d<24&&!fait;d++)for(const k of [1,-1]){const q=Math.floor(s+d*2),p=piste.at(q),l=k*(DEMI+3.1),x=p.x-p.tz*l,z=p.z+p.tx*l;if(piste.proche(x,z).d<DEMI+2.6||durs.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+2)||x>50&&x<66&&z<-78&&z>-92)continue;
      const g=new T.Group();g.position.set(x,hSol(x,z),z);g.rotation.y=Math.atan2(-p.tx,-p.tz)+k*.3;scene.add(g);
      const t=toile(768,448,(c,w,h)=>{c.fillStyle="#f6eedc";c.fillRect(0,0,w,h);c.strokeStyle="#b99a5b";c.lineWidth=7;c.strokeRect(20,20,w-40,h-40);poserMarque(c,"#7b2a22",92,h/2,190);c.fillStyle="#7b2a22";c.textAlign="center";let f=150;c.font=`700 ${f}px Georgia, serif`;while(c.measureText(grand).width>540)c.font=`700 ${f-=6}px Georgia, serif`;c.fillText(grand,455,h/2+8);
        c.fillStyle="#2f211a";c.font="600 44px Georgia, serif";const m=petit.split(" "),L=[""];m.forEach(q=>{const e=L[L.length-1];if(c.measureText(e+" "+q).width>550)L.push(q);else L[L.length-1]=(e+" "+q).trim();});L.forEach((q,j)=>c.fillText(q,455,h/2+80+j*50));});
      const bo=mat(0x6b4a30,.9,0,{map:texBois()});ajoute(g,new T.PlaneGeometry(3.9,2.28),new T.MeshStandardMaterial({map:t,roughness:.8}),0,2.3,.06);blocR(g,4.12,2.5,.09,0,2.3,0,bo,.03);[-1.6,1.6].forEach(a=>blocR(g,.14,2.6,.14,a,1.1,-.06,bo,.02));
      durs.push({x,z,r:1.1,h:3});fait=true;break;}});
  const murs=planter(scene,piste,durs).map(r=>({...r,h:1.6}));
  const libre=(x,z,r)=>piste.proche(x,z).d>DEMI+r+.6&&!MURS_FIXES.some(b=>x>b.x0-1&&x<b.x1+1&&z>b.z0-1&&z<b.z1+1)&&!murs.some(b=>x>b.x0-r&&x<b.x1+r&&z>b.z0-r&&z<b.z1+r)&&!durs.some(d=>Math.hypot(d.x-x,d.z-z)<d.r+r);
  // tonneaux à l'extérieur des virages serrés
  const poses=[];for(let i=0;i<piste.N;i+=2){const p=piste.at(i);if(Math.abs(p.k)<.055)continue;const l=-Math.sign(p.k)*(DEMI+1.5),x=p.x-p.tz*l,z=p.z+p.tx*l;if(!libre(x,z,.25)||poses.some(o=>Math.hypot(o.p[0]-x,o.p[2]-z)<2.3))continue;poses.push({p:[x,hSol(x,z)+.6,z],e:1.1,q:new T.Quaternion().setFromEuler(new T.Euler(0,i,0))});}
  lotTonneaux(scene,poses,true);poses.forEach(o=>durs.push({x:o.p[0],z:o.p[2],r:.5,h:1.3}));
  // ligne de départ, arche et feux
  const s0=piste.at(0),dep=new T.Group();dep.position.set(s0.x,0,s0.z);dep.rotation.y=Math.atan2(-s0.tx,-s0.tz);scene.add(dep); // +z vers les coureurs qui arrivent
  const li=ajoute(dep,new T.PlaneGeometry(DEMI*2,2),new T.MeshStandardMaterial({map:toile(320,64,(g)=>{for(let y=0;y<4;y++)for(let x=0;x<20;x++){g.fillStyle=(x+y)%2?"#1b1816":"#f4efe4";g.fillRect(x*16,y*16,16,16);}}),roughness:.9,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),0,.11,0);li.rotation.x=-Math.PI/2;li.castShadow=false;
  const ban=toile(2048,320,(g,w,h)=>{const d=g.createLinearGradient(0,0,0,h);d.addColorStop(0,"#8f3329");d.addColorStop(1,"#571a14");g.fillStyle=d;g.fillRect(0,0,w,h);for(let i=0;i<128;i++)for(let j=0;j<2;j++){g.fillStyle=(i+j)%2?"#1b1816":"#f4efe4";g.fillRect(i*16,j*16,16,16);g.fillRect(i*16,h-32+j*16,16,16);}
    const lt=ecrireTitre(g,w/2,h/2+40,190,"#fbf3e2","#f2b843");[-1,1].forEach(k=>poserMarque(g,"#f2d9a0",w/2+k*(lt/2+110),h/2,215));g.fillStyle="#f6e3b8";g.textAlign="center";g.font="600 40px Georgia, serif";g.fillText(NOM_MAISON,w/2,h/2+100);});
  const bois=mat(0x9a6a48,.8,0,{map:texBois()});[-1,1].forEach(k=>{blocR(dep,.4,5.7,.4,k*(DEMI+1.1),2.85,0,bois,.05);const f=tonneau(null,true);f.position.set(k*(DEMI+1.1),.58,.62);dep.add(f);durs.push({x:s0.x+k*(DEMI+1.1),z:s0.z,r:.55,h:6});
    ajoute(dep,new T.PlaneGeometry(DEMI*2+2.6,1.95),new T.MeshStandardMaterial({map:ban,roughness:.75}),0,5.3,k*.14).rotation.y=k>0?0:Math.PI;});
  blocR(dep,DEMI*2+2.8,2.05,.2,0,5.3,0,bois,.04);
  const boit=blocR(dep,2.5,.9,.3,0,3.85,.1,mat(0x17181a,.5,.4),.08);boit.castShadow=true;const feux=[0xff2a1c,0xff9a12,0x25d94a].map((c,i)=>{const m=new T.MeshStandardMaterial({color:lin(c).multiplyScalar(.12),emissive:lin(c),emissiveIntensity:0,roughness:.3});const o=boule(dep,.31,(i-1)*.78,3.85,.24,m,1,1,.5);o.castShadow=false;return m;});
  fondre(scene);
  return {durs,murs:MURS_FIXES.concat(murs),feux};
}

/* ---------- bruitages, tous synthétisés ---------- */
/* ---------- la musique de course ---------- */
// Air original, joué en synthèse : 24 mesures (refrain, refrain à deux voix, pont) en croches balancées.
// Une case = une croche ; « - » prolonge la note, « . » se tait. Dernier tour : plus vite et un ton plus haut.
const AIR_A="G4 . E5 . D5 C5 . E5|A4 . C5 . E5 D5 C5 .|F5 - E5 D5 . C5 A4 C5|D5 - B4 D5 G5 - . .|G4 . E5 . D5 C5 . E5|A4 C5 E5 A5 . G5 E5 .|F5 . A5 . G5 . B4 D5|C5 - - . C5 . . .",
  AIR_A2="E4 . C5 . B4 G4 . C5|E4 . A4 . C5 B4 A4 .|A4 - C5 A4 . A4 F4 A4|B4 - G4 B4 D5 - . .|E4 . C5 . B4 G4 . C5|E4 A4 C5 E5 . E5 C5 .|A4 . C5 . B4 . G4 B4|G4 - - . G4 . . .",
  AIR_B="A5 . F5 A5 . F5 C5 .|B5 . G5 B5 . G5 D5 .|G5 - E5 - B4 D5 E5 .|C5 E5 A5 - - . G5 .|F5 A5 C6 . A5 . F5 .|G5 B5 D6 . B5 . G5 .|A5 . F#5 . D5 F#5 A5 .|G5 . F5 . D5 . B4 .";
const ACCORDS_A="C,C|Am,Am|F,F|G,G|C,C|Am,Am|F,G|C,C",ACCORDS_B="F,F|G,G|Em,Em|Am,Am|F,F|G,G|D,D|G,G";
const TRIADES={C:[48,64,67,72],Am:[45,64,69,72],F:[41,65,69,72],G:[43,62,67,71],Em:[40,64,67,71],D:[50,62,66,69]};
const VOL_MUSIQUE=.6; // en fond, sous les bruitages
function creerMusique(c,sortie,bruitB){
  const DEMI={C:0,D:2,E:4,F:5,G:7,A:9,B:11},midi=n=>DEMI[n[0]]+(n[1]==="#"?1:0)+12*(+n.slice(-1)+1);
  const lireAir=t=>t.split("|").flatMap(m=>{const l=m.split(" ");return l.map((n,i)=>{if(n==="."||n==="-")return null;let d=1;while(l[i+d]==="-")d++;return {n:midi(n),d};});});
  const A=lireAir(AIR_A),A2=lireAir(AIR_A2),B=lireAir(AIR_B),AC=[ACCORDS_A,ACCORDS_A,ACCORDS_B].flatMap(t=>t.split("|").map(m=>m.split(",")));
  const bus=c.createGain();bus.gain.value=0;bus.connect(sortie);const doux=c.createBiquadFilter();doux.type="lowpass";doux.frequency.value=3400;doux.connect(bus);
  let pas=0,t0=0,vite=false;
  const son=(n,t,d,type,vol,vibre)=>{const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.value=440*2**((n-69)/12);if(vibre){const l=c.createOscillator(),lg=c.createGain();l.frequency.value=5.5;lg.gain.value=o.frequency.value*.006;l.connect(lg).connect(o.frequency);l.start(t);l.stop(t+d+.05);}
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(vol*.45,t+d*.75);g.gain.linearRampToValueAtTime(.0001,t+d);o.connect(g).connect(doux);o.start(t);o.stop(t+d+.02);};
  const frappe=(t,f,d,vol,type)=>{const s=c.createBufferSource(),b=c.createBiquadFilter(),g=c.createGain();s.buffer=bruitB;b.type=type;b.frequency.value=f;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(b).connect(g).connect(bus);s.start(t,(t*7.3)%1.5);s.stop(t+d);};
  const caisse=t=>{const o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(140,t);o.frequency.exponentialRampToValueAtTime(46,t+.11);g.gain.setValueAtTime(.42,t);g.gain.exponentialRampToValueAtTime(.0001,t+.16);o.connect(g).connect(bus);o.start(t);o.stop(t+.17);};
  function croche(i,t,q){ // q : durée de la croche
    const m=i>>3,u=i&7,partie=m>>3,k=i&63,h=vite?2:0,[ba,...ac]=TRIADES[AC[m][u>>2]],fin=(m&7)===7;
    const l=(partie===2?B:A)[k];if(l){son(l.n+h,t,q*l.d*.88,partie===2?"triangle":"square",partie===2?.24:.085,l.d>1);if(partie===2)son(l.n+h+12,t,q*l.d*.5,"sine",.05);}
    if(partie===1&&A2[k])son(A2[k].n+h,t,q*A2[k].d*.88,"sawtooth",.05,true);
    if(u%2===0){son((u%4?ba+(ba>45?-5:7):ba)+h,t,q*1.3,"triangle",.3);}
    else ac.forEach(n=>son(n+h,t,q*.45,"sawtooth",.032));
    if(u%4===0)caisse(t);if(u%4===2){frappe(t,1900,.13,.2,"bandpass");}frappe(t,7500,u%2?.05:.03,u%2?.075:.05,"highpass");
    if(fin&&u>4)frappe(t,1500+u*250,.08,.16,"bandpass");
  }
  return {bus,commencer(){pas=0;vite=false;t0=c.currentTime+.06;bus.gain.setTargetAtTime(VOL_MUSIQUE,c.currentTime,.05);},accelerer(){vite=true;},
    // programme les notes jusqu'à l'instant donné ; croches balancées (longue, brève)
    planifier(jusque){if(t0<c.currentTime-.3)t0=c.currentTime+.05;while(t0<jusque){const q=60/(vite?176:154)/2;croche(pas,t0,q);t0+=q*(pas%2?.82:1.18);pas=(pas+1)%192;}}};
}

function creerSons(){
  let c=null,maitre=null,muet=false,yip=null,bruitB=null,m=null,mus=null,musT=0,musOn=true;
  const pret=()=>{if(c)return true;try{c=new (window.AudioContext||window.webkitAudioContext)();maitre=c.createGain();maitre.gain.value=muet?0:.9;const k=c.createDynamicsCompressor();maitre.connect(k).connect(c.destination);
    bruitB=c.createBuffer(1,c.sampleRate*2,c.sampleRate);const d=bruitB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return true;}catch(e){c=null;return false;}};
  const gain=(v,s)=>{const g=c.createGain();g.gain.value=v;g.connect(s||maitre);return g;};
  const filtre=(type,f,q,s)=>{const b=c.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;b.connect(s);return b;};
  const souffle=(s)=>{const b=c.createBufferSource();b.buffer=bruitB;b.loop=true;b.connect(s);b.start(0,Math.random());return b;};
  const osc=(type,f,s)=>{const o=c.createOscillator();o.type=type;o.frequency.value=f;o.connect(s);o.start();return o;};
  const suivre=(p,v,t=.06)=>p.setTargetAtTime(v,c.currentTime,t);
  // note brève, avec glissando possible
  const note=(f,d=.15,type="square",vol=.06,f2,quand=0)=>{if(muet||!pret())return;const t=c.currentTime+quand,g=gain(0),o=c.createOscillator();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);o.start(t);o.stop(t+d);};
  // bruit bref filtré (choc, gerbe d'eau, galop…)
  const coup=(f,d=.12,vol=.3,q=1,f2,type="bandpass")=>{if(muet||!pret())return;const t=c.currentTime,g=gain(0),b=filtre(type,f,q,g),s=c.createBufferSource();s.buffer=bruitB;if(f2)b.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(b);s.start(t,Math.random());s.stop(t+d);};
  const bete=id=>id==="sanglier"||id==="chevreuil";
  const S={
    get muet(){return muet;},couper(v){muet=v;if(maitre)maitre.gain.value=v?0:.9;if(v&&yip)yip.pause();},
    reveiller(){if(pret())c.resume?.();},note,coup,
    // la musique a son propre réglage, en plus de la coupure générale ; en veille, tout se tait
    get musique(){return musOn;},reglerMusique(v){musOn=v;if(mus)mus.bus.gain.setTargetAtTime(v?VOL_MUSIQUE:0,c.currentTime,.05);},
    veille(v){if(c)v?c.suspend?.():c.resume?.();},
    lancerMusique(){S.finirMusique();if(!pret())return;mus=creerMusique(c,maitre,bruitB);mus.commencer();if(!musOn)S.reglerMusique(false);const f=()=>mus.planifier(c.currentTime+.35);f();musT=setInterval(f,100);},
    accelererMusique(){mus?.accelerer();},
    finirMusique(){clearInterval(musT);if(!mus)return;const x=mus.bus;mus=null;x.gain.cancelScheduledValues(c.currentTime);x.gain.setTargetAtTime(0,c.currentTime,.12);setTimeout(()=>x.disconnect(),900);},
    // moteur du véhicule du joueur + vent + pneus
    demarrer(id){S.arreter();if(!pret())return;c.resume?.();const s=gain(0),src=[];suivre(s.gain,1,.2);m={id,s,src,pas:0,grogne:2};
      m.ventG=gain(0,s);m.ventF=filtre("bandpass",500,.5,m.ventG);src.push(souffle(m.ventF));
      m.derG=gain(0,s);src.push(souffle(filtre("bandpass",bete(id)?500:1900,bete(id)?1:3.5,m.derG)));
      if(id==="tracteur"){m.g=gain(.0,s);const lp=filtre("lowpass",420,2,m.g),am=gain(.55,lp);m.o1=osc("sawtooth",30,am);m.o2=osc("square",15,am);m.o3=osc("sawtooth",30.7,am);const lg=gain(.45,am.gain);m.lfo=osc("square",15,lg);src.push(m.o1,m.o2,m.o3,m.lfo);m.lp=lp;}
      if(id==="skate"){m.g=gain(0,s);m.f=filtre("bandpass",700,.9,m.g);src.push(souffle(m.f));}
      if(id==="velo"){m.g=gain(0,s);m.f=filtre("highpass",3200,.6,m.g);src.push(souffle(m.f));}},
    rouler(k,gaz){if(!m||muet)return;const v=Math.abs(k.s),n=borne(v/20,0,1.4),b=k.boost>0?1:0;
      suivre(m.ventG.gain,n*n*.1+b*.06);suivre(m.ventF.frequency,350+n*700+b*400);suivre(m.derG.gain,k.sol&&v>10&&Math.abs(k.volant)>.75?.055:0,.05);
      if(m.id==="tracteur"){const r=k.sol?.35+n*.75+(gaz?.12:0)+b*.25:1.2,f=24+r*34;suivre(m.o1.frequency,f);suivre(m.o3.frequency,f*1.02);suivre(m.o2.frequency,f/2);suivre(m.lfo.frequency,f/2);suivre(m.lp.frequency,260+r*520);suivre(m.g.gain,.2+.1*(gaz?1:0));}
      if(m.id==="skate"){suivre(m.g.gain,k.sol?n*.26:0,.03);suivre(m.f.frequency,420+n*900);if(k.dist-m.pas>3.4&&k.sol&&v>3){m.pas=k.dist;coup(1500,.035,.1,2);setTimeout(()=>coup(1300,.035,.08,2),45);}}
      if(m.id==="velo"){suivre(m.g.gain,k.sol?n*.05:0);if(k.dist-m.pas>.55&&k.sol&&v>2){m.pas=k.dist;note(gaz?1700:2600,.014,"square",gaz?.012:.03);}}
      if(bete(m.id)){const leger=m.id==="chevreuil";if(k.sol&&v>2&&k.dist-m.pas>(m.temps%2?2.1:.95)){m.pas=k.dist;m.temps=(m.temps||0)+1;coup(leger?210:110,leger?.06:.09,leger?.42:.55,1.2,leger?110:60,"lowpass");}m.grogne-=.016;if(m.grogne<0){m.grogne=(leger?5:2.5)+Math.random()*4;S[leger?"aboyer":"grogner"]();}}},
    grogner(){if(muet||!pret())return;for(let i=0;i<3;i++)note(95+Math.random()*30,.13,"sawtooth",.09,62,i*.12);coup(420,.3,.12,3);},
    aboyer(){if(muet||!pret())return;note(420,.16,"sawtooth",.07,210);coup(900,.16,.22,1.5,450);},
    arreter(){S.finirMusique();if(!m)return;const x=m;m=null;suivre(x.s.gain,0,.08);setTimeout(()=>{x.src.forEach(o=>{try{o.stop();}catch(e){}});x.s.disconnect();},500);},
    boost(){coup(500,.75,.4,1.2,3600);note(180,.6,"sawtooth",.05,880);note(1568,.09,"sine",.09);note(2093,.16,"sine",.09,null,.08);},
    choc(f){coup(260,.16,borne(f,.15,.6),1,90,"lowpass");coup(1800,.05,.14,1);},plouf(){coup(900,.7,.6,.7,200);coup(3000,.35,.2,.8);},atterrir(f){coup(150,.14,borne(f,.1,.5),1,60,"lowpass");},
    lancer(){coup(900,.16,.3,1.4,2600);note(520,.12,"sine",.08,900);},splash(f){coup(700,.28,.5*f,.9,180,"lowpass");note(300,.2,"sine",.1*f,90);},cueillir(){note(1175,.08,"triangle",.12);note(1568,.12,"triangle",.12,null,.07);},
    klaxon(id){if(id==="velo"){[0,.12].forEach(t=>note(2350,.3,"sine",.1,null,t));}else if(id==="tracteur"){note(220,.35,"sawtooth",.09);note(277,.35,"sawtooth",.07);}else if(id==="sanglier")S.grogner();else if(id==="chevreuil")S.aboyer();else coup(1500,.06,.3,2);},
    victoire(){if(muet)return;try{yip=yip||new Audio("sons/yippee.mp3");yip.currentTime=1;yip.volume=.6;yip.play().catch(()=>{});}catch(e){}[523,659,784,1047].forEach((f,i)=>note(f,.28,"triangle",.12,null,i*.13));},
    fermer(){S.arreter();yip?.pause();const x=c;c=null;x?.close?.().catch?.(()=>{});}
  };
  return S;
}

/* ---------- le salon en ligne ---------- */
// Un seul salon, de navigateur à navigateur (PeerJS), sans code ni compte. Le premier arrivé tient le salon et relaie les messages ;
// s'il part, les autres le rouvrent. Tout ce qui vient du réseau est vérifié : types, bornes, propriétaire du véhicule.
const PEER_SRC="https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.4/peerjs.min.js",SALON="ravignan-armarace-salon",PLACES=4;
let peerCharge=null;
const chargerPeer=()=>window.Peer?Promise.resolve():peerCharge||(peerCharge=new Promise((ok,ko)=>{const s=document.createElement("script");s.src=PEER_SRC;s.onload=()=>ok();s.onerror=()=>{peerCharge=null;s.remove();ko(new Error("PeerJS"));};document.head.appendChild(s);}));
const propre=n=>String(n==null?"":n).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g,"").trim().slice(0,14)||"Joueur";
const echappe=t=>String(t).replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const entier=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
// moi() → {nom,v,p} (p : 0 au salon, 1 en course, 2 aux résultats) ; etat(texte), joueurs(), recevoir(message, id de l'expéditeur)
function creerSalon({moi,etat,joueurs,recevoir}){
  let pair=null,lien=null,hote=false,ferme=false,essai=0,minuteur=0,suivant=2;const liens=new Map(); // id → {cn,nom,v,p}
  // un « pouls » toutes les 3 s : 10 s de silence, et l'autre est considéré comme parti (onglet fermé d'un coup, téléphone en veille…)
  let vuHote=0,couper=null;
  const pouls=setInterval(()=>{if(!S.id)return;const t=performance.now();S.envoyer({t:"pouls"});if(hote)liens.forEach(l=>{if(t-l.vu>1e4){l.parti();try{l.cn.close();}catch(e){}}});else if(t-vuHote>1e4&&couper)couper();},3000);
  const S={id:0,liste:[],get hote(){return hote;},get ouvert(){return S.id>0;},
    // l'hôte parle à tous, un invité parle à l'hôte
    envoyer(m){if(hote)liens.forEach(l=>dire(l.cn,m));else if(lien)dire(lien,m);},
    maj(){if(!S.id)return;if(hote)publier();else dire(lien,{t:"moi",...moi()});},
    quitter(){ferme=true;clearTimeout(minuteur);clearInterval(pouls);lacher();}};
  const dire=(cn,m)=>{if(cn&&cn.open)try{cn.send(m);}catch(e){}};
  const lacher=()=>{const p=pair;pair=null;lien=null;hote=false;liens.clear();S.id=0;S.liste=[];if(p)try{p.destroy();}catch(e){}};
  const fiche=d=>({nom:propre(d.nom),v:entier(d.v,0,VEHICULES.length-1)?d.v:0,p:entier(d.p,0,2)?d.p:0});
  function publier(){S.liste=[{id:1,...fiche(moi())},...[...liens].map(([id,l])=>({id,nom:l.nom,v:l.v,p:l.p}))];S.envoyer({t:"salon",j:S.liste});joueurs();}
  const plusTard=(f,ms)=>{clearTimeout(minuteur);minuteur=setTimeout(()=>{if(!ferme)f();},ms);};
  function rejoindre(){
    lacher();if(ferme)return;etat("Connexion au salon…");
    if(++essai>9){essai=0;etat("Le salon ne répond pas. Vérifie ta connexion internet, puis réessaie.",true);return;}
    let fini=false;const p=pair=new Peer(),rate=ouvrir=>{if(fini||pair!==p)return;fini=true;clearTimeout(minuteur);if(ouvrir)tenir();else plusTard(rejoindre,500+Math.random()*900);};
    plusTard(()=>rate(essai%2===1),8000);
    p.on("error",e=>{if(e&&e.type==="peer-unavailable")rate(true);else if(!S.id)rate(false);});
    p.on("open",()=>{if(pair!==p)return;const cn=p.connect(SALON,{reliable:true,serialization:"json"});
      const perdu=()=>{if(pair!==p)return;if(S.id){S.id=0;S.liste=[];joueurs();etat("Le salon se rouvre…");fini=true;essai=0;lien=null;plusTard(rejoindre,200+Math.random()*1200);}else rate(false);};
      couper=perdu;cn.on("open",()=>dire(cn,{t:"moi",...moi()}));cn.on("close",perdu);cn.on("error",perdu);
      cn.on("data",m=>{vuHote=performance.now();if(pair!==p||!m||typeof m!=="object")return;
        if(m.t==="complet"){fini=true;clearTimeout(minuteur);lacher();etat("Le salon est complet : 4 joueurs maximum. Réessaie dans un moment.",true);return;}
        if(m.t==="bienvenue"&&entier(m.id,2,1e9)){fini=true;clearTimeout(minuteur);essai=0;lien=cn;S.id=m.id;etat("");return;}
        if(!S.id||m.t==="pouls")return;
        if(m.t==="salon"&&Array.isArray(m.j)){S.liste=m.j.slice(0,PLACES).filter(j=>j&&entier(j.id,1,1e9)).map(j=>({id:j.id,...fiche(j)}));joueurs();return;}
        recevoir(m,1);});});
  }
  function tenir(){
    lacher();if(ferme)return;const p=pair=new Peer(SALON);let ouvert=false;
    plusTard(()=>{if(!ouvert&&pair===p)rejoindre();},8000);
    p.on("open",()=>{if(pair!==p||ouvert)return;ouvert=true;clearTimeout(minuteur);essai=0;hote=true;suivant=2;S.id=1;etat("");publier();});
    p.on("error",e=>{if(pair!==p)return;if(!ouvert)plusTard(rejoindre,400+Math.random()*900);
      else if(e&&e.type==="unavailable-id"){S.id=0;S.liste=[];joueurs();rejoindre();}}); // au réveil d'une mise en veille, quelqu'un d'autre tient déjà le salon
    p.on("disconnected",()=>{if(pair===p&&ouvert)setTimeout(()=>{if(pair===p&&!p.destroyed&&p.disconnected)try{p.reconnect();}catch(e){}},1500);});
    p.on("connection",cn=>{let id=0;const parti=()=>{if(id&&liens.delete(id)&&pair===p){publier();recevoir({t:"parti"},id);}};
      cn.on("close",parti);cn.on("error",parti);
      cn.on("data",m=>{if(pair!==p||!m||typeof m!=="object")return;
        if(!id){if(m.t!=="moi")return;if(liens.size>=PLACES-1){dire(cn,{t:"complet"});setTimeout(()=>cn.close(),500);return;}
          id=suivant++;liens.set(id,{cn,parti,vu:performance.now(),...fiche(m)});dire(cn,{t:"bienvenue",id});publier();return;}
        if(!liens.has(id))return;liens.get(id).vu=performance.now();if(m.t==="pouls")return;
        if(m.t==="moi"){Object.assign(liens.get(id),fiche(m));publier();return;}
        recevoir(m,id);});});
  }
  S.relayer=(m,sauf)=>{if(hote)liens.forEach((l,id)=>{if(id!==sauf)dire(l.cn,m);});};
  etat("Connexion au salon…");chargerPeer().then(()=>{if(!ferme)rejoindre();}).catch(()=>etat("Impossible de charger le mode en ligne. Vérifie ta connexion internet.",true));
  return S;
}

/* ---------- le palmarès du meilleur tour ---------- */
// Commun à tous les joueurs : deux fonctions publiques de la base (supabase/maj-2026-12-31.sql), mêmes adresse et clé publique que l'app.
// Tant qu'elles n'existent pas, le palmarès reste caché. En mode démo (sans base), il est gardé sur l'appareil.
const SUPA_URL="https://zvrzpfyxtqygzsihjccu.supabase.co", SUPA_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp2cnpwZnl4dHF5Z3pzaWhqY2N1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI3NjYwNzMsImV4cCI6MjEwODM0MjA3M30.XImY1lOpd-CIZ4ZTx_7ADpUlrwqE1xYH8-23NPkDZXo";
const PALMARES={
  liste:null, // null : indisponible
  verifier:l=>Array.isArray(l)?l.filter(e=>e&&typeof e.p==="string"&&Number.isFinite(+e.t)&&VEHICULES.some(v=>v.id===e.v)).map(e=>({p:propre(e.p),v:e.v,t:+e.t})):null,
  async appel(f,corps){
    const c=new AbortController(),m=setTimeout(()=>c.abort(),8000);
    try{const q=await fetch(SUPA_URL+"/rest/v1/rpc/"+f,{method:"POST",signal:c.signal,headers:{apikey:SUPA_KEY,Authorization:"Bearer "+SUPA_KEY,"Content-Type":"application/json"},body:JSON.stringify(corps)});
      if(!q.ok)throw new Error("palmarès "+q.status);return PALMARES.verifier(await q.json());}finally{clearTimeout(m);}},
  local:()=>{try{return PALMARES.verifier(JSON.parse(localStorage.getItem("course-palmares")||"[]"))||[];}catch(e){return [];}},
  async lire(){try{PALMARES.liste=/^https/.test(SUPA_URL)?await PALMARES.appel("palmares_lire",{}):PALMARES.local();}catch(e){}return PALMARES.liste;},
  async ajouter(p,v,t){
    if(/^https/.test(SUPA_URL))return PALMARES.liste=await PALMARES.appel("palmares_ajouter",{nom:p,engin:v,temps:t});
    const l=PALMARES.local(),a=l.find(e=>e.p.toLowerCase()===p.toLowerCase());if(!a)l.push({p,v,t});else if(t<a.t)Object.assign(a,{p,v,t});l.sort((x,y)=>x.t-y.t);
    try{localStorage.setItem("course-palmares",JSON.stringify(l));}catch(e){}return PALMARES.liste=l;}
};

/* ---------- les framboises ---------- */
const geoFramboise=()=>{ // drupéoles serrées en spirale autour d'un cœur ovoïde
  const l=[],n=46;for(let i=0;i<n;i++){const v=(i+.5)/n,y=1-2*v,a=i*2.39996,r=Math.sqrt(1-y*y),e=.27*(y<0?1-.28*y*y:1),g=new THREE.SphereGeometry(.082,8,6);g.translate(Math.cos(a)*r*e,y*.33,Math.sin(a)*r*e);l.push(g);}
  return coller(l);};
function coller(l){const pos=[],nor=[],ind=[];let d=0;l.forEach(g=>{pos.push(...g.attributes.position.array);nor.push(...g.attributes.normal.array);for(const i of g.index.array)ind.push(i+d);d+=g.attributes.position.count;g.dispose();});
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g.setAttribute("normal",new THREE.Float32BufferAttribute(nor,3));g.setIndex(ind);return g;}
function creerFramboise(geo){
  const g=new THREE.Group(),c=new THREE.Mesh(geo,mat(0xc4123f,.28)),v=mat(0x4d8a35,.8);c.castShadow=true;g.add(c);
  for(let i=0;i<5;i++){const a=i*Math.PI*.4,f=new THREE.Mesh(new THREE.ConeGeometry(.055,.24,5),v);f.position.set(Math.cos(a)*.12,.36,Math.sin(a)*.12);f.rotation.set(Math.sin(a)*1.15,0,-Math.cos(a)*1.15);g.add(f);}
  const t=new THREE.Mesh(new THREE.CylinderGeometry(.018,.024,.17,6),v);t.position.y=.45;g.add(t);return g;
}
const ICO_FRAMBOISE='<svg viewBox="0 0 24 28" aria-hidden="true"><path d="M12 8C9 3 5 4 3 5c2 3 5 4 9 3 4 1 7 0 9-3-2-1-6-2-9 3z" fill="#5fa044"/><path d="M12 8V1" stroke="#4d8a35" stroke-width="2"/><g fill="#d81b4c" stroke="#8f0d30" stroke-width=".7"><circle cx="7" cy="11" r="3.4"/><circle cx="12" cy="10.5" r="3.4"/><circle cx="17" cy="11" r="3.4"/><circle cx="5.8" cy="16" r="3.4"/><circle cx="18.2" cy="16" r="3.4"/><circle cx="8.6" cy="20.6" r="3.4"/><circle cx="15.4" cy="20.6" r="3.4"/><circle cx="12" cy="15.8" r="3.6"/><circle cx="12" cy="24" r="3.2"/></g></svg>';

/* ---------- les styles ---------- */
const STYLES=`.sk-hud{position:absolute;inset:0;pointer-events:none;font-weight:800;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.55)}
.sk-score{position:absolute;left:12px;top:10px;display:flex;flex-direction:column;line-height:1}.sk-score b{font-size:28px}.sk-score small{font-size:11px;letter-spacing:.08em;text-transform:uppercase}
.sk-info{position:absolute;right:12px;top:10px;display:flex;flex-direction:column;align-items:flex-end;gap:3px;font-size:15px}
.sk-msg{position:absolute;left:50%;top:22%;transform:translate(-50%,-50%) scale(.9);max-width:90%;text-align:center;font-size:20px;background:rgba(90,47,40,.78);padding:8px 16px;border-radius:12px;opacity:0;transition:opacity .2s,transform .2s}
.sk-msg.on{opacity:1;transform:translate(-50%,-50%) scale(1)}
.sk-outils{position:absolute;left:12px;bottom:12px;display:flex;gap:6px}
.sk-outils button,.sk-touches button{border:1px solid rgba(255,255,255,.6);background:rgba(30,20,18,.45);color:#fff;font:inherit;font-weight:800;border-radius:12px;cursor:pointer}
.sk-outils button{padding:6px 10px;font-size:13px}
.sk-touches{position:absolute;inset:auto 10px 54px 10px;display:none;justify-content:space-between;align-items:flex-end;pointer-events:none}
.sk-touches div{display:flex;gap:8px;pointer-events:auto}.sk-touches button{width:58px;height:58px;font-size:22px;touch-action:none}
.sk-touches .sk-saut{width:76px;background:rgba(123,42,34,.75)}
@media (pointer:coarse){.en-course .sk-touches{display:flex}}
.sk-ecran{position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(20,14,12,.45);padding:14px}
.sk-ecran.on{display:flex}
.sk-carte{background:var(--surface,#fff);color:var(--fg,#1e1513);border-radius:16px;padding:18px 20px;max-width:420px;max-height:100%;overflow:auto;box-shadow:0 8px 30px rgba(0,0,0,.3)}
.sk-carte ul{margin:8px 0 12px;padding-left:18px;font-size:13px;line-height:1.5}.sk-carte p{margin:6px 0}
.sk-titre{font-size:22px;font-weight:900;color:var(--accent-ink,#4a2520)}.sk-rec{font-weight:700}
.sk-hud[hidden]{display:none}.sk-score b{font-size:38px}.sk-score small{margin-top:4px}
.sk-info canvas{width:110px!important;height:150px!important;opacity:.92}
.sk-boost{position:absolute;left:50%;bottom:16px;width:min(180px,40%);height:10px;transform:translateX(-50%);border-radius:99px;background:rgba(30,20,18,.45);overflow:hidden;opacity:0;transition:opacity .2s}.sk-boost.on{opacity:1}
.sk-boost i{display:block;height:100%;width:0;background:linear-gradient(90deg,#c9601c,#f5c560)}
.sk-feux{position:absolute;left:50%;top:15%;transform:translate(-50%,-160%);display:flex;gap:12px;padding:12px 16px;border-radius:20px;background:linear-gradient(#33363a,#121315);border:2px solid #55595e;box-shadow:0 10px 26px rgba(0,0,0,.45);opacity:0;transition:transform .35s,opacity .35s}.sk-feux.vu{transform:translate(-50%,0);opacity:1}
.sk-feux i{width:52px;height:52px;border-radius:50%;background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.35),transparent 45%),var(--c);filter:brightness(.25);box-shadow:inset 0 0 0 4px rgba(0,0,0,.35)}.sk-feux i:nth-child(1){--c:#ff3526}.sk-feux i:nth-child(2){--c:#ff9d1c}.sk-feux i:nth-child(3){--c:#2bdc55}
.sk-feux i.on{filter:none;box-shadow:0 0 30px 6px var(--c),inset 0 0 0 4px rgba(255,255,255,.25)}
.sk-fait{position:absolute;left:50%;bottom:36px;width:min(520px,56%);transform:translate(-50%,14px);padding:8px 14px;border-radius:12px;background:rgba(251,246,234,.94);color:#3b2a20;border-left:5px solid #b99a5b;text-shadow:none;font-weight:600;font-size:14px;line-height:1.35;opacity:0;transition:opacity .25s,transform .25s}.sk-fait.on{opacity:1;transform:translate(-50%,0)}.sk-fait b,.sk-savais b{color:#7b2a22}
.sk-logo{position:absolute;left:14px;top:10px;display:none;align-items:center;gap:10px;pointer-events:none;color:#fbf3e2;filter:drop-shadow(0 3px 5px rgba(0,0,0,.75))}.au-chai .sk-logo{display:flex}.sk-logo img{height:72px}.sk-logo span{display:flex;flex-direction:column}
.sk-logo b{font:400 60px/.95 "ArmaRace","Arial Black",Impact,sans-serif;letter-spacing:.01em}.sk-logo i{font-style:inherit;padding-right:.08em;background:linear-gradient(180deg,#ffe08a 15%,#f0a92e 52%,#c4621b 90%);-webkit-background-clip:text;background-clip:text;color:transparent}
.sk-logo small{font:600 13px Georgia,serif;letter-spacing:.2em;text-transform:uppercase;color:#f2d9a0;margin:3px 0 0 4px}
.sk-go{border:0;border-radius:12px;padding:11px 26px;font:400 21px "ArmaRace","Arial Black",sans-serif;color:#2a120c;background:linear-gradient(180deg,#ffdf8c,#eda52c);box-shadow:0 4px 0 #9c5414;cursor:pointer}.sk-go:active{transform:translateY(3px);box-shadow:0 1px 0 #9c5414}
.sk-savais{margin:0;max-width:560px;padding:6px 14px;border-radius:10px;background:rgba(251,246,234,.94);color:#3b2a20;font-size:13px;font-weight:600;text-align:center}
.sk-mod{margin:0;font-size:10.5px;color:rgba(255,255,255,.78);text-align:center;max-width:640px}.sk-carte .sk-mod{color:var(--muted,#7a6a64);margin-top:10px;text-align:left}
.sk-quiz{border-top:1px solid rgba(120,90,70,.25);padding-top:6px;margin:10px 0}.sk-quiz div{display:flex;flex-wrap:wrap;gap:6px}.sk-quiz button{border:1px solid #b99a5b;background:transparent;color:inherit;font:inherit;font-size:14px;font-weight:700;padding:9px 13px;border-radius:10px;cursor:pointer}.sk-quiz button.ok{background:#2f7d3c;border-color:#2f7d3c;color:#fff}.sk-quiz button.ko{background:#a5342a;border-color:#a5342a;color:#fff}.sk-rep{font-size:13px;min-height:1.2em}
.au-chai #sk-chai{display:none}.au-chai .sk-outils{bottom:auto;top:12px;left:auto;right:12px}
.sk-choix{position:absolute;left:0;right:0;bottom:0;display:flex;flex-direction:column;align-items:center;gap:7px;padding:26px 10px 8px;background:linear-gradient(transparent,rgba(12,7,5,.8) 45%);pointer-events:none}.sk-choix:empty{display:none}.sk-choix button{pointer-events:auto}
.sk-fiche{display:flex;align-items:center;gap:10px;width:min(440px,100%);color:#fff}
.sk-fl{flex:none;width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,255,255,.5);background:rgba(30,20,18,.7);color:#fff;font-size:17px;cursor:pointer}
.sk-det{flex:1;min-width:0;background:rgba(30,18,13,.8);border-radius:14px;padding:8px 14px;text-align:center}.sk-det b{font-size:18px}.sk-det p{margin:2px 0 6px;font-size:13px}.sk-det small{display:block;margin-top:5px;font-weight:700;color:#f5c560}
.sk-notes{display:grid;grid-template-columns:auto 1fr auto 1fr;gap:4px 8px;align-items:center;font-size:11px;text-align:left}
.sk-notes i{height:7px;border-radius:9px;background:linear-gradient(90deg,#f5c560 calc(var(--n)*20%),rgba(255,255,255,.2) 0)}
.sk-podium{list-style:none;margin:10px 0;padding:0}.sk-podium li{display:flex;gap:10px;align-items:baseline;padding:6px 10px;border-radius:9px}.sk-podium li b{width:34px}.sk-podium li span{flex:1}.sk-podium li em{font-style:normal;font-variant-numeric:tabular-nums}.sk-podium .moi{background:var(--accent-ink,#4a2520);color:var(--surface,#fff);font-weight:800}
.sk-btns{display:flex;gap:8px;flex-wrap:wrap}
@media (max-width:600px){.sk-msg{font-size:16px;top:34%}.sk-info canvas{width:80px!important;height:109px!important}.sk-feux i{width:38px;height:38px}
.sk-fait{left:10px;top:74px;bottom:auto;width:calc(100% - 116px);font-size:12.5px;padding:6px 10px;transform:translateY(-8px)}.sk-fait.on{transform:none}.sk-logo{left:8px;top:52px}.sk-logo img{height:50px}.sk-logo b{font-size:42px}.sk-logo small{font-size:10px}.sk-savais{font-size:12px}.sk-det{padding:7px 10px}.sk-det p{font-size:12px}.sk-notes{font-size:10px;gap:3px 6px}.sk-mod{font-size:9.5px}.sk-carte{padding:14px}}
@media (max-height:480px) and (min-width:601px){.sk-savais,.au-chai .sk-det p{display:none}.sk-choix{gap:4px;padding:16px 10px 4px}.sk-go{padding:7px 20px;font-size:17px}.sk-logo img{height:46px}.sk-logo b{font-size:38px}.sk-logo small{font-size:9px}.sk-info canvas{width:74px!important;height:101px!important}.sk-touches{bottom:46px}.sk-fait{bottom:auto;top:8px;width:46%;font-size:12px;padding:5px 10px}.sk-mod{font-size:9px}.sk-feux{padding:7px 10px}.sk-feux i{width:32px;height:32px}}
.sk-fram{display:flex;gap:2px;margin-top:8px;height:24px}.sk-fram svg{width:20px;height:24px;filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))}.sk-fram svg.vide{opacity:.25;filter:grayscale(1)}
.sk-touches .sk-tir{width:76px;height:76px;border-radius:50%;background:rgba(170,20,60,.8);display:flex;align-items:center;justify-content:center}.sk-tir svg{width:34px;height:40px;pointer-events:none}.sk-tir b{font-size:20px;margin-left:2px;pointer-events:none}.sk-tir.vide{filter:grayscale(1);opacity:.55}
.sk-touches .sk-droite{flex-direction:column;align-items:flex-end}
.sk-jus{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .5s;background:radial-gradient(circle at 24% 30%,rgba(196,18,63,.9) 0 7%,transparent 8.5%),radial-gradient(circle at 70% 22%,rgba(170,12,52,.88) 0 9%,transparent 10.5%),radial-gradient(circle at 83% 62%,rgba(208,30,74,.86) 0 6%,transparent 7.5%),radial-gradient(circle at 15% 72%,rgba(170,12,52,.86) 0 8%,transparent 9.5%),radial-gradient(circle at 48% 12%,rgba(208,30,74,.8) 0 4%,transparent 5%),radial-gradient(circle at 60% 82%,rgba(196,18,63,.8) 0 5%,transparent 6.5%)}.sk-jus.on{opacity:1;transition:none}
.sk-palm{display:none;position:absolute;right:12px;top:58px;width:216px;box-sizing:border-box;padding:8px 10px;border-radius:12px;background:rgba(30,18,13,.84);border:1px solid rgba(245,197,96,.5);color:#fff;font-size:13px}.au-chai .sk-palm.on{display:block}
.sk-palm button{display:flex;width:100%;justify-content:space-between;align-items:baseline;gap:8px;border:0;background:none;padding:0 0 4px;color:#ffe08a;font:400 15px "ArmaRace","Arial Black",sans-serif;cursor:pointer}.sk-palm button small{font:600 11px sans-serif;text-decoration:underline;white-space:nowrap}
.sk-tours{list-style:none;margin:0;padding:0;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;max-height:min(180px,28vh)}.sk-tours li{display:flex;gap:6px;padding:3px 4px;border-radius:6px;font-size:13px}.sk-tours li b{min-width:26px}.sk-tours li span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sk-tours li em{font-style:normal;font-variant-numeric:tabular-nums}.sk-tours li.moi{background:#b99a5b;color:#24110b;font-weight:800}
.sk-tout .sk-tours{max-height:50vh;margin:10px 0}.sk-tout .sk-tours li{font-size:15px;padding:5px 6px}.sk-tout{width:min(420px,100%);box-sizing:border-box}
.sk-inscrire{border-top:1px solid rgba(120,90,70,.25);margin:10px 0 0;padding:6px 0}.sk-inscrire form{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}.sk-inscrire input{flex:1;min-width:110px;font:inherit;font-size:16px;padding:8px 10px;border-radius:9px;border:1px solid #b99a5b;background:#fbf6ea;color:#3b2a20;user-select:text;-webkit-user-select:text}.sk-inscrire small{color:var(--muted,#7a6a64)}
.sk-duo{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}.sk-ligne{border:1.5px solid #f5c560;border-radius:12px;padding:9px 18px;font:400 18px "ArmaRace","Arial Black",sans-serif;color:#ffe3a0;background:rgba(30,18,13,.8);cursor:pointer}.sk-go:disabled{filter:grayscale(.8);opacity:.6;cursor:default}
.sk-salon{box-sizing:border-box;width:min(560px,100%);background:rgba(30,18,13,.86);border:1px solid rgba(245,197,96,.5);border-radius:14px;padding:8px 14px;color:#fff;font-size:13px}.sk-salon header{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap}.sk-salon header b{font:400 17px "ArmaRace","Arial Black",sans-serif;color:#ffe08a}
.sk-salon label{display:flex;gap:6px;align-items:center;font-weight:700}.sk-salon input{width:130px;box-sizing:border-box;font:inherit;font-size:16px;padding:4px 8px;border-radius:8px;border:1px solid #b99a5b;background:#fbf6ea;color:#3b2a20;user-select:text;-webkit-user-select:text}
.sk-salon ul{list-style:none;margin:6px 0 0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:4px 10px}.sk-salon li{display:flex;gap:6px;min-width:0;align-items:baseline}.sk-salon li span{font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sk-salon li small{opacity:.75;white-space:nowrap}.sk-salon p{margin:6px 0 0}
@media (max-width:600px){.sk-palm{top:116px;right:8px;width:170px;padding:6px 8px;font-size:12px}.sk-palm button{font-size:13px;white-space:nowrap}.sk-palm button small{font-size:10px}.sk-palm li:nth-child(n+4){display:none}.sk-palm .sk-tours li{font-size:12px;padding:2px}.sk-fram{display:none}.sk-salon{padding:7px 10px;font-size:12px}.sk-go{padding:9px 18px;font-size:18px}.sk-ligne{padding:7px 14px;font-size:16px}}
@media (max-height:480px) and (min-width:601px){.sk-palm{top:48px;padding:5px 9px;width:190px}.sk-palm li:nth-child(n+4){display:none}.sk-palm .sk-tours li{font-size:12px;padding:1px 2px}.sk-salon{padding:5px 12px}.sk-salon ul{grid-template-columns:repeat(4,1fr)}.sk-ligne{padding:6px 14px;font-size:15px}.sk-touches .sk-tir{width:62px;height:62px}.sk-touches .sk-droite{flex-direction:row;align-items:center}}
`;
const poserStyles=()=>{if(document.getElementById("sk-styles"))return;const s=document.createElement("style");s.id="sk-styles";s.textContent=STYLES;document.head.appendChild(s);};

/* ---------- le jeu ---------- */
let prets=null;
const chargerHabillage=()=>prets||(prets=Promise.all([
  chargerMarque().catch(()=>{imgMarque=null;}),
  (async()=>{try{const f=new FontFace("ArmaRace",`url(${POLICE})`);await f.load();document.fonts.add(f);}catch(e){}})(),
]));
window.lancerSkate=async function(box){
  poserStyles();
  await chargerHabillage();
  await new Promise(r=>setTimeout(r,30)); // laisse s'afficher le message de chargement
  if(!box.isConnected)return;
  const T=THREE,renderer=new T.WebGLRenderer({antialias:true,powerPreference:"high-performance"});
  let ratio=Math.min(doigt?1.6:2,window.devicePixelRatio||1);renderer.setPixelRatio(ratio);renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const camera=new T.PerspectiveCamera(62,16/10,.1,700),modeles=VEHICULES.map(v=>{const m=MODELES[v.id]();fondre(m);return m;}),chai=creerChai(modeles);

  const scene=new T.Scene();scene.fog=new T.Fog(lin(0xd9e6ee),110,380);creerCiel(renderer,scene);
  const {sun}=decorChateau(scene,true);sun.color.copy(lin(0xffe6bd));sun.intensity=2.5;scene.traverse(o=>{if(o.isHemisphereLight){o.color.copy(lin(0xcfe2f5));o.groundColor.copy(lin(0x7b7a4e));o.intensity=.28;}});
  const om=sun.shadow.camera,oe=doigt?30:42;Object.assign(om,{left:-oe,right:oe,top:oe,bottom:-oe,near:5,far:190});om.updateProjectionMatrix();sun.shadow.mapSize.set(doigt?1024:2048,doigt?1024:2048);sun.shadow.bias=-.0006;sun.shadow.normalBias=.04;scene.add(sun.target);
  const piste=creerPiste(),LT=piste.N,{durs:ronds,murs,feux}=decorerCourse(scene,piste);
  const ecusson=texEcusson(),annees=(typeof MILL!=="undefined"?MILL.map(m=>m.an):[]).concat(["1981","1983","1985","1989","1991","1992","1993","1999","2004","2010"]);
  const bouteilles=BOUTEILLES.map(([part,l],i)=>{const s=part*LT,p=piste.point(s,l),b=creerBouteille(annees[i%annees.length],ecusson);realiser(b);b.scale.setScalar(1.7);b.userData.y0=H(p.x,p.z)+.35;b.position.set(p.x,b.userData.y0,p.z);Object.assign(b.userData,{s,l,retour:0});scene.add(b);return b;});
  const geoF=geoFramboise(),framboises=FRAMBOISES.map(([part,l])=>{const s=part*LT,p=piste.point(s,l),b=creerFramboise(geoF);b.scale.setScalar(1.5);b.userData={y0:H(p.x,p.z)+.95,retour:0};b.position.set(p.x,b.userData.y0,p.z);scene.add(b);return b;});
  const tirs=[];for(let i=0;i<16;i++){const o=creerFramboise(geoF);o.visible=false;scene.add(o);tirs.push({o,vie:0});}
  // gouttes d'armagnac, poussière, éclaboussures
  const grains=[],texG=toile(64,64,(g,w)=>{const d=g.createRadialGradient(32,32,2,32,32,30);d.addColorStop(0,"rgba(255,255,255,1)");d.addColorStop(.4,"rgba(255,255,255,.55)");d.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=d;g.fillRect(0,0,w,w);});
  for(let i=0;i<110;i++){const o=new T.Sprite(new T.SpriteMaterial({map:texG,transparent:true,depthWrite:false}));o.visible=false;scene.add(o);grains.push({o,vie:0,v:new T.Vector3()});}
  let gi=0;
  function grain(x,y,z,couleur,vx,vy,vz,vie=.5,e=.4,gros=0,poids=9,op=1){const g=grains[gi++%grains.length];g.o.position.set(x,y,z);g.o.material.color.copy(couleur);g.e=e;g.gros=gros;g.poids=poids;g.op=op;g.v.set(vx,vy,vz);g.vie=g.max=vie;g.o.visible=true;}
  const alea=a=>(Math.random()-.5)*2*a,C={eau:lin(0xd3effa),jus:lin(0xc4123f),ambre:lin(0xf5a52c),feu:lin(0xd9641c),poudre:lin(0xcdb58c),brin:lin(0x8d9c5a)};

  // affichage
  box.innerHTML="";box.appendChild(renderer.domElement);
  const div=(cl,html="")=>{const d=document.createElement("div");d.className=cl;d.innerHTML=html;box.appendChild(d);return d;};
  const hud=div("sk-hud",`<div class="sk-jus" id="sk-jus"></div><div class="sk-score"><b id="sk-rang">1er</b><small id="sk-tour">Tour 1 / 3</small><div class="sk-fram" id="sk-fram"></div></div><div class="sk-info"><span id="sk-temps">0:00</span><canvas id="sk-carte" width="220" height="300"></canvas></div><div class="sk-boost" id="sk-boost"><i></i></div><div class="sk-feux" id="sk-feux"><i></i><i></i><i></i></div><div class="sk-msg" id="sk-msg"></div><div class="sk-fait" id="sk-fait"></div>`);hud.hidden=true;
  const tactile=div("sk-touches",`<div><button data-k="gauche" aria-label="Tourner à gauche">◀</button><button data-k="droite" aria-label="Tourner à droite">▶</button></div><div class="sk-droite"><button data-k="tir" class="sk-tir vide" id="sk-tir" aria-label="Lancer une framboise">${ICO_FRAMBOISE}<b id="sk-nf">0</b></button><button data-k="bas" class="sk-saut" aria-label="Freiner ou reculer">Frein</button></div>`);
  const titre=div("sk-logo",`<img alt="Blason de ${NOM_MAISON}"><span><b>${NOM_JEU[0]}<i>${NOM_JEU[1]}</i></b><small>${NOM_MAISON}</small></span>`);titre.firstChild.src=marqueTeinte("#f2d9a0").toDataURL();
  const outils=div("sk-outils",`<button id="sk-chai" title="Revenir au chai">↩ Chai</button><button id="sk-son" title="Couper ou remettre le son" aria-label="Son">🔊</button><button id="sk-mus" title="Couper ou remettre la musique" aria-label="Musique" aria-pressed="true">🎵</button><button id="sk-plein" title="Plein écran" aria-label="Plein écran">⛶</button>`);
  const palm=div("sk-palm"),choix=div("sk-choix"),ecran=div("sk-ecran"),$=id=>box.querySelector("#"+id),son=creerSons();
  $("sk-son").onclick=e=>{son.couper(!son.muet);e.currentTarget.textContent=son.muet?"🔇":"🔊";};
  const musique=v=>{son.reglerMusique(v);const b=$("sk-mus");b.setAttribute("aria-pressed",v);b.style.opacity=v?"":".45";b.style.textDecoration=v?"":"line-through";};
  $("sk-mus").onclick=()=>{musique(!son.musique);ecrire(MUSIQUE_CLE,son.musique?1:2);};
  const veille=()=>son.veille(document.hidden);document.addEventListener("visibilitychange",veille);
  $("sk-plein").onclick=()=>{if(document.fullscreenElement)document.exitFullscreen?.();else (box.requestFullscreen||box.webkitRequestFullscreen)?.call(box);};
  $("sk-chai").onclick=()=>ouvrirChai();

  // commandes
  let etat="chai",sel=0; // chai → feu → course → fini
  const touches={gauche:0,droite:0,haut:0,bas:0},relacher=()=>Object.keys(touches).forEach(k=>touches[k]=0);
  const CLAVIER={ArrowLeft:"gauche",KeyA:"gauche",ArrowRight:"droite",KeyD:"droite",ArrowUp:"haut",KeyW:"haut",ArrowDown:"bas",KeyS:"bas"};
  const kd=e=>{
    if(!box.isConnected||e.ctrlKey||e.metaKey||e.altKey||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName||""))return;
    const k=CLAVIER[e.code];
    if(etat==="chai"){if(k==="gauche")choisir(sel-1);else if(k==="droite")choisir(sel+1);else if(e.code==="Enter"||e.code==="Space"){if(e.target.tagName==="BUTTON")return;if(!e.repeat)demarrer();}else return;e.preventDefault();return;}
    if(etat==="fini")return;
    if(e.code==="Space"){e.preventDefault();if(!e.repeat)tirer(moi);return;}
    if(e.code==="KeyH"){if(!e.repeat)son.klaxon(moi.v.id);return;}
    if(e.code==="KeyR"&&etat==="course"&&!e.repeat){replacer(moi);return;}
    if(!k)return;e.preventDefault();touches[k]=1;
  };
  const ku=e=>{const k=CLAVIER[e.code];if(k)touches[k]=0;};
  window.addEventListener("keydown",kd);window.addEventListener("keyup",ku);window.addEventListener("blur",relacher);
  tactile.querySelectorAll("button").forEach(b=>{const k=b.dataset.k;
    b.addEventListener("pointerdown",e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId);}catch(x){}if(k==="tir")tirer(moi);else touches[k]=1;});
    ["pointerup","pointercancel","lostpointercapture"].forEach(ev=>b.addEventListener(ev,()=>{if(k!=="tir")touches[k]=0;}));b.addEventListener("contextmenu",e=>e.preventDefault());});

  // records par véhicule et bonnes réponses
  const lire=(cle,d)=>{try{return JSON.parse(localStorage.getItem(cle))||d;}catch(e){return d;}},ecrire=(cle,v)=>{try{localStorage.setItem(cle,JSON.stringify(v));}catch(e){}};
  if(lire(MUSIQUE_CLE,1)===2)musique(false);
  const fmtT=s=>{const d=Math.round(s*10);return Math.floor(d/600)+":"+String(Math.floor(d/10)%60).padStart(2,"0")+","+d%10;};
  const RANG=["1er","2e","3e","4e"];

  /* --- le palmarès --- */
  const fmtC=s=>{const d=Math.round(s*100);return (d>=6000?Math.floor(d/6000)+":"+String(Math.floor(d/100)%60).padStart(2,"0"):Math.floor(d/100))+","+String(d%100).padStart(2,"0");};
  let monPrenom=lire(PRENOM_CLE,""); // prénom sous lequel cet appareil s'est inscrit
  const lignesTours=l=>l.map((e,i)=>`<li${monPrenom&&e.p.toLowerCase()===monPrenom.toLowerCase()?' class="moi"':""}><b>${i+1}${i?"e":"er"}</b><span>${VEHICULES.find(v=>v.id===e.v).ico} ${echappe(e.p)}</span><em>${fmtC(e.t)} s</em></li>`).join("");
  function dessinerPalmares(){
    const l=PALMARES.liste;palm.classList.toggle("on",!!l);if(!l)return;
    palm.innerHTML=`<button type="button">Meilleur tour ${l.length?"<small>Tout voir</small>":""}</button>${l.length?`<ol class="sk-tours">${lignesTours(l)}</ol>`:"Personne encore : à toi !"}`;
    if(l.length)palm.firstChild.onclick=toutVoir;
  }
  function toutVoir(){
    ecran.innerHTML=`<div class="sk-carte sk-tout"><p class="sk-titre">🏆 Palmarès du meilleur tour</p><ol class="sk-tours">${lignesTours(PALMARES.liste)}</ol><button class="btn primary" id="sk-fermer">Fermer</button></div>`;
    ecran.classList.add("on");$("sk-fermer").onclick=()=>ecran.classList.remove("on");ecran.querySelector(".moi")?.scrollIntoView({block:"nearest"});
  }
  const relirePalmares=()=>PALMARES.lire().then(()=>{if(box.isConnected&&etat==="chai")dessinerPalmares();});
  // à l'arrivée : le palmarès, et l'inscription pour qui le souhaite
  async function inscription(t){
    const z=$("sk-inscrire");if(!z)return;
    z.innerHTML=t?`<p class="sk-rec">⏱ Ton meilleur tour : ${fmtC(t)} s</p>`:"";
    const l=await PALMARES.lire();if(!z.isConnected||!l)return;const engin=moi.v.id;
    z.innerHTML+=(t?`<form><input maxlength="14" autocomplete="given-name" placeholder="Ton prénom" aria-label="Ton prénom"><button class="btn primary">M'afficher au palmarès</button></form><small>Facultatif. Ton prénom et ton temps seront visibles de tous les joueurs.</small>`:"")+`<p role="status"></p><p><b>🏆 Palmarès du meilleur tour</b></p><ol class="sk-tours"></ol>`;
    const f=z.querySelector("form"),dit=z.querySelector("[role=status]"),ol=z.querySelector("ol"),montrer=()=>{ol.innerHTML=lignesTours(PALMARES.liste)||"<li>Personne encore : à toi !</li>";const m=ol.querySelector(".moi");if(m)ol.scrollTop=m.offsetTop-ol.offsetTop-40;};montrer();
    if(!f)return;const c=f.querySelector("input"),b=f.querySelector("button");c.value=monPrenom||nom;
    f.onsubmit=async e=>{e.preventDefault();const p=c.value.replace(/[^\p{L}\p{N} '’.-]/gu,"").trim().slice(0,14).trim();c.value=p;if(!p){c.focus();return;}
      b.disabled=true;dit.textContent="Envoi…";
      try{const n=await PALMARES.ajouter(p,engin,Math.round(t*100)/100);monPrenom=p;ecrire(PRENOM_CLE,p);if(!z.isConnected||!n)return;
        const i=n.findIndex(e=>e.p.toLowerCase()===p.toLowerCase());f.remove();z.querySelector("small").remove();montrer();
        dit.textContent=i<0?"Enregistré, mais il faut être dans les 200 meilleurs pour s'afficher.":n[i].t<t-.006?`${p} a déjà fait mieux : ${fmtC(n[i].t)} s.`:`Bravo ${p}, tu es ${i?i+1+"e":"1er"} au palmarès !`;
      }catch(x){if(!z.isConnected)return;b.disabled=false;dit.textContent="L'envoi n'a pas marché. Réessaie dans une minute.";}};
  }

  /* --- le chai --- */
  let faitChai=Math.floor(Math.random()*FAITS.length);
  function choisir(i){
    sel=(i+VEHICULES.length)%VEHICULES.length;if(net)net.maj();const v=VEHICULES[sel],r=lire(RECORD_CLE,{})[v.id];faitChai=(faitChai+1)%FAITS.length;
    const h=`<div class="sk-fiche"><button class="sk-fl" id="sk-av" aria-label="Véhicule précédent">◀</button><div class="sk-det"><b>${v.nom}</b><p>${v.phrase}</p>
      <div class="sk-notes">${NOTES.map((n,j)=>`<span>${n}</span><i style="--n:${v.notes[j]}"></i>`).join("")}</div>${r?`<small>🏆 Meilleur temps : ${fmtT(r)}</small>`:""}</div><button class="sk-fl" id="sk-ap" aria-label="Véhicule suivant">▶</button></div>
      `;
    if(!$("sk-bas")){choix.innerHTML=`<div id="sk-haut"></div><div id="sk-milieu" style="width:min(440px,100%)"></div><div class="sk-duo" id="sk-bas"></div><p class="sk-mod">${MODERATION}</p>`;dessinerSalon();}
    $("sk-milieu").innerHTML=h;if(!net)$("sk-haut").innerHTML=`<p class="sk-savais"><b>Le savais-tu ?</b> ${FAITS[faitChai].t}</p>`;
    $("sk-av").onclick=()=>choisir(sel-1);$("sk-ap").onclick=()=>choisir(sel+1);
  }
  /* --- le salon en ligne --- */
  let net=null,netTexte="",netEchec=false,course=0,indice=-1,tEnvoi=0,courseFin=0; // course : numéro de la course en ligne, 0 en solo
  let nom=propre(lire(NOM_CLE,""));if(nom==="Joueur")nom="";
  const demarrer=()=>{if(!net)lancerCourse();else if(net.ouvert){if(net.hote)composer();else net.envoyer({t:"lance"});}};
  const enPiste=()=>net&&performance.now()<(courseFin||Infinity)&&net.liste.some(j=>j.p===1);
  function dessinerSalon(){
    if(etat!=="chai"||!$("sk-bas"))return;const bas=$("sk-bas"),haut=$("sk-haut");
    if(!net){bas.innerHTML=`<button class="sk-go" id="sk-go">Démarrer la course</button><button class="sk-ligne" id="sk-multi">Jouer en ligne</button>`;$("sk-go").onclick=lancerCourse;$("sk-multi").onclick=entrer;return;}
    if(!$("sk-nom")){haut.style.cssText="width:100%;display:flex;justify-content:center;pointer-events:auto";haut.innerHTML=`<div class="sk-salon"><header><b>Le salon</b><label>Ton nom <input id="sk-nom" maxlength="14" autocomplete="off" placeholder="Joueur"></label></header><ul id="sk-liste"></ul><p id="sk-etat" role="status"></p></div>`;
      const c=$("sk-nom");c.value=nom;c.onchange=()=>{nom=c.value.trim()?propre(c.value):"";c.value=nom;ecrire(NOM_CLE,nom);if(net)net.maj();};c.onkeydown=e=>{if(e.key==="Enter")c.blur();};}
    const l=net.liste,occupe=enPiste();
    $("sk-liste").innerHTML=l.map(j=>`<li>${VEHICULES[j.v].ico} <span>${echappe(j.nom)}</span><small>${j.id===net.id?"(toi)":["","en course","aux résultats"][j.p]}</small></li>`).join("");
    $("sk-etat").textContent=!net.ouvert?netTexte:occupe?"Une course est en cours : tu prends la prochaine.":l.length<2?"Tu es seul pour l'instant. Les autres ouvrent le jeu et touchent « Jouer en ligne ».":l.length<PLACES?"N'importe qui peut lancer. Des adversaires de la maison complètent la grille.":"La grille est complète, n'importe qui peut lancer.";
    bas.innerHTML=(netEchec?`<button class="sk-go" id="sk-go">Réessayer</button>`:`<button class="sk-go" id="sk-go" ${net.ouvert&&!occupe?"":"disabled"}>Lancer la course</button>`)+`<button class="sk-ligne" id="sk-sortir">Quitter le salon</button>`;
    $("sk-go").onclick=netEchec?()=>{sortir();entrer();}:demarrer;$("sk-sortir").onclick=()=>{sortir();choix.innerHTML="";choisir(sel);};
  }
  function entrer(){
    son.reveiller();netTexte="";netEchec=false;courseFin=0;
    net={ouvert:false,liste:[],maj(){},envoyer(){},quitter(){}}; // en attendant la connexion
    net=creerSalon({moi:()=>({nom:nom||"Joueur",v:sel,p:etat==="chai"||!course?0:etat==="fini"?2:1}),
      etat:(t,ko)=>{netTexte=t;netEchec=!!ko;dessinerSalon();},joueurs:()=>{dessinerSalon();},recevoir});
    choix.innerHTML="";choisir(sel);
  }
  function sortir(){if(net)net.quitter();net=null;netEchec=false;}
  // l'hôte compose la grille : les joueurs présents au salon, complétés par des adversaires pilotés
  function composer(){
    if(!net||!net.hote||enPiste())return;const l=net.liste.filter(j=>j.p===0).slice(0,PLACES);if(!l.length)return;
    const pris=l.map(j=>j.v),libres=VEHICULES.map((_,i)=>i).filter(i=>!pris.includes(i)).sort(()=>Math.random()-.5);
    const g=[];while(g.length+l.length<PLACES)g.push({j:0,v:libres.length?libres.pop():Math.floor(Math.random()*VEHICULES.length),nom:""});
    l.sort(()=>Math.random()-.5).forEach(j=>g.push({j:j.id,v:j.v,nom:j.nom}));
    const m={t:"go",n:1+Math.floor(Math.random()*1e9),g};net.envoyer(m);partir(m);
  }
  function partir(m){
    if(!entier(m.n,1,2e9)||!Array.isArray(m.g)||m.g.length!==PLACES||!m.g.every(q=>q&&entier(q.j,0,1e9)&&entier(q.v,0,VEHICULES.length-1)))return;
    courseFin=performance.now()+3e5;const i=m.g.findIndex(q=>q.j===net.id);
    if(net.hote)garde={n:m.n,j:m.g.map(q=>q.j)};
    if(i<0||etat==="feu"||etat==="course"){dessinerSalon();return;}
    lancerCourse({n:m.n,i,g:m.g.map(q=>({j:q.j,v:q.v,nom:q.j?propre(q.nom):""}))});
  }
  let garde=null; // hôte : qui conduit quoi dans la course en cours, même s'il n'y participe pas
  const LIM=[200,60,200,1e4,60,1,1e5,3,1,5,1e4,1,2,60];
  function recevoir(m,de){
    if(!net)return;
    if(m.t==="parti")return;
    if(net.hote){ // un invité ne parle que pour son propre véhicule ; l'hôte vérifie puis relaie
      if(m.t==="lance"){composer();return;}
      if(!garde||m.n!==garde.n)return;
      if(m.t==="k"){if(!Array.isArray(m.k)||m.k.length!==1||!Array.isArray(m.k[0])||garde.j[m.k[0][0]]!==de)return;}
      else if(m.t==="f"||m.t==="x"){if(garde.j[m.i]!==de)return;}else return;
      net.relayer(m,de);
    }else if(m.t==="go"){partir(m);return;}
    if(!course||m.n!==course||etat==="chai")return;
    if(m.t==="k"&&Array.isArray(m.k))m.k.slice(0,PLACES).forEach(q=>{
      if(!Array.isArray(q)||q.length!==LIM.length+1||!entier(q[0],0,PLACES-1)||!LIM.every((b,i)=>typeof q[i+1]==="number"&&Math.abs(q[i+1])<=b))return;
      const k=karts[q[0]];if(!k||k.moi)return;const premier=!k.net;k.vu=performance.now();k.net={x:q[1],y:q[2],z:q[3],cap:q[4]};
      Object.assign(k,{s:q[5],volant:q[6],prog:q[7],boost:q[8],mouille:q[9],englue:q[10],sol:!!q[12],pente:q[13],vy:q[14]});if(q[11]>0&&!k.fin)k.fin=q[11];
      if(premier||Math.hypot(k.x-q[1],k.z-q[3])>12)Object.assign(k,{x:q[1],y:q[2],z:q[3],cap:q[4]});});
    else if(m.t==="f"&&entier(m.i,0,PLACES-1)&&[m.x,m.y,m.z,m.c,m.v].every((v,i)=>typeof v==="number"&&Math.abs(v)<=[200,60,200,1e4,80][i])){const k=karts[m.i];if(k&&!k.moi)projeter(m.i,m.x,m.y,m.z,m.c,m.v);}
    else if(m.t==="x"&&entier(m.i,0,PLACES-1)&&entier(m.de,0,PLACES-1)){const k=karts[m.i];if(k&&!k.moi)eclabousser(k,m.de);}
  }
  // qui calcule ce véhicule ici ? moi pour le mien, l'hôte pour les adversaires, et tout le monde pour un joueur qui ne répond plus
  const muetK=k=>performance.now()-k.vu>3000;
  const local=k=>!course||k.moi||muetK(k)||!!net&&net.hote&&!k.j;
  const ar=(v,d=100)=>Math.round(v*d)/d;
  function diffuser(){
    if(!course||!net||!net.ouvert)return;const l=karts.filter(k=>k.moi||net.hote&&local(k)).map(k=>[karts.indexOf(k),ar(k.x),ar(k.y),ar(k.z),ar(k.cap,1000),ar(k.s),ar(k.volant),ar(k.prog),ar(k.boost),ar(k.mouille),ar(k.englue),ar(k.fin,1000),k.sol?1:0,ar(borne(k.pente,-2,2)),ar(borne(k.vy,-60,60))]);
    net.envoyer({t:"k",n:course,k:l});
  }

  function ouvrirChai(){
    etat="chai";course=0;$("sk-jus").classList.remove("on");relacher();son.arreter();ecran.classList.remove("on");hud.hidden=true;box.classList.remove("en-course");box.classList.add("au-chai");
    modeles.forEach((m,i)=>{chai.socles[i].add(m);m.position.set(0,.18,0);m.rotation.set(0,.6,0);m.scale.setScalar(1);m.userData.anime(0,0,0);});
    camInit=false;choix.innerHTML="";choisir(sel);dessinerPalmares();relirePalmares();
  }
  const rayon=new T.Raycaster(),souris=new T.Vector2();
  renderer.domElement.addEventListener("click",e=>{if(etat!=="chai")return;const r=renderer.domElement.getBoundingClientRect();souris.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);rayon.setFromCamera(souris,camera);
    const d=chai.socles.map(g=>{const p=new T.Vector3(g.position.x,1,0);return {i:g.userData.i,d:rayon.ray.distanceToPoint(p)};}).sort((a,b)=>a.d-b.d)[0];if(d.d<1.4&&d.i!==sel)choisir(d.i);});

  /* --- anecdotes pendant la course --- */
  let vus=[],file=[],faitT=0,sac=[];
  function anecdote(t,f){const b=$("sk-fait");b.innerHTML=`<b>Le savais-tu ?</b> ${t}`;b.classList.add("on");faitT=6.5;if(f&&!vus.includes(f))vus.push(f);}
  function anecdoteSuivante(){if(faitT>0)return;if(!sac.length)sac=FAITS.slice().sort(()=>Math.random()-.5);const f=sac.pop();anecdote(f.t,f);}

  /* --- la course --- */
  let karts=[],moi=null,tJeu=0,tFeu=0,feuVu=-1,msgT=0,lieux=0;
  function message(t,ms=1500){const m=$("sk-msg");m.textContent=t;m.classList.add("on");msgT=performance.now()+ms;}
  function allumer(n){[...$("sk-feux").children].forEach((e,i)=>e.classList.toggle("on",i===n));$("sk-feux").classList.toggle("vu",n>=0);feux.forEach((m,i)=>m.emissiveIntensity=i===n?2.2:0);}
  // un même véhicule peut servir à plusieurs joueurs : on garde les exemplaires supplémentaires
  const doubles=[];
  function exemplaire(iv,n){if(!n)return modeles[iv];const c=iv+"-"+n;if(!doubles[c]){doubles[c]=MODELES[VEHICULES[iv].id]();fondre(doubles[c]);}return doubles[c];}
  const etiquettes=[];
  function etiqueter(k,texte){const t=toile(512,96,(g,w,h)=>{g.font="700 52px Georgia, serif";const l=Math.min(w-8,g.measureText(texte).width+50);g.fillStyle="rgba(60,22,16,.82)";g.beginPath();g.arc(w/2-l/2+h/2-4,h/2,h/2-6,Math.PI/2,-Math.PI/2);g.arc(w/2+l/2-h/2+4,h/2,h/2-6,-Math.PI/2,Math.PI/2);g.closePath();g.fill();g.fillStyle="#fbf3e2";g.textAlign="center";g.textBaseline="middle";g.fillText(texte,w/2,h/2+3,w-50);});
    const o=new T.Sprite(new T.SpriteMaterial({map:t,transparent:true,depthWrite:false,sizeAttenuation:false}));o.scale.set(.26,.04875,1);scene.add(o);etiquettes.push(o);k.nomO=o;}
  function lancerCourse(ligne){
    const g=ligne&&ligne.n?ligne:null;course=g?g.n:0;indice=g?g.i:3;if(g)sel=g.g[g.i].v;
    son.reveiller();son.demarrer(VEHICULES[sel].id);
    etat="feu";relacher();ecran.classList.remove("on");choix.innerHTML="";hud.hidden=false;box.classList.remove("au-chai");box.classList.add("en-course");
    // grille : 3 adversaires tirés au sort devant, le joueur en dernière place ; les autres véhicules restent au chai
    const grille=g?g.g:VEHICULES.map((_,i)=>i).filter(i=>i!==sel).sort(()=>Math.random()-.5).slice(0,3).concat(sel).map(v=>({v,j:0,nom:""}));
    modeles.forEach((m,i)=>chai.socles[i].add(m));Object.values(doubles).forEach(m=>scene.remove(m));etiquettes.splice(0).forEach(o=>{scene.remove(o);o.material.map.dispose();o.material.dispose();});
    const pris={};karts=grille.map(({v:iv,j,nom:qui},g)=>{const v=VEHICULES[iv],m=exemplaire(iv,pris[iv]=(pris[iv]??-1)+1),s=-3.5-g*3,l=g%2?2:-2,p=piste.point(s,l);scene.add(m);m.scale.setScalar(1.1);
      return {v,m,ia:g!==indice,moi:g===indice,j,qui,net:null,vu:performance.now()+9000,fr:0,englue:0,abri:0,tTir:0,nt:0,tDebut:0,mieux:0,x:p.x,z:p.z,y:0,cap:p.cap,s:0,vy:0,sol:true,i:Math.floor(s),prog:s,lat:l,boost:0,dist:0,volant:0,fin:0,hors:0,bloc:0,mouille:0,cogne:0,
        talent:.955+.01*(2-g),l,lCible:l,tCible:0,tilt:0,inc:0,pente:0,progVu:s,tVu:0};});
    moi=karts[indice];karts.forEach(k=>{if(k.j&&!k.moi)etiqueter(k,k.qui);});tirs.forEach(p=>{p.vie=0;p.o.visible=false;});framboises.forEach(b=>{b.visible=true;b.userData.retour=0;});reserve();if(net)net.maj();bouteilles.forEach(b=>{b.visible=true;b.userData.retour=0;});
    tJeu=0;tFeu=4.2;feuVu=-1;camInit=false;acc=0;vus=[];faitT=0;lieux=0;sac=[];$("sk-fait").classList.remove("on");$("sk-msg").classList.remove("on");allumer(-1);
    message(doigt?"◀ ▶ pour tourner, ça accélère tout seul. Framboise pour tirer !":"↑ accélérer · ← → tourner · ↓ freiner · Espace lancer une framboise",3600);
  }
  /* --- les framboises --- */
  function reserve(){const n=moi?moi.fr:0;$("sk-fram").innerHTML=ICO_FRAMBOISE.repeat(n)+ICO_FRAMBOISE.replace("<svg ",'<svg class="vide" ').repeat(FMAX-n);$("sk-tir").classList.toggle("vide",!n);$("sk-nf").textContent=n;}
  function tirer(k){
    if(!k||k.fr<=0||tJeu<k.tTir||etat==="feu"||etat==="chai"||k.fin)return;
    k.fr--;k.tTir=tJeu+.35;const i=karts.indexOf(k),x=k.x+Math.sin(k.cap)*1.7,z=k.z+Math.cos(k.cap)*1.7,y=k.y+.9,v=Math.max(0,k.s)+24;projeter(i,x,y,z,k.cap,v);
    if(k.moi)reserve();if(course&&net)net.envoyer({t:"f",n:course,i,x:ar(x),y:ar(y),z:ar(z),c:ar(k.cap,1000),v:ar(v)});
  }
  function projeter(i,x,y,z,cap,v){const p=tirs.find(q=>q.vie<=0)||tirs[0];Object.assign(p,{i,x,y,z,cap,v,vie:2.2});p.o.visible=true;p.o.position.set(x,y,z);const d=Math.hypot(x-moi.x,z-moi.z);if(d<35)son.lancer();}
  const giclee=(x,y,z,n=16)=>{for(let i=0;i<n;i++)grain(x+alea(.3),y+alea(.3),z+alea(.3),C.jus,alea(5),1+Math.random()*4,alea(5),.7,.4,.3);};
  // une framboise a touché k : tout le monde le voit, celui qui calcule k le ralentit
  function eclabousser(k,de){
    giclee(k.x,k.y+1,k.z,20);k.englue=ENGLUE;const d=Math.hypot(k.x-moi.x,k.z-moi.z);if(d<40)son.splash(k.moi?1:borne(1-d/40,.2,.8));
    const a=karts[de];if(k.moi){message(a?`Splash ! ${a.j?a.qui:a.v.nom} t'a eu`:"Splash !",1300);const j=$("sk-jus");j.classList.add("on");setTimeout(()=>j.classList.remove("on"),700);}
    else if(a&&a.moi)message(`Touché ! ${k.j?k.qui:k.v.nom} est englué`,1300);
  }
  function volerTirs(dt){
    for(const p of tirs){if(p.vie<=0)continue;p.vie-=dt;let c=null,dm=45;
      karts.forEach((k,i)=>{if(i===p.i)return;const ex=k.x-p.x,ez=k.z-p.z,d=Math.hypot(ex,ez);if(d<dm&&Math.abs(ecartAngle(Math.atan2(ex,ez)-p.cap))<.45){dm=d;c=k;}});
      if(c)p.cap+=borne(ecartAngle(Math.atan2(c.x-p.x,c.z-p.z)-p.cap),-1.7*dt,1.7*dt);
      p.x+=Math.sin(p.cap)*p.v*dt;p.z+=Math.cos(p.cap)*p.v*dt;const h=H(p.x,p.z)+.8;p.y=c&&dm<14?p.y+(c.y+.8-p.y)*Math.min(1,dt*9):Math.max(h,p.y+(h-p.y)*Math.min(1,dt*5));
      let fini=p.vie<=0||murs.some(b=>p.y<b.h&&p.x>b.x0&&p.x<b.x1&&p.z>b.z0&&p.z<b.z1);
      for(let i=0;i<karts.length&&!fini;i++){const k=karts[i];if(i===p.i||Math.abs(k.x-p.x)>1.5||Math.abs(k.z-p.z)>1.5||Math.abs(k.y+.8-p.y)>1.6)continue;fini=true;
        if(local(k)&&tJeu>=k.abri&&!k.fin){k.s*=.6;k.boost=0;k.abri=tJeu+ENGLUE+1.5;eclabousser(k,p.i);if(course&&net)net.envoyer({t:"x",n:course,i,de:p.i});}}
      if(fini){giclee(p.x,p.y,p.z,7);p.vie=0;p.o.visible=false;}}
  }
  function cueillir(k){framboises.forEach(b=>{if(!b.visible||Math.abs(b.position.x-k.x)>1.6||Math.abs(b.position.z-k.z)>1.6||k.y-b.userData.y0>1.4)return;
    if(k.fr>=FMAX&&k.moi)return;b.visible=false;b.userData.retour=tJeu+4;k.fr=Math.min(FMAX,k.fr+1);for(let i=0;i<5;i++)grain(b.position.x,b.position.y,b.position.z,C.jus,alea(2.5),1+Math.random()*2,alea(2.5),.45,.25);if(k.moi){reserve();son.cueillir();}});}
  // une étape de jeu : véhicules calculés ici, véhicules reçus du réseau, framboises
  function etape(){tJeu+=DT;karts.forEach(k=>local(k)?pas(k,DT):suivreReseau(k,DT));bousculades();volerTirs(DT);
    if(course&&net&&(tEnvoi-=DT)<=0){tEnvoi=1/12;diffuser();}}
  function suivreReseau(k,dt){
    const n=k.net;if(!n){return;}
    n.cap-=k.volant*k.v.tour*.7*borne(Math.abs(k.s)/4,0,1)*(k.sol?1:.35)*dt;n.x+=Math.sin(n.cap)*k.s*dt;n.z+=Math.cos(n.cap)*k.s*dt;n.y=k.sol?H(n.x,n.z):Math.max(H(n.x,n.z),n.y+(k.vy-=G*dt)*dt);
    const f=Math.min(1,dt*9);k.x+=Math.sin(k.cap)*k.s*dt;k.z+=Math.cos(k.cap)*k.s*dt;k.x+=(n.x-k.x)*f;k.z+=(n.z-k.z)*f;k.y+=(n.y-k.y)*Math.min(1,dt*16);k.cap+=ecartAngle(n.cap-k.cap)*f;
    k.boost=Math.max(0,k.boost-dt);k.englue=Math.max(0,k.englue-dt);k.mouille=Math.max(0,k.mouille-dt);k.i=Math.round(k.prog);const p=piste.at(k.i);k.lat=-(k.x-p.x)*p.tz+(k.z-p.z)*p.tx;
    ramasser(k);cueillir(k);trainees(k,true);
  }

  // remet un concurrent au milieu de la piste, là où il en était
  function replacer(k){
    let q=Math.max(k.prog,-10);const u=piste.at(Math.floor(q));
    if(Math.abs(u.z+84)<4&&u.x>42&&u.x<67)q-=u.x-30; // près de la piscine : on reprend l'élan avant le tremplin
    const p=piste.point(q,0);Object.assign(k,{x:p.x,z:p.z,y:H(p.x,p.z)+.6,cap:p.cap,s:7,vy:0,sol:false,i:Math.floor(q),prog:q,hors:0,bloc:0,boost:0,l:0,lCible:0,progVu:q,tVu:0});if(k.moi)camInit=false;
  }
  function piloter(k,dt){
    if(k.moi&&!k.ia)return {gaz:touches.bas?0:(doigt||touches.haut)?1:0,frein:touches.bas,vol:touches.droite-touches.gauche,plafond:99};
    // adversaires : suivent la piste, visent les bouteilles proches, lèvent le pied dans les virages
    k.tCible-=dt;
    if(k.tCible<=0){k.tCible=.5+Math.random()*.6;let c=null;
      bouteilles.forEach(b=>{if(!b.visible)return;const d=((b.userData.s-k.prog)%LT+LT)%LT;if(d>6&&d<32&&(!c||d<c.d))c={d,l:b.userData.l};});
      k.lCible=c&&k.boost<=0&&Math.random()<.7?c.l:borne(k.lCible+alea(1.6),-2.6,2.6);
      karts.forEach(o=>{if(o!==k){const d=o.prog-k.prog;if(d>0&&d<5&&Math.abs(o.lat-k.lCible)<1.6)k.lCible=borne(o.lat+(o.lat>0?-2.4:2.4),-3.4,3.4);}});}
    k.l+=borne(k.lCible-k.l,-3*dt,3*dt);
    let large=9;for(let d=0;d<18;d+=3)large=Math.min(large,piste.at(k.i+d).demi);
    k.l=borne(k.l,1.3-large,large-1.3);
    const vise=piste.point(k.prog+5+k.s*.4,k.l),dc=ecartAngle(Math.atan2(vise.x-k.x,vise.z-k.z)-k.cap);
    let plafond=99;for(let d=2;d<16;d+=3){const c=Math.abs(piste.at(k.i+d).k);if(c>.03)plafond=Math.min(plafond,Math.sqrt(26/c)+d*.35);}
    // une framboise en réserve et quelqu'un devant : parfois, ils tirent
    if(k.fr>0&&etat==="course"&&k.sol&&Math.random()<dt*.45&&karts.some(o=>{const d=o.prog-k.prog;return o!==k&&!o.fin&&tJeu>=o.abri&&d>6&&d<26&&Math.abs(ecartAngle(Math.atan2(o.x-k.x,o.z-k.z)-k.cap))<.2;}))tirer(k);
    // l'écart avec le joueur règle un peu leur allure, pour garder une course serrée
    const hu=course?karts.filter(o=>o.moi||o.j&&!muetK(o)):[moi],e=k.prog-hu.reduce((a,o)=>a+o.prog,0)/hu.length,el=k===moi?1:e>0?1-borne(e/60,0,1)*.17:1+borne(-e/60,0,1)*.05;
    return {gaz:k.s<plafond?1:0,frein:k.s>plafond+2,vol:borne(-dc*3.2,-1,1),plafond:k.v.vmax*k.talent*el*(k.boost>0?1.32:1)};
  }
  // bouteilles : un boost, et une anecdote pour le joueur
  function ramasser(k){bouteilles.forEach(b=>{if(!b.visible||Math.abs(b.position.x-k.x)>1.7||Math.abs(b.position.z-k.z)>1.7||k.y-b.userData.y0>1.8)return;
      b.visible=false;b.userData.retour=tJeu+5;k.boost=1.7;for(let i=0;i<10;i++)grain(b.position.x,b.position.y+.8,b.position.z,C.ambre,alea(4),2+Math.random()*3,alea(4),.6,.35);
      if(k.moi&&etat==="course"){message("Boost d'armagnac !",1100);son.boost();anecdoteSuivante();}});}
  function trainees(k,surPiste){const dt=DT,dx=Math.sin(k.cap),dz=Math.cos(k.cap);
    if(k.boost>0&&Math.random()<.8)grain(k.x-dx*1.1+alea(.3),k.y+.35,k.z-dz*1.1+alea(.3),Math.random()<.5?C.ambre:C.feu,-dx*3,1,-dz*3,.4,.55,-.5,2);
    else if(k.sol&&k.mouille<=0&&Math.abs(k.s)>6&&Math.random()<(surPiste?.1+.25*Math.abs(k.volant):.35))grain(k.x-dx+alea(.3),k.y+.15,k.z-dz+alea(.3),surPiste?C.poudre:C.brin,alea(.8),.9,alea(.8),.75,.45,1.5,.5,.38);
    if(k.englue>0&&Math.random()<.35)grain(k.x+alea(.5),k.y+1.1,k.z+alea(.5),C.jus,alea(.6),.3,alea(.6),.6,.22);
    k.dist+=k.s*dt;k.m.userData.roues.forEach(r=>{r.rotation.x+=k.s*dt/r.userData.r;});
  }
  const RK=.75; // rayon d'un concurrent
  // bord de piste : un mur invisible. On rebondit vers la piste, un peu ralenti (moins si le véhicule est solide)
  // demi-largeur permise, resserrée à l'approche du château pour guider vers la porte
  const LARGES=piste.P.map(p=>dansChateau(p)?PASSAGE-RK-.1:p.demi+BORD),permis=LARGES.map((_,i)=>{let m=99;for(let d=-8;d<=8;d++)m=Math.min(m,LARGES[(i+d+LT)%LT]+Math.abs(d)*.45);return m;}),large=i=>permis[((i%LT)+LT)%LT];
  function border(k,p){
    if(k.rebond>0){k.rebond-=DT;const f=5.5*Math.max(0,k.rebond)/.35*DT;k.x+=k.rx*f;k.z+=k.rz*f;}
    const cote=Math.sign(k.lat),trop=Math.abs(k.lat)-large(k.i);if(trop<=0)return;
    const ix=cote*p.tz,iz=-cote*p.tx,d=Math.min(trop,.4);k.x+=ix*d;k.z+=iz*d;k.lat-=cote*d; // (ix,iz) : vers le milieu de la piste
    const sens=k.s<0?-1:1,mx=Math.sin(k.cap)*sens,mz=Math.cos(k.cap)*sens,vers=-(mx*ix+mz*iz);if(vers<=.02||Math.abs(k.s)<.5)return; // il s'éloigne déjà du bord
    if(sens<0){k.s*=-.3;}
    else{ // repart le long de la piste, légèrement tourné vers l'intérieur
      const av=mx*p.tx+mz*p.tz<0?-1:1,a=.1+.22*vers;k.cap+=ecartAngle(Math.atan2(p.tx*av+ix*a,p.tz*av+iz*a)-k.cap);
      if(!(k.rebond>0))k.s*=1-(.08+.42*vers)*(1.35-k.v.herbe);}
    k.volant*=.3;
    if(!(k.rebond>0)){k.rebond=.35;k.rx=ix;k.rz=iz;for(let i=0;i<8;i++)grain(k.x-ix*.8,k.y+.3+Math.random()*.5,k.z-iz*.8,C.poudre,ix*2+alea(2),1+Math.random()*2,iz*2+alea(2),.5,.4,.8,4,.7);
      if(k.moi&&k.cogne<=0){son.choc(.2+vers*.5);k.cogne=.3;}}
  }
  function pas(k,dt){
    const c=piloter(k,dt),surPiste=Math.abs(k.lat)<piste.at(k.i).demi+.8,v=k.v;k.gaz=c.gaz;
    k.boost=Math.max(0,k.boost-dt);k.mouille=Math.max(0,k.mouille-dt);k.cogne=Math.max(0,k.cogne-dt);k.englue=Math.max(0,k.englue-dt);
    k.volant+=(c.vol-k.volant)*Math.min(1,dt*9);
    if(k.sol){
      const tour=v.tour*(1-.32*borne(Math.abs(k.s)/22,0,1))*borne(Math.abs(k.s)/4,0,1)*(k.s<0?-1:1);k.cap-=k.volant*tour*dt;
      let vm=Math.min(v.vmax*(k.boost>0?1.4:1),c.plafond);if(!surPiste)vm*=k.boost>0?Math.max(.85,v.herbe):v.herbe;if(k.mouille>0)vm=Math.min(vm,8);if(k.englue>0)vm*=.55;
      let a=0;if(c.gaz)a=k.s<vm?(k.boost>0?26:v.acc)*(k.s<0?2:borne(1.15-k.s/vm*.8,.2,1)):0;
      if(k.s>vm)a-=k.mouille>0||!surPiste?16:5;
      if(c.frein)a=k.s>.3?-20:k.s>-5?-7:0;
      if(!c.gaz&&!c.frein)a-=Math.sign(k.s)*Math.min(4,Math.abs(k.s)/dt);
      a-=Math.abs(k.volant)*Math.max(0,k.s)*.07;
      a-=G*.16*borne(k.pente,-1,1);
      k.s+=a*dt;
    }else k.cap-=k.volant*v.tour*.35*dt;
    const dx=Math.sin(k.cap),dz=Math.cos(k.cap),nx=k.x+dx*k.s*dt,nz=k.z+dz*k.s*dt;
    let h=H(nx,nz);
    if(h-k.y>.7){const q=piste.at(k.i);if(k.s>0)k.cap+=ecartAngle(Math.atan2(q.tx,q.tz)-k.cap)*.6;
      const b=MODULES.find(b=>hModule(b,nx,nz)>k.y+.7); // flanc ou dos d'un tremplin : on glisse à côté au lieu de rester collé
      if(b){const c=-(k.x-b.x)*b.s+(k.z-b.z)*b.c<0?-1:1;k.x-=b.s*c*.2;k.z+=b.c*c*.2;k.s*=.8;}else k.s*=-.3;}else{k.x=nx;k.z=nz;}
    choc(k,dx,dz);h=H(k.x,k.z);
    // hauteur : on suit le sol, on décolle quand il se dérobe
    const y0=k.y;k.vy-=G*dt;k.y+=k.vy*dt;
    if(k.y<=h||(k.sol&&k.y-h<.05)){
      if(!k.sol&&k.vy<-6){if(k.moi)son.atterrir(-k.vy/26);if(k.mouille<=0)for(let i=0;i<7;i++)grain(k.x+alea(.6),h+.15,k.z+alea(.6),C.poudre,alea(3),1+Math.random(),alea(3),.7,.5,1.6,2,.6);}
      k.y=h;k.vy=borne((h-y0)/dt,-14,10.5);if(!k.sol)k.vy=Math.min(k.vy,0);k.sol=true;
    }else k.sol=false;
    k.pente=k.sol?(H(k.x+dx*.5,k.z+dz*.5)-H(k.x-dx*.5,k.z-dz*.5)):k.pente;if(Math.abs(k.pente)>1.2)k.pente=0;
    // plouf dans la piscine
    if(k.y<.35&&dansBassin(k.x,k.z)){if(k.mouille<=0){for(let i=0;i<26;i++)grain(k.x+alea(.8),.5,k.z+alea(.8),C.eau,alea(3.5),3+Math.random()*5,alea(3.5),.9,.35,.7);if(k.moi){message("💦 Plouf !");son.plouf();}k.boost=0;k.s=Math.min(k.s,9);}k.mouille=.25;}
    // position sur le circuit : on cherche autour du dernier point connu, impossible de couper
    let mi=k.i,md=Infinity;for(let j=k.i-8;j<=k.i+10;j++){const p=piste.at(j),d=(p.x-k.x)**2+(p.z-k.z)**2;if(d<md){md=d;mi=j;}}
    k.i=mi;const p=piste.at(mi),ex=k.x-p.x,ez=k.z-p.z;k.prog=mi+borne(ex*p.tx+ez*p.tz,-1,1);k.lat=-ex*p.tz+ez*p.tx;
    border(k,p);
    k.hors=Math.sqrt(md)>DEMI+7?k.hors+dt:0;if(k.hors>1.2){replacer(k);if(k.moi)message("Retour en piste !");}
    if(k.ia||!k.moi){k.tVu+=dt;if(k.tVu>2.5){if(k.prog-k.progVu<3)replacer(k);k.progVu=k.prog;k.tVu=0;}}
    else if(!k.fin&&k.s>4&&dx*p.tx+dz*p.tz<-.5){k.bloc+=dt;if(k.bloc>.8){message("↩ Demi-tour !",700);k.bloc=.3;}}else k.bloc=0;
    ramasser(k);cueillir(k);trainees(k,surPiste);
    // chronomètre de chaque tour
    if(k.moi&&!k.fin&&k.prog>=LT*(k.nt+1)){const d=tJeu-k.tDebut;k.nt++;k.tDebut=tJeu;if(!k.mieux||d<k.mieux)k.mieux=d;}
    // arrivée
    if(!k.fin&&k.prog>=LT*TOURS){k.fin=tJeu;if(k.moi)arrivee();}
  }
  function choc(k,dx,dz){
    const pousse=(nx,nz,d)=>{k.x+=nx*d;k.z+=nz*d;const f=Math.abs(dx*nx+dz*nz);if(k.moi&&k.cogne<=0&&f*Math.abs(k.s)>4){son.choc(f*Math.abs(k.s)/22);k.cogne=.3;}k.s*=1-Math.min(.9,f*(f>.7?.9:.12));};
    for(const b of murs){if(k.y>b.h||k.x<b.x0-RK||k.x>b.x1+RK||k.z<b.z0-RK||k.z>b.z1+RK)continue;
      const g=k.x-b.x0+RK,d=b.x1+RK-k.x,a=k.z-b.z0+RK,c=b.z1+RK-k.z,m=Math.min(g,d,a,c);if(m===g)pousse(-1,0,g);else if(m===d)pousse(1,0,d);else if(m===a)pousse(0,-1,a);else pousse(0,1,c);}
    for(const r of ronds){const ex=k.x-r.x,ez=k.z-r.z;if(Math.abs(ex)>3||Math.abs(ez)>3)continue;const d=Math.hypot(ex,ez),R=r.r+RK;if(d<R&&d>0&&k.y<hSol(r.x,r.z)+r.h)pousse(ex/d,ez/d,R-d);}
  }
  function bousculades(){
    for(let i=0;i<karts.length;i++)for(let j=i+1;j<karts.length;j++){const a=karts[i],b=karts[j],ex=b.x-a.x,ez=b.z-a.z,d=Math.hypot(ex,ez);
      if(d>=1.7||d===0||Math.abs(a.y-b.y)>1.4)continue;const p=(1.7-d)/d,t=a.v.poids+b.v.poids;if(local(a)){a.x-=ex*p*b.v.poids/t;a.z-=ez*p*b.v.poids/t;}if(local(b)){b.x+=ex*p*a.v.poids/t;b.z+=ez*p*a.v.poids/t;}
      if((a.moi||b.moi)&&moi.cogne<=0&&etat==="course"){son.choc(.2);moi.cogne=.5;}}
  }
  const classement=()=>karts.slice().sort((a,b)=>a.fin&&b.fin?a.fin-b.fin:a.fin?-1:b.fin?1:b.prog-a.prog);
  function question(){
    const vues=vus.filter(f=>f.q),l=vues.length?vues:FAITS.filter(f=>f.q),f=l[Math.floor(Math.random()*l.length)],rep=f.r.map((t,i)=>({t,ok:i===0})).sort(()=>Math.random()-.5),z=$("sk-quiz");
    z.innerHTML=`<p><b>Question ${vues.length?"sur la course":"armagnac"} :</b> ${f.q}</p><div>${rep.map((r,i)=>`<button data-i="${i}">${r.t}</button>`).join("")}</div><p class="sk-rep"></p>`;
    z.querySelectorAll("button").forEach((b,i)=>b.onclick=()=>{const q=lire(QUIZ_CLE,{ok:0,n:0});q.n++;if(rep[i].ok)q.ok++;ecrire(QUIZ_CLE,q);z.querySelectorAll("button").forEach((o,j)=>{o.disabled=true;if(rep[j].ok)o.classList.add("ok");else if(j===i)o.classList.add("ko");});
      z.querySelector(".sk-rep").textContent=(rep[i].ok?"Bravo ! ":"Raté. ")+f.t+` (${q.ok} bonne${q.ok>1?"s":""} réponse${q.ok>1?"s":""} sur ${q.n})`;son.note(rep[i].ok?784:220,.25,"triangle",.12,rep[i].ok?1047:160);});
  }
  // classement affiché, tenu à jour tant que les autres arrivent
  let podiumVu="";
  function podium(){
    const z=$("sk-podium");if(!z)return;const cl=classement(),r=cl.indexOf(moi),h=cl.map((k,i)=>`<li${k.moi?' class="moi"':""}><b>${RANG[i]}</b><span>${k.v.ico} ${k.j?echappe(k.qui):k.v.nom}${k.moi?" (toi)":""}</span><em>${k.fin?fmtT(k.fin):"en course"}</em></li>`).join("");
    if(h===podiumVu&&z.firstChild)return;podiumVu=h;z.innerHTML=h;$("sk-place").textContent=r===0?"🏆 Tu gagnes la course !":`${RANG[r]} sur 4`;
  }
  function arrivee(){
    etat="fini";moi.ia=true;relacher();son.finirMusique();if(net)net.maj();let r=classement().indexOf(moi),rec=lire(RECORD_CLE,{}),anc=rec[moi.v.id],nouveau=!anc||moi.fin<anc;
    if(nouveau){rec[moi.v.id]=moi.fin;ecrire(RECORD_CLE,rec);}
    message(r===0?"🏆 Victoire !":RANG[r]+" à l'arrivée",2600);if(r===0)son.victoire();else son.note(330,.5,"triangle",.12,165);
    const partie=karts,mt=moi.fin,ligne=!!course;
    setTimeout(()=>{if(etat!=="fini"||karts!==partie||!box.isConnected)return;son.arreter();hud.hidden=true;box.classList.remove("en-course");r=classement().indexOf(moi);
      ecran.innerHTML=`<div class="sk-carte"><p class="sk-titre" id="sk-place"></p>
        <ol class="sk-podium" id="sk-podium"></ol>
        <p class="sk-rec">${nouveau?`🏆 Nouveau record avec ${moi.v.nom.toLowerCase()} : ${fmtT(mt)}`:`Record avec ${moi.v.nom.toLowerCase()} : ${fmtT(anc)}`}</p>
        <div class="sk-inscrire" id="sk-inscrire"></div>
        <div class="sk-quiz" id="sk-quiz"></div>
        <div class="sk-btns">${ligne?`<button class="btn primary" id="sk-ch">Retour au salon</button>`:`<button class="btn primary" id="sk-re">Rejouer</button><button class="btn ghost" id="sk-ch">Changer de véhicule</button>`}</div><p class="sk-mod">${MODERATION}</p></div>`;
      podium();inscription(moi.mieux);question();ecran.classList.add("on");if(!ligne)$("sk-re").onclick=lancerCourse;$("sk-ch").onclick=ouvrirChai;},2600);
  }

  // mini-carte
  const mg=$("sk-carte").getContext("2d"),B={x0:1e9,x1:-1e9,z0:1e9,z1:-1e9};piste.P.forEach(p=>{B.x0=Math.min(B.x0,p.x);B.x1=Math.max(B.x1,p.x);B.z0=Math.min(B.z0,p.z);B.z1=Math.max(B.z1,p.z);});
  const em=Math.min(190/(B.x1-B.x0),270/(B.z1-B.z0)),mx=x=>110+(x-(B.x0+B.x1)/2)*em,my=z=>150+(z-(B.z0+B.z1)/2)*em;
  function dessinerCarte(){
    mg.clearRect(0,0,220,300);mg.lineJoin="round";
    mg.fillStyle="#4b555f";mg.fillRect(mx(-21),my(-7),41*em,15*em);mg.fillStyle="#47a9d8";mg.fillRect(mx(51),my(-89),14*em,10*em);
    const trait=(l,c)=>{mg.beginPath();piste.P.forEach((p,i)=>i%4?0:mg[i?"lineTo":"moveTo"](mx(p.x),my(p.z)));mg.closePath();mg.lineWidth=l;mg.strokeStyle=c;mg.stroke();};
    trait(14,"rgba(60,35,28,.75)");trait(8,"#f3e6c8");mg.fillStyle="#7b2a22";mg.fillRect(mx(0)-10,my(40)-2,20,5);
    karts.slice().sort((a,b)=>a.moi-b.moi).forEach(k=>{mg.beginPath();mg.arc(mx(k.x),my(k.z),k.moi?11:8,0,7);mg.fillStyle=k.v.couleur;mg.fill();mg.lineWidth=k.moi?5:2;mg.strokeStyle="#fff";mg.stroke();});
  }

  // rendu
  const camPos=new T.Vector3(),camVise=new T.Vector3(),tmp=new T.Vector3();let camInit=false,lw=0,lh=0,dernier=performance.now(),acc=0,nImg=0,lent=0,mesures=0;
  function poser(k,t,dt){
    const m=k.m;m.position.set(k.x,k.y+.09,k.z);m.rotation.order="YXZ";
    const inc=k.sol?-Math.atan(k.pente):-Math.atan2(k.vy,Math.max(8,Math.abs(k.s)))*.6;
    k.inc+=(inc-k.inc)*Math.min(1,dt*12);k.tilt+=(k.volant*borne(k.s/18,0,1)*(k.v.id==="tracteur"?-.05:.24)-k.tilt)*Math.min(1,dt*8);
    m.rotation.set(k.inc,k.cap-k.volant*.12,k.tilt);m.userData.anime(k.dist,t,k.s);
    if(k.englue>0){m.rotation.z+=Math.sin(t*17)*.09;m.rotation.y+=Math.sin(t*11)*.13;}
    if(k.nomO){k.nomO.position.set(k.x,k.y+2.7,k.z);const d=camera.position.distanceTo(k.nomO.position);k.nomO.visible=d>4.5&&d<70;}
  }
  function fermer(){sortir();document.removeEventListener("visibilitychange",veille);window.removeEventListener("keydown",kd);window.removeEventListener("keyup",ku);window.removeEventListener("blur",relacher);son.fermer();[scene,chai.scene].forEach(s=>s.traverse(o=>{o.geometry?.dispose?.();}));renderer.dispose();GEO_FUT=null;MATS.clear();}
  function boucle(now){
    if(!box.isConnected){fermer();return;}
    requestAnimationFrame(boucle);
    const w=box.clientWidth,h=box.clientHeight;
    if(w&&h&&(w!==lw||h!==lh)){lw=w;lh=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
    const brut=Math.max(0,(now-dernier)/1000),dt=Math.min(.1,brut),t=now/1000;dernier=now;
    // appareil trop lent : on baisse la définition plutôt que la fluidité
    if(brut<.5&&etat!=="feu"){mesures++;lent+=brut;if(mesures===50){if(lent/50>.027&&ratio>.75){ratio=Math.max(.75,ratio*.8);renderer.setPixelRatio(ratio);lw=0;}mesures=lent=0;}}
    if(etat==="chai"){
      const x=chai.socles[sel].position.x,etroit=camera.aspect<1,f=etroit?60:46,im=camInit?Math.min(1,dt*5):1;
      if(camera.fov!==f){camera.fov=f;camera.updateProjectionMatrix();}
      camPos.lerp(tmp.set(x*(etroit?1:.84),2.2,etroit?6.2:7.4),im);camVise.lerp(tmp.set(x*(etroit?1:.9),etroit?.1:.05,0),im);camInit=true;
      camera.position.copy(camPos);camera.lookAt(camVise);renderer.toneMappingExposure=.82;
      chai.spot.position.x+=(x-chai.spot.position.x)*im;chai.spot.target.position.set(chai.spot.position.x,0,0);
      modeles.forEach((m,i)=>{if(i===sel){m.rotation.y+=dt*.7;m.userData.anime(t*3,t,3);}else m.rotation.y+=ecartAngle(.6-m.rotation.y)*Math.min(1,dt*4);});
      renderer.render(chai.scene,camera);return;
    }
    if(etat==="feu"){tFeu-=course?brut:dt; // en ligne, le feu suit l'horloge : même départ pour tous, même sur un appareil lent
      const n=tFeu>3?-1:tFeu>1.4?0:tFeu>0?1:2;
      if(n!==feuVu){feuVu=n;allumer(n);if(n===0)son.note(392,.35,"square",.07);if(n===1)son.note(392,.35,"square",.07);if(n===2){son.note(784,.8,"square",.08);son.coup(500,.6,.2,1,2400);son.lancerMusique();message("Partez !",900);const k=karts;setTimeout(()=>{if(karts===k&&etat!=="chai")allumer(-1);},1300);}}
      if(tFeu<=0){etat="course";acc=0;}}
    else{if(!box.__jeu.fige)acc+=dt;while(acc>=DT){acc-=DT;etape();}
      if(etat==="course"&&lieux<FAITS_LIEUX.length&&moi.prog>FAITS_LIEUX[lieux][0]*LT){if(moi.prog<(FAITS_LIEUX[lieux][0]+.1)*LT)anecdote(FAITS_LIEUX[lieux][1]);lieux++;}
      if(faitT>0){faitT-=dt;if(faitT<=0)$("sk-fait").classList.remove("on");}}
    son.rouler(etat==="feu"?{...moi,s:touches.haut?9:0,sol:true,volant:0,dist:-1e9}:moi,etat==="feu"?touches.haut:moi.gaz);
    karts.forEach(k=>poser(k,t,dt));
    bouteilles.forEach((b,i)=>{if(!b.visible){if(tJeu>b.userData.retour)b.visible=true;else return;}b.rotation.y=t*1.8+i;b.position.y=b.userData.y0+Math.sin(t*2.4+i)*.14;b.userData.halo.material.opacity=.4+.25*Math.sin(t*4+i);});
    framboises.forEach((b,i)=>{if(!b.visible){if(tJeu>b.userData.retour)b.visible=true;else return;}b.rotation.set(.25,t*1.5+i,0);b.position.y=b.userData.y0+Math.sin(t*2.2+i*2)*.12;});
    tirs.forEach(p=>{if(p.vie<=0)return;p.o.position.set(p.x,p.y,p.z);p.o.rotation.set(t*14,p.cap,0);});
    grains.forEach(g=>{if(g.vie<=0)return;g.vie-=dt;if(g.vie<=0){g.o.visible=false;return;}g.v.y-=g.poids*dt;g.o.position.addScaledVector(g.v,dt);const a=1-g.vie/g.max;g.o.material.opacity=g.op*(1-a);g.o.scale.setScalar(Math.max(.05,g.e+g.gros*a));});
    if(scene.userData.eau)scene.userData.eau.offset.set(t*.02,Math.sin(t*.4)*.05);
    // caméra derrière le joueur (elle tourne autour de lui après l'arrivée)
    const J=moi,fini=etat==="fini",a=J.cap+(fini?Math.PI*.8:0),d=Math.sin(a),e=Math.cos(a),recul=camera.aspect<1?7.2:6.2;
    tmp.set(J.x-d*recul,0,J.z-e*recul);tmp.y=Math.max(J.y+2.7,hSol(tmp.x,tmp.z)+1.4);
    if(!camInit){camPos.copy(tmp);camVise.set(J.x+d*4,J.y+1.3,J.z+e*4);}
    else{camPos.lerp(tmp,1-Math.exp(-dt*(fini?2:8)));camVise.lerp(tmp.set(J.x+d*(fini?0:4),J.y+1.3,J.z+e*(fini?0:4)),1-Math.exp(-dt*10));}
    if(Math.abs(camPos.x)<PASSAGE+.4&&camPos.z>-6.6&&camPos.z<7.6){camPos.y=Math.min(camPos.y,3.55);camPos.x=borne(camPos.x,.45-PASSAGE,PASSAGE-.45);} // sous le plafond de la grande salle
    camInit=true;camera.position.copy(camPos);camera.lookAt(camVise);
    const fv=(camera.aspect<1?72:62)+(J.boost>0?11:0);if(Math.abs(camera.fov-fv)>.1){camera.fov+=(fv-camera.fov)*Math.min(1,dt*6);camera.updateProjectionMatrix();}
    // l'œil s'habitue à la pénombre du château
    const dedans=Math.abs(J.x)<5&&J.z<5&&J.z>-8,ex=dedans?1.5:1.06;renderer.toneMappingExposure+=(ex-renderer.toneMappingExposure)*Math.min(1,dt*4);
    sun.position.set(J.x+34,J.y+58,J.z+46);sun.target.position.set(J.x,J.y,J.z);
    if(nImg++%4===0){
      $("sk-rang").textContent=RANG[classement().indexOf(moi)];$("sk-tour").textContent=`Tour ${borne(Math.floor(J.prog/LT)+1,1,TOURS)} / ${TOURS}`;$("sk-temps").textContent=fmtT(J.fin||tJeu);
      $("sk-boost").firstChild.style.width=(J.boost/1.7*100)+"%";$("sk-boost").classList.toggle("on",J.boost>0);dessinerCarte();if(fini)podium();
      const tr=Math.floor(J.prog/LT);if(tr>(J.tourVu||0)&&tr<TOURS&&etat==="course"){J.tourVu=tr;message(tr===TOURS-1?"Dernier tour !":"Tour "+(tr+1));if(tr===TOURS-1)son.accelererMusique();son.note(660,.18,"square",.06);son.note(990,.3,"square",.06,null,.16);}
    }
    if(msgT&&now>msgT){$("sk-msg").classList.remove("on");msgT=0;}
    renderer.render(scene,camera);
  }
  box.__jeu={ronds,murs,large,creerMusique,tirer,framboises,tirs,get net(){return net;},get etat(){return etat;},get karts(){return karts;},get moi(){return moi;},get ratio(){return ratio;},get info(){return renderer.info.render;},vue(){camInit=false;},feu(s){tFeu=s;},fige:false,piste,LT,pas:n=>{while(n-->0){etape();bouteilles.concat(framboises).forEach(b=>{if(!b.visible&&tJeu>b.userData.retour)b.visible=true;});}}};
  ouvrirChai();requestAnimationFrame(boucle);
};
})();
