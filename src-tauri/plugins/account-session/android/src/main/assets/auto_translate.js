// Xtenzu Auto Translate (v0.9.20) — dua arah di setiap chat akun.
// 1) Ketik Bahasa Indonesia -> tombol "ID -> EN" -> pratinjau hasil ->
//    Noah menekan "Pakai" baru teks kolom diganti. Tidak pernah terkirim
//    diam-diam.
// 2) Balasan Bahasa Inggris -> terjemahan Bahasa Indonesia tampil otomatis
//    di bawah pesan (bisa dimatikan per akun, tersimpan di profil akun ini).
// Terjemahan memakai endpoint publik gratis tanpa API key langsung dari
// halaman (Google Translate gtx, cadangan MyMemory). Teks yang diterjemahkan
// TIDAK dikirim ke server pengembang Xtenzu/upstream.
(() => {
  try {
    if (window.__maamAutoTranslate) { window.__maamAutoTranslate.refresh(); return; }
    const host = (location.hostname || '').toLowerCase();
    const chatHost = /(^|\.)(muse\.ai|hark\.com|cue\.ai)$/.test(host) ||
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

    const fetchGoogle = async (text, from, to) => {
      const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=' +
        from + '&tl=' + to + '&dt=t&q=' + encodeURIComponent(text);
      const res = await fetch(url);
      if (!res.ok) throw new Error('gtx ' + res.status);
      const data = await res.json();
      const out = (data[0] || []).map((seg) => seg && seg[0] ? seg[0] : '').join('');
      if (!out) throw new Error('gtx kosong');
      return out;
    };
    const fetchMyMemory = async (text, from, to) => {
      const url = 'https://api.mymemory.translated.net/get?q=' +
        encodeURIComponent(text) + '&langpair=' + from + '|' + to;
      const res = await fetch(url);
      if (!res.ok) throw new Error('mymemory ' + res.status);
      const data = await res.json();
      const out = data && data.responseData && data.responseData.translatedText;
      if (!out || /MYMEMORY WARNING/i.test(out)) throw new Error('mymemory kuota habis');
      return out;
    };
    const translate = async (text, from, to) => {
      const key = from + '>' + to + ':' + text;
      if (cache.has(key)) return cache.get(key);
      const parts = chunk(text, 450);
      const done = [];
      for (const part of parts) {
        try { done.push(await fetchGoogle(part, from, to)); }
        catch (_) { done.push(await fetchMyMemory(part, from, to)); }
      }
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
      return en >= 3 && en > id * 1.5;
    };

    // ---- UI mengambang ----
    const bar = document.createElement('div');
    bar.id = 'maam-translate-bar';
    bar.style.cssText = 'position:fixed;right:10px;bottom:86px;z-index:2147483000;display:flex;gap:6px;font-family:sans-serif;';
    const mkBtn = (label) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.style.cssText = 'background:#0f766e;color:#fff;border:none;border-radius:999px;padding:8px 12px;font-size:13px;font-weight:600;box-shadow:0 2px 8px rgba(0,0,0,.35);cursor:pointer;';
      return b;
    };
    const btnWrite = mkBtn('🌐 ID → EN');
    const btnRead = mkBtn('');
    const syncReadBtn = () => {
      btnRead.textContent = readOn ? 'Baca Indo: Nyala' : 'Baca Indo: Mati';
      btnRead.style.background = readOn ? '#0f766e' : '#6b7280';
    };
    syncReadBtn();
    bar.appendChild(btnWrite);
    bar.appendChild(btnRead);

    const preview = document.createElement('div');
    preview.id = 'maam-translate-preview';
    preview.style.cssText = 'position:fixed;left:10px;right:10px;bottom:132px;z-index:2147483000;background:#111827;color:#f9fafb;border-radius:12px;padding:12px;font-family:sans-serif;font-size:14px;box-shadow:0 4px 16px rgba(0,0,0,.4);display:none;';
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
        previewText.textContent = 'Terjemahan gagal (jaringan/layanan sibuk). Teks aslimu tidak diubah, coba lagi.';
        btnUse.style.display = 'none';
      } finally {
        btnWrite.textContent = '🌐 ID → EN';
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
      const blocks = document.querySelectorAll('main p, main li, [role="main"] p, article p');
      let added = 0;
      for (const el of blocks) {
        if (added >= 12) break;
        if (el.dataset.maamTr || el.closest(SKIP)) continue;
        const text = (el.innerText || '').trim();
        if (text.length < 25 || text.length > 4000) continue;
        if (!looksEnglish(text)) { el.dataset.maamTr = 'skip'; continue; }
        el.dataset.maamTr = 'pending';
        added++;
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
          } catch (_) {
            el.dataset.maamTr = '';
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
      setInterval(mount, 3000);
    };
    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start);
    window.__maamAutoTranslate = { refresh: mount };
  } catch (_) {}
})();
