// Entry point: SPA navigation, metadata, download orchestration.

const SUNO_API = 'https://studio-api-prod.suno.com';

function songId() {
  const m = location.pathname.match(/\/song\/([0-9a-f-]{36})/i);
  return m ? m[1] : null;
}

function safeName(s) {
  return (s || 'suno').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').substring(0, 200);
}

function saveBlob(blob, name) {
  const u = _coURL.call(URL, blob);
  const a = document.createElement('a');
  a.href = u; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}

async function fetchMeta(id) {
  try {
    const r = await fetch(SUNO_API + '/api/clip/' + id, { credentials: 'include', headers: { Accept: 'application/json' } });
    if (!r.ok) return null;
    return await r.json();
  } catch (e) { return null; }
}

async function handleDl(fmt) {
  const audio = capGet();
  if (!audio) {
    uiProgress('⏯ הפעל את השיר קודם', -1);
    setTimeout(uiHideProg, 3000);
    return;
  }

  const id = songId();
  const meta = id ? await fetchMeta(id) : null;
  const title = (meta && meta.title) || document.title.replace(/\s*[\|–-]\s*Suno$/i, '') || 'suno';
  const artist = meta && (meta.display_name || meta.handle || '') || '';
  const coverUrl = meta && (meta.image_large_url || meta.image_url || '') || '';

  if (fmt === 'fast') {
    uiBtnText('⏳ מוריד...');
    const ext = /webm/i.test(audio.type) ? 'webm' : /ogg/i.test(audio.type) ? 'ogg' : 'm4a';
    saveBlob(audio, safeName(title) + '.' + ext);
    uiBtnText('✓ הורד!');
    setTimeout(() => uiBtnText('⬇ הורדה'), 3000);
  } else {
    uiProgress('ממיר ל-MP3...', 0);
    try {
      const mp3 = await blobToMp3(audio, { title, artist, coverUrl }, p => uiProgress('ממיר ל-MP3...', p));
      saveBlob(mp3, safeName(title) + '.mp3');
      uiHideProg();
      uiBtnText('✓ הורד!');
      setTimeout(() => uiBtnText('⬇ הורדה'), 3000);
    } catch (e) {
      uiProgress('שגיאה: ' + e.message, -1);
      setTimeout(uiHideProg, 5000);
    }
  }
}

// --- SPA navigation ---
let _lastPath = location.pathname;
function checkNav() {
  if (location.pathname === _lastPath) return;
  _lastPath = location.pathname;
  uiRemove(); capReset();
  if (songId()) setTimeout(setup, 500);
}
const _push = history.pushState;
history.pushState = function () { _push.apply(history, arguments); checkNav(); };
window.addEventListener('popstate', checkNav);

function setup() {
  if (!songId() || document.getElementById('ts-suno-dl')) return;
  const poll = () => {
    if (capHas()) { uiInject(handleDl); return; }
    if (songId()) setTimeout(poll, 800);
  };
  poll();
  setTimeout(() => { if (!document.getElementById('ts-suno-dl') && songId()) uiInject(handleDl); }, 6000);
}

if (document.readyState === 'loading')
  document.addEventListener('DOMContentLoaded', () => setTimeout(setup, 500));
else
  setTimeout(setup, 500);
