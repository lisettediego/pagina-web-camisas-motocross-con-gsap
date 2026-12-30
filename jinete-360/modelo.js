/* Modelo 3D de moto y piloto DMX.
   Todas las medidas están en "px de plano": la vista de costado de la referencia a 2x.
   x crece hacia atrás de la moto, y hacia abajo (suelo en 1868), z hacia la izquierda del piloto. */
function crearModelo(THREE){
const K=1/300,TAU=Math.PI*2,{sin,cos,abs,min,max,PI}=Math;
const V=(x,y,z=0)=>new THREE.Vector3((x-900)*K,(1868-y)*K,z*K);
const root=new THREE.Group(),bins={};
const clamp=(x,a,b)=>min(b,max(a,x)),smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x);};

/* ---------- materiales ---------- */
const std=(color,roughness,metalness=0,extra={})=>new THREE.MeshStandardMaterial({color,roughness,metalness,...extra});
const M={
  red:new THREE.MeshPhysicalMaterial({color:0xd90b12,roughness:.34,clearcoat:.6,clearcoatRoughness:.2,side:THREE.DoubleSide}),
  white:new THREE.MeshPhysicalMaterial({color:0xeeeeee,roughness:.38,clearcoat:.4,clearcoatRoughness:.3,side:THREE.DoubleSide}),
  black:std(0x111214,.5,.05,{side:THREE.DoubleSide}),
  gloss:new THREE.MeshPhysicalMaterial({color:0x0c0d0f,roughness:.25,clearcoat:.7,clearcoatRoughness:.15}),
  rubber:std(0x17181a,.86),knob:std(0x232427,.8),seat:std(0x141517,.92),boot:std(0x131416,.52),glove:std(0x121315,.78),
  alu:std(0xb9bcc0,.36,.85),cast:std(0x8f9296,.5,.75),dark:std(0x3a3c40,.45,.7),steel:std(0xcfd2d6,.22,1),
  gold:std(0xc0a273,.27,.9),ti:std(0x99928a,.33,.9),chain:std(0x8d8577,.4,.85),skin:std(0xa87a60,.65),sole:std(0x4b443c,.85),
  lens:new THREE.MeshPhysicalMaterial({color:0x08090b,roughness:.06,metalness:.4,clearcoat:1,clearcoatRoughness:.03})
};

/* ---------- constructores ---------- */
function put(g,mat){(bins[mat]=bins[mat]||[]).push(g.index?g:g);return g;}
/* malla de rejilla: fn(i/nu, fila) -> Vector3 ; centro para orientar hacia fuera */
function grid(rows,{wrap=true,mat,blend,k=.12,out,mirror,both}){
  const nv=rows.length,nu=rows[0].length,P=rows.map(r=>r.map(p=>p.clone()));let N;
  const normals=()=>{N=P.map(r=>r.map(()=>new THREE.Vector3()));const a=new THREE.Vector3(),b=new THREE.Vector3();
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
      let i0=i-1,i1=i+1;if(wrap){if(i0<0)i0=nu-2;if(i1>=nu)i1=1;}else{i0=max(0,i0);i1=min(nu-1,i1);}
      let j0=max(0,j-1),j1=min(nv-1,j+1);
      a.subVectors(P[j][i1],P[j][i0]);b.subVectors(P[j1][i],P[j0][i]);
      if(a.lengthSq()<1e-12){const q=j<nv/2?j+1:j-1;a.subVectors(P[q][i1],P[q][i0]);}
      N[j][i].crossVectors(a,b).normalize();}
    let s=0;const c=new THREE.Vector3();
    for(let j=0;j<nv;j++){c.set(0,0,0);for(const p of P[j])c.add(p);c.multiplyScalar(1/nu);
      for(let i=0;i<nu;i++)s+=out?N[j][i].dot(out):N[j][i].dot(a.subVectors(P[j][i],c));}
    if(s<0)for(const r of N)for(const n of r)n.negate();return s<0;};
  let flip=normals();
  if(blend){for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const d=blend(P[j][i]);const h=max(0,1-abs(d)/k);P[j][i].addScaledVector(N[j][i],h*h*k*.3);}flip=normals();}
  const make=(sz)=>{const pos=[],nor=[],uv=[],ix=[];
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const p=P[j][i],n=N[j][i];pos.push(p.x,p.y,p.z*sz);nor.push(n.x,n.y,n.z*sz);
      const w=rows[j][i].uv;uv.push(w?w[0]:i/(nu-1),1-(w?w[1]:(rows[j].v??j/(nv-1))));}
    const f=flip!==(sz<0);
    for(let j=0;j<nv-1;j++)for(let i=0;i<nu-1;i++){const a=j*nu+i,b=a+1,c=a+nu,d=c+1;f?ix.push(a,c,b,b,c,d):ix.push(a,b,c,b,d,c);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);return g;};
  if(!mirror)put(make(1),mat);else put(make(-1),mirror===true?mat:mirror);
  if(both)put(make(-1),both===true?mat:both);
}
/* interpolación Catmull-Rom de filas numéricas, por distancia acumulada */
function track(R,dist){const t=[0];for(let i=1;i<R.length;i++)t.push(t[i-1]+max(1e-3,dist(R[i-1],R[i])));const T=t[t.length-1];
  return v=>{const x=clamp(v,0,1)*T;let i=0;while(i<R.length-2&&x>t[i+1])i++;const h=t[i+1]-t[i],s=(x-t[i])/h,a=R[i],b=R[i+1],p=R[i-1],q=R[i+2];
    return a.map((A,k)=>{const B=b[k],m0=p?(B-p[k])/(t[i+1]-t[i-1])*h:B-A,m1=q?(q[k]-A)/(t[i+2]-t[i])*h:B-A,s2=s*s,s3=s2*s;return(2*s3-3*s2+1)*A+(s3-2*s2+s)*m0+(3*s2-2*s3)*B+(s3-s2)*m1;});};}
/* anillos: [x1,y1, x2,y2, zc, semiancho] ; punto 1 = delante/arriba, 2 = detrás/abajo */
function ringSurf(R,{u0=0,n=2,fold}={}){
  const f=track(R,(a,b)=>Math.hypot((a[0]+a[2]-b[0]-b[2])/2,(a[1]+a[3]-b[1]-b[3])/2,a[4]-b[4])),e=2/n;
  return(u,v,s=1)=>{const r=f(v),t=TAU*(u+u0),c=cos(t),q=sin(t),A=Math.sign(c)*abs(c)**e*s,B=Math.sign(q)*abs(q)**e*s,w=1+(fold?fold(t,v)/60:0);
    return V((r[0]+r[2])/2+(r[0]-r[2])/2*A*w,(r[1]+r[3])/2+(r[1]-r[3])/2*A*w,r[4]+r[5]*B*w);};}
/* tubo: [x,y,z,r(,r2)] */
function tubeSurf(R,{u0=0,fold}={}){
  const f=track(R.map(r=>r.length<5?[...r,r[3]]:r),(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]));
  return(u,v,s=1)=>{const p=f(v),a=f(v-.01),b=f(v+.01),T=V(b[0],b[1],b[2]).sub(V(a[0],a[1],a[2])).normalize();
    const F=new THREE.Vector3(-1,0,0);if(abs(T.x)>.93)F.set(0,1,0);F.addScaledVector(T,-F.dot(T)).normalize();const O=new THREE.Vector3().crossVectors(F,T);
    const t=TAU*(u+u0),w=(1+(fold?fold(t,v)/45:0))*s*K;return V(p[0],p[1],p[2]).addScaledVector(F,cos(t)*p[3]*w).addScaledVector(O,sin(t)*p[4]*w);};}
function skin(S,nu,nv,o={}){const rows=[],row=(v,s)=>{const r=[];for(let i=0;i<=nu;i++)r.push(S(i/nu,v,s));r.v=v;rows.push(r);};
  if(o.cap)for(const s of[0,.6,.9,.985])row(0,s);
  for(let j=0;j<=nv;j++)row(j/nv,1);
  if(o.cap)for(const s of[.985,.9,.6,0])row(1,s);
  grid(rows,o);}
const loft=(R,o)=>skin(ringSurf(R,o),o.nu||28,o.nv||24,{cap:true,...o});
const tube=(R,o)=>skin(tubeSurf(R,o),o.nu||12,o.nv||max(1,(R.length-1)*(R.length>2?5:1)),{cap:true,...o});
/* placa entre dos curvas (borde superior e inferior) con z=f(x,y); uv = plano de costado */
const UX=x=>(x-560)/1140,UY=y=>(y-1040)/360;
function sheet(A,B,zf,{mat,nu=40,nv=14,both=true,th=9}){
  const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),line=Q=>{const t=[0];for(let i=1;i<Q.length;i++)t.push(t[i-1]+d(Q[i-1],Q[i]));const L=t[t.length-1];return u=>{const x=u*L;let i=0;while(i<Q.length-2&&x>t[i+1])i++;const s=(x-t[i])/(t[i+1]-t[i]);return[Q[i][0]+(Q[i+1][0]-Q[i][0])*s,Q[i][1]+(Q[i+1][1]-Q[i][1])*s];};};
  const a=line(A),b=line(B),rows=[];
  for(let j=-1;j<=nv+1;j++){const r=[];for(let i=-1;i<=nu+1;i++){const u=clamp(i/nu,0,1),v=clamp(j/nv,0,1),p=a(u),q=b(u),x=p[0]+(q[0]-p[0])*v,y=p[1]+(q[1]-p[1])*v;
    const edge=(i<0||i>nu||j<0||j>nv)?th:0,pt=V(x,y,zf(x,y,u,v)-edge);pt.uv=[UX(x),UY(y)];r.push(pt);}rows.push(r);}
  grid(rows,{wrap:false,mat,out:new THREE.Vector3(0,0,1),both});}
/* polígono de costado extruido en z */
function ext(pts,z0,z1,mat,{bevel=4,holes=[],both,curve}={}){
  const mk=(C,q)=>{const a=q.map(p=>new THREE.Vector2((p[0]-900)*K,(1868-p[1])*K));return curve?new C().setFromPoints(new THREE.SplineCurve([...a,a[0]]).getPoints(a.length*5)):new C().setFromPoints(a);};
  const s=mk(THREE.Shape,pts);for(const h of holes)s.holes.push(mk(THREE.Path,h));
  const add=(a,b)=>{const bz=min(bevel,abs(b-a)*.45),g=new THREE.ExtrudeGeometry(s,{depth:(b-a-2*bz)*K,bevelEnabled:bevel>0,bevelThickness:bz*K,bevelSize:bevel*K*.8,bevelOffset:-bevel*K*.8,bevelSegments:2,curveSegments:4});g.translate(0,0,(a+bz)*K);put(g,mat);};
  add(z0,z1);if(both)add(-z1,-z0);}
function cyl(x,y,r,z0,z1,mat,{r2=r,seg=28,both}={}){const add=(a,b,ra,rb)=>{const g=new THREE.CylinderGeometry(rb*K,ra*K,(b-a)*K,seg);g.rotateX(PI/2);const p=V(x,y,(a+b)/2);g.translate(p.x,p.y,p.z);put(g,mat);};add(z0,z1,r,r2);if(both)add(-z1,-z0,r2,r);}
const rod=(a,b,r,mat,o={})=>tube([[...a,r],[...b,r]],{mat,nu:o.nu||10,nv:1,both:o.both});
function ball(x,y,z,rx,ry,rz,mat,both){for(const s of both?[1,-1]:[1]){const g=new THREE.SphereGeometry(1,20,14);g.scale(rx*K,ry*K,rz*K);const p=V(x,y,z*s);g.translate(p.x,p.y,p.z);put(g,mat);}}
const circle=(x,y,r,n=24)=>Array.from({length:n},(_,i)=>[x+r*cos(i/n*TAU),y+r*sin(i/n*TAU)]);
const mirZ=R=>R.map(r=>{r=[...r];r[2]*=-1;return r;});

/* ---------- arte sobre la tela: se calca en la vista y se proyecta al desarrollo de la pieza ---------- */
function Art(S,w,h,base){
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;const c=cv.getContext('2d');c.fillStyle=base;c.fillRect(0,0,w,h);
  const proj={L:p=>[p.x/K+900,1868-p.y/K],F:p=>[p.z/K+365,1868-p.y/K],B:p=>[338-p.z/K,1868-p.y/K]},see={L:n=>n.z,F:n=>-n.x,B:n=>n.x},G={},N=80;
  const cells=[];for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){const u=i/N,v=j/N,p=S(u,v),a=S(u+.004,v).sub(p),b=S(u,min(1,v+.004)).sub(S(u,min(1,v+.004)-.004)),n=a.cross(b).normalize();cells.push({u,v,p,n});}
  {let s=0;const m=new Map();for(const q of cells){const k=q.v;if(!m.has(k))m.set(k,{c:new THREE.Vector3(),n:0});const e=m.get(k);e.c.add(q.p);e.n++;}
   for(const q of cells){const e=m.get(q.v);s+=q.n.dot(q.p.clone().sub(e.c.clone().multiplyScalar(1/e.n)));}if(s<0)for(const q of cells)q.n.negate();}
  function find(view,x,y){const g=G[view]=G[view]||cells.filter(q=>see[view](q.n)>.04).map(q=>[...proj[view](q.p),q.u,q.v]);
    let best=1e9,u=0,v=0;for(const q of g){const d=(q[0]-x)**2+(q[1]-y)**2;if(d<best){best=d;u=q[2];v=q[3];}}
    const D=(a,b)=>{const q=proj[view](S(a,b));return(q[0]-x)**2+(q[1]-y)**2;};let st=.6/N;best=D(u,v);
    for(let k=0;k<22&&best>.05;k++){let ok=false;for(const[a,b]of[[st,0],[-st,0],[0,st],[0,-st]]){const U=clamp(u+a,0,1),W=clamp(v+b,0,1),d=D(U,W);if(d<best){best=d;u=U;v=W;ok=true;}}if(!ok)st/=2;}
    return[u*w,v*h];}
  const path=(view,P)=>{c.beginPath();let first=true;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],n=max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/14));
    for(let k=0;k<n;k++){const q=find(view,a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n);first?c.moveTo(...q):c.lineTo(...q);first=false;}}c.closePath();};
  const A={cv,c,w,h,poly(view,col,P){if(view==='uv'){c.beginPath();P.forEach((p,i)=>c[i?'lineTo':'moveTo'](p[0]*w,p[1]*h));c.closePath();}else path(view,P);c.fillStyle=col;c.fill();},
    /* banda que rodea la pieza entre un contorno del frente y otro de la espalda */
    band(col,[va,Pa],[vb,Pb]){const dens=(v,P)=>{const o=[];for(let i=0;i<P.length-1;i++)for(let k=0;k<8;k++)o.push(find(v,P[i][0]+(P[i+1][0]-P[i][0])*k/8,P[i][1]+(P[i+1][1]-P[i][1])*k/8));o.push(find(v,...P[P.length-1]));return o;};const a=dens(va,Pa),b=dens(vb,Pb).reverse();c.beginPath();[...a,...b].forEach((q,i)=>c[i?'lineTo':'moveTo'](...q));c.closePath();c.fillStyle=col;c.fill();},
    line(view,col,P,lw=2){c.beginPath();for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],n=max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/14));for(let k=i?1:0;k<=n;k++){const q=find(view,a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n);(!i&&!k)?c.moveTo(...q):c.lineTo(...q);}}c.lineWidth=lw;c.strokeStyle=col;c.stroke();},
    /* logo DMX: o = esquina inferior izquierda, d = dirección de lectura, up = altura */
    logo(view,col,o,d,up,flip){for(const L of DMX){A.poly(view,col,L.map(([s,t])=>{s=(s+t*.2)/3.62;if(flip)s=1-s;return[o[0]+d[0]*s+up[0]*t,o[1]+d[1]*s+up[1]*t];}));}},
    tex(){const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}};
  return A;}
const DMX=(()=>{const D=[[0,1],[.84,1],[1.02,.8],[1.02,.2],[.84,0],[.04,0],[.04,.6],[.36,.6],[.36,.27],[.64,.27],[.69,.33],[.69,.67],[.64,.73],[0,.73]],
  Mm=[[0,0],[0,1],[.34,1],[.62,.5],[.9,1],[1.24,1],[1.24,0],[.92,0],[.92,.5],[.72,.16],[.52,.16],[.32,.5],[.32,0]],X=[[0,1],[.38,1],[.56,.68],[.76,1],[1.14,1],[.76,.5],[1.08,0],[.7,0],[.54,.31],[.36,0],[-.04,0],[.34,.5]],
  mv=(L,x)=>L.map(p=>[p[0]+x,p[1]]);return[D,mv(Mm,1.1),mv(X,2.4)];})();
const cloth=(a)=>new THREE.MeshStandardMaterial({map:a.tex(),roughness:.82,metalness:0});
const WH='#e9e9ea',BK='#0f1012',GR='#8d9094',SEAM='#c4c5c8';

/* ================= RUEDAS ================= */
function wheel(cx,cy,R,W,rim,front){
  const g=new THREE.Group();g.position.copy(V(cx,cy,0));root.add(g);
  const lathe=(P,m,seg=96)=>{const x=new THREE.LatheGeometry(P.map(p=>new THREE.Vector2(p[0]*K,p[1]*K)),seg);x.rotateX(PI/2);const q=new THREE.Mesh(x,m);q.castShadow=q.receiveShadow=true;g.add(q);return q;};
  const mid=(R-13+rim)/2,h=(R-13-rim)/2,P=[];for(let i=0;i<=24;i++){const t=-PI*.93+i/24*PI*1.86;P.push([mid+h*cos(t),(W-7)*Math.sign(sin(t))*abs(sin(t))**.85]);}
  M.tire=M.tire||std(0x17181a,.86,0,{side:THREE.DoubleSide});M.rim=M.rim||std(0x131417,.32,.6,{side:THREE.DoubleSide});
  lathe(P,M.tire);
  for(const s of[-1,1])for(const[r,z]of[[rim+14,.82],[rim+22,.92]])lathe(Array.from({length:7},(_,i)=>[r+2*cos(i/6*TAU),s*W*z*.93+2*sin(i/6*TAU)]),M.tire);
  const w=W*.62;lathe([[rim+8,-w],[rim+8,-w+6],[rim-5,-w+9],[rim-16,-w*.4],[rim-18,0],[rim-16,w*.4],[rim-5,w-9],[rim+8,w-6],[rim+8,w],[rim-8,w],[rim-14,w*.6],[rim-24,w*.35],[rim-24,-w*.35],[rim-14,-w*.6],[rim-8,-w],[rim+8,-w]],M.rim);
  /* tacos */
  const kb=new THREE.BoxGeometry(1,1,1),kp=kb.attributes.position;for(let i=0;i<kp.count;i++)if(kp.getY(i)>0){kp.setX(i,kp.getX(i)*.84);kp.setZ(i,kp.getZ(i)*.84);}kb.computeVertexNormals();
  const n=front?38:34,list=[],o=new THREE.Object3D();
  for(let i=0;i<n;i++){const a=i/n*TAU,st=TAU/n;const rows=i%2?[[-.2,1,1],[.2,1,1],[-.74,1.1,1],[.74,1.1,1]]:[[0,1.15,1],[-.5,1,1],[.5,1,1],[-1.02,1,.9],[1.02,1,.9]];
    for(const[l,wz,ht]of rows)list.push([a,l,wz,ht]);if(i%2)list.push([a+st*.1,-1.2,.8,.75],[a+st*.1,1.2,.8,.75]);}
  const im=new THREE.InstancedMesh(kb,M.knob,list.length);
  list.forEach(([a,l,wz,ht],i)=>{const t=l*1.12,r=mid+(h+3)*cos(t),z=(W-4)*Math.sign(sin(t))*abs(sin(t))**.85;
    o.position.set(cos(a)*r*K,sin(a)*r*K,z*K);o.rotation.set(0,0,0);o.quaternion.setFromAxisAngle(new THREE.Vector3(0,0,1),a-PI/2).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),t));
    o.scale.set((front?23:27)*K,20*ht*K,W*.36*wz*K);o.updateMatrix();im.setMatrixAt(i,o.matrix);});im.castShadow=true;g.add(im);
  /* rayos */
  const sp=new THREE.InstancedMesh(new THREE.CylinderGeometry(1.5*K,1.5*K,1,5),M.steel,36),A=new THREE.Vector3(),B=new THREE.Vector3(),hr=front?34:44,hw=front?36:34;
  for(let i=0;i<36;i++){const s=i%2?1:-1,a=i/36*TAU,off=(i%4<2?1:-1)*.75;A.set(cos(a+off)*hr*K,sin(a+off)*hr*K,s*hw*K);B.set(cos(a)*(rim-20)*K,sin(a)*(rim-20)*K,s*4*K);o.position.addVectors(A,B).multiplyScalar(.5);const d=B.clone().sub(A);o.scale.set(1,d.length(),1);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());o.updateMatrix();sp.setMatrixAt(i,o.matrix);}
  g.add(sp);
  lathe([[0,-hw-12],[20,-hw-12],[24,-hw-6],[hr+5,-hw-5],[hr+5,-hw+5],[22,-hw+12],[20,0],[22,hw-12],[hr+5,hw-5],[hr+5,hw+5],[24,hw+6],[20,hw+12],[0,hw+12]],M.dark,40);
}
wheel(333,1583,287,52,212,true);wheel(1460,1583,276,60,180,false);
/* discos */
function disc(x,y,r,z,mat,rin,n=26,both){const out=[];for(let i=0;i<72;i++){const a=i/72*TAU;out.push([x+cos(a)*(r+2.5*sin(a*12)),y+sin(a)*(r+2.5*sin(a*12))]);}
  const holes=[circle(x,y,rin,40)];for(let i=0;i<n;i++){const a=i/n*TAU;holes.push(circle(x+cos(a)*(r-10),y+sin(a)*(r-10),3.6,8));holes.push(circle(x+cos(a+.09)*(r-21),y+sin(a+.09)*(r-21),3.6,8));}
  ext(out,z-2.5,z+2.5,mat,{bevel:0,holes});}
disc(333,1583,108,55,'steel',76);
for(let i=0;i<8;i++){const a=i/8*TAU;rod([333+cos(a)*36,1583+sin(a)*36,52],[333+cos(a+.5)*80,1583+sin(a+.5)*80,55],4.5,'dark',{nu:6});}
disc(1460,1583,88,-62,'steel',60,20);
for(let i=0;i<6;i++){const a=i/6*TAU;rod([1460+cos(a)*40,1583+sin(a)*40,-58],[1460+cos(a+.4)*64,1583+sin(a+.4)*64,-62],4.5,'dark',{nu:6});}
/* corona y cadena */
{const out=[],n=48;for(let i=0;i<n*4;i++){const a=i/(n*4)*TAU,r=[93,99,99,93][i%4];out.push([1460+cos(a)*r,1583+sin(a)*r]);}
 const holes=[circle(1460,1583,40,30)];for(let i=0;i<12;i++){const a=i/12*TAU;holes.push(circle(1460+cos(a)*66,1583+sin(a)*66,12,14));}
 ext(out,75,80,'alu',{bevel:0,holes});
 const S=[1460,1583,97],s=[985,1478,34],dx=S[0]-s[0],dy=S[1]-s[1],D=Math.hypot(dx,dy),b=Math.atan2(dy,dx),f=Math.asin((S[2]-s[2])/D),pt=(c,a)=>[c[0]+c[2]*cos(a),c[1]+c[2]*sin(a)],path=[];
 const a1=b-PI/2-f,a2=b+PI/2+f;const seg=(p,q)=>{const L=Math.hypot(q[0]-p[0],q[1]-p[1]);for(let i=0;i<L;i+=2)path.push([p[0]+(q[0]-p[0])*i/L,p[1]+(q[1]-p[1])*i/L]);},arc=(c,p,q)=>{const L=abs(q-p)*c[2];for(let i=0;i<L;i+=2)path.push(pt(c,p+(q-p)*i/L));};
 seg(pt(s,a1),pt(S,a1));arc(S,a1,a2);seg(pt(S,a2),pt(s,a2));arc(s,a2,a1+TAU);
 const nL=Math.floor(path.length/7),im=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),M.chain,nL*2),o=new THREE.Object3D();
 for(let i=0;i<nL;i++){const p=path[i*7],q=path[(i*7+3)%path.length],c=V(p[0],p[1],0);o.rotation.set(0,0,-Math.atan2(q[1]-p[1],q[0]-p[0]));for(const e of[0,1]){o.position.set(c.x,c.y,(77.5+(e?1:-1)*(i%2?5:3))*K);o.scale.set(13*K,9*K,2.6*K);o.updateMatrix();im.setMatrixAt(i*2+e,o.matrix);}}
 im.castShadow=true;root.add(im);cyl(985,1478,32,70,82,'dark');}

/* ================= HORQUILLA Y MANILLAR ================= */
tube([[684,925,93,24],[597,1108,93,24],[505,1312,93,23]],{mat:'gold',both:true,nu:24,nv:2});
tube([[510,1300,93,27],[498,1328,93,27]],{mat:'gold',both:true,nu:24,nv:1});
tube([[500,1322,93,25],[440,1450,93,26],[372,1590,93,25]],{mat:'dark',both:true,nu:24,nv:4});
/* protectores de horquilla con franja roja al frente */
{const S=ringSurf([[470,1300,500,1318,93,27],[430,1385,492,1412,93,34],[392,1470,442,1496,93,33],[352,1552,398,1578,93,31]],{n:2.6}),a=Art(S,512,512,'#0e0f11');
 a.poly('F','#d90b12',[[492,1300],[478,1380],[466,1480],[490,1496],[494,1400]]);a.poly('F','#e8e8e8',[[474,1330],[470,1400],[462,1470],[458,1470],[464,1390]]);
 M.guard=new THREE.MeshPhysicalMaterial({map:a.tex(),roughness:.32,clearcoat:.6});skin(S,30,20,{mat:'guard',both:true,cap:true});}
tube([[396,1535,93,31],[378,1574,93,31]],{mat:'black',both:true,nu:24,nv:1});
ext([[318,1555],[350,1552],[385,1575],[392,1612],[365,1622],[322,1612],[306,1585]],72,116,'cast',{both:true,bevel:8});
cyl(333,1583,16,-124,124,'steel');cyl(333,1583,11,-130,130,'dark',{seg:6});
/* pinza */
ext([[400,1555],[440,1545],[468,1570],[470,1615],[445,1650],[418,1640],[432,1600]],38,78,'dark',{bevel:7});ext([[385,1565],[420,1580],[425,1610],[380,1600]],62,84,'cast');
cyl(452,1585,9,78,84,'steel',{seg:12});cyl(446,1622,9,78,84,'steel',{seg:12});
/* tijas */
for(const[x,y]of[[676,945],[600,1108]]){const d=[-.43,.9],q=(a,b)=>[x+d[0]*a+b*.9,y+d[1]*a+b*.43],p=[q(-19,-32),q(-19,34),q(19,34),q(19,-32)];ext(p,-122,122,'black',{bevel:7});}
rod([705,925,0],[620,1112,0],24,'dark',{nu:18});
ext([[672,860],[722,866],[716,940],[668,930]],-34,34,'black',{bevel:8});ext([[690,832],[722,836],[718,868],[684,864]],-40,40,'dark',{bevel:6});
const bar=[[704,848,0],[704,848,55],[712,832,95],[728,808,150],[738,806,215],[746,808,322]];
tube([...mirZ(bar.slice(1)).reverse(),...bar].map(p=>[...p,10]),{mat:'black',nu:14,nv:60});
for(const s of[1,-1]){tube([[739,806,222*s,16],[747,808,322*s,16]],{mat:'rubber',nu:18});tube([[738,806,216*s,23],[739,806,223*s,23]],{mat:'rubber',nu:18});tube([[747,808,321*s,19],[748,808,330*s,19]],{mat:'rubber',nu:18});
 /* bomba, maneta */
 ext([[700,792],[744,784],[750,822],[704,830]],s>0?166:-206,s>0?206:-166,'dark',{bevel:7});tube([[700,802,176*s,12],[690,806,212*s,11]],{mat:'cast'});
 tube([[694,812,196*s,6],[688,822,225*s,6],[690,832,270*s,5],[700,836,305*s,4.5]],{mat:'alu'});ball(701,836,308*s,7,7,7,'alu');
 ext([[690,772],[728,768],[728,788],[692,792]],s>0?138:-178,s>0?178:-138,'cast',{bevel:6});
 tube([[700,805,170*s,3.6],[665,820,120*s,3.6],[640,870,70*s,3.6],[655,960,40*s,3.6]],{mat:'black',nu:6});}
tube([[690,812,150,3.5],[640,860,120,3.5],[600,1000,112,3.5],[548,1130,122,3.5],[480,1290,124,3.5],[440,1420,122,3.5],[430,1540,86,3.5]],{mat:'black',nu:6,nv:40});
/* portanúmero frontal: contorno de la vista de frente */
{const f=track([[862,90],[880,102],[912,110],[960,84],[1030,38],[1036,30]],(a,b)=>b[0]-a[0]),rows=[];
 for(let j=-1;j<=18;j++){const r=[],v=clamp(j/17,0,1),[y,w]=f(v),e=j<0||j>17?1:0;for(let i=-1;i<=25;i++){const u=clamp(i/24,0,1)*2-1,x=646-(y-862)*.49+abs(u)**2.2*26+(e||i<0||i>24?10:0);r.push(V(x,y,u*w));}rows.push(r);}
 grid(rows,{wrap:false,mat:'white',out:new THREE.Vector3(-1,0,0)});}
ext([[672,905],[704,900],[675,1040],[612,1050]],-60,60,'black',{bevel:8});

/* ================= PLÁSTICOS ================= */
/* guardabarros: secciones transversales a lo largo de x */
function fender(T,nv,mat,ridge){const f=track(T,(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])),top=[],nu=32;
  for(let j=0;j<=nv;j++){const[x,y,w,drop,tilt]=f(j/nv),r=[];for(let i=-1;i<=nu+1;i++){const u=clamp(i/nu,0,1)*2-1,e=i<0||i>nu;
    r.push(V(x+tilt*u*u,y+drop*abs(u)**2.6-ridge*max(0,1-abs(abs(u)-.32)/.2)+ridge*.7*max(0,1-abs(u)/.16)+(e?9:0),u*w));}top.push(r);}
  const lip=top[0].map(p=>p.clone().add(new THREE.Vector3(.006,-.01,0)));grid([lip,...top],{wrap:false,mat,out:new THREE.Vector3(0,1,0)});}
fender([[215,1152,30,3,34],[240,1138,62,10,22],[300,1108,80,24,6],[380,1082,84,32,0],[470,1078,80,40,0],[545,1092,70,50,0],[610,1130,62,40,0]],40,'red',5);
fender([[1180,1186,66,34,0],[1300,1160,80,42,0],[1400,1146,84,38,0],[1500,1136,78,26,0],[1590,1128,58,14,0],[1645,1124,26,4,-12]],40,'red',4);
/* guardabarros interior */
sheetBack();function sheetBack(){const rows=[];for(let j=0;j<=12;j++){const v=j/12,r=[];for(let i=0;i<=12;i++){const u=i/6-1;r.push(V(600+v*70+abs(u)**2*18,1130+v*170,u*(56-v*8)));}rows.push(r);}grid(rows,{wrap:false,mat:'red',out:new THREE.Vector3(-1,0,0)});}
/* cubiertas laterales con gráficos: un solo lienzo en el plano de costado */
{const cv=document.createElement('canvas');cv.width=2280;cv.height=720;const c=cv.getContext('2d');c.setTransform(2,0,0,2,-1120,-2080);
 const p=(col,P)=>{c.fillStyle=col;c.beginPath();P.forEach((q,i)=>c[i?'lineTo':'moveTo'](...q));c.closePath();c.fill();};
 p('#d60d14',[[500,1000],[1800,1000],[1800,1420],[500,1420]]);
 p('#121315',[[690,1178],[745,1150],[800,1140],[900,1160],[1000,1200],[1000,1400],[722,1400],[704,1230]]);
 p('#121315',[[745,1112],[800,1100],[850,1050],[1000,1050],[1000,1200],[880,1122],[770,1118]]);
 p('#efefef',[[600,1144],[640,1132],[735,1092],[690,1128],[815,1124],[850,1136],[730,1146],[665,1160]]);
 p('#d60d14',[[650,1142],[735,1132],[720,1140],[662,1150]]);
 p('#d60d14',[[800,1140],[880,1140],[950,1186],[900,1172]]);
 p('#efefef',[[1120,1400],[1118,1298],[1206,1200],[1330,1160],[1420,1160],[1420,1400]]);p('#d60d14',[[1342,1158],[1400,1150],[1400,1200],[1348,1182]]);
 p('#ffffff',[[1130,1210],[1230,1186],[1200,1200],[1130,1222]]);p('#121315',[[1085,1240],[1150,1222],[1112,1284]]);
 const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;M.gfx=new THREE.MeshPhysicalMaterial({map:t,roughness:.34,clearcoat:.55,clearcoatRoughness:.2,side:THREE.DoubleSide});}
sheet([[594,1146],[662,1098],[765,1078],[800,1098],[868,1118],[955,1192]],[[690,1340],[718,1332],[738,1258],[785,1224],[880,1216],[962,1214]],(x,y,u,v)=>{const b=track([[590,168],[660,176],[720,160],[800,124],[960,82]],(a,b)=>b[0]-a[0])((x-590)/370)[1];return b-24*smooth(1200,1340,y)+8*sin(v*PI)-26*smooth(.5,0,v)*smooth(.1,.6,u);},{mat:'gfx',nu:60,nv:22});
sheet([[1084,1216],[1230,1186],[1330,1164],[1352,1178]],[[1112,1290],[1140,1352],[1152,1362],[1205,1334]],(x,y,u,v)=>98+7*sin(v*PI)-12*smooth(1250,1360,y)-10*smooth(1280,1350,x),{mat:'gfx',nu:44,nv:18});
/* depósito, asiento, caja de filtro */
loft([[668,1010,690,1180,0,30],[720,1022,730,1200,0,62],[780,1052,790,1215,0,80],[860,1090,870,1215,0,76],[960,1140,970,1215,0,58]],{mat:'black',n:2.8,nv:26});
loft([[800,1070,812,1120,0,30],[850,1090,860,1150,0,48],[930,1128,936,1196,0,60],[1040,1152,1042,1214,0,70],[1160,1152,1160,1206,0,76],[1280,1140,1280,1186,0,70],[1384,1130,1378,1160,0,54]],{mat:'seat',n:3,nv:40,nu:36});
tube([[752,1052,0,26],[752,1032,0,28]],{mat:'black',nu:20});tube([[752,1034,0,5],[748,1002,0,5],[722,996,14,5],[700,1020,26,5]],{mat:'black',nu:8});
ext([[1070,1200],[1290,1185],[1230,1300],[1150,1345],[1085,1330]],-66,66,'black',{bevel:12});
ext([[700,1120],[770,1120],[770,1320],[716,1325]],78,142,'dark',{both:true,bevel:5});
for(let i=0;i<15;i++)ext([[694,1136+i*12],[706,1136+i*12],[706,1140+i*12],[694,1140+i*12]],82,138,'black',{both:true,bevel:0});

/* ================= CHASIS Y MOTOR ================= */
sheet([[785,1226],[880,1220],[935,1262],[1000,1345],[1044,1420]],[[800,1246],[860,1254],[910,1300],[965,1372],[1000,1430]],()=>80,{mat:'alu',nu:40,nv:6,th:26});
ext([[1008,1408],[1050,1408],[1062,1470],[1050,1560],[1030,1590],[992,1580],[985,1530],[1006,1470]],-74,74,'cast',{bevel:8});
cyl(1010,1478,19,74,86,'dark',{both:true});cyl(1010,1478,10,84,90,'steel',{both:true,seg:6});cyl(1015,1540,15,74,84,'dark',{both:true});
tube([[712,1180,0,20],[724,1330,0,20],[735,1400,20,17],[740,1480,44,16],[788,1556,46,16],[860,1576,46,16],[1005,1572,46,16]],{mat:'black',both:true,nu:14,nv:40});
ext([[760,1545],[830,1572],[1000,1574],[1000,1590],[820,1590],[745,1560]],-48,48,'black',{bevel:5});
/* cárter */
ext([[772,1430],[815,1405],[900,1408],[985,1420],[990,1540],[900,1556],[830,1552],[785,1520]],-62,62,'cast',{bevel:14});
cyl(850,1478,72,60,82,'cast',{r2:66,seg:40});cyl(850,1478,56,82,90,'alu',{r2:52,seg:40});cyl(850,1478,14,88,93,'cast',{seg:20});
cyl(865,1485,82,-90,-60,'cast',{seg:40});cyl(865,1485,60,-98,-90,'alu',{seg:40});cyl(800,1505,30,-84,-60,'dark');
for(let i=0;i<9;i++){const a=i/9*TAU+.2;cyl(850+cos(a)*64,1478+sin(a)*64,5,80,88,'steel',{seg:6});cyl(865+cos(a)*72,1485+sin(a)*72,5,-96,-88,'steel',{seg:6});}
ext([[920,1430],[985,1425],[985,1530],[930,1530]],58,72,'black',{bevel:8});
/* cilindro con aletas, inclinado */
{const q=(s,t)=>[838+t*48-s*.12,1412-s+t*4];for(let i=0;i<9;i++){const s=i*11;ext([q(s,-1.12),q(s,1.12),q(s+6,1.12),q(s+6,-1.12)],-58,58,'alu',{bevel:1.5});}
 ext([q(0,-1),q(0,1),q(100,1),q(100,-1)],-50,50,'cast',{bevel:4});ext([q(96,-1.2),q(96,1.2),q(132,1.15),q(132,-1.15)],-62,62,'cast',{bevel:7});ext([q(130,-1.05),q(130,1.05),q(168,.8),q(168,-.9)],-58,58,'black',{bevel:9});
 for(const t of[-.75,0,.75]){const p=q(114,t);cyl(p[0],p[1],7,60,68,'steel',{both:true,seg:6});}}
/* inyección */
tube([[880,1310,0,26],[950,1300,0,28],[1020,1280,0,36],[1080,1265,0,42]],{mat:'black',nu:18});ext([[900,1290],[945,1285],[950,1340],[905,1345]],-40,52,'dark',{bevel:6});
/* escape */
tube([[778,1332,-10,19],[735,1338,-24,20],[700,1368,-40,20],[697,1410,-62,20],[730,1450,-84,20],[800,1440,-100,20],[900,1392,-98,21],[1010,1352,-92,23],[1120,1348,-92,25],[1210,1322,-90,28]],{mat:'ti',nu:20,nv:60});
tube([[1195,1332,-92,24],[1212,1322,-92,40,38],[1240,1307,-92,46,42],[1370,1232,-92,46,42]],{mat:'ti',nu:32,nv:24});
tube([[1364,1236,-92,48,44],[1398,1216,-92,42,38],[1410,1209,-92,30,28]],{mat:'cast',nu:32,nv:10});tube([[1400,1215,-92,19],[1417,1205,-92,19]],{mat:'black',nu:20});
/* basculante, amortiguador */
sheet([[1040,1468],[1100,1470],[1300,1520],[1440,1556],[1486,1568]],[[1040,1512],[1100,1524],[1300,1572],[1440,1604],[1486,1604]],()=>104,{mat:'alu',nu:30,nv:6,th:26});
ext([[1040,1470],[1130,1476],[1150,1534],[1040,1514]],-90,90,'alu',{bevel:8});
cyl(1460,1583,13,-116,116,'steel');cyl(1460,1583,20,104,114,'dark',{both:true,seg:6});ext([[1420,1562],[1486,1570],[1486,1600],[1420,1596]],100,109,'dark',{both:true,bevel:3});
{const P=[];for(let i=0;i<=110;i++){const t=i/110,a=t*TAU*7;P.push([1075-t*20+cos(a)*30,1290+t*170,sin(a)*30,6]);}tube(P,{mat:'red',nu:7,nv:220});rod([1078,1270,0],[1052,1480,0],14,'steel',{nu:14});}
ext([[1318,1628],[1400,1612],[1412,1668],[1380,1676],[1335,1662]],66,90,'alu',{bevel:4,holes:[[[1335,1634],[1390,1624],[1396,1650],[1345,1652]]]});
rod([1060,1360,60],[1290,1190,60],10,'black',{both:true});rod([1060,1380,60],[1180,1340,60],9,'black',{both:true});
tube([[1150,1390,50,8],[1178,1430,56,8],[1190,1490,60,8]],{mat:'black'});
/* estriberas, palancas */
ext([[928,1440],[992,1440],[988,1456],[934,1456]],112,218,'dark',{both:true,bevel:3});
for(let i=0;i<9;i++)ext([[932,1432],[988,1432],[988,1442],[932,1442]],118+i*11,122+i*11,'cast',{both:true,bevel:1});
ext([[960,1445],[1030,1440],[1030,1475],[975,1470]],70,118,'dark',{both:true,bevel:6});
tube([[985,1520,78,7],[930,1532,92,7],[895,1522,104,7]],{mat:'alu'});ball(894,1521,108,11,8,14,'rubber');
tube([[1000,1500,-88,8],[930,1520,-104,8],[870,1500,-120,8]],{mat:'alu'});ext([[850,1488],[885,1488],[885,1502],[850,1502]],-150,-112,'dark',{bevel:3});

/* ================= PILOTO ================= */
/* pliegues de tela */
const hash=(x,y,z)=>{const s=sin(x*127.1+y*311.7+z*74.7)*43758.5453;return s-Math.floor(s);};
const noise=(x,y,z)=>{const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),q=a=>a*a*(3-2*a),u=q(x-X),v=q(y-Y),w=q(z-Z),L=(a,b,t)=>a+(b-a)*t;
  const f=k=>L(L(hash(X,Y,Z+k),hash(X+1,Y,Z+k),u),L(hash(X,Y+1,Z+k),hash(X+1,Y+1,Z+k),u),v);return L(f(0),f(1),w)*2-1;};
/* crestas irregulares y alargadas, inclinadas según el lado */
const wave=(t,v,f,s)=>{const c=cos(t),q=sin(t),y=v*f*.3+.8*sin(t+s),n=noise(c*1.1+s*7,q*1.1+3,y+.5*noise(c*2,q*2+s,v*f*.3)),m=noise(c*2.2+11,q*2.2+s*5,y*1.9);
  return (1-min(1,abs(n)*1.5))**2*1.5-.4+.45*((1-min(1,abs(m)*1.6))**2-.3);};
const bump=(v,c,w)=>Math.exp(-(((v-c)/w)**2));
const armR=[[905,374,86,42],[906,382,120,50],[902,412,156,52],[892,455,186,50],[872,515,215,48],[842,585,240,43],[810,652,257,37],[782,704,266,32],[770,726,268,30]];
const legR=[[860,630,1001,596,0,112],[859,642,1005,608,0,117],[857,664,1016,636,0,120],[856,700,1033,684,0,127],[856,745,1031,738,12,127],[857,788,1019,792,60,91],[860,826,1008,834,85,70],[862,862,1001,870,96,68],[865,930,996,944,110,65],[867,985,985,1000,121,62],[880,1035,988,1046,128,60],[904,1080,1014,1080,133,57],[926,1118,1040,1108,137,52],[946,1165,1052,1150,139,46]];
const torR=[[826,306,908,254,0,50],[821,322,920,262,0,60],[812,342,938,276,0,86],[803,366,958,300,0,112],[794,402,978,340,0,130],[788,450,993,398,0,136],[789,500,998,460,0,134],[800,552,1001,525,0,127],[822,596,1003,570,0,124],[846,622,1006,592,0,122],[858,636,1002,602,0,114]];
const legF=(t,v)=>wave(t,v,34,1.3)*(1+3.4*bump(v,.76,.07)+3*bump(v,.93,.05)+1.5*bump(v,.36,.08))*smooth(.09,.16,v);
const S={
 arm:tubeSurf(armR,{u0:.75,fold:(t,v)=>wave(t,v,32,.4)*(.8+2.8*bump(v,.55,.14)+2.6*bump(v,.9,.08)+1.2*bump(v,.25,.1))*smooth(.02,.2,v)*smooth(1,.96,v)}),
 /* cada pernera sube hasta la cintura; las dos mitades se unen en z=0 */
 leg:(f=>(u,v,s)=>{const p=f(u,v,s);if(p.z<-6*K)p.z=-6*K;return p;})(ringSurf(legR,{u0:.75,n:2.2,fold:legF})),
 tor:ringSurf(torR,{u0:.5,n:2.35,fold:(t,v)=>wave(t,v,20,2.2)*(.4+2.2*bump(v,.86,.1)+.5*bump(v,.5,.2))*smooth(.06,.3,v)*smooth(1,.95,v)+5*bump(v,.9,.05)})
};
/* versiones lisas (sin pliegues) para calcar los gráficos */
S.armA=tubeSurf(armR,{u0:.75});S.torA=ringSurf(torR,{u0:.5,n:2.35});S.legA=(f=>(u,v,s)=>{const p=f(u,v,s);if(p.z<-6*K)p.z=-6*K;return p;})(ringSurf(legR,{u0:.75,n:2.2}));
/* distancias aproximadas para fundir hombro y cadera en una sola superficie */
const capsule=R=>{const q=R.map(r=>[V(r[0],r[1],r[2]),r[3]*K]);return p=>{const z=abs(p.z);let d=9;for(let i=0;i<q.length-1;i++){const[a,ra]=q[i],[b,rb]=q[i+1],abx=b.x-a.x,aby=b.y-a.y,abz=b.z-a.z,t=clamp(((p.x-a.x)*abx+(p.y-a.y)*aby+(z-a.z)*abz)/(abx*abx+aby*aby+abz*abz),0,1);d=min(d,Math.hypot(p.x-a.x-abx*t,p.y-a.y-aby*t,z-a.z-abz*t)-ra-(rb-ra)*t);}return d;};};
const ringD=R=>{const q=R.map(r=>{const c=V((r[0]+r[2])/2,(r[1]+r[3])/2,r[4]),f=V(r[0],r[1],r[4]).sub(c),a=f.length();return{c,f:f.normalize(),a,b:r[5]*K};});return p=>{const z=q[3].c.z>.01?abs(p.z):p.z;let best=9,D=9;for(let i=0;i<q.length-1;i++){const A=q[i],B=q[i+1];for(let k=0;k<4;k++){const t=k/4,cx=A.c.x+(B.c.x-A.c.x)*t,cy=A.c.y+(B.c.y-A.c.y)*t,cz=A.c.z+(B.c.z-A.c.z)*t,fx=A.f.x+(B.f.x-A.f.x)*t,fy=A.f.y+(B.f.y-A.f.y)*t,a=A.a+(B.a-A.a)*t,b=A.b+(B.b-A.b)*t,dx=p.x-cx,dy=p.y-cy,s=dx*fx+dy*fy,h=abs(dy*fx-dx*fy);if(h<best){best=h;D=Math.hypot((Math.hypot(s/a,(z-cz)/b)-1)*min(a,b),0)*Math.sign(Math.hypot(s/a,(z-cz)/b)-1);D=Math.sign(D)*Math.hypot(D,max(0,h-.04));}}}return D;};};
const dArm=capsule(armR),dTor=ringD(torR);

/* --- camisa: torso --- */
{const a=Art(S.torA,2048,2048,WH);
 for(const s of[1,-1]){const m=P=>P.map(([x,y])=>[365+s*(x-365),y]),b=P=>P.map(([x,y])=>[338-s*(x-338),y]);/* de espaldas, izquierda y derecha se invierten */
  const fr=m([[490,400],[496,440],[494,475],[501,515],[488,555],[477,590],[474,618]]),bk=b([[486,388],[480,430],[478,462],[462,500],[444,535],[444,565],[448,592]]);
  a.band(GR,['F',m([[490,400],[494,440],[486,490],[492,520],[472,570],[462,600],[460,618]])],['B',b([[484,388],[476,430],[466,460],[444,495],[426,535],[436,570],[440,592]])]);
  a.band(BK,['F',fr],['B',bk]);
  a.poly('F',BK,m([[432,300],[448,298],[520,330],[540,420],[540,480],[495,480],[486,440],[492,400],[484,360],[462,322]]));
  a.poly('B',BK,b([[430,286],[470,310],[492,360],[500,430],[500,480],[474,480],[478,440],[486,390],[474,340],[448,306]]));
  a.line('F','#f4f4f4',fr,7);a.line('B','#f4f4f4',bk,7);
  a.line('F',SEAM,m([[428,298],[456,322],[478,360],[486,400],[480,440]]),3);
  a.line('B','#f4f4f4',b([[424,284],[452,306],[476,340],[488,390]]),6);}
 a.line('B',SEAM,[[236,306],[300,300],[376,300],[442,306]],3);
 /* emblema */
 const hex=[[288,384],[448,384],[462,392],[490,436],[472,474],[450,486],[284,486],[262,474],[242,436],[272,392]];
 a.poly('F',BK,hex);a.line('F','#f4f4f4',[[262,452],[288,474],[446,474],[472,452]],5);
 a.logo('F','#f6f6f6',[268,455],[186,0],[0,-50]);
 /* cuello */
 a.poly('uv','#dcdcde',[[0,0],[1,0],[1,.045],[0,.045]]);a.poly('uv',SEAM,[[0,.045],[1,.045],[1,.05],[0,.05]]);
 a.poly('uv',SEAM,[[0,.952],[1,.952],[1,.956],[0,.956]]);
 M.tor=cloth(a);skin(S.tor,150,150,{mat:'tor',blend:dArm,k:.2,cap:true});}
/* --- mangas --- */
{const a=Art(S.armA,1024,2048,WH);
 /* interior/axila negro como en la espalda */
 a.poly('B',BK,[[198,300],[150,320],[96,380],[136,474],[196,476],[210,400]]);
 a.poly('F',BK,[[470,300],[520,318],[548,370],[512,420],[508,470],[480,480]]);
 a.poly('L',BK,[[900,300],[930,320],[944,360],[944,420],[926,452],[880,486],[836,522],[846,488],[888,452],[912,410],[908,350]]);
 a.poly('L',BK,[[912,486],[884,522],[846,534],[812,562],[828,530],[870,512]]);
 a.poly('L',BK,[[832,330],[848,322],[846,366],[856,420],[838,396]]);
 a.line('L','#f6f6f6',[[908,340],[910,408],[886,450],[842,488]],9);
 a.line('L','#f6f6f6',[[838,526],[882,490],[924,458]],7);
 a.poly('F',BK,[[512,322],[546,350],[570,440],[618,486],[638,540],[640,572],[608,528],[552,482],[534,420],[506,350]]);
 a.line('F','#f6f6f6',[[504,345],[528,415],[548,484],[604,530],[636,576]],8);
 a.poly('F',BK,[[646,628],[628,664],[608,690],[614,708],[640,690],[656,664]]);
 a.poly('B',BK,[[66,640],[74,662],[98,706],[84,732],[62,690]]);
 a.poly('L',BK,[[802,594],[792,640],[818,668],[806,704],[794,676],[778,640]]);a.poly('L',BK,[[782,640],[760,676],[746,700],[756,700],[778,668]]);
 a.poly('uv','#dfdfe1',[[0,.955],[1,.955],[1,1],[0,1]]);a.poly('uv',SEAM,[[0,.95],[1,.95],[1,.956],[0,.956]]);
 M.arm=cloth(a);skin(S.arm,72,170,{mat:'arm',both:true,blend:dTor,k:.2,cap:true});}
/* --- pantalón --- */
for(const flip of[false,true]){const a=Art(S.legA,2048,2048,WH);
 a.poly('F',GR,[[470,648],[486,648],[494,700],[490,770],[472,740]]);
 a.poly('B',BK,[[222,632],[214,690],[196,740],[182,790],[172,850],[160,850],[160,632]]);
 a.line('B',SEAM,[[338,668],[288,668],[250,690],[222,730]],4);a.line('F',SEAM,[[466,660],[450,700],[430,740],[380,764]],4);
 a.line('F',SEAM,[[366,656],[367,752]],4);
 a.poly('uv',SEAM,[[0,.058],[1,.058],[1,.062],[0,.062]]);
 /* entrepierna */
 a.poly('F','#141517',[[360,762],[392,762],[404,800],[412,860],[410,940],[360,940]]);
 /* panel exterior con DMX */
 a.poly('L',GR,[[925,664],[878,780],[866,800],[862,860],[880,880],[900,760]]);
 a.poly('L',BK,[[968,626],[1008,690],[1004,712],[1010,742],[984,772],[876,876],[866,838],[916,716],[940,668]]);
 a.poly('L',GR,[[960,802],[888,890],[868,936],[866,900],[900,850]]);
 a.poly('L',BK,[[1010,776],[984,812],[930,922],[908,960],[864,962],[876,930],[900,880]]);
 a.line('L','#f6f6f6',[[1012,752],[984,786],[940,836],[880,894]],9);
 a.logo('L','#f6f6f6',flip?[893,836]:[893,836],[84,-160],[-28,-36],flip);
 /* bajo de la pierna y cara interior */
 a.poly('L',BK,[[1000,976],[978,990],[980,1024],[944,1086],[936,1130],[960,1180],[1080,1180],[1040,1080],[1004,1022]]);
 a.poly('uv',BK,[[0,.33],[.09,.35],[.12,.5],[.08,.6],[.12,.75],[.1,1],[0,1]]);a.poly('uv',BK,[[1,.36],[.95,.38],[.9,.52],[.93,.65],[.88,.8],[.86,1],[1,1]]);
 a.line('F',SEAM,[[404,945],[470,960],[538,945]],4);a.line('F',SEAM,[[410,1060],[480,1075],[546,1060]],3);
 a.line('L',SEAM,[[866,962],[930,968],[985,980]],4);a.line('L',SEAM,[[986,790],[980,880],[966,970]],3);
 const k=flip?'legR':'legL';M[k]=cloth(a);skin(S.leg,110,200,{mat:k,mirror:flip,cap:true});}
/* --- botas --- */
loft([[930,1116,1056,1074,143,55],[934,1128,1060,1092,144,57],[944,1180,1074,1160,146,57],[958,1230,1088,1218,148,54],[978,1290,1106,1276,151,50],[984,1335,1130,1320,155,49],[990,1385,1140,1375,159,46]],{mat:'boot',both:true,n:2.5,nu:44,nv:50,fold:(t,v)=>3*bump(v,.68,.03)-3*bump(v,.74,.03)+3*bump(v,.8,.03)-2.5*bump(v,.22,.012)-2.5*bump(v,.5,.012)});
loft([[1144,1350,1146,1376,158,26],[1120,1322,1132,1392,158,42],[1070,1306,1076,1404,160,46],[1010,1326,1014,1418,164,50],[966,1362,966,1428,168,52],[934,1390,934,1432,170,46],[917,1410,918,1430,171,26]],{mat:'boot',both:true,n:2.4,nu:36,nv:36});
loft([[1148,1374,1148,1388,158,30],[1124,1384,1126,1400,158,47],[1070,1396,1072,1412,160,50],[1010,1410,1012,1428,164,55],[960,1420,962,1438,168,57],[930,1424,932,1440,170,50],[912,1424,914,1438,171,30]],{mat:'sole',both:true,n:3.4,nu:30,nv:30});
/* protector de espinilla y tiras con hebilla */
for(const s of[1,-1]){
 sheetShin(s);
 for(const[x,y,z,w]of[[1018,1140,203,60],[1032,1216,204,58],[1034,1330,206,56]]){
  const c=.95,d=.31,q=(a,b)=>[x+a*c-b*d,y+a*d+b*c],Z=z-6,Zs=s>0?[Z-9,Z]:[-Z,-Z+9];
  ext([q(-w-10,-14),q(w-12,-14),q(w-12,14),q(-w-10,14)],...Zs,'black',{bevel:4});
  const o=[q(-24,-15),q(20,-15),q(30,-7),q(30,7),q(20,15),q(-24,15),q(-32,6),q(-32,-6)],h=[q(-18,-6),q(16,-6),q(20,0),q(16,6),q(-18,6)];
  ext(o,...(s>0?[Z-1,Z+7]:[-Z-7,-Z+1]),'white',{bevel:2.5,holes:[h]});ext([q(-52,-10),q(-34,-10),q(-34,10),q(-52,10)],...(s>0?[Z-2,Z+5]:[-Z-5,-Z+2]),'white',{bevel:2});}}
function sheetShin(s){const f=ringSurf([[924,1122,1056,1092,144,60],[936,1180,1074,1160,146,61],[950,1230,1088,1218,148,58],[970,1284,1106,1272,151,54]],{n:2.5}),rows=[];for(let j=-1;j<=15;j++){const r=[];for(let i=-1;i<=17;i++){const e=i<0||i>16||j<0||j>14,u=(clamp(i/16,0,1)-.5)*.42,p=f((u+1)%1,clamp(j/14,0,1),e?.9:1);p.z*=s;r.push(p);}rows.push(r);}grid(rows,{wrap:false,mat:'gloss',out:new THREE.Vector3(-1,0,0)});}

/* --- guantes --- */
for(const both of[true]){
 tube([[774,718,268,33],[764,742,268,33],[757,756,268,32]],{mat:'glove',both,nu:24,nv:8});
 loft([[738,742,782,756,268,29],[722,764,776,778,267,38],[714,784,772,796,266,43],[716,800,768,812,266,42]],{mat:'glove',both,n:2.6,nu:28,nv:18});
 for(let i=0;i<4;i++){const z=236+i*20,P=[];for(let k=0;k<=8;k++){const a=-2.5-k/8*3.3,r=29-(k>5?2:0);P.push([744+cos(a)*r*1.05,808+sin(a)*r,z+(k/8)*3,11.5-(k/8)*1.5]);}tube(P,{mat:'glove',both,nu:12,nv:24});ball(719,790,z,11,11,10,'glove',both);}
 tube([[758,770,232,13],[748,800,222,13],[738,824,222,12],[722,834,230,11]],{mat:'glove',both,nu:12});
 tube([[752,744,302,2.6],[728,762,296,2.6],[722,778,282,2.6],[712,788,286,2.6]],{mat:'white',both,nu:6});tube([[728,764,296,2.6],[734,770,276,2.6],[720,776,256,2.6]],{mat:'white',both,nu:6});}
/* --- cuello --- */
tube([[876,215,0,40,42],[872,262,0,41,44],[868,310,0,50,50]],{mat:'skin',nu:26,nv:10});

/* --- casco: perfil de costado en polares, ancho por superelipse --- */
{const C=[832,172],prof=[[932,172],[930,140],[922,112],[906,86],[880,70],[840,64],[800,70],[768,88],[748,112],[742,136],[738,160],[734,190],[722,216],[718,240],[726,274],[738,300],[754,310],[782,298],[816,272],[846,250],[880,236],[908,226],[926,204]];
 const pol=prof.map(([x,y])=>[Math.atan2(-(y-C[1]),x-C[0]),Math.hypot(x-C[0],y-C[1])]).map(([a,r])=>[a<-1e-6?a+TAU:a,r]);pol.push([TAU,pol[0][1]]);
 const f=track(pol,(a,b)=>b[0]-a[0]);const rad=a=>{let i=0;while(i<pol.length-2&&a>pol[i+1][0])i++;const p=pol[(i-1+pol.length)%pol.length],A=pol[i],B=pol[i+1],q=pol[i+2]||[TAU+pol[1][0],pol[1][1]],h=B[0]-A[0],s=(a-A[0])/h,pa=i?p[0]:pol[pol.length-2][0]-TAU,pr=i?p[1]:pol[pol.length-2][1],m0=(B[1]-pr)/(B[0]-pa)*h,m1=(q[1]-A[1])/(q[0]-A[0])*h,s2=s*s,s3=s2*s;return(2*s3-3*s2+1)*A[1]+(s3-2*s2+s)*m0+(3*s2-2*s3)*B[1]+(s3-s2)*m1;};
 const wid=a=>{const x=cos(a),y=sin(a);return 98;};
 /* u: ángulo sagital; v: de lado derecho (0) a izquierdo (1) */
 const pt=(u,v,ins=0)=>{const a=TAU*((u%1+1)%1),b=(v-.5)*PI,ch=smooth(3.7,4.1,a)*smooth(5.2,4.6,a),n=2.25-.35*ch,c=abs(cos(b))**(2/n),r=rad(a)-ins;return V(C[0]+cos(a)*r*c,C[1]-sin(a)*r*c,Math.sign(v-.5)*(98-ins)*abs(sin(b))**(2/2.25));};
 /* máscara de la ventana ocular en vista frontal */
 const port=(p)=>{if(p.x>V(812,0).x)return 0;const z=abs(p.z/K),y=1868-p.y/K,top=134+z*z*.0012,bot=226-20*Math.exp(-((z/16)**2))-smooth(48,88,z)*34;return smooth(0,7,y-top)*smooth(-3,9,bot-y)*smooth(91,83,z);};
 const w=1536,h=768,cv=document.createElement('canvas');cv.width=w;cv.height=h;const im=cv.getContext('2d').createImageData(w,h);
 /* gráficos definidos en la vista de costado (simétricos) */
 const inside=(P,x,y)=>{let k=false;for(let i=0,j=P.length-1;i<P.length;j=i++)if((P[i][1]>y)!==(P[j][1]>y)&&x<(P[j][0]-P[i][0])*(y-P[i][1])/(P[j][1]-P[i][1])+P[i][0])k=!k;return k;};
 const red=[215,14,20],blk=[16,17,19],wht=[235,235,236];
 const shapes=[[red,[[820,150],[850,156],[806,214],[792,262],[768,300],[742,312],[758,262],[790,216],[806,180]]],[wht,[[850,150],[858,152],[826,206],[806,262],[784,290],[776,298],[796,262],[816,206]]],
  [wht,[[905,180],[852,200],[806,250],[812,236],[848,192]]],
  [red,[[800,120],[770,116],[738,128],[738,140],[800,138]]],[wht,[[854,72],[806,92],[812,96],[858,78]]],[red,[[856,78],[880,72],[850,96],[812,104]]]];
 const strap=(x,y)=>{const m=y-(152-(x-800)*.42);return x>800&&m>-21&&m<15?(m<-17||m>11?1:2):0;};
 const inv=1/K,glyph=(s,t)=>DMX.some(L=>inside(L,s-t*.2,t));
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const p=pt((i+.5)/w,(j+.5)/h),x=p.x*inv+900,y=1868-p.y*inv,z=p.z*inv,az=abs(z);let c=blk;
  for(const[col,P]of shapes)if(az>14&&inside(P,x,y)&&!(x>900&&az<30&&col===wht))c=col;
  if(x<800&&y>226&&az>22+(y-226)*.05&&az<62-(y-226)*.35)c=red;if(x<790&&y>232&&az>64-(y-226)*.35&&az<70-(y-226)*.35)c=wht;
  if(x<760&&y>236&&y<292&&az<17-(y-236)*.12)c=[6,6,7];
  if(x>860&&az<78&&y>170+(az/78)**2*16&&y<200+(az/78)**2*6)c=red;
  const s=strap(x,y);if(s){c=blk;if(s===2&&x>815&&x<922&&az>20){const L=z>0?(x-822)/92:(914-x)/92,m=(152-(x-800)*.42+10-y)/22;c=wht;if(L>0&&L<1&&glyph(L*3.7,m))c=blk;}else if(s===2)c=[24,25,27];}
  if(port(p)>.3)c=[7,7,8];const q=((j*w)+i)*4;im.data[q]=c[0];im.data[q+1]=c[1];im.data[q+2]=c[2];im.data[q+3]=255;}
 cv.getContext('2d').putImageData(im,0,0);const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.generateMipmaps=true;
 M.helmet=new THREE.MeshPhysicalMaterial({map:t,roughness:.3,clearcoat:.9,clearcoatRoughness:.08});
 const nu=220,nv=130,rows=[];for(let j=0;j<=nv;j++){const r=[];for(let i=0;i<=nu;i++){let p=pt(i/nu,j/nv);const d=port(p);if(d)p=pt(i/nu,j/nv,20*d);
   const x=p.x*inv+900,y=1868-p.y*inv,z=abs(p.z*inv);{const m=y-(152-(x-800)*.42),e=smooth(-24,-19,m)*smooth(18,13,m)*smooth(796,806,x)*(1-d);p.add(p.clone().sub(V(C[0],C[1],0)).normalize().multiplyScalar(3.5*K*e));}
   if(x<760&&y>236&&y<292&&z<17-(y-236)*.12)p.x+=8*K;p.uv=[i/nu,j/nv];r.push(p);}rows.push(r);}
 grid(rows,{mat:'helmet',out:null});
 /* gafas: marco y lente siguen la curva del casco */
 const gog=(W,y0,y1,nose,off,mat,edge)=>{const rows=[];for(let j=-1;j<=17;j++){const r=[];for(let i=-1;i<=41;i++){const e=i<0||i>40||j<0||j>16,u=clamp(i/40,0,1)*2-1,v=clamp(j/16,0,1),cu=1-abs(u)**5*.38,ym=(y0+y1)/2,z=u*W,yb=y1-nose*Math.exp(-((z/15)**2)),y=ym+((v<.5?y0-ym:yb-ym)*abs(v*2-1))*cu;
   r.push(V(745+off+(z*z)*.0060+(y-160)*-.10+(e?edge:0),y,z));}rows.push(r);}grid(rows,{wrap:false,mat,out:new THREE.Vector3(-1,0,0)});};
 gog(84,138,224,20,2,'black',20);gog(71,150,211,20,-3,'lens',5);
 /* visera */
 const T=[[642,134,46,6],[660,124,74,16],[700,113,90,26],[750,100,96,34],[800,84,92,36],[850,70,70,22],[872,67,46,8]],g=track(T,(a,b)=>b[0]-a[0]),top=[];
 for(let j=0;j<=34;j++){const[x,y,W,dr]=g(j/34),r=[];for(let i=-1;i<=33;i++){const u=clamp(i/32,0,1)*2-1,e=i<0||i>32,s=j/34;r.push(V(x+10*u*u*(1-s),y+dr*abs(u)**2.2-6*smooth(.12,.3,abs(u))*smooth(.62,.4,abs(u))*sin(s*PI)+(e?6:0),u*W));}top.push(r);}
 grid([top[0].map(p=>p.clone().add(new THREE.Vector3(.006,-.008,0))),...top],{wrap:false,mat:'red',out:new THREE.Vector3(0,1,0)});
 for(let k=0;k<2;k++)ball(796,112,k?-93:93,8,8,5,'dark');
 ext([[846,60],[880,62],[872,74],[850,72]],-22,22,'black',{bevel:4});
 /* rejilla de la mentonera */
 for(let i=0;i<4;i++)rod([724+i*3,246+i*11,-13+i],[724+i*3,246+i*11,13-i],2.2,'dark',{nu:6});
}

/* ---------- unir por material ---------- */
let tris=0;
for(const k in bins){const L=bins[k];let nv=0,ni=0;for(const g of L){nv+=g.attributes.position.count;ni+=g.index?g.index.count:g.attributes.position.count;}
  const P=new Float32Array(nv*3),N=new Float32Array(nv*3),U=new Float32Array(nv*2),I=new Uint32Array(ni);let a=0,b=0;
  for(const g of L){const c=g.attributes.position.count;P.set(g.attributes.position.array,a*3);N.set(g.attributes.normal.array,a*3);U.set(g.attributes.uv.array,a*2);
    if(g.index){const x=g.index.array;for(let i=0;i<x.length;i++)I[b++]=x[i]+a;}else for(let i=0;i<c;i++)I[b++]=i+a;a+=c;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('uv',new THREE.BufferAttribute(U,2));g.setIndex(new THREE.BufferAttribute(I,1));
  const m=new THREE.Mesh(g,M[k]);m.name=k;m.castShadow=m.receiveShadow=true;root.add(m);tris+=ni/3;}
root.userData.tris=tris;return root;
}
