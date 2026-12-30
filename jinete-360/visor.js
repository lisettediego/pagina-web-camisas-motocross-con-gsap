/* Visor: giro continuo con el dedo, inercia, zoom y vistas rápidas. */
{
const $=i=>document.getElementById(i),cv=$('gl'),dial=$('dial'),load=$('load');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const start=()=>{
  if(typeof THREE==='undefined'){load.textContent='No se pudo cargar el 3D. Revisa tu conexión y vuelve a abrir la página.';return;}
  let R;try{R=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});}catch(e){load.textContent='Este navegador no permite gráficos 3D (WebGL).';return;}
  R.setPixelRatio(Math.min(devicePixelRatio||1,2));R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(20,1,1,100);

  /* estudio: paredes claras y paneles de luz para los reflejos */
  {const s=new THREE.Scene(),box=(w,h,d,x,y,z,c,i)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(i),side:THREE.DoubleSide}));m.position.set(x,y,z);s.add(m);};
   box(40,24,40,0,6,0,0xffffff,.33);box(16,.2,10,0,15,2,0xffffff,3.2);box(.2,12,7,-15,6,6,0xffffff,2.6);box(.2,12,5,15,7,3,0xffffff,1.7);box(8,7,.2,2,8,17,0xffffff,1.1);box(40,.2,40,0,-5,0,0x8a8c90,.35);
   const p=new THREE.PMREMGenerator(R);scene.environment=p.fromScene(s,.03).texture;p.dispose();}
  const sun=new THREE.DirectionalLight(0xfffaf4,1.35);sun.position.set(-4,14,6);sun.target.position.set(0,2.6,0);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.018;sun.shadow.radius=9;
  Object.assign(sun.shadow.camera,{left:-4.6,right:4.6,top:4.6,bottom:-4.6,near:2,far:26});scene.add(sun,sun.target);

  const rig=new THREE.Group();scene.add(rig);rig.add(crearModelo(THREE));
  /* sombra de suelo: la del sol y una de contacto bajo las ruedas */
  const fl=new THREE.Mesh(new THREE.PlaneGeometry(30,30),new THREE.ShadowMaterial({opacity:.13}));fl.rotation.x=-Math.PI/2;fl.receiveShadow=true;scene.add(fl);
  {const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,2,64,64,64);g.addColorStop(0,'rgba(0,0,0,.62)');g.addColorStop(.35,'rgba(0,0,0,.26)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,128,128);
   const t=new THREE.CanvasTexture(c),add=(w,h,X,o)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,opacity:o}));m.rotation.x=-Math.PI/2;m.position.set(X,.004,0);rig.add(m);};
   add(1.9,.95,-1.89,1);add(2,1.05,1.87,1);add(7.2,2.8,0,.55);}

  /* a = ángulo en grados: 0 frente, 90 costado izquierdo, 180 espalda. No tiene tope. */
  let a=48,tilt=6,vel=0,zoom=1,goal=null,drag=null,idle=0,touched=false,dirty=true,W=1,H=1,last=performance.now();
  const size=()=>{W=innerWidth;H=innerHeight;R.setSize(W,H,false);cam.aspect=W/H;const d=Math.min(devicePixelRatio||1,2);dial.width=dial.clientWidth*d;dial.height=dial.clientHeight*d;dirty=true;};
  addEventListener('resize',size);
  const wake=()=>{dirty=true;if(!touched){touched=true;$('hint').style.opacity=0;}idle=performance.now()+6000;};

  const pts=new Map();let pinch=0;
  cv.addEventListener('pointerdown',e=>{pts.set(e.pointerId,[e.clientX,e.clientY]);cv.setPointerCapture(e.pointerId);cv.classList.add('on');vel=0;goal=null;drag={x:e.clientX,y:e.clientY,t:performance.now()};pinch=0;});
  cv.addEventListener('pointermove',e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,[e.clientX,e.clientY]);wake();
    if(pts.size>1){const[p,q]=[...pts.values()],d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(pinch)zoom=Math.min(3,Math.max(1,zoom*d/pinch));pinch=d;return;}
    const now=performance.now(),k=230/Math.max(320,Math.min(W,900)),dx=(e.clientX-drag.x)*k,dt=Math.max(1,now-drag.t);
    a-=dx;tilt=Math.min(38,Math.max(-2,tilt+(e.clientY-drag.y)*.12));vel=vel*.6-dx/dt*1000*.4;drag={x:e.clientX,y:e.clientY,t:now};});
  const up=e=>{pts.delete(e.pointerId);pinch=0;if(pts.size){const p=[...pts.values()][0];drag={x:p[0],y:p[1],t:performance.now()};vel=0;return;}
    cv.classList.remove('on');if(drag&&performance.now()-drag.t>90)vel=0;drag=null;idle=performance.now()+6000;};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  cv.addEventListener('wheel',e=>{e.preventDefault();wake();if(Math.abs(e.deltaX)>Math.abs(e.deltaY)){goal=null;a+=e.deltaX*.25;}else zoom=Math.min(3,Math.max(1,zoom*Math.exp(-e.deltaY*.0015)));},{passive:false});
  cv.addEventListener('keydown',e=>{const s={ArrowLeft:[8,0],ArrowRight:[-8,0],ArrowUp:[0,4],ArrowDown:[0,-4]}[e.key];if(s){e.preventDefault();wake();goal=null;a+=s[0];tilt=Math.min(38,Math.max(-2,tilt+s[1]));}
    if(e.key==='+')zoom=Math.min(3,zoom*1.15),wake();if(e.key==='-')zoom=Math.max(1,zoom/1.15),wake();});
  const near=t=>a+((t-a)%360+540)%360-180,btn=[...document.querySelectorAll('nav button')];
  for(const b of btn)b.onclick=()=>{wake();vel=0;goal=near(+b.dataset.a);};
  let dd=null;dial.onpointerdown=e=>{dial.setPointerCapture(e.pointerId);dd=e.clientX;goal=null;vel=0;};dial.onpointermove=e=>{if(dd===null)return;wake();a-=(e.clientX-dd)*180/dial.clientWidth;dd=e.clientX;};dial.onpointerup=dial.onpointercancel=()=>{dd=null;};

  const ruler=()=>{const c=dial.getContext('2d'),w=dial.width,h=dial.height,d=h/44;c.clearRect(0,0,w,h);
    for(let g=Math.ceil((a-90)/6)*6;g<=a+90;g+=6){const x=w/2+(g-a)/180*w,big=((g%90)+90)%90===0,f=1-Math.abs(g-a)/90;c.fillStyle=`rgba(11,12,14,${.12+.7*f})`;c.fillRect(x-d*(big?1:.5),h/2-(big?11:6)*d,d*(big?2:1),(big?22:12)*d);}
    c.fillStyle='#d8101b';c.fillRect(w/2-1.5*d,h/2-15*d,3*d,30*d);};
  const draw=()=>{
    rig.rotation.y=(90-a)*Math.PI/180;
    /* encuadre: de costado la moto es más ancha, la cámara se acerca un poco de frente */
    const s=Math.abs(Math.sin(a*Math.PI/180)),wide=Math.max(4.1,3.1+3.1*s),tan=Math.tan(10*Math.PI/180),free=1-Math.min(.24,150/H);
    const dist=Math.max(6.7/(2*tan*free),wide/(2*tan*cam.aspect))/zoom+1.2,t=tilt*Math.PI/180,span=2*tan*dist;
    const cy=3.05-(1-free)*span*.36+(zoom-1)*.55;cam.position.set(0,cy+Math.sin(t)*dist,Math.cos(t)*dist);cam.lookAt(0,cy,0);cam.updateProjectionMatrix();R.render(scene,cam);ruler();
    const m=((a%360)+360)%360;for(const b of btn)b.setAttribute('aria-pressed',Math.abs(((m-b.dataset.a)+540)%360-180)<8);};
  const tick=now=>{requestAnimationFrame(tick);const dt=Math.max(0,Math.min(.05,(now-last)/1000));last=now;
    if(goal!==null){a+=(goal-a)*(reduce?1:1-Math.exp(-dt*6));if(Math.abs(goal-a)<.05){a=goal;goal=null;}dirty=true;}
    else if(!drag&&dd===null){if(Math.abs(vel)>.5){a+=vel*dt;vel*=Math.exp(-dt*2.6);dirty=true;}else if(!reduce&&now>idle){a+=dt*16;dirty=true;}}
    if(dirty){dirty=false;draw();}};
  size();draw();load.classList.add('off');requestAnimationFrame(tick);
  window.visor={get a(){return a;},set:(x,t=tilt,z=1)=>{a=x;tilt=t;zoom=z;vel=0;goal=null;idle=1e12;draw();}};
};
requestAnimationFrame(()=>setTimeout(start,30));
}
