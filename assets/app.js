// منصة مايند سيت · الواجهة مربوطة بقاعدة بيانات Supabase
import { SUPABASE_URL, SUPABASE_KEY, GOOGLE_ENABLED } from './config.js';
import { ICONS as IC } from './icons.js';

let RECOVERY = /type=recovery/.test(location.hash);
const LINK_ERR = /error_code=otp_expired|error_description=/.test(location.hash);
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (n, s) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"${s ? ` style="width:${s}px;height:${s}px"` : ''}>${IC[n] || ''}</svg>`;
const TYPES = { w: 'ورشة', p: 'برنامج ممتد', c: 'معسكر' }, TIC = { w: 'workshop', p: 'program', c: 'camp' };
const KINDS = { cv: 'سيرة ذاتية', writing: 'نص مهني', data: 'تحليل بيانات', presentation: 'عرض تقديمي', idea: 'فكرة أو حل', interview: 'تحضير مقابلة' };
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const safeUrl = u => /^https:\/\//i.test(String(u || '')) ? u : '';
const safeImg = u => /^data:image\/(jpeg|png|webp);base64,/.test(String(u || '')) || /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/(posters|works)\//.test(String(u || '')) ? u : '';
const SEC0 = { announce: { on: true, title: 'الإعلانات', sub: '' }, journey: { on: true, title: 'رحلة 2027', sub: '' }, showcase: { on: true, title: 'أعمال المشاركين', sub: '' }, free: { on: true, title: 'دروس مجانية سريعة', sub: '' }, faq: { on: true, title: 'أسئلة شائعة', sub: '' } };
const SECN = { announce: 'شريط الإعلانات', journey: 'رحلة الفعاليات', showcase: 'أعمال المشاركين', free: 'الدروس المجانية', faq: 'الأسئلة الشائعة' };
const ERR = { closed: 'التسجيل مغلق لهذه الفعالية', not_authenticated: 'سجّل دخولك أولاً', attendance_required: 'يمكنك عرض عملك بعد تسجيل حضورك في الفعالية', manager_approval_required: 'اعتماد الفعالية للمدير فقط', forbidden: 'ليست لديك صلاحية لهذا الإجراء', cannot_remove_manager: 'لا يمكن إزالة المدير', bad_code: 'رمز الحضور غير صحيح أو تم تجديده. امسح الرمز المعروض في القاعة الآن.', not_registered: 'ما لقينا حجزك في هذه الورشة. احجز مقعدك أولاً ثم سجّل حضورك.', checkin_closed: 'تسجيل الحضور يفتح في آخر الفعالية: من قبل نهايتها بـ45 دقيقة إلى ساعة بعد نهايتها.', not_attended: 'التقييم متاح بعد تسجيل حضورك في الفعالية', bad_name: 'اكتب اسمك الكامل كما تريده في الشهادة (3 أحرف على الأقل).' };
const errMsg = e => { if (e?.code === '42501' || e?.code === 'PGRST301' || /JWT/i.test(String(e?.message || ''))) return 'انتهت جلستك. سجّل خروجك وادخل مرة ثانية.'; const m = String(e?.message || e || ''); const k = Object.keys(ERR).find(k => m.includes(k)); return k ? ERR[k] : 'حدث خطأ، حاول مرة أخرى' };

/* ---------- البيانات ---------- */
let db = { fb: [], certs: [], site: { sec: JSON.parse(JSON.stringify(SEC0)), foot: { l1: '', l2: '' } }, events: [], stats: {}, regs: [], works: [], lessons: [], faq: [], staff: [], profiles: {} };
let me = null, loaded = false;
const sec = k => ({ ...SEC0[k], ...(db.site.sec[k] || {}) });
const on = k => sec(k).on !== false;
const mapEv = e => ({ id: e.id, type: e.type, title: e.title, desc: e.description, place: e.place, start: e.start_date, end: e.end_date || '', t1: String(e.t1).slice(0, 5), t2: String(e.t2).slice(0, 5), dl: e.deadline || '', dur: e.duration, note: e.days_note, seats: e.seats, status: e.status, hidden: e.hidden, img: e.poster_url, tags: e.tags || [] });
async function loadMe(user) {
  if (!user) { me = null; return }
  for (let i = 0; i < 4; i++) {
    const { data } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
    if (data) { me = { id: data.id, name: data.name, email: data.email, phone: data.phone, from: data.from_place, role: data.role, watched: data.watched || [] }; return }
    await new Promise(r => setTimeout(r, 400));
  }
  me = { id: user.id, name: user.user_metadata?.name || '', email: user.email, phone: '', from: '', role: 'visitor', watched: [] };
}
async function reload() {
  const staff = me && me.role !== 'visitor', mgr = me && me.role === 'manager';
  const q = [
    sb.from('site_settings').select('*'),
    sb.from('events').select('*').order('start_date'),
    sb.rpc('event_stats'),
    sb.from('works').select('*').order('created_at', { ascending: false }),
    sb.from('work_likes').select('work_id,user_id'),
    sb.from('lessons').select('*').order('sort'),
    sb.from('faqs').select('*').order('sort'),
    me ? sb.from('registrations').select('*') : Promise.resolve({ data: [] }),
    staff ? sb.from('profiles').select('id,name,email,phone,from_place,role') : Promise.resolve({ data: [] }),
    mgr ? sb.from('staff_emails').select('*') : Promise.resolve({ data: [] }),
    me ? sb.from('feedback').select('event_id,user_id,rating,benefit,recommend,next_topic,created_at') : Promise.resolve({ data: [] }),
    me ? sb.from('certificates').select('event_id,user_id,serial,token,full_name') : Promise.resolve({ data: [] })];
  const [site, ev, st, wk, lk, ls, fq, rg, pf, se, fbk, crt] = await Promise.all(q);
  const fail = [site, ev, st, wk, lk, ls, fq, rg, pf, se, fbk, crt].find(r => r.error);
  if (fail) console.error(fail.error);
  (site.data || []).forEach(r => { if (r.key === 'sections') db.site.sec = r.value; if (r.key === 'footer') db.site.foot = r.value });
  db.events = (ev.data || []).map(mapEv);
  db.stats = {}; (st.data || []).forEach(r => db.stats[r.event_id] = r);
  db.profiles = {}; (pf.data || []).forEach(p => db.profiles[p.id] = p);
  if (me) db.profiles[me.id] = db.profiles[me.id] || { name: me.name, phone: me.phone, from_place: me.from, email: me.email };
  db.regs = (rg.data || []).map(r => { const p = db.profiles[r.user_id] || {}; return { id: r.id, uid: r.user_id, ev: r.event_id, st: r.status, att: r.attended, t: Date.parse(r.created_at), name: p.name || '—', email: p.email || '', phone: p.phone || '', from: p.from_place || '' } });
  const likes = lk.data || [];
  db.works = (wk.data || []).map(w => ({ id: w.id, uid: w.user_id, name: w.author_name, ev: w.event_id, kind: w.kind, img: safeImg(w.image_url), title: w.title, desc: w.description, link: w.link, st: w.status === 'ok' ? 'ok' : w.status, hidden: w.hidden, t: Date.parse(w.created_at), likes: likes.filter(l => l.work_id === w.id).length, liked: me && likes.some(l => l.work_id === w.id && l.user_id === me.id) ? [me.id] : [] }));
  db.lessons = (ls.data || []).map(l => ({ id: l.id, title: l.title, mins: l.minutes, ic: l.icon, video: l.video_url, pts: l.points || [], hidden: l.hidden }));
  db.faq = (fq.data || []).map(f => ({ id: f.id, q: f.q, a: f.a, hidden: f.hidden }));
  db.fb = (fbk.data || []).map(f => ({ ev: f.event_id, uid: f.user_id, rating: f.rating, benefit: f.benefit, rec: f.recommend, next: f.next_topic, comment: f.comment || '', improve: f.improve || '', t: Date.parse(f.created_at) }));
  db.certs = (crt.data || []).map(c => ({ ev: c.event_id, uid: c.user_id, serial: c.serial, token: c.token, name: c.full_name }));
  db.staff = (se.data || []).map(s => { const p = Object.values(db.profiles).find(x => x.email === s.email); return { email: s.email, role: s.role, active: !!p, name: p?.name || '' } });
  loaded = true;
}

/* ---------- التواريخ ---------- */
const MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const WD = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const pd = d => { const [y, m, dd] = d.split('-').map(Number); return { y, m, d: dd } };
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const now = new Date(), TODAY = iso(now.getFullYear(), now.getMonth() + 1, now.getDate());
const wday = d => { const x = pd(d); return WD[new Date(x.y, x.m - 1, x.d).getDay()] };
const fmt = d => { if (!d) return ''; const x = pd(d); return `${x.d} ${MON[x.m - 1]}` };
const fmtY = d => { const x = pd(d); return `${x.d} ${MON[x.m - 1]} ${x.y}` };
const when = e => e.end ? `${fmt(e.start)} – ${fmt(e.end)}` : fmt(e.start);
const hm = t => { if (!t) return ''; let [h, m] = t.split(':').map(Number); const s = h >= 12 ? 'م' : 'ص'; h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')} ${s}` };
const hours = e => `${hm(e.t1)} – ${hm(e.t2)}`;
const addD = (d, n) => { const x = pd(d), t = new Date(x.y, x.m - 1, x.d + n); return iso(t.getFullYear(), t.getMonth() + 1, t.getDate()) };

const taken = id => db.stats[id]?.taken || 0;
const waiting = id => db.stats[id]?.waiting || 0;
const left = e => Math.max(0, e.seats - taken(e.id));
const myReg = id => me && db.regs.find(r => r.ev === id && r.uid === me.id && r.st !== 'cx');
const pub = () => db.events.filter(e => e.status === 'pub' && !e.hidden && (e.end || e.start) >= TODAY).sort((a, b) => a.start.localeCompare(b.start));
const evById = id => db.events.find(e => e.id === id);
const toast = (m, i = 'check') => { const t = $('#toast'); t.innerHTML = ic(i, 20) + `<span>${esc(m)}</span>`; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 3600) };
const role = () => me ? me.role : 'guest';
const first = n => esc(String(n || '').trim().split(/\s+/)[0]);
const av = n => `<span class="av" aria-hidden="true">${esc(String(n || '').trim()[0] || '؟')}</span>`;
const pct = (a, b) => b ? Math.round(a * 100 / b) : 0;
async function busy(btn, fn) { if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true') } try { return await fn() } finally { if (btn && document.contains(btn)) { btn.disabled = false; btn.removeAttribute('aria-busy') } } }

/* ---------- الملصق والبطاقات ---------- */
function poster(e, size = 'md') {
  const img = safeImg(e.img);
  return `<div class="poster t-${e.type} ${size}">${img ? `<img src="${img}" alt="ملصق ${esc(e.title)}" loading="lazy">` : `<div class="pf" aria-hidden="true"><span class="pk">${TYPES[e.type]} · مايـند سيـت</span><span class="pi">${ic(TIC[e.type])}</span><b>${esc(e.title)}</b><span class="pd"><span>${e.end ? when(e) : `${wday(e.start)} ${fmt(e.start)}`}</span><span>${esc(e.place)}</span></span></div>`}</div>`
}
function regBtn(e, cls = 'b-sm') {
  const mine = myReg(e.id), full = left(e) === 0;
  if (mine) return `<button class="btn b-line ${cls}" data-cancel="${e.id}">${mine.st === 'wait' ? 'إلغاء الانتظار' : 'إلغاء الحجز'}</button>`;
  return `<button class="btn ${full ? 'b-line' : 'b-vio'} ${cls}" data-reg="${e.id}">${full ? 'قائمة الانتظار' : 'احجز مقعدك'}</button>`
}
const myTag = e => { const m = myReg(e.id); return m ? `<span class="tag ${m.st === 'wait' ? 'w' : ''}">${ic(m.st === 'wait' ? 'wait' : 'check', 16)}${m.st === 'wait' ? 'في الانتظار' : 'محجوز لك'}</span>` : '' };
const meter = e => { const l = left(e); return `<div class="meter"><div class="bar"><i style="width:${pct(taken(e.id), e.seats)}%"></i></div><small><span class="${l < 6 ? 'low' : ''}">${l ? `متبقٍ ${l} مقعداً` : 'اكتمل العدد'}</span><span>${e.seats} مقعداً</span></small></div>` };
function evCard(e) {
  const x = pd(e.start);
  return `<article class="ev">
  <div class="evtop"><div class="day"><b>${x.d}</b><span>${MON[x.m - 1]}${e.end ? ` – ${fmt(e.end)}` : ` · ${wday(e.start)}`}</span></div><span class="tico ${e.type}" title="${TYPES[e.type]}">${ic(TIC[e.type], 26)}</span></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap"><span class="chip">${TYPES[e.type]}</span>${myTag(e)}</div>
  <h3><button class="lnk" data-evinfo="${e.id}">${esc(e.title)}</button></h3><p class="d">${esc(e.desc)}</p>
  <div class="meta"><span>${ic('time', 18)}${hours(e)}</span><span>${ic('place', 18)}${esc(e.place)}</span></div>
  ${meter(e)}<div class="evf">${regBtn(e)}</div></article>`
}
function ecCard(e) {
  return `<article class="ec">
  <button class="pwrap" data-evinfo="${e.id}" aria-label="تفاصيل ${esc(e.title)}">${poster(e)}<span class="badges"><span class="chip">${ic(TIC[e.type], 16)}${TYPES[e.type]}</span>${myTag(e)}</span></button>
  <div class="eb"><span class="when">${ic('date', 18)}${e.end ? when(e) : `${wday(e.start)} ${fmt(e.start)}`} · ${hm(e.t1)}</span>
  <h3><button class="lnk" data-evinfo="${e.id}">${esc(e.title)}</button></h3>
  <div class="meta"><span>${ic('place', 18)}${esc(e.place)}</span>${e.dur ? `<span>${ic('time', 18)}${esc(e.dur)}</span>` : ''}</div>
  ${meter(e)}<div class="evf">${regBtn(e)}</div></div></article>`
}
const wkCard = (w, showSt) => { const e = evById(w.ev); return `<button class="wk" data-work="${w.id}"><div class="thumb k-${w.kind}${w.img ? ' hasimg' : ''}">${w.img ? `<img src="${esc(w.img)}" alt="" loading="lazy">` : ic(w.kind, 56)}${showSt ? `<span class="st ${w.st === 'ok' ? 'ok' : w.st === 'pending' ? 'warn' : 'mute'}">${w.st === 'ok' ? 'منشور' : w.st === 'pending' ? 'قيد المراجعة' : 'غير مقبول'}</span>` : ''}</div>
 <div class="wb"><span class="chip" style="justify-self:start">${KINDS[w.kind]}</span><h3>${esc(w.title)}</h3><span class="from">من: ${esc(e ? e.title : '')}</span>
 <div class="by"><span>${av(w.name)}${esc(w.name)}</span><span class="likes">${ic('heart', 18)}${w.likes}</span></div></div></button>` };
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5.6v12.8a1 1 0 0 0 1.5.86l10-6.4a1 1 0 0 0 0-1.72l-10-6.4A1 1 0 0 0 8 5.6z"/></svg>';
const lsCard = l => { const done = me && me.watched.includes(l.id); return `<button class="ls" data-lesson="${l.id}"><div class="lthumb">${ytId(l.video) ? `<img class="yth" src="https://i.ytimg.com/vi/${ytId(l.video)}/hqdefault.jpg" alt="" loading="lazy">` : ''}<span class="tp">${PLAY}</span><span class="tl">${l.mins} دقائق</span>
 ${!me ? `<span class="lk">${ic('lock', 16)}بعد تسجيل الدخول</span>` : done ? `<span class="tk tag">${ic('check', 16)}شاهدته</span>` : ''}<span class="tic">${ic(l.ic || 'video', 30)}</span></div>
 <div class="lb"><h3>${esc(l.title)}</h3><span>فريق مايند سيت · درس قصير مسجّل</span></div></button>` };
const shown = () => db.works.filter(w => w.st === 'ok' && !w.hidden).sort((a, b) => b.likes - a.likes);
const ytId = u => { const m = String(u || '').match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/); return m ? m[1] : '' };
const lessons = () => db.lessons.filter(l => !l.hidden && ytId(l.video));
const faqs = () => db.faq.filter(f => !f.hidden);

/* ---------- الإعلانات ---------- */
function annList() { const ev = pub(), out = [];['w', 'p', 'c'].forEach(t => { const e = ev.find(x => x.type === t); if (e) out.push(e) }); ev.forEach(e => { if (out.length < 4 && !out.includes(e)) out.push(e) }); return out.sort((a, b) => a.start.localeCompare(b.start)) }
const ATAG = { w: 'ورشة', p: 'برنامج ممتد', c: 'معسكر تطبيقي' };
function slideHTML(e, i, n) {
  const l = left(e), tags = (e.tags || []).filter(Boolean);
  return `<article class="slide t-${e.type}" role="group" aria-roledescription="إعلان" aria-label="${i + 1} من ${n}">
  <div class="shd"><span class="akind">${ic('announce', 18)}${ATAG[e.type]}</span><h2>${esc(e.title)}</h2></div>
  <div class="sbd"><p class="ad">${esc(e.desc)}</p>
   ${tags.length ? `<div class="atags">${tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
   <div class="ameta"><span>${ic('date', 20)}${e.end ? when(e) : `${wday(e.start)} ${fmt(e.start)}`}</span><span>${ic('time', 20)}${hours(e)}</span><span>${ic('place', 20)}${esc(e.place)}</span><span>${ic('seats', 20)}${l ? `${l} مقعداً متاحاً` : 'اكتمل العدد'}</span></div>
   <div class="actas">${myReg(e.id) ? `<a class="btn b-cta" href="#mine">${ic('ticket', 20)}محجوز لك</a>` : `<button class="btn b-cta" data-reg="${e.id}">${ic('ticket', 20)}احجز مقعدك</button>`}<button class="btn b-line" data-evinfo="${e.id}">التفاصيل</button></div></div>
  <div class="sposter">${poster(e, 'lg')}</div></article>`
}
let ci = 0, ctimer = null, cpause = false;
function setSlide(i) { const s = $$('.slide'); if (!s.length || !$('#slides')) return; ci = (i + s.length) % s.length; $('#slides').style.transform = `translateX(${ci * 100}%)`; s.forEach((el, k) => { el.inert = k !== ci; el.setAttribute('aria-hidden', k !== ci) }); $$('.dots button').forEach((b, k) => b.setAttribute('aria-current', k === ci)); const c = $('#ccount'); if (c) c.textContent = `${ci + 1} من ${s.length}` }
function startCar() { clearInterval(ctimer); if (reduce || $$('.slide').length < 2) return; ctimer = setInterval(() => { if (!cpause && !document.hidden && $('#car')) setSlide(ci + 1) }, 7000) }
function wireCar() { const c = $('#car'); if (!c) return; setSlide(Math.min(ci, $$('.slide').length - 1)); startCar(); c.onmouseenter = () => cpause = true; c.onmouseleave = () => cpause = false; c.addEventListener('focusin', () => cpause = true); c.addEventListener('focusout', () => cpause = false); let x0 = null; c.onpointerdown = e => { x0 = e.clientX }; c.onpointerup = e => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 50) { setSlide(ci + (dx > 0 ? 1 : -1)); startCar() } } }

/* ---------- الصفحة الرئيسية ---------- */
let filt = 'all';
const FILTERS = [['all', 'الكل'], ['w', 'ورش'], ['p', 'برامج ممتدة'], ['c', 'معسكرات']];
const filterBtns = () => FILTERS.map(([k, t]) => `<button class="fb" data-f="${k}" aria-pressed="${filt === k}">${t}</button>`).join('');
const journeyCards = () => pub().filter(e => filt === 'all' || e.type === filt).map(evCard).join('') || '<p class="mute">لا توجد فعاليات من هذا النوع حالياً.</p>';
function hiStrip() {
  if (role() !== 'visitor') return ''; const nx = db.regs.filter(r => r.uid === me.id && r.st !== 'cx').map(r => evById(r.ev)).filter(e => e && (e.end || e.start) >= TODAY).sort((a, b) => a.start.localeCompare(b.start))[0];
  return `<div class="hi"><div class="wrap"><p>${av(me.name)}<b>أهلاً ${first(me.name)}</b>${nx ? `<span class="mute">موعدك القادم: ${esc(nx.title)}، ${wday(nx.start)} ${fmt(nx.start)}، ${hm(nx.t1)}</span>` : '<span class="mute">لم تحجز فعالية قادمة بعد.</span>'}</p>
 <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn b-line b-sm" data-drawer>${ic('agenda', 18)}أجندتي</button><a class="btn b-vio b-sm" href="#mine">${ic('ticket', 18)}فعالياتي</a></div></div></div>`
}
const shead = (k, extra = '') => `<div class="shead"><div><h2>${esc(sec(k).title)}</h2>${sec(k).sub ? `<p class="mute">${esc(sec(k).sub)}</p>` : ''}</div>${extra}</div>`;
function vLanding() {
  const an = annList(), w = shown(), ls = lessons(); let o = hiStrip();
  if (on('announce')) o += `<section class="ann" id="announce" aria-label="${esc(sec('announce').title)}"><div class="wrap">
  ${an.length ? `<div class="car" id="car" aria-roledescription="شريط إعلانات"><div class="slides" id="slides" aria-live="off">${an.map((e, i) => slideHTML(e, i, an.length)).join('')}</div></div>
  ${an.length > 1 ? `<div class="cctl"><div class="dots" role="group" aria-label="اختر إعلاناً">${an.map((e, i) => `<button data-slide="${i}" aria-label="الإعلان ${i + 1}: ${esc(e.title)}"></button>`).join('')}</div>
  <div class="arrs"><button class="rb fl" data-next="-1" aria-label="الإعلان السابق">${ic('arrow', 20)}</button><span id="ccount"></span><button class="rb" data-next="1" aria-label="الإعلان التالي">${ic('arrow', 20)}</button></div></div>` : ''}`
      : `<div class="car"><div class="slide t-c"><div class="shd"><span class="akind">${ic('announce', 18)}قريباً</span><h2>تُعلن الفعاليات القادمة هنا</h2></div></div></div>`}
 </div></section>`;
  if (on('journey')) o += `<section class="band" id="journey"><div class="wrap">
  ${shead('journey', `<div class="navs"><button class="rb fl" data-scroll="1" aria-label="السابق">${ic('arrow', 20)}</button><button class="rb" data-scroll="-1" aria-label="التالي">${ic('arrow', 20)}</button></div>`)}
  <div class="filters" style="margin-bottom:18px">${filterBtns()}</div>
  <div class="track" id="track">${journeyCards()}</div>
  <a class="btn b-line" href="#events">${ic('date', 20)}كل الفعاليات بالترتيب</a>
 </div></section>`;
  if (on('showcase') && w.length) o += `<section class="band" id="showcase" style="background:var(--card);border-block:1px solid var(--line)"><div class="wrap">
  ${shead('showcase', `<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn b-vio" data-submit>${ic('upload', 20)}اعرض عملك</button><a class="btn b-line" href="#works">كل الأعمال</a></div>`)}</div>
 ${w.length >= 4 ? `<div class="mq" aria-label="${esc(sec('showcase').title)}"><div class="mq-in">${w.map(x => wkCard(x)).join('')}${w.map(x => wkCard(x).replace('<button class="wk"', '<button class="wk" tabindex="-1" aria-hidden="true"')).join('')}</div></div>` : `<div class="wrap"><div class="grid">${w.map(x => wkCard(x)).join('')}</div></div>`}</section>`;
  if (on('free') && ls.length) o += `<section class="band" id="free"><div class="wrap">
  ${shead('free', `<a class="btn b-line" href="#lessons">كل الدروس</a>`)}
  <div class="lgrid">${ls.slice(0, 6).map(lsCard).join('')}</div>${me ? '' : '<p class="note">الدروس تُفتح بعد تسجيل الدخول.</p>'}
 </div></section>`;
  return o + footer()
}
const footer = () => `<footer class="dk foot"><div class="wrap fgrid">
 <div class="fbrand"><img class="flogo" src="/assets/logo-dark.svg" alt="مايند سيت" width="92" height="50"><p class="mute">${esc(db.site.foot.l1)}</p></div>
 <div class="fmeta mute"><p>${esc(db.site.foot.l2)}</p><p>${on('faq') ? `<a href="#faq">${esc(sec('faq').title)}</a> · ` : ''}<a href="#privacy">سياسة الخصوصية</a></p>${me ? '' : '<button class="btn b-line b-sm" data-open="in">دخول فريق المبادرة</button>'}</div></div></footer>`;
const vFaq = () => { const fq = faqs(); return `<div class="wrap page faq" style="max-width:760px"><div class="ph"><div><h1>${esc(sec('faq').title)}</h1>${sec('faq').sub ? `<p class="mute">${esc(sec('faq').sub)}</p>` : ''}</div></div>
 ${fq.length ? fq.map(f => `<details class="qa"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('') : '<p class="mute">لا توجد أسئلة بعد.</p>'}</div>${footer()}` };
const vPrivacy = () => `<div class="wrap page" style="max-width:760px"><div class="ph"><div><h1>سياسة الخصوصية</h1></div></div><div style="display:grid;gap:14px">
 <p><b>ما نجمعه:</b> الاسم، والبريد الإلكتروني، ورقم الهاتف، ومن أين أنت، وحجوزاتك وحضورك، والأعمال التي ترسلها.</p>
 <p><b>لماذا:</b> لتنظيم الفعاليات، وتأكيد مقعدك، والتواصل معك بشأن الفعاليات التي سجّلت فيها، وإعداد تقارير المبادرة دون أسماء.</p>
 <p><b>من يطّلع عليها:</b> فريق المبادرة فقط. لا نبيع بياناتك ولا نشاركها مع أي جهة. الأعمال التي توافق على نشرها تظهر مع اسمك للزوار.</p>
 <p><b>حقوقك:</b> يمكنك تعديل بياناتك من «حسابي»، أو طلب حذف حسابك بمراسلة فريق المبادرة.</p>
 <p class="mute">نلتزم بقانون حماية البيانات الشخصية في سلطنة عُمان (المرسوم السلطاني 6/2022).</p></div></div>${footer()}`;

/* ---------- الصفحات الثانوية ---------- */
let q = '';
function eventsList() {
  const ev = pub().filter(e => (filt === 'all' || e.type === filt) && (!q || (e.title + e.desc + e.place).includes(q)));
  if (!ev.length) return `<div class="empty">${ic('search', 40)}<p>${db.events.length ? 'لا توجد فعاليات تطابق بحثك.' : 'تُعلن الفعاليات القادمة هنا قريباً.'}</p></div>`;
  const g = {}; ev.forEach(e => { const x = pd(e.start), k = `${MON[x.m - 1]} ${x.y}`; (g[k] = g[k] || []).push(e) });
  return Object.entries(g).map(([k, list]) => `<div class="mgrp"><h2>${k}</h2><div class="egrid">${list.map(ecCard).join('')}</div></div>`).join('')
}
const vEvents = () => `<div class="wrap page"><div class="ph"><div><h1>الفعاليات</h1><p class="mute">كل الورش والبرامج والمعسكرات القادمة، مرتبة حسب التاريخ.</p></div></div>
 <div class="tools"><div class="srch">${ic('search', 20)}<input type="search" id="q" placeholder="ابحث باسم الفعالية أو المكان" value="${esc(q)}" aria-label="بحث"></div><div class="filters">${filterBtns()}</div></div>
 <div id="elist">${eventsList()}</div></div>${footer()}`;
const isToday = e => { if (!(e.start <= TODAY && (e.end || e.start) >= TODAY)) return false; const [h, m] = e.t2.split(':').map(Number), n = new Date(); return n.getHours() * 60 + n.getMinutes() >= h * 60 + m - 45 };
const myCert = id => me && db.certs.find(c => c.ev === id && c.uid === me.id);
const myFb = id => me && db.fb.find(f => f.ev === id && f.uid === me.id);
function ticket(r, e) {
  const x = pd(e.start), past = (e.end || e.start) < TODAY;
  return `<article class="ticket"><div class="tdate"><b>${x.d}</b><span>${MON[x.m - 1]} ${x.y}</span><span>${wday(e.start)}</span></div>
 <div class="tb"><div class="row1"><span class="chip">${TYPES[e.type]}</span>${past ? (r.att ? `<span class="st ok">حضرت</span>` : `<span class="st mute">انتهت</span>`) : r.st === 'wait' ? '<span class="st warn">في قائمة الانتظار</span>' : '<span class="st ok">مقعدك مؤكد</span>'}</div>
  <h3 style="font-size:21px">${esc(e.title)}</h3>
  <div class="tm"><span>${ic('date', 19)}${e.end ? when(e) : fmtY(e.start)}</span><span>${ic('time', 19)}${hours(e)}</span><span>${ic('place', 19)}${esc(e.place)}</span></div>
  <details><summary>تفاصيل الفعالية</summary><p style="margin-top:8px">${esc(e.desc)}</p><dl>${e.dur ? `<dt>المدة</dt><dd>${esc(e.dur)}</dd>` : ''}${e.note ? `<dt>الأيام</dt><dd>${esc(e.note)}</dd>` : ''}<dt>التوقيت</dt><dd>${hours(e)}</dd><dt>المكان</dt><dd>${esc(e.place)}</dd></dl></details>
  <div class="tact">${!r.att && isToday(e) ? (/اونلاين|أونلاين|online|زوم|zoom|meet/i.test(e.place || '') ? `<button class="btn b-lime b-sm" data-onci="${e.id}">${ic('attendance', 18)}سجّل حضورك وقيّم</button>` : `<button class="btn b-lime b-sm" data-scan>${ic('attendance', 18)}سجّل حضورك</button>`) : ''}${r.att && !myFb(e.id) ? `<button class="btn b-lime b-sm" data-fb="${e.id}">${ic('star', 18)}قيّم واستلم شهادتك</button>` : ''}${myCert(e.id) ? `<a class="btn b-lime b-sm" href="#cert/${myCert(e.id).token}">${ic('certificate', 18)}شهادتي</a>` : ''}${r.att ? `<button class="btn b-vio b-sm" data-submit="${e.id}">${ic('upload', 18)}اعرض عملك</button>` : ''}${past ? '' : `<button class="btn b-line b-sm" data-ics="${e.id}">${ic('calendar_add', 18)}أضف إلى تقويمك</button>${r.att ? '' : `<button class="btn b-line b-sm" data-cancel="${e.id}">إلغاء الحجز</button>`}`}</div></div></article>`
}
function vMine() {
  const rs = db.regs.filter(r => r.uid === me.id && r.st !== 'cx').map(r => ({ r, e: evById(r.ev) })).filter(x => x.e).sort((a, b) => a.e.start.localeCompare(b.e.start));
  const up = rs.filter(x => (x.e.end || x.e.start) >= TODAY), past = rs.filter(x => (x.e.end || x.e.start) < TODAY).reverse();
  return `<div class="wrap page"><div class="ph"><div><h1>فعالياتي</h1><p class="mute">كل ما حجزته، بالتاريخ والتوقيت والتفاصيل.</p></div><div class="tact" style="margin:0"><button class="btn b-lime" data-scan>${ic('attendance', 20)}امسح رمز الحضور</button><button class="btn b-line" data-drawer>${ic('agenda', 20)}أجندتي</button></div></div>
 ${up.length ? `<div style="display:grid;gap:16px">${up.map(({ r, e }) => ticket(r, e)).join('')}</div>` : `<div class="empty">${ic('ticket', 40)}<p>لا توجد حجوزات قادمة.</p><a class="btn b-vio" href="#events">تصفّح الفعاليات</a></div>`}
 ${past.length ? `<div class="mgrp"><h2>فعاليات سابقة</h2><div style="display:grid;gap:16px">${past.map(({ r, e }) => ticket(r, e)).join('')}</div></div>` : ''}</div>`
}
let wtab = 'all';
function vWorks() {
  const mineW = me && me.role === 'visitor' ? db.works.filter(w => w.uid === me.id).sort((a, b) => b.t - a.t) : []; const list = wtab === 'mine' ? mineW : shown();
  return `<div class="wrap page"><div class="ph"><div><h1>${esc(sec('showcase').title)}</h1><p class="mute">${esc(sec('showcase').sub)}</p></div><button class="btn b-vio" data-submit>${ic('upload', 20)}اعرض عملك</button></div>
 ${me && me.role === 'visitor' ? `<div class="seg3" role="group" style="margin-bottom:22px"><button data-wtab="all" aria-pressed="${wtab === 'all'}">كل الأعمال</button><button data-wtab="mine" aria-pressed="${wtab === 'mine'}">أعمالي (${mineW.length})</button></div>` : ''}
 ${list.length ? `<div class="grid">${list.map(w => wkCard(w, wtab === 'mine')).join('')}</div>` : `<div class="empty">${ic('showcase', 40)}<p>${wtab === 'mine' ? 'لم ترسل أي عمل بعد. شارك مشروعك أو ما أنجزته بأدوات الذكاء الاصطناعي.' : 'لا توجد أعمال منشورة بعد.'}</p></div>`}
 </div>${footer()}`
}
function vLessons() {
  const L = lessons(), n = me ? me.watched.filter(id => L.some(l => l.id === id)).length : 0;
  return `<div class="wrap page"><div class="ph"><div><h1>${esc(sec('free').title)}</h1><p class="mute">${me ? `شاهدت ${n} من ${L.length} دروس.` : 'سجّل دخولك لمشاهدة الدروس.'}</p></div>${me ? '' : `<button class="btn b-lime" data-open="in">${ic('login', 20)}تسجيل الدخول</button>`}</div>
 ${me ? `<div class="bar" style="margin-bottom:24px;max-width:420px"><i style="width:${pct(n, L.length)}%"></i></div>` : ''}
 <div class="lgrid">${L.map(lsCard).join('')}</div></div>${footer()}`
}
function vProfile() {
  const u = me, vis = u.role === 'visitor'; return `<div class="${vis ? 'wrap page' : ''}"><div class="${vis ? 'ph' : 'ahead'}"><${vis ? 'h1' : 'h2'}>حسابي</${vis ? 'h1' : 'h2'}></div><div style="max-width:560px">
 <form class="f panel" id="fPro" style="padding:26px">
  <label>الاسم الكامل<input name="name" value="${esc(u.name)}" required></label>
  <label>البريد الإلكتروني<input value="${esc(u.email)}" dir="ltr" disabled></label>
  ${vis ? `<div class="row"><label>رقم الهاتف<input name="phone" value="${esc(u.phone || '')}" inputmode="tel" dir="ltr"></label><label>من أين أنت؟<input name="from" value="${esc(u.from || '')}"></label></div>` : `<p class="mute">الدور: ${u.role === 'admin' ? 'إداري' : 'مدير'}</p>`}
  <button class="btn b-vio" type="submit">حفظ التغييرات</button></form>
 <div style="display:grid;gap:10px;margin-top:16px"><button class="btn b-line" data-out>${ic('logout', 20)}تسجيل الخروج</button></div></div></div>`
}

/* ---------- الأجندة ---------- */
let agY = now.getFullYear(), agM = now.getMonth() + 1, agSel = null;
function agItems() {
  const out = [], mine = new Set(me ? db.regs.filter(r => r.uid === me.id && r.st !== 'cx').map(r => r.ev) : []);
  db.events.filter(e => (e.status === 'pub' && !e.hidden) || mine.has(e.id)).forEach(e => {
    const m = mine.has(e.id);
    if (e.end) { const days = Math.round((new Date(e.end) - new Date(e.start)) / 864e5); if (days <= 7) { for (let i = 0; i <= days; i++)out.push({ d: addD(e.start, i), e, m, k: i ? 'يوم ' + (i + 1) : 'البداية' }) } else { out.push({ d: e.start, e, m, k: 'البداية' }, { d: e.end, e, m, k: 'النهاية' }) } }
    else out.push({ d: e.start, e, m, k: '' });
    if (e.dl && !m && e.dl >= TODAY && e.status === 'pub') out.push({ d: e.dl, e, dl: true, k: 'آخر يوم للتسجيل' })
  });
  return out.sort((a, b) => a.d.localeCompare(b.d))
}
function agendaHTML() {
  const items = agItems(), pre = iso(agY, agM, 1).slice(0, 7), inM = items.filter(i => i.d.startsWith(pre));
  const f0 = new Date(agY, agM - 1, 1).getDay(), days = new Date(agY, agM, 0).getDate(); let cells = '';
  for (let i = 0; i < f0; i++)cells += '<span></span>';
  for (let d = 1; d <= days; d++) { const k = iso(agY, agM, d), its = inM.filter(i => i.d === k); const c = [its.some(i => i.m) ? 'mine' : '', its.some(i => !i.m && !i.dl) ? 'ev' : '', its.some(i => i.dl) ? 'dl' : '', k === TODAY ? 'today' : ''].join(' '); cells += `<button class="cd ${c}" data-day="${k}" aria-pressed="${agSel === k}" aria-label="${d} ${MON[agM - 1]}${its.length ? `، ${its.length} موعد` : ''}">${d}</button>` }
  const list = agSel ? inM.filter(i => i.d === agSel) : inM; const next = items.find(i => i.d >= TODAY && i.d.slice(0, 7) > pre);
  return `<div class="agb"><div class="agh"><button class="rb fl" data-agm="-1" aria-label="الشهر السابق">${ic('arrow', 18)}</button><h3 id="agT">${ic('agenda', 20)}${MON[agM - 1]} ${agY}</h3><button class="rb" data-agm="1" aria-label="الشهر التالي">${ic('arrow', 18)}</button></div>
 <div class="cal">${['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'].map(x => `<span class="wd">${x}</span>`).join('')}${cells}</div>
 <div class="leg"><span><i style="background:var(--lime)"></i>حجوزاتي</span><span><i style="background:var(--vio)"></i>فعالية</span><span><i style="box-shadow:inset 0 0 0 1.5px var(--warn)"></i>آخر يوم للتسجيل</span></div></div>
 <div class="agl" id="agl">${list.length ? list.map(i => `<button class="agi ${i.m ? 'm' : i.dl ? 'd' : ''}" data-evinfo="${i.e.id}"><span class="n">${pd(i.d).d}<small>${wday(i.d)}</small></span><span><b>${i.dl ? 'آخر يوم للتسجيل: ' : ''}${esc(i.e.title)}</b><span>${i.dl ? 'سجّل قبل نهاية اليوم' : `${TYPES[i.e.type]}${i.k ? ' · ' + i.k : ''} · ${hours(i.e)} · ${esc(i.e.place)}`}${i.m ? ' · محجوز لك' : ''}</span></span></button>`).join('')
      : `<div class="agi" style="cursor:default;grid-template-columns:1fr"><span><b>${agSel ? 'لا مواعيد في هذا اليوم.' : 'لا مواعيد في هذا الشهر.'}</b>${next && !agSel ? `<span>أقرب موعد: ${esc(next.e.title)}، ${fmtY(next.d)}</span>` : ''}</span></div>${next && !agSel ? `<button class="btn b-vio b-sm" data-agjump="${next.d}">انتقل إلى ${MON[pd(next.d).m - 1]} ${pd(next.d).y}</button>` : ''}`}</div>`
}
function drawerHTML() {
  const r = role(); const L = (h, t, i, extra = '') => `<a href="#${h}" ${cur === h ? 'aria-current="page"' : ''}>${ic(i, 22)}${t}${extra}</a>`;
  if (r === 'guest') return `<div class="dtop"><img class="dlogo" src="/assets/logo-light.svg" alt="مايند سيت" width="72" height="42"><button class="x" data-x aria-label="إغلاق القائمة">${ic('close', 20)}</button></div>
  <nav class="dlinks">${L('home', 'الرئيسية', 'home')}${L('events', 'الفعاليات', 'date')}${on('showcase') ? L('works', esc(sec('showcase').title), 'showcase') : ''}${on('free') ? L('lessons', esc(sec('free').title), 'video') : ''}${on('faq') ? L('faq', esc(sec('faq').title), 'faq') : ''}</nav>
  <div class="agb" style="display:grid;gap:10px">${ic('agenda', 28)}<b>أجندتك الشهرية</b><p class="mute" style="font-size:14px">سجّل دخولك لترى مواعيدك والفعاليات القادمة في تقويم شهري.</p><button class="btn b-lime" data-open="in">${ic('login', 20)}تسجيل الدخول</button></div>`;
  const n = db.works.filter(w => w.uid === me.id).length, up = db.regs.filter(x => x.uid === me.id && x.st !== 'cx' && (evById(x.ev)?.start || '') >= TODAY).length;
  return `<div class="dtop"><div class="dwho">${av(me.name)}<div><b>${esc(me.name)}</b><small>${me.from ? `من ${esc(me.from)}` : 'حساب زائر'}</small></div></div><button class="x" data-x aria-label="إغلاق القائمة">${ic('close', 20)}</button></div>
  <div><h2 style="font-size:20px;margin-bottom:10px">أجندتي</h2><div id="agenda">${agendaHTML()}</div></div>
  <nav class="dlinks">${L('home', 'الرئيسية', 'home')}${L('events', 'الفعاليات', 'date')}${L('mine', 'فعالياتي', 'ticket', up ? `<small>${up}</small>` : '')}${on('showcase') ? L('works', esc(sec('showcase').title), 'showcase', n ? `<small>${n}</small>` : '') : ''}${on('free') ? L('lessons', esc(sec('free').title), 'video') : ''}${on('faq') ? L('faq', esc(sec('faq').title), 'faq') : ''}${L('profile', 'حسابي', 'user')}<button data-out>${ic('logout', 22)}تسجيل الخروج</button></nav>`
}
let lastFocus = null;
function openDrawer() { lastFocus = document.activeElement; agSel = null; agY = now.getFullYear(); agM = now.getMonth() + 1; $('#dpan').innerHTML = drawerHTML(); $('#drw').classList.add('on'); $('#drw').setAttribute('aria-hidden', 'false'); setTimeout(() => $('#dpan .x').focus(), 30) }
function closeDrawer() { if (!$('#drw').classList.contains('on')) return; $('#drw').classList.remove('on'); $('#drw').setAttribute('aria-hidden', 'true'); if (lastFocus && document.contains(lastFocus)) lastFocus.focus() }
const reAgenda = () => { const a = $('#agenda'); if (a) a.innerHTML = agendaHTML() };

/* ---------- النوافذ ---------- */
const xBtn = `<button class="x" data-x aria-label="إغلاق">${ic('close', 20)}</button>`;
function openInfo(html) { if (!$('#info').classList.contains('on')) lastFocus = document.activeElement; $('#infoBody').innerHTML = html; $('#info').classList.add('on'); setTimeout(() => { const f = $('#infoBody input,#infoBody textarea') || $('#infoBody .x'); f && f.focus() }, 30) }
function evInfo(id) {
  const e = evById(id); if (!e) return; const l = left(e), past = (e.end || e.start) < TODAY, tags = (e.tags || []).filter(Boolean);
  openInfo(`<div style="display:grid;grid-template-columns:minmax(0,170px) minmax(0,1fr);gap:20px;align-items:start" class="evhead"><div>${poster(e, 'sm')}</div><div><div class="dh"><span class="chip">${ic(TIC[e.type], 16)}${TYPES[e.type]}</span>${xBtn}</div><h3 id="infoT" style="font-size:clamp(22px,3vw,30px);margin:12px 0 8px">${esc(e.title)}</h3><p class="mute">${esc(e.desc)}</p>
 ${tags.length ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px">${tags.map(t => `<span class="chip">${esc(t)}</span>`).join('')}</div>` : ''}</div></div>
 <div class="ticket" style="grid-template-columns:minmax(0,1fr);margin-top:18px"><div class="tb"><dl style="margin:0"><dt>التاريخ</dt><dd>${e.end ? `${fmtY(e.start)} – ${fmtY(e.end)}` : `${wday(e.start)} ${fmtY(e.start)}`}</dd>${e.note ? `<dt>الأيام</dt><dd>${esc(e.note)}</dd>` : ''}<dt>التوقيت</dt><dd>${hours(e)}</dd><dt>المكان</dt><dd>${esc(e.place)}</dd>${e.dur ? `<dt>المدة</dt><dd>${esc(e.dur)}</dd>` : ''}${e.dl ? `<dt>آخر موعد للتسجيل</dt><dd>${fmtY(e.dl)}</dd>` : ''}<dt>المقاعد</dt><dd>${l ? `متبقٍ ${l} من ${e.seats}` : 'اكتمل العدد، يمكنك الانضمام لقائمة الانتظار'}</dd></dl></div></div>
 <div class="tact" style="margin-top:20px">${past || e.status !== 'pub' ? '<span class="st mute">التسجيل مغلق</span>' : regBtn(e, '')}${myReg(e.id) && !past ? `<button class="btn b-line" data-ics="${e.id}">${ic('calendar_add', 20)}أضف إلى تقويمك</button>` : ''}</div>`)
}
let lsTrack = null;
function lessonInfo(id) {
  const l = db.lessons.find(x => x.id === id); if (!l) return; const done = me.watched.includes(id), y = ytId(l.video);
  openInfo(`<div class="dh"><span class="chip">${ic('video', 16)}درس قصير · ${l.mins} دقائق</span>${xBtn}</div><h3 id="infoT" style="font-size:clamp(22px,3vw,30px);margin-top:14px">${esc(l.title)}</h3>
 <div class="player">${y ? `<iframe id="ytF" src="https://www.youtube-nocookie.com/embed/${y}?enablejsapi=1&rel=0&playsinline=1&modestbranding=1&origin=${encodeURIComponent(location.origin)}" title="${esc(l.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>` : `<div style="display:grid;gap:10px;justify-items:center">${ic('video', 56)}<b style="color:#fff">الفيديو قيد التجهيز</b></div>`}</div>
 ${(l.pts || []).length ? `<h4 style="margin:0 0 8px;font-size:17px">أهم ما في الدرس</h4><ol style="margin:0;padding-inline-start:20px;display:grid;gap:6px">${l.pts.map(p => `<li>${esc(p)}</li>`).join('')}</ol>` : ''}
 <div class="tact" style="margin-top:22px" id="lsAct">${done ? `<span class="tag">${ic('check', 16)}شاهدت هذا الدرس</span>` : `<button class="btn b-vio" id="lsDone" data-watched="${l.id}" disabled>${ic('check', 20)}<span>أكمل مشاهدة الفيديو</span></button><span class="mute" id="lsPct" style="font-size:14px"></span>`}</div>`);
  if (!done && y) trackLesson(l)
}
// يُحسب الدرس منتهياً بعد مشاهدة 90% من مدته فعلياً (لا يُحتسب التقديم السريع)
function trackLesson(l) {
  const f = $('#ytF'); if (!f) return;
  const t = lsTrack = { id: l.id, seen: 0, last: null, dur: 0, ok: false, heard: false };
  const ping = () => { try { f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*') } catch (e) { } };
  f.addEventListener('load', () => { ping(); setTimeout(ping, 800) });
  const unlock = () => { if (t.ok || lsTrack !== t) return; t.ok = true; const b = $('#lsDone'); if (b) { b.disabled = false; b.querySelector('span').textContent = 'أنهيت الدرس' } const p = $('#lsPct'); if (p) p.textContent = 'أحسنت! أكملت مشاهدة الفيديو' };
  const onMsg = ev => {
    if (lsTrack !== t || !$('#info').classList.contains('on')) return removeEventListener('message', onMsg);
    if (!/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(ev.origin) || ev.source !== f.contentWindow) return;
    let d; try { d = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data } catch (e) { return }
    const i = d && d.info; if (!i) return; t.heard = true;
    if (i.duration) t.dur = i.duration;
    if (typeof i.currentTime === 'number') { const c = i.currentTime; if (t.last !== null && c > t.last && c - t.last <= 3) t.seen += c - t.last; t.last = c }
    if (t.dur) { const pc = Math.min(100, Math.round(t.seen / t.dur * 100)), p = $('#lsPct'); if (p && !t.ok) p.textContent = `شاهدت ${pc}%`; if (t.seen >= t.dur * .9) unlock() }
  };
  addEventListener('message', onMsg)
}
function workInfo(id) {
  const w = db.works.find(x => x.id === id); if (!w) return; const e = evById(w.ev), liked = me && w.liked.includes(me.id), lk = safeUrl(w.link);
  openInfo(`<div class="thumb k-${w.kind}${w.img ? ' hasimg' : ''}" style="height:${w.img ? 'auto' : '180px'};border-radius:20px;margin:-6px -6px 0">${w.img ? `<img src="${esc(w.img)}" alt="صورة العمل: ${esc(w.title)}" style="max-height:60vh">` : ic(w.kind, 64)}</div><div class="dh" style="margin-top:18px"><span class="chip">${KINDS[w.kind]}</span>${xBtn}</div>
 <h3 id="infoT" style="font-size:clamp(22px,3vw,30px);margin:12px 0 8px">${esc(w.title)}</h3>${e ? `<p class="mute" style="font-size:14px">من: ${esc(e.title)}</p>` : ''}<p style="margin-top:12px">${esc(w.desc)}</p>
 <div class="by" style="margin-top:18px"><span>${av(w.name)}<b>${esc(w.name)}</b></span>${w.st === 'ok' ? `<button class="btn b-line b-sm" data-like="${w.id}" aria-pressed="${!!liked}">${ic('heart', 18)}${liked ? 'أعجبك' : 'إعجاب'} · ${w.likes}</button>` : `<span class="st warn">قيد المراجعة</span>`}</div>
 <div class="tact" style="margin-top:18px">${lk ? `<a class="btn b-vio" href="${esc(lk)}" target="_blank" rel="noopener">${ic('link', 20)}افتح العمل</a>` : ''}${me && w.uid === me.id ? `<button class="btn b-line b-danger" data-wkdel="${w.id}">${ic('trash', 20)}حذف العمل</button>` : ''}</div>`)
}
function openSubmit(evId) {
  const mine = db.regs.filter(r => r.uid === me.id && r.st !== 'cx').map(r => evById(r.ev)).filter(Boolean);
  const evs = [...mine, ...db.events.filter(e => (e.status === 'pub' || e.status === 'closed') && !mine.includes(e))];
  lastFocus = document.activeElement; $('#fWk').reset(); $('#eWk').textContent = ''; wkImg = ''; pvWk(); $('#wkEv').innerHTML = `<option value="">عمل مستقل (غير مرتبط بفعالية)</option>` + evs.map(e => `<option value="${e.id}" ${e.id === evId ? 'selected' : ''}>${esc(e.title)}</option>`).join(''); $('#wkd').classList.add('on'); setTimeout(() => $('#fWk select').focus(), 30)
}
const closeDlgs = () => { stopScan(); const open = $$('.dlg.on'); open.forEach(d => d.classList.remove('on')); if (open.length && !$('#auth').classList.contains('on')) pending = null; if (open.length && lastFocus && document.contains(lastFocus)) lastFocus.focus() };

/* ---------- نموذج الفعالية ---------- */
let evImg = '', evImgDirty = false;
const pvImg = () => { $('#evPv').innerHTML = evImg ? `<img src="${evImg}" alt="معاينة الملصق">` : `<span class="mute" style="font-size:12px;text-align:center;padding:6px">بدون صورة</span>`; $('#evImgX').hidden = !evImg };
function openEv(id) {
  const e = id ? evById(id) : null, f = $('#fEv'); lastFocus = document.activeElement; f.reset(); $('#eEv').textContent = '';
  f.id.value = e ? e.id : ''; evImg = e && safeImg(e.img) || ''; evImgDirty = false; pvImg();
  fillTimes(f.t1, e ? e.t1 : '17:00'); fillTimes(f.t2, e ? e.t2 : '19:00');
  if (e) { ['title', 'type', 'place', 'start', 'end', 'dl', 'seats', 'dur', 'note', 'desc'].forEach(k => { f[k].value = e[k] ?? '' }); f.tags.value = (e.tags || []).join('، ') }
  $('#evT').textContent = e ? 'تعديل الفعالية' : 'فعالية جديدة'; $('#evSubmit').textContent = e ? 'حفظ التعديلات' : me.role === 'manager' ? 'نشر الفعالية' : 'حفظ وإرسال للاعتماد';
  $('#evd').classList.add('on'); setTimeout(() => f.title.focus(), 60)
}
const TIMES = (() => { const o = []; for (let m = 6 * 60; m <= 23 * 60 + 30; m += 30) o.push(`${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`); return o })();
function fillTimes(sel, val) { const list = TIMES.includes(val) || !val ? TIMES : [...TIMES, val].sort(); sel.innerHTML = list.map(t => `<option value="${t}">${hm(t).replace(' ص', ' صباحاً').replace(' م', ' مساءً')}</option>`).join(''); sel.value = val || '17:00' }
function readImg(file) { return new Promise((res, rej) => { if (!file || !/^image\//.test(file.type)) return rej('type'); const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => { const s = Math.min(1, 1080 / im.width, 1350 / im.height), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); let q = .86, d = c.toDataURL('image/jpeg', q); while (d.length > 1400000 && q > .5) { q -= .08; d = c.toDataURL('image/jpeg', q) } res(d) }; im.onerror = () => rej('img'); im.src = r.result }; r.onerror = () => rej('read'); r.readAsDataURL(file) }) }
function dataBlob(dataUrl) { const [h, b] = dataUrl.split(','), bin = atob(b), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: h.slice(5, h.indexOf(';')) }) }
let wkImg = '';
const pvWk = () => { $('#wkPv').innerHTML = wkImg ? `<img src="${wkImg}" alt="معاينة صورة العمل">` : `<span class="mute" style="font-size:12px;text-align:center;padding:6px">بدون صورة</span>`; $('#wkImgX').hidden = !wkImg };
async function uploadWorkImg(dataUrl) {
  const path = `${me.id}/${crypto.randomUUID()}.jpg`;
  const { error } = await sb.storage.from('works').upload(path, dataBlob(dataUrl), { contentType: 'image/jpeg', cacheControl: '31536000' });
  if (error) throw error;
  return sb.storage.from('works').getPublicUrl(path).data.publicUrl
}
async function uploadPoster(dataUrl) {
  const blob = dataBlob(dataUrl), path = `${crypto.randomUUID()}.jpg`;
  const { error } = await sb.storage.from('posters').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
  if (error) throw error;
  return sb.storage.from('posters').getPublicUrl(path).data.publicUrl
}

/* ---------- لوحات الإدارة ---------- */
const appWrap = (view, body) => `<div class="app"><aside class="side"><p class="lbl">${me.role === 'admin' ? 'الإدارة' : 'المدير'}</p>${MENUS[me.role].map(([h, l, i]) => `<a href="#${h}" ${h === view ? 'aria-current="page"' : ''}>${ic(i, 22)}${l}${h === 'wreview' && pendW() ? `<small>${pendW()}</small>` : h === 'approvals' && pendE() ? `<small>${pendE()}</small>` : ''}</a>`).join('')}<a href="#home" style="margin-top:auto">${ic('home', 22)}عرض الموقع</a></aside><div class="main">${body}</div></div>`;
const pendW = () => db.works.filter(w => w.st === 'pending').length, pendE = () => db.events.filter(e => e.status === 'pending').length;
const ST = { pub: ['منشورة', 'ok'], pending: ['بانتظار الاعتماد', 'warn'], rej: ['مرفوضة', 'warn'], closed: ['مغلقة', 'mute'] };
function vAEvents() {
  const ev = [...db.events].sort((a, b) => b.start.localeCompare(a.start));
  return `<div class="ahead"><div><h2>الفعاليات</h2><p class="mute" style="margin-top:6px">${me.role === 'manager' ? 'الفعالية التي ينشئها المدير تُنشر مباشرة.' : 'أنشئ فعالية مع ملصقها، وتظهر للزوار بعد اعتماد المدير.'}</p></div><button class="btn b-lime" data-evnew>+ فعالية جديدة</button></div>
 ${ev.length ? `<div class="panel">${ev.map(e => `<div class="crow">${poster(e, 'sm')}<div><b>${esc(e.title)}</b><div class="sub">${TYPES[e.type]} · ${when(e)} · ${hours(e)} · ${taken(e.id)} من ${e.seats} محجوز</div></div>
 <div class="acts3"><span class="st ${ST[e.status][1]}">${ST[e.status][0]}</span><button class="btn b-line b-sm" data-evedit="${e.id}">تعديل</button>${e.status === 'pub' ? `<button class="btn b-line b-sm" data-close="${e.id}">إغلاق التسجيل</button>` : e.status === 'closed' && (e.end || e.start) >= TODAY ? `<button class="btn b-line b-sm" data-reopen="${e.id}">إعادة فتح</button>` : ''}</div></div>`).join('')}</div>` : `<div class="empty">${ic('workshop', 40)}<p>لا توجد فعاليات بعد. أضف أول فعالية.</p></div>`}`
}
let selEv = null;
function vRegs(att) {
  const ev = db.events.filter(e => e.status === 'pub' || e.status === 'closed'); if (!ev.length) return `<div class="ahead"><div><h2>${att ? 'الحضور' : 'التسجيلات'}</h2></div></div><div class="empty"><p>لا توجد فعاليات منشورة بعد.</p></div>`;
  if (!selEv || !ev.find(e => e.id === selEv)) selEv = (ev.filter(e => (e.end || e.start) >= TODAY).sort((a, b) => a.start.localeCompare(b.start))[0] || ev[0]).id;
  const rs = db.regs.filter(r => r.ev === selEv && r.st !== 'cx').sort((a, b) => a.t - b.t), e = evById(selEv);
  const fbs = db.fb.filter(f => f.ev === selEv), avg = fbs.length ? (fbs.reduce((a, f) => a + f.rating, 0) / fbs.length).toFixed(1) : '—';
  return `<div class="ahead"><div><h2>${att ? 'الحضور' : 'التسجيلات'}</h2><p class="mute" style="margin-top:6px">${att ? 'اعرض رمز QR في آخر الفعالية، يمسحه المشارك من جواله فيُسجَّل حضوره ببيانات حسابه ثم يجيب عن الاستبيان. ويمكنك التأشير يدوياً أيضاً.' : 'المسجلون في كل فعالية وبيانات التواصل معهم.'}</p></div>
 <div class="tact" style="margin:0;align-items:flex-end"><label class="f" style="min-width:min(320px,100%)">الفعالية<select id="selEv">${ev.map(x => `<option value="${x.id}" ${x.id === selEv ? 'selected' : ''}>${esc(x.title)} · ${fmt(x.start)}</option>`).join('')}</select></label>${att ? `<button class="btn b-lime" data-qr="${selEv}">${ic('attendance', 20)}رمز الحضور QR</button>` : ''}</div></div>
 <div class="kpis" style="margin-bottom:20px"><div class="kpi"><span>${ic('ticket', 18)}مقاعد مؤكدة</span><b>${rs.filter(r => r.st === 'ok').length}</b></div><div class="kpi"><span>${ic('wait', 18)}في الانتظار</span><b>${rs.filter(r => r.st === 'wait').length}</b></div><div class="kpi"><span>${ic('attendance', 18)}حضروا</span><b>${rs.filter(r => r.att).length}</b></div><div class="kpi"><span>${ic('seats', 18)}مقاعد متبقية</span><b>${left(e)}</b></div>${att ? `<div class="kpi"><span>${ic('star', 18)}متوسط التقييم</span><b>${avg}${fbs.length ? ` <small style="font-size:16px;font-weight:500">من 5 · ${fbs.length} تقييم</small>` : ''}</b></div>` : ''}</div>
 ${rs.length ? `<div class="panel tbl"><div class="tscroll"><table class="stack"><thead><tr><th>الاسم</th><th>الهاتف</th><th>من أين</th><th>الحالة</th>${att ? '<th>الحضور</th>' : ''}</tr></thead><tbody>
 ${rs.map(r => `<tr><td>${esc(r.name)}</td><td class="num" dir="ltr">${esc(r.phone || '—')}</td><td>${esc(r.from || '—')}</td><td>${r.st === 'wait' ? '<span class="st warn">انتظار</span>' : '<span class="st ok">مؤكد</span>'}</td>${att ? `<td>${r.st === 'ok' ? `<label class="tog"><input type="checkbox" data-att="${r.id}" ${r.att ? 'checked' : ''}> حضر</label>` : '—'}</td>` : ''}</tr>`).join('')}</tbody></table></div></div>
 ${att ? fbPanel(fbs) : `<button class="btn b-line" id="copy" style="margin-top:16px">نسخ القائمة (CSV)</button>`}`: `<div class="empty"><p>لا يوجد مسجلون في هذه الفعالية بعد.</p></div>`}`
}
function vWReview() {
  const p = db.works.filter(w => w.st === 'pending'), done = db.works.filter(w => w.st !== 'pending').length;
  return `<div class="ahead"><div><h2>مراجعة الأعمال</h2><p class="mute" style="margin-top:6px">أعمال أرسلها المشاركون. المقبول يظهر في «${esc(sec('showcase').title)}».</p></div><span class="mute">${done} عملاً تمت مراجعته</span></div>
 ${p.length ? `<div class="grid">${p.map(w => { const e = evById(w.ev), lk = safeUrl(w.link); return `<article class="ev"><div class="thumb k-${w.kind}${w.img ? ' hasimg' : ''}" style="border-radius:18px;height:120px">${w.img ? `<img src="${esc(w.img)}" alt="" loading="lazy">` : ic(w.kind, 48)}</div><span class="chip" style="align-self:start">${KINDS[w.kind]}</span><h3>${esc(w.title)}</h3><p class="d">${esc(w.desc)}</p>
 <div class="meta"><span>${ic('user', 18)}${esc(w.name)}</span><span>${ic('workshop', 18)}${esc(e ? e.title : '')}</span>${lk ? `<span>${ic('link', 18)}<a href="${esc(lk)}" target="_blank" rel="noopener">الرابط</a></span>` : ''}</div>
 <div class="evf"><button class="btn b-line b-sm" data-wrej="${w.id}">رفض</button><button class="btn b-vio b-sm" data-wok="${w.id}">قبول ونشر</button></div></article>` }).join('')}</div>`
      : `<div class="empty">${ic('approve', 40)}<p>لا توجد أعمال بانتظار المراجعة.</p></div>`}`
}
const live = e => e.status === 'pub' || e.status === 'closed';
function stats() {
  const ok = db.regs.filter(r => r.st === 'ok' && evById(r.ev) && live(evById(r.ev))); const people = new Set(ok.map(r => r.uid));
  const ended = ok.filter(r => { const e = evById(r.ev); return (e.end || e.start) < TODAY });
  return { people: people.size, seats: ok.length, wait: db.regs.filter(r => r.st === 'wait').length, ended: ended.length, came: ended.filter(r => r.att).length, events: db.events.filter(live).length, works: db.works.filter(w => w.st === 'ok').length, pendE: pendE(), visitors: Object.values(db.profiles).filter(p => p.role === 'visitor').length }
}
const cnt = t => db.events.filter(e => e.type === t && live(e)).length;
const kpi = (icn, label, num, unit, exp, goal, hl) => `<div class="kpi ${hl ? 'hl' : ''}"><span>${ic(icn, 18)}${label}</span><b>${num}${unit ? ` <small style="font-size:16px;font-weight:500">${unit}</small>` : ''}</b>${goal ? `<div class="bar"><i style="width:${Math.min(100, pct(goal[0], goal[1]))}%"></i></div><div class="tg"><span>الهدف: ${goal[1]}</span><span>تحقق <span dir="ltr">${pct(goal[0], goal[1])}%</span></span></div>` : ''}<p class="exp">${exp}</p></div>`;
function vDash() {
  const s = stats(), ev = db.events.filter(live).sort((a, b) => a.start.localeCompare(b.start));
  return `<div class="ahead"><div><h2>لوحة الأداء</h2><p class="mute" style="margin-top:6px">أرقام المبادرة مقارنة بأهداف الخطة السنوية. هذه الصفحة لا يراها الزوار.</p></div><button class="btn b-line" id="copyRep">${ic('report', 18)}نسخ التقرير</button></div>
 <div class="kgrid">
 ${kpi('team', 'المشاركون', s.people, 'شخصاً', 'عدد الأشخاص المختلفين الذين لديهم مقعد مؤكد في فعالية واحدة على الأقل. الشخص يُحسب مرة واحدة مهما حجز.', [s.people, 150], true)}
 ${kpi('user', 'الحسابات المسجّلة', s.visitors, 'حساباً', 'كل من أنشأ حساب زائر في المنصة، حجز أو لم يحجز.')}
 ${kpi('ticket', 'الحجوزات المؤكدة', s.seats, 'حجزاً', `مجموع المقاعد المؤكدة في كل الفعاليات. من يحجز فعاليتين يُحسب مرتين. يضاف إليها ${s.wait} في قائمة الانتظار.`)}
 ${kpi('attendance', 'نسبة الحضور', s.ended ? pct(s.came, s.ended) + '%' : '—', '', s.ended ? `من أصل ${s.ended} حجزاً في فعاليات انتهت، حضر ${s.came}.` : 'تظهر بعد انتهاء أول فعالية وتسجيل الحضور فيها.')}
 ${kpi('workshop', 'الفعاليات المعتمدة', s.events, 'فعالية', 'الفعاليات المنشورة أو المغلقة.', [s.events, 7])}
 ${kpi('showcase', 'الأعمال المنشورة', s.works, 'عملاً', 'أعمال المشاركين التي قُبلت وتظهر للزوار.')}
 </div>
 ${s.pendE ? `<a class="kpi" href="#approvals" style="text-decoration:none;margin-top:16px;display:grid"><span>${ic('approve', 18)}بانتظار اعتمادك</span><b>${s.pendE} <small style="font-size:16px;font-weight:500">فعالية</small></b><p class="exp">لن تظهر للزوار حتى تعتمدها. اضغط للمراجعة.</p></a>` : ''}
 <h3 class="h3s">كل فعالية بالتفصيل</h3><p class="h3p">الامتلاء = المقاعد المؤكدة مقسومة على عدد المقاعد.</p>
 ${ev.length ? `<div class="panel tbl"><div class="tscroll"><table class="stack"><thead><tr><th>الفعالية</th><th>الموعد</th><th>المقاعد</th><th>مؤكد</th><th>انتظار</th><th>حضروا</th><th>الامتلاء</th></tr></thead><tbody>
 ${ev.map(e => { const p = pct(taken(e.id), e.seats); return `<tr><td><b>${esc(e.title)}</b><div class="mute" style="font-size:13px">${TYPES[e.type]}${e.hidden ? ' · مخفية' : ''}</div></td><td class="nw">${when(e)}</td><td class="num">${e.seats}</td><td class="num">${taken(e.id)}</td><td class="num">${waiting(e.id)}</td><td class="num">${(e.end || e.start) <= TODAY ? db.regs.filter(r => r.ev === e.id && r.att).length : '—'}</td><td><span class="fill"><span class="bar"><i style="width:${p}%"></i></span><b class="num">${p}%</b></span></td></tr>` }).join('')}</tbody></table></div></div>` : `<div class="empty"><p>لا توجد فعاليات منشورة بعد.</p></div>`}
 <h3 class="h3s">الخطة مقابل المنفّذ</h3><p class="h3p">ملخص للتقرير الختامي الذي تطلبه المديرية العامة للشباب.</p>
 <div class="panel tbl"><div class="tscroll"><table class="stack"><thead><tr><th>البند</th><th>المخطط</th><th>الفعلي حتى الآن</th></tr></thead><tbody>
 <tr><td>الورش</td><td class="num">5</td><td class="num">${cnt('w')}</td></tr><tr><td>البرنامج الممتد</td><td class="num">1</td><td class="num">${cnt('p')}</td></tr><tr><td>المعسكر</td><td class="num">1</td><td class="num">${cnt('c')}</td></tr><tr><td>المشاركون</td><td class="num">150</td><td class="num">${s.people}</td></tr></tbody></table></div></div>`
}
const reportText = () => { const s = stats(); return ['تقرير مبادرة مايند سيت', `الورش: ${cnt('w')} من 5`, `البرامج الممتدة: ${cnt('p')} من 1`, `المعسكرات: ${cnt('c')} من 1`, `المشاركون: ${s.people} من 150`, `الحسابات المسجّلة: ${s.visitors}`, `الحجوزات المؤكدة: ${s.seats}`, `نسبة الحضور: ${s.ended ? pct(s.came, s.ended) + '%' : 'لم تنتهِ فعاليات بعد'}`, `الأعمال المنشورة: ${s.works}`].join('\n') };
function vApprovals() {
  const p = db.events.filter(e => e.status === 'pending');
  return `<div class="ahead"><div><h2>الاعتماد</h2><p class="mute" style="margin-top:6px">فعاليات أنشأها الإداري ولم تُنشر بعد.</p></div></div>
 ${p.length ? `<div class="egrid">${p.map(e => `<article class="ec"><div class="pwrap" style="cursor:default">${poster(e)}</div><div class="eb"><span class="when">${ic('date', 18)}${e.end ? when(e) : `${wday(e.start)} ${fmt(e.start)}`} · ${hours(e)}</span><h3>${esc(e.title)}</h3><p class="d mute">${esc(e.desc)}</p>
 <div class="meta"><span>${ic('place', 18)}${esc(e.place)}</span><span>${ic('seats', 18)}${e.seats} مقعداً</span></div>
 <div class="evf"><button class="btn b-line b-sm" data-evedit="${e.id}">تعديل</button><button class="btn b-line b-sm" data-rej="${e.id}">رفض</button><button class="btn b-vio b-sm" data-ok="${e.id}">اعتماد ونشر</button></div></div></article>`).join('')}</div>`
      : `<div class="empty">${ic('approve', 40)}<p>لا توجد فعاليات بانتظار الاعتماد.</p></div>`}`
}
let ctab = 'sec';
const CTABS = [['sec', 'الأقسام'], ['ev', 'الفعاليات'], ['ls', 'الدروس'], ['faq', 'الأسئلة'], ['wk', 'الأعمال']];
const sw = (attr, id, checked, label = 'ظاهر') => `<label class="switch"><input type="checkbox" ${attr}="${id}" ${checked ? 'checked' : ''}>${label}</label>`;
function vContent() {
  let b = '';
  if (ctab === 'sec') b = `<form class="panel" id="fSite">${Object.keys(SEC0).map(k => `<div class="secbox"><div class="top2"><b>${SECN[k]}</b>${sw('data-secon', k, on(k), 'ظاهر للزوار')}</div>
  <div class="f"><div class="row"><label>العنوان<input name="${k}_title" value="${esc(sec(k).title)}"></label><label>الوصف تحت العنوان<input name="${k}_sub" value="${esc(sec(k).sub)}"></label></div></div></div>`).join('')}
  <div class="secbox"><b>تذييل الموقع</b><div class="f"><label>السطر الأول<input name="l1" value="${esc(db.site.foot.l1)}"></label><label>السطر الثاني<input name="l2" value="${esc(db.site.foot.l2)}"></label></div></div>
  <div class="secbox"><button class="btn b-vio" type="submit">حفظ النصوص</button></div></form>`;
  if (ctab === 'ev') { const ev = [...db.events].sort((a, b) => b.start.localeCompare(a.start)); b = `<div style="margin-bottom:14px"><button class="btn b-lime" data-evnew>+ فعالية جديدة تُنشر مباشرة</button></div>
  ${ev.length ? `<div class="panel">${ev.map(e => `<div class="crow">${poster(e, 'sm')}<div><b>${esc(e.title)}</b><div class="sub">${TYPES[e.type]} · ${when(e)} · <span class="st ${ST[e.status][1]}">${ST[e.status][0]}</span>${safeImg(e.img) ? '' : ' · بدون ملصق'}</div></div>
  <div class="acts3">${sw('data-evshow', e.id, !e.hidden)}<button class="btn b-line b-sm" data-evedit="${e.id}">تعديل</button></div></div>`).join('')}</div>` : '<div class="empty"><p>لا توجد فعاليات بعد.</p></div>'}` }
  if (ctab === 'ls') b = `<div style="margin-bottom:14px"><button class="btn b-lime" data-lsedit="">+ درس جديد</button></div><div class="panel">${db.lessons.map(l => `<div class="crow nop"><div><b>${esc(l.title)}</b><div class="sub">${l.mins} دقائق · ${ytId(l.video) ? 'فيديو يوتيوب مضاف' : 'بدون رابط يوتيوب، لن يظهر للزوار'}</div></div><div class="acts3">${sw('data-lsshow', l.id, !l.hidden)}<button class="btn b-line b-sm" data-lsedit="${l.id}">تعديل</button></div></div>`).join('') || '<div class="empty"><p>لا توجد دروس.</p></div>'}</div>`;
  if (ctab === 'faq') b = `<div style="margin-bottom:14px"><button class="btn b-lime" data-fqedit="">+ سؤال جديد</button></div><div class="panel">${db.faq.map(f => `<div class="crow nop"><div><b>${esc(f.q)}</b><div class="sub">${esc(f.a)}</div></div><div class="acts3">${sw('data-fqshow', f.id, !f.hidden)}<button class="btn b-line b-sm" data-fqedit="${f.id}">تعديل</button><button class="btn b-line b-sm" data-fqdel="${f.id}">حذف</button></div></div>`).join('') || '<div class="empty"><p>لا توجد أسئلة.</p></div>'}</div>`;
  if (ctab === 'wk') { const w = db.works.filter(x => x.st === 'ok'); b = `<p class="mute" style="margin-bottom:14px">الأعمال المقبولة. أخفِ أي عمل لا تريد عرضه.</p><div class="panel">${w.map(x => `<div class="crow nop"><div><b>${esc(x.title)}</b><div class="sub">${esc(x.name)} · ${KINDS[x.kind]} · ${x.likes} إعجاب</div></div><div class="acts3">${sw('data-wkshow', x.id, !x.hidden)}</div></div>`).join('') || '<div class="empty"><p>لا توجد أعمال منشورة.</p></div>'}</div>` }
  return `<div class="ahead"><div><h2>المحتوى</h2><p class="mute" style="margin-top:6px">عدّل ما يظهر في الموقع، وأظهر أو أخفِ أي قسم أو عنصر. التغييرات تظهر للزوار فوراً.</p></div></div>
 <div class="seg3" role="group" style="margin-bottom:22px;flex-wrap:wrap">${CTABS.map(([k, t]) => `<button data-ctab="${k}" aria-pressed="${ctab === k}">${t}</button>`).join('')}</div>${b}`
}
function lsForm(id) {
  const l = id ? db.lessons.find(x => x.id === id) : { title: '', mins: 4, video: '', pts: [] };
  openInfo(`<div class="dh"><h3 id="infoT">${id ? 'تعديل الدرس' : 'درس جديد'}</h3>${xBtn}</div><form class="f" id="fLs" data-id="${id || ''}" novalidate style="margin-top:16px">
 <label>عنوان الدرس<input name="title" value="${esc(l.title)}" required></label><div class="row"><label>المدة بالدقائق<input name="mins" type="number" min="1" max="60" value="${l.mins}"></label><label>رابط الفيديو من يوتيوب<input name="video" dir="ltr" value="${esc(l.video || '')}" placeholder="https://youtu.be/…" required></label></div>
 <label>أهم النقاط (كل نقطة في سطر)<textarea name="pts" rows="4">${esc((l.pts || []).join('\n'))}</textarea></label><p class="err" id="eLs"></p><button class="btn b-vio" type="submit">حفظ</button></form>`)
}
function fqForm(id) {
  const f = id ? db.faq.find(x => x.id === id) : { q: '', a: '' };
  openInfo(`<div class="dh"><h3 id="infoT">${id ? 'تعديل السؤال' : 'سؤال جديد'}</h3>${xBtn}</div><form class="f" id="fFq" data-id="${id || ''}" novalidate style="margin-top:16px">
 <label>السؤال<input name="q" value="${esc(f.q)}" required></label><label>الجواب<textarea name="a" rows="3" required>${esc(f.a)}</textarea></label><p class="err" id="eFq"></p><button class="btn b-vio" type="submit">حفظ</button></form>`)
}
function vTeam() {
  return `<div class="ahead"><div><h2>الفريق</h2><p class="mute" style="margin-top:6px">أضف بريد الإداري هنا. عند أول دخول له يُطلب منه إنشاء كلمة مرور.</p></div></div>
 <form class="f panel" id="fStaff" style="padding:22px;margin-bottom:18px" novalidate><div class="row" style="align-items:end"><label>بريد الإداري<input type="email" name="email" dir="ltr" placeholder="name@example.com" required></label><button class="btn b-vio" type="submit">إضافة إداري</button></div><p class="err" id="eSt"></p></form>
 <div class="panel">${db.staff.sort((a, b) => a.role === 'manager' ? -1 : 1).map(u => `<div class="crow nop"><div><b dir="ltr" style="unicode-bidi:plaintext">${esc(u.email)}</b><div class="sub">${u.role === 'manager' ? 'مدير' : 'إداري'}${u.name ? ` · ${esc(u.name)}` : ''} · ${u.active ? '<span class="st ok">مفعّل</span>' : '<span class="st warn">بانتظار أول دخول</span>'}</div></div>
 <div class="acts3">${u.role === 'admin' ? `<button class="btn b-line b-sm" data-stdel="${esc(u.email)}">إزالة</button>` : u.email === me.email ? '<span class="mute" style="font-size:13px">أنت</span>' : ''}</div></div>`).join('')}</div>
 <p class="note">إذا نسي الإداري كلمة مروره، يستخدم «نسيت كلمة المرور؟» في نافذة الدخول.</p>`
}

/* ---------- التنقل ---------- */
const MENUS = {
  admin: [['aevents', 'الفعاليات', 'workshop'], ['regs', 'التسجيلات', 'seats'], ['attend', 'الحضور', 'attendance'], ['wreview', 'الأعمال', 'showcase'], ['profile', 'حسابي', 'user']],
  manager: [['dash', 'الأداء', 'chart'], ['aevents', 'الفعاليات', 'workshop'], ['regs', 'التسجيلات', 'seats'], ['attend', 'الحضور', 'attendance'], ['approvals', 'الاعتماد', 'approve'], ['wreview', 'الأعمال', 'showcase'], ['content', 'المحتوى', 'presentation'], ['team', 'الفريق', 'team'], ['profile', 'حسابي', 'user']]
};
const BOTTOM = { admin: MENUS.admin, manager: [['dash', 'الأداء', 'chart'], ['aevents', 'الفعاليات', 'workshop'], ['attend', 'الحضور', 'attendance'], ['content', 'المحتوى', 'presentation'], ['more', 'المزيد', 'menu']] };
const menus = r => r === 'guest' ? [['home', 'الرئيسية', 'home'], ['events', 'الفعاليات', 'date'], ...(on('free') ? [['lessons', 'الدروس', 'video']] : []), ['login', 'الدخول', 'login']]
  : r === 'visitor' ? [['home', 'الرئيسية', 'home'], ['events', 'الفعاليات', 'date'], ['mine', 'فعالياتي', 'ticket'], ['profile', 'حسابي', 'user']] : BOTTOM[r];
const topnav = r => r === 'guest' ? [['home', 'الرئيسية'], ...['journey', 'showcase', 'free', 'faq'].filter(on).map(k => [k, sec(k).title])]
  : [['home', 'الرئيسية'], ['events', 'الفعاليات'], ['mine', 'فعالياتي'], ...(on('showcase') ? [['works', sec('showcase').title]] : []), ...(on('free') ? [['lessons', 'الدروس']] : [])];
const START = { guest: 'home', visitor: 'home', admin: 'aevents', manager: 'dash' };
const vMore = () => `<div class="ahead"><div><h2>المزيد</h2></div></div><div class="panel">${MENUS.manager.map(([h, l, i]) => `<a class="crow nop" href="#${h}" style="text-decoration:none;color:inherit"><span style="display:flex;gap:12px;align-items:center">${ic(i, 22)}<b>${l}</b></span><span class="acts3">${ic('arrow', 18)}</span></a>`).join('')}<a class="crow nop" href="#home" style="text-decoration:none;color:inherit"><span style="display:flex;gap:12px;align-items:center">${ic('home', 22)}<b>عرض الموقع</b></span></a></div>`;
const PUBV = { home: vLanding, events: vEvents, works: vWorks, lessons: vLessons, faq: vFaq, privacy: vPrivacy };
const VIEWS = { visitor: { ...PUBV, mine: vMine, profile: vProfile }, admin: { aevents: vAEvents, regs: () => vRegs(false), attend: () => vRegs(true), wreview: vWReview, profile: vProfile }, manager: { dash: vDash, aevents: vAEvents, regs: () => vRegs(false), attend: () => vRegs(true), approvals: vApprovals, wreview: vWReview, content: vContent, team: vTeam, profile: vProfile, more: vMore } };
const ANCH = ['journey', 'showcase', 'free'];
let pending = null, cur = '';
function chrome(view, staffSite) {
  const r = role(), rr = staffSite ? 'guestlike' : r, bview = ANCH.includes(view) ? 'home' : view;
  const bm = staffSite ? [['home', 'الموقع', 'home'], ['events', 'الفعاليات', 'date'], [START[r], 'لوحتي', 'chart']] : menus(r);
  $('#bnav').innerHTML = bm.map(([h, l, i]) => `<a href="#${h}" ${h === bview ? 'aria-current="page"' : ''}>${ic(i, 22)}<span>${l}</span></a>`).join('');
  $('#topnav').innerHTML = (r === 'guest' || r === 'visitor' ? topnav(r) : staffSite ? topnav('guest') : []).map(([h, l]) => `<a href="#${h}" ${h === view ? 'aria-current="page"' : ''}>${esc(l)}</a>`).join('');
  const burger = r === 'guest' || r === 'visitor' ? `<button class="burger" data-drawer aria-label="${r === 'visitor' ? 'القائمة والأجندة' : 'القائمة'}">${ic('menu', 24)}</button>` : '';
  $('#topacts').innerHTML = r === 'guest' ? `<button class="btn b-lime b-sm" data-open="in">${ic('login', 18)}تسجيل الدخول</button>${burger}`
    : r === 'visitor' ? `<a class="who hide-m" href="#profile">${av(me.name)}${first(me.name)}</a>${burger}`
      : `${staffSite ? `<a class="btn b-lime b-sm" href="#${START[r]}">لوحتي</a>` : ''}<span class="who hide-m">${av(me.name)}${esc(me.name)}</span><button class="btn b-line b-sm" data-out style="color:#F1EFFA">${ic('logout', 18)}خروج</button>`
}
function labelTables() { $$('table.stack').forEach(t => { const h = [...t.querySelectorAll('th')].map(x => x.textContent); t.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => td.setAttribute('data-l', h[i] || ''))) }) }
function route() {
  if (!loaded) return;
  let h = decodeURIComponent(location.hash.slice(1)) || 'home'; const r = role(); clearInterval(ctimer);
  if (/access_token|error_description|type=recovery/.test(h)) h = 'home';
  if (h.startsWith('cert/')) { const tk = h.slice(5).replace(/[^0-9a-f]/gi, '').slice(0, 12); $('#shell').innerHTML = `<main id="main"><div class="wrap page"><p class="mute">جارٍ التحقق من الشهادة…</p></div></main>`; cur = 'cert'; chrome('cert', r === 'admin' || r === 'manager'); window.scrollTo(0, 0); loadCert(tk); return }
  if (h.startsWith('checkin/')) { const p = parseCheckin('#' + h), to = r === 'visitor' ? 'mine' : 'home'; history.replaceState(null, '', location.pathname + '#' + to); h = to; if (p) setTimeout(() => doCheckin(p.id, p.code), 0) }
  if (/^onci\//.test(h)) { const id = h.split('/')[1].replace(/[^0-9a-f-]/gi, '').slice(0, 36); history.replaceState(null, '', location.pathname + '#mine'); h = 'mine'; setTimeout(() => doCheckin(id, null), 0) }
  if (/^(reg|ev)\//.test(h)) { const id = h.split('/')[1].replace(/[^0-9a-f-]/gi, '').slice(0, 36); history.replaceState(null, '', location.pathname + '#events'); h = 'events'; setTimeout(() => { if (!evById(id)) { toast('الفعالية غير متاحة', 'info'); return } evInfo(id) }, 0) }
  if (h === 'login') { if (r === 'guest') openAuth('in'); h = START[r]; history.replaceState(null, '', '#' + h) }
  const staff = r === 'admin' || r === 'manager';
  const page = ANCH.includes(h) ? 'home' : h;
  if (r === 'guest' || r === 'visitor' || (staff && PUBV[page] && !VIEWS[r][page])) {
    const views = r === 'visitor' ? VIEWS.visitor : PUBV;
    const off = (page === 'works' && !on('showcase')) || (page === 'lessons' && !on('free')) || (page === 'faq' && !on('faq'));
    if (!views[page] || off) { if (r === 'guest' && (page === 'mine' || page === 'profile')) { pending = { t: 'go', id: page }; openAuth('in', 'سجّل دخولك لعرض هذه الصفحة.') } return go('home') }
    if (!(page === 'home' && cur === 'home' && $('#main'))) { $('#shell').innerHTML = `<main id="main">${views[page]()}</main>`; labelTables(); if (page === 'home') wireCar() } else startCar();
    cur = page; chrome(h, staff);
    if (ANCH.includes(h)) { const t = document.getElementById(h); if (t) t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }) } else window.scrollTo(0, 0); return
  }
  if (!VIEWS[r][h]) h = START[r];
  $('#shell').innerHTML = `<main id="main">${appWrap(h, VIEWS[r][h]())}</main>`; labelTables(); cur = h; chrome(h); window.scrollTo(0, 0)
}
const go = h => { closeDrawer(); if (location.hash === '#' + h) route(); else location.hash = h };
const rerender = () => { const y = scrollY; cur = ''; route(); scrollTo(0, y) };
const refresh = async () => { await reload(); rerender(); if ($('#drw').classList.contains('on')) $('#dpan').innerHTML = drawerHTML() };

/* ---------- الدخول والحجز ---------- */
function openAuth(tab, why) { if (!$('#auth').classList.contains('on')) lastFocus = document.activeElement; closeDrawer(); $('#info').classList.remove('on'); $('#auth').classList.add('on'); setTab(tab); $('#authWhy').textContent = why || 'ادخل ببريدك الإلكتروني وكلمة المرور، أو أنشئ حساباً جديداً.'; setTimeout(() => { const f = $('#auth form:not([hidden]) input:not([type=hidden])'); f && f.focus() }, 60) }
function setTab(t) { $('#tIn').setAttribute('aria-selected', t !== 'up'); $('#tUp').setAttribute('aria-selected', t === 'up'); ['in', 'up', 'set', 'done', 'new'].forEach(k => { $('#f' + k[0].toUpperCase() + k.slice(1)).hidden = t !== k }); const sub = ['set', 'done', 'new'].includes(t); $('#authTabs').hidden = sub; $('#gWrap').hidden = sub || !GOOGLE_ENABLED; $('#eG').textContent = ''; $('#authT').textContent = { up: 'حساب جديد', set: 'أول دخول', done: 'أكمل بياناتك', new: 'كلمة مرور جديدة' }[t] || 'تسجيل الدخول' }
async function authed(act) {
  const { data: { session } } = await sb.auth.getSession();
  if (session) return true;
  me = null; cur = ''; route(); pending = act; try { localStorage.setItem('ms_pending', JSON.stringify(act)) } catch (e) { }
  openAuth('in', 'انتهت جلستك على هذا الجهاز. سجّل دخولك مرة ثانية وبنكمل لك الخطوة.'); return false
}
function need(act, why) { if (me && me.role === 'visitor') return true; if (me) { toast('هذه الخدمة لحسابات الزوار', 'info'); return false } pending = act; try { localStorage.setItem('ms_pending', JSON.stringify(act)) } catch (e) { } openAuth('in', why); return false }
async function afterLogin() {
  $('#auth').classList.remove('on'); $$('#auth form').forEach(f => f.reset());
  if (me.role === 'visitor' && (!me.phone || !me.from)) { const f = $('#fDone'); f.email.value = me.email; $('#doneWhy').textContent = `أهلاً ${me.name || ''}. بقي رقم هاتفك ومن أين أنت.`; $('#eDone').textContent = ''; openAuth('done'); return }
  toast(`أهلاً ${(me.name || '').split(' ')[0]}`, 'user');
  let p = pending; if (!p) { try { p = JSON.parse(localStorage.getItem('ms_pending') || 'null') } catch (e) { } } pending = null; try { localStorage.removeItem('ms_pending') } catch (e) { }
  if (me.role !== 'visitor') { cur = ''; go(START[me.role]); return }
  cur = ''; route();
  if (p) { if (p.t === 'reg') { await register(p.id); go('mine') } else if (p.t === 'lesson') lessonInfo(p.id); else if (p.t === 'work') workInfo(p.id); else if (p.t === 'submit') openSubmit(p.id); else if (p.t === 'go') go(p.id); else if (p.t === 'checkin') doCheckin(p.id, p.code) }
}
async function register(id, btn) {
  const e = evById(id); if (!e || e.status !== 'pub') { toast('التسجيل مغلق لهذه الفعالية', 'lock'); return }
  if (!need({ t: 'reg', id }, `سجّل دخولك أو أنشئ حساباً لنحجز لك مقعداً في «${e.title}».`)) return;
  if (myReg(id)) { toast('مقعدك محجوز في هذه الفعالية', 'ticket'); return }
  if (!(await authed({ t: 'reg', id }))) return;
  await busy(btn, async () => {
    const { data, error } = await sb.rpc('book_event', { p_event: id });
    if (error) { toast(errMsg(error), 'info'); return }
    closeDlgs(); toast(data === 'wait' ? 'العدد مكتمل، أضفناك إلى قائمة الانتظار' : `حُجز مقعدك في «${e.title}»`, 'ticket'); await refresh()
  })
}
async function cancel(id, btn) { if (!(await authed({ t: 'go', id: 'mine' }))) return; await busy(btn, async () => { const { error } = await sb.rpc('cancel_booking', { p_event: id }); if (error) { toast(errMsg(error), 'info'); return } closeDlgs(); toast('أُلغي الحجز', 'ticket'); await refresh() }) }
function ics(id) {
  const e = evById(id); const d = s => s.replace(/-/g, ''), t = s => s.replace(':', '') + '00', end = e.end && e.type === 'c' ? e.end : e.start;
  const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mindset//AR', 'BEGIN:VEVENT', `UID:${e.id}@mindset`, `DTSTAMP:${d(TODAY)}T000000`, `DTSTART;TZID=Asia/Muscat:${d(e.start)}T${t(e.t1)}`, `DTEND;TZID=Asia/Muscat:${d(end)}T${t(e.t2)}`, `SUMMARY:${e.title}`, `LOCATION:${e.place}`, `DESCRIPTION:${String(e.desc).replace(/\n/g, ' ')}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'text/calendar' })); a.download = `mindset-${e.id.slice(0, 8)}.ics`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 500); toast('حُفظ ملف الموعد، افتحه لإضافته إلى تقويمك', 'calendar_add')
}
/* ---------- الحضور برمز QR والاستبيان ---------- */
const loadJs = src => new Promise((res, rej) => { if (document.querySelector(`script[src="${src}"]`) && (src.includes('jsQR') ? window.jsQR : window.qrcode)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s) });
const parseCheckin = txt => { const m = String(txt || '').match(/#checkin\/([0-9a-f-]{36})\/([0-9a-f]{16})/i); return m ? { id: m[1], code: m[2] } : null };
async function doCheckin(id, code) {
  if (!need({ t: 'checkin', id, code }, 'سجّل دخولك أو أنشئ حساباً ليُسجَّل حضورك في الفعالية.')) return;
  if (!(await authed({ t: 'checkin', id, code }))) return;
  const { data, error } = code ? await sb.rpc('check_in', { p_event: id, p_code: code }) : await sb.rpc('check_in_online', { p_event: id });
  if (error) { openInfo(`${xBtn}<div class="ckres">${ic('info', 56)}<h2 id="infoT">لم يُسجَّل الحضور</h2><p class="mute">${esc(errMsg(error))}</p><button class="btn b-vio" data-x>حسناً</button></div>`); return }
  await reload(); rerender();
  const e = evById(id) || { title: '' };
  openInfo(`${xBtn}<div class="ckres"><span class="ckok">${ic('check', 44)}</span><h2 id="infoT">${data === 'already' ? 'حضورك مسجّل من قبل' : 'تم تسجيل حضورك'}</h2><p><b>${esc(me.name || '')}</b><br><span class="mute">${esc(e.title)}</span></p></div>${myFb(id) ? '<button class="btn b-vio" data-x style="width:100%">تمام</button>' : fbHTML(id, true)}`)
}
const OPT = (name, items) => `<div class="opts" role="radiogroup">${items.map(([v, l]) => `<label class="opt"><input type="radio" name="${name}" value="${v}" required><span>${l}</span></label>`).join('')}</div>`;
const fbHTML = (id, after) => `<form id="fFb" class="f fbform" data-ev="${id}" novalidate>${after ? '<p class="fbhead">استبيان سريع · أقل من دقيقة</p>' : `<h2 id="infoT">قيّم الفعالية</h2><p class="mute">${esc(evById(id)?.title || '')}</p>`}
 <input type="hidden" name="rating" value="">
 <fieldset><legend>١. كيف تقيّم الفعالية بشكل عام؟</legend><div class="stars">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-rate="${n}" aria-pressed="false" aria-label="${n} من 5">${ic('star', 30)}</button>`).join('')}</div></fieldset>
 <fieldset><legend>٢. قد إيش استفدت عملياً؟</legend>${OPT('benefit', [['high', 'كثير'], ['mid', 'متوسط'], ['low', 'قليل']])}</fieldset>
 <fieldset><legend>٣. تنصح صديقك يحضرها؟</legend>${OPT('rec', [['yes', 'أكيد'], ['maybe', 'يمكن'], ['no', 'لا']])}</fieldset>
 <label>اسمك الكامل كما تريده في الشهادة<input name="cname" required maxlength="80" value="${esc(myCert(id)?.name || me?.name || '')}" autocomplete="name"></label>
 <label>٤. انطباعك وملاحظاتك عن الفعالية <span class="mute">(اختياري)</span><textarea name="comment" rows="3" maxlength="600" placeholder="قول لنا بكل صراحة: وش عجبك؟ ووش ما عجبك؟"></textarea></label>
 <label>٥. وش نحسّن في ورشنا الجاية؟ <span class="mute">(اختياري)</span><textarea name="improve" rows="2" maxlength="600" placeholder="مثلاً: الوقت، طريقة الشرح، التطبيق العملي…"></textarea></label>
 <label>٦. وش تحب نقدّم في الفعالية الجاية؟ <span class="mute">(اختياري)</span><textarea name="next" rows="2" maxlength="300" placeholder="مثلاً: تصميم بالذكاء الاصطناعي، تحليل بيانات…"></textarea></label>
 <p class="err" id="eFb" role="alert"></p><button class="btn b-vio" type="submit">إرسال واستلام الشهادة</button><button class="btn b-line" type="button" data-x>لاحقاً</button></form>`;
function fbForm(id) { openInfo(`${xBtn}${fbHTML(id, false)}`) }
function fbPanel(fbs) {
  if (!fbs.length) return `<div class="panel" style="margin-top:16px"><p class="mute">لا توجد تقييمات بعد. يظهر الاستبيان للمشارك مباشرة بعد مسح رمز الحضور في آخر الفعالية.</p></div>`;
  const c = (k, v) => fbs.filter(f => f[k] === v).length, bar = (l, n) => `<div class="fbrow"><span>${l}</span><div class="bar"><i style="width:${pct(n, fbs.length)}%"></i></div><b>${n}</b></div>`;
  const nexts = fbs.filter(f => f.next).sort((a, b) => b.t - a.t);
  return `<div class="panel fbsum" style="margin-top:16px"><h3>نتائج الاستبيان</h3><div class="fbgrid"><div><p class="lbl">الاستفادة العملية</p>${bar('كثير', c('benefit', 'high'))}${bar('متوسط', c('benefit', 'mid'))}${bar('قليل', c('benefit', 'low'))}</div><div><p class="lbl">ينصح بها صديقه</p>${bar('أكيد', c('rec', 'yes'))}${bar('يمكن', c('rec', 'maybe'))}${bar('لا', c('rec', 'no'))}</div></div>
 ${nexts.length ? `<p class="lbl" style="margin-top:18px">مقترحات المشاركين للفعالية القادمة</p><ul class="nexts">${nexts.map(f => `<li>${esc(f.next)}</li>`).join('')}</ul>` : ''}</div>`
}
async function showQR(id, reset, btn) {
  await busy(btn, async () => {
    const [{ data: code, error }] = await Promise.all([sb.rpc('checkin_code', { p_event: id, p_reset: !!reset }), loadJs('/assets/vendor/qrcode.js')]);
    if (error || !code) { toast(errMsg(error), 'info'); return }
    const url = `${location.origin}/#checkin/${id}/${code}`, q = qrcode(0, 'M'); q.addData(url); q.make();
    const e = evById(id);
    openInfo(`${xBtn}<div class="qrsheet"><p class="lbl">رمز الحضور</p><h2 id="infoT">${esc(e.title)}</h2><p class="mute">${e.end ? when(e) : fmtY(e.start)} · ${hours(e)} · ${esc(e.place)}</p>
 <div class="qrbox">${q.createSvgTag({ cellSize: 8, margin: 2, scalable: true })}</div>
 <ol class="qrsteps"><li>افتح كاميرا جوالك ووجّهها إلى الرمز</li><li>اضغط الرابط وادخل بحسابك في منصة مايند سيت</li><li>يُسجَّل حضورك تلقائياً، ثم أجب عن استبيان قصير</li></ol>
 <p class="mute qrnote">اعرضه في آخر الفعالية: يعمل من قبل نهايتها بـ45 دقيقة إلى ساعة بعد نهايتها.</p>
 <div class="tact qract"><button class="btn b-vio" data-qrprint>${ic('download', 18)}طباعة / حفظ PDF</button><button class="btn b-line" data-qrcopy="${esc(url)}">${ic('link', 18)}نسخ الرابط</button><button class="btn b-line" data-qrnew="${id}">تجديد الرمز</button></div></div>`);
    if (reset) toast('جُدِّد الرمز، والقديم لم يعد يعمل', 'lock')
  })
}
/* ---------- شهادة الحضور (A4 أفقي) ---------- */
const CTYPE = { w: 'ورشة', p: 'البرنامج', c: 'المعسكر' };
async function loadCert(tk) {
  const [{ data, error }] = await Promise.all([sb.rpc('verify_certificate', { p_token: tk }), loadJs('/assets/vendor/qrcode.js').catch(() => { })]);
  if (cur !== 'cert') return;
  const c = data && data[0];
  if (error || !c) { $('#main').innerHTML = `<div class="wrap page"><div class="empty">${ic('certificate', 44)}<h2 style="margin:0">لم نجد شهادة بهذا الرمز</h2><p class="mute">تأكد من الرابط أو من مسح الرمز المطبوع على الشهادة.</p><a class="btn b-vio" href="#home">الرئيسية</a></div></div>`; return }
  const url = `${location.origin}/#cert/${tk}`; let qr = '';
  if (window.qrcode) { const q = qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`; qr = `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path d="${d}" fill="#15132B"/></svg>` }
  const mine = me && db.certs.some(x => x.token === tk), date = c.end_date ? `${fmt(c.start_date)} – ${fmtY(c.end_date)}` : fmtY(c.start_date);
  $('#main').innerHTML = `<div class="wrap page certwrap"><div class="certok">${ic('check', 22)}<span><b>شهادة صحيحة</b> صادرة من مبادرة مايند سيت · رقم <bdi dir="ltr">${esc(c.serial)}</bdi></span></div>
 <div class="certscale" id="certScale"><div class="cert" id="cert" dir="rtl">
  <div class="cside"><div class="cnum"><span>رقم الشهادة</span><b dir="ltr">${esc(c.serial)}</b></div>
   <svg class="cring" viewBox="0 0 380 1000" aria-hidden="true"><g transform="rotate(-12 190 500)"><ellipse cx="190" cy="500" rx="150" ry="62" fill="none" stroke="#6B4EFF" stroke-width="6"/><ellipse cx="190" cy="500" rx="230" ry="94" fill="none" stroke="#B9A8FF" stroke-opacity=".35" stroke-width="2" stroke-dasharray="2 12" stroke-linecap="round"/><ellipse cx="190" cy="500" rx="320" ry="131" fill="none" stroke="#B9A8FF" stroke-opacity=".18" stroke-width="2"/></g><path d="M190 455 C193.6 483.8 204.4 494.6 233.2 498.2 C204.4 501.8 193.6 512.6 190 541.4 C186.4 512.6 175.6 501.8 146.8 498.2 C175.6 494.6 186.4 483.8 190 455Z" fill="#D4F24A"/></svg>
   <div class="cqr">${qr ? `<div class="qrw">${qr}</div>` : ''}<p>امسح الرمز للتحقق<br>من صحة الشهادة</p></div></div>
  <div class="cmain"><div class="ctop"><p class="cslo">وعــي • تجربــة • تــمكين</p><img src="/assets/logo-light.svg" alt="مايند سيت"></div>
   <h1>شهادة حضـور</h1><p class="cl">تُمنح هذه الشهادة إلى</p><p class="cname">${esc(c.full_name)}</p><i class="cbar"></i>
   <p class="cl">تقديراً لحضور ${CTYPE[c.type] || 'فعالية'}</p><p class="cev">«${esc(c.title)}»</p>
   <div class="cmeta"><div><span>التاريخ</span><b>${date}</b></div>${c.duration ? `<div><span>المدة</span><b>${esc(c.duration)}</b></div>` : ''}${c.place ? `<div><span>المكان</span><b>${esc(c.place)}</b></div>` : ''}</div>
   <div class="cfoot"><div class="csig"><img src="/assets/signature.png" alt="توقيع رئيس المبادرة"><i></i><b>ميثم بن أحمد الشيدي</b><span>رئيس مبادرة مايند سيت</span></div><p class="clic">مبادرة مرخّصة من<br>وزارة الثقافة والرياضة والشباب<br>ترخيص رقم 437/2023</p></div></div>
 </div></div>
 <div class="tact certact"><button class="btn b-vio" data-certprint>${ic('download', 20)}حفظ PDF / طباعة A4</button><button class="btn b-line" data-qrcopy="${esc(url)}">${ic('link', 20)}نسخ رابط التحقق</button>${mine ? '<a class="btn b-line" href="#mine">فعالياتي</a>' : ''}</div>
 <p class="mute" style="text-align:center;font-size:14px">${mine ? 'عند الحفظ اختر «حفظ كـ PDF»، والمقاس A4 أفقي بدون هوامش.' : ''}</p></div>`;
  fitCert()
}
function fitCert() { const w = $('#certScale'), c = $('#cert'); if (!w || !c) return; const k = w.clientWidth / 1414; c.style.transform = `scale(${k})`; w.style.height = `${1000 * k}px` }
window.addEventListener('resize', fitCert);
let scanStream = null, scanRaf = 0;
function stopScan() { cancelAnimationFrame(scanRaf); if (scanStream) scanStream.getTracks().forEach(t => t.stop()); scanStream = null }
async function openScanner() {
  openInfo(`${xBtn}<h2 id="infoT">امسح رمز الحضور</h2><p class="mute">وجّه الكاميرا إلى رمز QR المعروض في القاعة.</p><div class="scanbox"><video id="scanV" playsinline muted></video><i class="scanframe"></i></div><p class="mute" id="scanMsg" role="status" style="text-align:center;margin-top:12px"></p>`);
  try { await loadJs('/assets/vendor/jsQR.js'); scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }) }
  catch (err) { const m = $('#scanMsg'); if (m) m.textContent = 'تعذّر فتح الكاميرا. اسمح للموقع باستخدامها من إعدادات المتصفح، أو امسح الرمز بكاميرا جوالك مباشرة.'; return }
  const v = $('#scanV'); if (!v || !$('#info').classList.contains('on')) return stopScan(); v.srcObject = scanStream; try { await v.play() } catch (e) { }
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  const tick = () => {
    if (!scanStream || !$('#info').classList.contains('on') || !document.contains(v)) return stopScan();
    if (v.readyState >= 2 && v.videoWidth) { const w = 480, h = Math.round(v.videoHeight * w / v.videoWidth); c.width = w; c.height = h; x.drawImage(v, 0, 0, w, h); const r = window.jsQR(x.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' }); if (r) { const p = parseCheckin(r.data); if (p) { stopScan(); doCheckin(p.id, p.code); return } $('#scanMsg').textContent = 'هذا الرمز ليس رمز حضور مايند سيت.' } }
    scanRaf = requestAnimationFrame(tick)
  };
  tick()
}
async function upd(table, id, patch, okMsg, icon = 'check') { const { error } = await sb.from(table).update(patch).eq('id', id); if (error) { toast(errMsg(error), 'info'); return false } if (okMsg) toast(okMsg, icon); await refresh(); return true }

document.addEventListener('click', async ev => {
  const t = ev.target.closest('button,a');
  if (!t) { if (ev.target === $('#drw')) closeDrawer(); else if (ev.target.classList.contains('dlg')) { ev.target.classList.remove('on'); if (ev.target.id === 'auth') pending = null } return }
  const d = t.dataset;
  if ('x' in d) { if (t.closest('#drw')) closeDrawer(); else closeDlgs(); return }
  if ('eye' in d) { const i = t.parentElement.querySelector('input'); const sh = i.type === 'password'; i.type = sh ? 'text' : 'password'; t.setAttribute('aria-pressed', sh); t.setAttribute('aria-label', sh ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'); return }
  if (t.closest('#dpan') && t.tagName === 'A') { ev.preventDefault(); go(t.getAttribute('href').slice(1)); return }
  if (d.open) openAuth(d.open);
  else if ('drawer' in d) openDrawer();
  else if (d.reg) register(d.reg, t); else if (d.cancel) cancel(d.cancel, t);
  else if (d.evinfo) { closeDrawer(); evInfo(d.evinfo) }
  else if (d.lesson) { if (need({ t: 'lesson', id: d.lesson }, 'الدروس المجانية متاحة بعد تسجيل الدخول.')) lessonInfo(d.lesson) }
  else if (d.watched) { const w = [...new Set([...me.watched, d.watched])]; const { error } = await sb.from('profiles').update({ watched: w }).eq('id', me.id); if (error) { toast(errMsg(error), 'info'); return } me.watched = w; toast('أحسنت، سُجّل الدرس ضمن ما شاهدته', 'check'); lessonInfo(d.watched); rerender() }
  else if (d.work) { if (need({ t: 'work', id: d.work }, 'سجّل دخولك لعرض تفاصيل الأعمال والتفاعل معها.')) workInfo(d.work) }
  else if (d.like) { const w = db.works.find(x => x.id === d.like); await busy(t, async () => { const r = w.liked.length ? await sb.from('work_likes').delete().eq('work_id', w.id).eq('user_id', me.id) : await sb.from('work_likes').insert({ work_id: w.id, user_id: me.id }); if (r.error) { toast(errMsg(r.error), 'info'); return } await reload(); workInfo(w.id); rerender() }) }
  else if ('submit' in d) { if (need({ t: 'submit', id: d.submit || '' }, 'سجّل دخولك لعرض ما أنجزته في الفعاليات.')) { closeDlgs(); openSubmit(d.submit) } }
  else if (d.ics) ics(d.ics);
  else if (d.wkdel) { const w = db.works.find(x => x.id === d.wkdel); if (!w || !confirm(`حذف «${w.title}» نهائياً؟ لا يمكن التراجع عن الحذف.`)) return; await busy(t, async () => { const { error } = await sb.from('works').delete().eq('id', w.id); if (error) { toast(errMsg(error), 'info'); return } const m = w.img && w.img.match(/\/public\/works\/(.+)$/); if (m) await sb.storage.from('works').remove([decodeURIComponent(m[1])]); closeDlgs(); toast('حُذف العمل', 'trash'); await refresh() }) }
  else if (d.onci) doCheckin(d.onci, null);
  else if ('scan' in d) { if (need({ t: 'go', id: 'mine' }, 'سجّل دخولك أولاً ثم امسح رمز الحضور.')) openScanner() }
  else if (d.fb) fbForm(d.fb);
  else if (d.qr) showQR(d.qr, false, t);
  else if (d.qrnew) { if (!confirm('تجديد الرمز يُبطل الرمز القديم وأي نسخة مطبوعة منه. متابعة؟')) return; showQR(d.qrnew, true, t) }
  else if (d.qrcopy) navigator.clipboard?.writeText(d.qrcopy).then(() => toast('نُسخ رابط الحضور', 'link'), () => toast('تعذّر النسخ', 'info'));
  else if ('qrprint' in d) { const st = document.createElement('style'); st.textContent = '@page{size:A4 portrait;margin:12mm}'; document.head.appendChild(st); document.body.classList.add('qrprint'); print(); setTimeout(() => { document.body.classList.remove('qrprint'); st.remove() }, 500) }
  else if ('certprint' in d) { const st = document.createElement('style'); st.textContent = '@page{size:A4 landscape;margin:0}'; document.head.appendChild(st); document.body.classList.add('certprint'); print(); setTimeout(() => { document.body.classList.remove('certprint'); st.remove() }, 500) }
  else if (d.rate) { $$('[data-rate]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.rate <= +d.rate)); $('#fFb').rating.value = d.rate }
  else if (d.slide !== undefined) { setSlide(+d.slide); startCar() }
  else if (d.next) { setSlide(ci + (+d.next)); startCar() }
  else if (d.f) { filt = d.f; $$('[data-f]').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === filt)); const tr = $('#track'); if (tr) tr.innerHTML = journeyCards(); const el = $('#elist'); if (el) el.innerHTML = eventsList() }
  else if (d.scroll) { const tr = $('#track'); tr.scrollBy({ left: (+d.scroll) * Math.min(350, tr.clientWidth * .85), behavior: reduce ? 'auto' : 'smooth' }) }
  else if (d.wtab) { wtab = d.wtab; rerender() }
  else if (d.ctab) { ctab = d.ctab; rerender() }
  else if (d.agm) { agM += +d.agm; if (agM > 12) { agM = 1; agY++ } if (agM < 1) { agM = 12; agY-- } agSel = null; reAgenda() }
  else if (d.agjump) { const x = pd(d.agjump); agY = x.y; agM = x.m; agSel = null; reAgenda() }
  else if (d.day) { agSel = agSel === d.day ? null : d.day; reAgenda() }
  else if ('evnew' in d) openEv('');
  else if (d.evedit) openEv(d.evedit);
  else if (d.lsedit !== undefined) lsForm(d.lsedit);
  else if (d.fqedit !== undefined) fqForm(d.fqedit);
  else if (d.fqdel) { if (!confirm('حذف هذا السؤال نهائياً؟')) return; const { error } = await sb.from('faqs').delete().eq('id', d.fqdel); if (error) toast(errMsg(error), 'info'); else { toast('حُذف السؤال', 'close'); await refresh() } }
  else if (d.stdel) { if (!confirm(`إزالة ${d.stdel} من الفريق؟`)) return; const { error } = await sb.rpc('remove_staff', { p_email: d.stdel }); if (error) toast(errMsg(error), 'info'); else { toast('أُزيل الإداري', 'close'); await refresh() } }
  else if (d.close) busy(t, () => upd('events', d.close, { status: 'closed' }, 'أُغلق التسجيل', 'lock'));
  else if (d.reopen) busy(t, () => upd('events', d.reopen, { status: 'pub' }, 'أُعيد فتح التسجيل', 'date'));
  else if (d.ok) busy(t, () => upd('events', d.ok, { status: 'pub' }, 'اعتُمدت الفعالية ونُشرت', 'approve'));
  else if (d.rej) busy(t, () => upd('events', d.rej, { status: 'rej' }, 'رُفضت الفعالية', 'close'));
  else if (d.wok) busy(t, () => upd('works', d.wok, { status: 'ok' }, 'قُبل العمل ونُشر', 'showcase'));
  else if (d.wrej) busy(t, () => upd('works', d.wrej, { status: 'rej' }, 'لم يُقبل العمل', 'close'));
  else if ('out' in d) { await sb.auth.signOut(); closeDrawer(); toast('تم تسجيل الخروج', 'logout') }
  else if (t.id === 'evImgX') { evImg = ''; evImgDirty = true; pvImg() }
  else if (t.id === 'wkImgX') { wkImg = ''; pvWk() }
  else if (t.id === 'gBtn') { if (!GOOGLE_ENABLED) { $('#eG').textContent = 'الدخول بحساب Google غير مفعّل بعد. استخدم البريد وكلمة المرور.'; return } const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } }); if (error) $('#eG').textContent = 'تعذّر فتح الدخول بحساب Google.' }
  else if (t.id === 'reConf') { const em = String($('#fIn').email.value || '').trim().toLowerCase(); await busy(t, async () => { const { error } = await sb.auth.resend({ type: 'signup', email: em, options: { emailRedirectTo: location.origin } }); $('#eIn').textContent = !error ? 'أرسلنا رابط تفعيل جديد. افتح أحدث رسالة في بريدك (وشيّك على البريد غير المرغوب).' : /after (\d+) seconds/.test(error.message) ? `انتظر ${error.message.match(/after (\d+) seconds/)[1]} ثانية ثم حاول مرة أخرى.` : 'تعذّر الإرسال الآن، حاول بعد دقائق.' }) }
  else if (t.id === 'forgot') { const em = String($('#fIn').email.value || '').trim(); if (!EMAIL.test(em)) { $('#eIn').textContent = 'اكتب بريدك الإلكتروني أولاً، ثم اضغط «نسيت كلمة المرور؟».'; return } await busy(t, async () => { const { error } = await sb.auth.resetPasswordForEmail(em, { redirectTo: location.origin }); $('#eIn').textContent = !error ? 'أرسلنا رابط تعيين كلمة المرور إلى بريدك. افتح أحدث رسالة فقط، مرة واحدة.' : /after (\d+) seconds/.test(error.message) ? `انتظر ${error.message.match(/after (\d+) seconds/)[1]} ثانية ثم اطلب الرابط مرة أخرى.` : /rate|limit/i.test(error.message) ? 'وصلنا الحد المسموح من الرسائل في الساعة. حاول بعد ساعة.' : 'تعذّر الإرسال الآن، حاول بعد دقائق.' }) }
  else if (t.id === 'copy') { const rs = db.regs.filter(r => r.ev === selEv && r.st !== 'cx'); const csv = '﻿الاسم,الإيميل,الهاتف,من أين,الحالة,الحضور,التقييم\n' + rs.map(r => [r.name, r.email || '', r.phone || '', r.from || '', r.st === 'ok' ? 'مؤكد' : 'انتظار', r.att ? 'حضر' : '', (db.fb.find(f => f.ev === r.ev && f.uid === r.uid) || {}).rating || ''].map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n'); navigator.clipboard?.writeText(csv).then(() => toast('نُسخت القائمة', 'check'), () => toast('تعذّر النسخ', 'info')) }
  else if (t.id === 'copyRep') { navigator.clipboard?.writeText(reportText()).then(() => toast('نُسخ التقرير', 'check'), () => toast('تعذّر النسخ', 'info')) }
  else if (t.closest('#tIn')) setTab('in'); else if (t.closest('#tUp')) setTab('up');
});
document.addEventListener('change', async ev => {
  const t = ev.target, d = t.dataset;
  if (t.id === 'selEv') { selEv = t.value; rerender() }
  else if (d.att) { t.disabled = true; await upd('registrations', d.att, { attended: t.checked }, t.checked ? 'سُجّل الحضور' : 'أُلغي تسجيل الحضور', 'attendance') }
  else if (d.secon) { const v = { ...db.site.sec, [d.secon]: { ...sec(d.secon), on: t.checked } }; const { error } = await sb.from('site_settings').upsert({ key: 'sections', value: v }); if (error) { toast(errMsg(error), 'info'); t.checked = !t.checked; return } db.site.sec = v; toast(t.checked ? 'القسم ظاهر للزوار' : 'أُخفي القسم عن الزوار', t.checked ? 'eye' : 'lock') }
  else if (d.evshow) await upd('events', d.evshow, { hidden: !t.checked }, t.checked ? 'الفعالية ظاهرة' : 'أُخفيت الفعالية', 'eye');
  else if (d.lsshow) await upd('lessons', d.lsshow, { hidden: !t.checked }, t.checked ? 'الدرس ظاهر' : 'أُخفي الدرس', 'eye');
  else if (d.fqshow) await upd('faqs', d.fqshow, { hidden: !t.checked }, t.checked ? 'السؤال ظاهر' : 'أُخفي السؤال', 'eye');
  else if (d.wkshow) await upd('works', d.wkshow, { hidden: !t.checked }, t.checked ? 'العمل ظاهر' : 'أُخفي العمل', 'eye');
  else if (t.id === 'wkImg') { const f = t.files && t.files[0]; t.value = ''; readImg(f).then(u => { wkImg = u; pvWk() }, () => toast('تعذّرت قراءة الصورة. جرّب JPG أو PNG.', 'info')) }
  else if (t.id === 'evImg') { const f = t.files && t.files[0]; t.value = ''; readImg(f).then(u => { evImg = u; evImgDirty = true; pvImg() }, () => toast('تعذّرت قراءة الصورة. جرّب JPG أو PNG.', 'info')) }
});
document.addEventListener('input', ev => { if (ev.target.id === 'q') { q = ev.target.value.trim(); $('#elist').innerHTML = eventsList() } });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if ($('#drw').classList.contains('on')) closeDrawer(); else closeDlgs() }
  if (e.key === 'Tab') { const box = $('#drw.on .dpan') || $('.dlg.on .sheet'); if (!box) return; const f = [...box.querySelectorAll('button,a[href],input,select,textarea,summary')].filter(x => !x.disabled && x.offsetParent !== null); if (!f.length) return; if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus() } else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus() } }
});

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const sub = (id, fn) => $(id).addEventListener('submit', async e => { e.preventDefault(); const btn = e.target.querySelector('[type=submit]'); await busy(btn, () => fn(e.target, Object.fromEntries(new FormData(e.target)))) });
sub('#fIn', async (form, f) => {
  const em = String(f.email).trim().toLowerCase(), E = $('#eIn');
  if (!EMAIL.test(em)) { E.textContent = 'اكتب بريداً إلكترونياً صحيحاً.'; return }
  const { error } = await sb.auth.signInWithPassword({ email: em, password: f.pass || '' });
  if (!error) { E.textContent = ''; return }
  if (/confirm/i.test(error.message)) { E.innerHTML = 'فعّل حسابك من الرابط المرسل إلى بريدك أولاً. ما وصلك؟ <button type="button" class="lnk" id="reConf" style="color:var(--vio)">أعد إرسال الرابط</button>'; return }
  const { data: pendingStaff } = await sb.rpc('is_pending_staff', { p_email: em });
  if (pendingStaff) { E.textContent = ''; const s = $('#fSet'); s.reset(); s.email.value = em; $('#setWhy').textContent = `هذا أول دخول لك بالبريد ${em} ضمن فريق المبادرة. أنشئ كلمة مرور لتُحفظ لحسابك.`; $('#eSet').textContent = ''; setTab('set'); setTimeout(() => s.name.focus(), 50); return }
  E.textContent = 'البريد أو كلمة المرور غير صحيحة.'
});
sub('#fSet', async (form, f) => {
  const err = !String(f.name).trim() ? 'اكتب اسمك.' : String(f.pass).length < 8 ? 'كلمة المرور 8 أحرف على الأقل.' : f.pass !== f.pass2 ? 'كلمتا المرور غير متطابقتين.' : '';
  $('#eSet').textContent = err; if (err) return;
  const { data, error } = await sb.auth.signUp({ email: f.email, password: f.pass, options: { data: { name: String(f.name).trim() }, emailRedirectTo: location.origin } });
  if (error) { $('#eSet').textContent = /registered/i.test(error.message) ? 'هذا البريد مسجّل. استخدم «نسيت كلمة المرور؟».' : 'تعذّر إنشاء الحساب، حاول مرة أخرى.'; return }
  if (!data.session) { $('#eSet').textContent = ''; $('#setWhy').textContent = 'أرسلنا رابط التفعيل إلى بريدك. افتحه ثم ادخل بكلمة المرور.'; setTab('in') }
});
sub('#fUp', async (form, f) => {
  const em = String(f.email).trim().toLowerCase(), ph = String(f.phone || '').replace(/\s/g, ''), fr = String(f.from || '').trim();
  const err = !String(f.name).trim() ? 'اكتب اسمك الكامل.' : !EMAIL.test(em) ? 'اكتب بريداً إلكترونياً صحيحاً.' : String(f.pass).length < 8 ? 'كلمة المرور 8 أحرف على الأقل.' : !/^\+?\d{8,15}$/.test(ph) ? 'اكتب رقم هاتف صحيحاً (8 أرقام على الأقل).' : !fr ? 'اكتب من أين أنت.' : !f.consent ? 'وافق على حفظ بياناتك لإكمال التسجيل.' : '';
  $('#eUp').textContent = err; if (err) return;
  const { data: staffEmail } = await sb.rpc('is_pending_staff', { p_email: em });
  if (staffEmail) { $('#eUp').textContent = 'هذا البريد مخصص لفريق المبادرة. استخدم «لدي حساب».'; return }
  const { data, error } = await sb.auth.signUp({ email: em, password: f.pass, options: { data: { name: String(f.name).trim(), phone: ph, from_place: fr, consent: 'true' }, emailRedirectTo: location.origin } });
  if (error) { $('#eUp').textContent = /registered|exists/i.test(error.message) ? 'هذا البريد مسجّل. استخدم «لدي حساب».' : /rate|limit/i.test(error.message) ? 'ضغط كبير على التسجيل الآن، حاول بعد دقيقة.' : 'تعذّر إنشاء الحساب، حاول مرة أخرى.'; return }
  if (data.user && !data.user.identities?.length) { $('#eUp').textContent = 'هذا البريد مسجّل. استخدم «لدي حساب».'; return }
  if (!data.session) { setTab('in'); $('#eIn').textContent = 'أرسلنا رابط التفعيل إلى بريدك. افتحه ثم ادخل.'; }
});
sub('#fDone', async (form, f) => {
  const ph = String(f.phone || '').replace(/\s/g, ''), fr = String(f.from || '').trim();
  const err = !/^\+?\d{8,15}$/.test(ph) ? 'اكتب رقم هاتف صحيحاً (8 أرقام على الأقل).' : !fr ? 'اكتب من أين أنت.' : ''; $('#eDone').textContent = err; if (err) return;
  const { error } = await sb.from('profiles').update({ phone: ph, from_place: fr }).eq('id', me.id); if (error) { $('#eDone').textContent = errMsg(error); return }
  me.phone = ph; me.from = fr; await afterLogin()
});
sub('#fNew', async (form, f) => {
  if (String(f.pass).length < 8) { $('#eNew').textContent = 'كلمة المرور 8 أحرف على الأقل.'; return }
  const { error } = await sb.auth.updateUser({ password: f.pass }); if (error) { $('#eNew').textContent = 'تعذّر الحفظ، اطلب رابطاً جديداً.'; return }
  RECOVERY = false; $('#auth').classList.remove('on'); toast('حُفظت كلمة المرور الجديدة', 'lock'); cur = ''; if (me && me.role !== 'visitor') go(START[me.role]); else route()
});
sub('#fWk', async (form, f) => {
  const link = String(f.link || '').trim();
  const err = !String(f.title).trim() ? 'اكتب عنوان العمل.' : String(f.desc).trim().length < 20 ? 'اكتب وصفاً من 20 حرفاً على الأقل.' : link && !/^https:\/\/\S+\.\S+/.test(link) ? 'الرابط يجب أن يبدأ بـ https://' : '';
  $('#eWk').textContent = err; if (err) return;
  let image_url = '';
  if (wkImg) { $('#eWk').textContent = 'جارٍ رفع الصورة…'; try { image_url = await uploadWorkImg(wkImg) } catch (e) { $('#eWk').textContent = 'تعذّر رفع الصورة. جرّب صورة أصغر أو أرسل بدون صورة.'; return } $('#eWk').textContent = '' }
  const { error } = await sb.from('works').insert({ event_id: f.ev || null, kind: f.kind, title: String(f.title).trim(), description: String(f.desc).trim(), link, image_url, author_name: me.name, user_id: me.id });
  if (error) { $('#eWk').textContent = errMsg(error); return }
  $('#wkd').classList.remove('on'); toast('أُرسل عملك للمراجعة، وستجده في «أعمالي»', 'upload'); wtab = 'mine'; await reload(); go('works')
});
sub('#fEv', async (form, f) => {
  const err = !String(f.title).trim() ? 'اكتب عنوان الفعالية.' : !String(f.place).trim() ? 'اكتب مكان الفعالية.' : !f.start ? 'حدّد تاريخ البداية.' : f.end && f.end < f.start ? 'تاريخ النهاية قبل تاريخ البداية.' : !f.t1 || !f.t2 || f.t2 <= f.t1 ? 'وقت النهاية يجب أن يكون بعد وقت البداية.' : f.dl && f.dl > f.start ? 'آخر موعد للتسجيل يجب أن يكون قبل بداية الفعالية.' : String(f.desc).trim().length < 10 ? 'اكتب وصفاً أوضح (10 أحرف على الأقل).' : '';
  $('#eEv').textContent = err; if (err) return;
  let poster_url = evImg && !evImg.startsWith('data:') ? evImg : '';
  if (evImgDirty && evImg.startsWith('data:')) { try { $('#eEv').textContent = 'جارٍ رفع الملصق… قد يستغرق حتى دقيقة، لا تغلق النافذة.'; poster_url = await uploadPoster(evImg) } catch (e) { console.error('poster upload', e); $('#eEv').textContent = 'تعذّر رفع الملصق. حاول مرة أخرى أو احفظ بدون صورة.'; return } }
  const row = { type: f.type, title: f.title.trim(), description: f.desc.trim(), place: f.place.trim(), start_date: f.start, end_date: f.end || null, t1: f.t1, t2: f.t2, deadline: f.dl || null, duration: String(f.dur || '').trim(), days_note: String(f.note || '').trim(), seats: Math.max(1, +f.seats || 30), tags: String(f.tags || '').split(/[,،]/).map(s => s.trim()).filter(Boolean).slice(0, 4), poster_url };
  const { error } = f.id ? await sb.from('events').update(row).eq('id', f.id) : await sb.from('events').insert(row);
  if (error) { $('#eEv').textContent = errMsg(error); return }
  $('#evd').classList.remove('on'); toast(f.id ? 'حُفظت التعديلات' : me.role === 'manager' ? 'نُشرت الفعالية' : 'أُرسلت الفعالية للمدير للاعتماد', f.id ? 'check' : 'approve'); await refresh()
});
document.addEventListener('submit', async e => {
  if (e.target.id === 'fFb') { e.preventDefault(); const f = e.target, btn = f.querySelector('[type=submit]'), v = Object.fromEntries(new FormData(f)); if (!v.rating || !v.benefit || !v.rec) { $('#eFb').textContent = 'أجب عن الأسئلة الثلاثة الأولى.'; return } await busy(btn, async () => { const { data: tk, error } = await sb.rpc('submit_feedback', { p_event: f.dataset.ev, p_rating: +v.rating, p_benefit: v.benefit, p_recommend: v.rec, p_next: String(v.next || '').trim(), p_name: String(v.cname || '').trim(), p_comment: String(v.comment || '').trim(), p_improve: String(v.improve || '').trim() }); if (error) { $('#eFb').textContent = errMsg(error); return } await reload(); rerender(); openInfo(`${xBtn}<div class="ckres"><span class="ckok">${ic('certificate', 44)}</span><h2 id="infoT">شكراً، شهادتك جاهزة</h2><p class="mute">احفظها PDF أو اطبعها على ورق A4.</p><a class="btn b-vio" href="#cert/${esc(tk)}" data-x style="width:100%">عرض الشهادة</a></div>`) }); return }
  const id = e.target.id; if (!['fPro', 'fSite', 'fLs', 'fFq', 'fStaff'].includes(id)) return; e.preventDefault();
  const btn = e.target.querySelector('[type=submit]'), f = Object.fromEntries(new FormData(e.target));
  await busy(btn, async () => {
    if (id === 'fPro') { const n = String(f.name).trim(); if (!n) { toast('اكتب الاسم', 'info'); return } const patch = me.role === 'visitor' ? { name: n, phone: String(f.phone || '').trim(), from_place: String(f.from || '').trim() } : { name: n }; const { error } = await sb.from('profiles').update(patch).eq('id', me.id); if (error) { toast(errMsg(error), 'info'); return } Object.assign(me, { name: n, phone: patch.phone ?? me.phone, from: patch.from_place ?? me.from }); toast('حُفظت التغييرات', 'check'); await refresh() }
    else if (id === 'fSite') { const v = {}; Object.keys(SEC0).forEach(k => { v[k] = { ...sec(k), title: String(f[k + '_title'] || '').trim() || SEC0[k].title, sub: String(f[k + '_sub'] || '').trim() } }); const r1 = await sb.from('site_settings').upsert({ key: 'sections', value: v }), r2 = await sb.from('site_settings').upsert({ key: 'footer', value: { l1: String(f.l1 || '').trim(), l2: String(f.l2 || '').trim() } }); if (r1.error || r2.error) { toast(errMsg(r1.error || r2.error), 'info'); return } toast('حُفظت النصوص', 'check'); await refresh() }
    else if (id === 'fLs') { const lid = e.target.dataset.id, v = String(f.video || '').trim(); const err = !String(f.title).trim() ? 'اكتب عنوان الدرس.' : !ytId(v) ? 'ضع رابط فيديو من يوتيوب (youtube.com أو youtu.be).' : ''; $('#eLs').textContent = err; if (err) return; const row = { title: f.title.trim(), minutes: Math.max(1, +f.mins || 3), video_url: v, points: String(f.pts || '').split('\n').map(s => s.trim()).filter(Boolean) }; const { error } = lid ? await sb.from('lessons').update(row).eq('id', lid) : await sb.from('lessons').insert({ ...row, icon: 'video', sort: db.lessons.length + 1 }); if (error) { $('#eLs').textContent = errMsg(error); return } closeDlgs(); toast('حُفظ الدرس', 'video'); await refresh() }
    else if (id === 'fFq') { const fid = e.target.dataset.id; if (!String(f.q).trim() || !String(f.a).trim()) { $('#eFq').textContent = 'اكتب السؤال والجواب.'; return } const row = { q: f.q.trim(), a: f.a.trim() }; const { error } = fid ? await sb.from('faqs').update(row).eq('id', fid) : await sb.from('faqs').insert({ ...row, sort: db.faq.length + 1 }); if (error) { $('#eFq').textContent = errMsg(error); return } closeDlgs(); toast('حُفظ السؤال', 'faq'); await refresh() }
    else if (id === 'fStaff') { const em = String(f.email || '').trim().toLowerCase(); if (!EMAIL.test(em)) { $('#eSt').textContent = 'اكتب بريداً إلكترونياً صحيحاً.'; return } if (db.staff.some(s => s.email === em)) { $('#eSt').textContent = 'هذا البريد مضاف مسبقاً.'; return } const { error } = await sb.rpc('add_staff', { p_email: em }); if (error) { $('#eSt').textContent = errMsg(error); return } $('#eSt').textContent = ''; toast('أُضيف الإداري. سيُنشئ كلمة مروره عند أول دخول', 'team'); await refresh() }
  })
});
window.addEventListener('hashchange', route);

/* ---------- التشغيل ---------- */
$('#shell').innerHTML = '<main id="main"><div class="wrap page"><p class="mute">جارٍ التحميل…</p></div></main>';
let booted = false;
sb.auth.onAuthStateChange((event, session) => {
  setTimeout(async () => {
    if (event === 'PASSWORD_RECOVERY') RECOVERY = true;
    if (event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') return;
    const prev = me?.id;
    await loadMe(session?.user || null);
    await reload();
    if (/access_token|type=/.test(location.hash)) history.replaceState(null, '', location.pathname + '#home');
    if (RECOVERY && me) { booted = true; cur = ''; route(); openAuth('new'); return }
    if (event === 'SIGNED_IN' && me && me.id !== prev && booted) { await afterLogin(); return }
    if (event === 'INITIAL_SESSION' && me && me.role === 'visitor' && (!me.phone || !me.from)) { cur = ''; route(); await afterLogin(); booted = true; return }
    booted = true; cur = ''; route()
    if (LINK_ERR && !me) { openAuth('in'); $('#eIn').textContent = 'الرابط منتهي أو استُخدم من قبل. اكتب بريدك واطلب رابطاً جديداً من «نسيت كلمة المرور؟».' }
  }, 0)
});
