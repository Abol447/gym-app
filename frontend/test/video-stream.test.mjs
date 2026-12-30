import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../public/video-stream-sw.js', import.meta.url), 'utf8');
async function worker(fetchImpl, token = 'session-token') {
  const handlers = {};
  const context = {
    URL, Headers, Response, MessageChannel, setTimeout, clearTimeout,
    fetch: fetchImpl,
    self: {
      location: { origin: 'https://app.test' },
      addEventListener: (name, handler) => { handlers[name] = handler; },
      clients: { get: async () => ({ postMessage: (data, ports) => {
        ports[0].postMessage({ token, userId: 'user-1', origin: 'https://api.test' });
        ports[0].close();
      } }) },
    },
  };
  vm.runInNewContext(source, context);
  return async (range, target = 'https://api.test/api/coach/videos/test.mp4') => {
    let result;
    handlers.fetch({
      clientId: 'client', request: new Request('https://app.test/__video_stream?url=' + encodeURIComponent(target), { headers: range ? { Range: range } : {} }),
      respondWith: promise => { result = promise; }, waitUntil: promise => { promise.catch(() => {}); },
    });
    return result;
  };
}
test('starts returning video bytes before the full download finishes', async () => {
  let controller;
  const body = new ReadableStream({ start(c) { controller = c; c.enqueue(new Uint8Array([1, 2])); } });
  const request = await worker(async (url, options) => {
    assert.equal(options.headers.get('Authorization'), 'Bearer session-token');
    assert.equal(options.headers.get('Range'), null);
    return new Response(body, { headers: { 'Content-Type': 'video/mp4' } });
  });
  const response = await request('bytes=0-');
  const reader = response.body.getReader();
  assert.deepEqual((await reader.read()).value, new Uint8Array([1, 2]));
  controller.close();
  assert.equal((await reader.read()).done, true);
});
test('preserves seek ranges and Safari metadata probes', async () => {
  for (const range of ['bytes=2000-', 'bytes=0-1']) {
    const request = await worker(async (url, options) => {
      assert.equal(options.headers.get('Range'), range);
      return new Response('ab', { status: 206, headers: { 'Content-Range': 'bytes 0-1/5000' } });
    });
    const response = await request(range);
    assert.equal(response.status, 206);
    assert.equal(response.headers.get('Content-Range'), 'bytes 0-1/5000');
  }
});
test('does not send credentials to other origins or non-video routes', async () => {
  const request = await worker(() => { throw new Error('Must not fetch'); });
  assert.equal((await request(null, 'https://other.test/api/coach/videos/test.mp4')).status, 403);
  assert.equal((await request(null, 'https://api.test/api/coach')).status, 403);
});
test('does not play video without a current session', async () => {
  const request = await worker(() => { throw new Error('Must not fetch'); }, null);
  assert.equal((await request('bytes=0-')).status, 403);
});
