'use strict';
// Kaynaklarım: kitap kapağı ve bilgisi bulma (Google Books + Claude web araması), YouTube video / oynatma listesi analizi.
const dns = require('node:dns').promises;
const net = require('node:net');
const CATALOG = require('../public/js/catalog.js');

let Anthropic = null;
try { const m = require('@anthropic-ai/sdk'); Anthropic = m.default || m; } catch (e) { /* npm install yapılmadıysa yapay zekâ kapalı kalır */ }
const MODEL = process.env.AI_MODEL || 'claude-opus-5-5';
const aiOn = () => !!(Anthropic && process.env.ANTHROPIC_API_KEY);
let client = null;
const getClient = () => (client = client || new Anthropic({ timeout: 120000, maxRetries: 1 }));

const SUBJ_KEYS = Object.keys(CATALOG.SUBJECTS);
const LEVELS = ['TYT', 'AYT', 'TYT-AYT', 'Genel'];
const KINDS = ['Soru bankası', 'Konu anlatımlı', 'Deneme', 'Fasikül', 'Diğer'];
const str = (v, max) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

// ---------- güvenli dış istek (yalnızca https, iç ağ adreslerine gitmez, boyut ve süre sınırı) ----------
function privateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  const x = ip.toLowerCase();
  if (x.startsWith('::ffff:')) return privateIp(x.slice(7));
  return x === '::1' || x === '::' || x.startsWith('fc') || x.startsWith('fd') || x.startsWith('fe8') || x.startsWith('fe9') || x.startsWith('fea') || x.startsWith('feb');
}
async function safeFetch(url, { accept = '*/*', maxBytes = 2e6, timeout = 9000, redirects = 3, headers = {}, method = 'GET', body } = {}) {
  let u = new URL(url);
  for (let i = 0; i <= redirects; i++) {
    if (u.protocol !== 'https:' || (u.port && u.port !== '443') || u.username || u.password) throw new Error('İzin verilmeyen adres');
    const addrs = await dns.lookup(u.hostname, { all: true });
    if (!addrs.length || addrs.some(a => privateIp(a.address))) throw new Error('İzin verilmeyen adres');
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeout);
    try {
      const r = await fetch(u, { method, body, redirect: 'manual', signal: ctrl.signal, headers: Object.assign({ 'User-Agent': UA, Accept: accept, 'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.6' }, headers) });
      if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { u = new URL(r.headers.get('location'), u); continue; }
      const chunks = []; let size = 0;
      if (r.body) {
        const reader = r.body.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.length;
          if (size > maxBytes) { ctrl.abort(); throw new Error('Yanıt çok büyük'); }
          chunks.push(value);
        }
      }
      return { status: r.status, type: (r.headers.get('content-type') || '').toLowerCase(), buf: Buffer.concat(chunks), url: u.href };
    } finally { clearTimeout(t); }
  }
  throw new Error('Çok fazla yönlendirme');
}
async function imageAsDataUrl(url) {
  const r = await safeFetch(url, { accept: 'image/avif,image/webp,image/jpeg,image/png,image/*;q=0.8', maxBytes: 1.6e6 });
  const type = r.type.split(';')[0].trim();
  if (r.status !== 200 || !/^image\/(jpeg|png|webp|gif)$/.test(type) || r.buf.length < 800) throw new Error('Resim alınamadı');
  return `data:${type};base64,${r.buf.toString('base64')}`;
}

// ---------- Claude: araçlı tek görev (web araması + rapor aracı) ----------
async function runReport({ system, prompt, reportTool, web, effort = 'low' }) {
  const tools = [];
  if (web) tools.push({ type: 'web_search_20260209', name: 'web_search', max_uses: 3, user_location: { type: 'approximate', country: 'TR' } }, { type: 'web_fetch_20260209', name: 'web_fetch', max_uses: 4, max_content_tokens: 12000 });
  tools.push(Object.assign({ strict: true }, reportTool));
  const messages = [{ role: 'user', content: prompt }];
  for (let i = 0; i < 5; i++) {
    const r = await getClient().beta.messages.create({
      model: MODEL, max_tokens: 8000, system, tools, messages,
      output_config: { effort },
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    });
    const call = r.content.find(b => b.type === 'tool_use' && b.name === reportTool.name);
    if (call) return call.input;
    if (r.stop_reason === 'pause_turn') { messages.push({ role: 'assistant', content: r.content }); continue; }
    if (r.stop_reason === 'refusal') return null;
    messages.push({ role: 'assistant', content: r.content }, { role: 'user', content: `Şimdi ${reportTool.name} aracını çağırarak sonucu bildir.` });
  }
  return null;
}

// ---------- kitap ----------
const BOOK_TOOL = {
  name: 'report_book',
  description: 'Bulunan kitap bilgisini ve kapak resmi adresini bildirir. Görevin sonunda bir kez çağır.',
  input_schema: {
    type: 'object', additionalProperties: false,
    properties: {
      found: { type: 'boolean', description: 'Kitap gerçekten bulunduysa true' },
      title: { type: 'string', description: 'Kitabın tam adı' },
      publisher: { type: 'string', description: 'Yayınevi' },
      subject: { type: 'string', enum: SUBJ_KEYS, description: 'Ders anahtarı' },
      level: { type: 'string', enum: LEVELS },
      kind: { type: 'string', enum: KINDS },
      imageUrl: { type: 'string', description: 'Kapak resminin doğrudan https adresi (jpg/png/webp). Bulunamadıysa boş.' },
      sourceUrl: { type: 'string', description: 'Kapağın alındığı ürün sayfası' },
      topics: { type: 'array', items: { type: 'string' }, description: 'Kitabın konu/ünite başlıkları, sırasıyla (en fazla 40)' },
    },
    required: ['found', 'title', 'publisher', 'subject', 'level', 'kind', 'imageUrl', 'sourceUrl', 'topics'],
  },
};
async function googleBooks(title, publisher) {
  const qs = new URLSearchParams({ q: [title, publisher].filter(Boolean).join(' '), maxResults: '6', printType: 'books' });
  if (process.env.GOOGLE_BOOKS_API_KEY) qs.set('key', process.env.GOOGLE_BOOKS_API_KEY);
  try {
    const r = await safeFetch('https://www.googleapis.com/books/v1/volumes?' + qs, { accept: 'application/json', maxBytes: 1e6 });
    if (r.status !== 200) return [];
    const j = JSON.parse(r.buf.toString('utf8'));
    return (j.items || []).map(it => {
      const v = it.volumeInfo || {};
      const img = v.imageLinks && (v.imageLinks.thumbnail || v.imageLinks.smallThumbnail);
      return { title: str(v.title, 160), publisher: str(v.publisher, 80), image: img ? img.replace(/^http:/, 'https:').replace('&edge=curl', '') : '' };
    }).filter(x => x.title);
  } catch (e) { return []; }
}
// Anahtarsız yedek: Open Library (Türkçe sınav kitaplarında az sonuç verir ama ücretsiz ve kotasız)
async function openLibrary(title, publisher) {
  const qs = new URLSearchParams({ q: [title, publisher].filter(Boolean).join(' '), limit: '5', fields: 'title,publisher,cover_i' });
  try {
    const r = await safeFetch('https://openlibrary.org/search.json?' + qs, { accept: 'application/json', maxBytes: 1e6, timeout: 7000 });
    if (r.status !== 200) return [];
    const j = JSON.parse(r.buf.toString('utf8'));
    return (j.docs || []).filter(d => d.cover_i).map(d => ({ title: str(d.title, 160), publisher: str((d.publisher || [])[0], 80), image: `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` }));
  } catch (e) { return []; }
}
async function lookupBook({ title, publisher, subject, level }) {
  title = str(title, 160); publisher = str(publisher, 80);
  let gb = await googleBooks(title, publisher);
  if (!gb.some(g => g.image)) gb = gb.concat(await openLibrary(title, publisher));
  let info = null, aiError = null;
  if (aiOn()) {
    try {
      info = await runReport({
        web: true,
        system: 'Türkiye’deki sınav hazırlık kitaplarını tanıyan bir kütüphane asistanısın. Kitabı Türk kitapçı sitelerinde (kitapyurdu.com, dr.com.tr, bkmkitap.com, idefix.com, hepsiburada, yayınevinin kendi sitesi) ara; ürün sayfasını web_fetch ile açıp kapak resminin doğrudan adresini (genellikle og:image ya da ana ürün görseli) bul. Uydurma adres verme: yalnızca bir sayfada gerçekten gördüğün resim adresini yaz. Konu listesi için kitabın içindekiler bölümünü, bulamazsan o dersin ve seviyenin MEB/ÖSYM müfredatındaki standart konu sırasını kullan.',
        prompt: `Kitap adı: ${title}\nYayınevi: ${publisher || 'bilinmiyor'}\nKullanıcının seçtiği ders: ${subject || 'bilinmiyor'} · seviye: ${level || 'bilinmiyor'}\n${gb.length ? 'Google Books adayları:\n' + gb.map((g, i) => `${i + 1}. ${g.title} · ${g.publisher}${g.image ? ' · kapak: ' + g.image : ''}`).join('\n') : ''}\n\nKitabı bul, kapak resmi adresini ve konu başlıklarını report_book aracıyla bildir.`,
        reportTool: BOOK_TOOL,
      });
    } catch (e) { aiError = e; console.error('Kitap araması (yapay zekâ) başarısız:', e && e.message); }
  }
  const out = {
    title: str(info && info.found && info.title, 160) || title,
    publisher: str(info && info.publisher, 80) || publisher || (gb[0] && gb[0].publisher) || '',
    subject: info && SUBJ_KEYS.includes(info.subject) ? info.subject : subject || '',
    level: info && LEVELS.includes(info.level) ? info.level : level || '',
    kind: info && KINDS.includes(info.kind) ? info.kind : '',
    topics: info && Array.isArray(info.topics) ? info.topics.map(t => str(t, 90)).filter(Boolean).slice(0, 40) : [],
    cover: '', coverSource: '', ai: !!info, aiAvailable: aiOn(),
  };
  const tries = [];
  if (info && /^https:\/\//.test(info.imageUrl || '')) tries.push([info.imageUrl, info.sourceUrl || info.imageUrl]);
  for (const g of gb) if (g.image) tries.push([g.image, 'Google Books']);
  for (const [img, src] of tries.slice(0, 4)) {
    try { out.cover = await imageAsDataUrl(img); out.coverSource = str(src, 300); break; } catch (e) { /* sıradakini dene */ }
  }
  if (aiError && !out.cover) out.note = 'Yapay zekâ araması şu an yapılamadı; kapağı kendin yükleyebilirsin.';
  return out;
}

// ---------- YouTube ----------
function parseYouTube(url) {
  let u;
  try { u = new URL(String(url || '').trim()); } catch (e) { return null; }
  const h = u.hostname.replace(/^(www|m|music)\./, '');
  if (h !== 'youtube.com' && h !== 'youtu.be') return null;
  let v = null;
  if (h === 'youtu.be') v = u.pathname.slice(1, 12);
  else if (u.pathname === '/watch') v = u.searchParams.get('v');
  else { const m = u.pathname.match(/^\/(shorts|live|embed)\/([\w-]{11})/); if (m) v = m[2]; }
  const list = u.searchParams.get('list');
  return { v: /^[\w-]{11}$/.test(v || '') ? v : null, list: /^[\w-]{10,64}$/.test(list || '') ? list : null };
}
const ytHeaders = { Cookie: 'CONSENT=YES+cb; SOCS=CAI', 'Accept-Language': 'tr-TR,tr;q=0.9' };
async function ytPage(path) {
  const r = await safeFetch('https://www.youtube.com' + path, { accept: 'text/html', maxBytes: 6e6, timeout: 12000, headers: ytHeaders });
  if (r.status !== 200) throw new Error('YouTube sayfası açılamadı (' + r.status + ')');
  return r.buf.toString('utf8');
}
function initialData(html) {
  const m = html.match(/var ytInitialData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/) || html.match(/ytInitialData"\]\s*=\s*(\{[\s\S]*?\});/);
  if (!m) return null;
  try { return JSON.parse(m[1]); } catch (e) { return null; }
}
const textOf = x => !x ? '' : typeof x === 'string' ? x : x.simpleText || (x.runs || []).map(r => r.text).join('') || x.content || '';
function walk(o, fn, depth = 0) {
  if (!o || typeof o !== 'object' || depth > 60) return;
  if (Array.isArray(o)) { for (const x of o) walk(x, fn, depth + 1); return; }
  fn(o);
  for (const k of Object.keys(o)) walk(o[k], fn, depth + 1);
}
const isoDur = s => { const m = String(s || '').match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/); return m ? ((+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0)) : 0; };
async function ytApi(pathAndQuery) {
  const r = await safeFetch('https://www.googleapis.com/youtube/v3/' + pathAndQuery + '&key=' + encodeURIComponent(process.env.YOUTUBE_API_KEY), { accept: 'application/json', maxBytes: 2e6 });
  if (r.status !== 200) throw new Error('YouTube API hatası (' + r.status + ')');
  return JSON.parse(r.buf.toString('utf8'));
}
async function playlistViaApi(list) {
  const meta = await ytApi(`playlists?part=snippet&id=${list}`);
  const sn = (meta.items && meta.items[0] && meta.items[0].snippet) || {};
  const ids = [];
  let page = '';
  for (let i = 0; i < 8 && ids.length < 400; i++) {
    const j = await ytApi(`playlistItems?part=contentDetails&maxResults=50&playlistId=${list}${page ? '&pageToken=' + page : ''}`);
    for (const it of j.items || []) ids.push(it.contentDetails.videoId);
    if (!j.nextPageToken) break; page = j.nextPageToken;
  }
  const videos = [];
  for (let i = 0; i < ids.length; i += 50) {
    const j = await ytApi(`videos?part=snippet,contentDetails&id=${ids.slice(i, i + 50).join(',')}`);
    const by = Object.fromEntries((j.items || []).map(x => [x.id, x]));
    for (const id of ids.slice(i, i + 50)) if (by[id]) videos.push({ v: id, title: str(by[id].snippet.title, 160), min: Math.max(1, Math.round(isoDur(by[id].contentDetails.duration) / 60)) });
  }
  return { title: str(sn.title, 160), channel: str(sn.channelTitle, 80), videos, partial: ids.length >= 400 };
}
const hms = t => String(t || '').split(':').reduce((acc, x) => acc * 60 + (Number(x) || 0), 0);
// Oynatma listesi sayfasındaki videoları topla (eski playlistVideoRenderer ve yeni lockupViewModel düzeni) ve devam belirtecini bul
function collectPlaylist(data, videos, seen, meta) {
  let token = '';
  walk(data, o => {
    if (o.playlistVideoRenderer) {
      const r = o.playlistVideoRenderer;
      if (r.videoId && !seen.has(r.videoId)) { seen.add(r.videoId); videos.push({ v: r.videoId, title: str(textOf(r.title), 160), min: Math.max(1, Math.round((Number(r.lengthSeconds) || 0) / 60)) }); }
    }
    if (o.lockupViewModel && o.lockupViewModel.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO') {
      const L = o.lockupViewModel, v = L.contentId;
      if (v && /^[\w-]{11}$/.test(v) && !seen.has(v)) {
        const md = L.metadata && L.metadata.lockupMetadataViewModel;
        let sec = 0;
        walk(L.contentImage, x => { if (!sec && x.thumbnailBadgeViewModel && /^\d+(:\d+){1,2}$/.test(x.thumbnailBadgeViewModel.text || '')) sec = hms(x.thumbnailBadgeViewModel.text); });
        seen.add(v); videos.push({ v, title: str(textOf(md && md.title), 160), min: Math.max(1, Math.round(sec / 60)) });
      }
    }
    if (Array.isArray(o.contents) || Array.isArray(o.continuationItems)) {
      const arr = o.contents || o.continuationItems;
      if (arr.some(x => x && (x.lockupViewModel || x.playlistVideoRenderer))) {
        for (const x of arr) {
          const c = x && (x.continuationItemViewModel || x.continuationItemRenderer);
          if (!c) continue;
          walk(c, y => { if (!token && y.continuationCommand && typeof y.continuationCommand.token === 'string') token = y.continuationCommand.token; });
        }
      }
    }
    if (o.playlistMetadataRenderer && !meta.title) meta.title = str(o.playlistMetadataRenderer.title, 160);
    if (o.playlistHeaderRenderer) { meta.title = meta.title || str(textOf(o.playlistHeaderRenderer.title), 160); meta.channel = meta.channel || str(textOf(o.playlistHeaderRenderer.ownerText), 80); meta.count = meta.count || Number(textOf(o.playlistHeaderRenderer.numVideosText).replace(/\D/g, '')) || 0; }
    if (o.pageHeaderViewModel && !meta.title) meta.title = str(textOf(o.pageHeaderViewModel.title && o.pageHeaderViewModel.title.dynamicTextViewModel && o.pageHeaderViewModel.title.dynamicTextViewModel.text), 160);
  });
  return token;
}
const PLAYLIST_MAX = 400;
async function playlistViaPage(list) {
  const html = await ytPage('/playlist?list=' + list);
  const data = initialData(html);
  if (!data) throw new Error('Oynatma listesi okunamadı');
  const videos = [], seen = new Set(), meta = { title: '', channel: '', count: 0 };
  let token = collectPlaylist(data, videos, seen, meta);
  // Listenin devamı (her sayfa ~100 video): YouTube'un kendi web istemcisinin kullandığı uç
  const ver = (html.match(/"INNERTUBE_CLIENT_VERSION":"([\d.]+)"/) || [])[1];
  for (let page = 0; token && ver && videos.length < PLAYLIST_MAX && page < 4; page++) {
    try {
      const r = await safeFetch('https://www.youtube.com/youtubei/v1/browse?prettyPrint=false', {
        method: 'POST', accept: 'application/json', maxBytes: 4e6, timeout: 12000,
        headers: Object.assign({ 'Content-Type': 'application/json' }, ytHeaders),
        body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: ver, hl: 'tr', gl: 'TR' } }, continuation: token }),
      });
      if (r.status !== 200) break;
      const before = videos.length;
      token = collectPlaylist(JSON.parse(r.buf.toString('utf8')), videos, seen, meta);
      if (videos.length === before) break;
    } catch (e) { break; }
  }
  if (!videos.length) throw new Error('Listede video bulunamadı');
  const total = Math.max(meta.count, videos.length);
  return { title: meta.title, channel: meta.channel, videos: videos.slice(0, PLAYLIST_MAX), partial: total > videos.length || videos.length > PLAYLIST_MAX, total };
}
async function singleVideo(v) {
  let title = '', channel = '', min = 0;
  try {
    const r = await safeFetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + v)}`, { accept: 'application/json', maxBytes: 2e5 });
    if (r.status === 200) { const j = JSON.parse(r.buf.toString('utf8')); title = str(j.title, 160); channel = str(j.author_name, 80); }
  } catch (e) { /* başlık sayfadan alınır */ }
  try {
    if (process.env.YOUTUBE_API_KEY) {
      const j = await ytApi(`videos?part=snippet,contentDetails&id=${v}`);
      const it = j.items && j.items[0];
      if (it) { min = Math.round(isoDur(it.contentDetails.duration) / 60); title = title || str(it.snippet.title, 160); channel = channel || str(it.snippet.channelTitle, 80); }
    } else {
      const html = await ytPage('/watch?v=' + v);
      const m = html.match(/"lengthSeconds":"(\d+)"/); if (m) min = Math.round(Number(m[1]) / 60);
      if (!title) { const t = html.match(/<meta name="title" content="([^"]+)"/); if (t) title = str(t[1], 160); }
    }
  } catch (e) { /* süre bilinmezse 20 dk varsayılır */ }
  if (!title) throw new Error('Video bulunamadı');
  return { title, channel, videos: [{ v, title, min: Math.max(1, min || 20) }] };
}

const VIDEO_TOOL = {
  name: 'report_videos',
  description: 'Video listesinin analizini bildirir.',
  input_schema: {
    type: 'object', additionalProperties: false,
    properties: {
      subject: { type: 'string', enum: SUBJ_KEYS },
      level: { type: 'string', enum: LEVELS },
      summary: { type: 'string', description: 'Listenin 1-2 cümlelik Türkçe özeti: ne anlatıyor, kime uygun' },
      topics: { type: 'array', description: 'Her video için konu adı, videolarla aynı sırada', items: { type: 'string' } },
      perDay: { type: 'integer', description: 'Günde önerilen video sayısı' },
      weekdays: { type: 'array', items: { type: 'integer' }, description: '0=Pazar..6=Cumartesi' },
      questions: { type: 'integer', description: 'Videolardan sonra çözülecek önerilen soru sayısı (0 olabilir)' },
    },
    required: ['subject', 'level', 'summary', 'topics', 'perDay', 'weekdays', 'questions'],
  },
};
function guessSubject(text) {
  const t = text.toLocaleLowerCase('tr');
  const rules = [['geo', /geometri|üçgen|çember|analitik/], ['fiz', /fizik|kuvvet|elektrik|optik|dalga/], ['kim', /kimya|mol|asit|organik/], ['bio', /biyoloji|hücre|kalıtım|sistem/], ['par', /paragraf/], ['tur', /türkçe|dil bilgisi|sözcük|anlatım/], ['edb', /edebiyat|şiir|divan/], ['tar', /tarih|osmanlı|inkılap/], ['cog', /coğrafya|iklim|harita/], ['fel', /felsefe|mantık|psikoloji|sosyoloji/], ['din', /din kültürü/], ['dil', /ingilizce|english|ydt|grammar|vocabulary/], ['pro', /problem/], ['mat', /matematik|türev|integral|limit|fonksiyon|logaritma|polinom|sayı/]];
  for (const [k, re] of rules) if (re.test(t)) return k;
  return 'gen';
}
async function analyzeVideos(url, profile) {
  const p = parseYouTube(url);
  if (!p) return { error: 'Geçerli bir YouTube video ya da oynatma listesi bağlantısı yapıştır.' };
  let base, kind;
  if (p.list) {
    kind = 'playlist';
    try { base = process.env.YOUTUBE_API_KEY ? await playlistViaApi(p.list) : await playlistViaPage(p.list); }
    catch (e) { if (!p.v) return { error: 'Oynatma listesi okunamadı. Liste herkese açık mı? (' + e.message + ')' }; base = await singleVideo(p.v); kind = 'video'; }
  } else { kind = 'video'; base = await singleVideo(p.v); }
  // Listedeki #shorts kısa videoları ders planına girmesin
  const videos = (base.videos.length > 1 ? base.videos.filter(x => !/#shorts\b/i.test(x.title)) : base.videos).slice(0, 400);
  let a = null;
  if (aiOn()) {
    try {
      a = await runReport({
        system: 'Türk öğrenciler için YouTube ders videolarını sınıflandıran bir eğitim koçusun. Kısa ve net ol.',
        prompt: `Öğrenci: alan ${profile && profile.field || 'bilinmiyor'}, günde ${profile && profile.dailyHours || '?'} saat.\nListe: ${base.title} · kanal: ${base.channel}\nVideolar (sıra · süre dk · başlık):\n${videos.slice(0, 250).map((x, i) => `${i + 1}. ${x.min} · ${x.title}`).join('\n')}\n\nDersi, seviyesini ve her videonun konusunu belirle; günlük kaç video izlenmesi gerektiğini öner. report_videos aracını çağır.`,
        reportTool: VIDEO_TOOL,
      });
    } catch (e) { console.error('Video analizi (yapay zekâ) başarısız:', e && e.message); }
  }
  const subject = a && SUBJ_KEYS.includes(a.subject) ? a.subject : guessSubject(base.title + ' ' + base.channel + ' ' + videos.slice(0, 10).map(x => x.title).join(' '));
  const totalMin = videos.reduce((s, x) => s + x.min, 0);
  const perDay = a && a.perDay > 0 ? Math.min(12, a.perDay) : Math.max(1, Math.min(4, Math.round(90 / Math.max(10, totalMin / Math.max(1, videos.length)))));
  return {
    kind, listId: p.list || '', title: base.title || (videos[0] && videos[0].title) || 'Video', channel: base.channel || '', partial: !!base.partial, total: Math.max(base.total || 0, videos.length),
    thumb: videos[0] ? `https://i.ytimg.com/vi/${videos[0].v}/mqdefault.jpg` : '',
    videos: videos.map((x, i) => Object.assign({}, x, { topic: a && a.topics && a.topics[i] ? str(a.topics[i], 90) : '' })),
    subject, level: a && LEVELS.includes(a.level) ? a.level : '', summary: a ? str(a.summary, 300) : '',
    suggestion: { perDay, weekdays: a && Array.isArray(a.weekdays) && a.weekdays.length ? [...new Set(a.weekdays.filter(n => n >= 0 && n <= 6))] : [1, 2, 3, 4, 5, 6], questions: a ? Math.max(0, Math.min(100, a.questions | 0)) : 0 },
    totalMin, ai: !!a, aiAvailable: aiOn(),
  };
}

module.exports = { lookupBook, analyzeVideos, parseYouTube, safeFetch, privateIp, aiOn };
