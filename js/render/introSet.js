import * as THREE from 'three';
import {Parts,geo,glowSprite} from './kit.js';
import {cityPane} from './pubArt.js';

const navy='#11182e',panel='#27314a',steel='#526181',cyan='#66edff',red='#ff3547';
const cube=geo.box(1,1,1,0);
function box(p,c,x,y,z,w,h,d,lit=false){
  p[lit?'lit':'add'](cube,c,{p:[x,y,z],s:[w,h,d]});
}
function strip(p,c,x,y,z,w,h,d){ box(p,c,x,y,z,w,h,d,true); }
function point(parent,color,power,x,y,z){
  const lamp=new THREE.PointLight(color,power,9,1.6);
  lamp.position.set(x,y,z);
  parent.add(lamp);
  return lamp;
}
function bank(p,x,z){
  box(p,navy,x,2,z,1.32,4,.56);
  for(const side of [-1,1]){
    box(p,steel,x+side*.6,2,z+.28,.053,4,.08);
    strip(p,cyan,x+side*.55,3.52,z+.31,.016,.64,.02);
  }
  for(let i=0;i<16;i++){
    const y=.23+i*.226;
    box(p,panel,x,y,z+.28,1.05,.194,.084);
    for(let j=0;j<7;j++)box(p,navy,x-.009+j*.064,y,z+.33,.037,.133,.04);
    for(let j=0;j<3;j++)strip(p,(i*5+j)%4?cyan:'#ff8346',x-.41+.085*j,y,z+.34,.045,.021,.019);
  }
}

function monitor(parent,depth){
  const c=document.createElement('canvas');
  c.width=1024;c.height=576;
  const g=c.getContext('2d'),map=new THREE.CanvasTexture(c);
  map.colorSpace=THREE.SRGBColorSpace;
  map.minFilter=THREE.LinearFilter;
  map.generateMipmaps=false;
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2.65,1.49),new THREE.MeshBasicMaterial({map,toneMapped:false}));
  mesh.position.set(.24,2.13,-1.054);parent.add(mesh);
  let frame=-1;
  return t=>{
    if(t>4.5||Math.floor(t*16)===frame)return;
    frame=Math.floor(t*16);
    map.needsUpdate=true;
    const danger=t>.88,ink=danger?'#ff4a4e':cyan;
    g.fillStyle=danger?'#210713':'#041b28';g.fillRect(0,0,1024,576);
    g.fillStyle=danger?'#42121f':'#073944';
    for(let x=0;x<1024;x+=32)g.fillRect(x,0,1,576);
    for(let y=0;y<576;y+=32)g.fillRect(0,y,1024,1);
    g.fillStyle=ink;g.font='bold 22px monospace';g.textAlign='left';
    g.fillText('NT   /   RIFT MONITOR',34,46);
    g.fillText('OC  3685      03:17:'+String(20+Math.floor(t)),693,46);
    g.fillRect(34,64,956,2);
    for(let i=0;i<8;i++){
      g.beginPath();g.ellipse(512,278+(i-4)*29,315-i*13,96,0,t*i*.18,t*i*.18+5.74);
      g.strokeStyle=ink+'ab';g.lineWidth=i===4?6:2;g.stroke();
    }
    for(let i=0;i<87;i++){
      const h=6+31*Math.abs(Math.sin(i*.4+t*3)*Math.cos(i*1.7+t));
      g.fillRect(36+i*11,545-h,7,h);
    }
    g.textAlign='center';
    if(!danger){
      g.font='bold 27px monospace';g.fillText('SCANNING',512,287);
      return;
    }
    // Hostile signatures converge on the layer identified by the alarm.
    g.save();g.translate(523,277);
    for(let i=0;i<22;i++){
      const a=i*2.4+t*.23,r=165+(i%5)*29;
      const x=Math.cos(a)*r,y=Math.sin(a)*r*.58;
      g.fillStyle=i%4?'#ff5044':'#fff1c4';
      g.beginPath();g.moveTo(x,y-10);g.lineTo(x+8,y+6);g.lineTo(x-8,y+6);g.fill();
    }
    g.fillStyle='#230912';g.fillRect(-172,-64,344,128);
    g.strokeStyle=ink;g.lineWidth=3;g.strokeRect(-172,-64,344,128);
    g.fillStyle=ink;g.font='bold 24px monospace';g.fillText('UAEC  /  HOSTILE',0,-25);
    g.fillStyle='#fff2f0';g.font='900 54px Arial';g.fillText('FLOOR '+depth,0,37);
    g.restore();
  };
}

export function controlRoom(depth){
  const set=new THREE.Group(),p=new Parts(),back=new Parts();
  box(p,navy,0,1.85,-2.1,16,6,.2);
  for(let i=-6;i<=6;i++) {
    box(p,panel,i,2,-1.96,.962,5,.12);
    strip(p,'#485f84',i,3.53,-1.88,.94,.035,.07);
  }
  for(const s of [-1,1]){
    bank(p,2.55*s,-1.63);
    bank(p,3.91*s,-1.63);
    const rear=back.at([s*2,0,2.64],Math.PI);
    bank(rear,0,0);
    box(p,steel,s*1.64,2.1,-1.59,.19,4.22,.26);
    for(let j=0;j<9;j++)strip(p,cyan,s*1.64,1.72+.095*j,-1.45,.112,.038,.04);
    for(let j=0;j<3;j++){
      const path=new THREE.CatmullRomCurve3([[-.27,3.03,-1.43],[1.1,3.3,-1.42],[1.66,3.23,-1.26],[2.05,2.8,-1.19]].map(([x,y,z])=>new THREE.Vector3(x*s,y+.1*j,z)));
      p.add(new THREE.TubeGeometry(path,24,.032,7,false),j===1?steel:navy);
    }
  }
  const sky=cityPane(11,4.6,151);
  for(let i=-3;i<=3;i++)box(back,navy,i*.88,2,2.85,.06,4,.16);
  for(const z of [-1.41,2.35]){
    const side=z>0?back:p;
    box(side,navy,0,3.24,z,3.11,.21,.2);
    strip(side,red,0,3.24,z+(z>0?-.109:.109),2.9,.07,.01);
  }
  const reverse=back.build();
  sky.position.set(-1,2.15,3);sky.rotation.y=Math.PI;reverse.add(sky);set.add(reverse);
  box(p,navy,.24,2.13,-1.25,2.87,1.73,.27);
  box(p,steel,.24,2.13,-1.139,2.75,1.57,.144);
  for(let i=0;i<5;i++)strip(p,i===4?red:cyan,1.25+.063*i,1.332,-1.106,.04,.019,.02);
  // Console and mechanical keys.
  box(p,panel,0,1.12,-.71,6.8,.19,1.47);
  strip(p,cyan,0,1.117,.032,6.8,.024,.01);
  for(let row=0;row<5;row++)for(let k=0;k<17;k++){
    const x=-1.398+.096*k+row*.01,z=-.18-row*.1;
    box(p,navy,x,1.25,z,.086,.065,.084);
    strip(p,k<2?'#ff7e3f':cyan,x,1.285,z,.038,.006,.012);
  }
  for(const sign of [1,-1])for(let row=0;row<4;row++){
    box(p,navy,sign*2,1.24,-.29-row*.22,1.05,.07,.2);
    for(let j=0;j<6;j++)strip(p,j===row?red:cyan,sign*(1.63+j*.15),1.28,-.29-row*.22,.1,.01,.088);
  }
  set.add(p.build(),new THREE.HemisphereLight('#c1dcff','#895281',.9));
  const lamps=[];
  for(const x of [-1.65,1.97]){
    const base=new Parts();
    for(const y of [2.733,3.104]){
      base.add(geo.cyl(.17,.17,.065,24),steel,{p:[x,y,-1.15]});
      box(base,navy,x,y,-1.42,.22,.066,.45);
    }
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4;
      box(base,navy,x+.147*Math.sin(a),2.92,-1.15+.147*Math.cos(a),.014,.32,.014);
    }
    set.add(base.build());
    const beacon=new THREE.Mesh(geo.cyl(.132,.145,.34,18),new THREE.MeshBasicMaterial({color:red,toneMapped:false}));
    beacon.position.set(x,2.92,-1.15);
    const halo=glowSprite(red,2);
    halo.position.z=.16;beacon.add(halo);
    set.add(beacon);lamps.push({beacon,halo});
  }
  const wash=point(set,'#ff142b',0,1.14,2.6,-.35);
  const rim=point(set,'#ff2836',0,-1.6,2.45,1.2);
  point(set,'#71ccff',3.5,-1.6,2.36,-.94);
  point(set,'#38b9ff',2.05,.6,2.3,1.6);
  return {set,draw:monitor(set,depth),alarm(t,steady){
    reverse.visible=t>=4.45;
    const pulse=t<.88?0:steady?.63:.55+.45*Math.cos((t-.88)*5.7);
    wash.intensity=6.3*pulse;rim.intensity=4.7*pulse;
    for(const {beacon,halo} of lamps){
      beacon.material.color.setRGB(.14+pulse,.009+.08*pulse,.014+.02*pulse);
      halo.material.opacity=pulse;
    }
  }};
}

export function apartment(){
  const set=new THREE.Group(),p=new Parts();
  const window=cityPane(12,5.1,151);
  window.position.set(0,2.57,-2.95);set.add(window);
  for(let i=-3;i<=3;i++){
    const x=i*1.85+.17;
    box(p,navy,x,2.5,-2.74,.121,5,.31);
    strip(p,'#6089bf',x-.061,2.5,-2.57,.015,4.35,.02);
  }
  box(p,navy,0,.35,-2.66,12,1,.66);
  strip(p,'#ff8195',0,.94,-2.38,12,.031,.03);
  for(let i=0;i<8;i++)box(p,navy,0,3.2+.13*i,-2.48,12,.076,.17);
  box(p,navy,0,-.03,0,12,.08,7);
  // Padded headboard and a low recessed bunk.
  for(let i=0;i<4;i++)p.add(geo.box(.23,1.63,.45,.08),i%2?panel:'#303953',{p:[-2.65,1.19,-.66+i*.457]});
  box(p,panel,-.9,.34,.02,3.6,.64,1.99);
  strip(p,'#ff8f59',-.9,.49,1.02,3.46,.03,.022);
  for(let i=0;i<15;i++)box(p,navy,-2.43+.14*i,.25,1.03,.067,.213,.06);
  p.add(geo.box(3.39,.285,1.88,.115),'#7180a1',{p:[-.87,.682,.03]});
  p.add(geo.box(1.06,.28,1.3,.136),'#a0b7dc',{p:[-1.947,.922,.067],r:[-.03,.1,-.17]});
  // The blanket stays over the legs as the Citizen sits up.
  const cloth=new THREE.BoxGeometry(1.52,.28,1.95,36,4,40),pos=cloth.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);
    const fold=.03*Math.sin(10*x+3*z)+.014*Math.sin(20*x-8*z);
    const rise=.21*Math.exp(-3*z*z)+.065*Math.exp(-35*(x-.18)**2-5*z*z);
    pos.setY(i,pos.getY(i)+rise-.22*Math.abs(z)**6+fold);
  }
  cloth.computeVertexNormals();
  p.add(cloth,'#434370',{p:[.176,.965,.027]});
  // Bedside projector, recessed lens and emitter rings.
  const projector=p.at([1.53,0,-.26]);
  for(const [y,r,h,color] of [[.1,.64,.14,steel],[.36,.55,.6,navy],[.69,.6,.09,steel],[.785,.5,.1,panel],[.846,.399,.052,navy]]){
    projector.add(geo.cyl(r,r,h,24),color,{p:[0,y,0]});
  }
  for(let i=0;i<24;i++){
    const q=projector.at([0,0,0],i*Math.PI/12);
    box(q,panel,0,.42,.54,.069,.41,.054);
    strip(q,cyan,0,.79,.501,.045,.014,.01);
  }
  const emitter=new THREE.Group();
  emitter.position.set(1.53,.9,-.26);
  for(const r of [.17,.39,.49]){
    const ring=new THREE.Mesh(geo.torus(r,.012,Math.PI*1.77,54),new THREE.MeshBasicMaterial({color:cyan,toneMapped:false}));
    ring.rotation.x=-Math.PI/2;emitter.add(ring);
  }
  const beam=new THREE.Mesh(geo.cyl(.57,.21,1.25,40,true),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(.1,.65,1.,(1.-v.y)*(1.-v.y)*(.18+.06*sin(v.x*370.)));}'
  }));
  beam.position.y=.63;emitter.add(beam);
  emitter.add(glowSprite('#53ebff',2.15,.76));
  const light=point(emitter,cyan,2.5,-.36,.55,.22);
  set.add(p.build(),emitter,new THREE.HemisphereLight('#b1c2ff','#633570',.79));
  point(set,'#ff935c',3.5,-2.3,1.86,1.48);
  point(set,'#fe5484',3.78,-1.2,2,-1.66);
  point(set,'#6dceff',4.5,2.35,3,-1.26);
  return {set,emitter,light};
}
