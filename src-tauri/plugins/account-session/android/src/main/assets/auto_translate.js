// Xtenzu Auto Translate (v0.9.22) — dua arah di setiap chat akun.
// 1) Ketik Bahasa Indonesia -> tombol "ID -> EN" -> pratinjau hasil ->
//    Noah menekan "Pakai" baru teks kolom diganti. Tidak pernah terkirim
//    diam-diam.
// 2) Balasan Bahasa Inggris -> terjemahan Bahasa Indonesia tampil otomatis
//    di bawah pesan (bisa dimatikan per akun, tersimpan di profil akun ini).
// Terjemahan memakai endpoint publik gratis tanpa API key: SimplyTranslate
// (mesin Iciba, terbukti jalan dua arah ID<->EN), Google Translate gtx,
// lalu MyMemory. Di Android permintaan lewat jembatan native
// __maamTranslate agar tidak terhalang CSP halaman chat dan tetap memakai
// proxy akun; di PC langsung fetch dari halaman. Teks yang diterjemahkan
// TIDAK dikirim ke server pengembang Xtenzu/upstream.
(() => {
  try {
    if (window.__maamAutoTranslate) { window.__maamAutoTranslate.refresh(); return; }
    const host = (location.hostname || '').toLowerCase();
    const chatHost = /(^|\.)(muse\.ai|hark\.com|cue\.ai|telegram\.org)$/.test(host) ||
      host.includes('muse') || host.includes('hark');
    if (!chatHost) return;
    const LS_KEY = 'maam.autoTranslate.read';
    let readOn = true;
    try { readOn = localStorage.getItem(LS_KEY) !== '0'; } catch (_) {}
    const cache = new Map();
    const queue = [];
    let running = 0;

    const chunk = (text, size) => {
      const parts = [];
      let rest = text;
      while (rest.length > size) {
        let cut = rest.lastIndexOf('. ', size);
        if (cut < size * 0.4) cut = rest.lastIndexOf(' ', size);
        if (cut < 1) cut = size;
        parts.push(rest.slice(0, cut + 1));
        rest = rest.slice(cut + 1);
      }
      if (rest) parts.push(rest);
      return parts;
    };

    const withTimeout = async (promise, ms) => {
      let timer;
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), ms);
      });
      try { return await Promise.race([promise, timeout]); }
      finally { clearTimeout(timer); }
    };
    const fetchJson = async (url) => {
      const res = await withTimeout(fetch(url), 12000);
      if (!res.ok) throw new Error('http ' + res.status);
      return res.json();
    };
    // Jembatan native Android: halaman chat bisa memblokir fetch ke domain
    // terjemahan lewat CSP, jadi native yang meminta (memakai proxy akun).
    const nativePending = new Map();
    let nativeSeq = 0;
    window.__maamTranslateResult = (id, ok, text) => {
      const job = nativePending.get(id);
      if (!job) return;
      nativePending.delete(id);
      if (ok && text) job.resolve(text); else job.reject(new Error(text || 'native gagal'));
    };
    const fetchNative = (text, from, to) => new Promise((resolve, reject) => {
      const bridge = window.__maamTranslate;
      if (!bridge || typeof bridge.translate !== 'function') {
        reject(new Error('jembatan native tidak ada')); return;
      }
      const id = 'tr' + (++nativeSeq) + '_' + Date.now();
      nativePending.set(id, { resolve, reject });
      setTimeout(() => {
        if (nativePending.delete(id)) reject(new Error('native timeout'));
      }, 20000);
      try { bridge.translate(id, text, from, to); }
      catch (e) { nativePending.delete(id); reject(e); }
    });
    const fetchSimply = async (text, from, to) => {
      const url = 'https://simplytranslate.org/api/translate/?engine=iciba&from=' +
        from + '&to=' + to + '&text=' + encodeURIComponent(text);
      const data = await fetchJson(url);
      const out = data && data.translated_text;
      if (!out) throw new Error('simply kosong');
      return out;
    };
    const fetchGoogle = async (text, from, to) => {
      const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=' +
        from + '&tl=' + to + '&dt=t&q=' + encodeURIComponent(text);
      const data = await fetchJson(url);
      const out = (data[0] || []).map((seg) => seg && seg[0] ? seg[0] : '').join('');
      if (!out) throw new Error('gtx kosong');
      return out;
    };
    const fetchMyMemory = async (text, from, to) => {
      const url = 'https://api.mymemory.translated.net/get?q=' +
        encodeURIComponent(text) + '&langpair=' + from + '|' + to;
      const data = await fetchJson(url);
      const out = data && data.responseData && data.responseData.translatedText;
      if (!out || /MYMEMORY WARNING/i.test(out)) throw new Error('mymemory kuota habis');
      return out;
    };
    let lastError = '';
    const translatePart = async (text, from, to) => {
      const attempts = [
        () => fetchNative(text, from, to),
        () => fetchSimply(text, from, to),
        () => fetchGoogle(text, from, to),
        () => fetchMyMemory(text, from, to),
      ];
      const errors = [];
      for (const attempt of attempts) {
        try { return await attempt(); }
        catch (e) { errors.push(String(e && e.message || e)); }
      }
      lastError = errors.join('; ');
      throw new Error(lastError);
    };
    const translate = async (text, from, to) => {
      const key = from + '>' + to + ':' + text;
      if (cache.has(key)) return cache.get(key);
      const parts = chunk(text, 450);
      const done = [];
      for (const part of parts) done.push(await translatePart(part, from, to));
      const out = done.join('');
      if (cache.size > 400) cache.clear();
      cache.set(key, out);
      return out;
    };
    const enqueue = (job) => {
      queue.push(job);
      const pump = () => {
        while (running < 2 && queue.length) {
          const next = queue.shift();
          running++;
          Promise.resolve().then(next).catch(() => {}).finally(() => { running--; pump(); });
        }
      };
      pump();
    };

    const EN_WORDS = /\b(the|and|you|your|this|that|with|for|are|is|to|of|in|on|it|can|will|would|please|thanks|thank|hello|what|when|how|why|not|but|have|has|from|they|we|i)\b/gi;
    const ID_WORDS = /\b(yang|dan|ini|itu|untuk|dengan|tidak|bisa|sudah|akan|saya|kamu|ada|dari|atau|juga|kalau|jadi|nya|di|ke|pada|dalam|lebih|harus|ingin|mau|tolong|terima|kasih)\b/gi;
    const looksEnglish = (text) => {
      const en = (text.match(EN_WORDS) || []).length;
      const id = (text.match(ID_WORDS) || []).length;
      return en >= 2 && en > id;
    };

    // ---- UI mengambang ----
    const bar = document.createElement('div');
    bar.id = 'maam-translate-bar';
    bar.style.cssText = 'position:fixed;right:10px;bottom:86px;z-index:2147483000;display:flex;gap:4px;align-items:center;font-family:sans-serif;opacity:.94;';
    const mkBtn = (label) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.style.cssText = 'background:#0f766e;color:#fff;border:none;border-radius:999px;padding:3px 8px;font-size:11px;line-height:1.5;font-weight:600;box-shadow:0 1px 4px rgba(0,0,0,.3);cursor:pointer;white-space:nowrap;';
      return b;
    };
    const btnWrite = mkBtn('🌐 ID→EN');
    const btnRead = mkBtn('');
    let readStatus = '';
    const syncReadBtn = () => {
      btnRead.textContent = !readOn ? 'Baca Indo ✕'
        : readStatus ? 'Baca Indo ' + readStatus : 'Baca Indo ✓';
      btnRead.style.background = readOn ? '#0f766e' : '#6b7280';
    };
    syncReadBtn();
    const grip = document.createElement('span');
    grip.textContent = '⠿';
    grip.title = 'Seret untuk memindahkan tombol translate (klik dua kali: kembali ke atas kolom ketik)';
    grip.style.cssText = 'color:#0f766e;font-size:13px;line-height:1;cursor:grab;padding:2px 1px;touch-action:none;user-select:none;';
    bar.appendChild(grip);
    bar.appendChild(btnWrite);
    bar.appendChild(btnRead);

    const preview = document.createElement('div');
    preview.id = 'maam-translate-preview';
    preview.style.cssText = 'position:fixed;right:10px;width:min(420px,92vw);bottom:120px;z-index:2147483000;background:#111827;color:#f9fafb;border-radius:12px;padding:12px;font-family:sans-serif;font-size:14px;box-shadow:0 4px 16px rgba(0,0,0,.4);display:none;';
    const previewText = document.createElement('div');
    previewText.style.cssText = 'white-space:pre-wrap;word-break:break-word;margin-bottom:10px;';
    const previewRow = document.createElement('div');
    previewRow.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;';
    const btnUse = mkBtn('Pakai terjemahan ini');
    const btnCancel = mkBtn('Batal');
    btnCancel.style.background = '#6b7280';
    previewRow.appendChild(btnCancel);
    previewRow.appendChild(btnUse);
    preview.appendChild(previewText);
    preview.appendChild(previewRow);

    const composer = () => {
      const els = document.querySelectorAll('textarea, [contenteditable="true"], [role="textbox"]');
      for (const el of els) {
        const r = el.getBoundingClientRect();
        if (r.width > 80 && r.height > 16 && r.bottom > innerHeight * 0.4) return el;
      }
      return els[0] || null;
    };
    // Posisi bar: kecil, menempel di atas kolom ketik (tidak menutupi
    // teks/tombol kirim). Bisa diseret pakai gagang ⠿; posisi seretan
    // tersimpan, klik dua kali gagang kembali menempel di atas kolom.
    const POS_KEY = 'maam.autoTranslate.pos';
    let draggedPos = null;
    try { draggedPos = JSON.parse(localStorage.getItem(POS_KEY) || 'null'); } catch (_) {}
    const placeBar = () => {
      if (draggedPos && isFinite(draggedPos.x) && isFinite(draggedPos.y)) {
        const x = Math.max(4, Math.min(draggedPos.x, innerWidth - bar.offsetWidth - 4));
        const y = Math.max(4, Math.min(draggedPos.y, innerHeight - bar.offsetHeight - 4));
        bar.style.left = x + 'px'; bar.style.top = y + 'px';
        bar.style.right = 'auto'; bar.style.bottom = 'auto';
        preview.style.bottom = Math.max(8, innerHeight - y + 6) + 'px';
        return;
      }
      const el = composer();
      bar.style.left = 'auto'; bar.style.top = 'auto'; bar.style.right = '10px';
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.width > 80 && r.top > 60) {
          bar.style.bottom = Math.max(8, innerHeight - r.top + 6) + 'px';
          preview.style.bottom = Math.max(8, innerHeight - r.top + 36) + 'px';
          return;
        }
      }
      bar.style.bottom = '86px';
      preview.style.bottom = '120px';
    };
    grip.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const r = bar.getBoundingClientRect();
      const dx = e.clientX - r.left, dy = e.clientY - r.top;
      grip.setPointerCapture(e.pointerId);
      const move = (ev) => {
        draggedPos = { x: ev.clientX - dx, y: ev.clientY - dy };
        placeBar();
      };
      const up = () => {
        grip.removeEventListener('pointermove', move);
        grip.removeEventListener('pointerup', up);
        try { localStorage.setItem(POS_KEY, JSON.stringify(draggedPos)); } catch (_) {}
      };
      grip.addEventListener('pointermove', move);
      grip.addEventListener('pointerup', up);
    });
    grip.addEventListener('dblclick', () => {
      draggedPos = null;
      try { localStorage.removeItem(POS_KEY); } catch (_) {}
      placeBar();
    });
    addEventListener('resize', placeBar);
    const composerText = (el) =>
      el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' ? el.value : (el.innerText || '');
    const setComposerText = (el, text) => {
      el.focus();
      if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
        const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
        setter.call(el, text);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      } else {
        document.execCommand('selectAll', false, null);
        document.execCommand('insertText', false, text);
        el.dispatchEvent(new InputEvent('input', { bubbles: true, data: text }));
      }
    };

    let pendingEnglish = '';
    btnWrite.addEventListener('click', async () => {
      const el = composer();
      const text = el ? composerText(el).trim() : '';
      if (!text) {
        previewText.textContent = 'Ketik dulu pesan Bahasa Indonesia di kolom chat, lalu tekan ID → EN.';
        btnUse.style.display = 'none';
        preview.style.display = 'block';
        return;
      }
      btnWrite.textContent = 'Menerjemahkan…';
      btnWrite.disabled = true;
      try {
        pendingEnglish = await translate(text, 'id', 'en');
        previewText.textContent = pendingEnglish;
        btnUse.style.display = '';
      } catch (_) {
        pendingEnglish = '';
        previewText.textContent = 'Terjemahan gagal. Teks aslimu tidak diubah, coba lagi. (' + (lastError || 'jaringan') + ')';
        btnUse.style.display = 'none';
      } finally {
        btnWrite.textContent = '🌐 ID→EN';
        btnWrite.disabled = false;
        preview.style.display = 'block';
      }
    });
    btnUse.addEventListener('click', () => {
      const el = composer();
      if (el && pendingEnglish) setComposerText(el, pendingEnglish);
      preview.style.display = 'none';
    });
    btnCancel.addEventListener('click', () => { preview.style.display = 'none'; });
    btnRead.addEventListener('click', () => {
      readOn = !readOn;
      try { localStorage.setItem(LS_KEY, readOn ? '1' : '0'); } catch (_) {}
      syncReadBtn();
      document.querySelectorAll('.maam-translation').forEach((n) => {
        n.style.display = readOn ? '' : 'none';
      });
      if (readOn) scan();
    });

    // ---- Terjemahan bacaan di bawah pesan ----
    const SKIP = 'textarea,input,button,nav,header,footer,code,pre,script,style,#maam-translate-bar,#maam-translate-preview,.maam-translation,[contenteditable="true"]';
    const scan = () => {
      if (!readOn || !document.body) return;
      const blocks = document.querySelectorAll('main p, main li, [role="main"] p, [role="main"] li, article p, article li, .Message .text-content, .message .text-content, .bubble .message');
      let added = 0;
      for (const el of blocks) {
        if (added >= 12) break;
        if (el.dataset.maamTr || el.closest(SKIP)) continue;
        const text = (el.innerText || '').trim();
        if (text.length < 12 || text.length > 4000) continue;
        if (!looksEnglish(text)) { el.dataset.maamTr = 'skip'; continue; }
        el.dataset.maamTr = 'pending';
        added++;
        readStatus = '…'; syncReadBtn();
        enqueue(async () => {
          try {
            const out = await translate(text, 'en', 'id');
            if (!el.isConnected || el.nextElementSibling?.classList.contains('maam-translation')) return;
            const div = document.createElement('div');
            div.className = 'maam-translation';
            div.textContent = '🇮🇩 ' + out;
            div.style.cssText = 'margin:4px 0 10px;padding:8px 10px;background:rgba(15,118,110,.12);border-left:3px solid #0f766e;border-radius:6px;font-size:.92em;line-height:1.45;white-space:pre-wrap;word-break:break-word;';
            if (!readOn) div.style.display = 'none';
            el.insertAdjacentElement('afterend', div);
            el.dataset.maamTr = 'done';
            readStatus = ''; syncReadBtn();
          } catch (_) {
            const tries = Number(el.dataset.maamTrTries || 0) + 1;
            el.dataset.maamTrTries = String(tries);
            el.dataset.maamTr = tries >= 3 ? 'gagal' : '';
            readStatus = 'gagal'; syncReadBtn();
            if (tries < 3) setTimeout(scheduleScan, 4000);
          }
        });
      }
    };
    let scanTimer = null;
    const scheduleScan = () => {
      if (scanTimer) return;
      scanTimer = setTimeout(() => { scanTimer = null; scan(); }, 900);
    };
    const mount = () => {
      if (!document.body) return;
      if (!bar.isConnected) document.body.appendChild(bar);
      if (!preview.isConnected) document.body.appendChild(preview);
      placeBar();
      scheduleScan();
    };
    const observer = new MutationObserver((muts) => {
      for (const m of muts) {
        for (const n of m.addedNodes) {
          if (n === bar || n === preview) continue;
          if (n.nodeType === 1 && n.classList && n.classList.contains('maam-translation')) continue;
          scheduleScan();
          return;
        }
      }
    });
    const start = () => {
      mount();
      if (document.body) observer.observe(document.body, { childList: true, subtree: true });
      setInterval(mount, 1000);
    };
    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start);
    window.__maamAutoTranslate = { refresh: mount };
  } catch (_) {}
})();
