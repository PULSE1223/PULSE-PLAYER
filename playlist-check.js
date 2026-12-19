(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PulsePlaylist=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  function server(raw){
    let s=String(raw||'').trim();
    if(!s)throw new Error('Enter a server URL.');
    if(!/^[a-z][a-z\d+.-]*:\/\//i.test(s))s='http://'+s;
    try{
      const u=new URL(s);
      if(!['http:','https:'].includes(u.protocol)||!u.hostname||u.username||u.password)throw new Error();
      const path=u.pathname.replace(/\/player_api\.php.*$/i,'').replace(/\/+$/,'');
      return u.origin+path;
    }catch{throw new Error('Enter a valid HTTP or HTTPS server URL.');}
  }
  async function check(a,request){
    const url=server(a?.url);
    if(!a?.user||!a?.pass)throw new Error('Enter the username and password.');
    let data;
    try{
      data=await request(url+'/player_api.php?username='+encodeURIComponent(a.user)+'&password='+encodeURIComponent(a.pass)+'&_pulse_check='+Date.now());
    }catch(e){
      const m=String(e?.message||'');
      if(/\b(401|403)\b/.test(m))throw new Error('Username or password rejected.');
      if(/\b404\b/.test(m)||e instanceof SyntaxError)throw new Error('This URL did not return an Xtream server response.');
      if(/Server returned \d+/.test(m))throw new Error('Server error. Try again later.');
      throw new Error('Cannot reach the server. Check the URL and internet connection.');
    }
    if(!data?.user_info)throw new Error('This URL did not return an Xtream server response.');
    if(String(data.user_info.auth)!=='1')throw new Error('Username or password rejected.');
    return {url,userInfo:data.user_info};
  }
  return {server,check};
});
