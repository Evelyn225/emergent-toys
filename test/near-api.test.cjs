const test = require('node:test');
const assert = require('node:assert/strict');

async function near(headers) {
  const { default: handler } = await import('../api/near.js');
  const out = { headers: {} };
  const res = { setHeader(k, v) { out.headers[k] = v; }, status(code) { out.code = code; return res; }, json(body) { out.body = body; } };
  handler({ headers }, res);
  return out;
}

test('a location is rounded, and only the visitor may cache it', async () => {
  const r = await near({ 'x-vercel-ip-latitude': '12.3456', 'x-vercel-ip-longitude': '-65.4321' });
  assert.deepEqual([r.code, r.body], [200, { near: [12.3, -65.4] }]);
  assert.match(r.headers['Cache-Control'], /private/);
});

test('a missing or nonsense location is no location', async () => {
  for (const headers of [{}, { 'x-vercel-ip-latitude': '', 'x-vercel-ip-longitude': '' }, { 'x-vercel-ip-latitude': '1' }, { 'x-vercel-ip-latitude': '900', 'x-vercel-ip-longitude': '4' }, { 'x-vercel-ip-latitude': 'x', 'x-vercel-ip-longitude': '4' }])
    assert.deepEqual((await near(headers)).body, { near: null });
  assert.deepEqual((await near({ 'x-vercel-ip-latitude': '0', 'x-vercel-ip-longitude': '0' })).body, { near: [0, 0] });
});

test('the page asks for it by the only name Vercel serves it under', () => {
  const page = require('node:fs').readFileSync(require('node:path').join(__dirname, '../tree-swing.html'), 'utf8');
  assert.match(page, /'\/api\/near\.js'/);
  assert.doesNotMatch(page, /'\/api\/near'/);
});
