const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeMac, validateMac, normalizePortalUrl, detectStreamFormat, parseM3U } = require('../playlist-formats');
const { create } = require('../playback');

test('normalizes and validates Stalker MAC addresses', () => {
  assert.equal(normalizeMac('001a79aabbcc'), '00:1A:79:AA:BB:CC');
  assert.equal(validateMac('00-1a-79-11-22-33'), '00:1A:79:11:22:33');
  assert.throws(() => validateMac('not-a-mac'));
});

test('validates Stalker portal URLs and rejects embedded credentials', () => {
  assert.equal(normalizePortalUrl('http://example.com/c///'), 'http://example.com/c');
  assert.throws(() => normalizePortalUrl('ftp://example.com/c'));
  assert.throws(() => normalizePortalUrl('http://user:pass@example.com/c'));
});

test('detects live stream formats from URLs', () => {
  assert.equal(detectStreamFormat('http://example.com/live/1.m3u8'), 'hls');
  assert.equal(detectStreamFormat('http://example.com/live/1.ts?token=abc'), 'ts');
  assert.equal(detectStreamFormat('http://example.com/live/1.flv'), 'flv');
  assert.equal(detectStreamFormat('http://example.com/live/1.mpd'), 'dash');
  assert.equal(detectStreamFormat('http://example.com/movie/1.mp4'), 'direct');
  assert.equal(detectStreamFormat('rtsp://example.com/live/1'), 'rtsp');
  assert.equal(detectStreamFormat('http://example.com/live/123', 'ts'), 'ts');
});

test('parses M3U playlists into live, movies, series and XMLTV guide URL', () => {
  const sample = [
    '#EXTM3U x-tvg-url="https://example.com/epg.xml"',
    '#EXTINF:-1 tvg-id="bbc1.uk" tvg-logo="http://img/bbc.png" group-title="UK",BBC One HD',
    'http://example.com/live/bbc1.m3u8',
    '#EXTINF:-1 group-title="Movies",Test Movie',
    'http://example.com/movie/test.mp4',
    '#EXTINF:-1 group-title="Shows",My Show S01E02',
    'http://example.com/series/show_s01e02.mkv',
    '#EXTINF:-1 group-title="Bad",No Scheme',
    'ftp://bad.example.com/stream'
  ].join('\n');

  const parsed = parseM3U(sample);
  assert.equal(parsed.guideUrl, 'https://example.com/epg.xml');
  assert.equal(parsed.live.list.length, 1);
  assert.equal(parsed.live.list[0].epg_channel_id, 'bbc1.uk');
  assert.equal(parsed.live.list[0].stream_icon, 'http://img/bbc.png');
  assert.equal(parsed.vod.list.length, 1);
  assert.equal(parsed.vod.list[0].container_extension, 'mp4');
  assert.equal(parsed.series.list.length, 1);
  assert.equal(parsed.series.list[0].name, 'My Show S01E02');
});

test('HTTP-FLV uses mpegts.js flv player and switches to HLS after five failures', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const handlers = new Map();
  const v = {
    src: '', paused: false, currentTime: 0,
    addEventListener: (k, f) => handlers.set(k, f),
    removeEventListener: k => handlers.delete(k),
    removeAttribute() { this.src = ''; },
    load() {}, pause() {}, play: () => Promise.resolve(),
    canPlayType: () => ''
  };
  const created = [], hlsCreated = [];
  const mpegts = {
    isSupported: () => true,
    Events: { ERROR: 'err' },
    createPlayer(src) {
      const p = {
        src, events: {},
        on(k, f) { this.events[k] = f; },
        attachMediaElement() {}, load() {}, destroy() { this.destroyed = true; }
      };
      created.push(p);
      return p;
    }
  };
  const Hls = class {
    static isSupported() { return true; }
    static Events = { ERROR: 'err' };
    constructor() { hlsCreated.push(this); }
    on() {} loadSource(u) { this.url = u; } attachMedia() {} destroy() { this.destroyed = true; }
  };
  const s = create(v, f => 'stream.' + f, { format: 'flv', mpegts, Hls });
  s.start();
  assert.equal(created[0].src.type, 'flv');
  for (const delay of [1000, 2000, 4000, 8000, 1000]) {
    created.at(-1).events.err();
    t.mock.timers.tick(delay);
  }
  assert.equal(hlsCreated.length, 1);
  assert.equal(hlsCreated[0].url, 'stream.hls');
  s.destroy();
});
