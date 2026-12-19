/* Independent live playback sessions for the main player and multi-view tiles. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PulsePlayback = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const hlsConfig = {
    enableWorker:true, lowLatencyMode:true, backBufferLength:15,
    maxBufferLength:12, maxMaxBufferLength:24, liveSyncDurationCount:2,
    liveMaxLatencyDurationCount:4, maxLiveSyncPlaybackRate:1.05, capLevelToPlayerSize:true,
    manifestLoadingMaxRetry:2, levelLoadingMaxRetry:2, fragLoadingMaxRetry:3
  };
  const tsConfig = {
    enableWorker:true, enableStashBuffer:true, stashInitialSize:128, lazyLoad:false,
    liveBufferLatencyChasing:true, liveBufferLatencyMaxLatency:4,
    liveBufferLatencyMinRemain:1.5, autoCleanupSourceBuffer:true,
    autoCleanupMaxBackwardDuration:20, autoCleanupMinBackwardDuration:10
  };
  function create(video, urlFor, options={}) {
    const Hls = options.Hls || globalThis.Hls, tsLib = options.mpegts || globalThis.mpegts;
    const automatic=!options.format || options.format==='auto';
    const preferred=['ts','hls'].includes(options.preferredFormat)?options.preferredFormat:'ts';
    const order = automatic ? [preferred,preferred==='ts'?'hls':'ts'] : [options.format];
    const status = options.onStatus || (()=>{});
    let hls=null, ts=null, timer=null, watch=null, generation=0, index=0, retries=0;
    let closed=false, playing=false, blocked=false, lastTime=0, lastProgress=0, failCurrent=null;
    let audioTimer=null, audioMissing=false, audioKnown=false, fallbackIndex=-1, restored=false, currentFormat='';
    let stableSince=0, waits=[], delayedChecks=0, reported=false;
    function clearTimer() { if(timer!=null) clearTimeout(timer); timer=null; }
    function clearAudioTimer() {if(audioTimer!=null)clearTimeout(audioTimer);audioTimer=null;}
    function release() {
      generation++; clearTimer();clearAudioTimer();
      if(hls) {const p=hls; hls=null; try{p.destroy()}catch{}}
      if(ts) {const p=ts; ts=null; try{p.destroy()}catch{}}
      video.pause(); video.removeAttribute('src'); video.load();
    }
    function startAttempt() {
      if(closed) return;
      release();
      if(index>=order.length) {status('Stream unavailable'); return;}
      const format=order[index], gen=generation;currentFormat=format;audioMissing=false;audioKnown=false;
      stableSince=Date.now();waits=[];delayedChecks=0;reported=false;
      playing=false; blocked=false; lastTime=0; lastProgress=Date.now();
      status('Loading '+format.toUpperCase()+'…');
      const fail=()=>{
        if(closed || gen!==generation) return;
        generation++; clearTimer();
        if(playing && automatic && index===0 && !restored) {
          fallbackIndex=index;index++;retries=0;startAttempt();return;
        }
        if(retries<1 && playing) {retries++; startAttempt(); return;}
        if(fallbackIndex>=0 && !restored && index!==fallbackIndex) {
          index=fallbackIndex;restored=true;retries=0;startAttempt();return;
        }
        index++; retries=0; startAttempt();
      };
      const audioFound=()=>{if(gen===generation){clearAudioTimer();audioMissing=false;audioKnown=true;}};
      const noAudio=()=>{
        if(gen!==generation || audioTimer!=null)return;
        if(restored){audioMissing=true;status('No audio track detected ('+format.toUpperCase()+')');return;}
        audioTimer=setTimeout(()=>{
          audioTimer=null;if(gen!==generation||closed)return;
          audioMissing=true;
          if(order.length>1 && index===0) {
            fallbackIndex=index;index++;retries=0;startAttempt();
          } else status('No audio track detected ('+format.toUpperCase()+')');
        },12000);
      };
      failCurrent=fail;
      timer=setTimeout(fail,20000);
      try {
        if(format==='hls' && Hls?.isSupported()) {
          hls=new Hls({...hlsConfig});
          if(Hls.Events.AUDIO_TRACKS_UPDATED)hls.on(Hls.Events.AUDIO_TRACKS_UPDATED,(_,d)=>{
            if(gen!==generation||!d.audioTracks?.length||!hls)return;
            if(hls.audioTrack<0)hls.audioTrack=0;
          });
          if(Hls.Events.BUFFER_CREATED)hls.on(Hls.Events.BUFFER_CREATED,(_,d)=>{
            if(gen!==generation)return;
            if(d.tracks?.audio || d.tracks?.audiovideo)audioFound();
            else if(d.tracks?.video && !hls?.audioTracks?.length)noAudio();
          });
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
          ts.on(tsLib.Events.ERROR,fail);
          if(tsLib.Events.MEDIA_INFO)ts.on(tsLib.Events.MEDIA_INFO,info=>{
            if(info?.hasAudio===true)audioFound();else if(info?.hasAudio===false)noAudio();
          });
          ts.attachMediaElement(video); ts.load();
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
      status(audioMissing?'No audio track detected ('+currentFormat.toUpperCase()+')':'Live · '+currentFormat.toUpperCase());
    }
    function onError() { if(!closed) failCurrent?.(); }
    function onWaiting() {
      if(playing && !video.paused && !closed) {
        const now=Date.now();waits=waits.filter(t=>now-t<30000);waits.push(now);
        stableSince=now;reported=false;status('Buffering…');
        if(waits.length>=3 && automatic && index===0 && !restored)failCurrent?.();
      }
    }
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
          if(end-video.currentTime>10 && end-2>=b.start(b.length-1)) video.currentTime=end-2;
        }
        // Program date/time is optional. A stale HLS feed can be delayed upstream.
        const date=hls?.playingDate;
        if(date && now-date.getTime()>60000) {
          delayedChecks++;
          if(delayedChecks>=2 && automatic && index===0 && !restored) {failCurrent?.();return;}
          if(delayedChecks>=2)status('Provider feed is delayed');
        } else delayedChecks=0;
        if(automatic && audioKnown && !audioMissing && !delayedChecks && !reported &&
            now-stableSince>=20000 && now-lastProgress<6000) {
          reported=true;options.onPreferred?.(currentFormat);
        }
      } catch {}
    }
    video.addEventListener('playing',onPlaying);
    video.addEventListener('error',onError);
    video.addEventListener('waiting',onWaiting);
    watch=setInterval(check,4000);
    return {
      start() {if(!closed) startAttempt();},
      goLive() {
        if(closed)return;
        try {
          const b=video.buffered, sync=hls?.liveSyncPosition;
          if(Number.isFinite(sync) && b.length && sync>=b.start(b.length-1) && sync<b.end(b.length-1)) {
            video.currentTime=sync;return;
          }
          if(b.length && b.end(b.length-1)-b.start(b.length-1)>2) {
            video.currentTime=b.end(b.length-1)-1.5;return;
          }
        } catch {}
        index=0;retries=0;fallbackIndex=-1;restored=false;startAttempt();
      },
      tryOther() {
        if(closed || !automatic)return;
        index=index===0?1:0;retries=0;fallbackIndex=-1;restored=false;startAttempt();
      },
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
