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
    static Events={ERROR:'error',BUFFER_CREATED:'buffers',AUDIO_TRACKS_UPDATED:'audio'};
    static ErrorTypes={MEDIA_ERROR:'media'};
    constructor(){instances.push(this)}
    on(k,f){(this.events??={})[k]=f;if(k==='error')this.error=f}
    loadSource(url){this.url=url}
    attachMedia(){}
    destroy(){this.destroyed=true}
    recoverMediaError(){this.recovered=true}
  }
  const mpegts={isSupported:()=>true,Events:{ERROR:'error',MEDIA_INFO:'info'},createPlayer(src){
    const p={src,events:{},on(k,f){this.events[k]=f;if(k==='error')this.error=f},attachMediaElement(){},load(){},destroy(){this.destroyed=true}};
    transport.push(p);return p;
  }};
  return {Hls,mpegts,instances,transport};
}
test('auto falls back to HLS and releases resources on destroy',t=>{
  const v=video(),libs=libraries(),states=[];
  const s=create(v,f=>'stream.'+f,{...libs,onStatus:x=>states.push(x)});
  t.after(()=>s.destroy());s.start();
  assert.equal(libs.transport[0].src.url,'stream.ts');
  libs.transport[0].error();
  assert.equal(libs.transport[0].destroyed,true);
  assert.equal(libs.instances[0].url,'stream.hls');
  v.emit('playing');assert.equal(states.at(-1),'Live · HLS');
  s.destroy();assert.equal(libs.instances[0].destroyed,true);assert.equal(v.handlers.size,0);
});
test('starts with the learned stream format and switches after repeated stalls',t=>{
  const libs=libraries(),v=video(),s=create(v,f=>f,{...libs,preferredFormat:'hls'});
  t.after(()=>s.destroy());s.start();assert.equal(libs.instances[0].url,'hls');
  v.emit('playing');v.emit('waiting');v.emit('waiting');v.emit('waiting');
  assert.equal(libs.instances[0].destroyed,true);assert.equal(libs.transport[0].src.url,'ts');
});
test('tries the alternate format when the first has no audio',t=>{
  t.mock.timers.enable({apis:['setTimeout','setInterval']});
  const libs=libraries(),v=video(),s=create(v,f=>f,{...libs});
  t.after(()=>s.destroy());s.start();libs.transport[0].events.info({hasAudio:false});
  t.mock.timers.tick(12000);
  assert.equal(libs.transport[0].destroyed,true);assert.equal(libs.instances[0].url,'hls');
});
test('go live seeks to the buffered edge and manual switching respects fixed format',t=>{
  const libs=libraries(),v=video(),s=create(v,f=>f,{...libs,format:'ts'});
  t.after(()=>s.destroy());s.start();
  v.buffered={length:1,start:()=>0,end:()=>50};s.goLive();assert.equal(v.currentTime,48.5);
  s.tryOther();assert.equal(libs.instances.length,0);
});
test('remembers only a stable format with detected audio',t=>{
  t.mock.timers.enable({apis:['setTimeout','setInterval','Date'],now:100000});
  const libs=libraries(),v=video(),preferred=[];
  const s=create(v,f=>f,{...libs,onPreferred:f=>preferred.push(f)});
  t.after(()=>s.destroy());s.start();v.emit('playing');
  libs.transport[0].events.info({hasAudio:true});
  for(let i=0;i<6;i++){v.currentTime+=4;t.mock.timers.tick(4000)}
  assert.deepEqual(preferred,['ts']);
});
test('returns to a playable feed if the alternate fails',t=>{
  t.mock.timers.enable({apis:['setTimeout','setInterval']});
  const libs=libraries(),v=video(),s=create(v,f=>f,{...libs});
  t.after(()=>s.destroy());s.start();v.emit('playing');
  libs.transport[0].events.info({hasAudio:false});t.mock.timers.tick(12000);
  libs.instances[0].error(null,{fatal:true,type:'network'});
  assert.equal(libs.transport.length,2);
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
