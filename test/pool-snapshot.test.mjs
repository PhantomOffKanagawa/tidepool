import {it} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {inflateSync,crc32} from 'node:zlib';
import {root} from '../scripts/build.mjs';

for (const side of [32,64]) it(`exports complete ${side}×${side} RGB frames, including black when off`,()=>{
  const stride = side*3+1, size = stride*side+68;
  const dir=mkdtempSync(join(tmpdir(),'tidepool-snapshot-'));
  try {
    const file=join(dir,'frames');
    execFileSync('c++',['-std=c++17',`-DPOOL_PANEL_SIDE=${side}`,'-I',join(root,'native/esphome/components/tidepool'),'-x','c++','-','-o',file],{input:`
      #include "pool_snapshot.h"
      #include <cstdio>
      #include <cassert>
      using namespace esphome::tidepool;
      int main(){
        uint8_t rgb[${side*side*3}];
        for(int i=0;i<${side*side*3};i++)rgb[i]=i;
        auto send=[](const uint8_t *bytes,size_t n){
          pool_snapshot.capture(nullptr,${side},${side}); // renderer must skip a busy buffer
          fwrite(bytes,1,n,stdout);
        };
        assert(!pool_snapshot.read(send));
        pool_snapshot.capture(rgb,1,1);
        assert(!pool_snapshot.read(send));
        pool_snapshot.capture(rgb,${side},${side});
        memset(rgb,0xff,sizeof(rgb)); // setup overlay after capture
        assert(pool_snapshot.read(send));
        assert(pool_snapshot.read(send));
        pool_snapshot.capture(nullptr,${side},${side});
        assert(pool_snapshot.read(send));
      }`});
    const frames=execFileSync(file);
    assert.equal(frames.length,size*3);
    for(let i=0;i<3;i++){
      const frame=frames.subarray(i*size,(i+1)*size);
      assert.equal(frame.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
      assert.deepEqual([frame.readUInt32BE(16),frame.readUInt32BE(20)],[side,side]);
      for(let at=8;at<frame.length;){
        const end=at+8+frame.readUInt32BE(at);
        assert.equal(crc32(frame.subarray(at+4,end)),frame.readUInt32BE(end));
        at=end+4;
      }
      const rows=inflateSync(frame.subarray(41,frame.length-16));
      assert.equal(rows.length,stride*side);
      for(let y=0;y<side;y++){
        assert.equal(rows[y*stride],0);
        for(let x=0;x<side*3;x++)assert.equal(rows[y*stride+1+x],i===2?0:(side*3*y+x)%256);
      }
    }
  }finally{rmSync(dir,{recursive:true,force:true})}
});

for(const side of [32,64]) it(`encodes the ${side}×${side} pool for the native camera`,()=>{
  const dir=mkdtempSync(join(tmpdir(),'tidepool-camera-'));
  try {
    const file=join(dir,'camera');
    execFileSync('c++',['-std=c++17',`-DPOOL_PANEL_SIDE=${side}`,'-I',join(root,'native/esphome/components/tidepool'),'-x','c++','-','-o',file],{input:`
      #include "pool_jpeg.h"
      #include <cstdio>
      int main(){
        uint8_t rgb[${side}][${side*3+1}]{};
        for (auto &row : rgb) for (unsigned x=0;x<sizeof row;x++) row[x]=x%2?0:255;
        esphome::tidepool::PoolJpeg jpeg;
        auto n=jpeg.encode(rgb[0],sizeof rgb[0]);
        fwrite(jpeg.data,1,n,stdout);
      }`});
    const jpg=execFileSync(file), sof=jpg.indexOf(Buffer.from([255,192]));
    assert.equal(jpg.readUInt16BE(0),0xffd8);
    assert.ok(sof>0);
    assert.equal(jpg.readUInt16BE(sof+5),side*8);
    assert.equal(jpg.readUInt16BE(sof+7),side*8);
    assert.equal(jpg.readUInt16BE(jpg.length-2),0xffd9);
  }finally{rmSync(dir,{recursive:true,force:true})}
});
