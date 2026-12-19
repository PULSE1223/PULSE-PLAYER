/* Independent live playback sessions for the main player and multi-view tiles. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PulsePlayback = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const hlsConfig = {
    enableWorker:true, lowLatencyMode:false, backBufferLength:30,
    maxBufferLength:45, maxMaxBufferLength:75, liveSyncDurationCount:3,
    liveMaxLatencyDurationCount:8, capLevelToPlayerSize:true,
    manifestLoadingMaxRetry:2, levelLoadingMaxRetry:2, fragLoadingMaxRetry:3
  };
  const tsConfig = {
    enableWorker:true, enableStashBuffer:true, stashInitialSize:512,
    liveBufferLatencyChasing:true, liveBufferLatencyMaxLatency:10,
    liveBufferLatencyMinRemain:3, autoCleanupSourceBuffer:true,
    autoCleanupMaxBackwardDuration:45, autoCleanupMinBackwardDuration:20
  };
  function create(video, urlFor, options={}) {
    const Hls = options.Hls || globalThis.Hls, tsLib = options.mpegts || globalThis.mpegts;
    const order = options.format && options.format !== 'auto' ? [options.format] : ['hls','ts'];
    const status = options.onStatus || (()=>{});
    let hls=null, ts=null, timer=null, watch=null, generation=0, index=0, retries=0;
    let closed=false, playing=false, blocked=false, lastTime=0, lastProgress=0, failCurrent=null;
    function clearTimer() { if(timer!=null) clearTimeout(timer); timer=null; }
    function release() {
      generation++; clearTimer();
      if(hls) {const p=hls; hls=null; try{p.destroy()}catch{}}
      if(ts) {const p=ts; ts=null; try{p.destroy()}catch{}}
      video.pause(); video.removeAttribute('src'); video.load();
    }
    function startAttempt() {
      if(closed) return;
      release();
      if(index>=order.length) {status('Stream unavailable'); return;}
      const format=order[index], gen=generation;
      playing=false; blocked=false; lastTime=0; lastProgress=Date.now();
      status('Loading '+format.toUpperCase()+'…');
      const fail=()=>{
        if(closed || gen!==generation) return;
        generation++; clearTimer();
        if(retries<1 && playing) {retries++; startAttempt(); return;}
        index++; retries=0; startAttempt();
      };
      failCurrent=fail;
      timer=setTimeout(fail,20000);
      try {
        if(format==='hls' && Hls?.isSupported()) {
          hls=new Hls({...hlsConfig});
          hls.on(Hls.Events.ERROR,(_,d)=>{
            if(gen!==generation || !d.fatal) return;
            if(d.type===Hls.ErrorTypes.MEDIA_ERROR && retries<2 && hls) {
              retries++; try{hls.recoverMediaError()}catch{fail()}
            } else fail();
          });
          hls.loadSource(urlFor('hls')); hls.attachMedia(video);
        } else if(format==='hls' && video.canPlayType('application/vnd.apple.mpegurl')) {
          video.src=urlFor('hls');
        } else if(format==='ts' && tsLib?.isSupported()) {
          ts=tsLib.createPlayer({type:'mpegts',isLive:true,url:urlFor('ts')},{...tsConfig});
          ts.on(tsLib.Events.ERROR,fail); ts.attachMediaElement(video); ts.load();
        } else {fail();return;}
        Promise.resolve(video.play()).catch(e=>{
          if(gen!==generation || closed) return;
          if(e?.name==='NotAllowedError') {blocked=true;clearTimer();status('Press play to start');}
          else if(e?.name==='NotSupportedError') fail();
        });
      } catch { fail(); }
    }
    function onPlaying() {
      if(closed) return;
      playing=true; blocked=false; clearTimer(); lastTime=video.currentTime; lastProgress=Date.now();
      status('Playing');
    }
    function onError() { if(!closed) failCurrent?.(); }
    function onWaiting() { if(playing && !video.paused && !closed) status('Buffering…'); }
    function check() {
      if(closed || blocked || !playing || video.paused || video.seeking) return;
      const now=Date.now();
      if(video.currentTime>lastTime+0.1) {lastTime=video.currentTime;lastProgress=now;}
      if(now-lastProgress>12000) {failCurrent?.();return;}
      // Catch up only when playback has fallen far behind its buffered live edge.
      try {
        const b=video.buffered;
        if(b.length) {
          const end=b.end(b.length-1);
          if(end-video.currentTime>18 && end-4>=b.start(b.length-1)) video.currentTime=end-4;
        }
      } catch {}
    }
    video.addEventListener('playing',onPlaying);
    video.addEventListener('error',onError);
    video.addEventListener('waiting',onWaiting);
    watch=setInterval(check,4000);
    return {
      start() {if(!closed) startAttempt();},
      destroy() {
        if(closed) return;
        closed=true; clearInterval(watch);
        video.removeEventListener('playing',onPlaying);
        video.removeEventListener('error',onError);
        video.removeEventListener('waiting',onWaiting);
        release();
      }
    };
  }
  return {create};
});
