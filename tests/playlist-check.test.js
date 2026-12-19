const test=require('node:test');
const assert=require('node:assert/strict');
const {server,check}=require('../playlist-check');
const account={url:'https://example.test:8443/player_api.php?old=1',user:'a+b@example.test',pass:'p&x'};
test('normalizes server URLs and rejects invalid schemes or embedded credentials',()=>{
  assert.equal(server(account.url),'https://example.test:8443');
  assert.equal(server('example.test:8080/portal/'),'http://example.test:8080/portal');
  for(const url of ['','ftp://example.test','https://u:p@example.test'])assert.throws(()=>server(url));
});
test('checks credentials against the server every time with encoded values',async()=>{
  let calls=0;
  const request=async url=>{
    calls++;const u=new URL(url);
    assert.equal(u.searchParams.get('username'),account.user);
    assert.equal(u.searchParams.get('password'),account.pass);
    return {user_info:{auth:1,status:'Active'}};
  };
  assert.equal((await check(account,request)).url,'https://example.test:8443');
  await check(account,request);assert.equal(calls,2);
});
test('reports safe, distinct errors for rejection, wrong endpoint and network failure',async()=>{
  await assert.rejects(check(account,async()=>({user_info:{auth:0}})),/Username or password rejected/);
  await assert.rejects(check(account,async()=>({html:'wrong'})),/Xtream server response/);
  await assert.rejects(check(account,async()=>{throw Error('Server returned 404')}),/Xtream server response/);
  await assert.rejects(check(account,async()=>{throw Error('Server returned 403')}),/Username or password rejected/);
  await assert.rejects(check(account,async()=>{throw Error('failed https://example.test/?password=p&x')}),e=>!e.message.includes('p&x')&&/Cannot reach/.test(e.message));
});
