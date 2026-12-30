/* Modèle 3D simplifié du château, partagé par le Plan du Château (index.html) et ArmaRace (skate.js, page /armarace).
   Three.js r128 doit être chargé avant l'appel de decorChateau. Repère décrit dans index.html : x façade, z entrée, y haut, en mètres. */
// volumes (m) : pavillon Balançoire, corps de logis, avant-corps d'entrée, pavillon Cuisine
const CH3={pg:{x0:-21,x1:-12,z0:-7.5,z1:7,h:10},corps:{x0:-12,x1:12,z0:-6,z1:6,h:9},centre:{x0:-2.3,x1:2.3,z0:4,z1:6.7,h:9.6},pd:{x0:12,x1:20,z0:-7,z1:6.8,h:10}};
// ravin en herbe derrière le château (z<0) : 2 fois la longueur du château (≈ 82 m), profond de la moitié de sa hauteur (≈ 9,5 m)
const RAVIN={x:0,z:-36,lx:41,lz:21,p:9.5};
function hSol(x,z){
  const u=Math.abs(x-RAVIN.x)/RAVIN.lx,v=Math.abs(z-RAVIN.z)/RAVIN.lz;
  if(u>=1||v>=1)return 0;
  const fx=u<.7?1:.5+.5*Math.cos(Math.PI*(u-.7)/.3), fz=.5+.5*Math.cos(Math.PI*v);
  return -RAVIN.p*fx*fz;
}
// toit en croupe : base w (x) × d (z) posée en y=0, faîtage de longueur r le long de x, hauteur h
function geoToit(w,d,h,r){
  const T=THREE, a=[-w/2,0,-d/2],b=[w/2,0,-d/2],c=[w/2,0,d/2],e=[-w/2,0,d/2],r1=[-r/2,h,0],r2=[r/2,h,0];
  const tri=[e,c,r2, e,r2,r1, b,a,r1, b,r1,r2, a,e,r1, c,b,r2];
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(tri.flat(),3));g.computeVertexNormals();
  return g;
}
// décor du château (bâtiments, ravin, arbres, vaches, piscine, tennis), partagé par le Plan du Château et le jeu de course
// course=true (jeu) : un passage traverse le château au rez-de-chaussée, et le jeu plante ses propres arbres, buis et vaches
function decorChateau(scene,course=false){
  const T=THREE;
  scene.add(new T.HemisphereLight(0xffffff,0xb8b4a6,.72));
  const sun=new T.DirectionalLight(0xfff6ea,.62);sun.position.set(34,58,46);sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-55,right:55,top:55,bottom:-55,near:10,far:180});sun.shadow.bias=-.0008;
  scene.add(sun);

  const M=c=>new T.MeshLambertMaterial({color:c});
  const mat={pierre:M(0xebe8e1),corniche:M(0xd9d4c8),socle:M(0xc4bdae),ardoise:M(0x4b555f),vitre:M(0x2b3945),cadre:M(0xf7f2e7),porte:M(0x5a2f28),
    herbe:M(0x89b05a),eau:M(0x47a9d8),margelle:M(0xe9e2d3),court:M(0x3f6fa3),courtBord:M(0x4f8a5c),ligne:M(0xffffff),filet:M(0x22262a),vache:M(0xf4f1ea),tache:M(0x24211f),museau:M(0xd9a8a0),gravier:M(0xdccba6),buis:M(0x3f6b33),sapin:M(0x2f5a36),tronc:M(0x6b4a33),feuille1:M(0xc79b45),feuille2:M(0x98a447),tuile:M(0xb86b45),epi:M(0x30363c)};
  const bat=new T.Group();scene.add(bat);
  const caches=[]; // volumes qui masquent les repères situés derrière
  const boite=(w,h,d,x,y,z,m,ombre=true)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=ombre;o.receiveShadow=true;bat.add(o);if(w*h*d>20)caches.push(o);return o;};
  const toit=(w,d,h,r,x,y,z,ry=0,m=mat.ardoise)=>{const o=new T.Mesh(geoToit(w,d,h,r),m);o.position.set(x,y,z);o.rotation.y=ry;o.castShadow=true;o.receiveShadow=true;bat.add(o);caches.push(o);return o;};
  // sol, cour en gravier, allée
  const gs=new T.PlaneGeometry(340,340,170,170),ps=gs.attributes.position;
  // herbe plus sombre au fond du ravin, pour bien voir le relief
  const cHaut=new T.Color(0x89b05a),cBas=new T.Color(0x4f7a34),cols=[],cc=new T.Color();
  for(let i=0;i<ps.count;i++){const h=hSol(ps.getX(i),-ps.getY(i));ps.setZ(i,h);cc.copy(cHaut).lerp(cBas,Math.min(1,-h/RAVIN.p));cols.push(cc.r,cc.g,cc.b);}
  gs.setAttribute("color",new T.Float32BufferAttribute(cols,3));
  gs.computeVertexNormals();
  const sol=new T.Mesh(gs,new T.MeshLambertMaterial({vertexColors:true}));sol.rotation.x=-Math.PI/2;sol.receiveShadow=true;scene.add(sol);
  const plan=(w,d,x,z,m,y=.03)=>{const o=new T.Mesh(new T.PlaneGeometry(w,d),m);o.rotation.x=-Math.PI/2;o.position.set(x,y,z);o.receiveShadow=true;scene.add(o);};
  plan(54,22,0,0,mat.gravier);plan(64,16,4,17,mat.gravier,.04);plan(9,90,40,30,mat.gravier,.035);
  // volumes de pierre
  const PASS=3.6,HP=4.3; // passage : demi-largeur et hauteur (m)
  Object.entries(CH3).forEach(([nom,v])=>{
    const w=v.x1-v.x0,d=v.z1-v.z0,cx=(v.x0+v.x1)/2,cz=(v.z0+v.z1)/2;
    if(course&&(nom==="corps"||nom==="centre")){
      const dx=Math.min(PASS*2,w);boite(dx,v.h-HP,d,cx,(v.h+HP)/2,cz,mat.pierre);
      if(nom==="corps")[-1,1].forEach(s=>{const l=v.x1-PASS,x=s*(PASS+l/2);boite(l,v.h,d,x,v.h/2,cz,mat.pierre);boite(l,.7,d+.3,x,.35,cz,mat.socle,false);});
    }else{
      boite(w,v.h,d,cx,v.h/2,cz,mat.pierre);
      boite(w+.3,.7,d+.3,cx,.35,cz,mat.socle,false);
    }
    boite(w+.45,.4,d+.45,cx,v.h-.2,cz,mat.corniche,false);
    boite(w+.2,.22,d+.2,cx,4.45,cz,mat.corniche,false); // bandeau entre les niveaux
  });
  // toits : corps de logis, pavillons à toit haut, avant-corps pointu
  toit(29,13,6,29,0,CH3.corps.h,0);
  toit(15.5,10,9,5.5,(CH3.pg.x0+CH3.pg.x1)/2,CH3.pg.h,(CH3.pg.z0+CH3.pg.z1)/2,Math.PI/2);
  toit(14.8,9,9,5.8,(CH3.pd.x0+CH3.pd.x1)/2,CH3.pd.h,(CH3.pd.z0+CH3.pd.z1)/2,Math.PI/2);
  toit(5.4,5.4,7.5,0,0,CH3.centre.h,4.6);
  // épis de faîtage
  [[(CH3.pg.x0+CH3.pg.x1)/2,19,-3.0],[(CH3.pg.x0+CH3.pg.x1)/2,19,2.5],[16,19,-3.0],[16,19,2.8],[0,17.1,4.6]].forEach(([x,y,z])=>boite(.16,1.8,.16,x,y+.9,z,mat.epi));
  // cheminées
  [[-19.4,-4.6],[-13.6,4.4],[-6.5,0],[6.5,0],[18.4,-4.2],[13.6,4]].forEach(([x,z])=>{boite(1,6,1.9,x,15,z,mat.pierre);boite(1.3,.35,2.2,x,18.1,z,mat.corniche);});
  // fenêtres, porte, perron (instances : 2 appels de dessin pour toutes les fenêtres)
  const fen=[];
  const baie=(x,y,z,ry,w=1.3,h=2.5)=>fen.push([x,y,z,ry,w,h]);
  const niveaux=[2.6,6.8];
  [-8.6,-4.6,4.6,8.6].forEach(x=>niveaux.forEach(y=>baie(x,y,CH3.corps.z1,0)));
  baie(0,6.8,CH3.centre.z1,0);
  [-8.6,-4.6,0,4.6,8.6].forEach(x=>niveaux.forEach(y=>{if(!course||x||y>4)baie(x,y,CH3.corps.z0,Math.PI);}));
  [[-18.6,-14.4,CH3.pg],[14.2,17.8,CH3.pd]].forEach(([a,b,v])=>[a,b].forEach(x=>niveaux.forEach(y=>{baie(x,y+.2,v.z1,0);baie(x,y+.2,v.z0,Math.PI);})));
  [-3.6,3.2].forEach(z=>niveaux.forEach(y=>{baie(CH3.pg.x0,y+.2,z,-Math.PI/2);baie(CH3.pd.x1,y+.2,z,Math.PI/2);}));
  // lucarnes (3e niveau) : sur le corps de logis, les pavillons et l'avant-corps
  const lucarne=(x,zf,yb,ry=0)=>{
    const g=new T.Group();g.position.set(x,yb,zf);g.rotation.y=ry;bat.add(g);
    const m=new T.Mesh(new T.BoxGeometry(1.7,2.2,2),mat.pierre);m.position.set(0,1.1,-1);m.castShadow=true;g.add(m);
    const t=new T.Mesh(geoToit(2.3,2,1.2,2.3),mat.ardoise);t.rotation.y=Math.PI/2;t.position.set(0,2.2,-1);t.castShadow=true;g.add(t);
    const v=new T.Vector3(x,yb+1.05,zf).add(new T.Vector3(Math.sin(ry),0,Math.cos(ry)).multiplyScalar(.01));
    fen.push([v.x,v.y,v.z,ry,1,1.5]);
  };
  [-8.6,-4.6,4.6,8.6].forEach(x=>{lucarne(x,CH3.corps.z1+.1,CH3.corps.h);lucarne(x,CH3.corps.z0-.1,CH3.corps.h,Math.PI);});
  lucarne(0,CH3.centre.z1+.1,CH3.centre.h);
  [-18.6,-14.4,14.2,17.8].forEach(x=>{const v=x<0?CH3.pg:CH3.pd;lucarne(x,v.z1+.1,v.h);lucarne(x,v.z0-.1,v.h,Math.PI);});
  const n=fen.length, gv=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat.vitre,n), gc=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat.cadre,n);
  const mm=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),pp=new T.Vector3(),sc=new T.Vector3();
  fen.forEach(([x,y,z,ry,w,h],i)=>{
    q.setFromEuler(e.set(0,ry,0));const nx=Math.sin(ry),nz=Math.cos(ry);
    gc.setMatrixAt(i,mm.compose(pp.set(x+nx*.03,y,z+nz*.03),q,sc.set(w+.36,h+.36,1)));
    gv.setMatrixAt(i,mm.compose(pp.set(x+nx*.05,y,z+nz*.05),q,sc.set(w,h,1)));
  });
  bat.add(gc);bat.add(gv);
  if(!course)boite(1.7,3,.2,0,2.1,CH3.centre.z1+.05,mat.porte,false);
  if(!course)[[5,.25,8.4],[4.4,.5,7.9],[3.8,.75,7.35]].forEach(([w,h,z])=>boite(w,h,1.2,0,h/2,z,mat.pierre,false));
  // quelques arbres, pour situer le château (posés sur le relief)
  const arbre=(x,z,s,type)=>{const y0=hSol(x,z);
    const tr=new T.Mesh(new T.CylinderGeometry(.35*s,.5*s,3*s,6),mat.tronc);tr.position.set(x,y0+1.5*s,z);tr.castShadow=true;scene.add(tr);
    const f=type==="sapin"?new T.Mesh(new T.ConeGeometry(3.4*s,12*s,7),mat.sapin):new T.Mesh(new T.IcosahedronGeometry(4.2*s,0),type==="a"?mat.feuille1:mat.feuille2);
    f.position.set(x,y0+(type==="sapin"?8.5*s:6.5*s),z);f.castShadow=true;scene.add(f);
  };
  [[-30,-24,1.2,"sapin"],[8,-38,1.3,"b"],[34,-14,1,"a"],[-40,6,1.1,"b"],[-26,-44,1,"a"],[22,-48,1.1,"b"],[60,-6,1.1,"sapin"],[-50,-14,1,"a"],[-30,34,1,"b"],
   [-52,-62,1.2,"sapin"],[-20,-66,1,"a"],[80,-60,1.1,"b"],[18,-118,1.2,"sapin"],[78,-112,1,"a"]]
    .forEach(([x,z,s,t])=>{if(!course)arbre(x,z,s,t);});
  // au fond à droite, derrière le ravin (côté Cuisine) : des vaches, puis la piscine et le tennis
  const loin=new T.Group();scene.add(loin);
  const bloc=(g,w,h,d,x,y,z,m)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;g.add(o);return o;};
  const vache=(x,z,ry,broute)=>{const g=new T.Group();g.position.set(x,hSol(x,z),z);g.rotation.y=ry;loin.add(g);
    bloc(g,2.3,1.1,1,0,1.35,0,mat.vache);
    bloc(g,.8,.9,.02,.3,1.45,.51,mat.tache);bloc(g,.6,.6,.02,-.6,1.5,-.51,mat.tache);bloc(g,.7,.02,.6,-.2,1.91,.1,mat.tache);
    const tete=bloc(g,.7,.6,.6,1.45,broute?.75:1.75,0,mat.vache);bloc(g,.22,.34,.62,1.85,broute?.62:1.62,0,mat.museau);
    bloc(g,.08,.22,.08,1.35,(broute?.75:1.75)+.38,.22,mat.cadre);bloc(g,.08,.22,.08,1.35,(broute?.75:1.75)+.38,-.22,mat.cadre);
    [[.85,.32],[.85,-.32],[-.85,.32],[-.85,-.32]].forEach(([lx,lz])=>bloc(g,.22,.85,.22,lx,.42,lz,mat.vache));
    bloc(g,.08,.8,.08,-1.18,1.1,0,mat.tache);
  };
  [[30,-66,.4,1],[36,-63,2.1,0],[41,-69,-.6,1],[27,-72,1.2,1],[46,-64,3,0],[34,-75,-2.2,1]].forEach(([x,z,r,b])=>{if(!course)vache(x,z,r,b);});
  // piscine : margelle, bassin, eau
  bloc(loin,15,.3,8,58,.15,-84,mat.margelle);
  const eau=new T.Mesh(new T.PlaneGeometry(12,5.2),mat.eau);eau.rotation.x=-Math.PI/2;eau.position.set(58,.32,-84);loin.add(eau);
  [[-4.5,-1.6],[-4.5,1.6],[4.5,0]].forEach(([dx,dz])=>{const t=new T.Mesh(new T.BoxGeometry(1.8,.25,.7),mat.porte);t.position.set(58+dx,.45,-84+(dz<0?-3.4:3.4));loin.add(t);});
  // terrain de tennis (36 × 18 m, court de 23,77 × 10,97 m), filet au milieu
  const tx=44,tz=-104,pl=(w,d,x,z,m,y)=>{const o=new T.Mesh(new T.PlaneGeometry(w,d),m);o.rotation.x=-Math.PI/2;o.position.set(x,y,z);o.receiveShadow=true;loin.add(o);};
  pl(36,18,tx,tz,mat.courtBord,.05);pl(23.77,10.97,tx,tz,mat.court,.06);
  const L=.1,lg=(w,d,x,z)=>pl(w,d,tx+x,tz+z,mat.ligne,.07);
  [-11.885,11.885].forEach(x=>lg(L,10.97,x,0));[-5.485,5.485,-4.115,4.115].forEach(z=>lg(23.77,L,0,z));
  [-6.4,6.4].forEach(x=>lg(L,8.23,x,0));lg(12.8,L,0,0);
  bloc(loin,.06,.95,12.8,tx,.5,tz,mat.filet);bloc(loin,.08,.08,12.8,tx,1,tz,mat.ligne);
  [-6.4,6.4].forEach(z=>bloc(loin,.12,1.1,.12,tx,.55,tz+z,mat.filet));
  // grillage léger autour du court
  const grillage=new T.MeshLambertMaterial({color:0x2e4a35,transparent:true,opacity:.35});
  [[36,.1,tx,tz-9],[36,.1,tx,tz+9]].forEach(([w,d,x,z])=>bloc(loin,w,3,d,x,1.5,z,grillage));
  [[.1,18,tx-18,tz],[.1,18,tx+18,tz]].forEach(([w,d,x,z])=>bloc(loin,w,3,d,x,1.5,z,grillage));
  if(!course)for(let i=0;i<6;i++){const b=new T.Mesh(new T.SphereGeometry(.9,8,6),mat.buis);b.position.set(-17.5+i*7,.8,27);b.castShadow=true;scene.add(b);}
  return {caches,sun};
}
