/* Shared Xtream and XMLTV programme parsing. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PulseGuide = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function title(value) {
    const s = String(value || '');
    try {
      const decoded = new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0)));
      return decoded && !decoded.includes('\uFFFD') && /^[\p{L}\p{N}\p{P}\p{Z}\p{S}\s]+$/u.test(decoded) ? decoded : s;
    } catch { return s; }
  }
  function timestamp(epoch, date) {
    if (epoch != null && epoch !== '' && Number.isFinite(Number(epoch)) && Number(epoch) > 0) return Number(epoch);
    if (!date) return null;
    const s = String(date);
    const xml = s.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?\s*([+-]\d{4}|Z)?/);
    const normalized = xml ? `${xml[1]}-${xml[2]}-${xml[3]}T${xml[4]}:${xml[5]}:${xml[6] || '00'}${xml[7] || ''}`
      : s.replace(' ', 'T').replace(/\s+([+-]\d{2}:?\d{2}|Z)$/, '$1');
    const ms = Date.parse(normalized);
    return Number.isFinite(ms) ? ms / 1000 : null;
  }
  function normalize(rows) {
    return (Array.isArray(rows) ? rows : []).map(e => ({
      title: title(e.title || e.name || ''),
      start: timestamp(e.start_timestamp, e.start),
      end: timestamp(e.stop_timestamp || e.end_timestamp, e.end || e.stop)
    })).filter(e => e.title && e.start && e.end && e.end > e.start).sort((a,b) => a.start - b.start);
  }
  function parseXml(xml) {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    if (doc.querySelector('parsererror')) throw new Error('Invalid XMLTV response');
    return doc;
  }
  function xmltv(xml, channel, name) {
    const doc = typeof xml === 'string' ? parseXml(xml) : xml;
    let id = channel && String(channel);
    if (name && (!id || !Array.from(doc.getElementsByTagName('channel')).some(c => c.getAttribute('id') === id))) {
      const match = Array.from(doc.getElementsByTagName('channel')).find(c =>
        Array.from(c.getElementsByTagName('display-name')).some(n =>
          n.textContent.trim().toLowerCase() === String(name).trim().toLowerCase()));
      if (match) id = match.getAttribute('id');
    }
    return Array.from(doc.getElementsByTagName('programme')).filter(p => p.getAttribute('channel') === id).map(p => ({
      title: p.getElementsByTagName('title')[0]?.textContent || '',
      start: p.getAttribute('start'), end: p.getAttribute('stop')
    }));
  }
  function current(rows, now = Date.now() / 1000) {
    return rows.filter(e => e.end > now).slice(0, 10);
  }
  return { title, timestamp, normalize, parseXml, xmltv, current };
});
