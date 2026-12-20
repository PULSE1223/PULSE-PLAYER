/* M3U/M3U8 parsing, Stalker Portal helpers, and live stream format detection. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PulseFormats = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const MAC_RE = /^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$/;

  function normalizeMac(value) {
    const clean = String(value || '').trim().toUpperCase().replace(/-/g, ':');
    const hex = clean.replace(/[^0-9A-F]/g, '');
    if (hex.length === 12) {
      return hex.match(/.{2}/g).join(':');
    }
    return clean;
  }

  function validateMac(value) {
    const mac = normalizeMac(value);
    if (!MAC_RE.test(mac)) {
      throw new Error('Enter a valid MAC address (e.g. 00:1A:79:XX:XX:XX).');
    }
    return mac;
  }

  function normalizePortalUrl(value) {
    const raw = String(value || '').trim();
    if (!raw) throw new Error('Enter the portal URL.');
    let u;
    try { u = new URL(raw); } catch { throw new Error('Enter a valid HTTP or HTTPS portal URL.'); }
    if (!['http:', 'https:'].includes(u.protocol)) {
      throw new Error('Portal URL must start with http:// or https://.');
    }
    if (u.username || u.password) {
      throw new Error('Do not put login details inside the portal URL.');
    }
    return u.toString().replace(/\/+$/, '');
  }

  function detectStreamFormat(url, fallback = 'hls') {
    const s = String(url || '').trim().toLowerCase();
    if (s.startsWith('rtsp://') || s.startsWith('rtsps://')) return 'rtsp';
    const path = s.split(/[?#]/)[0];
    if (path.endsWith('.m3u8') || path.includes('/hls/')) return 'hls';
    if (path.endsWith('.ts')) return 'ts';
    if (path.endsWith('.flv')) return 'flv';
    if (path.endsWith('.mpd')) return 'dash';
    if (path.endsWith('.mp4') || path.endsWith('.mkv') || path.endsWith('.webm') || path.endsWith('.mov')) return 'direct';
    return fallback;
  }

  function attr(line, name) {
    const re = new RegExp(name + '="([^"]*)"', 'i');
    const m = line.match(re);
    return m ? m[1].trim() : '';
  }

  function parseM3U(text) {
    const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    let guideUrl = '';
    const liveCats = new Map(), vodCats = new Map(), seriesCats = new Map();
    const live = [], vod = [], series = [];
    let current = null;

    const addCat = (map, name) => {
      const label = (name || 'Uncategorized').trim() || 'Uncategorized';
      if (!map.has(label)) map.set(label, { category_id: String(map.size + 1), category_name: label });
      return map.get(label).category_id;
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      if (line.startsWith('#EXTM3U')) {
        guideUrl = attr(line, 'x-tvg-url') || attr(line, 'url-tvg') || guideUrl;
        continue;
      }
      if (line.startsWith('#EXTINF')) {
        const comma = line.lastIndexOf(',');
        const title = comma >= 0 ? line.slice(comma + 1).trim() : '';
        current = {
          name: title || attr(line, 'tvg-name') || 'Untitled',
          epg_channel_id: attr(line, 'tvg-id'),
          stream_icon: attr(line, 'tvg-logo'),
          group: attr(line, 'group-title') || 'Uncategorized'
        };
        continue;
      }
      if (line.startsWith('#')) continue;
      if (!/^https?:\/\//i.test(line) && !/^rtsps?:\/\//i.test(line)) {
        current = null;
        continue;
      }

      const meta = current || { name: line.split('/').pop()?.split('?')[0] || 'Channel', epg_channel_id: '', stream_icon: '', group: 'Uncategorized' };
      current = null;
      const lower = line.toLowerCase();
      const groupLower = meta.group.toLowerCase();
      const isSeries = /\/series\//i.test(lower) || /\bs\d{1,2}\s?e\d{1,2}\b/i.test(meta.name);
      const isMovie = !isSeries && (/\/movie\//i.test(lower) || /\.(mp4|mkv|avi|mov|webm)(\?|$)/i.test(lower) || /\b(movie|vod|film)\b/i.test(groupLower));

      if (isSeries) {
        const catId = addCat(seriesCats, meta.group);
        series.push({
          series_id: String(series.length + 1),
          name: meta.name,
          cover: meta.stream_icon,
          category_id: catId,
          direct_url: line
        });
      } else if (isMovie) {
        const catId = addCat(vodCats, meta.group);
        const extMatch = lower.split(/[?#]/)[0].match(/\.([a-z0-9]{2,4})$/);
        vod.push({
          stream_id: String(vod.length + 1),
          name: meta.name,
          stream_icon: meta.stream_icon,
          category_id: catId,
          container_extension: extMatch ? extMatch[1] : 'mp4',
          direct_url: line
        });
      } else {
        const catId = addCat(liveCats, meta.group);
        live.push({
          stream_id: String(live.length + 1),
          name: meta.name,
          stream_icon: meta.stream_icon,
          epg_channel_id: meta.epg_channel_id,
          category_id: catId,
          direct_url: line
        });
      }
    }

    return {
      guideUrl,
      live: { cats: [...liveCats.values()], list: live },
      vod: { cats: [...vodCats.values()], list: vod },
      series: { cats: [...seriesCats.values()], list: series }
    };
  }

  return { normalizeMac, validateMac, normalizePortalUrl, detectStreamFormat, parseM3U };
});
