/* Live playback with HLS, MPEG-TS, HTTP-FLV, DASH, direct formats, and automatic recovery. */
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
  const validFormats=new Set(['hls','ts','flv','dash','direct']);
  function nextFormat(current){
    if(current==='hls')return 'ts';
    if(current==='ts')return 'hls';
    if(current==='flv')return 'hls';
    return current;
  }
  function create(video,urlFor,options={}){
    const Hls=options.Hls||globalThis.Hls;
    const tsLib=options.mpegts||globalThis.mpegts;
    const dashLib=options.dashjs||globalThis.dashjs;
    const status=options.onStatus||(()=>{});
    const fixedFormat=Boolean(options.fixedFormat);
    let format=validFormats.has(options.format)?options.format:'hls';
    let failures=0,generation=0;
    let hls=null,ts=null,dash=null,closed=false,recovering=false;
    let retryTimer=null,stallTimer=null,stableTimer=null;
    function clearTimers(){
      clearTimeout(retryTimer);clearTimeout(stallTimer);clearTimeout(stableTimer);
      retryTimer=stallTimer=stableTimer=null;
    }
    function release(){
      generation++;
      if(hls){const p=hls;hls=null;try{p.destroy()}catch{}}
      if(ts){const p=ts;ts=null;try{p.destroy()}catch{}}
      if(dash){const p=dash;dash=null;try{p.reset()}catch{}}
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
        failures=0;
        const alt=fixedFormat?format:nextFormat(format);
        if(alt!==format){
          format=alt;
          status('Switching to '+format.toUpperCase()+'…');
        }else{
          status('Reconnecting · 5/5');
        }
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
        }else if((format==='ts'||format==='flv')&&tsLib?.isSupported()){
          const type=format==='flv'?'flv':'mpegts';
          ts=tsLib.createPlayer({type,isLive:true,url:urlFor(format)},{...tsConfig});
          ts.on(tsLib.Events.ERROR,()=>{if(current())failure()});
          ts.attachMediaElement(video);ts.load();
        }else if(format==='dash'&&dashLib?.MediaPlayer){
          dash=dashLib.MediaPlayer().create();
          dash.on?.(dashLib.MediaPlayer.events?.ERROR||'error',()=>{if(current())failure()});
          dash.initialize(video,urlFor(format),true);
        }else if(format==='dash'||format==='direct'){
          video.src=urlFor(format);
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
