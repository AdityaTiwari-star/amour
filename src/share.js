// Share & send: links, gift composer, postcard, video export. Pure UI + link logic; rendering is done by main.js through `api`.

/** the dedication line as drawn on a 2D canvas (pictures and video) */
export function drawCaption(x, W, H, o) {
  const maxW = o.maxW || W * 0.92;
  let fs = o.fs;
  const font = (px) => `${o.fontStyle || ''} ${o.fontWeight || 400} ${px}px ${o.font}`;
  x.save();
  x.globalAlpha = o.alpha; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = font(fs);
  const w = x.measureText(o.text).width;
  if (w > maxW) { fs *= maxW / w; x.font = font(fs); }
  if (o.anime) { x.lineJoin = 'round'; x.lineWidth = fs * 0.16; x.strokeStyle = '#240a2e'; x.strokeText(o.text, W / 2, o.cy); }
  if (o.glow !== false) { x.shadowColor = o.light ? '#ffffff' : o.accent; x.shadowBlur = fs * (o.light ? 0.3 : 0.55); }
  x.fillStyle = o.color; x.fillText(o.text, W / 2, o.cy);
  x.restore();
}

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function initShare(api) {
  const $ = (s, r = document) => r.querySelector(s);
  const modal = document.createElement('div');
  modal.id = 'share'; modal.hidden = true; modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-label', 'Share or send this rose');
  modal.innerHTML = `
    <div class="card">
      <button class="x" aria-label="Close" data-close>×</button>
      <h2>Share this rose</h2>
      <p class="sub">Opens exactly what you see: same look, same dedication, same language.</p>
      <div class="row"><button class="pill primary" data-act="copy">Copy link</button><button class="pill" data-act="native" hidden>Share…</button></div>

      <h2 class="mt">Send a rose to someone</h2>
      <p class="sub">They watch the 20-second bloom, and it ends with your message.</p>
      <label>To<input id="shTo" maxlength="30" placeholder="Their name" autocomplete="off" /></label>
      <label>Your message<input id="shMsg" maxlength="80" placeholder="Write something that is yours…" autocomplete="off" /></label>
      <label>From<input id="shFrom" maxlength="30" placeholder="Your name (optional)" autocomplete="off" /></label>
      <div class="lab">Look</div><div class="chips" id="shLooks"></div>
      <div class="row"><button class="pill primary" data-act="send">Create link</button></div>
      <div class="out" id="shOut" hidden><input readonly id="shUrl" aria-label="Your link" /><div class="row"><button class="pill" data-act="copy2">Copy</button><button class="pill" data-act="native2" hidden>Share…</button><a class="pill" id="shPreview" target="_blank" rel="noopener">Preview</a></div></div>

      <h2 class="mt">Keep it</h2>
      <p class="sub">Uses your message and names above if you filled them in.</p>
      <div class="grid">
        <button class="pill" data-act="postcard">Postcard<small>framed image</small></button>
        <button class="pill" data-act="vstory">Video · story<small>9:16 for reels</small></button>
        <button class="pill" data-act="vwide">Video · wide<small>16:9</small></button>
        <button class="pill" data-act="image">Image<small>as on screen</small></button>
      </div>
      <p class="note" id="shNote" role="status"></p>
    </div>`;
  document.body.appendChild(modal);

  const rec = document.createElement('div');
  rec.id = 'recov'; rec.hidden = true;
  rec.innerHTML = `<div class="card"><h2 id="recT">Recording your rose…</h2><p class="sub" id="recS">Keep this tab open. It takes about 25 seconds.</p><div class="bar"><i></i></div><div class="row"><button class="pill" id="recX">Cancel</button><button class="pill primary" id="recShare" hidden>Share video</button></div></div>`;
  document.body.appendChild(rec);

  const to = $('#shTo'), msg = $('#shMsg'), from = $('#shFrom'), note = $('#shNote'), out = $('#shOut'), url = $('#shUrl');
  const chips = $('#shLooks');
  chips.innerHTML = api.themes.map((th, i) => `<button class="chip" data-i="${i}" title="${esc(th.name)}" aria-label="${esc(th.name)}" style="background:${th.sw[0]}"><i style="background:${th.sw[1]}"></i></button>`).join('');
  const markChips = () => [...chips.children].forEach((c, i) => c.classList.toggle('on', api.themes[i].id === api.getTheme()));
  chips.addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (b) { api.chooseLook(+b.dataset.i, false); markChips(); out.hidden = true; } });

  const say = (m) => { note.textContent = m; };
  function link(gift) {
    const u = new URL(location.href); u.search = ''; u.hash = '';
    const q = u.searchParams;
    q.set('theme', api.getTheme());
    const text = gift ? msg.value.trim() : api.getText();
    if (text && (gift || text !== api.defaultText)) q.set('dedication', text);
    if (gift) { if (to.value.trim()) q.set('to', to.value.trim()); if (from.value.trim()) q.set('from', from.value.trim()); }
    const l = api.getLang(); if (l >= 0) q.set('lang', String(l));
    return u.href;
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
    const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch { /* ignore */ } t.remove(); return ok;
  }
  const canShare = typeof navigator.share === 'function';
  $('[data-act=native]', modal).hidden = !canShare; $('[data-act=native2]', modal).hidden = !canShare;
  const shareTxt = () => (to.value.trim() ? `A rose for ${to.value.trim()}` : 'A rose made of “I love you” in 117 languages');

  function open() { markChips(); out.hidden = true; say(''); modal.hidden = false; requestAnimationFrame(() => modal.classList.add('open')); $('.card', modal).scrollTop = 0; }
  function close() { modal.classList.remove('open'); setTimeout(() => { if (!modal.classList.contains('open')) modal.hidden = true; }, 250); }
  $('#sharebtn')?.addEventListener('click', open);
  $('#sendBack')?.addEventListener('click', open);
  modal.addEventListener('click', (e) => { if (e.target === modal || e.target.dataset.close !== undefined) close(); });
  modal.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') close(); });
  modal.addEventListener('keyup', (e) => e.stopPropagation());

  let job = null;
  function busy(on, title, sub) {
    rec.hidden = !on;
    if (on) { $('#recT').textContent = title; $('#recS').textContent = sub; $('.bar i', rec).style.width = '0%'; $('#recShare').hidden = true; $('#recX').textContent = 'Cancel'; }
  }
  $('#recX').addEventListener('click', () => { if (job) job.cancel(); else rec.hidden = true; });
  function video(portrait) {
    const phone = api.isMobile;
    const [w, h] = portrait ? (phone ? [720, 1280] : [1080, 1920]) : (phone ? [1280, 720] : [1920, 1080]);
    busy(true, 'Recording your rose…', 'Keep this tab open. It takes about 25 seconds.');
    close();
    job = api.recordVideo({
      w, h, text: msg.value.trim(), from: from.value.trim(), to: to.value.trim(),
      onProgress: (k) => { $('.bar i', rec).style.width = `${Math.round(k * 100)}%`; },
      onDone: (r) => {
        job = null;
        if (!r.ok) { rec.hidden = true; return; }
        $('#recT').textContent = 'Saved to your downloads';
        $('#recS').textContent = `${r.w}×${r.h} · ${(r.bytes / 1048576).toFixed(1)} MB · ${r.mime.startsWith('video/mp4') ? 'MP4' : 'WebM (some apps need MP4; Chrome on Android and Safari give MP4)'}`;
        $('.bar i', rec).style.width = '100%'; $('#recX').textContent = 'Close';
        const file = new File([r.blob], `amour.${r.mime.startsWith('video/mp4') ? 'mp4' : 'webm'}`, { type: r.blob.type });
        const sb = $('#recShare');
        if (navigator.canShare?.({ files: [file] })) { sb.hidden = false; sb.onclick = () => navigator.share({ files: [file], title: 'A rose for you' }).catch(() => {}); }
      },
    });
    if (!job) { busy(false); open(); say('Video export is not supported in this browser. Try Chrome, Edge, or Safari 14.1 or newer.'); }
  }

  modal.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act;
    if (act === 'copy') say((await copy(link(false))) ? 'Link copied. Paste it anywhere.' : 'Could not copy automatically; long-press the link below.');
    else if (act === 'native') navigator.share({ title: 'Amour', text: shareTxt(), url: link(false) }).catch(() => {});
    else if (act === 'send') {
      const l = link(true); url.value = l; $('#shPreview').href = l; out.hidden = false;
      say((await copy(l)) ? 'Link created and copied. Send it to them.' : 'Link created. Copy it below.');
    } else if (act === 'copy2') say((await copy(url.value)) ? 'Copied.' : 'Select the link and copy it.');
    else if (act === 'native2') navigator.share({ title: 'Amour', text: shareTxt(), url: url.value }).catch(() => {});
    else if (act === 'image') { api.saveImage(); say('Saved.'); }
    else if (act === 'postcard') {
      say('Painting your postcard…'); await new Promise((r) => setTimeout(r, 40));
      const blob = await api.makePostcard({ text: msg.value.trim() || api.getText(), to: to.value.trim(), from: from.value.trim() });
      api.download(blob, 'amour-postcard.png'); say('Postcard saved.');
    } else if (act === 'vstory') video(true);
    else if (act === 'vwide') video(false);
  });

  return { open, close, markChips, isOpen: () => !modal.hidden };
}
