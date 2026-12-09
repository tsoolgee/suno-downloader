// MP3 encoding: captured audio blob -> MP3 with ID3v2.3 tags (title, artist, cover).
// Uses lamejs (vendor/lame.min.js, loaded before this file).

const MP3_KBPS = 320;

// --- ID3v2.3 ---
function id3(title, artist, cover) {
  const utf16 = s => {
    const b = new Uint8Array(3 + s.length * 2);
    b[0] = 1; b[1] = 0xff; b[2] = 0xfe;
    for (let i = 0; i < s.length; i++) { b[3 + i * 2] = s.charCodeAt(i) & 255; b[4 + i * 2] = s.charCodeAt(i) >> 8; }
    return b;
  };
  const frame = (id, text) => {
    const body = utf16(text), f = new Uint8Array(10 + body.length);
    for (let i = 0; i < 4; i++) f[i] = id.charCodeAt(i);
    const n = body.length;
    f[4] = n >>> 24; f[5] = (n >>> 16) & 255; f[6] = (n >>> 8) & 255; f[7] = n & 255;
    f.set(body, 10);
    return f;
  };
  const picture = pic => {
    const body = new Uint8Array(1 + pic.mime.length + 1 + 1 + 1 + pic.bytes.length);
    let o = 1;
    for (let i = 0; i < pic.mime.length; i++) body[o++] = pic.mime.charCodeAt(i) & 255;
    o++; body[o++] = 3; o++;
    body.set(pic.bytes, o);
    const f = new Uint8Array(10 + body.length);
    for (let i = 0; i < 4; i++) f[i] = 'APIC'.charCodeAt(i);
    const n = body.length;
    f[4] = n >>> 24; f[5] = (n >>> 16) & 255; f[6] = (n >>> 8) & 255; f[7] = n & 255;
    f.set(body, 10);
    return f;
  };
  const frames = [];
  if (title)  frames.push(frame('TIT2', title));
  if (artist) frames.push(frame('TPE1', artist));
  if (cover && cover.bytes && cover.bytes.length) frames.push(picture(cover));
  if (!frames.length) return new Uint8Array(0);
  const size = frames.reduce((n, f) => n + f.length, 0);
  const head = new Uint8Array(10 + size);
  head.set([0x49, 0x44, 0x33, 3, 0, 0]);
  head[6] = (size >>> 21) & 127; head[7] = (size >>> 14) & 127;
  head[8] = (size >>> 7) & 127;  head[9] = size & 127;
  let o = 10;
  for (const f of frames) { head.set(f, o); o += f.length; }
  return head;
}

const toI16 = f => {
  const a = new Int16Array(f.length);
  for (let i = 0; i < f.length; i++) { const s = f[i] < -1 ? -1 : f[i] > 1 ? 1 : f[i]; a[i] = s < 0 ? s * 0x8000 : s * 0x7fff; }
  return a;
};

async function fetchCover(url) {
  try {
    const r = await fetch(url, { credentials: 'omit' });
    if (!r.ok) return null;
    let blob = await r.blob();
    if (blob.type !== 'image/jpeg' && blob.type !== 'image/png') {
      const bmp = await createImageBitmap(blob);
      const c = document.createElement('canvas');
      const scale = Math.min(1, 500 / Math.max(bmp.width, bmp.height));
      c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      bmp.close();
      blob = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.85));
    }
    if (!blob || blob.size > 800 * 1024) return null;
    return { mime: blob.type, bytes: new Uint8Array(await blob.arrayBuffer()) };
  } catch (e) { return null; }
}

async function blobToMp3(audioBlob, meta, onProgress) {
  if (typeof lamejs === 'undefined') throw new Error('lamejs missing');
  const buf = await audioBlob.arrayBuffer();
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) throw new Error('AudioContext missing');

  const ctx = new Ctx();
  let audio;
  try { audio = await ctx.decodeAudioData(buf); }
  catch (e) { throw new Error('failed to decode audio'); }
  finally { ctx.close(); }

  const ch = Math.min(2, audio.numberOfChannels);
  const enc = new lamejs.Mp3Encoder(ch, audio.sampleRate, MP3_KBPS);
  const L = audio.getChannelData(0);
  const R = ch > 1 ? audio.getChannelData(1) : null;

  const cover = meta.coverUrl ? await fetchCover(meta.coverUrl) : null;
  const parts = [id3(meta.title || '', meta.artist || '', cover)];
  const BLOCK = 1152 * 40;
  for (let i = 0; i < L.length; i += BLOCK) {
    const l = toI16(L.subarray(i, i + BLOCK));
    const b = R ? enc.encodeBuffer(l, toI16(R.subarray(i, i + BLOCK))) : enc.encodeBuffer(l);
    if (b.length) parts.push(new Uint8Array(b));
    if (onProgress) onProgress(i / L.length);
    await new Promise(r => setTimeout(r, 0));
  }
  const tail = enc.flush();
  if (tail.length) parts.push(new Uint8Array(tail));
  if (onProgress) onProgress(1);
  return new Blob(parts, { type: 'audio/mpeg' });
}
