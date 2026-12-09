// Hook browser APIs to capture decoded audio that Suno feeds to the player.
// Covers: MSE (SourceBuffer.appendBuffer), blob URLs, AudioContext.decodeAudioData.

const _cap = { chunks: [], mime: '', blobs: new Map(), rawBuf: null, _asb: new WeakSet() };

function capReset() { _cap.chunks = []; _cap.mime = ''; _cap.rawBuf = null; _cap.blobs.clear(); }
function capHas()   { return _cap.chunks.length > 0 || _cap.rawBuf !== null || _capBlob() !== null; }

function _capBlob() {
  for (const a of document.querySelectorAll('audio,video')) {
    const s = a.currentSrc || a.src || '';
    if (_cap.blobs.has(s)) return _cap.blobs.get(s);
  }
  for (const [, b] of _cap.blobs) if (b.size > 50000) return b;
  return null;
}

function capGet() {
  if (_cap.chunks.length) return new Blob(_cap.chunks, { type: _cap.mime || 'audio/mp4' });
  if (_cap.rawBuf)        return new Blob([_cap.rawBuf], { type: 'audio/mp4' });
  return _capBlob();
}

function _copyBuf(d) {
  if (d instanceof ArrayBuffer) return new Uint8Array(d.slice(0));
  if (ArrayBuffer.isView(d))    return new Uint8Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength));
  return null;
}

// --- MSE hooks ---
if (typeof MediaSource !== 'undefined') {
  const _addSB = MediaSource.prototype.addSourceBuffer;
  MediaSource.prototype.addSourceBuffer = function (m) {
    const sb = _addSB.call(this, m);
    if (/audio/i.test(m)) { _cap._asb.add(sb); _cap.mime = m.split(';')[0]; }
    return sb;
  };

  const _append = SourceBuffer.prototype.appendBuffer;
  SourceBuffer.prototype.appendBuffer = function (d) {
    if (_cap._asb.has(this)) { const c = _copyBuf(d); if (c) _cap.chunks.push(c); }
    return _append.call(this, d);
  };
}

// --- Blob URL hook ---
const _coURL = URL.createObjectURL;
URL.createObjectURL = function (o) {
  const u = _coURL.call(URL, o);
  if (o instanceof Blob && o.size > 10000 && /audio|video|mp4|m4a|webm|ogg|mpeg/i.test(o.type || ''))
    _cap.blobs.set(u, o);
  return u;
};

// --- AudioContext.decodeAudioData hook ---
function _hookDecode(Ctx) {
  if (!Ctx) return;
  const orig = Ctx.prototype.decodeAudioData;
  Ctx.prototype.decodeAudioData = function (b) {
    if (b && b.byteLength > 50000) try { _cap.rawBuf = b.slice(0); } catch (e) {}
    return orig.apply(this, arguments);
  };
}
_hookDecode(window.AudioContext);
if (window.webkitAudioContext && window.webkitAudioContext !== window.AudioContext)
  _hookDecode(window.webkitAudioContext);
