const test = require('node:test');
const assert = require('node:assert/strict');
const guide = require('../guide');

test('decodes UTF-8 Xtream titles and retains plain titles', () => {
  assert.equal(guide.title(Buffer.from('Match ⚽').toString('base64')), 'Match ⚽');
  assert.equal(guide.title('Live sport'), 'Live sport');
});
test('uses numeric timestamps and accepts provider date strings', () => {
  assert.equal(guide.timestamp('1700000000', 'ignored'), 1700000000);
  assert.equal(guide.timestamp(null, '2024-01-01 12:00:00 +0000'), Date.parse('2024-01-01T12:00:00Z') / 1000);
  assert.equal(guide.timestamp(null, '20240101130000 +0100'), Date.parse('2024-01-01T12:00:00Z') / 1000);
  assert.equal(guide.timestamp(null, 'invalid'), null);
});
test('keeps current and upcoming events and rejects invalid rows', () => {
  const rows = guide.normalize([
    {title:'Next match', start_timestamp:200, stop_timestamp:300},
    {title:'Live match', start_timestamp:100, stop_timestamp:200},
    {title:'Broken', start_timestamp:300, stop_timestamp:200}
  ]);
  assert.deepEqual(guide.current(rows, 150).map(x => x.title), ['Live match','Next match']);
  assert.deepEqual(guide.current(rows, 200).map(x => x.title), ['Next match']);
});
