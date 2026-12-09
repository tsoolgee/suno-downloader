// Download button UI: floating button with dropdown (fast M4A / MP3).

let _uiRoot = null, _uiBtn = null, _uiMenu = null, _uiProg = null;

function _mkOpt(label, desc, fn) {
  const d = document.createElement('div');
  d.style.cssText = 'padding:10px 14px;cursor:pointer;border-bottom:1px solid #374151;';
  d.onmouseenter = () => d.style.background = '#374151';
  d.onmouseleave = () => d.style.background = '';
  const t = document.createElement('div');
  t.textContent = label;
  t.style.cssText = 'font-weight:600;font-size:13px;color:#fff;';
  const s = document.createElement('div');
  s.textContent = desc;
  s.style.cssText = 'font-size:11px;color:#9ca3af;margin-top:2px;';
  d.append(t, s);
  d.onclick = e => { e.stopPropagation(); fn(); };
  return d;
}

function uiInject(onDl) {
  if (_uiRoot) return;
  _uiRoot = document.createElement('div');
  _uiRoot.id = 'ts-suno-dl';
  _uiRoot.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:2147483647;' +
    'font-family:system-ui,sans-serif;direction:rtl;';

  _uiMenu = document.createElement('div');
  _uiMenu.style.cssText = 'display:none;background:#1f2937;border-radius:12px;' +
    'margin-bottom:8px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,.5);min-width:200px;';
  _uiMenu.append(
    _mkOpt('\u{1F3B5} הורדה מהירה', 'M4A – בלי קידוד, שנייה', () => onDl('fast')),
    _mkOpt('\u{1F3B5} הורדה כ-MP3', '320kbps – איטי יותר', () => onDl('mp3'))
  );

  _uiProg = document.createElement('div');
  _uiProg.style.cssText = 'display:none;background:#374151;border-radius:8px;' +
    'margin-bottom:8px;padding:8px 12px;color:#fff;font-size:12px;';

  _uiBtn = document.createElement('button');
  _uiBtn.textContent = '⬇ הורדה';
  _uiBtn.style.cssText = 'all:unset;cursor:pointer;background:#16a34a;color:#fff;' +
    'padding:10px 20px;border-radius:24px;font-weight:700;font-size:14px;' +
    'box-shadow:0 2px 12px rgba(0,0,0,.45);display:block;text-align:center;' +
    'transition:opacity .15s;';
  _uiBtn.onmouseenter = () => _uiBtn.style.opacity = '.85';
  _uiBtn.onmouseleave = () => _uiBtn.style.opacity = '1';
  _uiBtn.onclick = () => {
    _uiMenu.style.display = _uiMenu.style.display === 'none' ? 'block' : 'none';
  };

  _uiRoot.append(_uiMenu, _uiProg, _uiBtn);
  document.body.appendChild(_uiRoot);
}

function uiRemove() {
  if (_uiRoot) _uiRoot.remove();
  _uiRoot = _uiBtn = _uiMenu = _uiProg = null;
}

function uiProgress(text, pct) {
  if (!_uiProg) return;
  _uiProg.style.display = 'block';
  if (_uiMenu) _uiMenu.style.display = 'none';
  _uiProg.innerHTML = '';
  const t = document.createElement('div');
  t.textContent = text;
  _uiProg.appendChild(t);
  if (pct >= 0) {
    const bar = document.createElement('div');
    bar.style.cssText = 'height:4px;background:#4b5563;border-radius:2px;overflow:hidden;margin-top:6px;';
    const fill = document.createElement('div');
    fill.style.cssText = 'height:100%;background:#16a34a;border-radius:2px;transition:width .15s;width:' + Math.round(pct * 100) + '%;';
    bar.appendChild(fill);
    _uiProg.appendChild(bar);
  }
}

function uiHideProg() { if (_uiProg) _uiProg.style.display = 'none'; }
function uiBtnText(s) { if (_uiBtn) _uiBtn.textContent = s; }
