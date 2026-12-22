// Run after building, with Playwright or playwright-core installed locally.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const browser=await chromium.launch();
try{
  const page=await browser.newPage({viewport:{width:360,height:800}});
  await page.goto(new URL('preview.html',import.meta.url).href);
  await page.waitForFunction(()=>document.querySelector('tidepool-studio')?.live);
  await page.evaluate(async()=>{
    const ok=(condition,desc)=>{if(!condition)throw Error(desc)};
    const c=document.querySelector('tidepool-studio'),el=id=>c.el(id);
    const choose=(k,id)=>{
      const picker=el(k+'Source');
      picker.value=id;
      ok(picker.value===id,'sensor option '+id);
      picker.dispatchEvent(new Event('change'));
    };
    c.selectTab('Room');
    choose('humidity','sensor.demo_humidity');
    ok(el('humidity').hidden&&c.live.pool.airTarget.hum===62,'demo source');
    choose('humidity','');
    ok(!el('humidity').hidden,'demo manual');
    c.selectTab('Room');
    const calls=[],states={'select.test_area':{state:'pond',attributes:{}},
      'number.test_room_beyond_the_edges':{state:'95',attributes:{}}};
    const h={states,callService:async(d,s,data)=>calls.push([d,s,data.entity_id,data.value])};
    c.setConfig({entity:'select.test_area'});
    c.hass=h;
    ok(el('temperature').hidden,'missing assignment');
    for(const [k,unit,device_class] of [['temperature','°F','temperature'],['humidity','%','humidity'],['co2','ppm','carbon_dioxide'],['fine_dust','µg/m³','pm25']]){
      const source='sensor.room_'+k,field='text.test_'+k+'_sensor',reading='number.test_'+k;
      states[source]={state:'70',attributes:{unit_of_measurement:unit,device_class}};
      states[field]={state:'',attributes:{}};
      states[reading]={state:'68',attributes:{unit_of_measurement:unit}};
      c.hass=h;
      ok(!el(k).hidden,'manual');
      if(k==='temperature')ok(c.live.pool.airTarget.temp===20,'Fahrenheit');
      choose(k,source);
      ok(el(k).hidden&&!calls.length,'pending assignment');
      await c.apply();
      const link=calls.pop();
      ok(el(k).hidden&&link.join('|')===['text','set_value',field,source].join('|'),'link');
      states[field].state=source;
      c.hass=h;
      let info;
      c.addEventListener('hass-more-info',e=>info=e.detail.entityId,{once:true});
      el(k+'Info').click();
      ok(info===source,'open linked sensor');
      states[source].state='unavailable';
      c.hass=h;
      ok(el(k).hidden&&el(k+'Status').textContent.includes('unavailable'),'offline lock');
      choose(k,'');
      ok(el(k).hidden,'pending unlink');
      await c.apply();
      ok(calls.pop().join('|')===['text','set_value',field,''].join('|')&&el(k).hidden,'await confirmation');
      states[field].state='';
      c.hass=h;
      const target=k==='co2'?640:42;el(k).value=target;
      el(k).dispatchEvent(new Event('input'));
      await c.apply();
      ok(calls.pop().join('|')===['number','set_value',reading,target].join('|'),'manual write');
      states[field].state='unknown';
      c.hass=h;
      ok(el(k).hidden,'unknown assignment lock');
    }
    for(const margin of [0,100,150]){
      c.edit('room_beyond_the_edges',margin);
      ok(c.live.pool.roam===margin*c.live.pool.w/100,'preview margin');
      await c.apply();
      ok(calls.pop()[3]===margin,'applied margin');
    }
    customElements.define('ha-entity-picker',class extends HTMLElement{});
    states['sensor.unrelated']={state:'80',attributes:{unit_of_measurement:'%'}};
    states['text.test_humidity_sensor'].state='';
    states['sensor.room_humidity'].state='45';
    c.hass=h;
    const picker=el('humiditySource');
    ok(picker.includeEntities.join(',')==='sensor.room_humidity','only compatible sensors');
    const pick=value=>picker.dispatchEvent(new CustomEvent('value-changed',{detail:{value}}));
    pick('sensor.room_humidity');
    ok(!calls.length&&el('humidity').hidden,'native selection is staged');
    await c.apply();
    ok(calls.pop().join('|')==='text|set_value|text.test_humidity_sensor|sensor.room_humidity','native link');
    states['text.test_humidity_sensor'].state='sensor.room_humidity';
    c.hass=h;
    pick(undefined);
    ok(el('humidity').hidden&&!calls.length,'native clear is staged');
    await c.apply();
    ok(calls.pop().join('|')==='text|set_value|text.test_humidity_sensor|','native clear');
    ok(!el('error').textContent,'no card errors');
  });
  for(const [width,height] of [[320,600],[390,850],[650,900]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>{
      const c=document.querySelector('tidepool-studio'),card=c.shadowRoot.querySelector('ha-card');
      const height=card.offsetHeight;
      for(const tab of ['Pool','Habitats','Room','Settings']){
        c.selectTab(tab);
        if(tab==='Room')c.el('Room').querySelector('details').open=true;
        if(height!==card.offsetHeight||card.scrollHeight>height+1||c.el(tab).scrollWidth>c.el(tab).clientWidth+1)throw Error('overflow in '+tab);
      }
      c.selectTab('Habitats');
      const view=c.el('Habitats');
      view.scrollTop=90;
      const before=view.scrollTop;
      c.el('strip').lastChild.click();
      if(!before||view.scrollTop!==before)throw Error('habitat scroll changed');
    });
  }
  // Serve a local card with a simulated HA camera proxy. No panel or credentials needed.
  let fail=false,requests=0;
  const dir=mkdtempSync(join(tmpdir(),'tide-camera-'));
  let frame;
  try{
    const bin=join(dir,'camera');
    execFileSync('c++',['-std=c++17','-Inative/esphome/components/tidepool','-x','c++','-','-o',bin],{input:`
      #include "pool_snapshot.h"
      #include "pool_jpeg.h"
      #include <cstdio>
      using namespace esphome::tidepool;
      int main(){
        uint8_t rgb[32*32*3];
        for(int y=0;y<32;y++)for(int x=0;x<32;x++){
          int i=3*(y*32+x);
          rgb[i]=x*8;rgb[i+1]=y*8;rgb[i+2]=(x+y)%2?255:0;
        }
        pool_snapshot.capture(rgb,32,32);
        pool_snapshot.pixels([](const uint8_t *p,int stride){
          PoolJpeg jpg;
          auto n=jpg.encode(p,stride);
          fwrite(jpg.data,1,n,stdout);
        });
      }`});
    frame=execFileSync(bin);
  }finally{rmSync(dir,{recursive:true,force:true})}
  await page.route('https://studio.invalid/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/api/camera_proxy/camera.pool'){
      requests++;
      return route.fulfill({status:fail?503:200,contentType:fail?'text/plain':'image/jpeg',body:fail?'Unavailable':frame});
    }
    if(path==='/card.js')return route.fulfill({path:fileURLToPath(new URL('../native/build/tidepool-studio.js',import.meta.url))});
    return route.fulfill({contentType:'text/html',body:'<script src="/card.js"></script><tidepool-studio></tidepool-studio>'});
  });
  await page.goto('https://studio.invalid/');
  await page.evaluate(()=>{
    const card=window.card=document.querySelector('tidepool-studio');
    window.taps=[];
    card.hass={callService:async(...args)=>window.taps.push(args),states:{
      'select.test_area':{state:'pond',attributes:{}},
      'select.test_rare_guests_come':{state:'often',attributes:{}},
      'text.test_feed_at':{state:'',attributes:{}},
      'camera.test_pool_camera':{state:'idle',attributes:{entity_picture:'/api/camera_proxy/camera.pool?token=sample'}}
    }};
    card.setConfig(card.constructor.getStubConfig(card.h));
  });
  await page.waitForFunction(()=>!window.card.el('frame').hidden,null,{timeout:4000});
  assert.equal(await page.evaluate(()=>window.card.el('frame').naturalWidth),256);
  assert.ok(await page.evaluate(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=256;
    const ctx=canvas.getContext('2d');
    ctx.drawImage(window.card.el('frame'),0,0);
    const pixels=ctx.getImageData(0,0,256,256).data;
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const i=4*(y*256+x), col=x>>3,row=y>>3;
      if(Math.abs(pixels[i]-col*8)>4||Math.abs(pixels[i+1]-row*8)>4||Math.abs(pixels[i+2]-255*((col+row)%2))>4)return false;
    }
    return true;
  }));
  const box=await page.locator('button#pool').boundingBox();
  await page.mouse.click(box.x+box.width*.22,box.y+box.height*.8);
  assert.deepEqual(await page.evaluate(()=>window.taps),[['text','set_value',{entity_id:'text.test_feed_at',value:'7,25'}]]);
  assert.equal(await page.evaluate(()=>{window.card.edit('area','reef');return window.card.el('frame').hidden}),true);
  await page.mouse.click(box.x+4,box.y+6);
  assert.equal(await page.evaluate(()=>window.taps.length),1);
  fail=true;
  await page.evaluate(()=>window.card.el('reset').click());
  await page.waitForFunction(()=>window.card.nextFrame>performance.now()+4000,null,{timeout:4000});
  assert.equal(await page.evaluate(()=>window.card.el('frame').hidden),true);
  assert.equal(requests,2);
  console.log('Sensor selection, movement, layout, camera and fallback checks passed');
}finally{await browser.close()}
