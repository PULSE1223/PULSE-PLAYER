// Run with Electron and an FFmpeg binary supplied in PULSE_TEST_FFMPEG.
const {app,BrowserWindow,ipcMain}=require('electron');
const fs=require('node:fs'), path=require('node:path'), http=require('node:http');
const {execFileSync}=require('node:child_process'), assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const cache=path.join(root,'node_modules','.cache','pulse-smoke');
fs.mkdirSync(cache,{recursive:true});
const work=fs.mkdtempSync(path.join(cache,'run-'));
fs.mkdirSync(path.join(work,'profile'));
app.setPath('userData',path.join(work,'profile'));
app.commandLine.appendSwitch('autoplay-policy','no-user-gesture-required');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
const ff=process.env.PULSE_TEST_FFMPEG;
if(!ff)throw Error('Set PULSE_TEST_FFMPEG to an FFmpeg executable.');
function encode(args){execFileSync(ff,['-hide_banner','-loglevel','error','-y',...args],{cwd:work,stdio:'pipe'});}
encode(['-f','lavfi','-i','testsrc2=size=320x180:rate=25','-f','lavfi','-i','sine=frequency=700:sample_rate=44100',
  '-t','40','-c:v','libx264','-threads','2','-preset','ultrafast','-pix_fmt','yuv420p','-g','50',
  '-c:a','aac','-b:a','96k','-f','mpegts','audio.ts']);
encode(['-i','audio.ts','-map','0:v','-c','copy','-an','-f','mpegts','silent.ts']);
encode(['-i','audio.ts','-c','copy','-bsf:a','aac_adtstoasc','movie.mp4']);
encode(['-i','audio.ts','-c','copy','-hls_time','2','-hls_list_size','0',
  '-hls_segment_filename','segment%03d.ts','playlist.m3u8']);
const audio=fs.readFileSync(path.join(work,'audio.ts')), silent=fs.readFileSync(path.join(work,'silent.ts'));
const mp4=fs.readFileSync(path.join(work,'movie.mp4'));
let began=Date.now(), checks=0, streams=[];
const json=(res,data)=>{res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost'), p=u.pathname;
  res.setHeader('Access-Control-Allow-Origin','*');
  if(p==='/player_api.php'){
    const action=u.searchParams.get('action'), good=u.searchParams.get('username')==='test' && u.searchParams.get('password')==='secret';
    if(!action){checks++;return json(res,{user_info:{auth:good?1:0,status:'Active',max_connections:6,active_cons:0}});}
    if(!good)return json(res,{user_info:{auth:0}});
    if(action==='get_live_categories'||action==='get_vod_categories'||action==='get_series_categories')
      return json(res,[{category_id:'1',category_name:'Test category'}]);
    if(action==='get_live_streams')return json(res,[1,2,3,4].map(id=>({stream_id:id,category_id:'1',name:'Channel '+id})));
    if(action==='get_vod_streams')return json(res,[{stream_id:1,category_id:'1',name:'Test movie',container_extension:'mp4'}]);
    if(action==='get_series')return json(res,[{series_id:1,category_id:'1',name:'Test series'}]);
    if(action==='get_series_info')return json(res,{info:{plot:'Test'},episodes:{1:[{id:1,episode_num:1,title:'Episode',container_extension:'mp4'}]}});
    return json(res,{epg_listings:[{title:'Test programme',start_timestamp:String(Math.floor(Date.now()/1000)-60),stop_timestamp:String(Math.floor(Date.now()/1000)+600)}]});
  }
  if(p.startsWith('/live/')){
    const file=p.split('/').pop(), id=file.split('.')[0], ext=file.split('.')[1];streams.push(id+'.'+ext);
    if(ext==='m3u8'){
      const last=Math.min(19,6+Math.floor((Date.now()-began)/2000)), first=Math.max(0,last-5);
      let m='#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:2\n#EXT-X-MEDIA-SEQUENCE:'+first+'\n';
      for(let i=first;i<=last;i++)m+='#EXT-X-PROGRAM-DATE-TIME:'+new Date(Date.now()-(last-i+1)*2000-(id==='4'?1200000:0)).toISOString()+'\n#EXTINF:2.0,\n/hls/segment'+String(i).padStart(3,'0')+'.ts\n';
      res.writeHead(200,{'Content-Type':'application/vnd.apple.mpegurl','Cache-Control':'no-store'});return res.end(m);
    }
    if(ext==='ts'){
      const data=id==='3'?silent:audio, size=Math.ceil(data.length/1000/188)*188;
      res.writeHead(200,{'Content-Type':'video/mp2t','Cache-Control':'no-store'});
      let pos=0;const timer=setInterval(()=>{if(pos>=data.length)pos=0;res.write(data.subarray(pos,pos+size));pos+=size;},40);
      res.on('close',()=>clearInterval(timer));return;
    }
  }
  if(p.startsWith('/hls/segment') && /^\/hls\/segment\d{3}\.ts$/.test(p)){
    const f=path.join(work,path.basename(p));if(fs.existsSync(f)){res.writeHead(200,{'Content-Type':'video/mp2t'});return fs.createReadStream(f).pipe(res);}
  }
  if(p.startsWith('/movie/')||p.startsWith('/series/')){
    const range=req.headers.range, match=range&&/^bytes=(\d+)-(\d*)/.exec(range);
    if(match){const start=Number(match[1]),end=match[2]?Math.min(Number(match[2]),mp4.length-1):mp4.length-1;
      if(start> end){res.writeHead(416);return res.end();}
      res.writeHead(206,{'Content-Type':'video/mp4','Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+end+'/'+mp4.length,'Content-Length':end-start+1});return res.end(mp4.subarray(start,end+1));}
    res.writeHead(200,{'Content-Type':'video/mp4','Content-Length':mp4.length,'Accept-Ranges':'bytes'});return res.end(mp4);
  }
  res.writeHead(404);res.end();
});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let win;
async function js(s){return win.webContents.executeJavaScript(s,true);}
async function waitFor(expr,timeout=15000){
  const end=Date.now()+timeout;let value;
  while(Date.now()<end){try{value=await js(expr);if(value)return value;}catch{}await sleep(250);}
  throw Error('Timed out: '+expr+'; last='+JSON.stringify(value));
}
function pass(s){console.log('PASS '+s);}
async function run(){
  await new Promise(r=>server.listen(0,'127.0.0.1',r));began=Date.now();
  const url='http://127.0.0.1:'+server.address().port;
  ipcMain.handle('app-version',()=>require('../package.json').version);
  win=new BrowserWindow({show:false,width:1280,height:780,webPreferences:{webSecurity:false,
    backgroundThrottling:false,contextIsolation:true,preload:path.join(root,'preload.js')}});
  win.webContents.setAudioMuted(true);
  await win.loadFile(path.join(root,'index.html'));
  await waitFor("!document.querySelector('#pl').classList.contains('hide')");
  const accounts=[{name:'Good',url,user:'test',pass:'secret'},{name:'Bad password',url,user:'baduser',pass:'wrong'},
    {name:'Bad URL',url:url+'/missing',user:'test',pass:'secret'}];
  await js('localStorage.setItem("pulse_accts",'+JSON.stringify(JSON.stringify(accounts))+')');
  await win.webContents.reload();
  await waitFor("document.querySelector('#check-summary')?.textContent==='Startup checks complete'");
  const states=await js("[...document.querySelectorAll('[data-health]')].map(e=>e.textContent)");
  assert.match(states[0],/verified/);assert.match(states[1],/password rejected/);assert.match(states[2],/Xtream/);
  assert.ok(checks>=2);pass('startup performs fresh checks and reports bad credentials and URL');
  await js("document.querySelector('[data-u=\"0\"]').click()");
  await waitFor("!document.querySelector('#home').classList.contains('hide')");
  await js("document.querySelector('[data-go=\"live\"]').click()");
  await waitFor("document.querySelectorAll('#list .it').length===4");
  await js("document.querySelector('#list .it').click()");
  await waitFor("document.querySelector('#v').currentTime>0.5 && document.querySelector('#v').readyState>=2",20000);
  const audioBytes=await js("document.querySelector('#v').webkitAudioDecodedByteCount");
  assert.ok(audioBytes>0,'Expected decoded audio, got '+audioBytes);pass('live MPEG-TS plays with decoded audio');
  await waitFor("document.querySelector('#epg')?.textContent.includes('Test programme')");
  await js("document.querySelector('#go-live').click();document.querySelector('#sound-on').click()");
  assert.equal(await js("document.querySelector('#v').muted"),false);pass('guide, live edge and sound controls');
  await js("document.querySelector('#multi-toggle').click();document.querySelector('#multi-count').value='4';document.querySelector('#multi-count').dispatchEvent(new Event('change'));document.querySelectorAll('#list .it')[1].click()");
  await waitFor("[...document.querySelectorAll('.multi-tile video')].filter(v=>v.currentTime>0.5).length>=2",20000);
  await js("document.querySelectorAll('#list .it')[0].click();document.querySelectorAll('#list .it')[1].click()");
  await waitFor("[...document.querySelectorAll('.multi-tile video')].filter(v=>v.currentTime>0.5).length===4",20000);
  await js("document.querySelectorAll('.multi-tile .listen')[1].click()");
  assert.equal(await js("document.querySelectorAll('.multi-tile video')[1].muted"),false);
  await js("document.querySelector('#multi-toggle').click()");pass('four independent live views and audio selection');
  await js("document.querySelector('#list .it').click();document.querySelectorAll('#list .it')[2].click()");
  await waitFor("document.querySelector('#play-status').textContent.includes('HLS') && document.querySelector('#v').currentTime>0.5",35000);
  assert.ok(await js("document.querySelector('#v').webkitAudioDecodedByteCount>0"),'HLS fallback should decode audio');
  assert.ok(streams.includes('3.ts')&&streams.includes('3.m3u8'));pass('missing audio automatically falls back to HLS');
  await js("(()=>{let h=2166136261;for(const c of base+'|'+A.user+'|4'){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}const p=J('pulse_live_formats_v1',{});p[(h>>>0).toString(16)]='hls';localStorage.setItem('pulse_live_formats_v1',JSON.stringify(p));document.querySelectorAll('#list .it')[3].click()})()");
  await waitFor("document.querySelector('#play-status').textContent.includes('TS') && document.querySelector('#v').currentTime>0.5",35000);
  assert.ok(streams.includes('4.m3u8')&&streams.includes('4.ts'));pass('delayed HLS switches to the live TS feed');
  await js("document.querySelector('[data-t=\"vod\"]').click()");
  await waitFor("document.querySelector('#list .it')!=null");
  await js("document.querySelector('#list .it').click()");
  await waitFor("document.querySelector('#v').currentTime>0.5",20000);pass('movie playback');
  await js("document.querySelector('[data-t=\"series\"]').click()");
  await waitFor("document.querySelector('#list .it')!=null");
  await js("document.querySelector('#list .it').click()");
  await waitFor("document.querySelector('#list .ep')!=null");
  await js("document.querySelector('#list .ep').click()");
  await waitFor("document.querySelector('#v').currentTime>0.5",20000);pass('series episode playback');
  await js("document.querySelector('#hm').click();document.querySelector('#home [data-go=set]').click();document.querySelector('#sgrid [data-s=lang]').click()");
  await js("document.querySelector('#format-choice').value='hls';document.querySelector('#dok').click()");
  assert.equal(await js("localStorage.getItem('pulse_fmt')"),'hls');
  await js("document.querySelector('#sgrid [data-s=pin]').click();document.querySelector('#pn').value='1234';document.querySelector('#dok').click()");
  assert.equal(await js("localStorage.getItem('pulse_pin')"),'1234');pass('format setting and parental PIN');
  await js("document.querySelector('#set [data-go=home]').click();document.querySelector('#home [data-go=pl]').click();document.querySelector('[data-edit=\"0\"]').click()");
  await js("document.querySelector('#f-name').value='Renamed';document.querySelector('#go').click()");
  await waitFor("document.querySelector('#pgrid').textContent.includes('Renamed')");
  assert.equal(await js("JSON.parse(localStorage.getItem('pulse_accts'))[0].pass"),'secret');
  pass('playlist editing preserves credentials');
}
const timeout=setTimeout(()=>{console.error('Smoke test timed out');app.exit(1)},120000);
app.whenReady().then(run).then(()=>finish(0),e=>{console.error(e);finish(1)});
function finish(code){clearTimeout(timeout);if(win&&!win.isDestroyed())win.destroy();server.closeAllConnections();server.close();app.exit(code);}
