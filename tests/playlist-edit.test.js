const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const code = html.slice(html.indexOf('let editingIndex=null'), html.indexOf('async function request('));

function fixture() {
  const elements = new Map();
  function $(selector) {
    if (!elements.has(selector)) elements.set(selector, {
      value:'', textContent:'', innerHTML:'', focus(){}, addEventListener(){},
      dataset:{},classList:{add(){},remove(){}}
    });
    return elements.get(selector);
  }
  let playlists = [
    {name:'First',url:'https://one.example',user:'one',pass:'secret',guideUrl:'https://guide.example'},
    {name:'Second',url:'https://two.example',user:'two',pass:'other'}
  ];
  const context = vm.createContext({
    $, URL, A:{...playlists[0]}, base:playlists[0].url, cache:{}, unl:true,
    xmlCache:new Map(), show(){}, checkSaved(){}, esc:s=>String(s),
    store:{get:()=>structuredClone(playlists),set:a=>{playlists=structuredClone(a)}},
    structuredClone
  });
  vm.runInContext(code, context);
  return {context,$,get:()=>playlists,open:i=>vm.runInContext(`playlistForm(${i})`,context)};
}
test('editing preserves the guide and disconnects changed credentials', () => {
  const f=fixture();
  f.open(0);
  assert.equal(f.$('#f-user').value,'one');
  f.$('#f-name').value='Updated';
  f.$('#f-pass').value='new-password';
  f.$('#go').onclick();
  assert.equal(f.get()[0].name,'Updated');
  assert.equal(f.get()[0].pass,'new-password');
  assert.equal(f.get()[0].guideUrl,'https://guide.example');
  assert.equal(f.context.A,null);
});
test('duplicate server and username do not overwrite another playlist', () => {
  const f=fixture();
  f.open(0);
  f.$('#f-url').value='https://two.example';
  f.$('#f-user').value='two';
  f.$('#go').onclick();
  assert.equal(f.get()[0].name,'First');
  assert.match(f.$('#err').textContent,/already exists/);
});
