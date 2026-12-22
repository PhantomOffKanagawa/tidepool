import { Live, areas, loadEngine, device } from '../site/src/pools.js';

const habitats = areas().filter(a => a.panel);
const thumbnails = new Map();
const ready = loadEngine();
const tabs=['Pool','Habitats','Room','Settings'];
const room=[
  ['temperature','Temperature',-10,50,.1,21,'°C','temp','Warmer water brings out amber tones and livelier fish.'],
  ['humidity','Humidity',0,100,1,48,'%','hum','Plants grow taller as humidity rises.'],
  ['co2','CO₂',300,10000,10,600,'ppm','co2','Above 800 ppm, animals slow down and the water clouds.'],
  ['fine_dust','Fine dust',0,500,.1,5,'µg/m³','pm','Above 8 µg/m³, drifting silt softens the light.'],
];
const sourceKey=k=>k+'_sensor';
const isRoom=k=>room.some(([name])=>name===k);
const isSource=k=>room.some(([name])=>sourceKey(name)===k);
const units={temperature:['°C','°F'],humidity:['%'],co2:['ppm'],fine_dust:['µg/m³','μg/m³','ug/m3','µg/m3']};
const classes={temperature:'temperature',humidity:'humidity',co2:'carbon_dioxide',fine_dust:'pm25'};
const roam=['room_beyond_the_edges','Beyond edges',0,150,5,Math.round(device.margin*100)];
const tour=['change_area_every','Rotate every',0,240,1,0];
const ranges = [
  tour,
  ['speed', 'Speed', 10, 200, 10, 100],
  ['population', 'Population', 20, 300, 10, 120],
  ['brightness', 'Panel brightness', 1, 100, 1, 100],
  roam,
];
const switches = [['day_and_night','Day and night'], ['smooth_motion','Smooth motion'], ['wrap_around','Wrap around'], ['seasons_and_growth','Seasons and growth']];
const slider=([k,label,min,max,step])=>`<label>${label}<input id="${k}" type="range" min="${min}" max="${max}" step="${step}"><output id="${k}Value"></output></label>`;
const icons={temperature:'thermometer',humidity:'water-percent',co2:'molecule-co2',fine_dust:'blur'};
const css = `
:host{display:block;--sea:var(--primary-color,#008cb0);--foam:color-mix(in srgb,var(--sea) 11%,transparent);--line:var(--divider-color,#8883);--muted:var(--secondary-text-color,#63768a)}
*{box-sizing:border-box}
[hidden]{display:none!important}
ha-card{display:flex;flex-direction:column;overflow:hidden;height:var(--studio-height,clamp(440px,80dvh,568px));padding:0 16px;border-radius:var(--ha-card-border-radius,14px);background:var(--ha-card-background,var(--card-background-color,#fff));color:var(--primary-text-color,#163645);font:14px/1.35 var(--primary-font-family,system-ui)}
button,select{font:inherit;color:inherit}
button{cursor:pointer;border:0;border-radius:21px;background:var(--foam);min-height:36px;padding:7px 13px}
button:hover{box-shadow:inset 0 0 0 1px var(--sea)}
button:disabled{opacity:.5;cursor:default}button:focus-visible,summary:focus-visible{outline:2px solid var(--sea);outline-offset:-2px}
header,section,footer,nav,label,summary{display:flex;align-items:center;gap:10px;flex-shrink:0}
header,footer,label{justify-content:space-between}
header{height:48px;font-size:18px;font-weight:500}
header span{display:flex;align-items:center;gap:8px}
ha-icon{color:var(--sea);--mdc-icon-size:21px}
small{font-size:12px;color:var(--muted);font-weight:400}
header small{background:var(--foam);border-radius:15px;padding:4px 10px}
section{background:var(--foam);border-radius:12px;padding:9px;gap:16px;height:132px}
section>div{min-width:0;max-height:100%;overflow:auto;scrollbar-width:thin}
#pool i{position:absolute;width:22px;height:22px;margin:-11px;pointer-events:none;border:2px solid #fff;border-radius:50%}
#pool{position:relative;padding:0;flex:none;height:100%;aspect-ratio:1;background:#06252e;border-radius:9px;overflow:hidden}
canvas,img{display:block;width:100%;image-rendering:pixelated}
h2{margin:3px 0 5px;font-size:18px;line-height:1.15;font-weight:550}
#guest,#season,#count{font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
nav{gap:4px}nav button{flex:1;padding:7px 2px;font-size:13px}
#tabs{border-bottom:1px solid var(--line);margin-top:6px;gap:0}
#tabs button{border-radius:0;background:none;height:40px;color:var(--muted);font-weight:500}
#tabs button:hover{background:var(--foam);box-shadow:none;color:inherit}
#tabs button[aria-pressed=true]{box-shadow:inset 0 -2px var(--sea);color:var(--sea)}
.view{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-gutter:stable;padding:4px 2px 8px 0}
#quick{margin:8px 0}
#strip{display:grid;gap:6px;grid-template-columns:repeat(auto-fill,minmax(76px,1fr));padding:5px 0}
#strip button{padding:5px;border-radius:12px;font-size:12px;background:none;align-self:stretch}
#strip img{border-radius:8px;margin-bottom:4px}
#strip button[aria-pressed=true]{background:var(--foam);box-shadow:inset 0 0 0 2px var(--sea)}
label{min-height:42px}
input{accent-color:var(--sea);cursor:pointer}
input[type=range]{flex:1;min-width:0;max-width:44%;margin-left:auto}
output{min-width:42px;text-align:right;font-variant-numeric:tabular-nums}
#Habitats output{min-width:54px}
.tile{border-bottom:1px solid var(--line)}
summary{cursor:pointer;list-style:none;min-height:53px;gap:9px}
summary::-webkit-details-marker{display:none}
summary>span{display:grid;flex:1;min-width:0}
summary small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
summary::after{content:'';width:6px;height:6px;border:solid var(--muted);border-width:0 1.5px 1.5px 0;transform:rotate(45deg);margin:0 5px 3px 2px}
details[open] summary::after{transform:rotate(225deg);margin-top:6px}
summary output{font-weight:500}
.controls{display:grid;gap:7px;padding:0 4px 12px 0;grid-template-columns:minmax(0,1fr)}
.controls button{text-align:left;overflow-wrap:anywhere;font-size:12px;border-radius:8px}
.controls input{width:100%;max-width:none}
.controls select,.controls ha-entity-picker{width:100%;min-width:0}
.controls select{background:var(--card-background-color,#fff);border:1px solid var(--line);padding:8px;border-radius:8px}
#Settings input[type=checkbox]{appearance:none;background:var(--disabled-text-color,#888);width:34px;height:18px;border-radius:11px;margin:0 5px}
#Settings input[type=checkbox]::before{content:'';display:block;width:14px;height:14px;border-radius:50%;margin:2px;background:white}
#Settings input:checked{background:var(--sea)}
#Settings input:checked::before{transform:translateX(16px)}
input:disabled{opacity:.45;cursor:default}
#Settings label{border-bottom:1px solid var(--line)}
footer{height:56px;gap:5px;border-top:1px solid var(--line)}
footer small{flex:1;min-width:0;max-height:46px;overflow:auto}
footer button{padding-inline:10px;font-size:13px}
#reset{background:none;color:var(--sea)}
#apply{background:var(--sea);color:var(--text-primary-color,#fff)}
#error{color:var(--error-color,#b33);max-height:40px;overflow:auto}
@media(max-height:630px){section{height:100px}header{height:40px}footer{height:48px}}
`;

class Preview extends Live {
  picture() {
    const {data}=this.pool.leds({vivid:device.vivid!==false,floor:device.floor,smooth:this.smooth});
    this.image.data.set(data);
    this.ctx.putImageData(this.image,0,0);
    this.at=this.pool.time;
  }
}

class TidepoolStudio extends HTMLElement {
  static getStubConfig(hass) {
    const found = Object.keys(hass?.states || {}).filter(k => /^select\..+_area$/.test(k) &&
      hass.states[k.replace(/_area$/,'_rare_guests_come')]);
    const entity=found.length===1?found[0]:undefined;
    const camera=entity?.replace(/^select\./,'camera.').replace(/_area$/,'_pool_camera');
    return {type:'custom:tidepool-studio', ...(entity&&{entity}), ...(camera&&hass.states[camera]&&{camera})};
  }
  getCardSize(){return 10}
  getGridOptions(){return {columns:12,rows:9,min_columns:6}}
  static getConfigForm() {
    return {schema:[{name:'entity',selector:{entity:{domain:'select'}}}, {name:'camera',selector:{entity:{domain:'camera'}}}],computeLabel:f=>f.name==='camera'?'Panel camera (auto-detected)':'Tidepool area (empty for demo)'};
  }
  waiting = new Map();
  constructor() {
    super();
    this.draft={};
    const root = this.attachShadow({mode:'open'});
    this.el = id => root.getElementById(id);
    root.innerHTML = `<style>${css}</style><ha-card>
      <header><span><ha-icon icon="mdi:waves"></ha-icon>Tidepool Studio</span><small id="status"></small></header>
      <section><button id="pool" aria-label="Feed preview"><img id="frame" alt="Panel snapshot" hidden></button><div>
        <small id="mode">Simulation</small><h2 id="name"></h2><div id="count"></div><small id="season"></small><div id="guest"></div>
      </div></section>
      <nav id="tabs" aria-label="Tidepool views">${tabs.map(t=>`<button aria-controls="${t}">${t}</button>`).join('')}</nav>
      <div class="view" id="Pool">
        <nav id="quick"><button id="feed">Feed</button><button id="pause">Pause</button><button id="invite">Rare guest</button></nav>
        ${ranges.slice(1,3).map(slider).join('')}
        <small id="hatch"></small>
      </div>
      <div class="view" id="Habitats" hidden>
        ${slider(tour)}
        <small>Set to zero to stay in one habitat.</small><div id="strip"></div>
      </div>
      <div class="view" id="Room" hidden>
        <div id="tiles">${room.map(([k,label,min,max,step,,,,tip])=>`
          <details class="tile" name="reading">
            <summary><ha-icon icon="mdi:${icons[k]}"></ha-icon><span>${label}<small id="${k}Summary"></small></span><output id="${k}Value"></output></summary>
            <div class="controls">
            <button id="${k}Info"></button>
            <select id="${k}Source" aria-label="${label} sensor"></select>
            <small id="${k}Status"></small>
            <input aria-label="Manual ${label}" type="range" id="${k}" min="${min}" max="${max}" step="${step}">
            <small>${tip}</small>
          </div></details>`).join('')}</div>
        <small id="day"></small>
      </div>
      <div class="view" id="Settings" hidden>
        ${slider(ranges[3])}
        ${slider(roam)}
        <small>0% keeps animals in view. 100% lets them swim one screen past each edge.</small>
        ${switches.map(([k,label])=>`<label>${label}<input id="${k}" type="checkbox"></label>`).join('')}
      </div>
      <footer><small id="hint"></small><button id="reset">Reset</button><button id="apply">Apply</button></footer>
      <div role="alert" id="error"></div></ha-card>`;
    for(const b of this.el('tabs').children)b.onclick=()=>this.selectTab(b.textContent);
    this.selectTab('Pool');
    for(const [k] of room){
      this.el(k).oninput=e=>{
        if(this.canEditReading(k))this.edit(k,e.target.valueAsNumber);
      };
      this.el(k+'Source').onchange=e=>this.pickSensor(k,e.target.value);
      this.el(k+'Info').onclick=()=>{
        const entityId=this.source(k);
        if(entityId&&this.h?.states[entityId])this.dispatchEvent(new CustomEvent('hass-more-info',{bubbles:true,composed:true,detail:{entityId}}));
      };
    }
    for(const [k] of [...ranges,...switches]) {
      const input=this.el(k);
      input.oninput=()=>this.edit(k,input.type==='range'?input.valueAsNumber:input.checked);
      if(k==='population')input.onchange=()=>this.populate();
    }
    for(const row of root.querySelectorAll('details')){
      row.ontoggle=()=>{
        if(!row.open)return;
        const view=this.el('Room');
        view.scrollTop+=row.getBoundingClientRect().top-view.getBoundingClientRect().top-4;
      };
    }
    this.el('pool').onclick=e=>{
      const r=e.currentTarget.getBoundingClientRect();
      const cell=v=>Math.max(0,Math.min(31,Math.floor(32*v)));
      const col=e.detail?cell((e.clientX-r.left)/r.width):16;
      const row=e.detail?cell((e.clientY-r.top)/r.height):16;
      this.tap(col,row);
    };
    this.el('feed').onclick=()=>this.action('feed',()=>this.live.feed(16,16));
    this.el('invite').onclick=()=>this.action('call_a_rare_guest',()=>this.live.pool.callGuest());
    this.el('pause').onclick=()=>this.edit('pause',!this.value('pause'));
    this.el('reset').onclick=()=>{this.draft={};this.sync();this.populate();this.el('error').textContent=''};
    this.el('apply').onclick=()=>this.apply();
    this.observer=new IntersectionObserver(([entry])=>{this.visible=entry.isIntersecting;if(!this.visible)this.stopCamera();this.animate()});
  }
  selectTab(tab){
    for(const b of this.el('tabs').children){
      const selected=b.textContent===tab;
      b.setAttribute('aria-pressed',String(selected));
      this.el(b.textContent).hidden=!selected;
    }
    if(tab==='Room'&&this.live)this.syncRoom();
  }
  setConfig(config) {
    if(config.entity && !/^select\.[a-z0-9_]+_area$/.test(config.entity)) throw Error('Choose the Tidepool Area entity');
    if(this.panelPrefix!==config.entity?.slice(7,-5))this.waiting.clear();
    this.stopCamera();
    this.camera=config.camera||config.entity?.replace(/^select\./,'camera.').replace(/_area$/,'_pool_camera');
    this.panelPrefix=config.entity?.slice(7,-5);
    this.draft={};
    this.sync();
  }
  set hass(hass){
    this.h=hass;
    for(const [k] of room){
      const key=sourceKey(k);
      if(this.waiting.get(key)===this.source(k))this.waiting.delete(key);
      if(!this.canEditReading(k))delete this.draft[k];
    }
    this.sync();
  }
  id(k) {
    const domain=k==='feed_at'?'text':k==='area'?'select':isSource(k)?'text':isRoom(k)?'number':k==='brightness'?'light':ranges.some(([n])=>n===k)?'number':
      k==='pause'||switches.some(([n])=>n===k)?'switch':['feed','call_a_rare_guest'].includes(k)?'button':'sensor';
    return domain+'.'+this.panelPrefix+'_'+(k==='brightness'?'panel':k);
  }
  state(k){return this.h?.states[this.id(k)]}
  available(k){return !this.panelPrefix||!!this.state(k)&&this.state(k).state!=='unavailable'&&(this.id(k).startsWith('button.')||this.state(k).state!=='unknown')}
  value(k) {
    if(k in this.draft)return this.draft[k];
    const entity=this.state(k);
    if(k==='area')return this.panelPrefix?entity?.state:'pond';
    if(k==='brightness')return Math.round((entity?.attributes.brightness??255)*100/255);
    const range=ranges.find(([key])=>key===k);
    if(range)return this.available(k)&&entity?Number(entity.state):range[5];
    return entity?entity.state==='on':k==='smooth_motion';
  }
  edit(k,v){
    if(k==='area'||k===tour[0])this.rotationStart=performance.now();
    this.draft[k]=v;this.sync();
  }
  source(k){
    if(!this.panelPrefix)return this.draft[sourceKey(k)]||'';
    const key=sourceKey(k);
    return this.available(key)?this.state(key).state.trim():null;
  }
  canEditReading(k){
    return !this.waiting.has(sourceKey(k))&&this.source(k)===''&&!this.draft[sourceKey(k)]&&this.available(k);
  }
  pickSensor(k,id){
    const key=sourceKey(k);
    if(this.waiting.has(key)||this.saving||this.source(k)===null)return;
    delete this.draft[k];
    if(this.panelPrefix&&id===this.source(k))delete this.draft[key];
    else this.draft[key]=id;
    this.sync();
  }
  sensorChoices(k,selected,label){
    let picker=this.el(k+'Source');
    const native=this.h&&customElements.get('ha-entity-picker');
    const disabled=selected===null||this.saving||this.waiting.has(sourceKey(k));
    if(native&&picker.localName==='select'){
      const el=document.createElement('ha-entity-picker');
      el.id=picker.id;
      el.label=label+' sensor';
      el.includeDomains=['sensor'];
      el.allowCustomEntity=false;
      el.showEntityId=true;
      el.addEventListener('value-changed',e=>{
        e.stopPropagation();
        const id=e.detail.value||'';
        if(!id||el.includeEntities.includes(id))this.pickSensor(k,id);
      });
      picker.replaceWith(el);
      picker=el;
    }
    if(picker.localName==='ha-entity-picker')picker.hass=this.h;
    picker.disabled=disabled;
    if(this.el('Room').hidden)return;
    const choices=this.candidates[k]||[];
    if(!this.panelPrefix&&!this.h)choices.push(['sensor.demo_'+k,'Sample room sensor']);
    if(selected&&!choices.some(([id])=>id===selected))choices.push([selected,selected]);
    const signature=JSON.stringify(choices);
    if(picker.localName==='ha-entity-picker'){
      if(picker.signature!==signature){
        picker.includeEntities=choices.map(([id])=>id);
        picker.signature=signature;
      }
      picker.disabled=disabled||!choices.length;
      picker.placeholder=choices.length?'Search sensors':'No compatible sensors';
      picker.value=selected||undefined;
      return;
    }
    if(picker.signature!==signature){
      picker.replaceChildren(new Option('Manual · no sensor',''),...choices.map(([id,name])=>new Option(name,id)),new Option('Assignment unavailable','?'));
      picker.lastChild.disabled=true;
      picker.signature=signature;
    }
    picker.value=selected??'?';
  }
  syncRoom(){
    const air={};
    // Group sensors once per HA update. Never enumerate the registry on the other tabs.
    this.candidates={};
    if(this.h&&!this.el('Room').hidden){
      for(const [id,s] of Object.entries(this.h.states)){
        if(!id.startsWith('sensor.')||id.length>120)continue;
        const {device_class,unit_of_measurement,friendly_name}=s.attributes;
        const type=device_class||'temperature';
        const key=room.find(([k])=>classes[k]===type&&units[k].includes(unit_of_measurement))?.[0];
        if(key)(this.candidates[key]??=[]).push([id,friendly_name?friendly_name+' · '+id:id]);
      }
    }
    for(const [k,label,min,max,step,fallback,unit,key] of room){
      const field=sourceKey(k), source=this.source(k);
      const selected=this.waiting.get(field)??this.draft[field]??source;
      const pending=this.panelPrefix&&selected!==source;
      const linked=this.h?.states[source];
      const entity=this.panelPrefix?this.state(k):linked, input=this.el(k);
      const attrs=entity?.attributes||{};
      const displayUnit=attrs.unit_of_measurement||unit;
      const fahrenheit=displayUnit==='°F';
      const manual=this.canEditReading(k);
      const reading=this.panelPrefix||(source&&this.h)?Number(entity?.state):source?({temp:24,hum:62,co2:920,pm:12})[key]:fallback;
      const value=manual?this.draft[k]??reading:reading;
      const valid=Number.isFinite(value);
      this.el(k+'Value').textContent=valid?value+' '+displayUnit:'—';
      this.sensorChoices(k,selected,label);
      const info=this.el(k+'Info');
      info.hidden=!source||!this.h;
      info.disabled=!linked;
      info.textContent=source?'↗ '+source:'';
      const status=this.el(k+'Status');
      const candidate=this.h?.states[selected];
      const offline=source&&this.h&&(!linked||['unknown','unavailable'].includes(linked.state));
      status.textContent=this.waiting.has(field)?'Waiting for panel confirmation…':pending?(selected?(candidate?'Selected · '+candidate.state+' '+(candidate.attributes.unit_of_measurement||'')+' · ':'')+'Apply to link this sensor.':'Apply to unlink before editing manually.'):
        source===null?'Cannot verify the assignment.':offline?(this.panelPrefix?'Sensor unavailable · panel retains its last reading.':'Sensor unavailable'):
        source?(linked?'Sensor · '+linked.state+' '+(linked.attributes.unit_of_measurement||''):'Sample reading'):
        !manual?'Panel reading unavailable.':this.panelPrefix&&k in this.draft?'Panel now · '+reading+' '+displayUnit:'Manual control';
      this.el(k+'Summary').textContent=offline?'Sensor unavailable':pending?'Pending change':source===null?'Assignment unavailable':
        source?linked?.attributes.friendly_name||source:'Manual';
      status.hidden=status.textContent==='Manual control';
      input.hidden=input.disabled=!manual;
      input.min=attrs.min??(fahrenheit?min*1.8+32:min);
      input.max=attrs.max??(fahrenheit?max*1.8+32:max);
      input.step=attrs.step??step;
      if(valid)input.value=value;
      air[key]=valid?(fahrenheit?(value-32)*5/9:value):fallback;
    }
    this.live.air(air);
    const light=this.state('room_light');
    this.el('day').textContent=[this.state('season')?.state,light&&'Room light '+light.state+' '+(light.attributes.unit_of_measurement||'')].filter(Boolean).join(' · ');
  }
  async connectedCallback() {
    try {
      await ready;
      if(!this.isConnected)return;
      if(!this.live){
        this.live=new Preview('pond',724);
        this.el('pool').append(this.live.canvas);
        for(const a of habitats){
          const button=document.createElement('button'),img=document.createElement('img');
          img.alt='';
          button.append(img,a.name);
          button.onclick=()=>this.edit('area',a.id);
          button.dataset.area=a.id;
          this.el('strip').append(button);
        }
      }
      this.sync();
      this.observer.observe(this);
      this.thumbs();
    }catch(e){this.el('error').textContent=e.message}
  }
  async thumbs(){
    let sample;
    for(const b of this.el('strip').children){
      await new Promise(requestAnimationFrame);
      if(!this.isConnected)return;
      const id=b.dataset.area;
      if(!thumbnails.has(id)){
        if(sample)sample.setArea(id);else sample=new Live(id,724);
        thumbnails.set(id,sample.canvas.toDataURL());
      }
      b.firstChild.src=thumbnails.get(id);
    }
  }
  disconnectedCallback(){this.observer.disconnect();cancelAnimationFrame(this.frame);this.stopCamera()}
  stopCamera(){
    this.cameraRequest=null;
    this.nextFrame=0;
    this.showFrame(false);
  }
  showFrame(active){
    this.el('frame').hidden=!active;
    if(this.live)this.live.canvas.hidden=active;
    this.el('mode').textContent=active?'Panel snapshot':this.camera&&this.panelPrefix&&Object.keys(this.draft).length?'Edit preview':'Simulation';
    this.el('pool').ariaLabel=this.panelPrefix&&this.draft.area===undefined?'Feed panel at this spot':'Feed preview';
  }
  cameraPath(){
    if(!this.camera||!this.panelPrefix||!this.available('area')||this.saving||Object.keys(this.draft).length||this.waiting.size)return;
    const state=this.h?.states[this.camera];
    const path=state?.attributes.entity_picture;
    if(state?.state!=='unavailable'&&path?.startsWith('/api/camera_proxy/'))return path;
  }
  updateCamera(t){
    const path=this.cameraPath();
    if(!path){if(this.cameraRequest||!this.el('frame').hidden)this.stopCamera();return}
    if(this.cameraRequest&&t-this.started>8000){this.stopCamera();this.nextFrame=t+4000}
    if(this.cameraRequest||t<this.nextFrame)return;
    const image=this.cameraRequest=new Image();
    this.started=t;
    const url=new URL(path,location.origin);
    url.searchParams.set('t',Date.now());
    image.id='frame';image.alt='Panel snapshot';
    image.onload=image.onerror=e=>{
      if(this.cameraRequest!==image)return;
      this.cameraRequest=null;
      const ok=e.type==='load'&&[32,256].includes(image.naturalWidth)&&image.naturalHeight===image.naturalWidth&&this.cameraPath()===path&&this.visible&&!document.hidden;
      if(ok)this.el('frame').replaceWith(image);
      this.showFrame(ok);
      this.nextFrame=performance.now()+(ok?1500:6000);
    };
    image.src=url.href;
  }
  animate(){
    cancelAnimationFrame(this.frame);
    let last=performance.now();
    const loop=t=>{
      if(!this.visible||!this.isConnected)return;
      if(!document.hidden&&this.camera)this.updateCamera(t);
      if(this.el('frame').hidden&&!this.value('pause')&&!document.hidden){
        if(!this.panelPrefix&&this.draft.change_area_every&&t-this.rotationStart>=this.draft.change_area_every*60000){
          const i=habitats.findIndex(a=>a.id===this.live.area);
          this.edit('area',habitats[(i+1)%habitats.length].id);
        }
        const dt=Math.min(.08,(t-last)/1000)*this.value('speed')/100;
        this.live.tick(dt/2);this.live.tick(dt/2);
        if(!this.panelPrefix&&t-(this.statsAt||0)>500){this.statsAt=t;this.stats()}
      }
      last=t;this.frame=requestAnimationFrame(loop);
    };
    this.frame=requestAnimationFrame(loop);
  }
  populate(){
    if(!this.live)return;
    this.live.pool.crowd=this.value('population')/100;
    this.live.setArea(this.live.area);
  }
  stats(){
    this.live.pool.mirror();
    const count=this.panelPrefix?this.state('animals')?.state:this.live.pool.creatures.length;
    const hatch=this.state('next_egg_hatches_in');
    this.el('hatch').textContent=hatch&&this.available('next_egg_hatches_in')?'Next egg hatches in '+hatch.state+' '+(hatch.attributes.unit_of_measurement||''):'';
    this.el('count').textContent=count==null?'':count+' animals';
    this.el('season').textContent=this.panelPrefix?this.state('season')?.state||'':'';
    this.el('guest').textContent=(this.panelPrefix?this.state('rare_guest')?.state:this.live.guest())||'';
  }
  sync(){
    if(!this.live)return;
    const area=this.value('area'), current=habitats.find(a=>a.id===area);
    const options=this.state('area')?.attributes.options;
    this.el('status').textContent=!this.panelPrefix?'Demo':!this.available('area')?'Offline':Object.keys(this.draft).length?'Unsaved':'Connected';
    this.el('name').textContent=current?.name||area||'Unavailable';
    this.el('pool').disabled=!current;
    this.el('pool').ariaLabel=this.panelPrefix&&this.draft.area===undefined?'Feed panel at this spot':'Feed preview';
    this.live.canvas.style.visibility=current?'visible':'hidden';
    if(current&&(this.live.area!==area||this.live.pool.crowd!==this.value('population')/100)&&this.shadowRoot.activeElement!==this.el('population')){this.live.pool.crowd=this.value('population')/100;this.live.setArea(area)}
    for(const b of this.el('strip').children){
      b.hidden=!!options&&!options.includes(b.dataset.area);
      b.setAttribute('aria-pressed',String(b.dataset.area===area));
    }
    for(const [k] of [...ranges,...switches]){
      const input=this.el(k);
      input.disabled=!this.available(k);
      if(input.type==='range'){
        input.value=this.value(k);this.el(k+'Value').textContent=input.disabled?'—':k===tour[0]?(+input.value?input.value+' min':'Off'):input.value+'%';
      }else input.checked=this.value(k);
    }
    const pool=this.live.pool;
    const margin=Math.min(pool.w,pool.h)*this.value(roam[0])/100;
    if(pool.roam!==margin){
      pool.roam=margin;
      pool.resize(pool.w,pool.h);
    }
    this.syncRoom();
    this.live.canvas.style.filter='brightness('+this.value('brightness')+'%)';
    const now=new Date();
    this.live.smooth=this.value('smooth_motion');
    this.live.pool.wrap=this.value('wrap_around');
    this.live.pool.e.wrap(+this.live.pool.wrap);
    const year=this.value('seasons_and_growth')?(now-Date.UTC(now.getUTCFullYear(),0,1))/31557600000:-1;
    this.live.clock(this.value('day_and_night')?now.getHours():null,year);
    this.el('pause').textContent=this.value('pause')?'Resume':'Pause';
    for(const [id,k] of [['pause','pause'],['feed','feed'],['invite','call_a_rare_guest']])
      this.el(id).disabled=!this.available(k);
    this.el('apply').hidden=!this.panelPrefix;
    if(!this.cameraPath())this.stopCamera();
    else if(this.el('frame').hidden)this.showFrame(false);
    this.el('hint').textContent=this.panelPrefix?(this.draft.area!==undefined?'Tap to feed preview only':this.state('feed_at')?'Tap to feed the panel':'Use Feed for this panel'):'Tap the pool to feed';
    this.el('apply').disabled=this.saving||!this.available('area')||!Object.keys(this.draft).length;
    this.stats();
  }
  async tap(col,row){
    // A staged habitat is a sandbox. Do not feed a different habitat on the device.
    if(this.panelPrefix&&this.draft.area===undefined){
      const point=this.state('feed_at');
      if(!point||point.state==='unavailable'){
        this.el('error').textContent='Tap feeding needs Tidepool 1.1 or later. Use Feed for a random spot.';
        return;
      }
      try{
        await this.h.callService('text','set_value',{entity_id:this.id('feed_at'),value:col+','+row});
        this.el('error').textContent='';
        this.nextFrame=performance.now()+200;
      }catch(e){this.el('error').textContent=e.message;return}
    }
    this.live?.feed(col+.5,row+.5);
    const ring=document.createElement('i');
    ring.style.left=(col+.5)*100/32+'%';
    ring.style.top=(row+.5)*100/32+'%';
    this.el('pool').append(ring);
    ring.animate([{transform:'scale(.2)',opacity:1},{transform:'scale(2)',opacity:0}],550).onfinish=()=>ring.remove();
  }
  async action(k,preview){
    try{
      if(this.panelPrefix)await this.h.callService('button','press',{entity_id:this.id(k)});
      preview();
    }catch(e){this.el('error').textContent=e.message}
  }
  async apply(){
    if(!this.panelPrefix)return;
    this.saving=true;this.sync();this.el('error').textContent='';
    try{
      for(const [k,v] of Object.entries(this.draft)){
        if(isRoom(k)&&!this.canEditReading(k))throw Error('Sensor assignment changed. Reset the preview before editing.');
        if(!this.available(k))throw Error(k+' unavailable');
        const id=this.id(k),domain=id.split('.')[0];
        const [service,data]=domain==='select'?['select_option',{option:v}]:domain==='light'?['turn_on',{brightness_pct:v}]:
          (domain==='number'||domain==='text')?['set_value',{value:v}]:[v?'turn_on':'turn_off',{}];
        await this.h.callService(domain,service,{entity_id:id,...data});
        if(isSource(k)&&this.id(k)===id&&this.state(k)?.state!==v){
          this.waiting.set(k,v);
          setTimeout(()=>{
            if(this.waiting.get(k)!==v)return;
            this.waiting.delete(k);
            this.el('error').textContent='Sensor change unconfirmed. Check the panel assignment.';
            this.sync();
          },10000);
        }
        if(this.draft[k]===v)delete this.draft[k];
      }
    }catch(e){this.el('error').textContent=e.message}
    finally{this.saving=false;this.sync()}
  }
}
if(!customElements.get('tidepool-studio')){
  customElements.define('tidepool-studio',TidepoolStudio);
  (window.customCards??=[]).push({type:'tidepool-studio',name:'Tidepool Studio',description:'Preview habitats and care for your LED pool.'});
}
