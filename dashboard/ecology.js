import {registries as R} from '../src/engine/registries.js';

// Mirrors the targets in native/src/world.cpp. The simulation eases towards them.
export function effects({temp,hum,co2,pm},comfort){
  const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
  const warmth=clamp((temp-comfort)/12,-1,1);
  const pace=Math.round(warmth*(warmth<0?35:12));
  const height=Math.round(100*clamp((hum-15)/45,.15,1.5));
  const slow=Math.round(65*clamp((co2-800)/1200));
  const dust=Math.round(100*clamp((pm-8)/62));
  return {
    temperature:pace<0?'Cool blue · '+(-pace)+'% slower':pace>0?'Warm amber · '+pace+'% faster':'Neutral color and pace',
    humidity:'Plant growth · '+height+'% of baseline',
    co2:slow?'Cloudier water · '+slow+'% slower':'Clear water · no slowdown',
    fine_dust:dust?'Drifting silt · '+dust+'% intensity':'No drifting silt'
  };
}

export const speciesName=id=>R.species.find(id)?.name||id;

// Tiny silhouettes use the base and accent hues from each animal's natural palette.
export const sprites={
  minnow:'      a/pp  pppppp/ pppaaaaapep/pp  ssssss/       s',
  koi:'     aa/    apppaa/pp paappaaep/ papappaaappp/pp ssaasass/      ss',
  pike:'   ppp/pp pppppp/ papapapapeppp/pp sssssss/    s   s',
  trout:'     aa/    pppppp/pp papapappe/ ppapapappppp/pp  aaaaaaa/     s   s',
  cod:'   pp pp p/pp pppppppp/ pppppapppepp/pp ssaaaaaaa/    ss  s  s/           a',
  tang:'     ppppp/   ppsssspp/a ppspppppep/aassssssppppp/a pppppssppp/   ppppppss/     ssss',
  clownfish:'     spps/    pappappp/pp ppappappep/ ppapappapppp/pp ppappappp/    sspsass/      s',
  garibaldi:'    pppppp/   paapappp/pp pappppppep/ ppppppsppppp/pp ppssppppp/    sssssss/      ss',
  lanternfish:'      pp/pp  ppppppp/ pppppppppep/pp  sasasasa/      s  s',
  shieldhead:'        aaaa/p    ppaapppp/pp  pppappppep/ pppaaaspppppp/pp  ssspsaaaa/p    ss   ss',
  anglerfish:'       pppp/      p    a/     pppp/   ppppppep/pp ppppppppp/ pppppppsssaa/pp ppppss  a/    ppppppaa/      ssss',
  reefshark:'      p/ p    pp/ pp ppppppp/  pppppppppepp/ pp  aaaaaa/ p     ss',
  hammerhead:'      p/p     pp   ppp/pp   pppp  pep/ pppppppppppp/pp ssaaaaaaapp/p     ss   aaa/     s',
  dunkleosteus:'     ppaaaa/pp  ppaaapap/ ppppappappep/pp ppaapapsaa/    ssaaappp/      ss  a',
  eel:'         ppp/  ppp   ppaep/ p  pp  pp/p    pppp/      ss',
  gulper:'         pppp/        ppppep/   ppp ppp/  p  ppppps  a/ p     pppppa/a       ssss',
  shrimp:'         aaaa/   ppppp aa/  paapaapepp/ pap ppppp/ pp  a a a/  ppa/   aaa',
  crab:'a a      a a/aaa p  p aaa/ p ppepepp p/  ppppppppp/ p sssssss p/p p p  p p p',
  lobster:'         ppp p/     p p pppp/a  pppppp   aa/apaapappppep/a  ssssspp  aa/     s s pppp/         ppp p',
  moonjelly:'    pppp/   ppaapp/  ppaaaapp/  pppppppp/  ssssssss/   p p  p/  p   p  p/   p p',
  turtle:'     pppp/   ppaapap/  ppapsppsp pp/ ppaspapspppep/sssaaaaaaapppp/  sp    pps/ pp    pp/      p',
  manta:'       p/      pp/     papp  p/    ppaappp/sssspppppep/    ppaappp/     papp  p/      pp/       p',
  stingray:'       pp/      ppappp/     pappppep/ ssssppappappp/s    sspppss/       pps/        p',
  octopus:'    pppp/   ppaapp/   pppppp/   peppep/   ssssss/  p pp p p/ p p p p  p/  p   p pp',
  manatee:'      pppp/ pp ppaapppp/ppppppppppepp/ pp pppppppsp/     ssppsa/       ss',
  nautilus:'    pppp/  ppaaapp/ pappppap/ papapapp/  ppaapppe/   sssspaaa/       a  a',
  horseshoecrab:'        ppp/      ppaaapp/    ppspapppp/ssssppsppppepp/    ssspssssss/     s s s s',
  trilobite:'       pppp/    apapaaaap/  papapapppep/ ppspspspppppp/  sspspsssss/   s s s s s',
  anomalocaris:'       a a/ p  p ppppp/  ppapapappe/ppppppppppppa/  ss s ss  paa/    s s    a a',
  seascorpion:' pp        a a/p  p  p p  aa/ p pppppppp/  apapapappep/   s s ss pp/    s  s  s aa/           a a',
  orthocone:'        pa/     papapa/  papapapapa/pppapapapapeaa/  sasasasasp/     sasasa aa/        sa',
  isopod:'      pppp/   pppapapp/  papapapapep/ ppspspspsppa/  sssssssss/   s s s s s',
  vampiresquid:'     pp/  a pppp a/  appaappa/   peppep/   pppppp/  pspspspp/ ppapspsapp/ p  p  p  p',
  giantsquid:'     pp/    papp/   ppaapp/    pppp/    eppe/    ssss/   p pp p/  p  p   p/  p      p/ p        p'
};
// Tuned at 14 × 10 pixels for contrast on both Studio backgrounds.
const portraitColors={
  trilobite:{p:'#b47a50',s:'#633e35',a:'#f2c489'},
  shieldhead:{p:'#5399ac',s:'#285379',a:'#a5dcdf'},
  turtle:{p:'#66b978',s:'#286955',a:'#e4cd79'},
  horseshoecrab:{p:'#ac7448',s:'#633e35',a:'#e2a86b'},
  hammerhead:{p:'#468ed0',s:'#275385',a:'#92d9ff'},
  clownfish:{p:'#ff7618',s:'#682d23',a:'#fff5dc'},
  stingray:{p:'#aa8064',s:'#704946',a:'#50caff'},
  tang:{p:'#348af8',s:'#172e79',a:'#ffd544'},
};
export function portrait(id){
  const sp=R.species.find(id), palette=sp?.palettes?.natural?.[0];
  const canvas=document.createElement('canvas');
  canvas.width=14;canvas.height=10;canvas.setAttribute('aria-hidden','true');
  const ctx=canvas.getContext('2d'),[h,s,l]=palette?.base||[190,55,48];
  const colors={p:'hsl('+h+' '+Math.max(40,s)+'% '+Math.min(78,Math.max(52,l))+'%)',
    s:'hsl('+h+' 44% 38%)',a:'hsl('+(palette?.accent?.[0]??45)+' 80% 82%)',e:'#061019',...portraitColors[id]};
  const rows=(sprites[id]||sprites.minnow).split('/');
  rows.forEach((row,y)=>[...row].forEach((key,x)=>{
    if(key===' ')return;
    ctx.fillStyle=colors[key];ctx.fillRect(x,y+Math.floor((10-rows.length)/2),1,1);
  }));
  return canvas;
}

export function census(card){
  const counts=new Map();
  if(card.panelPrefix){
    const options=card.state('call_an_animal')?.attributes.options?.slice(1);
    if(!options||!card.available('species_counts'))return null;
    const fields=card.state('species_counts').state.split(',');
    if(fields.length!==options.length||fields.some(n=>!/^\d+$/.test(n)))return null;
    fields.forEach((n,i)=>{if(+n)counts.set(options[i],+n)});
  }else{
    for(const {sp} of card.live.pool.creatures)counts.set(sp.id,(counts.get(sp.id)||0)+1);
  }
  return [...counts].sort(([a,x],[b,y])=>y-x||speciesName(a).localeCompare(speciesName(b)));
}

export function paintCensus(card,rows){
  const list=card.el('species');
  const signature=JSON.stringify([rows,card.pixels]);
  if(list.signature===signature)return;
  list.signature=signature;
  list.replaceChildren();
  card.el('portraits').hidden=!rows?.length;
  card.el('portraits').setAttribute('aria-pressed',String(!!card.pixels));
  if(!rows?.length){
    list.textContent=rows?'No animals yet':card.state('species_counts')?'Waiting for species data':'Panel firmware update needed for species counts';
    return;
  }
  for(const [id,n] of rows){
    const row=document.createElement('div'),name=document.createElement('span'),count=document.createElement('b');
    name.textContent=speciesName(id);count.textContent=n;
    if(card.pixels)row.append(portrait(id));
    row.append(name,count);list.append(row);
  }
}
