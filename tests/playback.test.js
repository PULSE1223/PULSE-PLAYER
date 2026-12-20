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
test('default stays on HLS after a fatal error and releases resources',()=>{
  const v=video(),libs=libraries(),states=[];
  const s=create(v,f=>'stream.'+f,{...libs,onStatus:x=>states.push(x)});
  s.start();assert.equal(libs.instances[0].url,'stream.hls');
  libs.instances[0].error(null,{fatal:true,type:'network'});
  assert.equal(libs.transport.length,0);assert.match(states.at(-1),/Reconnecting/);
  s.destroy();assert.equal(libs.instances[0].destroyed,true);assert.equal(v.handlers.size,0);
});

test('repeated stalls do not switch or seek',()=>{
  const libs=libraries(),v=video(),s=create(v,f=>f,{...libs,format:'hls'});
  s.start();v.emit('playing');v.emit('waiting');v.emit('waiting');v.emit('waiting');
  assert.equal(libs.instances[0].destroyed,undefined);assert.equal(libs.transport.length,0);
  assert.equal(v.currentTime,0);s.destroy();
});

test('missing audio does not switch formats',()=>{
  const libs=libraries(),v=video(),s=create(v,f=>f,{...libs,format:'ts'});
  s.start();libs.transport[0].events.info?.({hasAudio:false});
  assert.equal(libs.transport[0].destroyed,undefined);assert.equal(libs.instances.length,0);s.destroy();
});

test('switches format after five consecutive failures',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const libs=libraries(),v=video(),s=create(v,f=>f,{...libs,format:'ts'});
  s.start();
  for(const delay of [1000,2000,4000,8000,1000]){
    libs.transport.at(-1).error();t.mock.timers.tick(delay);
  }
  assert.equal(libs.instances.length,1);s.destroy();
});

test('retry keeps the selected format',()=>{
  const libs=libraries(),v=video(),s=create(v,f=>f,{...libs,format:'ts'});
  s.start();libs.transport[0].error();s.retry();
  assert.equal(libs.transport[0].destroyed,true);assert.equal(libs.transport[1].src.url,'ts');
  assert.equal(libs.instances.length,0);s.destroy();
});

test('fatal HLS errors wait for a manual retry',()=>{
  const libs=libraries(),v=video(),states=[],s=create(v,f=>f,{...libs,onStatus:x=>states.push(x)});
  s.start();libs.instances[0].error(null,{fatal:true,type:'network'});
  assert.match(states.at(-1),/Reconnecting/);assert.equal(libs.instances.length,1);
  s.retry();assert.equal(libs.instances.length,2);s.destroy();
});

test('fixed format sessions remain independent',()=>{
  const libs=libraries(),a=video(),b=video(),states=[];
  const one=create(a,f=>f,{...libs,format:'hls',onStatus:s=>states.push(s)});
  const two=create(b,f=>f,{...libs,format:'ts'});
  one.start();two.start();libs.instances[0].error(null,{fatal:true,type:'network'});
  assert.match(states.at(-1),/Reconnecting/);assert.equal(libs.transport[0].destroyed,undefined);
  one.destroy();two.destroy();
});
