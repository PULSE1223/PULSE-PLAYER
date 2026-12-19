// Regenerate native icons and launch images from the Pulse mark.
const fs = require('node:fs');
const path = require('node:path');
const { Resvg } = require('@resvg/resvg-js');
const root = path.resolve(__dirname, '..');
const res = path.join(root, 'android/app/src/main/res');
const mark = '<path d="M8 34h9l4-12 7 24 4-12h8" fill="none" stroke="#4da3ff" stroke-width="3.25" stroke-linecap="round" stroke-linejoin="round"/><path d="M44 22l14 12-14 12z" fill="#4da3ff"/>';
const desktopIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0a0a0a"/>${mark}</svg>`;
fs.writeFileSync(path.join(root, 'build/icon-mac.png'), new Resvg(desktopIcon).render().asPng());
const linuxIcons = path.join(root, 'build/icons');
fs.mkdirSync(linuxIcons, {recursive:true});
for (const size of [256, 512, 1024]) {
  fs.writeFileSync(path.join(linuxIcons, `${size}x${size}.png`),
    new Resvg(desktopIcon, {fitTo:{mode:'width', value:size}}).render().asPng());
}
function write(file, w, h, mode) {
  const size = mode === 'foreground' ? Math.min(w,h)*0.62 :
    mode === 'splash' ? Math.min(w,h)*0.3 : mode === 'banner' ? 100 : Math.min(w,h);
  const x = mode === 'banner' ? 16 : (w-size)/2;
  const y = (h-size)/2;
  const background = mode === 'foreground' ? '' : `<rect width="${w}" height="${h}" fill="#0a0a0a"/>`;
  const label = mode === 'banner' ? '<text x="123" y="100" font-family="Arial" font-weight="bold" font-size="26" fill="white">Pulse Player</text>' : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${background}<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 64 64">${mark}</svg>${label}</svg>`;
  let bytes = new Resvg(svg).render().asPng();
  fs.writeFileSync(file, bytes);
}
function dimensions(file) {
  const b = fs.readFileSync(file);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}
function walk(dir) {
  return fs.readdirSync(dir, {withFileTypes:true}).flatMap(e => {
    const p = path.join(dir,e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}
for (const file of walk(res)) {
  const name = path.basename(file);
  if (/^ic_launcher.*\.png$/.test(name) || name === 'splash.png') {
    const [w,h] = dimensions(file);
    write(file,w,h,name === 'splash.png' ? 'splash' : name.includes('foreground') ? 'foreground' : 'icon');
  }
}
write(path.join(res,'drawable/tv_banner.png'),320,180,'banner');
