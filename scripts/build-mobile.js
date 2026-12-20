const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'www');
fs.mkdirSync(out, { recursive: true });
const assets = [
  'guide.js', 'fullscreen.js', 'playback.js', 'playlist-check.js', 'playlist-formats.js', 'logo.svg', 'mobile/mobile.css', 'mobile/mobile.js',
  'node_modules/hls.js/dist/hls.min.js',
  'node_modules/mpegts.js/dist/mpegts.js',
  'node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2',
  'node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-500-normal.woff2',
  'node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2'
];
for (const file of assets) {
  const dest = path.join(out, file);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(root, file), dest);
}
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
html = html.replace('</head>', '<link rel="stylesheet" href="mobile/mobile.css"><script defer src="mobile/mobile.js"></script></head>');
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log('Mobile web assets built in www/');
