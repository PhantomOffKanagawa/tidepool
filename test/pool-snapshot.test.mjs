import {it} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {inflateSync,crc32} from 'node:zlib';
import {root} from '../scripts/build.mjs';

it('exports complete 32×32 RGB frames, including black when off',()=>{
  const dir=mkdtempSync(join(tmpdir(),'tidepool-snapshot-'));
  try {
    const file=join(dir,'frames');
    execFileSync('c++',['-std=c++17','-I',join(root,'native/esphome/components/tidepool'),'-x','c++','-','-o',file],{input:`
      #include "pool_snapshot.h"
      #include <cstdio>
      #include <cassert>
      using namespace esphome::tidepool;
      int main(){
        uint8_t rgb[3072];
        for(int i=0;i<3072;i++)rgb[i]=i;
        auto send=[](const uint8_t *bytes,size_t n){
          pool_snapshot.capture(nullptr,32,32); // renderer must skip a busy buffer
          fwrite(bytes,1,n,stdout);
        };
        assert(!pool_snapshot.read(send));
        pool_snapshot.capture(rgb,64,64);
        assert(!pool_snapshot.read(send));
        pool_snapshot.capture(rgb,32,32);
        memset(rgb,0xff,sizeof(rgb)); // setup overlay after capture
        assert(pool_snapshot.read(send));
        assert(pool_snapshot.read(send));
        pool_snapshot.capture(nullptr,32,32);
        assert(pool_snapshot.read(send));
      }`});
    const frames=execFileSync(file);
    assert.equal(frames.length,3172*3);
    for(let i=0;i<3;i++){
      const frame=frames.subarray(i*3172,(i+1)*3172);
      assert.equal(frame.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
      assert.deepEqual([frame.readUInt32BE(16),frame.readUInt32BE(20)],[32,32]);
      for(let at=8;at<frame.length;){
        const end=at+8+frame.readUInt32BE(at);
        assert.equal(crc32(frame.subarray(at+4,end)),frame.readUInt32BE(end));
        at=end+4;
      }
      const rows=inflateSync(frame.subarray(41,frame.length-16));
      assert.equal(rows.length,3104);
      for(let y=0;y<32;y++){
        assert.equal(rows[y*97],0);
        for(let x=0;x<96;x++)assert.equal(rows[y*97+1+x],i===2?0:(96*y+x)%256);
      }
    }
  }finally{rmSync(dir,{recursive:true,force:true})}
});
