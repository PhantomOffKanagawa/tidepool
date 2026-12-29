import {test} from 'node:test';
import assert from 'node:assert/strict';
import {browserPath,chrome} from './phone.mjs';

test('zoom, roaming margins and numeric edits share one live preview', {skip:!browserPath()}, async()=>{
  const page=await chrome();
  try {
    await page.size(360,760);
    await page.open(new URL('../dist/studio/index.html',import.meta.url).href,2);
    const result=await page.eval(`(()=>{
      const card=document.querySelector('tidepool-studio'), el=id=>card.shadowRoot.getElementById(id);
      card.selectTab('Settings');
      const set=(key,value,event='input')=>{
        el(key).value=value;
        el(key).dispatchEvent(new Event(event));
      };
      set('habitat_zoom',75);
      set('room_beyond_the_edges',50);
      const size=[el('visibleSize').textContent,el('roamingSize').textContent,el('window').style.width,card.live.pool.w];
      set('zoomNumber',50,'change');
      const wide=card.live.pool.w;
      set('zoomNumber',150,'change');
      return [...size,wide,card.live.pool.w,el('habitat_zoom').value,el('error').textContent];
    })()`);
    assert.deepEqual(result,['240 × 240 in view','480 × 480 roaming area','50%',240,360,120,'150','']);
    const calls=await page.eval(`(async()=>{
      const card=document.querySelector('tidepool-studio'), calls=[];
      card.setConfig({entity:'select.reef_area'});
      const states={
        'select.reef_area':{state:'reef',attributes:{options:['reef']}},
        'number.reef_habitat_zoom':{state:'75',attributes:{}},
        'number.reef_room_beyond_the_edges':{state:'50',attributes:{}}
      };
      card.hass={states,callService:async(...args)=>calls.push(args)};
      const slider=card.el('habitat_zoom');
      for(const v of [80,85,90]){
        slider.value=v;
        slider.dispatchEvent(new Event('input'));
      }
      await new Promise(resolve=>setTimeout(resolve,300));
      delete states['number.reef_habitat_zoom'];
      card.hass={states};
      return [calls,slider.disabled,card.el('zoomNumber').disabled,card.el('extent').hidden];
    })()`);
    assert.deepEqual(calls,[[['number','set_value',{entity_id:'number.reef_habitat_zoom',value:90}]],true,true,true]);
  } finally { await page.close(); }
});
