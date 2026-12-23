// Angie's Pub. Geometry shares the town grid, two world units per tile.
// All the static fittings use the same pair of merged meshes as the level.
import * as THREE from 'three';
import {Parts,geo} from './kit.js';
import * as prop from './props.js';
import {pubFloor,barMarquee,cityPane,riftSeal,blossomSprays} from './pubArt.js';

const pi=Math.PI, tau=2*pi, flat=[pi/2,0,0];
const iron='#242139', midnight='#141527', brass='#c38b48', gilt='#f5be71', wood='#763f34',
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
function lamp(p,x,y,z,color=amber,scale=1) {
  const l=p.at([x,y,z],0,scale);
  l.lit(geo.sphere(.33,12,8),color,{s:[.87,1.42,.87]});
  for(const s of [-1,1]){
    drum(l,iron,0,s*.408,0,.215,.215,.12,12);
    drum(l,brass,0,s*.478,0,.116,.116,.06,12);
    for(const a of [.15,.29])drum(l,'#c55128',0,s*a,0,.29*Math.sqrt(1-(a/.47)**2),.29*Math.sqrt(1-(a/.47)**2),.023,12);
  }
  rod(l,brass,[0,-.5,0],[0,-.76,0],.028,.65);
  drum(l,lacquer,0,-.8,0,.035,.075,.25,7);
}
function planter(p,x,z){
  const pot=p.at([x,0,z]);
  drum(pot,midnight,0,.34,0,.66,.46,.65,12);
  for(const [y,r] of [[.08,.52],[.54,.66],[.68,.7]])drum(pot,brass,0,y,0,r,r,.052,12);
  drum(pot,'#332130',0,.7,0,.64,.63,.055);
  for(let k=0;k<14;k++){
    const a=k*2.4;
    pot.add(geo.ico(.145),k%2?'#577d60':'#3c6663',{p:[.51*Math.cos(a),.78,.51*Math.sin(a)],s:[1,.68,1]});
  }
}

function cherry(p,x,z,rng,sprays){
  planter(p,x,z);
  const crown=p.at([x,.77,z],x>20?pi*.85:0);
  const bark='#502633';
  rod(crown,bark,[0,-.1,0],[-.23,.95,.04],.21,.71);
  rod(crown,bark,[-.23,.86,.04],[.17,1.69,.12],.16,.77);
  rod(crown,bark,[.17,1.66,.12],[-.14,2.38,0],.13,.64);
  for(const [i,[dx,y,dz]] of [[-1.24,1.65,.25],[1.14,2,.38],[.34,2.35,-.96],
    [-.65,2.46,-.65],[.34,2.75,.53],[-.5,3.05,.06],[.65,3.14,-.22]].entries()){
    const join=i<2?[-.2,1.04,.06]:[.12,1.65,.1];
    const fork=[dx*.78,y-.47,dz*.65];
    rod(crown,bark,join,fork,.103,.6);
    for(const s of [-1,1])rod(crown,bark,fork,[dx+s*.32,y+.06,dz],.071,.37);
    for(let k=0;k<16;k++){
      const a=rng()*tau,r=.87*Math.sqrt(rng());
      const h=rng()*.38+.26-r*.48;
      const c=h<.02?'#812745':h<.2?'#b0385a':'#e45b84';
      crown.add(geo.ico(.17+rng()*.11),c,{p:[dx+Math.cos(a)*r,y+h,dz+Math.sin(a)*r*.82],
        r:[rng(),rng(),rng()],s:[1.12,.76,1.08]});
    }
    for(let k=0;k<27;k++){
      const a=k*2.4,r=Math.sqrt(k/27)*1.01;
      const b=new THREE.Vector3(dx+Math.cos(a)*r,y+.71-r*.55+rng()*.17,dz+Math.sin(a)*r*.86).applyMatrix4(crown.base);
      sprays.push({x:b.x+.09,y:b.y,z:b.z+.12,angle:rng()*tau,r:.44+rng()*.43,shade:(1.13-r*.78+rng()*.24)*(y-.48)*.46});
    }
  }
  lamp(crown,-1.13,.83,.32,'#ff913d',.65);
  for(let i=0;i<50;i++){
    const a=rng()*tau,r=.76+1.54*rng();
    crown.add(geo.oct(.045),i%3?'#ee7997':'#e94c76',{p:[Math.cos(a)*r,-.754,Math.sin(a)*r],r:[0,a,0],s:[1.6,.16,.77]});
  }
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
  for(const s of [-1,1]){
    box(q,wood,s*(width/2-.16),2.6,.24,.34,5.2,.42);
    for(const h of [.34,1,4.22,4.84])box(q,brass,s*(width/2-.16),h,.24,.39,.13,.49);
  }
}

function walls(level,p){
  // Two open sides keep the player visible from the isometric camera.
  box(p,midnight,22,2.61,1.65,41.4,5.22,1);
  box(p,midnight,1.56,2.61,14.2,.86,5.22,24.4);
  for(let i=0;i<3;i++)windowBay(level,p,2.02,6+i*8,7.96,pi/2,193+i);
  windowBay(level,p,6,2.2,8,0,749);
  windowBay(level,p,35.98,2.2,11.92,0,151);
  for(const [y,w,h,c] of [[5.2,1.14,.22,wood],[5.38,1.19,.09,brass],[5.51,.98,.19,iron],[4.98,1.24,.045,brass]]){
    box(p,c,22,y,1.77,41.9,h,w);box(p,c,1.57,y,14.1,w,h,25.5);
  }
  for(const [x,z,w,angle] of [[22,26.2,41.3,0],[42.25,14.1,24.9,pi/2]]){
    const side=p.at([x,0,z],angle);
    box(side,iron,0,-.61,0,w,1.65,.6);
    box(side,wood,0,.24,0,w,.14,.67);
    light(side,'#d76e44',0,.32,0,w,.033,.43);
    for(let i=0;i<=Math.round(w/2.55);i++){
      const dx=w*(i/Math.round(w/2.55)-.5);
      box(side,midnight,dx,.49,0,.19,.55,.18);
      box(side,brass,dx,.74,0,.24,.1,.22);
    }
    for(const y of [.48,.73])box(side,brass,0,y,0,w,.065,.07);
  }
  for(const z of [6,14,22]){
    rod(p,brass,[2.2,4.35,z],[2.89,4.35,z],.046);
    rod(p,brass,[2.89,4.35,z],[2.89,3.65,z],.034);
    lamp(p,2.89,3.15,z,'#ff7847');
    level.glow(2.89,3.15,z,'#ff6657',2.4,.45);
    level.addLight(3.2,2.6,z,'#ff906f',.64);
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
  for(let i=-3;i<=3;i++)box(p,'#784033',x+i*width*.101,.64,.722,.067,.65,.056);
  for(const sign of [-1,1]){
    box(p,brass,x+sign*(width/2-.11),.71,.71,.08,1.12,.13);
    rod(p,brass,[x+sign*.32,.62,.766],[x,.94,.766],.034);
    rod(p,brass,[x+sign*.32,.62,.766],[x,.30,.766],.034);
  }
  light(p,ink,x,.62,.79,.24,.24,.03,[0,0,pi/4]);
  light(p,ink,x,1.14,.72,width,.069,.04);
  box(p,wood,x,1.29,0,width,.17,1.6);
  box(p,brass,x,1.215,.789,width,.048,.055);
  box(p,'#ac6542',x,1.382,0,width,.025,1.57);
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
    counterPanel(p.at([center,0,5.02]),x,2,amber);
    if(i%3===0)bottle(p,center+x,1.4,5.14,'#4cb59d',.51);
    else {
      drum(p,iron,center+x,1.41,5.4,.2,.2,.023);
      drum(p,'#d3934b',center+x,1.56,5.4,.119,.105,.28,10);
      drum(p,'#ffe6b2',center+x,1.71,5.4,.126,.12,.052,10);
    }
  }
  box(p,brass,center,.23,5.98,width,.085,.091);
  box(p,'#582936',center,1.41,4.75,width-.14,.023,.5);
  for(let x=start+.6;x<start+width;x+=2){
    box(p,brass,x,.22,5.77,.08,.08,.47);
    box(p,brass,x,1.42,4.75,.06,.027,.48);
  }
  for(const x of [11.5,16,25.2,29.5]){
    const l=p.at([x,0,4.7]);
    rod(l,iron,[0,4.99,-2.48],[0,4.99,.12],.055);
    rod(l,brass,[0,4.97,0],[0,3.68,0],.029);
    drum(l,brass,0,3.75,0,.12,.14,.21);
    drum(l,'#563340',0,3.5,0,.16,.52,.35,18);
    drum(l,brass,0,3.33,0,.53,.53,.054,18);
    drum(l,'#ffe697',0,3.285,0,.46,.411,.054,18,true);
    level.glow(x,3.08,4.7,amber,2.55,.66);
    level.addLight(x,2.67,4.84,'#ff9944',1.45);
  }
  const sign=barMarquee();
  sign.position.set(21,4.64,3.18);
  level.group.add(sign);
  box(p,brass,21,4.64,3,8.73,2.27,.21);
  for(const x of [16.48,25.52])box(p,brass,x,4.6,2.94,.14,2.1,.25);
  level.addLight(21,3.58,4.15,'#ff5984',1.25);
  level.glow(21,4.33,3.31,'#ff2f85',5.5,.27);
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
  light(seat,'#d35b79',0,.23,.835,1.9,.053,.04);
}

function loungeTable(q,i) {
  drum(q,iron,0,.44,0,.15,.22,.85);
  drum(q,brass,0,.13,0,.35,.49,.14);
  drum(q,brass,0,.89,0,.65,.28,.2);
  drum(q,wood,0,1.03,0,.93,.91,.15,24);
  drum(q,brass,0,1.09,0,.943,.943,.05,24);
  drum(q,'#804039',0,1.13,0,.90,.9,.042,24);
  hoop(q,brass,0,1.16,0,.78,.015);
  bottle(q,-.34,1.155,-.29,i%2?'#35817c':'#6b2453');
  for(const x of [-.44,.41]){
    drum(q,'#d6b480',x,1.25,.27,.1,.067,.195,10);
    drum(q,'#5d2417',x,1.352,.27,.078,.078,.01,10);
  }
  drum(q,midnight,.18,1.21,-.14,.156,.19,.11);
  drum(q,'#ffdc8e',.18,1.4,-.14,.105,.134,.29,10,true);
  drum(q,brass,.18,1.55,-.14,.144,.144,.05);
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
  const accent=owner==='arms'?'#f69542':owner==='armor'?'#60c8ff':'#ea6ec1';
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
function oracle(level,p,x,z){
  drum(p,iron,0,.5,0,.57,.72,1,8);
  for(const y of [.15,.29,.98])drum(p,brass,0,y,0,.72,.72,.082,8);
  drum(p,'#cd73ff',0,1.04,0,.53,.53,.049,12,true);
  const star=new Parts();
  star.lit(geo.oct(.38),'#ffc2fe',{s:[.76,1.69,.76]});
  for(let j=0;j<3;j++){
    star.add(geo.torus(.62+.12*j,.036,tau,32),gilt,{r:[j*.88,.85,.26]});
    star.lit(geo.oct(.075),'#fff1ae',{p:[.86*Math.cos(j*tau/3),.86*Math.sin(j*tau/3),0]});
  }
  const item=star.build();
  item.position.set(x,2.24,z);
  level.group.add(item);
  level.animators.push(t=>{item.rotation.y=t*.79;item.position.y=2.26+.085*Math.sin(t*1.47)});
  level.glow(x,2.26,z,'#d152ff',2.9,.57);
  level.addLight(x,2.15,z,'#ce54ff',.87);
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
  for(const s of [-1,1]){
    const leg=p.at([s*2.14,0,0]);
    box(leg,iron,0,.37,0,1,.74,1.06);
    box(leg,brass,0,.74,0,.94,.13,1);
    drum(leg,'#8a2337',0,2.7,0,.31,.376,4.01,12);
    for(const h of [.88,1.13,3.94,4.46])drum(leg,brass,0,h,0,.407,.41,.127,12);
    light(leg,cyan,0,2.46,.36,.082,2.53,.044);
    box(leg,iron,.53*s,4.29,0,1.15,.134,.18);
    lamp(leg,.89*s,3.53,0,'#fc6556',1.11);
    level.glow(x+3*s,3.49,z-.61*s,'#ff4525',1.94,.64);
  }
  box(p,lacquer,0,4.13,0,5.88,.254,.4);
  box(p,brass,0,4.61,0,5.78,.188,.76);
  // Upswept eaves with individual glazed barrel tiles and a brass ridge.
  for(let i=-11;i<=11;i++){
    const a=i/11, y=4.76+.38*a**4, dx=i*.288;
    const r=[0,0,.45*a**3];
    box(p,brass,dx,y,0,.331,.088,1.39,r);
    for(const s of [-1,1]){
      box(p,'#192443',dx,y+.20,s*.36,.33,.16,.83,[.4*s,0,.45*a**3]);
      rod(p,i%3?'#34516b':'#2b405d',[dx,y+.4,0],[dx,y+.10,s*.79],.075,1.19);
      if(s===1)rod(p,gilt,[dx,y+.10,.788],[dx,y+.10,.821],.048);
    }
    box(p,iron,dx,y+.43,0,.33,.152,.21,r);
    box(p,brass,dx,y+.51,0,.33,.045,.13,r);
    light(p,'#ff655d',dx,y-.055,.6,.32,.053,.1,r);
  }
  box(p,brass,0,4.56,.81,.84,.84,.14,[0,0,pi/4]);
  box(p,midnight,0,4.56,.9,.72,.72,.06,[0,0,pi/4]);
  light(p,cyan,0,4.56,.938,.48,.48,.032,[0,0,pi/4]);
  box(p,iron,0,4.56,.97,.28,.28,.035,[0,0,pi/4]);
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
  level.animators.push(t=>mesh.position.set(44.8,-5.01,51-((t*9.6+20)%108)));
}

function outside(level,p,rng){
  // Only far-side buildings rise above the parapet. A sunken transit
  // line runs along the two open sides, below the player's line of sight.
  light(p,'#101329',22,-6.9,14,138,.2,118);
  box(p,'#222235',22,-3.37,14,40.9,6.54,24.6);
  for(const [x,z,w,angle] of [[22,26.5,44,0],[42.5,14,28,pi/2]]){
    const side=p.at([x,0,z],angle);
    for(let j=0;j<3;j++){
      box(side,iron,0,-.42-j*1.35,.1,w,.28,.38);
      light(side,j===0?'#da477c':'#356aa9',0,-.42-j*1.35,.32,w,.065,.075);
    }
    for(let i=0;i<8;i++){
      const dx=w*((i+.5)/8-.5);
      box(side,'#313754',dx,-2.94,.12,.36,5.94,.46);
      for(let k=0;k<6;k++)light(side,k%2?'#4894aa':'#5266a0',dx+.51+k*.35,-1.07,.16,.195,.54,.04);
    }
    for(const zz of [2.3,5.7,9.4,15.6]){
      const span=angle?w+74:w+38, mid=angle?0:-18.6;
      light(side,'#232742',mid,-5.3,zz,span,.49,1.25);
      for(let j=-span/2;j<span/2;j+=1.05)light(side,'#303657',mid+j,-5.04,zz,.18,.04,1.19);
      for(const k of [-.42,.42])light(side,k>0?'#4379ac':'#914275',mid,-5,zz+k,span,.038,.068);
    }
  }
  const accents=['#36718e','#99517d','#564a8a','#3c548e'];
  for(let i=0;i<15;i++){
    const x=-14+i*5.72;
    tower(p.at([x,-6.82,-8-rng()*6]),rng,10+rng()*11,accents[i%4]);
    if(i<10)tower(p.at([-9-rng()*6,-6.82,x]),rng,10+rng()*10,accents[(i+2)%4]);
  }
  transit(level);
}

function petals(level,trees,rng){
  const pos=[],colors=[],spins=[];
  for(const tree of trees)for(let j=0;j<28;j++){
    pos.push(tree.tx*2+1+rng()*3.8-1.9,rng()*3.4,tree.ty*2+1+rng()*3-1.5);
    colors.push(1,.28+rng()*.33,.42+rng()*.22);
    spins.push([rng()*tau,.33+rng()*.58]);
  }
  const geometry=new THREE.BufferGeometry();
  const xyz=new THREE.Float32BufferAttribute(pos,3);
  geometry.setAttribute('position',xyz);
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const blossoms=new THREE.Points(geometry,new THREE.PointsMaterial({
    vertexColors:true,size:.116,transparent:true,opacity:.86,depthWrite:false,toneMapped:false
  }));
  level.group.add(blossoms);
  level.animators.push(t=>{
    spins.forEach(([a,s],i)=>{
      const y=3.4-((pos[i*3+1]+t*s)%3.4);
      xyz.setXYZ(i,pos[i*3]+Math.cos(a+t*s)*.51,y,pos[i*3+2]+Math.sin(a+t*.71)*.47);
    });
    xyz.needsUpdate=true;
  });
}

export function furnishPub(level,town,rng){
  const p=new Parts(), sprays=[];
  level.group.add(pubFloor(town));
  outside(level,p,rng);
  walls(level,p);
  bar(level,p,town.furniture.filter(f=>f.kind==='bar'),rng);
  for(const f of town.furniture){
    const x=f.tx*2+1,z=f.ty*2+1;
    const at=p.at([x,0,z]);
    switch(f.kind){
      case 'cherry':cherry(p,x,z,rng,sprays);level.addLight(x,3.45,z,'#ff6196',.89);break;
      case 'plant':prop.plant(at);break;
      case 'luckyCat':luckyCat(level,at,x,z);break;
      case 'stool':prop.stool(at);break;
      case 'booth':bench(at.at([0,0,0],pi/2));break;
      case 'sofa':bench(at.at([0,0,0],pi));break;
      case 'chair':bench(at.at([0,0,0],-pi/2,.78));break;
      case 'table':
        loungeTable(at,f.tx+f.ty);
        level.glow(x+.18,1.45,z-.14,'#ffd37d',1.45,.7,.04);
        level.addLight(x+.18,1.96,z-.14,'#ffad59',.68);
        break;
      case 'jukebox':musicCorner(level,p,x,z);break;
      case 'speaker':speaker(at);break;
      case 'chest':
        prop.chest(at);
        hoop(at,brass,0,.03,0,1,.046);
        level.glow(x,.92,z+.48,jade,1.5,.49);
        level.addLight(x,1.77,z,'#ffc052',1.06);
        break;
      case 'counter':
        stall(at,f.owner);
        level.addLight(x,2.75,z-.5,f.owner==='arms'?amber:f.owner==='armor'?'#57c2ff':'#ef65b8',1);
        break;
      case 'rack':display(at.at([0,0,0],.45),f.owner);break;
      case 'oracle':oracle(level,at,x,z);break;
      case 'gate':rift(level,p,x,z);break;
    }
  }
  level.group.add(blossomSprays(sprays));
  petals(level,town.furniture.filter(f=>f.kind==='cherry'),rng);
  level.group.add(p.build());
  return level;
}

function speaker(p) {
  const s=p.at([0,0,0],pi/2);
  box(s,midnight,0,.97,0,1.22,1.94,.89);
  box(s,'#381f40',0,.96,.45,1.12,1.83,.06);
  for(const [y,r] of [[.58,.43],[1.44,.28]]){
    hoop(s,brass,0,y,.49,r,.039,false,true);
    hoop(s,'#f757aa',0,y,.5,r*.8,.021,true,true);
    rod(s,'#22213c',[0,y,.44],[0,y,.61],r*.98,.34,false,18);
    rod(s,'#444366',[0,y,.6],[0,y,.65],r*.36,.76,false,14);
  }
  for(const a of [-1,1])box(s,brass,.54*a,1.96,0,.085,.07,.89);
}

function musicCorner(level,parts,x,z) {
  prop.jukebox(parts.at([x,0,z],pi/2,1.18));
  level.addLight(x+1.4,2.42,z,'#ef3099',1.32);
  level.addLight(x+5.2,1.25,z,'#398eff',.78);
  const p=parts.at([x+3.9,0,z]);
  box(p,iron,0,.007,0,5.67,.014,6.55);
  for(const s of [-1,1]){
    for(const [offset,ink] of [[0,brass],[.11,'#ec6aa6']]){
      box(p,ink,0,.017,s*(3.24-offset),5.66,.013,.05,undefined,offset>0);
      box(p,ink,s*(2.795-offset),.017,0,.05,.013,6.46,undefined,offset>0);
    }
  }
  // A moving spectrum behind smoked-glass tiles, batched into one surface.
  const tiles=[], positions=[],colors=[];
  for(let i=0;i<6;i++)for(let j=0;j<7;j++){
    const u=(i-2.5)*.86, v=(j-3)*.86;
    tiles.push({i,j,ink:new THREE.Color().setHSL(.52+i*.078,.74,.52)});
    for(const [a,b] of [[1,1],[1,-1],[-1,-1],[-1,-1],[-1,1],[1,1]]){
      positions.push(u+a*.403,.021,v+b*.403);
      colors.push(0,0,0);
    }
    for(const s of [-1,1])box(p,'#476088',u,.026,v+s*.389,.78,.006,.018);
  }
  const geometry=new THREE.BufferGeometry(), tint=new THREE.Float32BufferAttribute(colors,3);
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',tint);
  const deck=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
  deck.position.set(x+3.9,0,z);
  level.group.add(deck);
  level.animators.push(t=>{
    tiles.forEach(({i,j,ink},k)=>{
      const wave=.5+.5*Math.sin(t*2.65+j*1.07+i*.41);
      const power=.062+.28*wave**3+.093*Math.sin(t*3.8-i*.87)**4;
      for(let f=0;f<6;f++){
        const v=power*([1,1,.62,.62,.58,1][f]);
        tint.setXYZ(k*6+f,.017+ink.r*v,.011+ink.g*v,.054+ink.b*v);
      }
    });
    tint.needsUpdate=true;
  });
}

// The pub's little ceramic maneki-neko, between the booths and the bar.
function luckyCat(level,parts,x,z) {
  const ivory='#fff1ca', ginger='#da7443', vermilion='#c62643';
  const p=parts.at([0,0,0],.75);
  drum(p,iron,0,.43,0,.82,.91,.86,8);
  for(const h of [.11,.73,.9])drum(p,brass,0,h,0,.94,.94,.063,8);
  drum(p,vermilion,0,.99,0,.79,.92,.14,12);
  p.add(geo.sphere(.57),ivory,{p:[0,1.61,0],s:[1,1.17,.93]});
  p.add(geo.sphere(.635),ivory,{p:[0,2.42,0],s:[1.11,.92,.92]});
  for(const s of [-1,1]){
    p.add(geo.sphere(.22,10,7),ivory,{p:[s*.35,1.22,.34],s:[1,.81,1.25]});
    p.add(geo.cone(.255,.57,9),s===1?iron:ginger,{p:[s*.453,2.86,.048],r:[0,0,-s*.37]});
    p.add(geo.cone(.137,.31,8),'#ff9c95',{p:[s*.46,2.88,.176],r:[0,0,-s*.37]});
    p.add(geo.torus(.092,.024,pi,10),midnight,{p:[s*.237,2.56,.529],r:[-.41,s*.29,0]});
    p.add(geo.ico(.078,1),'#ff9685',{p:[s*.352,2.444,.485],s:[1.28,.64,.62]});
    for(let j=0;j<2;j++)rod(p,iron,[s*.32,2.35-j*.067,.521],[s*.606,2.41-j*.17,.446],.013);
  }
  p.add(geo.sphere(.065,8,6),vermilion,{p:[0,2.433,.586],s:[1.23,.68,.8]});
  drum(p,vermilion,0,2,0,.529,.538,.117,20);
  p.add(geo.sphere(.112,10,7),gilt,{p:[0,1.94,.55]});
  rod(p,gilt,[.168,1.55,.46],[.168,1.55,.61],.34,1,false,20);
  box(p,wood,.168,1.55,.62,.21,.21,.015,[0,0,pi/4]);
  light(p,amber,.168,1.55,.638,.121,.121,.018,[0,0,pi/4]);
  p.add(geo.sphere(.206,10,8),ivory,{p:[.447,1.69,.408]});
  p.add(geo.sphere(.226,10,8),ivory,{p:[-.59,1.79,.17],s:[.92,1.39,.87]});
  const paw=new Parts();
  rod(paw,ivory,[0,0,0],[0,.49,0],.184);
  paw.add(geo.sphere(.21,10,8),ivory,{p:[0,.52,.054]});
  for(let i=-1;i<=1;i++)paw.add(geo.sphere(.052,7,5),ginger,{p:[i*.111,.54,.22]});
  const wave=paw.build();
  wave.position.set(x-.34,1.93,z+.662);
  level.group.add(wave);
  level.animators.push(t=>wave.rotation.set(-.27+.54*Math.sin(t*2.6),.75,.08,'YXZ'));
  let last=[-4.6,4.95,-2.51];
  for(let i=0;i<=6;i++){
    const next=[-3.92+i*1.07,4.18+.055*(i-3)**2,-2.51];
    rod(parts,iron,last,next,.034);
    lamp(parts,next[0],next[1]-.38,next[2],i%2?'#ffcd7a':'#f96545',.71);
    last=next;
  }
  rod(parts,iron,last,[3.1,4.95,-2.51],.034);
  level.glow(x,3.62,z-2.28,'#ff8c49',4,.47);
  level.addLight(x+.86,3.7,z+1.82,'#ffc378',1.24);
}
