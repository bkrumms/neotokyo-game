// One batch apiece for the occupying force's pennants and the damaged
// identity records. The shader moves the scan band and torn signal.
import * as THREE from 'three';

function paint(kind){
  const c=document.createElement('canvas');
  c.width=256;c.height=384;
  const g=c.getContext('2d');
  const rect=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h);};
  function poly(col,...points){
    g.fillStyle=col;g.beginPath();
    for(const [x,y] of points)g.lineTo(x,y);
    g.fill();
  }
  const ink='#111828', amber='#ffb22d', white='#e6fbff';
  if(kind==='flag'){
    poly(ink,[0,0],[256,0],[256,383],[128,335],[0,383]);
    for(const s of [1,-1]){
      g.save();
      g.translate(128,0);g.scale(s,1);
      poly(amber,[123,0],[123,373],[0,328],[0,309],[110,349],[110,0]);
      poly(amber,[4,120],[22,91],[82,51],[72,85]);
      poly(amber,[4,145],[4,130],[69,97],[59,126]);
      poly(amber,[4,172],[4,155],[56,138],[46,159]);
      g.restore();
    }
    rect(0,0,256,24,amber);
    rect(43,193,170,3,'#777c83');
    g.textAlign='center';g.font='900 69px Arial';g.fillStyle=white;g.fillText('UAEC',128,259,207);
    for(let i=0;i<7;i++)rect(53+i*22,280,16,7,i<3?amber:'#686c74');
    // Dye follows the folds of the hanging fabric.
    g.globalCompositeOperation='source-atop';
    for(let x=0;x<256;x++)rect(x,0,1,384,'rgba(4,7,21,'+(.11+.11*Math.sin(x*.112))+')');
  }else{
    const cyan='#56fbff', half='#1594b4', dim='#0d4763', pink='#ff63ab';
    rect(0,0,256,384,'#051033');
    rect(7,8,242,370,'#0a2640');
    rect(15,28,226,245,'#05142b');
    for(let x=17;x<235;x+=22)rect(x,28,1,245,'#094356');
    for(let y=28;y<273;y+=22)rect(15,y,226,1,'#094356');
    // Citizen bust, with a scanner intercepting the eyes.
    poly(half,[25,270],[38,230],[99,203],[104,166],[153,162],[162,201],[214,230],[231,270]);
    poly(cyan,[82,125],[94,78],[155,72],[176,111],[166,169],[137,198],[114,196],[87,162]);
    poly(half,[131,77],[176,95],[162,172],[133,194],[120,165],[133,160]);
    poly(dim,[85,122],[61,114],[72,103],[62,96],[81,87],[58,79],[97,77],[88,51],[126,63],[155,46],[153,60],[196,62],[182,85],[196,94],[172,147],[159,91],[139,109],[122,89],[99,108],[100,94],[88,150]);
    poly(dim,[32,269],[37,234],[86,202],[117,243],[117,270]);
    poly(cyan,[133,270],[149,230],[176,201],[213,229],[181,229],[153,270]);
    rect(66,127,124,14,ink);rect(77,131,81,4,pink);
    rect(116,171,20,3,dim);
    for(let i=0;i<13;i++)rect(183+(i%4)*8,161+8*i,40-i,3,i===6?pink:half);
    rect(12,16,76,5,cyan);rect(208,16,33,5,pink);
    g.font='bold 28px monospace';g.fillStyle=white;g.fillText('ID // LOST',17,309);
    for(let x=16;x<240;x+=6)rect(x,326,2+x%5,30-(x%3)*6,x>181?pink:cyan);
    for(let y=0;y<384;y+=7)rect(0,y,256,2,'#06153359');
  }
  const t=new THREE.CanvasTexture(c);
  t.anisotropy=4;
  t.colorSpace=THREE.SRGBColorSpace;
  return t;
}

export function sectorDisplays(level){
  const batches=new Map();
  function panel(kind,frame,y,v,w,h){
    if(!batches.has(kind))batches.set(kind,{p:[],uv:[],indices:[]});
    const {p,uv,indices}=batches.get(kind);
    const n=p.length/3, folds=kind==='flag'?14:1;
    for(let i=0;i<=folds;i++){
      const f=i/folds;
      const [x,z]=frame.point((f-.5)*w,v+(folds>1?.05*Math.sin(f*21):0));
      p.push(x,y-h*.5,z,x,y+h*.5,z);uv.push(f,0,f,1);
      const k=n+i*2;
      if(i)indices.push(k-2,k,k+1,k-2,k+1,k-1);
    }
  }
  function finish(){
    for(const [kind,{p,uv,indices}] of batches){
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      g.setIndex(indices);
      const id=kind!=='flag';
      const m=new THREE.MeshBasicMaterial({map:paint(kind),alphaTest:id?0:.5,
        toneMapped:false,transparent:id,depthWrite:!id});
      if(id){
        const time={value:0};
        level.animators.push(t=>time.value=t);
        m.onBeforeCompile=shader=>{
          shader.uniforms.time=time;
          shader.fragmentShader='uniform float time;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
            float band=floor(vMapUv.y*19.);
            float flicker=fract(sin(band*29.+floor(time*6.))*1913.);
            vec2 uv=vMapUv;
            uv.x += step(.86,flicker)*.085*sin(band*87.);
            vec4 record=texture2D(map,uv);
            float scan=1.-smoothstep(0.,.045,abs(vMapUv.y-fract(time*.61)));
            diffuseColor.rgb*=record.rgb*(1.15+scan*.96);
            diffuseColor.a*=.96-.59*step(.95,flicker);
          `);
        };
      }
      level.group.add(new THREE.Mesh(g,m));
    }
    batches.clear();
  }
  return {panel,finish};
}
