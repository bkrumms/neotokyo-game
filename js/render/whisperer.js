// Citizen #3825 has a custom portrait. Keep the tuxedo dye, horns, optic
// and drink on this rig so the player's clothes and face stay unchanged.
import { Parts, geo } from './kit.js';

function tuxedo(hero) {
  for (const part of hero.rig.children) {
    if (!['cloth/14', 'hem/14'].includes(part.userData.garment)) continue;
    const g = part.geometry.clone();
    g.userData = {};
    const color = g.attributes.color;
    for (let i = 0; i < color.count; i++) {
      const r = color.getX(i), green = color.getY(i), b = color.getZ(i);
      // Leave the white shirt intact and give the lapels a satin finish.
      if (Math.min(r,green,b) > .36 && b < 2*r) continue;
      const tone = .006 + .17 * (.4*r + .35*green + .25*b);
      color.setXYZ(i, tone*1.1, tone*.85, tone*1.23);
    }
    part.geometry = g;
  }
  const tie = new Parts();
  for (const side of [-1,1]) {
    tie.add(geo.box(.078,.061,.036,.014),'#291e2e',{p:[side*.05,.611,.181],r:[0,side*.2,side*.18]});
  }
  tie.add(geo.box(.05,.049,.045,.01),'#100f18',{p:[0,.614,.195]});
  hero.torso.add(tie.build(hero.mats));
}

function visor(hero) {
  const p = new Parts();
  const dark = '#282331', alloy = '#5f667a', skin = hero.spec.skin;
  p.add(geo.sphere(.25,24,16),dark,{p:[0,.34,-.061],s:[1,.81,.93]});
  for (const side of [-1,1]) {
    // Swept side part, tapered ears and a pair of forward-set horns.
    p.add(geo.sphere(.135),dark,{p:[side*.127,.418,.047],s:[.88,.91,1.12],r:[0,0,-side*.38]});
    p.add(geo.sphere(.104),dark,{p:[side*.176,.285,-.127],s:[.7,1.5,.9]});
    p.add(geo.cone(.083,.215,12),skin,{p:[side*.267,.255,-.01],s:[1,1,.53],r:[0,0,-side*.96]});
    p.add(geo.cone(.046,.137,10),'#843c54',{p:[side*.264,.25,.023],s:[1,1,.4],r:[0,0,-side*.96]});
    p.add(geo.cyl(.047,.07,.115,12),skin,{p:[side*.145,.441,.152],r:[.22,0,-side*.34]});
    p.add(geo.cone(.048,.147,12),'#e37b6b',{p:[side*.179,.56,.169],r:[.04,0,-side*.21]});
    p.add(geo.box(.048,.063,.235,.015),alloy,{p:[side*.225,.267,.104]});
    p.add(geo.box(.068,.105,.081,.015),dark,{p:[side*.226,.267,.192]});
    p.lit(geo.box(.012,.027,.055,.005),'#81edf7',{p:[side*.261,.265,.19]});
  }
  p.add(geo.box(.45,.143,.101,.039),dark,{p:[0,.271,.221]});
  p.add(geo.box(.411,.12,.058,.027),alloy,{p:[0,.271,.254]});
  p.add(geo.box(.377,.099,.035,.016),'#184463',{p:[0,.271,.27]});
  p.lit(geo.box(.338,.063,.02,.01),'#51e3ee',{p:[0,.27,.285]});
  p.lit(geo.box(.095,.012,.008,0),'#ccffff',{p:[.087,.29,.296]});
  p.add(geo.box(.057,.055,.054,.011),alloy,{p:[0,.335,.24]});
  hero.head.add(p.build(hero.mats));
}

export function dressWhisperer(hero) {
  tuxedo(hero);
  visor(hero);
  const p = new Parts();
  // Lowball glass, ice, citrus wheel and a mint leaf.
  p.add(geo.cyl(.078,.066,.14,16),'#df9c4d',{p:[0,.088,0]});
  p.add(geo.cyl(.069,.065,.022,16),'#afc2d3',{p:[0,.016,0]});
  for (const x of [-.037,.005,.04]) {
    p.add(geo.box(.053,.051,.053,.009),'#ccedff',{p:[x,.164,x*.55],r:[.26,10*x,.3]});
  }
  p.add(geo.torus(.078,.008),'#e2f2ff',{p:[0,.163,0],r:[Math.PI/2,0,0]});
  p.add(geo.cyl(.057,.057,.018,16),'#ff912e',{p:[-.057,.201,0],r:[Math.PI/2,0,0]});
  p.add(geo.torus(.051,.006),'#ffda83',{p:[-.057,.201,.01]});
  p.add(geo.sphere(.033),'#48c090',{p:[.03,.206,0],s:[.47,1.26,.38],r:[0,0,-.75]});
  hero.drink = p.build(hero.mats);
  hero.drink.position.copy(hero.socket.position);
  hero.elbowR.add(hero.drink);
}

export function serveDrink(hero, breath) {
  hero.armR.rotation.set(-.18,0,.11);
  hero.elbowR.rotation.set(-1.63 + breath*2,.5,0);
  hero.armL.rotation.set(.27,0,-.1);
  hero.elbowL.rotation.set(-.18,0,-.44);
  // Keep the glass level as the forearm moves.
  hero.drink.quaternion.copy(hero.armR.quaternion).multiply(hero.elbowR.quaternion).invert();
}
