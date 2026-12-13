/**
 * Play mode engine, ported from the approved demo (play-mode-demo.html,
 * vanilla three.js 0.170). The design is locked: logic and numbers are kept
 * as in the demo. Differences from the demo:
 *  - content (titles, text, tags, links) comes from src/content via `mount()`
 *  - the site sections are the real ones (intro, about, projects, experience,
 *    contact) and other pages map to their area
 *  - "All projects →", "Full experience →" and contact links work; leaving the game goes back to the
 *    page you were on
 *
 * Plain JS on purpose: it is a direct port of the demo script, which uses
 * short-circuit expressions (`a && b()`, `void el.offsetWidth`) as statements.
 */
/* eslint-disable @typescript-eslint/no-unused-expressions */
import * as THREE from "three";
import { createAudio, MUSIC, DEFAULT_MUSIC, PHASE, DEFAULT_PHASE } from "./audio.js";
import { PRESETS, PALS, DEF, loadSettings, saveSettings } from "./settings.js";

let mounted = false;
// Each copy of this module gets its own token. In development, live reload
// loads a new copy while the old one is still wired to the page; mixing the two
// scrambles the Settings panel, so a new copy reloads the page instead.
const TOKEN = {};
/** @type {any} */
let api = null;

/**
 * Wire up Play mode. Call once on the client after the markup from
 * <PlayMode> is in the page.
 * @param {{ content: any, navigate: (href: string) => void }} opts
 */
export function mount({ content, navigate }) {
  if (mounted) return api;
  if (window.__playGame && window.__playGame !== TOKEN) {
    location.reload();
    return { toggle: async () => {} };
  }
  window.__playGame = TOKEN;
  mounted = true;

const $ = (id) => document.getElementById(id);
const audio = createAudio();
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const FONT_DISPLAY = `${cssVar("--font-fraunces") || "Georgia"}, Georgia, serif`;
const FONT_BODY = `${cssVar("--font-dm-sans") || "system-ui"}, system-ui, sans-serif`;

/* ---------- settings ---------- */
// presets, palettes and defaults live in ./settings.js (the intro's settings card uses them too)
let S=loadSettings();
const save=()=>saveSettings(S);

/* ---------- content ---------- */
// Landmark positions are fixed by the world layout; text comes from src/content.
const C=content;
const proj=(slug)=>C.projects.find(p=>p.slug===slug)||{title:slug,summary:'',tags:[],href:'#'};
const P_KAISER=proj('kaiser-navigator'),P_JPL=proj('jpl-dsn-interface'),P_CANVAS=proj('canvas-wrapped'),P_MATE=proj('mate-rov');
const pz=(id,x,z,r,p,label)=>({id,x,z,r,sec:'work',kind:'Project',title:p.title,body:p.summary,tags:p.tags,more:p.href,label});
const sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
// Experience avenue: its own area north of Home. A thin path from now (south end) back into the past (north end),
// with the signs standing well off to the side so it stays easy to drive.
const RZ0=-40,RZ1=-96;
const roadX=z=>Math.sin(z*.07)*4,roadA=z=>Math.atan(.28*Math.cos(z*.07));
const MON='JanFebMarAprMayJunJulAugSepOctNovDec';
const endKey=d=>{const m=/([A-Z][a-z]{2})\w* (\d{4})\s*$/.exec(d);return m?+m[2]*12+MON.indexOf(m[1])/3:1e9};
const ROAD_Z=[-50,-63,-76,-89];
const EXP=[...C.experience].sort((a,b)=>endKey(b.dates)-endKey(a.dates)).slice(0,ROAD_Z.length).map((r,i)=>{const z=ROAD_Z[i],s=i%2?-1:1;
 // ky: the "E Read" prompt sits right on top of the floating emblem
 return{id:'exp'+i,x:roadX(z)+s*5.5,z,s,r:6,kx:0,ky:5.4,sec:'experience',kind:'Experience',title:r.title,body:`${r.org} · ${r.dates}`,list:r.points,more:'/experience',role:r}});
// Go Bears sign beside the SHIN letters (decoration only, not a stop)
const CAL={x:11.5,z:-7.5};
const Z=[
{id:'hero',x:0,z:-6,r:7,sec:'hero',kind:'Home',title:C.name,body:C.tagline},
{...pz('kaiser',25,10,5,P_KAISER,'Member Success Navigator'),kx:-1.7,ky:4}, // E prompt left of the pole, clear of the arms
pz('jpl',42,-13,6,P_JPL,'TTC Spacecraft Initiation'),
pz('canvas',46,18,5.5,P_CANVAS,'Canvas Wrapped'),
pz('mate',63,1,6.5,P_MATE,'MATE ROV'),
...EXP,
{id:'about',x:-39,z:14,r:6.5,sec:'about',kind:'About',title:'About',body:C.about,label:'About'},
{id:'contact',x:-39,z:-31,r:6.5,sec:'contact',kind:'Contact tower',title:'Contact',links:C.links,label:'Contact'}];
const SPAWN={hero:[0,3,Math.PI],work:[33,0,Math.PI/2],experience:[roadX(-41),-41,Math.PI],about:[-30,14,-Math.PI/2],contact:[-39,-19,Math.PI],yard:[0,18.5,Math.PI]};
const TRAVEL=[['Tutorial','yard'],['Home','hero'],['Projects','work'],['Experience','experience'],['About','about'],['Contact','contact']];

/* ---------- terrain ---------- */
const WORLD=124; // island radius the rover can reach
// fun features out in the wilds
const CRATERS=[[-77,-63,8],[-62,-81,6],[-94,-48,5],[-70,-42,4],[-87,-78,3.5]];
const DUNES={x:77,z:-63,r:32};
const HILL={x:-87,z:45,r:16,h:9};
// obstacle spots: bounce pads, a pile of pushable crates, a cone slalom, a garden of rock spires
const PADS=[[-30,52],[-39,58],[-29,64],[-41,48],[-34,71],[-24,58]];
const CRATES=[[40,-42],[-18,-24],[30,42]],SLALOM={x:14,z0:34,n:12,gap:4},SPIRE={x:-72,z:-10,r:13};
// mini tutorial playground just behind the start, facing the SHIN letters
const YARD={x:0,z:13},yard={};const YS=.5;
const DEMO_DELAY=2.5,DEMO_SPEED=.75; // tutorial bot: seconds to wait after entering, and playback speed
const RAMPS=[[56,56,0],[78,67,.9],[50,84,-.7],[87,42,2.2]];
function rampH(x,z){let h=0;for(const[rx,rz,a]of RAMPS){const dx=x-rx,dz=z-rz,u=dx*Math.sin(a)+dz*Math.cos(a),v=dx*Math.cos(a)-dz*Math.sin(a);
 if(u>-7&&u<0)h=Math.max(h,(u+7)/7*3*(1-sm(2.2,2.9,Math.abs(v))))}return h}
// gently rolling ground
const base=(x,z)=>Math.sin(x*.06)*Math.cos(z*.05)*1.5+Math.sin((x-z)*.04)*1.1+Math.sin(x*.13+z*.1)*.35;
function H(x,z){
 const r=Math.hypot(x,z);
 let h=base(x,z);
 let f=sm(9,16,r);
 // the Experience area is a broad, flat plain (no trench along the road)
 {const zc=Math.min(RZ0,Math.max(RZ1,z));f*=sm(10,24,Math.hypot(x-roadX(zc),z-zc))}
 for(const[rx,rz]of RAMPS)f*=sm(7,12,Math.hypot(x-rx,z-rz));
 f*=sm(12,22,Math.hypot(x+34,z-60));for(const[cx,cz]of CRATES)f*=sm(7,15,Math.hypot(x-cx,z-cz));
 {const zE=SLALOM.z0+SLALOM.n*SLALOM.gap;f*=1-(1-sm(7,16,Math.abs(x-SLALOM.x)))*sm(SLALOM.z0-14,SLALOM.z0-6,z)*sm(zE+12,zE+4,z)}
 h*=f;
 // landmarks sit on small level spots at the ground's own height (no pits)
 for(const c of Z){if(c.sec==='experience'||c.id==='hero')continue;const w=1-sm(4,11,Math.hypot(x-c.x,z-c.z));if(w>0)h+=(base(c.x,c.z)*sm(9,16,Math.hypot(c.x,c.z))-h)*w}
 if(h<-.4)h=-.4+(h+.4)*.2; // keep inland ground above the water
 {const d=Math.hypot(x-DUNES.x,z-DUNES.z),w=1-sm(DUNES.r*.55,DUNES.r,d);h+=w*(Math.sin((x*.6+z*.8)*.5)*1.4+1.2)}
 for(const[cx,cz,cr]of CRATERS){const q=Math.hypot(x-cx,z-cz)/cr;if(q<2){h+=(q<1?-2*(1-q*q):0)+1.3*Math.exp(-((q-1)**2)/.06)}}
 {const d=Math.hypot(x-HILL.x,z-HILL.z);h+=HILL.h*Math.exp(-(d*d)/(2*HILL.r*HILL.r))}
 h+=rampH(x,z);
 {const d=Math.hypot(x-YARD.x,z-YARD.z),w=1-sm(8,12,d);h+=(.4-h)*w}
 return h-sm(WORLD-6,WORLD+10,r)*9;
}
// named areas: the five site sections plus places to discover
const AREAS=[{id:'hero',n:'Home Square',x:0,z:-2,r:13,sec:'hero'},{id:'work',n:'Project District',x:44,z:3,r:27,sec:'work'},{id:'experience',n:'Experience Avenue',x:2,z:-68,r:32,sec:'experience'},
 {id:'about',n:'About Corner',x:-39,z:14,r:14,sec:'about'},{id:'contact',n:'Contact Tower',x:-39,z:-31,r:13,sec:'contact'},{id:'yard',n:'Tutorial Playground',x:0,z:13,r:7,sec:'yard'},
 {id:'craters',n:'Crater field',x:-76,z:-63,r:26},{id:'dunes',n:'Dune ridge',x:77,z:-63,r:30},{id:'hill',n:'Lookout hill',x:-87,z:45,r:24},{id:'ramps',n:'Ramp run',x:67,z:63,r:28},
 {id:'pads',n:'Bounce pads',x:-34,z:60,r:15},{id:'slalom',n:'Cone slalom',x:SLALOM.x,z:SLALOM.z0+22,r:18},{id:'spires',n:'Spire garden',x:SPIRE.x,z:SPIRE.z,r:18}];
function areaAt(x,z){let b=null,bd=1e9;for(const a of AREAS){const d=Math.hypot(x-a.x,z-a.z);if(d<a.r&&d<bd){bd=d;b=a}}return b}

/* ---------- game state ---------- */
let G=null,mode='site',busy=false;
const keys={};let joy={x:0,y:0},target=null,phaseBtn=false,insideT=0;const ghost=new Set();
const rov={x:0,z:3,h:Math.PI,v:0};
const stamps=new Set();let shown=null;
let curArea=null;
let near=null;

function initGame(){
 if(G)return G;
 const host=$('game');
 const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 host.prepend(renderer.domElement);renderer.domElement.tabIndex=0;renderer.domElement.setAttribute('aria-label','3D island');
 const scene=new THREE.Scene();
 const cam=new THREE.PerspectiveCamera(42,1,1,220);cam.layers.enable(1); // layer 1 = text, used for a mask so text gets a smaller color offset
 const grad=new THREE.DataTexture(new Uint8Array([70,150,255]),3,1,THREE.RedFormat);grad.minFilter=grad.magFilter=THREE.NearestFilter;grad.needsUpdate=true;
 const toon=()=>new THREE.MeshToonMaterial({gradientMap:grad});
 const M={light:toon(),acc:toon(),dark:toon(),mid:toon(),water:toon(),ink:toon(),ground:new THREE.MeshToonMaterial({gradientMap:grad,vertexColors:true}),glow:new THREE.MeshBasicMaterial()};
 scene.add(new THREE.AmbientLight(0xffffff,.55));
 const sun=new THREE.DirectionalLight(0xffffff,1.7);sun.position.set(-30,55,25);sun.castShadow=true;
 scene.add(sun.target);Object.assign(sun.shadow.camera,{left:-48,right:48,top:48,bottom:-48,near:1,far:160});sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sun.shadow.normalBias=.06;
 scene.add(sun);
 const mk=(geo,mat,p,parent)=>{const m=new THREE.Mesh(geo,mat);m.castShadow=m.receiveShadow=true;if(p)m.position.set(...p);(parent||scene).add(m);return m};
 const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d),cyl=(a,b,h,s=14)=>new THREE.CylinderGeometry(a,b,h,s);
 const colliders=[];const sprites=[];const anim={};

 // ground
 const gg=new THREE.PlaneGeometry(300,300,300,300);gg.rotateX(-Math.PI/2);
 const gp=gg.attributes.position;for(let i=0;i<gp.count;i++)gp.setY(i,H(gp.getX(i),gp.getZ(i)));
 gg.computeVertexNormals();gg.setAttribute('color',new THREE.BufferAttribute(new Float32Array(gp.count*3),3));
 const ground=mk(gg,M.ground);ground.castShadow=false;
 const water=mk(new THREE.PlaneGeometry(500,500).rotateX(-Math.PI/2),M.water,[0,-3.4,0]);water.castShadow=false;
 function paintGround(P){
  const cg=new THREE.Color(P.ground),cr=new THREE.Color(P.road),cp=new THREE.Color(P.pad),cl=new THREE.Color(P.light),c=new THREE.Color(),col=gg.attributes.color;
  for(let i=0;i<gp.count;i++){const x=gp.getX(i),z=gp.getZ(i),y=gp.getY(i);c.copy(cg);
   c.lerp(cl,sm(1,7,y)*.3+(1-sm(-3.6,-2.6,y))*.35);
   {const d=Math.hypot(x-DUNES.x,z-DUNES.z);c.lerp(cl,(1-sm(DUNES.r*.55,DUNES.r,d))*.22)}
   for(const[cx,cz,cr]of CRATERS){const q=Math.hypot(x-cx,z-cz)/cr;if(q<1)c.lerp(new THREE.Color(P.dark),(1-q)*.45)}
   if(rampH(x,z)>.05)c.lerp(cr,.8);
   if(z<RZ0+1&&z>RZ1-1)c.lerp(cr,(1-sm(1.9,2.7,Math.abs(x-roadX(z))))*sm(RZ0+1,RZ0-1,z)*sm(RZ1-1,RZ1+1,z));
   let pd=1-sm(8.5,10,Math.hypot(x,z));
   for(const q of Z){if(q.sec!=='experience'&&q.id!=='hero')pd=Math.max(pd,1-sm(3.6,4.8,Math.hypot(x-q.x,z-q.z)))}
   c.lerp(cp,pd);
   col.setXYZ(i,c.r,c.g,c.b)}
  col.needsUpdate=true}

 const redraw=[]; // canvases to repaint once the web fonts load
 // light warm wood, so the crates stand off the ground and the print offset shows on their edges
 const woodM=new THREE.MeshToonMaterial({gradientMap:grad,color:'#E2B47C'}),postM=new THREE.MeshToonMaterial({gradientMap:grad,color:'#A8723F'});
 // lettering for the Experience Avenue boards: name, role and dates
 const paintBoard=(cv,{head,sub,note})=>{const g=cv.getContext('2d'),W=cv.width,Hh=cv.height;
  g.clearRect(0,0,W,Hh);
  const fit=(t,font,px,max)=>{let f=px;g.font=font(f);while(g.measureText(t).width>max&&f>16){f-=2;g.font=font(f)}};
  g.textAlign='center';g.textBaseline='middle';
  fit(head,f=>`800 ${f}px ${FONT_BODY}`,76,W-110);g.fillStyle='#151922';g.fillText(head,W/2,Hh*.3);
  g.fillRect(W*.22,Hh*.45,W*.56,4);
  if(sub){fit(sub,f=>`600 ${f}px ${FONT_BODY}`,38,W-110);g.fillStyle='#3a4250';g.fillText(sub,W/2,Hh*.6)}
  if(note){fit(note,f=>`700 ${f}px ${FONT_BODY}`,38,W-110);g.fillStyle='#b8323e';g.fillText(note,W/2,Hh*.8)}};
 // floating name labels over landmarks (as in the original)
 function label(text,w=6){
  const cv=document.createElement('canvas');cv.width=512;cv.height=128;const g=cv.getContext('2d');
  const t=new THREE.CanvasTexture(cv);
  const draw=()=>{g.clearRect(0,0,512,128);
  g.fillStyle='#0b0d12';g.font=`500 52px ${FONT_DISPLAY}`;g.textAlign='center';g.textBaseline='middle';
  let fs=52;while(g.measureText(text).width>450&&fs>24){fs-=2;g.font=`500 ${fs}px ${FONT_DISPLAY}`}
  g.fillText(text,256,68);t.needsUpdate=true};
  draw();redraw.push(draw);t.colorSpace=THREE.SRGBColorSpace;
  // the box: same shape, drawn once, on the normal layer so it gets the full print offset
  const bc=document.createElement('canvas');bc.width=512;bc.height=128;const b=bc.getContext('2d');
  b.fillStyle='#F3F4F6';b.beginPath();b.roundRect(8,8,496,112,22);b.fill();
  // comic dots fading in toward the edges
  b.save();b.beginPath();b.roundRect(8,8,496,112,22);b.clip();b.fillStyle='#0b0d12';
  for(let y=4,row=0;y<128;y+=7,row++)for(let x=4+(row%2)*3.5;x<512;x+=7){const d=Math.min(x-8,504-x,(y-8)*2.2,(120-y)*2.2),t=1-d/30;if(t>0){b.globalAlpha=.3;b.beginPath();b.arc(x,y,Math.min(1,t)*2.3,0,7);b.fill()}}
  b.restore();b.globalAlpha=1;b.strokeStyle='#0b0d12';b.lineWidth=10;b.beginPath();b.roundRect(8,8,496,112,22);b.stroke();
  const bt=new THREE.CanvasTexture(bc);bt.colorSpace=THREE.SRGBColorSpace;
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthWrite:false}));s.scale.set(w,w/4,1);s.layers.set(1);s.renderOrder=2;scene.add(s);sprites.push(s);
  // the box rides along as a child of the text sprite (same size, drawn just before it)
  const bs=new THREE.Sprite(new THREE.SpriteMaterial({map:bt,depthWrite:false}));bs.renderOrder=1;s.add(bs);sprites.push(bs);return s}

 // letters SHIN
 const FONT={S:['111','100','111','001','111'],H:['101','101','111','101','101'],I:['111','010','010','010','111'],N:['1001','1101','1011','1001','1001']};
 const letters=[];let lx=-8.5;const cube=box(.96,.96,.96);
 for(const ch of 'SHIN'){
  const rows=FONT[ch],w=rows[0].length,g=new THREE.Group();
  rows.forEach((r,ri)=>[...r].forEach((b,ci)=>{if(b==='1')mk(cube,M.light,[ci-(w-1)/2,(4-ri)+.5,0],g)}));
  const cx=lx+w/2;g.position.set(cx,0,-9.5);scene.add(g);
  letters.push({g,x:cx,z:-9.5,w,tx:0,tz:0,vx:0,vz:0});colliders.push({x:cx,z:-9.5,r:w/2+.2,letter:letters.length-1});lx+=w+1.1}
 // caption on ground
 {const cv=document.createElement('canvas');cv.width=1024;cv.height=128;const g=cv.getContext('2d');
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
  anim.caption={draw(P){g.clearRect(0,0,1024,128);g.textAlign='center';g.textBaseline='middle';
   let fs=64;g.font=`400 ${fs}px ${FONT_BODY}`;while(g.measureText(C.tagline).width>980&&fs>28){fs-=2;g.font=`400 ${fs}px ${FONT_BODY}`}
   g.fillStyle=P.ink;g.fillText(C.tagline,512,64);tex.needsUpdate=true}};
  const m=new THREE.Mesh(new THREE.PlaneGeometry(14,1.75).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));
  m.position.set(0,.04,-4.6);m.layers.set(1);scene.add(m)}

 const at=(q,dy=0)=>[q.x,H(q.x,q.z)+dy,q.z];
 const zone=id=>Z.find(q=>q.id===id);
 // JPL dish
 {const q=zone('jpl'),g=new THREE.Group();g.position.set(...at(q));scene.add(g);
  mk(cyl(1.4,1.8,1.2),M.dark,[0,.6,0],g);mk(box(.8,2.6,.8),M.mid,[0,2.4,0],g);
  const head=new THREE.Group();head.position.y=3.8;g.add(head);
  const dish=mk(new THREE.SphereGeometry(3.2,28,10,0,Math.PI*2,0,Math.PI/3.2),new THREE.MeshToonMaterial({gradientMap:grad,side:THREE.DoubleSide}),[0,3.2,0],head);dish.rotation.x=Math.PI;dish.material.color=M.light.color;
  const tilt=new THREE.Group();tilt.add(dish);head.add(tilt);tilt.rotation.x=-.6;dish.position.y=3.1;
  mk(cyl(.07,.07,2.8,6),M.dark,[0,1.4,0],tilt);mk(new THREE.SphereGeometry(.25,10,8),M.acc,[0,2.8,0],tilt);
  anim.dish=head;colliders.push({x:q.x,z:q.z,r:2.2});label(q.label,3.8).position.set(q.x,H(q.x,q.z)+8.4,q.z);
  // a small "NASA JPL" plate on the front of the dish's base
  {const cv=document.createElement('canvas');cv.width=512;cv.height=140;const c=cv.getContext('2d');const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
   const draw=()=>{c.clearRect(0,0,512,140);c.fillStyle='#0b0d12';c.textAlign='center';c.textBaseline='middle';c.font=`800 84px ${FONT_BODY}`;c.fillText('NASA JPL',256,74);tex.needsUpdate=true};draw();redraw.push(draw);
   const pl=new THREE.Group();pl.position.set(0,.7,1.75);pl.rotation.x=-.2;g.add(pl);mk(box(2.7,.78,.1),M.dark,[0,0,-.03],pl);
   const bg=new THREE.Mesh(new THREE.PlaneGeometry(2.56,.66),new THREE.MeshBasicMaterial({color:'#F3F4F6'}));bg.position.z=.025;pl.add(bg);
   const f=new THREE.Mesh(new THREE.PlaneGeometry(2.6,.71),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));f.position.z=.03;f.layers.set(1);pl.add(f)}}
 // MATE pool + ROV
 {const q=zone('mate'),g=new THREE.Group();g.position.set(...at(q));scene.add(g);
  mk(new THREE.CylinderGeometry(4.2,4.2,1,28,1,true),new THREE.MeshToonMaterial({gradientMap:grad,side:THREE.DoubleSide,color:0xffffff}),[0,.5,0],g).material.color=M.mid.color;
  const rim=mk(new THREE.TorusGeometry(4.2,.28,8,36),M.light,[0,1,0],g);rim.rotation.x=Math.PI/2;
  mk(cyl(4.1,4.1,.6,28),M.water,[0,.45,0],g);
  const rv=new THREE.Group();rv.position.y=1.4;g.add(rv);
  mk(box(1.8,.7,1.3),M.acc,[0,0,0],rv);mk(box(1.9,.2,1.4),M.light,[0,.45,0],rv);
  for(const s of[-1,1]){const t=mk(cyl(.25,.25,.7,10),M.dark,[s*1.1,-.1,0],rv);t.rotation.x=Math.PI/2}
  mk(new THREE.SphereGeometry(.22,10,8),M.glow,[0,0,.7],rv);
  anim.rov=rv;colliders.push({x:q.x,z:q.z,r:4.4});label(q.label,3.8).position.set(q.x,H(q.x,q.z)+5.6,q.z)}
 // Canvas gift box
 {const q=zone('canvas'),g=new THREE.Group();g.position.set(...at(q));scene.add(g);
  mk(box(3,2.4,3),M.acc,[0,1.2,0],g);mk(box(3.06,2.42,.55),M.light,[0,1.2,0],g);mk(box(.55,2.42,3.06),M.light,[0,1.2,0],g);
  const lid=new THREE.Group();lid.position.y=2.4;g.add(lid);
  mk(box(3.3,.5,3.3),M.acc,[0,.25,0],lid);mk(box(3.36,.52,.55),M.light,[0,.25,0],lid);mk(box(.55,.52,3.36),M.light,[0,.25,0],lid);
  for(const s of[-1,1]){const b=mk(new THREE.TorusGeometry(.5,.16,8,16),M.light,[s*.45,.85,0],lid);b.rotation.z=s*.5}
  anim.lid=lid;anim.lidOpen=0;colliders.push({x:q.x,z:q.z,r:2.4});label(q.label,3.8).position.set(q.x,H(q.x,q.z)+6,q.z)}
 // Member Success Navigator signpost
 {const q=zone('kaiser'),g=new THREE.Group();g.position.set(...at(q));scene.add(g);
  mk(cyl(.2,.24,5,8),M.dark,[0,2.5,0],g);
  [[4,.3],[3.1,-.45],[2.2,2.1]].forEach(([y,r],i)=>{const p=new THREE.Group();p.position.y=y;p.rotation.y=r;g.add(p);
   mk(box(2.8,.55,.16),i===1?M.acc:M.light,[1.2,0,0],p);const tip=mk(new THREE.CylinderGeometry(0,.42,.6,3),i===1?M.acc:M.light,[2.85,0,0],p);tip.rotation.z=-Math.PI/2;
   // names painted on two of the arms (both faces), kept clear of the pole
   const txt=['Kaiser Permanente','Google Gemini',null][i];if(!txt)return;
   const cv=document.createElement('canvas');cv.width=512;cv.height=88;const c=cv.getContext('2d');const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
   const draw=()=>{c.clearRect(0,0,512,88);c.textAlign='center';c.textBaseline='middle';c.fillStyle='#0b0d12';let f=50;c.font=`700 ${f}px ${FONT_BODY}`;while(c.measureText(txt).width>480&&f>20){f-=2;c.font=`700 ${f}px ${FONT_BODY}`}c.fillText(txt,256,46);tex.needsUpdate=true};draw();redraw.push(draw);
   for(const side of[1,-1]){const t=new THREE.Mesh(new THREE.PlaneGeometry(2.1,.4),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));t.position.set(1.45,0,side*.095);if(side<0)t.rotation.y=Math.PI;t.layers.set(1);p.add(t)}});
  anim.sign=g;colliders.push({x:q.x,z:q.z,r:.9});label(q.label,3.8).position.set(q.x,H(q.x,q.z)+6.4,q.z)}
 // painted marks on the road: each year where it begins.
 // The paint follows the ground, takes its shading, and is worn through in spots.
 const marks=[];
 {const seen={};for(const q of EXP){const y=(/(\d{4})\s*$/.exec(q.role.dates)||[])[1];if(y&&!seen[y]){seen[y]=1;marks.push([y,q.z+4])}}
  const first=C.experience.map(r=>+((/(\d{4})/.exec(r.dates)||[])[1]||0)).filter(Boolean),y0=Math.min(...first);
  if(isFinite(y0)&&!seen[y0])marks.push([String(y0),RZ1+3])}
 anim.years=[];
 marks.forEach(([txt,z,fixed],mi)=>{const x0=roadX(z),a=roadA(z),cv=document.createElement('canvas');cv.width=512;cv.height=200;const g=cv.getContext('2d');
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  anim.years.push(P=>{let sd=97+mi*13;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
   g.clearRect(0,0,512,200);g.textAlign='center';g.textBaseline='middle';g.font=`700 116px ${FONT_BODY}`;g.fillStyle=fixed||P.light;g.globalAlpha=.9;g.fillText(txt,256,100);
   // worn paint: knock out specks and a few skipped streaks so the ground shows through
   g.globalCompositeOperation='destination-out';
   for(let n=0;n<900;n++){g.globalAlpha=.25+rnd()*.75;g.beginPath();g.arc(rnd()*512,30+rnd()*140,.6+rnd()*2.4,0,7);g.fill()}
   for(let k=0;k<7;k++){g.globalAlpha=.35+rnd()*.4;g.fillRect(rnd()*420,40+rnd()*120,40+rnd()*110,1.5+rnd()*2.5)}
   g.globalCompositeOperation='source-over';g.globalAlpha=1;tex.needsUpdate=true});
  // a decal bent to the ground's shape
  const geo=new THREE.PlaneGeometry(5.2,2.03,16,6).rotateX(-Math.PI/2),pp=geo.attributes.position;
  for(let i=0;i<pp.count;i++){const lx=pp.getX(i),lz=pp.getZ(i),wx=x0+lx*Math.cos(a)+lz*Math.sin(a),wz=z-lx*Math.sin(a)+lz*Math.cos(a);pp.setXYZ(i,wx,H(wx,wz)+.04,wz)}
  geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,new THREE.MeshToonMaterial({gradientMap:grad,map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  m.receiveShadow=true;scene.add(m)});
 // center dashes along the road, shorter further back in time
 {const mz=marks.map(m=>m[1]);for(let z=RZ0-2;z>RZ1+1;z-=2.6){if(mz.some(q=>Math.abs(q-z)<2.4))continue;const u=(RZ0-2-z)/(RZ0-RZ1-3),x=roadX(z);
  const d=mk(box(.16,.04,1.3-.75*u),M.light,[x,H(x,z)+.03,z]);d.rotation.y=roadA(z);d.castShadow=false}}
 // emblems, one per role
 const EMB={
  // Berkeley's campanile
  fung(e){mk(box(.34,1.05,.1),M.light,[0,-.08,0],e);mk(box(.46,.12,.13),M.mid,[0,.5,0],e);const sp=mk(cyl(0,.24,.38,4),M.light,[0,.75,0],e);sp.rotation.y=Math.PI/4;
   mk(cyl(.09,.09,.14,12),M.dark,[0,.26,.04],e).rotation.x=Math.PI/2;mk(box(.1,.2,.13),M.dark,[0,-.15,0],e)},
  // a chip, for the AI club
  ai(e){mk(box(.82,.82,.08),M.dark,[0,0,0],e);mk(box(.38,.38,.12),M.acc,[0,0,.02],e);
   for(const k of[-.25,0,.25]){for(const s of[-1,1]){mk(box(.08,.18,.05),M.mid,[k,s*.5,0],e);mk(box(.18,.08,.05),M.mid,[s*.5,k,0],e)}}},
  // a little rocket, for JPL
  jpl(e){const t=new THREE.Group();t.rotation.z=-.5;e.add(t);mk(cyl(.15,.16,.62,12),M.mid,[0,0,0],t);mk(cyl(0,.15,.3,12),M.acc,[0,.46,0],t);
   mk(new THREE.SphereGeometry(.06,10,8),M.dark,[0,.1,.14],t);mk(box(.36,.14,.06),M.acc,[0,-.25,0],t);const fl=mk(cyl(.1,0,.22,8),M.glow,[0,-.42,0],t);fl.castShadow=false;
   for(const[a,b]of[[-.9,.45],[.95,-.4],[-.7,-.5]])mk(new THREE.SphereGeometry(.05,8,6),M.dark,[a,b,0],e);anim.rocket=t},
  // a spinning thruster, for the ROV
  mate(e){const ring=mk(new THREE.TorusGeometry(.44,.07,6,24),M.dark,[0,0,0],e);ring.castShadow=false;const bl=new THREE.Group();e.add(bl);
   for(let i=0;i<3;i++){const p=new THREE.Group();p.rotation.z=i*Math.PI*2/3;bl.add(p);mk(box(.15,.34,.04),M.acc,[0,.2,0],p)}
   mk(new THREE.SphereGeometry(.09,10,8),M.dark,[0,0,.03],e);for(const[a,b,r]of[[.85,.35,.07],[.95,.05,.05],[.8,-.3,.04]])mk(new THREE.SphereGeometry(r,8,6),M.water,[a,b,0],e);anim.prop=bl}};
 const embFor=r=>/Fung|Berkeley/.test(r.org)?EMB.fung:/Intelligence|AI/.test(r.org)?EMB.ai:/Jet Propulsion|JPL/.test(r.org)?EMB.jpl:/MATE|ROV/.test(r.org)?EMB.mate:null;
 const floaters=[];anim.floaters=floaters;
 EXP.forEach((q,i)=>{const{x,z,s}=q,y=H(x,z),g=new THREE.Group();g.position.set(x,y,z);g.rotation.set(0,-s*.35,s*i*.045,'YXZ');scene.add(g);
  // the original plain board (as in the demo), a little bigger so the lettering fits
  for(const k of[-1.3,1.3])mk(cyl(.12,.12,2.4,6),M.dark,[k,1.2,0],g);
  const bd=new THREE.Group();bd.position.y=2.65;bd.rotation.x=-.28;g.add(bd);mk(box(3.8,2.2,.18),M.light,[0,0,0],bd);
  // lettering only, on the text layer (reduced offset, stays readable); the board itself gets the full print offset
  const lines={head:q.role.sign||q.role.org,sub:q.role.title,note:q.role.dates};
  {const cv=document.createElement('canvas');cv.width=700;cv.height=400;const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
   const draw=()=>{paintBoard(cv,lines);tex.needsUpdate=true};draw();redraw.push(draw);
   const face=new THREE.Mesh(new THREE.PlaneGeometry(3.8,2.2),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));face.position.z=.1;face.layers.set(1);bd.add(face)}
  // a tiny floating emblem above the middle of the board
  const e=new THREE.Group();e.position.set(0,4.35,0);e.scale.setScalar(.7);g.add(e);embFor(q.role)?.(e);floaters.push({e,ph:i*1.7});
  colliders.push({x,z,r:1.6})});
 // Go Bears sign next to the name (decoration)
 {const{x,z}=CAL,y=H(x,z),g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=-.4;scene.add(g);
  const blue=new THREE.MeshToonMaterial({gradientMap:grad,color:'#003262'}),gold=new THREE.MeshToonMaterial({gradientMap:grad,color:'#FDB515'});
  for(const k of[-1.6,1.6])mk(cyl(.14,.14,3,6),M.dark,[k,1.5,0],g);
  mk(box(4.4,2.1,.22),blue,[0,2.55,0],g);mk(box(4.6,.14,.26),gold,[0,1.45,0],g);mk(box(4.6,.14,.26),gold,[0,3.65,0],g);
  const cv=document.createElement('canvas');cv.width=1024;cv.height=512;const c2=cv.getContext('2d');const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const fit=(t,font,px)=>{let f=px;c2.font=font(f);while(c2.measureText(t).width>950&&f>20){f-=2;c2.font=font(f)}};
  const draw=()=>{c2.clearRect(0,0,1024,512);c2.textAlign='center';c2.textBaseline='middle';c2.fillStyle='#FDB515';
   fit('Go Bears!',f=>`600 ${f}px ${FONT_DISPLAY}`,190);c2.fillText('Go Bears!',512,128);
   fit('Cal · UC Berkeley',f=>`500 ${f}px ${FONT_BODY}`,70);c2.fillText('Cal · UC Berkeley',512,268);
   c2.fillStyle='#FFFFFF';fit(C.education.degree,f=>`500 ${f}px ${FONT_BODY}`,56);c2.fillText(C.education.degree,512,360);
   fit(C.education.dates,f=>`500 ${f}px ${FONT_BODY}`,52);c2.fillText(C.education.dates,512,440);tex.needsUpdate=true};draw();redraw.push(draw);
  const tm=new THREE.Mesh(new THREE.PlaneGeometry(4.1,2.05),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));tm.position.set(0,2.55,.12);tm.layers.set(1);g.add(tm);
  // pennant on a pole
  mk(cyl(.07,.07,5.2,6),M.dark,[2.6,2.6,.2],g);const pn=new THREE.Group();pn.position.set(2.6,4.7,.2);g.add(pn);
  const sh=new THREE.Shape();sh.moveTo(0,.45);sh.lineTo(2,0);sh.lineTo(0,-.45);sh.closePath();
  const pm=mk(new THREE.ShapeGeometry(sh),new THREE.MeshToonMaterial({gradientMap:grad,color:'#FDB515',side:THREE.DoubleSide}),[0,0,0],pn);pm.castShadow=false;anim.pennant=pn;
  colliders.push({x,z,r:2.2},{x:x+2.32,z:z+1.2,r:.5})}
 // About corner
 {const q=zone('about'),g=new THREE.Group();g.position.set(...at(q));scene.add(g);
  // the bench turns toward the tree (about its own center), so its sitter is seen from behind and to the side
  const bp=new THREE.Group();bp.position.set(0,0,1.6);bp.rotation.y=-.6;g.add(bp);const bn=new THREE.Group();bn.position.set(0,0,-1.6);bp.add(bn);
  mk(box(3,.25,1),M.light,[0,.9,1.6],bn);for(const k of[-1.2,1.2])mk(box(.2,.9,.9),M.dark,[k,.45,1.6],bn);mk(box(3,.8,.18),M.light,[0,1.4,2.05],bn);
  const tr=new THREE.Group();tr.position.set(-1.6,0,-1);g.add(tr);mk(cyl(.3,.4,2,8),M.dark,[0,1,0],tr);
  mk(new THREE.IcosahedronGeometry(1.7,0),M.acc,[0,3.2,0],tr);mk(new THREE.IcosahedronGeometry(1.2,0),M.acc,[.9,4.2,.3],tr);
  mk(cyl(.1,.12,3.4,6),M.dark,[2.1,1.7,-.6],g);const bulb=mk(new THREE.SphereGeometry(.35,10,8),M.glow,[2.1,3.5,-.6],g);bulb.castShadow=false;
  // a mysterious agent on the bench: long coat, collar up, hat pulled low. No face, ever
  {const b=new THREE.Group();b.position.set(.45,-.35,-.5);b.scale.setScalar(1.3);bn.add(b);
   const tm=c=>new THREE.MeshToonMaterial({gradientMap:grad,color:c});
   const coat=tm('#6b4a33'),pants=tm('#1e1915'),hatM=tm('#22170f'),band=tm('#3d2a1d'),shoe=tm('#14100c');
   const limb=(a,c,r,mat,par)=>{const A=new THREE.Vector3(...a),C=new THREE.Vector3(...c),L=A.distanceTo(C);
    const m=mk(new THREE.CapsuleGeometry(r,L,4,8),mat,[(A.x+C.x)/2,(A.y+C.y)/2,(A.z+C.z)/2],par);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),C.clone().sub(A).normalize());return m};
   for(const k of[-.16,.16]){limb([k,1.18,1.62],[k,1.18,1.05],.13,pants,b);limb([k,1.12,1.02],[k,.56,1.0],.11,pants,b);
    mk(box(.22,.14,.4),shoe,[k,.4,.9],b)}
   // coat tails spread over the seat and hang over the knees
   mk(box(.62,.1,.62),coat,[0,1.27,1.4],b);
   const up=new THREE.Group();up.position.set(0,1.1,1.66);b.add(up);
   const torso=mk(new THREE.CapsuleGeometry(.32,.44,4,10),coat,[0,.44,0],up);torso.scale.set(1,1,.7);
   for(const k of[-.33,.33])mk(new THREE.SphereGeometry(.16,10,8),coat,[k,.78,0],up); // squared shoulders
   const col=mk(new THREE.CylinderGeometry(.2,.26,.32,12,1,true),coat,[0,.98,0],up);col.material=col.material.clone();col.material.side=THREE.DoubleSide; // collar turned up
   for(const k of[-.37,.37])limb([k,.74,0],[k*.55,.24,-.48],.11,coat,up); // arms on the knees, hands in the sleeves
   const head=new THREE.Group();head.position.set(0,1.1,0);up.add(head);
   mk(new THREE.SphereGeometry(.22,14,10),pants,[0,0,0],head); // just a dark shape under the hat
   const hat=new THREE.Group();hat.position.set(0,.13,0);head.add(hat);
   mk(cyl(.5,.5,.04,20),hatM,[0,0,0],hat);mk(cyl(.24,.29,.3,16),hatM,[0,.16,0],hat);mk(cyl(.295,.295,.07,16),band,[0,.05,0],hat);
   mk(box(.2,.04,.3),hatM,[0,.31,0],hat); // the crease along the crown
   anim.boy={up,head}}
  anim.tree=tr;colliders.push({x:q.x-1.6,z:q.z-1,r:1.2},{x:q.x,z:q.z+1.6,r:1.6});label(q.label,3.6).position.set(q.x,H(q.x,q.z)+6.6,q.z)}
 // Contact tower + mailbox
 {const q=zone('contact'),g=new THREE.Group();g.position.set(...at(q));scene.add(g);
  for(const[a,b]of[[1,1],[1,-1],[-1,1],[-1,-1]]){const l=mk(cyl(.12,.12,6.2,6),M.dark,[a*.75,3,b*.75],g);l.rotation.set(b*.12,0,-a*.12)}
  for(const y of[1.5,3,4.5])mk(box(1.9-y*.22,.16,1.9-y*.22),M.mid,[0,y,0],g);
  mk(cyl(.06,.06,2,6),M.dark,[0,6.9,0],g);const lamp=mk(new THREE.SphereGeometry(.32,10,8),M.glow,[0,8,0],g);lamp.castShadow=false;
  mk(cyl(.12,.12,1.2,6),M.dark,[2.8,.6,1.4],g);mk(box(1.1,.8,1.6),M.acc,[2.8,1.5,1.4],g);
  mk(new THREE.CylinderGeometry(.55,.55,1.6,14,1,false,0,Math.PI),M.acc,[2.8,1.9,1.4],g).rotation.set(Math.PI/2,0,Math.PI/2);
  mk(box(.12,.6,.25),M.light,[3.4,2.1,1.9],g);
  anim.lamp=lamp;colliders.push({x:q.x,z:q.z,r:1.8},{x:q.x+2.8,z:q.z+1.4,r:1});label(q.label,3.6).position.set(q.x,H(q.x,q.z)+9.3,q.z)}

 // ---- obstacles ----
 const coral=new THREE.MeshToonMaterial({gradientMap:grad,color:'#F2545B'});
 // bounce pads: drive onto one and it launches you
 const pads=PADS.map(([x,z])=>{const g=new THREE.Group();g.position.set(x,H(x,z),z);scene.add(g);
  mk(cyl(1.8,2,.3,20),M.dark,[0,.15,0],g);const top=new THREE.Group();top.position.y=.3;g.add(top);
  mk(cyl(1.5,1.5,.18,20),coral,[0,.09,0],top);mk(cyl(.65,.65,.2,16),M.light,[0,.1,0],top);
  return{x,z,top,sq:0}});
 // a few crate piles you can shove around
 const crates=[];{let sd=5;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;const cg=box(1.6,1.6,1.6),sl=box(1.66,.22,1.66),sv=box(.22,1.66,1.66);
  for(const[px,pz]of CRATES)for(const[ox,oz]of[[-1.2,-1.2],[1.2,-1.2],[-1.2,1.2],[1.2,1.2],[0,-3.4]]){const x=px+ox+(rnd()-.5)*.5,z=pz+oz+(rnd()-.5)*.5,g=new THREE.Group();scene.add(g);
   mk(cg,woodM,[0,.8,0],g);mk(sl,postM,[0,.25,0],g);mk(sl,postM,[0,1.35,0],g);mk(sv,postM,[0,.8,0],g);
   crates.push({g,x,z,vx:0,vz:0,a:rnd()*3,va:0})}}
 // cone slalom: cones tip over when you clip them and stand back up after a moment
 const cones=[];for(let i=0;i<SLALOM.n;i++){const z=SLALOM.z0+i*SLALOM.gap,x=SLALOM.x+(i%2?2.6:-2.6),g=new THREE.Group();g.position.set(x,H(x,z),z);scene.add(g);
  const pv=new THREE.Group();g.add(pv);mk(box(1,.12,1),coral,[0,.06,0],pv);mk(cyl(.08,.42,1.3,12),coral,[0,.75,0],pv);mk(cyl(.26,.31,.2,12),M.light,[0,.72,0],pv);
  cones.push({g,pv,x,z,tip:0,vt:0,t:0})}
 // spire garden: tall stacked rock columns to weave between
 {let sd=19;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;const placed=[];
  for(let i=0;i<60&&placed.length<10;i++){const a=rnd()*6.28,r=2+rnd()*SPIRE.r,x=SPIRE.x+Math.cos(a)*r,z=SPIRE.z+Math.sin(a)*r;if(placed.some(([px,pz])=>Math.hypot(x-px,z-pz)<5))continue;placed.push([x,z]);
   const g=new THREE.Group();g.position.set(x,H(x,z),z);scene.add(g);const h=2.8+rnd()*3.4;let y=0,w=1.3+rnd()*.5;
   for(let k=0;k<3;k++){const hh=h/3,m=mk(cyl(w*.75,w,hh,6),M.mid,[0,y+hh/2,0],g);m.rotation.y=rnd()*3;y+=hh;w*=.72}
   mk(new THREE.IcosahedronGeometry(w*.95,0),M.mid,[0,y+.15,0],g);colliders.push({x,z,r:1.5})}}
 // rover
 const R=new THREE.Group();scene.add(R);const body=new THREE.Group();R.add(body);
 mk(box(2.2,.75,3),M.light,[0,1.05,0],body);mk(box(2,.18,2.6),M.acc,[0,1.5,0],body);
 mk(cyl(.09,.09,1.3,6),M.dark,[.55,2.2,.95],body);const headR=mk(box(.7,.38,.42),M.light,[.55,2.95,.95],body);
 mk(cyl(.13,.13,.12,10),M.dark,[.55,2.95,1.2],body).rotation.x=Math.PI/2;
 const pan=mk(box(2.4,.08,1.3),M.dark,[0,1.75,-1.1],body);pan.rotation.x=-.25;
 const wheels=[];for(const sx of[-1,1])for(const wz of[-1.05,0,1.05]){const w=mk(cyl(.45,.45,.4,12),M.dark,[sx*1.3,.45,wz],R);w.rotation.z=Math.PI/2;wheels.push(w)}
 // rover gets its own materials so it can fade without touching the world
 const roverMats=[];R.traverse(o=>{if(o.isMesh){const src=o.material;o.material=src.clone();o.material.userData.src=src;o.material.transparent=true;roverMats.push(o.material)}});
 // two tinted ghost copies for the phasing glitch (cyan and red, offset to the same side like the print offset)
 const ghosts=['#4FD1FF','#FF5A5A'].map(c=>{const g=R.clone(true);const m=new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:0,depthWrite:false});
  g.traverse(o=>{if(o.isMesh){o.material=m;o.castShadow=o.receiveShadow=false}});g.visible=false;scene.add(g);return {g,m}});
 // scattered rocks and trees in the wilds
 {let sd=11;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;const rockG=new THREE.IcosahedronGeometry(1,0);
  const clear=(x,z)=>Math.hypot(x,z)>17&&Z.every(q=>Math.hypot(x-q.x,z-q.z)>11)&&!(z<RZ0+6&&z>RZ1-6&&Math.abs(x-roadX(z))<10)&&Math.hypot(x+34,z-60)>17&&CRATES.every(([cx,cz])=>Math.hypot(x-cx,z-cz)>9)&&!(Math.abs(x-SLALOM.x)<8&&z>SLALOM.z0-6&&z<SLALOM.z0+SLALOM.n*SLALOM.gap+4)&&Math.hypot(x-SPIRE.x,z-SPIRE.z)>SPIRE.r+4&&Math.hypot(x-CAL.x,z-CAL.z)>6&&RAMPS.every(([rx,rz])=>Math.hypot(x-rx,z-rz)>11)&&CRATERS.every(([cx,cz,cr])=>Math.hypot(x-cx,z-cz)>cr*1.5)&&Math.hypot(x-YARD.x,z-YARD.z)>12;
  for(let i=0,n=0;i<1200&&n<90;i++){const a=rnd()*Math.PI*2,rr=18+rnd()*(WORLD-22),x=Math.cos(a)*rr,z=Math.sin(a)*rr;if(!clear(x,z))continue;n++;
   if(n%3===0){const g=new THREE.Group();g.position.set(x,H(x,z),z);scene.add(g);mk(cyl(.25,.35,1.8,6),M.dark,[0,.9,0],g);mk(new THREE.IcosahedronGeometry(1.3+rnd()*.6,0),M.acc,[0,2.6,0],g);colliders.push({x,z,r:.7})}
   else{const sz=.6+rnd()*1.1,m=mk(rockG,M.mid,[x,H(x,z)+sz*.25,z]);m.scale.set(sz*(1+rnd()*.4),sz*.8,sz);m.rotation.set(rnd(),rnd()*3,rnd());colliders.push({x,z,r:sz*.9})}}}
 // click marker
 const marker=new THREE.Mesh(new THREE.RingGeometry(.6,.9,24).rotateX(-Math.PI/2),M.glow);marker.visible=false;scene.add(marker);
 // practice yard: a painted pad, two practice blocks, and a demo rover replaying the controls on a loop
 {const y0=H(YARD.x,YARD.z);
  mk(box(12,.06,12),M.light,[YARD.x,y0+.03,YARD.z]).receiveShadow=true;
  for(const o of[-4,0,4]){mk(box(.18,.08,11),M.mid,[YARD.x+o,y0+.07,YARD.z]);mk(box(11,.08,.18),M.mid,[YARD.x,y0+.07,YARD.z+o])}
  for(const[bx,bz]of[[3.5,-1.25],[-3.5,2.5]]){mk(box(1.3,1.3,1.3),M.acc,[YARD.x+bx,y0+.65,YARD.z+bz]);colliders.push({x:YARD.x+bx,z:YARD.z+bz,r:.75})}
  // bottom left of the pad, out of the view toward the SHIN letters
  label('Tutorial Playground',3.4).position.set(YARD.x-6.6,y0+1.6,YARD.z+5.6);
  const D=R.clone(true);D.scale.setScalar(.55);D.traverse(o=>{if(o.isMesh){o.material=o.material.userData.src||o.material}});scene.add(D);
  yard.D=D;yard.body=D.children[R.children.indexOf(body)];yard.wheels=wheels.map(w=>D.children[R.children.indexOf(w)]);
  yard.mats=[];D.traverse(o=>{if(o.isMesh){const src=o.material;o.material=src.clone();o.material.userData.src=src;o.material.transparent=true;yard.mats.push(o.material)}});
  yard.ghosts=['#4FD1FF','#FF5A5A'].map(c=>{const g=D.clone(true);g.scale.setScalar(.55);const m=new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:0,depthWrite:false});
   g.traverse(o=>{if(o.isMesh){o.material=m;o.castShadow=o.receiveShadow=false}});g.visible=false;scene.add(g);return{g,m}});
  yard.ring=marker.clone();yard.ring.userData.s=.55;yard.ring.visible=false;scene.add(yard.ring);
  // the recorded loop, in yard-local coordinates (x right, -z away from camera)
  const S2=[{d:1.3,to:[-6,0],cap:'W'},{d:1.2,to:[-2,-4],c:[-6,-4],cap:'D'},{d:1.2,to:[2,-8],c:[2,-4],cap:'A'},{d:1,to:[2,-4],rev:1,cap:'S'},
   {d:.7,to:[2,-4],cap:'click',tap:[7,3]},{d:1.6,to:[7,3],cap:'click',tap:[7,3]},{d:.4,to:[7,3],cap:'shift',ph:1},{d:1.8,to:[7,-7],cap:'shift',ph:1},
   {d:.6,to:[7,-7],cap:'travel'},{d:1.1,to:[-6,6],cap:'travel',fast:1},{d:.6,to:[-6,6],cap:'W'}];
  const sc=q=>q&&[q[0]*YS,q[1]*YS];for(const g of S2){g.to=sc(g.to);g.c=sc(g.c);g.tap=sc(g.tap)}
  let from=[-6*YS,6*YS];for(const g of S2){g.from=from;from=g.to}
  yard.seq=S2;yard.len=S2.reduce((a,g)=>a+g.d,0);yard.h=Math.PI;yard.s=0}


 // post-processing
 const rtC=new THREE.WebGLRenderTarget(1,1,{depthTexture:new THREE.DepthTexture(1,1)});
 const rtN=new THREE.WebGLRenderTarget(1,1);const rtT=new THREE.WebGLRenderTarget(1,1);
 const normMat=new THREE.MeshNormalMaterial({side:THREE.DoubleSide});
 const U={tCol:{value:rtC.texture},tDepth:{value:rtC.depthTexture},tNorm:{value:rtN.texture},tTxt:{value:rtT.texture},txtOff:{value:.12},res:{value:new THREE.Vector2(1,1)},near:{value:cam.near},far:{value:cam.far},outline:{value:1.5},mode:{value:1},dotS:{value:7},offs:{value:2},grain:{value:.08},t:{value:0},ink:{value:new THREE.Color()}};
 const post=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:U,depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`precision highp float;uniform sampler2D tCol,tDepth,tNorm,tTxt;uniform float txtOff;uniform vec2 res;uniform float near,far,outline,mode,dotS,offs,grain,t;uniform vec3 ink;varying vec2 vUv;
float lin(vec2 uv){float z=texture2D(tDepth,uv).x*2.-1.;return 2.*near*far/(far+near-z*(far-near));}
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 nrm(vec2 uv){return texture2D(tNorm,uv).xyz*2.-1.;}
void main(){vec2 px=1./res;vec2 uv=vUv;vec2 fp=uv*res;
vec2 j=vec2(0.);if(mode>1.5){vec2 c=floor(fp/7.);j=(vec2(h(c+t),h(c-t+3.1))-.5)*px*2.2;}
vec2 o=px*outline;vec2 u=uv+j;float d0=lin(u);
float dd=0.;dd+=abs(lin(u+vec2(o.x,0.))-d0);dd+=abs(lin(u-vec2(o.x,0.))-d0);dd+=abs(lin(u+vec2(0.,o.y))-d0);dd+=abs(lin(u-vec2(0.,o.y))-d0);dd/=d0;
vec3 n0=nrm(u);float nd=0.;nd+=1.-dot(n0,nrm(u+vec2(o.x,0.)));nd+=1.-dot(n0,nrm(u-vec2(o.x,0.)));nd+=1.-dot(n0,nrm(u+vec2(0.,o.y)));nd+=1.-dot(n0,nrm(u-vec2(0.,o.y)));
float e=outline<.05?0.:max(smoothstep(.06,.12,dd),smoothstep(.45,.8,nd));
vec2 o0=px*offs;float tm=max(texture2D(tTxt,uv).a,max(texture2D(tTxt,uv+o0).a,texture2D(tTxt,uv-o0).a));vec2 off=o0*mix(1.,txtOff,tm);vec3 c=vec3(texture2D(tCol,uv+off).r,texture2D(tCol,uv).g,texture2D(tCol,uv-off).b);
c=pow(max(c,0.),vec3(1./2.2));float L=dot(c,vec3(.299,.587,.114));
if(mode>.5&&mode<1.5){vec2 q=mat2(.7071,-.7071,.7071,.7071)*fp/dotS;vec2 f=fract(q)-.5;float sh=smoothstep(.44,.08,L);float rad=sqrt(sh)*.6;float m=1.-smoothstep(rad-.07,rad+.07,length(f));c=mix(c,c*.42,m*step(.02,sh));}
if(mode>1.5){float sh=smoothstep(.46,.1,L);float s=fract((fp.x+fp.y)/dotS);c=mix(c,c*.5,step(s,sh*.55)*step(.01,sh));float sh2=smoothstep(.28,.03,L);float s2=fract((fp.x-fp.y)/dotS);c=mix(c,c*.55,step(s2,sh2*.55)*step(.01,sh2));}
c=mix(c,pow(ink,vec3(1./2.2)),e);
c+=(h(fp+t*13.)-.5)*grain;
gl_FragColor=vec4(c,1.);}`}));
 const pscene=new THREE.Scene();pscene.add(post);const pcam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);

 function resize(){const w=host.clientWidth||innerWidth,h=host.clientHeight||innerHeight;renderer.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?58:42;cam.updateProjectionMatrix();
  const pr=renderer.getPixelRatio();rtC.setSize(w*pr,h*pr);rtN.setSize(w*pr,h*pr);rtT.setSize(w*pr,h*pr);U.res.value.set(w*pr,h*pr)}
 addEventListener('resize',()=>{if(G&&mode==='game')resize()});

 function applyLook(){
  const P=PALS[S.palette];
  for(const k of['light','acc','dark','mid','water'])M[k].color.set(P[k]);M.ink.color.set(P.ink);M.glow.color.set(P.acc).offsetHSL(0,0,.15);M.ground.color.set('#ffffff');
  roverMats.forEach(m=>m.color.copy(m.userData.src.color));yard.mats&&yard.mats.forEach(m=>m.color.copy(m.userData.src.color));
  scene.background=new THREE.Color(P.bg);scene.fog=new THREE.Fog(P.bg,85,190);paintGround(P);anim.caption.draw(P);anim.years.forEach(f=>f(P));
  U.ink.value.set(P.ink);U.outline.value=S.outline;U.mode.value=PRESETS[S.style].mode;U.dotS.value=S.dot;U.offs.value=S.offset;U.grain.value=S.grain;
  $('game').style.background=P.bg;const lt=S.palette!=='paper',gs=$('game').style;
  gs.setProperty('--hud',lt?'#EEF1F5':'#151922');gs.setProperty('--hudSh',lt?'rgba(5,7,10,.55)':'rgba(255,255,255,.7)');gs.setProperty('--hudBg',lt?'rgba(11,14,20,.55)':'rgba(248,249,251,.62)')}

 const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
 renderer.domElement.addEventListener('pointerdown',e=>{
  const r=renderer.domElement.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);
  ray.setFromCamera(ndc,cam);const hit=ray.intersectObject(ground)[0];
  if(hit){const dx=hit.point.x-rov.x,dz=hit.point.z-rov.z;let df=Math.atan2(dx,dz)-rov.h;df=Math.atan2(Math.sin(df),Math.cos(df));
   // behind the rover and not far away: back straight up instead of turning around
   target={x:hit.point.x,z:hit.point.z,rev:Math.abs(df)>1.9&&Math.hypot(dx,dz)<22};marker.position.set(hit.point.x,hit.point.y+.08,hit.point.z);marker.visible=true}
  renderer.domElement.focus()});

 let last=0,T=0,acc=0,raf=0;const camPos=new THREE.Vector3(),look=new THREE.Vector3();
 let phasing=false,glitch=0,phaseOn=false,act=0,lookAhead=2;
 function snapCam(){camPos.set(rov.x,H(rov.x,rov.z)+13,rov.z+17);cam.position.copy(camPos);lookAhead=areaAt(rov.x,rov.z)?.id==='yard'?6:2;look.set(rov.x,H(rov.x,rov.z),rov.z-lookAhead);cam.lookAt(look)}
 function update(dt){
  let f=0,t=0;
  if(keys.ArrowUp||keys.KeyW)f+=1;if(keys.ArrowDown||keys.KeyS)f-=1;if(keys.ArrowLeft||keys.KeyA)t+=1;if(keys.ArrowRight||keys.KeyD)t-=1;
  if(joy.x||joy.y){f=-joy.y;t=-joy.x}
  if(f||t)target=null;
  if(target){const dx=target.x-rov.x,dz=target.z-rov.z,d=Math.hypot(dx,dz);
   if(d<(target.fast?3:1.6)){target=null;marker.visible=false}
   else if(target.rev){let df=Math.atan2(dx,dz)-(rov.h+Math.PI);df=Math.atan2(Math.sin(df),Math.cos(df));t=-Math.max(-1,Math.min(1,df*2.5));f=-Math.min(1,d/4)}
   else{let df=Math.atan2(dx,dz)-rov.h;df=Math.atan2(Math.sin(df),Math.cos(df));t=Math.max(-1,Math.min(1,df*2.5));f=Math.abs(df)>1.6?.3:Math.min(1,d/5)}}
  const fast=target&&target.fast,vmax=fast?24:13;
  rov.v+=f*(fast?50:26)*dt;rov.v*=1-Math.min(1,(fast?2:3.2)*dt);rov.v=Math.max(-7,Math.min(vmax,rov.v));
  rov.h+=t*(fast?4:2.6)*dt*Math.max(-1,Math.min(1,rov.v/3));
  rov.s=(rov.s||0)+rov.v*dt/.45;rov.x+=Math.sin(rov.h)*rov.v*dt;rov.z+=Math.cos(rov.h)*rov.v*dt;
  phasing=false;let inside=false;const held=!!(keys.ShiftLeft||keys.ShiftRight||phaseBtn);phaseOn=held;
  const kick=insideT>1;
  for(const c of colliders){const dx=rov.x-c.x,dz=rov.z-c.z,d=Math.hypot(dx,dz),m=c.r+1.3;
   if(d>=m){ghost.delete(c);continue}
   // phase when click-driving or holding Shift / the Phase button; once inside, stay soft until pushed out
   if(target||held||ghost.has(c)){phasing=true;inside=true;ghost.add(c);if(c.letter!=null){const L=letters[c.letter];L.vz-=Math.cos(rov.h)*dt*6;L.vx+=Math.sin(rov.h)*dt*4}
    if(kick&&d>0){const step=Math.min(m-d+.05,7*dt);rov.x+=dx/d*step;rov.z+=dz/d*step}continue}
   if(d<m&&d>0){rov.x=c.x+dx/d*m;rov.z=c.z+dz/d*m;
    if(c.letter!=null){const L=letters[c.letter],sp=Math.abs(rov.v);L.vz+=-dz/d*sp*.12;L.vx+=dx/d*sp*.08;stamp('hero')}
    rov.v*=.6}}
  // sitting inside something (stopped, or no longer phasing) only lasts a moment
  if(inside&&!target&&(!held||Math.abs(rov.v)<.3))insideT+=dt;else if(!inside)insideT=0;
  const rr=Math.hypot(rov.x,rov.z);if(rr>WORLD){rov.x*=WORLD/rr;rov.z*=WORLD/rr;rov.v*=.5}
  // simple vertical physics so crests and ramps launch the rover
  {const gy=H(rov.x,rov.z);if(rov.y==null)rov.y=gy;
   if(fast){rov.y=gy;rov.vy=0;rov.air=false}
   else{const pred=rov.y+(rov.vy||0)*dt;rov.vy=(rov.vy||0)-34*dt;
    // stick to the ground unless clearly launched, so resting on a slope stays still
    if(pred<=gy+.18){rov.vy=Math.min((gy-rov.y)/dt,9);rov.y=gy;rov.air=false;rov.airT=0}else{rov.y=pred;rov.air=true;rov.airT=(rov.airT||0)+dt}}}
  if(!f&&!t&&Math.abs(rov.v)<.08)rov.v=0;
  // bounce pads
  for(const p of pads){p.sq=Math.max(0,p.sq-dt*3);if(!fast&&!rov.air&&Math.hypot(rov.x-p.x,rov.z-p.z)<1.6){rov.vy=17;rov.y+=.3;rov.air=true;p.sq=1}}
  // crates: shoved by the rover (unless phasing), slide with friction, bump into each other
  for(const c of crates){const dx=c.x-rov.x,dz=c.z-rov.z,d=Math.hypot(dx,dz),m=2.2;
   if(d<m&&(target||held)){phasing=true;inside=true}
   else if(d<m&&d>0){const nx=dx/d,nz=dz/d,push=Math.max(3,Math.abs(rov.v))*1.05;c.vx=nx*push;c.vz=nz*push;c.va=(Math.random()-.5)*4;rov.x=c.x-nx*m;rov.z=c.z-nz*m;rov.v*=.85}
   c.x+=c.vx*dt;c.z+=c.vz*dt;c.a+=c.va*dt;const fr=1-Math.min(1,2.4*dt);c.vx*=fr;c.vz*=fr;c.va*=fr;
   const cr=Math.hypot(c.x,c.z);if(cr>WORLD-4){c.x*=(WORLD-4)/cr;c.z*=(WORLD-4)/cr;c.vx*=-.4;c.vz*=-.4}}
  for(let i=0;i<crates.length;i++)for(let j=i+1;j<crates.length;j++){const A=crates[i],B=crates[j],dx=B.x-A.x,dz=B.z-A.z,d=Math.hypot(dx,dz);
   if(d<1.75&&d>0){const o=(1.75-d)/2,nx=dx/d,nz=dz/d;A.x-=nx*o;A.z-=nz*o;B.x+=nx*o;B.z+=nz*o;const vx=(A.vx+B.vx)/2,vz=(A.vz+B.vz)/2;A.vx=B.vx=vx;A.vz=B.vz=vz}}
  // cones tip over in the direction you hit them, then stand back up
  for(const c of cones){if(c.t<=0&&c.tip<.1&&Math.hypot(rov.x-c.x,rov.z-c.z)<1.7&&Math.abs(rov.v)>1){c.t=3;c.vt=7;c.g.rotation.y=rov.v>0?rov.h:rov.h+Math.PI}
   if(c.t>0){c.t-=dt;c.tip=Math.min(1.45,c.tip+c.vt*dt)}else c.tip+=(0-c.tip)*Math.min(1,dt*3)}
  sun.position.set(rov.x-30,55,rov.z+25);sun.target.position.set(rov.x,0,rov.z);sun.target.updateMatrixWorld();
  {const a=areaAt(rov.x,rov.z),id=a?a.id:null;if(id!==curArea){curArea=id;if(a)showArea(a);markBar()}}
  for(const L of letters){L.vz+=(-L.tz*40-L.vz*3.2)*dt;L.vx+=(-L.tx*40-L.vx*3.2)*dt;L.tz=Math.max(-.7,Math.min(.7,L.tz+L.vz*dt));L.tx=Math.max(-.5,Math.min(.5,L.tx+L.vx*dt))}
  let inZ=null;for(const q of Z)if(Math.hypot(rov.x-q.x,rov.z-q.z)<q.r){inZ=q;break}
  if(inZ){stamp(inZ.id);if(near!==inZ){near=inZ;if(shown&&shown!==inZ.id)hidePanel()}}else if(near){near=null;if(shown)hidePanel()}
  anim.lidOpen+=((inZ&&inZ.id==='canvas'?1:0)-anim.lidOpen)*Math.min(1,dt*6);
  placeKey(cam);placeDemo(cam);const gy=rov.y;camPos.set(rov.x,gy+13,rov.z+17);cam.position.lerp(camPos,1-Math.pow(.02,dt));
  // in the playground, look a bit further ahead so the SHIN letters are in view
  lookAhead+=((curArea==='yard'?6:2)-lookAhead)*Math.min(1,dt*1.5);look.lerp(new THREE.Vector3(rov.x,gy,rov.z-lookAhead),1-Math.pow(.02,dt));cam.lookAt(look);
 }
 function pose(a){
  const y=H(rov.x,rov.z),s=1.3;
  const pitch=rov.air&&rov.airT>.12?Math.max(-.5,Math.min(.5,Math.atan2(rov.vy,Math.max(4,Math.abs(rov.v))))):Math.atan2(H(rov.x+Math.sin(rov.h)*s,rov.z+Math.cos(rov.h)*s)-H(rov.x-Math.sin(rov.h)*s,rov.z-Math.cos(rov.h)*s),2*s);
  const roll=Math.atan2(H(rov.x+Math.cos(rov.h)*s,rov.z-Math.sin(rov.h)*s)-H(rov.x-Math.cos(rov.h)*s,rov.z+Math.sin(rov.h)*s),2*s);
  R.position.set(rov.x,rov.y??y,rov.z);R.rotation.set(0,0,0);R.rotateY(rov.h);R.rotateX(-pitch);R.rotateZ(roll);
  body.position.y=Math.abs(rov.v)>1?Math.sin(a*30)*.04:0;
  wheels.forEach(w=>w.rotation.set(-(rov.s||0),0,Math.PI/2));
  for(const L of letters){L.g.rotation.x=L.tz;L.g.rotation.z=L.tx}
  anim.dish.rotation.y=a*.35;anim.rov.position.y=1.4+Math.sin(a*2.2)*.22;anim.rov.rotation.y=Math.sin(a*.7)*.6;
  anim.lid.position.y=2.4+anim.lidOpen*1.6;anim.lid.rotation.z=anim.lidOpen*.35;
  anim.lamp.visible=Math.floor(a*1.6)%2===0;anim.tree.rotation.z=Math.sin(a*1.3)*.04;
  if(anim.boy){anim.boy.up.rotation.x=-.12+Math.sin(a*.9)*.02;anim.boy.head.rotation.x=-.3+Math.sin(a*.35)*.05;anim.boy.head.rotation.y=Math.sin(a*.21)*.12}
  // little road and sign animations (slow, no blinking)
  for(const p of pads)p.top.scale.y=1-.6*p.sq;
  for(const c of crates){c.g.position.set(c.x,H(c.x,c.z),c.z);c.g.rotation.y=c.a}
  for(const c of cones)c.pv.rotation.x=c.tip;
  anim.prop&&(anim.prop.rotation.z=-a*3);anim.floaters.forEach(({e,ph})=>{e.position.y=4.35+Math.sin(a*1.6+ph)*.12;e.rotation.y=Math.sin(a*.7+ph)*.5});
  anim.pennant&&(anim.pennant.rotation.y=Math.sin(a*1.8)*.25);
  marker.scale.setScalar(1+.25*Math.sin(a*6));headR.rotation.y=Math.sin(a*.9)*.5;
  // practice yard demo, only while the player is close
  {const nearY=Math.hypot(rov.x-YARD.x,rov.z-YARD.z)<34;yard.D.visible=nearY;let ph=0,fast=0;
   // parked for a few seconds after entering (while the splash clears), then loops the demo at 75% speed
   // (the pose(0) call made while entering doesn't count: game time keeps running between visits)
   if(yard.pending&&a>0){yard.t0=a+DEMO_DELAY;yard.pending=false}
   let tt=yard.t0==null?-1:(a-yard.t0)*DEMO_SPEED;const run=tt>=0;tt=run?tt%yard.len:0;
   if(nearY){let g;for(g of yard.seq){if(tt<g.d)break;tt-=g.d}
    const u=Math.min(1,tt/g.d),e=g.fast?u:u*u*(3-2*u),[fx,fz]=g.from,[tx,tz]=g.to;let x,z;
    if(g.c){const m=1-e;x=m*m*fx+2*m*e*g.c[0]+e*e*tx;z=m*m*fz+2*m*e*g.c[1]+e*e*tz}else{x=fx+(tx-fx)*e;z=fz+(tz-fz)*e}
    const px=yard.px??x,pz=yard.pz??z,mv=Math.hypot(x-px,z-pz);
    if(mv>.01){let h=Math.atan2(x-px,z-pz);if(g.rev)h+=Math.PI;let dh=h-yard.h;dh=Math.atan2(Math.sin(dh),Math.cos(dh));yard.h+=dh*.5;yard.s+=(g.rev?-1:1)*mv/(.45*.55)}
    yard.px=x;yard.pz=z;const wx=YARD.x+x,wz=YARD.z+z,D=yard.D;
    D.position.set(wx,H(wx,wz),wz);D.rotation.set(0,yard.h,0);yard.body.position.y=mv>.02?Math.sin(a*30)*.04:0;
    yard.wheels.forEach(w=>w.rotation.set(-yard.s,0,Math.PI/2));
    yard.ring.visible=!!g.tap;if(g.tap){yard.ring.position.set(YARD.x+g.tap[0],H(YARD.x,YARD.z)+.1,YARD.z+g.tap[1]);yard.ring.scale.setScalar(.55*(1+.25*Math.sin(a*6)))}
    ph=run&&(g.ph||g.fast)?1:0;fast=run&&g.fast;yard.cap=run?g.cap:null;if(!run)yard.ring.visible=false}
   else yard.cap=null;
   const inBlock=Math.hypot(yard.D.position.x-(YARD.x+3.5),yard.D.position.z-(YARD.z-1.25))<1.5||(fast&&nearY);
   yard.mats.forEach(m=>{m.opacity=1-.3*ph;m.depthWrite=!ph});
   const kk=Math.floor(a*12);yard.ghosts.forEach(({g,m},i)=>{g.visible=nearY&&!!ph;if(!g.visible)return;m.opacity=.36-i*.06;
    g.position.copy(yard.D.position);g.rotation.copy(yard.D.rotation);const j=(.22+(inBlock?.05+.12*Math.sin(kk*2.7+i):0))*.55;g.position.x+=(i?2:1)*j;g.position.z+=(i?.5:.25)*j;
    g.children.forEach((c,ci)=>{if(yard.wheels.includes(yard.D.children[ci]))c.rotation.copy(yard.D.children[ci].rotation)})})}
  // phasing look: rover fades to see-through, tinted ghosts slip sideways in small choppy steps (no flashing)
  const k=Math.floor(a*12);roverMats.forEach(m=>{m.opacity=1-.3*glitch;m.depthWrite=glitch<.05});
  ghosts.forEach(({g,m},i)=>{g.visible=glitch>.05;if(!g.visible)return;m.opacity=(.38-i*.06)*glitch;
   g.position.copy(R.position);g.quaternion.copy(R.quaternion);g.children[0]&&g.children[0].position.copy(body.position);
   // steady offset while phase mode is on; it only slips around while actually passing through something
   const j=.22+act*(.05+.12*Math.sin(k*2.7+i));g.position.x+=(i?2:1)*j*glitch;g.position.z+=(i?.5:.25)*j*glitch;
   g.children.forEach((c,ci)=>{if(c.rotation&&wheels.includes(R.children[ci]))c.rotation.copy(R.children[ci].rotation)})})}
 function render(){
  renderer.shadowMap.needsUpdate=true;
  renderer.setRenderTarget(rtC);renderer.render(scene,cam);
  sprites.forEach(s=>s.visible=false);const gv=ghosts.map(o=>o.g.visible);ghosts.forEach(o=>o.g.visible=false);if(marker.visible){marker.userData.v=1;marker.visible=false}
  scene.overrideMaterial=normMat;const bg=scene.background;scene.background=null;renderer.setClearColor(0x8080ff,1);
  renderer.setRenderTarget(rtN);renderer.clear();renderer.render(scene,cam);
  scene.overrideMaterial=null;scene.background=bg;sprites.forEach(s=>s.visible=true);ghosts.forEach((o,i)=>o.g.visible=gv[i]);if(marker.userData.v){marker.visible=true;marker.userData.v=0}
  // text mask: only layer 1, alpha marks where text is
  {const bg2=scene.background;scene.background=null;cam.layers.set(1);renderer.setClearColor(0x000000,0);renderer.setRenderTarget(rtT);renderer.clear();renderer.render(scene,cam);cam.layers.set(0);cam.layers.enable(1);scene.background=bg2}
  renderer.setRenderTarget(null);renderer.render(pscene,pcam)}
 function frame(now){
  if(mode!=='game'){raf=0;return}raf=requestAnimationFrame(frame);
  const dt=Math.min(.05,(now-(last||now))/1000);last=now;T+=dt;acc+=dt;let tick=false;
  if(acc>=1/12){acc%=1/12;tick=true}
  update(dt);
  if(!S.twos||tick||reduce){const a=S.twos?Math.floor(T*12)/12:T;pose(a);U.t.value=Math.floor(T*12)%97}
  glitch+=((phasing||phaseOn?1:0)-glitch)*Math.min(1,dt*8);act+=((phasing?1:0)-act)*Math.min(1,dt*8);
  audio.update(rov.v,glitch);
  render()}
 const start=()=>{if(!raf){last=0;raf=requestAnimationFrame(frame)}};
 resize();applyLook();document.fonts.ready.then(()=>{redraw.forEach(f=>f());anim.caption.draw(PALS[S.palette]);anim.years.forEach(f=>f(PALS[S.palette]))});pose(0);snapCam();renderer.compile(scene,cam);render();
 G={start,resize,applyLook,snapCam,pose,render};return G;
}

/* ---------- panel + stamps ---------- */
function stamp(id){if(stamps.has(id))return;stamps.add(id);drawStamps();audio.chime()}
function drawStamps(){$('sc').textContent=stamps.size+'/'+Z.length;const sd=$('sd');sd.textContent='';
 for(const q of Z){const i=document.createElement('i');if(stamps.has(q.id))i.className='on';i.title=q.title;sd.append(i)}}
function showPanel(q){shown=q.id;$('pk').textContent=q.kind;$('pt').textContent=q.title;const b=$('pb');b.textContent='';
 if(q.body)for(const t of[].concat(q.body)){const p=document.createElement('p');p.textContent=t;b.append(p)} // a string, or one per paragraph
 if(q.tags){const d=document.createElement('div');d.className='tags';q.tags.forEach(t=>{const s=document.createElement('span');s.textContent=t;d.append(s)});b.append(d)}
 if(q.list){const u=document.createElement('ul');q.list.forEach(t=>{const l=document.createElement('li');l.textContent=t;u.append(l)});b.append(u)}
 if(q.links){const p=document.createElement('p');p.className='plinks';q.links.forEach((l,i)=>{if(i)p.append(' · ');const a=document.createElement('a');a.textContent=l.label;a.href=l.href;
  if(/^https?:/.test(l.href)){a.target='_blank';a.rel='noopener noreferrer'}p.append(a)});b.append(p)}
 const go=q.more?[[q.more,q.sec==='work'?'All projects →':'Full experience →']]:[];
 if(go.length){const p=document.createElement('p');p.className='pgo';
  for(const[href,txt]of go){const a=document.createElement('a');a.className='cs';a.href=href;a.textContent=txt;
   // leave the game first, then open the page
   a.onclick=e=>{e.preventDefault();leaveTo(href)};p.append(a)}b.append(p)}
 $('panel').hidden=false}
function hidePanel(){shown=null;$('panel').hidden=true}
// resizable description box: drag the top-right corner; it stays anchored bottom-left.
// The size is remembered; double-click the grip to go back to the default.
{const pn=$('panel'),hd=$('presize'),KEY='play-panel-size';
 const apply=(w,h)=>{const r=pn.getBoundingClientRect();
  w=Math.max(260,Math.min(w,innerWidth-r.left-16));h=Math.max(160,Math.min(h,r.bottom-70));
  pn.style.width=w+'px';pn.style.height=h+'px';pn.style.maxHeight='none'};
 let saved=null;try{saved=JSON.parse(localStorage.getItem(KEY)||'null')}catch{}
 // the box is hidden until first opened, so apply the saved size when it shows
 new MutationObserver(()=>{if(!pn.hidden&&saved){apply(saved[0],saved[1]);saved=null}}).observe(pn,{attributes:true,attributeFilter:['hidden']});
 let st=null;
 hd.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();hd.setPointerCapture(e.pointerId);hd.classList.add('on');
  const r=pn.getBoundingClientRect();st={x:e.clientX,y:e.clientY,w:r.width,h:r.height}});
 hd.addEventListener('pointermove',e=>{if(st)apply(st.w+e.clientX-st.x,st.h-(e.clientY-st.y))});
 const end=()=>{if(!st)return;st=null;hd.classList.remove('on');const r=pn.getBoundingClientRect();try{localStorage.setItem(KEY,JSON.stringify([r.width,r.height]))}catch{}};
 hd.addEventListener('pointerup',end);hd.addEventListener('pointercancel',end);
 hd.addEventListener('dblclick',()=>{pn.style.width=pn.style.height=pn.style.maxHeight='';saved=null;try{localStorage.removeItem(KEY)}catch{}});}
const kv=new THREE.Vector3();
function popKey(){const k=$('ikey');k.classList.remove('pop');void k.offsetWidth;k.classList.add('pop')}
// floating "E Read" key prompt above the landmark you're next to
let keyFor=null;
function placeKey(cam){const k=$('ikey');
 if(!near||shown===near.id){k.hidden=true;keyFor=null;return}
 if(near.id!==keyFor){keyFor=near.id;popKey()}
 kv.set(near.x+(near.kx||0),H(near.x,near.z)+(near.ky||3.5),near.z).project(cam);
 const c=document.querySelector('#game canvas');k.style.left=((kv.x+1)/2*c.clientWidth)+'px';k.style.top=Math.max(110,(1-kv.y)/2*c.clientHeight)+'px';k.hidden=false}
const dv=new THREE.Vector3();let demoCap='';
// phones have no joystick or Phase button: tap the ground and the rover drives there, through anything in the way
const T_GO='Tap the ground to drive there';
const DEMO_CAP=matchMedia('(pointer:coarse)').matches?{W:T_GO,A:T_GO,D:T_GO,S:T_GO,click:T_GO,shift:'It drives right through things',travel:'Fast travel from the bar below'}
 :{click:'Click the ground to drive there',shift:'Hold <kbd>Shift</kbd> to phase through things',travel:'Fast travel from the bar below'};
let demoStep=-1;
function placeDemo(cam){const el=$('demoCap');if(!yard.cap||mode!=='game'){el.hidden=true;demoStep=-1;return}
 // move in 12 fps steps, like everything else in the world
 {const k=Math.floor(performance.now()/(1000/12));if(S.twos&&!reduce&&k===demoStep&&!el.hidden)return;demoStep=k}
 const c=yard.cap;if(c!==demoCap){demoCap=c;el.innerHTML=DEMO_CAP[c]||('<span class="keys">'+['W','A','S','D'].map(k=>`<kbd class="${k===c?'on':''}">${k}</kbd>`).join('')+'</span> Drive')}
 const P=yard.D.position;dv.set(P.x,P.y+2.6,P.z).project(cam);if(dv.z>1){el.hidden=true;return}
 const cv=document.querySelector('#game canvas');el.style.left=((dv.x+1)/2*cv.clientWidth)+'px';el.style.top=((1-dv.y)/2*cv.clientHeight)+'px';el.hidden=false}
function readNear(){if(!near)return;if(shown===near.id)hidePanel();else{showPanel(near);audio.blip()}}
$('ikey').onclick=()=>{readNear();document.querySelector('#game canvas').focus()};
$('pclose').onclick=()=>{hidePanel();G&&document.querySelector('#game canvas').focus()};
drawStamps();

/* ---------- travel ---------- */
{const t=$('travel');t.textContent='';for(const[n,s]of TRAVEL){const b=document.createElement('button');b.dataset.s=s;b.textContent=n;t.append(b)}}
// fast travel: drive there at speed, phasing through anything on the way
$('travel').onclick=e=>{const b=e.target.closest('button');if(!b||b.getAttribute('aria-current')==='true')return;const p=SPAWN[b.dataset.s];
 target={x:p[0],z:p[1],fast:true};document.querySelector('#game canvas').focus()};
const seen=new Set();
function markBar(){const a=AREAS.find(q=>q.id===curArea),sec=a&&a.sec;document.querySelectorAll('#travel button').forEach(b=>b.setAttribute('aria-current',b.dataset.s===sec))}
let areaT=0;function showArea(a){const el=$('area');el.querySelector('small').textContent=seen.has(a.id)?'Now entering':'New area';seen.add(a.id);el.querySelector('b').textContent=a.n;
 el.hidden=false;el.classList.remove('in','out');void el.offsetWidth;el.classList.add('in');clearTimeout(areaT);areaT=setTimeout(()=>{el.classList.add('out');areaT=setTimeout(()=>{el.hidden=true;el.classList.remove('out')},500)},2600)}
function spawn(sec){const p=sec==='hero'||!SPAWN[sec]?SPAWN.yard:SPAWN[sec];rov.x=p[0];rov.z=p[1];rov.h=p[2];rov.v=0;rov.y=H(p[0],p[1]);rov.vy=0;rov.air=false}

/* ---------- input ---------- */
addEventListener('keydown',e=>{if(mode!=='game')return;
 // keys inside Settings drive its controls, except Shift, so you can audition the phase sound right there
 if(e.target.closest&&e.target.closest('#look')&&!/^Shift/.test(e.code))return;
 if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();keys[e.code]=true;
 if(e.code==='KeyE'){if(!e.repeat)readNear();return}
 if(e.code==='KeyM'){if(!e.repeat)toggleMute();return}
 if(e.code==='Escape'){if(shown)hidePanel();else toggle()}});
addEventListener('keyup',e=>{keys[e.code]=false});
{const b=$('phb'),on=v=>{phaseBtn=v;b.classList.toggle('on',v)};b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);on(true)});['pointerup','pointercancel','lostpointercapture'].forEach(t=>b.addEventListener(t,()=>on(false)))}
addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
{const j=$('joy'),k=j.querySelector('b');let id=null;
 const mv=e=>{const r=j.getBoundingClientRect();let x=(e.clientX-r.left)/r.width*2-1,y=(e.clientY-r.top)/r.height*2-1;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}joy={x,y};k.style.transform=`translate(${x*35}px,${y*35}px)`};
 j.addEventListener('pointerdown',e=>{id=e.pointerId;j.setPointerCapture(id);mv(e)});
 j.addEventListener('pointermove',e=>{if(e.pointerId===id)mv(e)});
 const up=()=>{id=null;joy={x:0,y:0};k.style.transform=''};j.addEventListener('pointerup',up);j.addEventListener('pointercancel',up)}

/* ---------- settings panel ---------- */
const seg=(el,opts,key,on)=>{el.textContent='';for(const[v,n]of opts){const b=document.createElement('button');b.dataset.v=v;b.textContent=n;b.setAttribute('aria-pressed',S[key]===v);el.append(b)}
 el.onclick=e=>{const v=e.target.closest('button')?.dataset.v;if(!v)return;on(v);syncUI();G&&G.applyLook();save()}};
seg($('segStyle'),[['ink','Ink'],['halftone','Halftone'],['sketch','Sketch']],'style',v=>{S={...S,style:v,...PRESETS[v]}});
seg($('segPal'),[['slate','Slate'],['moonlit','Moonlit'],['paper','Paper']],'palette',v=>{S.palette=v});
// music style switches live with a crossfade
seg($('segMusic'),Object.entries(MUSIC).map(([id,m])=>[id,m.name]),'music',v=>{S.music=v;audio.setMusic(v)});
if(!MUSIC[S.music])S.music=DEFAULT_MUSIC;
seg($('segPhase'),Object.entries(PHASE).map(([id,m])=>[id,m.name]),'phaseSound',v=>{S.phaseSound=v;audio.setPhase(v)});
if(!PHASE[S.phaseSound])S.phaseSound=DEFAULT_PHASE;
audio.setPhase(S.phaseSound);
// volume sliders, shown as percentages
const VOL=['musicVol','sfxVol'];
const showVol=k=>{$(k).value=S[k];$('o_'+k).textContent=Math.round(S[k]*100)+'%'};
VOL.forEach(k=>$(k).addEventListener('input',e=>{S[k]=+e.target.value;showVol(k);audio.setVolumes(S.musicVol,S.sfxVol);save()}));
audio.setVolumes(S.musicVol,S.sfxVol);
const SL=['outline','dot','offset','grain'];
function syncUI(){VOL.forEach(showVol);for(const k of SL){$(k).value=S[k];$('o_'+k).textContent=(+S[k]).toFixed(k==='grain'?2:1)}$('twos').checked=S.twos;
 document.querySelectorAll('#segStyle button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===S.style));
 document.querySelectorAll('#segPal button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===S.palette));
 document.querySelectorAll('#segMusic button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===S.music));
 document.querySelectorAll('#segPhase button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===S.phaseSound))}
SL.forEach(k=>$(k).addEventListener('input',e=>{S[k]=+e.target.value;$('o_'+k).textContent=S[k].toFixed(k==='grain'?2:1);G&&G.applyLook();save()}));
$('twos').onchange=e=>{S.twos=e.target.checked;save()};
$('reset').onclick=()=>{S={...DEF};syncUI();G&&G.applyLook();audio.setMusic(S.music);audio.setPhase(S.phaseSound);audio.setVolumes(S.musicVol,S.sfxVol);save()};
/* ---------- sound on/off ---------- */
function syncMute(){const b=$('mute');b.setAttribute('aria-pressed',audio.muted);b.setAttribute('aria-label',audio.muted?'Turn sound on':'Mute sound');b.title=(audio.muted?'Sound off':'Sound on')+' (M)'}
function toggleMute(){audio.setMuted(!audio.muted);syncMute()}
$('mute').onclick=()=>{toggleMute();document.querySelector('#game canvas')?.focus()};
syncMute();

$('copy').onclick=async()=>{const txt=JSON.stringify(S);try{await navigator.clipboard.writeText(txt);$('copied').textContent='Copied'}catch{$('copied').textContent=txt}};
syncUI();

/* ---------- mode switch ---------- */
// painted circles: smooth, slightly hand-drawn round shape, paint thinning a little at the rim
function splashURI(seed){
 const N=96,pts=[];
 for(let i=0;i<N;i++){const a=i/N*Math.PI*2,rr=88+Math.sin(a*2+seed)*3.5+Math.sin(a*3+seed*1.7)*2;pts.push([Math.cos(a)*rr,Math.sin(a)*rr])}
 let d='';for(let i=0;i<N;i++){const p=pts[i],q=pts[(i+1)%N],m=[(p[0]+q[0])/2,(p[1]+q[1])/2];d+=(i?'Q':'M'+((pts[N-1][0]+p[0])/2).toFixed(1)+' '+((pts[N-1][1]+p[1])/2).toFixed(1)+'Q')+p[0].toFixed(1)+' '+p[1].toFixed(1)+' '+m[0].toFixed(1)+' '+m[1].toFixed(1)}
 return 'url("data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200"><defs><radialGradient id="g" r="0.5" cx="0.5" cy="0.5"><stop offset=".9" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity=".72"/></radialGradient></defs><path d="${d}Z" fill="url(#g)"/></svg>`)+'")'}
const SPL=[splashURI(7),splashURI(4242)];
function splash(el,uri,out,ms=440){
 return new Promise(res=>{
  const b=(from||$('play')).getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2;
  const R=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y))+20,Sz=R/.42;
  const st=el.style;st.maskImage=st.webkitMaskImage=uri;
  const set=e=>{const s=Math.max(.01,e*Sz);st.maskSize=st.webkitMaskSize=`${s}px ${s}px`;st.maskPosition=st.webkitMaskPosition=`${x-s/2}px ${y-s/2}px`};
  const dur=reduce?1:ms,steps=out&&ms>440?7:6,t0=performance.now();set(out?0:1);
  const f=now=>{const p=Math.min(1,(now-t0)/dur),q=Math.ceil(p*steps)/steps,e=1-Math.pow(1-q,2.4);set(out?e:1-e);p<1?requestAnimationFrame(f):res()};
  requestAnimationFrame(f)})}
// Before the splash, the Play button (intro or corner) presses in and springs
// back while a muffled black pulse spreads from it: blurred, grainy rings rather
// than clean lines. Smooth, not on twos. The splash starts as the button springs
// back, so the pulse keeps spreading over it and the two flow together.
// Leaving (the home button), the same pulse runs inwards, quicker: the rings close
// in on the button, it presses in as they arrive and a gentle, wide pulse
// kicks back out, then the splash shrinks into it.
const MUFFLE='url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="140" height="140"><filter id="f"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="4" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.5 1.15"/></filter><rect width="100%" height="100%" filter="url(#f)"/></svg>')+'")';
function pulse(btn,inward=false){
 const svg=btn&&btn.querySelector('svg');if(reduce||!svg)return Promise.resolve();
 const b=btn.getBoundingClientRect(),D=b.width,cx=b.left+D/2,cy=b.top+D/2;
 const EASE='cubic-bezier(.16,1,.3,1)';
 const layer=(css)=>{const el=document.createElement('div');el.setAttribute('aria-hidden','true');
  Object.assign(el.style,{position:'fixed',left:cx+'px',top:cy+'px',width:D+'px',height:D+'px',borderRadius:'50%',pointerEvents:'none',zIndex:61,
   transform:'translate(-50%,-50%)',opacity:0,boxSizing:'border-box',maskImage:MUFFLE,webkitMaskImage:MUFFLE,maskSize:'140px',webkitMaskSize:'140px'},css);
  document.body.append(el);return el};
 // a soft dark swell around the button (clear in the middle so the button stays clean)
 const bloom=layer({background:'radial-gradient(circle, rgba(11,13,18,0) 30%, rgba(11,13,18,.95) 39%, rgba(11,13,18,.45) 54%, rgba(11,13,18,0) 72%)',filter:'blur(6px)'});
 const ring=(w,bl)=>layer({border:`${w}px solid #0b0d12`,filter:`blur(${bl}px)`});
 const r1=ring(8,3),r2=ring(12,6);
 // quick press in, then spring back past rest
 svg.animate([{transform:'scale(1)',easing:'cubic-bezier(.4,0,.6,1)'},{transform:'scale(.9)',offset:.35,easing:'cubic-bezier(.2,1.6,.4,1)'},{transform:'scale(1)'}],{duration:inward?360:420,delay:inward?170:0});
 // size eases out; opacity holds, then fades over the last part
 const grow=(el,to,dur,delay,o0,inn=inward)=>{
  if(inn){ // wide and faint, closing in and darkening, gone as it reaches the button
   const sz=el.animate([{width:D*to+'px',height:D*to+'px'},{width:D+'px',height:D+'px'}],{duration:dur,delay,easing:'cubic-bezier(.55,0,.75,.4)',fill:'both'});
   el.animate([{opacity:0},{opacity:o0,offset:.6},{opacity:0}],{duration:dur,delay,easing:'cubic-bezier(.4,0,.6,1)',fill:'both'});return sz}
  const sz=el.animate([{width:D+'px',height:D+'px'},{width:D*to+'px',height:D*to+'px'}],{duration:dur,delay,easing:EASE,fill:'both'});
  el.animate([{opacity:o0},{opacity:o0,offset:.3},{opacity:0}],{duration:dur,delay,easing:'cubic-bezier(.4,0,.6,1)',fill:'both'});return sz};
 const kick=[];
 if(inward){const kb=layer({background:bloom.style.background,filter:'blur(8px)'}),kr=ring(7,5);kick.push(kb,kr)}
 const anims=inward?[grow(r2,3.6,300,0,.8),grow(r1,2.6,270,30,1),grow(bloom,2.5,240,60,1),
   // the kickback: a gentle, wide outward pulse as the rings land
   grow(kick[0],2.8,650,200,.55,false),grow(kick[1],3,700,205,.5,false)]
  :[grow(bloom,2.5,650,90,1),grow(r1,2.6,700,110,1),grow(r2,3.6,850,190,.8)];
 Promise.all(anims.map(a=>a.finished)).catch(()=>{}).then(()=>[bloom,r1,r2,...kick].forEach(e=>e.remove()));
 return new Promise(res=>setTimeout(res,inward?400:340))}
const unmask=el=>{const st=el.style;st.maskImage=st.webkitMaskImage='none'};
function pop(out){if(reduce)return;document.querySelectorAll('#main section,#main article,header nav').forEach((el,i)=>{const f=[{transform:'none',opacity:1},{transform:`rotate(${i%2?2:-2}deg) scale(.94)`,opacity:.4}];el.animate(out?f:f.reverse(),{duration:300,delay:i*30,easing:'steps(3,end)'})})}
let siteScroll=0;
// where the enter splash spreads from: the Play button, or the intro's big button on first load
let from=null;
async function toggle(go,origin){
 if(busy)return;busy=true;
 if(mode==='site'){
  // every visit starts fresh in the Tutorial playground, whatever page or section the site is on
  siteScroll=scrollY;if(!audio.playing)audio.start(S.music);initGame();spawn('yard');yard.pending=true;yard.px=yard.pz=undefined;target=null;insideT=0;ghost.clear();G.snapCam();G.pose(0);
  from=origin||null;await pulse(from||$('play'));pop(true);$('w1').style.visibility='visible';await splash($('w1'),SPL[0],true,540);
  const gm=$('game');gm.style.maskImage=gm.style.webkitMaskImage=SPL[1];gm.style.maskSize=gm.style.webkitMaskSize='0px 0px';
  gm.classList.add('painting');mode='game';document.body.classList.add('playing');G.resize();G.start();curArea=null;$('play').setAttribute('aria-label','Back to the site');
  await splash(gm,SPL[1],true,540);unmask(gm);gm.classList.remove('painting');$('w1').style.visibility='hidden';from=null;document.querySelector('#game canvas').focus();
 }else{
  hidePanel();audio.stop();await pulse($('play'),true);
  const w=$('w1');w.style.maskImage=w.style.webkitMaskImage='none';w.style.visibility='visible';
  // back to the site exactly where the visitor left it (an "All projects" or "Full experience" link opens that page instead)
  if(go)navigate(go);
  else{document.documentElement.style.scrollBehavior='auto';scrollTo(0,siteScroll);document.documentElement.style.scrollBehavior=''}
  const gm=$('game');gm.classList.add('painting');await splash(gm,SPL[1],false);gm.classList.remove('painting');
  mode='site';document.body.classList.remove('playing');yard.cap=null;$('demoCap').hidden=true;$('ikey').hidden=true;unmask(gm);$('play').setAttribute('aria-label','Enter play mode');
  for(const k in keys)keys[k]=false;target=null;
  await splash(w,SPL[0],false);w.style.visibility='hidden';pop(false);$('play').focus();
 }
 busy=false}
// leave the game and open a page of the site
function leaveTo(href){if(mode==='game')toggle(href);else navigate(href)}

// preload the world in the background once the page is idle
(window.requestIdleCallback||(f=>setTimeout(f,600)))(()=>{try{initGame()}catch(e){console.error(e)}});

api={toggle:(origin)=>toggle(undefined,origin),
 // the intro's settings card: its picks become the game's settings
 apply:(p)=>{S={...S,...p};syncUI();G&&G.applyLook();audio.setMusic(S.music);save()},
 listen:(on)=>{if(mode!=='site')return;if(on)audio.start(S.music);else audio.stop()}};
return api;
}
