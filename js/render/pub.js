// Citadel Edge. Geometry shares the town grid, two world units per tile.
// All the static fittings use the same pair of merged meshes as the level.
import * as THREE from 'three';
import {Parts,geo} from './kit.js';
import * as prop from './props.js';
import {PubGuests} from './pubGuests.js';
import {displayModel,loadModels} from './models.js';
import {pubFloor,barMarquee,cityPane,tableProjection,riftSeal,terminalDisplay,citizenDisplay,clubScreen,guestFrame,fascia} from './pubArt.js';

const pi=Math.PI, tau=2*pi, flat=[pi/2,0,0];
const iron='#25253d', midnight='#111427', brass='#626987', gilt='#f5be71', wood='#3a3048',
  lacquer='#893143', plum='#893056', petrol='#226075', amber='#ffb458', jade='#5bead5';
const cube=geo.box(1,1,1,0);
function box(p,c,x,y,z,w,h,d,r,lit=false){
  p[lit?'lit':'add'](cube,c,{p:[x,y,z],s:[w,h,d],r});
}
function light(p,c,x,y,z,w,h,d,r){box(p,c,x,y,z,w,h,d,r,true)}
function drum(p,c,x,y,z,a,b,h,n=16,lit=false){
  p[lit?'lit':'add'](geo.cyl(a,b,h,n),c,{p:[x,y,z]});
}
function rod(p,c,start,end,radius,taper=1,lit=false,n=8){
  const a=new THREE.Vector3(...start),b=new THREE.Vector3(...end);
  const v=b.clone().sub(a);
  const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().normalize());
  const bar=geo.cyl(radius*taper,radius,v.length(),n);
  bar.applyQuaternion(q);
  p[lit?'lit':'add'](bar,c,{p:a.lerp(b,.5).toArray()});
}
function hoop(p,color,x,y,z,r,t,lit=false,vertical=false){
  p[lit?'lit':'add'](new THREE.TorusGeometry(r,t,5,32),color,{p:[x,y,z],r:vertical?undefined:flat});
}
function projector(level,p,x,z,ink) {
  for(const [y,r,h,col] of [[.1,1,.19,midnight],[.24,.89,.1,brass],[.34,.85,.12,iron],[.45,.69,.11,petrol]]){
    drum(p,col,0,y,0,r,r+.04,h,16);
  }
  for(const [r,y] of [[.92,.21],[.69,.5],[.54,.57]])hoop(p,ink,0,y,0,r,.025,true);
  for(let i=0;i<8;i++){
    const q=p.at([0,0,0],i*pi/4);
    box(q,midnight,0,.36,.84,.32,.27,.23);
    light(q,ink,0,.505,.84,.23,.036,.076);
  }
  level.glow(x,.62,z,ink,2.6,.62,.05);
  level.addLight(x,1.7,z,ink,.87);
}


function bezel(p,x,y,z,w,h,yaw,ink){
  const q=p.at([x,0,z],yaw);
  box(q,iron,0,y,-.12,w+.19,h+.2,.2);
  for(const s of [-1,1]){
    light(q,ink,0,y+s*(h/2+.03),0,w+.1,.04,.04);
    box(q,brass,s*(w/2+.06),y,0,.065,h+.14,.07);
  }
}

function feed(level,p,name,x,y,z,w,h,yaw=0,ink='#61dcff'){
  bezel(p,x,y,z,w,h,yaw,ink);
  const mesh=clubScreen(name,w,h);mesh.position.set(x,y,z);mesh.rotation.y=yaw;
  level.group.add(mesh);
}

function windowBay(level,p,x,z,width,yaw,seed){
  const q=p.at([x,0,z],yaw);
  const glass=cityPane(width,3.98,seed);
  glass.rotation.y=yaw;
  glass.position.set(x,2.99,z);
  level.group.add(glass);
  box(q,iron,0,.48,.08,width,.96,.29);
  box(q,wood,0,1.02,.16,width,.14,.37);
  for(const d of [0,.5,1]){
    box(q,iron,(d-.5)*width,2.94,.08,.115,4,.15);
    box(q,brass,(d-.5)*width,2.94,.175,.044,4,.06);
  }
  for(const y of [1.16,4.25,4.92])box(q,iron,0,y,.08,width,.121,.15);
  light(q,'#55daff',0,1.15,.17,width-.16,.032,.03);
  light(q,'#975efa',0,4.26,.17,width-.16,.046,.036);
  light(q,'#ef77d9',0,4.94,.17,width-.16,.052,.036);
  for(const s of [-1,1]){
    box(q,wood,s*(width/2-.16),2.6,.24,.34,5.2,.42);
    for(const h of [.34,1,4.22,4.84])box(q,brass,s*(width/2-.16),h,.24,.39,.13,.49);
  }
}

// Use only exposed edges. The two walls away from the isometric camera
// are full height, while the near walls cut away to a rail.
function balconies(p,town){
  for(const a of town.areas){
    const {x,y,w,h,ink}=a;
    const cx=x*2+w,cz=y*2+h;
    box(p,midnight,cx,-.32,cz,w*2,.6,h*2);
    if(!a.link)box(p,'#181b32',cx,-4.62,cz,w*2-.4,8.2,h*2-.4);
    const edge=(axis,dir,n,tx,ty)=>{
      const wall=!a.link&&!a.outdoor&&a.id!=='plaza'&&dir<0;
      const yaw=axis?pi/2:0;
      for(let i=0;i<n;i++){
        const u=tx+(axis?0:i),v=ty+(axis?i:0);
        if(town.areaAt(u+(axis?dir:0),v+(axis?0:dir)))continue;
        const side=p.at([u*2+1+(axis?dir:0),0,v*2+1+(axis?0:dir)],yaw);
        const sign=dir;
        box(side,iron,0,-.45,0,2,.9,.37);
        light(side,ink,0,-.31,sign*.2,1.93,.047,.04);
        if(!a.link){
          for(let row=0;row<4;row++)for(let j=0;j<4;j++){
            const lit=(u+2*v+5*row+j*7)%9;
            if(lit<2)continue;
            light(side,lit===2?ink:lit===4?'#535486':'#293154',-.65+j*.43,-1.18-row*1.38,sign*.03,.25,.45,.055);
          }
          box(side,iron,0,-1.79,0,2,.18,.21);
          box(side,iron,-.87,-3.23,0,.21,4.8,.19);
        }
        if(wall){
          box(side,midnight,0,2.48,-.16,2,4.97,.4);
          box(side,'#2b2b42',0,2.62,.077,1.96,4.41,.095);
          for(const k of [0,1])box(side,iron,k-.51,2.6,.15,.95,4.18,.09);
          for(const t of [.24,4.97])box(side,brass,0,t,0,2,.22,.6);
          for(const t of [.48,4.68])light(side,ink,0,t,.21,1.92,.045,.03);
          box(side,midnight,0,5.2,0,2,.22,.74);
          light(side,ink,0,5.325,.22,1.99,.03,.079);
        }else{
          box(side,iron,0,.15,0,2,.3,.23);
          box(side,brass,0,.6,0,2,.065,.112);
          for(const s of [-1,1])box(side,brass,s*.936,.42,0,.106,.52,.13);
          light(side,ink,0,.64,0,1.95,.026,.093);
        }
      }
    };
    edge(0,-1,w,x,y);edge(0,1,w,x,y+h-1);
    edge(1,-1,h,x,y);edge(1,1,h,x+w-1,y);
  }
}

function lightbox(level,p,x,y,z,w,ink,title,caption,yaw=0) {
  const mesh=fascia(title,caption,w,ink);
  bezel(p,x,y,z,w,w*168/768,yaw,ink);
  mesh.position.set(x,y,z);mesh.rotation.y=yaw;level.group.add(mesh);
}

// Dimensions are the clear space between brackets. Weapons point along
// local Y in hand, so lay them sideways with the broad face toward the street.
function shopWall(level,q,x,z,arms,ink) {
  const slots=[];
  if(arms){
    const columns=[
      ['weapon/9-0','weapon/21','weapon/23-0'],
      ['weapon/14','weapon/12','weapon/22']
    ];
    for(const [col,weapons] of columns.entries()){
      const dx=col?2.22:-2.22;
      for(const [row,key] of weapons.entries()){
        const y=1.07+row*1.06;
        box(q,'#19192b',dx,y,.88,4.14,1,.085);
        for(const s of [-1,1]){
          box(q,brass,dx+s*1.22,y,.967,.094,.79,.12);
          light(q,ink,dx+s*1.22,y-.362,1.038,.103,.063,.028);
        }
        // The guns' grip points down their local +Z axis.
        slots.push({key,dx,y,w:3.73,h:.88,rotation:[0,col?pi/2:-pi/2,-pi/2]});
      }
    }
  }else{
    // Three breastplates on display forms and a separate shelf of helmets.
    for(const [i,key] of ['cloth/52','cloth/34','cloth/35'].entries()){
      const dx=(i-1)*2.84;
      box(q,brass,dx,1.21,1.09,.14,1.54,.23);
      box(q,iron,dx,.48,1.29,1.24,.15,.88);
      light(q,ink,dx,.5,1.74,.96,.026,.026);
      slots.push({key,dx,y:1.30,w:2.54,h:1.43,rotation:[0,.15,0]});
    }
    box(q,iron,0,2.16,1.41,8.58,.14,1.19);
    light(q,ink,0,2.19,2.02,8.49,.038,.036);
    for(const [i,key] of ['helm/52','helm/23','helm/42','helm/40','helm/43'].entries()){
      const dx=(i-2)*1.67;
      drum(q,brass,dx,2.27,1.52,.42,.48,.097,12);
      slots.push({key,dx,y:2.31,w:1.47,h:1.28,rotation:[0,.31-i*.06,0],shelf:true});
    }
  }
  // Start only on entry to town. A quick dive can dispose this level while
  // the GLBs are in flight. Subsequent visits reuse the equipment cache.
  loadModels(slots.map(slot=>slot.key),false).then(()=>{
    if(level.disposed)return;
    for(const {key,dx,y,w,h,rotation,shelf} of slots){
      const model=displayModel(key);
      if(!model)continue;
      model.rotation.set(...rotation,'ZXY');
      const bounds=new THREE.Box3().setFromObject(model,true);
      const size=bounds.getSize(new THREE.Vector3());
      const center=bounds.getCenter(new THREE.Vector3());
      const scale=Math.min(w/size.x,h/size.y,1.42/size.z);
      model.scale.setScalar(scale);
      model.position.set(x+dx-center.x*scale,y-(shelf?bounds.min.y:center.y)*scale,
        z+(shelf?1.56-center.z*scale:1.05-bounds.min.z*scale));
      level.group.add(model);
    }
  });
}

// Open-sided vendors face the marked lane. A short awning shades the
// stock without hiding the Citizen or the merchandise at the counter.
function streetMarket(level,p,town) {
  const stalls=town.npcs.filter(n=>n.id==='arms'||n.id==='armor');
  for(const n of stalls){
    const arms=n.id==='arms', ink=arms?amber:'#61ccff';
    const x=n.tx*2+1,z=n.ty*2-3, q=p.at([x,0,z]);
    const paint=arms?'#9e4328':'#24508b';
    box(q,iron,0,2.23,0,9.82,4.46,1.3);
    box(q,midnight,0,2,.68,9.55,3.45,.09);
    for(let j=-7;j<=7;j++){
      box(q,'#36394e',j*.6,1.77,.76,.54,2.61,.11);
      light(q,ink,j*.6,.55,.83,.23,.058,.045);
    }
    for(const s of [-1,1]){
      box(q,paint,s*4.69,2.41,.17,.44,4.82,1.63);
      light(q,ink,s*4.69,2.7,1.01,.09,3.74,.06);
      rod(q,brass,[s*4.65,3.25,.95],[s*4.65,4.82,2.27],.077);
      for(let k=0;k<3;k++)box(q,brass,s*4.69,1.22+k*.24,1.02,.39,.086,.11);
    }
    for(let j=-5;j<=5;j++){
      box(q,j%2?paint:iron,j*.95,5,.72,.94,.15,3.2,[.106,0,0]);
      box(q,j%2?paint:iron,j*.95,4.67,2.29,.94,.36,.09);
    }
    light(q,ink,0,4.48,2.32,10.45,.08,.08);
    lightbox(level,p,x,5.58,z+1.78,7.69,ink,arms?n.name.toUpperCase():'SHIBUYA MALL',arms?'0 1   /   W E A P O N S':'C R A S H E R    /    A R M O R');
    shopWall(level,q,x,z,arms,ink);
    level.addLight(x,3.5,z+2.25,ink,1.55);
    level.glow(x,4.58,z+2.41,ink,3.5,.19);
  }
  // Hang a strand of bulbs between the backs of the kiosks.
  const left=stalls[0].tx*2+5,right=stalls[1].tx*2-3;
  for(const x of [left,right])rod(p,iron,[x,4,3],[x,6.6,3],.088);
  const cable=new THREE.CatmullRomCurve3([[left,6.41,3],[(left+right)/2,4.86,3],[right,6.41,3]].map(v=>new THREE.Vector3(...v)));
  p.add(new THREE.TubeGeometry(cable,20,.034,5,false),midnight);
  for(let j=1;j<10;j++){
    const pt=cable.getPoint(j/10);
    const ink=j%2===0?'#ff9064':'#78efff';
    drum(p,iron,pt.x,pt.y-.105,pt.z,.072,.112,.21,8);
    drum(p,ink,pt.x,pt.y-.33,pt.z,.122,.122,.33,8,true);
  }
}
function streetLamp(level,q,x,z,owner){
  const ink=owner==='armor'?'#7adeff':owner==='arms'?amber:'#ffcd82';
  drum(q,iron,0,.23,0,.31,.43,.46,8);
  drum(q,brass,0,1.74,0,.091,.15,2.92,8);
  for(const t of [.48,.77,2.85,3.99])drum(q,iron,0,t,0,.22,.22,.13,8);
  drum(q,ink,0,3.42,0,.156,.156,1.08,8,true);
  drum(q,iron,0,4.13,0,.15,.29,.18,8);
  for(const i of [-1,1])box(q,iron,.18*i,3.41,0,.036,1.13,.063);
  level.glow(x,3.46,z,ink,1.77,.66,.04);
  level.addLight(x,3.25,z,ink,.91);
}
function shippingCase(q,owner){
  const ink=owner==='armor'?'#78d7ff':amber;
  for(const i of [0,1]){
    const s=q.at([0,.36+i*.64,0],i?.14:-.03);
    box(s,iron,0,0,0,1.61,.59,1.22);
    box(s,'#485165',0,.23,0,1.69,.13,1.29);
    for(const k of [-1,1]){
      box(s,midnight,k*.57,0,0,.16,.64,1.32);
      box(s,brass,k*.57,.079,.69,.16,.211,.097);
    }
    for(let j=0;j<3;j++)light(s,ink,-.25+j*.16,-.043,.63,.085,.2,.035,[0,0,-.35]);
  }
}

function walls(level,p,town){
  balconies(p,town);
  streetMarket(level,p,town);
  // Angie's side booths overlook the Citadel.
  windowBay(level,p,10.24,6,7.91,pi/2,193);
  windowBay(level,p,10.24,14,7.91,pi/2,194);
  feed(level,p,'ntv',10.68,3,6,2.43,2.43,pi/2,'#d356fa');
  feed(level,p,'news',10.68,3,14,2.43,2.43,pi/2);
  for(const z of [6,14])level.addLight(11.47,2.89,z,'#c169fd',.89);
  lightbox(level,p,56.91,4.11,22.67,6.65,'#70fff0','RIFT LAB','U A E C     /     Q U A R A N T I N E');
  feed(level,p,'upload',43.7,3.18,22.51,4.61,2.59);
  feed(level,p,'city-map',50,3.15,22.56,4.69,3.31,0,'#52ebcb');
  for(let k=0;k<3;k++)for(const x of [46,53,61]){
    const cable=new THREE.CatmullRomCurve3([[x,3.72,22.25],[x-.7,3.96,22.68],[x-.64,4.61,22.61],[x-1.6,4.94,22.39]].map(v=>new THREE.Vector3(...v)));
    p.add(new THREE.TubeGeometry(cable,12,.038,5,false),k?'#698197':'#47e5c2',{p:[-.13*k,0,0]});
  }
  library(level,p);
  blackMarket(level,p);
}

function districtProp(level,p,kind,x,z){
  if(kind==='beacon'){
    const ink=z<28?(x<26?'#f5bf7b':'#fc65a3'):(x<26?'#79e5ac':'#52ebcc');
    drum(p,iron,0,.26,0,.55,.79,.52,8);
    drum(p,brass,0,.71,0,.39,.49,.43,8);
    drum(p,midnight,0,1.17,0,.33,.35,.86,8);
    for(let j=0;j<3;j++)hoop(p,ink,0,1.01+j*.2,0,.35,.033,true);
    p.lit(geo.oct(.29),ink,{p:[0,1.92,0],s:[.76,1.45,.76]});
    level.addLight(x,2.48,z,ink,1.08);
    level.glow(x,1.89,z,ink,1.62,.5);
  }else{
    const ink='#5ce7d4';
    box(p,iron,0,1.79,0,1.65,3.58,1.13);
    for(const s of [-1,1])box(p,brass,s*.78,1.79,.61,.105,3.61,.17);
    for(let i=0;i<9;i++){
      const y=.25+i*.38;
      box(p,midnight,0,y,.59,1.45,.28,.14);
      for(let k=0;k<5;k++)light(p,(i+k)%3?petrol:ink,-.54+k*.112,y,.675,.057,.044,.015);
      box(p,brass,.29,y,.68,.54,.064,.038);
    }
    light(p,ink,0,3.6,.39,1.46,.036,.23);
    level.glow(x,1.42,z+.67,ink,1.55,.29);
  }
}

function bottle(p,x,y,z,c,h=.46){
  const s=h/.5;
  drum(p,c,x,y+.15*s,z,.083*s,.088*s,.29*s,8);
  drum(p,c,x,y+.327*s,z,.041*s,.083*s,.071*s,8);
  drum(p,c,x,y+.4*s,z,.04*s,.04*s,.12*s,8);
  drum(p,brass,x,y+.475*s,z,.052*s,.052*s,.05*s,8);
  drum(p,'#ebc981',x,y+.17*s,z,.09*s,.09*s,.095*s,8);
  light(p,c,x-.039*s,y+.17*s,z+.076*s,.018*s,.18*s,.014*s);
}
function counterPanel(p,x,width,ink) {
  box(p,iron,x,.63,0,width,1.18,1.22);
  box(p,wood,x,.64,.626,width-.08,.91,.09);
  box(p,midnight,x,.64,.69,width-.26,.72,.045);
  for(const s of [-1,1]){
    box(p,brass,x+s*(width/2-.11),.71,.71,.08,1.12,.13);
    for(let j=0;j<3;j++)light(p,ink,x+s*(.23+j*.2),.64,.73,.064,.39,.04,[0,0,-s*.41]);
  }
  light(p,ink,x,1.14,.72,width,.069,.04);
  box(p,wood,x,1.29,0,width,.17,1.6);
  light(p,'#78e5fb',x,1.323,.799,width,.057,.055);
  box(p,'#505077',x,1.382,0,width,.025,1.57);
}
function bar(level,p,barTiles,rng){
  const start=barTiles[0].tx*2, width=barTiles.length*2, center=start+width/2;
  const shelf=p.at([center,0,2.41]);
  box(shelf,'#351d2c',0,2.45,0,width,4.9,.44);
  const drinks=['#39837e','#8f3043','#3b7493','#b66828','#368b71','#835478','#df8846'];
  for(let i=0;i<barTiles.length;i++){
    const x=i*2+1-width/2;
    box(shelf,wood,x-1,2.5,.25,.12,4.75,.71);
    box(shelf,brass,x-1,2.46,.63,.055,4.55,.03);
    for(let tier=0;tier<4;tier++){
      const y=1.19+tier*.83;
      if(tier>2&&Math.abs(x)<4)continue;
      box(shelf,iron,x,y,.36,2,.11,.56);
      light(shelf,tier===2?'#ff8c71':'#ffc164',x,y+.067,.64,1.87,.029,.028);
      for(let j=0;j<6;j++){
        if(rng()<.09)continue;
        bottle(shelf,x+(j-2.5)*.29,y+.06,.4,drinks[Math.floor(rng()*drinks.length)],.39+.29*rng());
      }
    }
    counterPanel(p.at([center,0,5.02]),x,2,'#eb71bb');
    if(i%3===0)bottle(p,center+x,1.4,5.14,'#4cb59d',.51);
    else {
      drum(p,iron,center+x,1.41,5.4,.2,.2,.023);
      drum(p,'#d3934b',center+x,1.56,5.4,.119,.105,.28,10);
      drum(p,'#ffe6b2',center+x,1.71,5.4,.126,.12,.052,10);
    }
  }
  box(p,brass,center,.23,5.98,width,.085,.091);
  light(p,'#4eedee',center,.14,5.8,width,.055,.084);
  box(p,'#582936',center,1.41,4.75,width-.14,.023,.5);
  for(let x=start+.6;x<start+width;x+=2){
    box(p,brass,x,.22,5.77,.08,.08,.47);
    box(p,brass,x,1.42,4.75,.06,.027,.48);
  }
  for(const x of [15,19,25,29])level.addLight(x,2.64,4.84,x<center?'#62dfff':'#b16ffe',.84);
  const sign=barMarquee();
  sign.position.set(center,4.38,3.18);
  level.group.add(sign);
  box(p,brass,center,4.38,3,8.73,2.27,.21);
  for(const s of [-1,1])box(p,brass,center+s*4.51,4.38,2.94,.14,2.1,.25);
  level.addLight(center,3.58,4.15,'#ff5984',1.25);
  level.glow(center,4.33,3.31,'#ff2f85',5.5,.27);
}


function bench(q) {
  const seat=q.at([0,0,0]);
  box(seat,midnight,0,.28,0,1.99,.5,1.62);
  box(seat,brass,0,.5,0,1.99,.071,1.68);
  seat.add(geo.box(1.95,.26,1.38,.1),plum,{p:[0,.64,.12]});
  box(seat,iron,0,1,-.71,2,1.23,.27);
  for(let i=0;i<4;i++)seat.add(geo.box(.476,.84,.24,.09),'#9a335b',{
    p:[i*.49-.735,1.16,-.51],r:[-.13,0,0]});
  box(seat,brass,0,1.645,-.71,2,.08,.28);
  light(seat,'#fc58a0',0,.23,.835,1.9,.053,.04);
  light(seat,'#8f70ff',0,1.65,-.54,1.97,.038,.035);
}

function loungeTable(q,i,ink) {
  drum(q,iron,0,.44,0,.15,.22,.85);
  drum(q,brass,0,.13,0,.35,.49,.14);
  drum(q,brass,0,.89,0,.65,.28,.2);
  drum(q,wood,0,1.03,0,.93,.91,.15,24);
  drum(q,brass,0,1.09,0,.943,.943,.05,24);
  drum(q,'#804039',0,1.13,0,.90,.9,.042,24);
  hoop(q,brass,0,1.16,0,.78,.015);
  if(ink)hoop(q,ink,0,1.01,0,.926,.028,true);
  bottle(q,-.34,1.155,-.29,i%2?'#35817c':'#6b2453');
  for(const x of [-.44,.41]){
    drum(q,'#d6b480',x,1.25,.27,.1,.067,.195,10);
    drum(q,'#5d2417',x,1.352,.27,.078,.078,.01,10);
  }
  drum(q,midnight,.18,1.21,-.14,.156,.19,.11);
  if(ink){
    drum(q,brass,.18,1.28,-.14,.174,.184,.045);
    drum(q,ink,.18,1.31,-.14,.115,.115,.035,12,true);
    hoop(q,ink,.18,1.41,-.14,.128,.014,true);
  }else{
    drum(q,'#ffdc8e',.18,1.4,-.14,.105,.134,.29,10,true);
    drum(q,brass,.18,1.55,-.14,.144,.144,.05);
  }
}

// Bevelled blade, luminous cutting edge and a bound tsuka. The same
// prop can sit upright in a rack or lie flat on the counter.
function sword(p,ink,laid=false){
  const r=laid?pi/2:0;
  const face=(outline,col,glow=false)=>{
    const shape=new THREE.Shape(outline.map(([x,y])=>new THREE.Vector2(x,y)));
    const blade=new THREE.ExtrudeGeometry(shape,{depth:.046,bevelThickness:.014,bevelSize:.012,bevelSegments:1});
    p[glow?'lit':'add'](blade,col,{p:[0,.085,0],r:[r,0,0]});
  };
  face([[-.51,.086],[.44,.081],[1,.115],[1.35,.17],[1.09,.003],[.61,-.055],[-.51,-.066]],'#90bed5');
  face([[-.51,-.062],[.61,-.052],[1.09,.007],[1.35,.17],[1.09,-.055],[.61,-.119],[-.51,-.123]],ink,true);
  box(p,brass,-.505,.08,0,.072,laid?.21:.52,laid?.52:.21);
  rod(p,lacquer,[-1.13,.08,0],[-.54,.08,0],.071);
  for(let j=0;j<5;j++)box(p,'#dda056',-.63-j*.1,.08,0,.03,.133,.135,[0,.3,.29]);
  rod(p,gilt,[-1.19,.08,0],[-1.11,.08,0],.095);
}

function visor(p,x,y,z){
  const h=p.at([x,y,z]);
  h.add(geo.dome(.405),'#345477',{p:[0,.08,0]});
  drum(h,iron,0,.04,0,.413,.325,.23);
  for(const s of [-1,1]){
    box(h,brass,.245*s,.147,.318,.31,.074,.12,[0,.43*s,.19*s]);
    light(h,jade,.148*s,.036,.378,.31,.051,.05,[0,.32*s,.23*s]);
    box(h,petrol,.33*s,-.073,.22,.13,.31,.23,[0,.34*s,.18*s]);
    rod(h,brass,[.34*s,.084,0],[.44*s,.084,0],.138);
    rod(h,'#efd595',[.082*s,.23,.34],[.47*s,.58,.155],.079,.11);
  }
  for(let i=0;i<5;i++)box(h,brass,0,.43-.019*(i-2)**2,(i-2)*.141,.06,.115,.12,[.33*(i-2),0,0]);
  h.lit(geo.oct(.07),amber,{p:[0,.185,.414]});
}

function stall(p,owner) {
  const accent=owner==='arms'?'#f69542':owner==='armor'?'#60c8ff':'#6dffb7';
  counterPanel(p,0,1.98,accent);
  box(p,iron,0,1.409,0,1.77,.04,1.31);
  for(const s of [-1,1]){
    box(p,brass,0,1.44,s*.61,1.76,.044,.045);
    box(p,brass,s*.865,1.44,0,.038,.044,1.19);
    for(let j=0;j<3;j++){
      box(p,wood,s, .315+j*.31,0,.034,.259,1.07);
      box(p,brass,s*1.039,.338+j*.31,0,.05,.056,.34);
    }
  }
  if(owner==='arms'){
    sword(p.at([-.05,1.466,-.22],-.145,.62),'#98faff',true);
    sword(p.at([.04,1.466,.26],pi-.145,.58),'#ffaa50',true);
  }else if(owner==='armor'){
    drum(p,brass,-.26,1.48,0,.47,.46,.08);
    visor(p.at([-.26,1.7,0],.54,.84),0,0,0);
    for(let k=0;k<3;k++)box(p,k%2?'#6384a5':brass,.48,1.49+k*.09,-.13,.5,.085,.7,[0,.1*k,0]);
  }else{
    box(p,'#172336',0,1.52,0,1.28,.17,.8);
    light(p,'#38284d',0,1.615,0,1.13,.026,.67);
    for(let j=0;j<5;j++)for(let k=0;k<8;k++){
      light(p,k%2?accent:jade,(k-3.5)*.127,1.634,(j-2)*.112,.09,.021,.07);
    }
    for(let k=0;k<4;k++)drum(p,gilt,.61,1.45+k*.067,.37,.147,.147,.064,10);
  }
}

// Trade tools identify the stations even when nameplates are hidden.
function display(p,owner) {
  box(p,iron,0,.24,0,1.84,.48,1.23);
  box(p,brass,0,.49,0,1.89,.062,1.27);
  box(p,midnight,0,.55,0,1.83,.072,1.22);
  light(p,owner==='arms'?amber:owner==='armor'?jade:'#da63bc',0,.315,.618,1.65,.034,.016);
  for(const s of [-1,1]){
    box(p,wood,s*.73,1.56,-.33,.105,2.12,.18);
    box(p,brass,s*.73,2.6,-.33,.176,.18,.23);
  }
  if(owner==='arms'){
    for(let j=0;j<3;j++){
      const q=p.at([0,.97+.59*j,0],0,.83);
      box(q,brass,0,.02,-.34,1.97,.082,.12);
      for(const s of [-1,1])box(q,iron,s*.7,0,-.13,.087,.15,.52);
      sword(q,j===1?'#ff7737':'#75c7ed');
    }
  }else if(owner==='armor'){
    rod(p,brass,[0,.55,0],[0,2.55,0],.075);
    drum(p,iron,0,1.41,0,.58,.35,1,9);
    for(let i=0;i<4;i++){
      const r=.42+.05*i;
      drum(p,i%2?'#33617d':'#486c9a',0,1.05+i*.224,0,r,r+.035,.217,9);
      drum(p,brass,0,.95+i*.224,0,r+.033,r+.033,.052,9);
    }
    for(const sign of [-1,1]){
      p.add(geo.dome(.33),'#6382a9',{p:[sign*.58,1.81,0]});
      for(let j=0;j<3;j++)drum(p,j===1?brass:petrol,sign*.61,1.74-j*.115,0,.32,.35,.114,9);
      rod(p,brass,[0,1.64,.59],[sign*.48,1.91,.25],.045);
    }
    visor(p,0,2.25,0);
    p.lit(geo.oct(.139),jade,{p:[0,1.64,.59],s:[1,1.38,.63]});
  }else{
    // A slate of data cartridges and a wired chip reader at the Fixer's.
    box(p,iron,0,1.55,-.23,1.66,1.98,.26);
    for(const s of [-1,1])light(p,'#ec78b9',s*.787,1.59,-.091,.026,1.79,.034);
    for(let i=0;i<3;i++){
      box(p,'#182a34',0,2.1-i*.56,-.06,1.46,.45,.12);
      for(let j=0;j<7;j++){
        const x=-.57+.19*j,y=2.1-.56*i;
        const hue=['#c45dd4','#59ffb6','#f99747'][(j+i)%3];
        box(p,'#435372',x,y,.041,.17,.297,.1);
        light(p,hue,x,y+.06,.1,.136,.096,.024);
        box(p,gilt,x,y-.086,.103,.065,.054,.023);
      }
      box(p,brass,0,1.93-i*.56,.084,1.42,.035,.19);
    }
    box(p,petrol,.22,.641,.34,.57,.112,.4);
    light(p,jade,.22,.703,.36,.33,.02,.058);
    for(let i=0;i<3;i++)box(p,i===2?brass:iron,-.48,.637+.1*i,.3,.49,.1,.29,[0,i*.19,0]);
  }
}
// Low brass reading lamps, gilded bindings and a paper catalogue give
// Seize a place to study the maker's marks on unidentified equipment.
const covers=['#994535','#226060','#4b4071','#773659','#264063','#607147','#b57242'];
function library(level,p){
  let seed=958;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(const [x,z,w,yaw] of [[8,22.37,11.5,0],[2.37,29.55,12.55,pi/2]]){
    const q=p.at([x,0,z],yaw);
    box(q,'#371f27',0,2.46,0,w,4.92,.38);
    for(let j=0;j<=4;j++){
      const edge=w*(j/4-.5);
      box(q,'#754129',edge,2.42,.5,.16,4.9,1);
      box(q,gilt,edge,2.42,1.01,.04,4.81,.034);
      if(!j)continue;
      for(let tier=0;tier<5;tier++){
        const y=.29+tier*.896;
        let pos=edge-w/4+.12;
        while(pos<edge-.29){
          const bw=.135+rand()*.19,h=.5+rand()*.275;
          const bx=pos+bw/2;
          box(q,covers[Math.floor(rand()*covers.length)],bx,y+h/2,.58,bw-.012,h,.565);
          for(const dy of [.087,h-.085])box(q,gilt,bx,y+dy,.867,bw*.83,.025,.019);
          if(rand()<.37)box(q,'#e8c893',bx,y+h*.61,.873,bw*.65,h*.19,.017);
          pos+=bw;
        }
      }
    }
    for(let i=0;i<6;i++){
      box(q,'#764428',0,.23+i*.896,.49,w,.124,.99);
      light(q,'#f4a956',0,.167+i*.896,.973,w,.025,.033);
    }
    box(q,'#4c2925',0,4.92,.49,w+.2,.23,1.12);
  }
  lightbox(level,p,8.6,4.23,23.5,7.9,'#ffc673','CITIZEN LIBRARY','S E I Z E     /     L O R E   M A S T E R');
  for(const [x,z] of [[4,26],[11,24],[4,33],[12,34]])level.addLight(x,3.21,z,'#ffbb73',1.39);
}
function readingDesk(level,q,x,z,open){
  box(q,'#61392d',0,.58,0,1.72,1.14,1.38);
  for(const s of [-1,1]){
    box(q,wood,s*.75,.58,.7,.12,1.15,.07);
    box(q,gilt,s*.75,.58,.746,.024,1.1,.018);
  }
  box(q,gilt,0,1.14,0,1.92,.087,1.64);
  box(q,'#54312a',0,1.23,0,1.98,.14,1.69);
  if(open){
    const desk=q.at([0,1.44,.21],.35);
    for(const s of [-1,1]){
      box(desk,'#8d3929',s*.403,-.071,0,.821,.063,1.06,[0,0,.17*s]);
      box(desk,'#ffdfa3',s*.395,.024,0,.76,.137,.99,[0,0,.17*s]);
      for(let i=0;i<7;i++)box(desk,iron,s*.395,.095,-.35+i*.116,i===6?.36:.57,.008,.017,[0,0,.17*s]);
    }
    box(desk,'#cb3732',0,.08,.34,.054,.022,.8);
    level.glow(x,1.84,z,'#fdbf56',1.68,.33);
  }else{
    for(let i=0;i<4;i++){
      const stack=q.at([-.23,1.41+i*.19,.05],Math.sin(x+i+z)*.29);
      for(const s of [-1,1])box(stack,covers[(x+i+z)%7],0,s*.08,0,1.11,.037,.81);
      box(stack,'#edc68b',0,0,0,1.05,.128,.74);
    }
  }
  if(open||z===33){
    drum(q,gilt,.64,1.35,-.51,.15,.22,.1);
    drum(q,gilt,.64,1.77,-.51,.03,.038,.81);
    drum(q,'#eccb82',.64,2.07,-.51,.21,.38,.095,12,true);
    drum(q,'#157567',.64,2.27,-.51,.13,.4,.34,12);
    level.addLight(x+.64,2,z-.41,'#ffeeaa',.69);
  }
}
function blackMarket(level,p){
  // Corrugated shutters, an overhead utility run and caged stock.
  for(const [x,z,w,yaw] of [[23,40.33,17.8,0],[14.36,45,9.75,pi/2]]){
    const q=p.at([x,0,z],yaw);
    for(let j=0;j<21;j++)box(q,j%2?'#2c4140':'#223035',0,.31+j*.22,0,w,.19,.24,[.21,0,0]);
    for(const k of [-.48,-.26,.26,.48]){
      box(q,iron,k*w,2.48,.17,.3,4.9,.55);
      for(let i=0;i<5;i++)box(q,'#b78139',k*w,.64+.34*i,.46,.34,.121,.052,[0,0,.36]);
    }
    for(const y of [4.42,4.77])rod(q,brass,[-w/2,y,.53],[w/2,y,.53],.111);
    for(const f of [-.37,.37])light(q,'#88f9cc',w*f,4.12,.39,2.75,.082,.13);
  }
  lightbox(level,p,25.12,4.07,41.14,7.6,'#76f8be','BLACK MARKET','W H I T E C O C O    /    N O   R E C E I P T S');
  for(let i=0;i<3;i++){
    const cable=new THREE.CatmullRomCurve3([[14.7,4.91,46],[17.4,3.12+i*.43,42.15],[21.2+i,4.93,40.85]].map(v=>new THREE.Vector3(...v)));
    p.add(new THREE.TubeGeometry(cable,15,.054,6,false),i===1?'#97552b':midnight);
  }
  for(const [x,z] of [[16,44],[29,42],[23,44]])level.addLight(x,3.68,z,'#63efb9',1.28);
  level.addLight(19.2,2.74,45.4,'#ff723e',1.3);
  for(const s of [-1,1]){
    const stand=p.at([17,0,47+s*.49],.38);
    box(stand,iron,0,.55,0,1.85,1.1,.74);
    light(stand,'#fa6729',0,.86,.38,1.78,.046,.06);
    for(let k=0;k<4;k++)box(stand,brass,-.68+k*.47,1.17,0,.267,.14,.58);
  }
}

function rift(level,parts,x,z) {
  const angle=.21, p=parts.at([x,0,z],angle), cyan='#60fff6';
  const base=parts.at([x,0,z-1.8]);
  box(base,midnight,0,.31,0,5.94,.62,2.35);
  for(const s of [-1,1]){
    box(base,brass,0,.61,1.11*s,5.94,.08,.13);
    box(base,iron,s*2.62,.78,0,.71,.44,2.3);
    for(let k=-2;k<=2;k++)light(base,'#2d9cbe',s*2.63,1,k*.4,.44,.024,.09);
  }
  for(let i=-3;i<=3;i++){
    box(base,petrol,i*.635,.82,0,.52,.45,2.14);
    light(base,'#529abd',i*.635,1.05,0,.05,.02,2);
  }
  // The approach is walkable. The three cells behind it hold the lintel.
  for(const [y,r,c] of [[.04,2.53,iron],[.085,2.37,brass],[.13,2.29,midnight]])
    drum(p,c,0,y,1.23,r,r,.052,40);
  for(const r of [1.41,1.82,2.14])hoop(p,r===1.82?brass:cyan,0,.16,1.23,r,.026,r!==1.82);
  for(let i=0;i<32;i++){
    const f=p.at([0,0,1.23],tau*i/32);
    light(f,i%4===0?cyan:'#46739d',0,.158,1.82,.075,.026,i%4===0?.48:.24);
  }
  // Locking shoes and radial induction coils surround the upload aperture.
  for(const s of [-1,1]){
    const leg=p.at([s*2.23,0,0]);
    box(leg,midnight,0,.4,0,1.11,.8,1.39);
    box(leg,brass,0,.86,0,1.01,.16,1.29);
    box(leg,iron,0,2.26,0,.74,2.82,.92);
    box(leg,petrol,.29*s,2.26,0,.38,2.5,1.14);
    light(leg,cyan,.28*s,2.26,.58,.083,2.24,.034);
    for(let i=0;i<6;i++){
      box(leg,iron,.51*s,1.36+i*.33,0,.31,.21,1.29);
      light(leg,i%2?cyan:'#4084d8',.53*s,1.36+i*.33,.66,.17,.047,.03);
    }
    box(leg,iron,-s*.49,3.82,0,1.95,.76,1.07,[0,0,-s*.69]);
    light(leg,'#b99eff',-s*.49,3.82,.547,1.64,.076,.05,[0,0,-s*.69]);
    level.glow(x+2.44*s,2.69,z-.5*s,cyan,1.94,.45);
  }
  box(p,iron,0,4.42,0,2.64,.55,1.15);
  box(p,brass,0,4.73,0,2.06,.095,.96);
  for(let j=-4;j<=4;j++)light(p,j%2?cyan:'#ac85fe',j*.24,4.44,.595,.134,.23,.034);
  const stamp=clubScreen('monogram',.89,.74);
  stamp.position.set(x+.143,4.42,z+.69);stamp.rotation.y=angle;level.group.add(stamp);
  box(p,midnight,0,4.42,.615,1.03,.86,.14);
  for(let i=0;i<16;i++){
    const a=i*tau/16, r=[0,0,a];
    box(p,brass,1.87*Math.cos(a),2.25+1.87*Math.sin(a),.16,.38,.31,.38,r);
    light(p,i%2?cyan:'#bc89ff',1.87*Math.cos(a),2.25+1.87*Math.sin(a),.369,.23,.092,.034,r);
  }
  hoop(p,iron,0,2.25,0,1.82,.17,false,true);
  hoop(p,brass,0,2.25,.04,1.984,.056,false,true);
  hoop(p,cyan,0,2.25,.074,1.672,.05,true,true);
  level.portal(x,2.25,z,angle,1.71,'#56e6f8','#331974');
  const seal=riftSeal();
  seal.position.set(x+.025,2.25,z+.115);
  seal.rotation.y=angle;
  level.group.add(seal);
  level.animators.push(t=>{seal.rotation.z=-.17*t});
  level.addLight(x,2.42,z+1.1,'#36d9ff',1.6);
  // A flat seal on the landing keeps the glow clear of the walkable surface.
  const pad=riftSeal();
  pad.position.set(x+1.23*Math.sin(angle),.184,z+1.23*Math.cos(angle));
  pad.rotation.x=-pi/2;
  pad.scale.setScalar(.76);
  pad.material.opacity=.44;
  level.group.add(pad);
  level.animators.push(t=>{pad.rotation.z=.14*t});
  for(const d of [-1,1]){
    const q=p.at([0,.18,1.23],d*pi/4);
    light(q,'#4293ae',0,0,.47,.97,.014,.042);
    light(q,'#4293ae',0,0,-.47,.97,.014,.042);
  }
  light(p,'#53c3d6',0,.178,1.23,.42,.018,.42,[0,pi/4,0]);
}


// The two visible faces of the tower share small strips of lit windows.
function tower(p,rng,h,tint) {
  box(p,'#292d50',0,h/2,0,5,h,5);
  box(p,'#444673',0,h+.04,0,5.2,.22,5.2);
  box(p,'#333461',-.53,h+.46,-.48,2.8,.93,2.45);
  const mast=1.4+rng()*3;
  box(p,iron,-.49,h+mast*.5,-.5,.085,mast,.085);
  light(p,'#e6476d',-.49,h+mast,-.5,.11,.18,.11);
  const pane=new THREE.PlaneGeometry(1,1);
  for(const yaw of [0,pi/2]){
    const side=p.at([0,0,0],yaw);
    light(side,'#161832',0,h/2,2.504,4.85,h,.01);
    box(side,'#30365a',1.45,h/2,2.53,.12,h,.17);
    if(rng()<.57)light(side,tint,1.48,h*.67,2.63,.056,h*.62,.09);
    for(let j=0;j<2;j++)light(side,tint,0,h-.34-j*.18,2.52,4.8,.047,.018);
    for(let i=0;i<8;i++)for(let y=h-.96;y>.3;y-=.67){
      if(rng()>.56)continue;
      const col=rng()<.17?'#846175':rng()<.68?'#353b64':tint;
      side.lit(pane,col,{p:[(i-3.5)*.58,y,2.521],s:[.42,.26,1]});
    }
    if(rng()<.47){
      box(side,iron,-1.21,h-3.2,2.63,1.34,4.25,.21);
      for(const s of [-1,1])light(side,tint,-1.21+s*.61,h-3.2,2.75,.044,4.2,.024);
      for(let j=0;j<3;j++){
        light(side,tint,-1.21,h-1.93-j*1.24,2.76,.59,.59,.023,[0,0,pi/4]);
        box(side,midnight,-1.21,h-1.93-j*1.24,2.79,.34,.34,.026,[0,0,pi/4]);
      }
    }
  }
}

function transit(level){
  const train=new Parts();
  for(let i=-1;i<=1;i++){
    const car=train.at([i*5.45,0,0]);
    box(car,'#434966',0,.42,0,5.3,.83,1.28);
    box(car,'#222346',0,.85,0,5.22,.08,1.15);
    box(car,'#545984',0,.92,0,2.75,.12,.73);
    for(const s of [-1,1]){
      light(car,'#259eab',0,.18,s*.65,5.24,.067,.04);
      for(let j=-4;j<=4;j++)light(car,j%3?'#8dc4ce':'#5873a2',j*.55,.53,s*.65,.42,.33,.03);
    }
    for(const s of [-1,1])light(car,i>0?'#aad9ff':'#c64366',i*2.68,.35,s*.42,.06,.16,.32);
  }
  const mesh=train.build();
  mesh.rotation.y=pi/2;
  level.group.add(mesh);
  level.animators.push(t=>mesh.position.set(37,-5.01,85-((t*9.6+20)%120)));
}

function outside(level,p,rng){
  // The streets and rail line are several storeys below the walkable bridges.
  light(p,'#0b1124',32,-8,26,179,.2,159);
  for(const [x,z,span,yaw] of [[32,20,112,0],[32,38,112,0],[37,26,114,pi/2],[64,26,103,pi/2],[16,26,110,pi/2]]){
    const line=p.at([x,0,z],yaw);
    light(line,'#1d243c',0,-5.24,0,span,.32,1.43);
    for(let j=-span/2;j<span/2;j+=1.44)light(line,'#292f48',j,-5.064,0,.12,.04,1.37);
    for(const side of [-1,1])light(line,side>0?'#316693':'#833d70',0,-5,.51*side,span,.03,.055);
  }
  const accents=['#2d91b9','#b5438e','#7854bb','#416bad'];
  for(let i=0;i<18;i++){
    const x=-14+i*5.72;
    tower(p.at([x,-7.82,-8-rng()*6]),rng,10+rng()*14,accents[i%4]);
    if(i<15)tower(p.at([-9-rng()*6,-7.82,x]),rng,10+rng()*12,accents[(i+2)%4]);
  }
  for(const [x,z] of [[4,4],[5,14],[6,41],[6,48],[46,44],[54,44],[58,51],[70,25],[70,4]]){
    tower(p.at([x,-12,z]),rng,7+rng()*2.3,accents[x%4]);
  }
  transit(level);
}

// The Citizen terminal uses the same portrait as the full-screen call.
function citizenTerminal(level,at,x,z) {
  const p=at.at([0,0,0],.48), ink='#4cf9d5';
  drum(p,midnight,0,.08,0,1.16,1.21,.16,8);
  hoop(p,ink,0,.17,0,1,.029,true);
  box(p,iron,0,.76,-.11,1.72,1.22,1.04);
  for(const s of [-1,1]){
    box(p,brass,s*.91,.73,-.09,.16,1.21,1.22);
    light(p,ink,s*.92,.87,.535,.074,.77,.027);
    box(p,iron,s*1.17,2.09,-.31,.3,1.66,.69);
    for(let j=0;j<3;j++)light(p,ink,s*1.335,1.83+.19*j,-.29,.034,.082,.42);
  }
  for(let i=0;i<3;i++){
    box(p,midnight,0,.41+i*.285,.449,1.47,.22,.117);
    box(p,brass,0,.43+i*.285,.519,.73,.047,.05);
    light(p,i===1?ink:'#575f8a',-.56,.41+i*.285,.524,.13,.061,.03);
  }
  box(p,midnight,0,1.27,.23,2.32,.2,1.52);
  light(p,ink,0,1.27,1,2.03,.042,.027);
  for(let row=0;row<4;row++)for(let i=0;i<12;i++)
    light(p,i===11?'#75fdd9':'#547e9c',i*.119-.88,1.39,.34+row*.14,.098,.032,.11);
  box(p,petrol,.76,1.394,.52,.47,.04,.51);
  light(p,ink,.76,1.422,.51,.37,.022,.081);
  const unit=new Parts();
  unit.add(geo.box(2.62,1.72,.38,.09),brass);
  box(unit,midnight,0,0,.18,2.49,1.58,.095);
  for(const s of [-1,1])light(unit,ink,s*1.19,0,.235,.035,1.29,.026);
  const monitor=unit.build(), display=citizenDisplay();
  display.position.z=.233;monitor.add(display);
  monitor.rotation.set(-.46,.48,0,'YXZ');
  monitor.position.set(x,2.28,z);level.group.add(monitor);
  level.glow(x,1.6,z+.52,ink,2.56,.22);
  level.addLight(x,2.34,z+.91,ink,1.29);
}

export function furnishPub(level,town,rng){
  const p=new Parts();
  level.group.add(pubFloor(town));
  outside(level,p,rng);
  walls(level,p,town);
  bar(level,p,town.furniture.filter(f=>f.kind==='bar'),rng);
  const stands=[];
  for(const f of town.furniture){
    const x=f.tx*2+1,z=f.ty*2+1;
    const at=p.at([x,0,z]);
    switch(f.kind){
      case 'hologram':{
        const ink=x<21?'#4cf2ff':'#b499ff',frame=guestFrame(ink);
        projector(level,at,x,z,ink);
        // Position the portrait directly behind the corresponding emitter.
        frame.mesh.position.set(x,4.13,3.18);
        bezel(p,x,4.13,3.18,2.91,3.395,0,ink);
        level.group.add(frame.mesh);
        stands.push({x,z,ink,frame});
        break;
      }
      case 'locker':case 'beacon':case 'server':
        districtProp(level,at,f.kind,x,z);break;
      case 'lamp':streetLamp(level,at,x,z,f.owner);break;
      case 'case':shippingCase(at,f.owner);break;
      case 'bench':bench(at.at([0,0,0],-pi/2));break;

      case 'plant':prop.plant(at);break;
      case 'terminal':gearTerminal(level,at.at([0,0,0],pi/2),x,z);break;
      case 'stool':prop.stool(at);break;
      case 'booth':bench(at.at([0,0,0],pi/2));break;
      case 'sofa':bench(at.at([0,0,0],pi));break;
      case 'chair':bench(at.at([0,0,0],-pi/2,.78));break;
      case 'table': {
        const ink=x<20 ? (z<13?'#44e7ff':'#ff61b8') : null;
        loungeTable(at,f.tx+f.ty,ink);
        if(ink)tableProjection(level,x,z,z<13);
        level.glow(x+.18,1.45,z-.14,ink || '#ffd37d',1.45,.7,.04);
        level.addLight(x+.18,1.96,z-.14,ink || '#ffad59',.68);
        break;
      }
      case 'chest':citizenTerminal(level,at,x,z);break;
      case 'counter':
        stall(at,f.owner);
        level.addLight(x,2.75,z-.5,f.owner==='arms'?amber:f.owner==='armor'?'#57c2ff':'#76edb9',1);
        break;
      case 'rack':display(at.at([0,0,0],.45),f.owner);break;
      case 'lectern':case 'books':readingDesk(level,at,x,z,f.kind==='lectern');break;
      case 'gate':rift(level,p,x,z);break;
    }
  }
  const guests=new PubGuests(stands);
  level.actors.push(guests);
  level.group.add(guests.root,p.build());
  level.animators.push((t,dt)=>guests.update(t,dt));
  return level;
}

// An angled service monitor over a keyboard deck and two hot-swap bays.
function gearTerminal(level,p,x,z) {
  const glow='#54ffda', steel='#49526c', rubber='#101425', orange='#ff8154';
  box(p,rubber,0,.1,0,1.79,.2,1.34);
  box(p,steel,0,.22,0,1.69,.12,1.22);
  box(p,iron,0,.66,0,1.58,.87,1.11);
  for(const s of [-1,1]){
    box(p,steel,s*.74,.73,.07,.12,.94,1.25);
    box(p,midnight,s*.8,.71,.07,.06,.66,.89);
    for(let i=0;i<6;i++)box(p,petrol,s*.84,.5+i*.08,.03,.04,.035,.64);
    box(p,rubber,s*.355,.68,.582,.635,.65,.07);
    for(let i=0;i<3;i++){
      const y=.47+i*.21;
      box(p,steel,s*.355,y,.638,.58,.167,.052);
      box(p,rubber,s*.355,y,.671,.47,.089,.024);
      light(p,i===1?orange:glow,s*.355-.14,y,.688,.112,.032,.014);
    }
  }
  // The deck extends toward the operator. The hilt stays below it.
  box(p,rubber,0,1.12,.21,1.99,.18,1.64);
  box(p,steel,0,1.225,.21,1.94,.056,1.58);
  light(p,glow,0,1.146,1.039,1.65,.025,.014);
  box(p,midnight,-.22,1.275,.653,1.35,.07,.59);
  for(let j=0;j<5;j++)for(let i=0;i<13;i++){
    if(j===4 && i>3 && i<9)continue;
    const space=j===4 && i===3;
    const u=-.81+i*.097+(j%2)*.024+(space?.24:0);
    const key=space?glow:i===12&&j===2?orange:(j+i)%3?'#297487':'#67c8cd';
    light(p,key,u,1.317,.446+j*.102,space?.558:.077,.028,.074);
  }
  // Cartridge cradle with opposing locking jaws and a coiled lead.
  box(p,midnight,.672,1.29,.60,.394,.09,.68);
  for(const s of [-1,1]){
    box(p,brass,.672+s*.16,1.38,.6,.075,.13,.48);
    light(p,orange,.672+s*.113,1.358,.6,.023,.04,.4);
  }
  for(let i=0;i<5;i++)light(p,jade,.672,1.34,.448+i*.072,.132,.015,.022);
  for(const s of [-1,1]){
    const cable=new THREE.CatmullRomCurve3([[.59*s,1.81,-.32],[.96*s,1.54,-.49],
      [1.04*s,.6,-.16],[.99*s,.41,.32],[.79*s,.59,.43]].map(v=>new THREE.Vector3(...v)));
    p.add(new THREE.TubeGeometry(cable,20,.044,7,false),s>0?'#cf522b':rubber);
  }
  box(p,iron,0,1.59,-.26,.29,.81,.24);
  box(p,rubber,0,1.305,-.26,1.04,.1,.49);
  const monitor=new Parts();
  monitor.add(geo.box(2.05,1.26,.24,.073),steel);
  box(monitor,midnight,0,0,.131,1.93,1.14,.053);
  for(const s of [-1,1]){
    box(monitor,iron,s*.993,0,0,.093,1.06,.29);
    light(monitor,glow,s*.941,0,.163,.022,.76,.01);
    box(monitor,brass,s*.84,.578,0,.205,.072,.272);
  }
  for(let j=0;j<4;j++)light(monitor,j===3?orange:glow,.56+j*.083,-.539,.163,.052,.025,.012);
  const housing=monitor.build();
  housing.position.set(x-.12,2.055,z);
  housing.rotation.set(-.47,pi/2+.16,0,'YXZ');
  level.terminal=terminalDisplay();
  level.terminal.screen.position.z=.161;
  housing.add(level.terminal.screen);
  level.group.add(housing);
  level.glow(x+.21,2.12,z,glow,1.97,.14);
  level.addLight(x+.86,2.16,z,glow,1.12);
}
