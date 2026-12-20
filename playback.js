/* Live playback with automatic recovery. */
(function (root, factory) {
  const api=factory();
  if(typeof module==='object' && module.exports)module.exports=api;
  else root.PulsePlayback=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  const hlsConfig={enableWorker:true,lowLatencyMode:false,backBufferLength:30,
    maxBufferLength:30,maxMaxBufferLength:60,liveSyncDurationCount:3,
    maxLiveSyncPlaybackRate:1,capLevelToPlayerSize:true,
    manifestLoadingMaxRetry:1,levelLoadingMaxRetry:1,fragLoadingMaxRetry:2};
  const tsConfig={enableWorker:true,enableStashBuffer:true,stashInitialSize:1024*1024,
    lazyLoad:false,liveBufferLatencyChasing:false,autoCleanupSourceBuffer:true,
    autoCleanupMaxBackwardDuration:30,autoCleanupMinBackwardDuration:15};
  function create(video,urlFor,options={}){
    const Hls=options.Hls||globalThis.Hls, tsLib=options.mpegts||globalThis.mpegts;
    const status=options.onStatus||(()=>{});
    let format=options.format==='ts'?'ts':'hls', failures=0, generation=0;
    let hls=null,ts=null,closed=false,recovering=false;
    let retryTimer=null,stallTimer=null,stableTimer=null;
    function clearTimers(){
      clearTimeout(retryTimer);clearTimeout(stallTimer);clearTimeout(stableTimer);
      retryTimer=stallTimer=stableTimer=null;
    }
    function release(){
      generation++;
      if(hls){const p=hls;hls=null;try{p.destroy()}catch{}}
      if(ts){const p=ts;ts=null;try{p.destroy()}catch{}}
      video.pause();video.removeAttribute('src');video.load();
    }
    function armStall(ms){
      clearTimeout(stallTimer);
      stallTimer=setTimeout(failure,ms);
    }
    function failure(){
      if(closed||recovering)return;
      recovering=true;clearTimers();failures++;
      // Invalidate callbacks from the failed player before scheduling recovery.
      generation++;
      if(failures>=5){
        format=format==='hls'?'ts':'hls';failures=0;
        status('Switching to '+format.toUpperCase()+'…');
      }else status('Reconnecting · '+failures+'/5');
      retryTimer=setTimeout(start,Math.min(8000,1000*2**Math.max(0,failures-1)));
    }
    function start(){
      if(closed)return;
      clearTimers();recovering=true;release();recovering=false;
      const gen=generation,current=()=>!closed&&!recovering&&gen===generation;
      status('Loading '+format.toUpperCase()+'…');armStall(20000);
      try{
        if(format==='hls'&&Hls?.isSupported()){
          hls=new Hls({...hlsConfig});
          hls.on(Hls.Events.ERROR,(_,d)=>{if(current()&&d.fatal)failure()});
          hls.loadSource(urlFor(format));hls.attachMedia(video);
        }else if(format==='hls'&&video.canPlayType('application/vnd.apple.mpegurl')){
          video.src=urlFor(format);
        }else if(format==='ts'&&tsLib?.isSupported()){
          ts=tsLib.createPlayer({type:'mpegts',isLive:true,url:urlFor(format)},{...tsConfig});
          ts.on(tsLib.Events.ERROR,()=>{if(current())failure()});
          ts.attachMediaElement(video);ts.load();
        }else{failure();return}
        Promise.resolve(video.play()).catch(e=>{
          if(!current())return;
          if(e?.name==='NotAllowedError'){clearTimeout(stallTimer);status('Playback needs permission to start.')}
          else if(e?.name==='NotSupportedError')failure();
        });
      }catch{failure()}
    }
    function playing(){
      if(closed||recovering)return;
      clearTimeout(stallTimer);status('Live · '+format.toUpperCase());
      clearTimeout(stableTimer);
      stableTimer=setTimeout(()=>{failures=0},30000);
    }
    function waiting(){
      if(closed||recovering)return;
      clearTimeout(stableTimer);status('Buffering…');armStall(15000);
    }
    function error(){if(!closed)failure()}
    video.addEventListener('playing',playing);
    video.addEventListener('waiting',waiting);
    video.addEventListener('error',error);
    video.addEventListener('ended',error);
    return {
      start,retry:start,
      destroy(){
        if(closed)return;
        closed=true;clearTimers();
        video.removeEventListener('playing',playing);
        video.removeEventListener('waiting',waiting);
        video.removeEventListener('error',error);
        video.removeEventListener('ended',error);
        release();
      }
    };
  }
  return {create};
});
