const test=require('node:test');
const assert=require('node:assert/strict');
const {create}=require('../playback');
function video(){
  const handlers=new Map();
  return {currentTime:0,paused:true,buffered:{length:0},canPlayType:()=>'',pause(){this.paused=true},
    load(){},removeAttribute(){},play(){this.paused=false;return Promise.resolve()},
    addEventListener(k,f){handlers.set(k,f)},removeEventListener(k){handlers.delete(k)},
    emit(k){handlers.get(k)?.()},handlers};
}
function libraries(){
  const instances=[],transport=[];
  class Hls{
    static isSupported(){return true}
    static Events={ERROR:'error'};
    static ErrorTypes={MEDIA_ERROR:'media'};
    constructor(){instances.push(this)}
    on(_,f){this.error=f}
    loadSource(url){this.url=url}
    attachMedia(){}
    destroy(){this.destroyed=true}
    recoverMediaError(){this.recovered=true}
  }
  const mpegts={isSupported:()=>true,Events:{ERROR:'error'},createPlayer(src){
    const p={src,on(_,f){this.error=f},attachMediaElement(){},load(){},destroy(){this.destroyed=true}};
    transport.push(p);return p;
  }};
  return {Hls,mpegts,instances,transport};
}
test('auto falls back to TS and releases resources on destroy',t=>{
  const v=video(),libs=libraries(),states=[];
  const s=create(v,f=>'stream.'+f,{...libs,onStatus:x=>states.push(x)});
  t.after(()=>s.destroy());s.start();
  assert.equal(libs.instances[0].url,'stream.hls');
  libs.instances[0].error(null,{fatal:true,type:'network'});
  assert.equal(libs.instances[0].destroyed,true);
  assert.equal(libs.transport[0].src.url,'stream.ts');
  v.emit('playing');assert.equal(states.at(-1),'Playing');
  s.destroy();assert.equal(libs.transport[0].destroyed,true);assert.equal(v.handlers.size,0);
});
test('fixed format does not switch and sessions remain independent',t=>{
  const libs=libraries(),a=video(),b=video(),states=[];
  const one=create(a,f=>f,{...libs,format:'hls',onStatus:s=>states.push(s)});
  const two=create(b,f=>f,{...libs,format:'ts'});
  t.after(()=>{one.destroy();two.destroy()});one.start();two.start();
  libs.instances[0].error(null,{fatal:true,type:'network'});
  assert.equal(states.at(-1),'Stream unavailable');
  assert.equal(libs.transport[0].destroyed,undefined);
});
