'use strict';
/* مدير المشروع — PWA آيفون. البيانات من data.js: window.GAME_DATA */
const DATA = (typeof window !== 'undefined' && window.GAME_DATA) || { questions: [], events: [], projects: [] };
const QUESTIONS = Array.isArray(DATA.questions) ? DATA.questions : [];
const EVENTS = Array.isArray(DATA.events) ? DATA.events : [];
const PROJECTS = Array.isArray(DATA.projects) ? DATA.projects : [];
const $ = (s, r) => (r || document).querySelector(s);
const app = $('#app'), backBtn = $('#backBtn');

/* ---------- اللغات: اللعبة كلها تتقلب للغة المختارة ---------- */
const LANGS = [['ar','العربية'],['en','English'],['fr','Français'],['es','Español'],['de','Deutsch']];
let LANG = 'ar';
const _sortedKeys = {};
function templateOf(s){ return String(s).replace(/«[^»]*»/g,'«X»').replace(/[0-9]+(\.[0-9]+)?/g,'#'); }
function tr(s){
  if(s==null || LANG==='ar') return s;
  const dict = (window.LANG_DICTS||{})[LANG]; if(!dict) return s;
  s = String(s);
  if(dict[s]) return dict[s];
  const t = templateOf(s);
  if(dict[t]){
    const quoted = s.match(/«[^»]*»/g)||[];
    const numbers = s.replace(/«[^»]*»/g,'«X»').match(/[0-9]+(\.[0-9]+)?/g)||[];
    let out = dict[t];
    quoted.forEach(q=>{ const name=q.slice(1,-1); out=out.replace('«X»','«'+(dict[name]||name)+'»'); });
    numbers.forEach(n=>{ out=out.replace('#',n); });
    return out;
  }
  if(!_sortedKeys[LANG]) _sortedKeys[LANG]=Object.keys(dict).sort((a,b)=>b.length-a.length);
  let out=s;
  for(const k of _sortedKeys[LANG]){ if(k.length>=2 && out.includes(k)) out=out.split(k).join(dict[k]); }
  return out;
}
function applyLang(){
  document.documentElement.lang = LANG;
  document.documentElement.dir = LANG==='ar' ? 'rtl' : 'ltr';
  const brand=document.querySelector('.brand strong'); if(brand) brand.textContent=tr('مدير المشروع');
  const foot=document.querySelector('.footer'); if(foot) foot.textContent=tr('أسئلة تدريبية أصلية بأسلوب الامتحان — ليست مواد رسمية من AACE أو PMI، والنتيجة تقدير تدريبي لا ضمان نجاح.');
  const back=document.getElementById('backBtn'); if(back) back.setAttribute('aria-label',tr('رجوع'));
}
const esc = (v) => tr(String(v == null ? '' : v)).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/* نسخة من السؤال بخيارات مخلوطة عشوائيًا؛ مؤشر الصحيحة يتبع النص، والترتيب ثابت طوال العرض والمراجعة */
function shuffledQuestion(q) {
  const order = shuffle((q.options || []).map((_, i) => i));
  return Object.assign({}, q, { options: order.map(i => q.options[i]), correct: order.indexOf(q.correct) });
}
function seededShuffle(a, seed) { a = a.slice(); let s = seed >>> 0; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ---------- الحفظ ---------- */
const KEY = 'pmg_iphone_v1';
const DEFAULTS = { points: 0, streak: 0, lastDay: '', achievements: [], unlocked: 1, bestProject: {}, history: [], mistakes: [], answered: 0, correct: 0, examsDone: 0, projectsWon: 0, dailyDone: '', lang: 'ar' };
let S = load(); LANG = S.lang || 'ar';
function load() { try { return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return Object.assign({}, DEFAULTS); } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} $('#headerPoints').textContent = '⭐ ' + S.points; }
function title() { const p = S.points; return p >= 8000 ? 'مدير تجاري ومطالبات' : p >= 5000 ? 'خبير تخطيط ومطالبات' : p >= 3000 ? 'مدير تخطيط أول' : p >= 1500 ? 'مدير تخطيط' : p >= 600 ? 'مهندس تخطيط أول' : 'مهندس تخطيط'; }
function touchStreak() {
  const today = new Date(); const key = today.toISOString().slice(0, 10);
  if (S.lastDay === key) return;
  const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  S.streak = (S.lastDay === y) ? S.streak + 1 : 1; S.lastDay = key;
}
const ACHIEVEMENTS = [
  { id: 'first_exam', ico: '🎓', name: 'أول امتحان', desc: 'أكمل أي امتحان أو تحدي', test: () => S.examsDone >= 1 },
  { id: 'full_psp', ico: '🏆', name: 'محاكاة كاملة', desc: 'أكمل محاكاة PSP الـ119 + Memo', test: () => S.history.some(h => h.mode === 'full') },
  { id: 'score80', ico: '🎯', name: 'فوق الثمانين', desc: 'حقق 80% أو أكثر في امتحان', test: () => S.history.some(h => h.pct >= 80) },
  { id: 'answered100', ico: '📚', name: 'مئة سؤال', desc: 'أجب عن 100 سؤال', test: () => S.answered >= 100 },
  { id: 'answered500', ico: '🧠', name: 'خمسمئة سؤال', desc: 'أجب عن 500 سؤال', test: () => S.answered >= 500 },
  { id: 'streak3', ico: '🔥', name: 'ثلاثة أيام', desc: 'سلسلة نشاط 3 أيام', test: () => S.streak >= 3 },
  { id: 'streak7', ico: '🌟', name: 'أسبوع كامل', desc: 'سلسلة نشاط 7 أيام', test: () => S.streak >= 7 },
  { id: 'project1', ico: '🏗️', name: 'أول مشروع يُسلَّم', desc: 'اربح مشروعًا في المحاكاة', test: () => S.projectsWon >= 1 },
  { id: 'project_all', ico: '👑', name: 'سلّم الثلاثة', desc: 'اربح المشاريع الثلاثة', test: () => S.projectsWon >= 3 },
  { id: 'points3000', ico: '💎', name: '3000 نقطة', desc: 'اجمع 3000 نقطة', test: () => S.points >= 3000 }
];
function checkAchievements() { let fresh = []; ACHIEVEMENTS.forEach(a => { if (!S.achievements.includes(a.id) && a.test()) { S.achievements.push(a.id); fresh.push(a); } }); return fresh; }
function achHtml(fresh) { return fresh && fresh.length ? '<div class="explain good"><b>🏅 إنجاز جديد:</b> ' + fresh.map(a => a.ico + ' ' + esc(a.name)).join(' · ') + '</div>' : ''; }

/* ---------- تنقل ---------- */
let timerId = null;
function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }
function show(html, canBack) { stopTimer(); app.innerHTML = LANG==='ar' ? html : tr(html); backBtn.classList.toggle('hidden', !canBack); window.scrollTo(0, 0); }
backBtn.onclick = () => home();

function sourceCounts() { const c = { PSP: 0, PMP: 0, SP: 0, RMP: 0, CCP: 0 }; QUESTIONS.forEach(q => { const s = String(q.source || '').toUpperCase(); if (c[s] != null) c[s]++; }); return c; }
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; });

function home() {
  const c = sourceCounts();
  const missing = !QUESTIONS.length;
  show(`
  <section class="hero"><h1>أهلًا يا ${esc(title())} 👋</h1>
    <p>محاكاة PSP وCCP كاملة بالميمو، تدريب من بنوك PSP وPMP وSP وRMP وCCP، ومحاكاة مشاريع أسبوعًا بأسبوع — قراراتك تصنع النتيجة.</p>
    <div class="stats">
      <div class="stat"><b>${S.points}</b><span>نقطة</span></div>
      <div class="stat"><b>🔥 ${S.streak}</b><span>يوم متتالٍ</span></div>
      <div class="stat"><b>${QUESTIONS.length}</b><span>سؤال في البنك</span></div>
      <div class="stat"><b>${S.answered}</b><span>سؤال أجبت عنه</span></div>
    </div>
    <div class="chips" style="position:relative;z-index:1;margin-top:12px">
      <span class="tag amber">PSP: ${c.PSP}</span><span class="tag">PMP: ${c.PMP}</span><span class="tag">SP: ${c.SP}</span><span class="tag">RMP: ${c.RMP}</span><span class="tag">CCP: ${c.CCP}</span>
      <span class="tag">أحداث مشروع: ${EVENTS.length}</span><span class="tag">مشاريع: ${PROJECTS.length}</span>
    </div>
  </section>
  ${missing ? '<div class="notice warn"><b>⚠️ ملف البيانات data.js غير موجود أو فارغ.</b><br>اللعبة جاهزة، لكن الأسئلة والأحداث والمشاريع تأتي من <b>data.js</b> بجانب هذه الصفحة. ضعه في نفس المجلد ثم حدّث الصفحة.</div>' : ''}
  ${!isStandalone() ? `<div class="notice">📲 <b>للتثبيت على آيفون:</b> افتح الصفحة في Safari ← زر المشاركة ← «إضافة إلى الشاشة الرئيسية». ${deferredInstall ? '<button class="btn amber" id="installBtn">تثبيت التطبيق</button>' : ''}</div>` : ''}
  <div class="notice">🌐 <b>اللغة / Language / Langue / Idioma / Sprache</b><div class="chips" style="margin-top:8px">${LANGS.map(([code,name])=>`<button class="tag ${LANG===code?'amber':''}" data-lang="${code}">${LANG===code?'✓ ':''}${name}</button>`).join('')}</div></div>
  <div class="grid">
    <button class="action primary" data-go="full"><span class="ico">🏆</span><b>محاكاة PSP كاملة</b><span>119 سؤالًا (36 Planning + 83 Scheduling) + Memo — 5 ساعات</span></button>
    <button class="action blue" data-go="quick"><span class="ico">⚡</span><b>محاكاة سريعة</b><span>30 سؤال PSP في 75 دقيقة</span></button>
    <button class="action" data-go="daily"><span class="ico">📅</span><b>التحدي اليومي</b><span>10 أسئلة تتجدد كل يوم${S.dailyDone === new Date().toISOString().slice(0,10) ? ' — أنجزته اليوم ✅' : ''}</span></button>
    <button class="action" data-go="training"><span class="ico">🎯</span><b>تدريب بشرح فوري</b><span>حسب المصدر أو المجال، شرح بعد كل إجابة</span></button>
    <button class="action" data-go="projects"><span class="ico">🏗️</span><b>محاكاة مشروع</b><span>3 مشاريع مقفلة بالتتابع — أسبوع بأسبوع وGantt وقرارات</span></button>
    <button class="action" data-go="curriculum"><span class="ico">🗺️</span><b>خريطة المناهج</b><span>PSP وPMP وSP وRMP وCCP ومجالاتها ونسبها</span></button>
    <button class="action" data-go="history"><span class="ico">📈</span><b>سجل النتائج</b><span>${S.history.length} نتيجة محفوظة على هذا الجهاز</span></button>
    <button class="action" data-go="mistakes"><span class="ico">🔁</span><b>مراجعة الأخطاء</b><span>${S.mistakes.length} سؤال أخطأت فيه مؤخرًا</span></button>
    ${Object.values(CERT_SPECS).map(spec => `
    <button class="action primary" data-cert-full="${spec.cert}"><span class="ico">🎓</span><b>محاكاة ${spec.cert} كاملة</b><span>${spec.totalQ} سؤالًا${spec.hasMemo ? ' + Memo' : ' (' + spec.scoredQ + ' محسوبة)'} — ${spec.minutes} دقيقة · بنك ${c[spec.cert]}</span></button>
    <button class="action blue" data-cert-quick="${spec.cert}"><span class="ico">⚡</span><b>محاكاة ${spec.cert} سريعة</b><span>${spec.quickQ} سؤالًا${spec.hasMemo ? ' + Memo قصيرة' : ''} — ${spec.quickMinutes} دقيقة</span></button>
    <button class="action" data-cert-history="${spec.cert}"><span class="ico">📈</span><b>سجل ${spec.cert}</b><span>${S.history.filter(h => h.cert === spec.cert).length} نتيجة لهذه الشهادة</span></button>`).join('')}
    <button class="action" data-go="achievements"><span class="ico">🏅</span><b>الإنجازات</b><span>${S.achievements.length} من ${ACHIEVEMENTS.length} مفتوحة</span></button>
  </div>`, false);
  app.querySelectorAll('[data-lang]').forEach(b=>b.onclick=()=>{ LANG=b.dataset.lang; S.lang=LANG; save(); applyLang(); home(); });
  app.querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
    const g = b.dataset.go;
    if (g === 'full') startExam('full'); else if (g === 'quick') startExam('quick');
    else if (g === 'daily') startExam('daily'); else if (g === 'training') trainingSetup();
    else if (g === 'projects') projectList(); else if (g === 'curriculum') curriculum();
    else if (g === 'history') historyScreen(); else if (g === 'mistakes') mistakesScreen();
    else if (g === 'achievements') achievementsScreen();
  });
  app.querySelectorAll('[data-cert-full]').forEach(b => b.onclick = () => startCertExam(b.dataset.certFull, true));
  app.querySelectorAll('[data-cert-quick]').forEach(b => b.onclick = () => startCertExam(b.dataset.certQuick, false));
  app.querySelectorAll('[data-cert-history]').forEach(b => b.onclick = () => certHistoryScreen(b.dataset.certHistory));
  const ib = $('#installBtn'); if (ib) ib.onclick = () => deferredInstall && deferredInstall.prompt();
}

/* ---------- الامتحانات ---------- */
function isPlanning(q) { const s = String(q.section || q.domain || '').toLowerCase(); return s.includes('plan') || s.includes('تخطيط'); }
function isScheduling(q) { const s = String(q.section || q.domain || '').toLowerCase(); return s.includes('sched') || s.includes('جدول'); }
function pickExam(mode) {
  const psp = QUESTIONS.filter(q => String(q.source || '').toUpperCase() === 'PSP');
  if (mode === 'full') {
    const plan = shuffle(psp.filter(isPlanning)).slice(0, 36);
    const sched = shuffle(psp.filter(q => !plan.includes(q) && isScheduling(q))).slice(0, 83);
    let qs = plan.concat(sched);
    if (qs.length < 119) qs = qs.concat(shuffle(psp.filter(q => !qs.includes(q))).slice(0, 119 - qs.length));
    return qs.map(shuffledQuestion);
  }
  if (mode === 'quick') return shuffle(psp.length >= 30 ? psp : QUESTIONS).slice(0, 30).map(shuffledQuestion);
  const d = new Date(); const seed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  return seededShuffle(QUESTIONS, seed).slice(0, 10).map(shuffledQuestion);
}
const MODE_INFO = {
  full: { name: 'محاكاة PSP كاملة', minutes: 300, memo: true },
  quick: { name: 'محاكاة سريعة 30', minutes: 75, memo: false },
  daily: { name: 'التحدي اليومي', minutes: 25, memo: false }
};
let exam = null;
function startExam(mode) {
  const qs = pickExam(mode);
  if (!qs.length) { show('<div class="card"><h2>لا أسئلة متاحة</h2><p class="muted">ملف data.js غير موجود أو لا يحتوي أسئلة من هذا المصدر بعد.</p><button class="btn" onclick="home()">عودة للرئيسية</button></div>', true); return; }
  exam = { mode, qs, idx: 0, answers: new Array(qs.length).fill(-1), marked: new Set(), endsAt: Date.now() + MODE_INFO[mode].minutes * 60000, memoText: '', memoSelf: [0, 0, 0, 0, 0] };
  renderExam();
  timerId = setInterval(tickTimer, 1000);
}
function tickTimer() {
  const el = $('#timer'); if (!el || !exam) return;
  let left = Math.max(0, Math.round((exam.endsAt - Date.now()) / 1000));
  const h = Math.floor(left / 3600), m = Math.floor(left % 3600 / 60), s = left % 60;
  el.textContent = (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  el.classList.toggle('low', left < 300);
  if (left <= 0) { stopTimer(); finishQuestions(); }
}
function renderExam() {
  const q = exam.qs[exam.idx], info = exam.mode === 'cert' ? { name: CERT_SPECS[exam.cert].title + (exam.full ? ' كاملة' : ' سريعة') } : MODE_INFO[exam.mode];
  const answered = exam.answers.filter(a => a >= 0).length;
  show(`
  <div class="card">
    <div class="qmeta"><span><span class="tag amber">${esc(info.name)}</span><span class="tag">${esc(q.source || '')}</span><span class="tag">${esc(q.section || q.domain || '')}</span>${q.difficulty ? `<span class="tag">${esc(q.difficulty)}</span>` : ''}</span><span class="timer" id="timer">--:--</span></div>
    <div class="bar" style="margin-top:12px"><i style="width:${(exam.idx + 1) / exam.qs.length * 100}%"></i></div>
    <div class="qmeta small muted"><span>سؤال ${exam.idx + 1} من ${exam.qs.length}</span><span>أجبت عن ${answered}</span></div>
    <p class="stem" dir="auto">${esc(q.stem)}</p>
    <div>${(q.options || []).map((o, i) => `<button class="option ${exam.answers[exam.idx] === i ? 'on' : ''}" data-opt="${i}" dir="auto"><b>${'ABCD'[i] || i + 1}.</b> ${esc(o)}</button>`).join('')}</div>
    <div class="row">
      <button class="btn ghost" id="prevBtn" ${exam.idx === 0 ? 'disabled' : ''}>→ السابق</button>
      <button class="btn ghost" id="markBtn">${exam.marked.has(exam.idx) ? '🚩 معلّم' : '⚑ علّم للمراجعة'}</button>
      ${exam.idx < exam.qs.length - 1 ? '<button class="btn" id="nextBtn">التالي ←</button>' : '<button class="btn amber" id="finishBtn">إنهاء الأسئلة</button>'}
    </div>
    ${exam.mode === 'cert' && exam.full && CERT_SPECS[exam.cert].breaks > exam.breaksUsed ? `<button class="btn ghost" id="breakBtn">☕ فاصل اختياري ${CERT_SPECS[exam.cert].breakMinutes} دقائق (المؤقّت يقف) — متبقٍ ${CERT_SPECS[exam.cert].breaks - exam.breaksUsed}</button>` : ''}
    ${exam.idx < exam.qs.length - 1 ? '<button class="btn amber" id="finishBtn">إنهاء وتسليم</button>' : ''}
    <div class="navdots">${exam.qs.map((_, i) => `<button data-jump="${i}" class="${exam.answers[i] >= 0 ? 'done' : ''} ${i === exam.idx ? 'cur' : ''}">${i + 1}${exam.marked.has(i) ? '🚩' : ''}</button>`).join('')}</div>
  </div>`, true);
  tickTimer();
  app.querySelectorAll('[data-opt]').forEach(b => b.onclick = () => { exam.answers[exam.idx] = +b.dataset.opt; renderExam(); });
  app.querySelectorAll('[data-jump]').forEach(b => b.onclick = () => { exam.idx = +b.dataset.jump; renderExam(); });
  const prev = $('#prevBtn'), next = $('#nextBtn'), fin = $('#finishBtn'), mark = $('#markBtn');
  if (prev) prev.onclick = () => { exam.idx--; renderExam(); };
  if (next) next.onclick = () => { exam.idx++; renderExam(); };
  if (mark) mark.onclick = () => { exam.marked.has(exam.idx) ? exam.marked.delete(exam.idx) : exam.marked.add(exam.idx); renderExam(); };
  const brk = $('#breakBtn');
  if (brk) brk.onclick = () => { exam.breaksUsed++; exam.endsAt += CERT_SPECS[exam.cert].breakMinutes * 60000; alert(tr('فاصل ' + CERT_SPECS[exam.cert].breakMinutes + ' دقائق — أُضيف لوقتك، خذ راحتك')); renderExam(); };
  if (fin) fin.onclick = () => {
    const left = exam.answers.filter(a => a < 0).length;
    if (left && !confirm(tr('تبقّى ' + left + ' سؤالًا بلا إجابة. التسليم الآن؟'))) return;
    finishQuestions();
  };
  if (!timerId) timerId = setInterval(tickTimer, 1000);
}
function finishQuestions() {
  stopTimer();
  if (exam.mode === 'cert' && CERT_SPECS[exam.cert].hasMemo) memoScreen();
  else if (exam.mode === 'cert') gradeCertExam();
  else if (MODE_INFO[exam.mode].memo) memoScreen(); else gradeExam(null);
}

/* ---------- Memo ---------- */
const MEMO_SELF = ['البنية: مقدمة وخلاصة وتوصية واضحة', 'التحليل: مسار حرج وFloat وأثر التأخير بالأرقام', 'الأساس التعاقدي والإشعارات والمطالبات', 'المخاطر وخطة التخفيف والبدائل', 'وضوح الكتابة والاحترافية'];
function memoScreen() {
  const ccp = exam.mode === 'cert' && CERT_SPECS[exam.cert].hasMemo;
  show(`
  <div class="card"><h2>📝 مذكرة ${ccp ? 'CCP' : 'PSP'} (Memo)</h2>
  <p class="muted">${ccp
    ? 'الموقف: توقع التكلفة النهائية EAC لمشروعك تجاوز الميزانية المعتمدة 12% مع CPI=0.88، واحتياطي الطوارئ مستهلك 70% عند إنجاز 45%، ومخاطر تكلفة كبيرة ما زالت قائمة. اكتب مذكرة للإدارة: الوضع بالأرقام، تحليل أسباب الانحراف (أسعار/إنتاجية/نطاق)، أثر المخاطر المتبقية على الاحتياطي، خيارات المعالجة وتكلفتها، توصيتك، والقرار المطلوب وموعد اتخاذه. (الميمو مجال سابع كامل: 1/7 نتيجة CCP.)'
    : 'الموقف: مشروعك تأخر 45 يومًا عن خط الأساس. أظهر تحديث الجدول أن نشاط «أعمال الخرسانة» على المسار الحرج بلا Float، وتأخر توريد حديد التسليح من المالك 20 يومًا، بينما تأخر مقاول الباطن للكهرباء 10 أيام في نشاط له 15 يوم Float. اكتب مذكرة للإدارة: حلّل الأثر، وميّز التأخير القابل للمطالبة، واذكر الإشعارات، واختم بتوصية وخطة تخفيف. (الميمو ثلث نتيجة PSP تقريبًا.)'}</p>
  <textarea id="memoText" dir="auto" placeholder="اكتب المذكرة هنا… (إنجليزي أو عربي)">${esc(exam.memoText)}</textarea>
  <p class="small muted" id="wordCount"></p>
  <h3>تقييم ذاتي — قيّم نفسك من 0 إلى 5 في كل خانة</h3>
  ${MEMO_SELF.map((label, i) => `<div class="selfrow"><label>${esc(label)}</label><input type="range" min="0" max="5" step="1" value="${exam.memoSelf[i]}" data-self="${i}"><output id="selfOut${i}">${exam.memoSelf[i]}</output></div>`).join('')}
  <button class="btn amber" id="memoSubmit">تسليم الميمو وعرض النتيجة</button></div>`, true);
  const ta = $('#memoText'), wc = $('#wordCount');
  const upd = () => { exam.memoText = ta.value; wc.textContent = tr('عدد الكلمات: ' + (ta.value.trim() ? ta.value.trim().split(/\s+/).length : 0) + ' — مذكرة قوية عادة 250–450 كلمة.'); };
  ta.oninput = upd; upd();
  app.querySelectorAll('[data-self]').forEach(r => r.oninput = () => { exam.memoSelf[+r.dataset.self] = +r.value; $('#selfOut' + r.dataset.self).textContent = r.value; });
  $('#memoSubmit').onclick = () => { exam.memoText = ta.value;
    const memo = memoScore(exam.memoText, exam.memoSelf);
    if (exam.mode === 'cert') gradeCertExam(memo); else gradeExam(memo); };
}
function memoScore(text, self) {
  const t = String(text || ''), low = t.toLowerCase();
  const words = t.trim() ? t.trim().split(/\s+/).length : 0;
  const paras = t.split(/\n\s*\n/).filter(p => p.trim()).length;
  const kw = ['critical path', 'float', 'delay', 'claim', 'notice', 'mitigat', 'recommend', 'baseline', 'مسار حرج', 'تأخير', 'مطالبة', 'إشعار', 'تخفيف', 'توصية', 'خط الأساس', 'تعاقد'];
  const kwHit = kw.filter(k => low.includes(k)).length;
  const nums = (t.match(/\d+/g) || []).length;
  const structure = /(recommend|conclusion|summary|توصية|خلاصة|مقدمة)/i.test(t) ? 1 : 0;
  let rules = 0; const notes = [];
  rules += clamp(words / 300, 0, 1) * 18; if (words < 150) notes.push('المذكرة قصيرة: استهدف 250–450 كلمة.');
  rules += clamp(paras / 4, 0, 1) * 10; if (paras < 3) notes.push('قسّمها فقرات: مقدمة، تحليل، أثر تعاقدي، توصية.');
  rules += clamp(kwHit / 8, 0, 1) * 18; if (kwHit < 5) notes.push('استخدم مصطلحات التحليل: Critical Path وFloat وNotice وMitigation.');
  rules += clamp(nums / 6, 0, 1) * 8; if (nums < 3) notes.push('ادعم التحليل بأرقام: أيام التأخير والـFloat والتواريخ.');
  rules += structure * 6; if (!structure) notes.push('اختم بتوصية صريحة للإدارة.');
  const selfScore = self.reduce((a, b) => a + b, 0) / 25 * 40;
  return { total: Math.round(clamp(rules + selfScore, 0, 100)), rules: Math.round(rules), selfScore: Math.round(selfScore), words, notes };
}

/* ---------- النتيجة ---------- */
function gradeExam(memo) {
  const qs = exam.qs; let correct = 0; const byDomain = {};
  qs.forEach((q, i) => {
    const dom = q.domain || q.section || 'عام';
    byDomain[dom] = byDomain[dom] || { ok: 0, n: 0 }; byDomain[dom].n++;
    const ok = exam.answers[i] === q.correct;
    if (ok) { correct++; byDomain[dom].ok++; }
    else if (exam.answers[i] >= 0) { S.mistakes = S.mistakes.filter(m => m.id !== q.id); S.mistakes.unshift({ id: q.id, stem: q.stem, options: q.options, correct: q.correct, chosen: exam.answers[i], explanation: q.explanation, source: q.source, domain: dom }); }
  });
  S.mistakes = S.mistakes.slice(0, 100);
  const pct = qs.length ? Math.round(correct / qs.length * 100) : 0;
  const plan = qs.filter(isPlanning), sched = qs.filter(q => !isPlanning(q));
  const pctOf = (arr) => { if (!arr.length) return null; const ok = arr.filter(q => exam.answers[qs.indexOf(q)] === q.correct).length; return Math.round(ok / arr.length * 100); };
  const planPct = pctOf(plan), schedPct = pctOf(sched);
  const overall = memo ? Math.round(((planPct || 0) + (schedPct || 0) + memo.total) / 3) : pct;
  const gained = correct * 10 + (exam.mode === 'full' ? 200 : exam.mode === 'quick' ? 60 : 30) + (memo ? memo.total : 0);
  S.points += gained; S.answered += qs.length; S.correct += correct; S.examsDone++;
  if (exam.mode === 'daily') S.dailyDone = new Date().toISOString().slice(0, 10);
  touchStreak();
  S.history.unshift({ date: new Date().toISOString().slice(0, 10), mode: exam.mode, name: MODE_INFO[exam.mode].name, pct: overall, correct, total: qs.length, memo: memo ? memo.total : null });
  S.history = S.history.slice(0, 50);
  const fresh = checkAchievements(); save();
  const weak = Object.entries(byDomain).map(([d, v]) => ({ d, pct: Math.round(v.ok / v.n * 100), n: v.n })).sort((a, b) => a.pct - b.pct);
  const planFor = (d) => 'راجع ' + d + ' في خريطة المناهج، ثم 20 سؤال تدريب من هذا المجال بشرح فوري، واكتب قاعدة واحدة أخطأت فيها.';
  show(`
  <div class="card"><div class="bigscore"><span class="tag amber">${esc(MODE_INFO[exam.mode].name)}</span><b>${overall}%</b>
  <p class="muted">${correct} إجابة صحيحة من ${qs.length} · +${gained} نقطة · لقبك الآن: <b>${esc(title())}</b></p></div>
  ${memo ? `<div class="bar-label"><span>Planning (${plan.length})</span><span>${planPct}%</span></div><div class="bar"><i style="width:${planPct}%"></i></div>
  <div class="bar-label"><span>Scheduling (${sched.length})</span><span>${schedPct}%</span></div><div class="bar"><i style="width:${schedPct}%"></i></div>
  <div class="bar-label"><span>Memo (قواعد ${memo.rules}/60 + تقييم ذاتي ${memo.selfScore}/40)</span><span>${memo.total}%</span></div><div class="bar amber"><i style="width:${memo.total}%"></i></div>
  <p class="muted small">النتيجة = متوسط المجالات الثلاثة. كلمات الميمو: ${memo.words}. ${memo.notes.map(esc).join(' ')}</p>` : ''}
  ${achHtml(fresh)}
  <h3>تحليل المجالات</h3>
  ${weak.map(w => `<div class="bar-label"><span dir="auto">${esc(w.d)} (${w.n})</span><span>${w.pct}%</span></div><div class="bar ${w.pct < 60 ? 'red' : w.pct < 75 ? 'amber' : 'green'}"><i style="width:${w.pct}%"></i></div>`).join('')}
  <h3>خطة مذاكرة مقترحة</h3>
  ${weak.filter(w => w.pct < 75).slice(0, 3).map(w => `<p class="muted">• <b dir="auto">${esc(w.d)}</b> (${w.pct}%): ${esc(planFor(w.d))}</p>`).join('') || '<p class="muted">أداء متوازن فوق 75% في كل المجالات — ارفع الصعوبة بمحاكاة كاملة موقوتة.</p>'}
  ${memo && memo.total < 70 ? '<p class="muted">• <b>Memo</b>: تدرّب على قالب ثابت (مقدمة ← تحليل مسار حرج ← أساس تعاقدي/إشعار ← توصية وتخفيف) واكتبه في 30 دقيقة.</p>' : ''}
  <button class="btn" onclick="mistakesScreen()">مراجعة أخطاء هذا الامتحان</button>
  <button class="btn ghost" onclick="home()">الرئيسية</button></div>`, true);
  exam = null;
}


/* ---------- محاكاة مستقلة لكل شهادة (v3.0) ---------- */
const CERT_SPECS = {
  PMP: { cert:'PMP', title:'PMP — إدارة المشاريع (PMI)', totalQ:180, scoredQ:170, minutes:240, breaks:2, breakMinutes:10, quickQ:45, quickMinutes:60,
    domains:['People','Process','Business Environment'], weights:[33,41,26],
    note:'180 سؤالًا (170 محسوبة + 10 تجريبية Pretest لا تُحتسب ولا تُميَّز) في 240 دقيقة وفاصلان اختياريان 10 دقائق — بنية PMI الحالية (ECO يوليو 2026).' },
  SP: { cert:'SP', title:'PMI-SP — أخصائي الجدولة', totalQ:170, scoredQ:150, minutes:210, breaks:0, breakMinutes:0, quickQ:40, quickMinutes:50,
    domains:['Schedule Strategy','Planning & Development','Monitoring & Controlling','Closeout','Stakeholder Communications'], weights:[14,31,35,6,14],
    note:'170 سؤالًا (150 محسوبة + 20 تجريبية Pretest لا تُحتسب ولا تُميَّز) في 210 دقائق بلا فواصل مجدولة — بنية PMI المنشورة.' },
  RMP: { cert:'RMP', title:'PMI-RMP — إدارة المخاطر', totalQ:115, scoredQ:100, minutes:150, breaks:1, breakMinutes:10, quickQ:30, quickMinutes:40,
    domains:['Risk Strategy and Planning','Risk Identification','Risk Analysis','Risk Response','Monitor and Close Risk'], weights:[22,23,23,13,19],
    note:'115 سؤالًا (100 محسوبة + 15 تجريبية Pretest لا تُحتسب ولا تُميَّز) في 150 دقيقة وفاصل اختياري 10 دقائق — بنية PMI المنشورة.' },
  CCP: { cert:'CCP', title:'CCP — محترف التكلفة المعتمد (AACE)', totalQ:119, scoredQ:119, minutes:300, breaks:0, breakMinutes:0, quickQ:30, quickMinutes:90, hasMemo:true,
    domains:['Managing Project Costs','Interface with Other Disciplines','Create Reports and Documentation','Conduct Performance Measurement/Analysis','Support/Inform the Scheduling Process','Inform the Risk Management Process'],
    weights:[36,24,11,17,5,7], exactCounts:[43,28,13,20,6,9], quickCounts:[11,7,3,5,2,2],
    note:'119 سؤال اختيار من متعدد + مذكرة Communication واحدة في 300 دقيقة (5 ساعات)، كتاب مغلق — بنية AACE المنشورة (مخطط مايو 2026). النجاح 70% كمتوسط غير مرجح لدرجات المجالات السبعة (ستة مجالات أسئلة + المذكرة)، فكل مجال 1/7 الدرجة مهما كان عدد أسئلته.' }
};
function ecoDomain(q) {
  const d = String(q.domain || '');
  if (q.source === 'PMP') return d.startsWith('People') ? 'People' : d.startsWith('Process') ? 'Process' : 'Business Environment';
  if (q.source === 'SP') return d.startsWith('Schedule Strategy') ? 'Schedule Strategy' : d.startsWith('Planning') ? 'Planning & Development' : d.startsWith('Monitoring') ? 'Monitoring & Controlling' : d.startsWith('Closeout') ? 'Closeout' : 'Stakeholder Communications';
  if (q.source === 'RMP') return d.startsWith('Risk Strategy') ? 'Risk Strategy and Planning' : d.startsWith('Risk Identification') ? 'Risk Identification' : d.startsWith('Risk Analysis') ? 'Risk Analysis' : d.startsWith('Risk Response') ? 'Risk Response' : 'Monitor and Close Risk';
  if (q.source === 'CCP') return d.startsWith('Managing Project Costs') ? 'Managing Project Costs' : d.startsWith('Interface') ? 'Interface with Other Disciplines' : d.startsWith('Create Reports') ? 'Create Reports and Documentation' : d.startsWith('Conduct Performance') ? 'Conduct Performance Measurement/Analysis' : d.startsWith('Support') ? 'Support/Inform the Scheduling Process' : 'Inform the Risk Management Process';
  return q.section || d;
}
function certCounts(spec, full) {
  if (full && spec.exactCounts) return spec.exactCounts.slice();
  if (!full && spec.quickCounts) return spec.quickCounts.slice();
  return certAllocation(spec, full ? spec.scoredQ : spec.quickQ);
}
function certAllocation(spec, n) {
  const out = spec.weights.map(w => Math.floor(n * w / 100));
  const frac = spec.weights.map((w, i) => n * w / 100 - out[i]);
  let used = out.reduce((a, b) => a + b, 0);
  while (used < n) { let best = 0; frac.forEach((f, i) => { if (f > frac[best]) best = i; }); out[best]++; frac[best] = -1; used++; }
  return out;
}
function pickCertExam(cert, full) {
  const spec = CERT_SPECS[cert];
  const byDomain = {}; spec.domains.forEach(d => byDomain[d] = []);
  QUESTIONS.filter(q => q.source === cert).forEach(q => byDomain[ecoDomain(q)].push(q));
  spec.domains.forEach(d => byDomain[d] = shuffle(byDomain[d]));
  const alloc = certCounts(spec, full);
  const picked = [], leftovers = [];
  spec.domains.forEach((d, i) => {
    byDomain[d].slice(0, alloc[i]).forEach(q => picked.push({ q, scored: true }));
    byDomain[d].slice(alloc[i]).forEach(q => leftovers.push(q));
  });
  if (full) shuffle(leftovers).slice(0, spec.totalQ - spec.scoredQ).forEach(q => picked.push({ q, scored: false }));
  const mixed = shuffle(picked);
  return { qs: mixed.map(x => shuffledQuestion(x.q)), scored: mixed.map(x => x.scored) };
}
function startCertExam(cert, full) {
  const spec = CERT_SPECS[cert];
  const alloc = certCounts(spec, full);
  const dist = spec.domains.map((d, i) => '• ' + d + ' ' + spec.weights[i] + '% — ' + alloc[i] + ' سؤالًا').join('\n');
  const msg = (full ? spec.note : 'وضع سريع مختصر: ' + spec.quickQ + ' سؤالًا' + (spec.hasMemo ? ' + Memo قصيرة' : '') + ' في ' + spec.quickMinutes + ' دقيقة بتوزيع متناسب مع المجالات الرسمية' + (spec.hasMemo ? '، والدرجة متوسط المجالات السبعة كما في الكاملة' : '') + '.')
    + '\nتوزيع الأسئلة:\n' + dist
    + (spec.hasMemo ? '\n• Communication Memo: مجال سابع (1/7 الدرجة)' : '')
    + '\nالأسئلة من بنك ' + cert + ' فقط بلا تكرار، وخياراتها مخلوطة. '
    + (spec.hasMemo ? 'النجاح 70% كمتوسط غير مرجح لدرجات المجالات السبعة — تقدير تدريبي، بلا اعتماد رسمي من AACE.'
                    : 'النجاح التدريبي 70% تقدير جاهزية فقط؛ PMI لا تنشر نسبة نجاح ثابتة.');
  if (!confirm(tr(spec.title + (full ? ' — محاكاة كاملة' : ' — محاكاة سريعة') + '\n\n' + msg + '\n\nابدأ الآن؟'))) return;
  const picked = pickCertExam(cert, full);
  if (!picked.qs.length) { show('<div class="card"><h2>لا أسئلة متاحة</h2><button class="btn" onclick="home()">عودة</button></div>', true); return; }
  exam = { mode: 'cert', cert, full, qs: picked.qs, scored: picked.scored, idx: 0,
    answers: new Array(picked.qs.length).fill(-1), marked: new Set(), breaksUsed: 0,
    endsAt: Date.now() + (full ? spec.minutes : spec.quickMinutes) * 60000, memoText: '', memoSelf: [0,0,0,0,0] };
  renderExam();
  timerId = setInterval(tickTimer, 1000);
}
function readinessText(total, weakest) {
  if (total >= 85 && weakest >= 75) return 'جاهزية قوية (تقدير تدريبي) — حافظ على الإيقاع وراجع الأخطاء';
  if (total >= 75 && weakest >= 65) return 'جاهز غالبًا (تقدير تدريبي) — عالج أضعف مجال قبل الحجز';
  if (total >= 70) return 'على حدود النجاح (تقدير تدريبي) — ارفع الهامش قبل الحجز';
  if (total >= 60) return 'قريب لكن غير جاهز بعد — خطة مذاكرة مركزة ثم إعادة محاكاة كاملة';
  if (total >= 50) return 'في مرحلة البناء — ركّز على أساسيات المجالات الأضعف';
  return 'بداية الطريق — ابدأ بخريطة المنهج وتدريب المجالات قبل المحاكاة الكاملة';
}
function gradeCertExam(memo) {
  const spec = CERT_SPECS[exam.cert];
  let correct = 0, scoredTotal = 0, preCorrect = 0, preTotal = 0;
  const byDomain = {}; spec.domains.forEach(d => byDomain[d] = { ok: 0, n: 0 });
  exam.qs.forEach((q, i) => {
    const ok = exam.answers[i] === q.correct;
    if (!exam.scored[i]) { preTotal++; if (ok) preCorrect++; return; }
    scoredTotal++; if (ok) correct++;
    const d = ecoDomain(q); byDomain[d].n++; if (ok) byDomain[d].ok++;
    if (!ok && exam.answers[i] >= 0) { S.mistakes = S.mistakes.filter(m => m.id !== q.id); S.mistakes.unshift({ id: q.id, stem: q.stem, options: q.options, correct: q.correct, chosen: exam.answers[i], explanation: q.explanation, source: q.source, domain: d }); }
  });
  S.mistakes = S.mistakes.slice(0, 100);
  const domainPcts = spec.domains.map(d => byDomain[d].n ? byDomain[d].ok / byDomain[d].n * 100 : 0);
  // CCP: total = unweighted average of the seven domain scores (6 + memo)
  const pct = spec.hasMemo
    ? Math.round((domainPcts.reduce((a, b) => a + b, 0) + (memo ? memo.total : 0)) / 7)
    : (scoredTotal ? Math.round(correct / scoredTotal * 100) : 0);
  const weak = Object.entries(byDomain).map(([d, v]) => ({ d, pct: v.n ? Math.round(v.ok / v.n * 100) : 0, ok: v.ok, n: v.n }))
    .concat(spec.hasMemo ? [{ d: 'Communication Memo', pct: memo ? memo.total : 0, ok: memo ? memo.total : 0, n: 100 }] : [])
    .sort((a, b) => a.pct - b.pct);
  const gained = correct * 5 + (exam.full ? 150 : 50) + (pct >= 70 ? 100 : 0);
  S.points += gained; S.answered += exam.qs.length; S.correct += correct; S.examsDone++;
  touchStreak();
  S.history.unshift({ date: new Date().toISOString().slice(0, 10), mode: 'cert-' + exam.cert + (exam.full ? '-full' : '-quick'),
    cert: exam.cert, name: spec.title + (exam.full ? ' كاملة' : ' سريعة') + (spec.hasMemo ? ' + Memo' : ''), pct, correct, total: scoredTotal, memo: memo ? memo.total : null,
    domains: weak.map(w => w.d + '=' + w.ok + '/' + w.n).join(' · ') });
  S.history = S.history.slice(0, 100);
  const fresh = checkAchievements(); save();
  const cert = exam.cert;
  show(`
  <div class="card"><div class="bigscore"><span class="tag amber">${esc(spec.title)}</span><b>${pct}%</b>
  <p class="muted">${pct >= 70 ? '✅ نجاح تدريبي' : '📊 دون حد النجاح التدريبي 70%'} · ${correct} صحيحة من ${scoredTotal}${spec.hasMemo ? '' : ' محسوبة'}${preTotal ? ' · تجريبية Pretest لا تُحتسب: ' + preCorrect + '/' + preTotal : ''} · +${gained} نقطة</p>
  ${spec.hasMemo ? `<p class="muted small">الدرجة الكلية = متوسط درجات المجالات السبعة بالتساوي (6 مجالات أسئلة + Memo)، والنجاح 70%.</p>` : ''}
  <p class="muted">🎯 ${esc(readinessText(pct, weak.length ? weak[0].pct : 100))}</p></div>
  ${achHtml(fresh)}
  <h3>درجة كل مجال</h3>
  ${spec.domains.map((d, i) => { const v = byDomain[d]; const p = v.n ? Math.round(v.ok / v.n * 100) : 0;
    return `<div class="bar-label"><span dir="auto">${esc(d)} (${spec.weights[i]}%) ${v.ok}/${v.n}</span><span>${p}%</span></div><div class="bar ${p < 60 ? 'red' : p < 75 ? 'amber' : 'green'}"><i style="width:${p}%"></i></div>`; }).join('')}
  ${spec.hasMemo && memo ? `<div class="bar-label"><span>Communication Memo (1/7 الدرجة · قواعد ${memo.rules}/60 + تقييم ذاتي ${memo.selfScore}/40)</span><span>${memo.total}%</span></div><div class="bar amber"><i style="width:${memo.total}%"></i></div>
  <p class="muted small">كلمات الميمو: ${memo.words}. ${memo.notes.map(esc).join(' ')}</p>` : ''}
  <h3>تحليل نقاط الضعف وخطة مذاكرة (الأضعف أولًا)</h3>
  ${weak.map(w => `<p class="muted">• <b dir="auto">${esc(w.d)}</b> (${w.pct}%): ${w.pct < 50 ? 'ابدأ من الأساسيات: تدريب مجال مركز + مراجعة كل شرح' : w.pct < 70 ? 'تدريب مجال مركز ثم محاكاة سريعة لهذه الشهادة' : w.pct < 85 ? 'صيانة: أسئلة أسبوعية ومراجعة أخطاء فقط' : 'قوي — حافظ عليه بأسئلة خبير متفرقة'}</p>`).join('')}
  <button class="btn" onclick="mistakesScreen()">مراجعة الأخطاء بالشرح</button>
  <button class="btn ghost" onclick="certHistoryScreen('${cert}')">سجل ${cert} والتقدم</button>
  <button class="btn ghost" onclick="home()">الرئيسية</button></div>`, true);
  exam = null;
}
function certHistoryScreen(cert) {
  const rows = S.history.filter(h => h.cert === cert);
  const pts = rows.slice().reverse().map(h => h.pct);
  const chart = pts.length ? '<div class="bar-label"><span>تقدم ' + cert + ' عبر الزمن (الأقدم ← الأحدث)</span><span>' + pts.join('% ← ') + '%</span></div>'
    + pts.map(p => `<div class="bar ${p < 70 ? 'red' : 'green'}"><i style="width:${p}%"></i></div>`).join('') : '';
  show(`<div class="card"><h2>📈 سجل ${esc(CERT_SPECS[cert].title)}</h2>${chart}
  ${rows.length ? `<table><tr><th>التاريخ</th><th>النوع</th><th>النتيجة</th><th>صحيح</th><th>المجالات</th></tr>${rows.map(h => `<tr><td>${esc(h.date)}</td><td>${esc(h.name)}</td><td><b>${h.pct}%</b></td><td>${h.correct}/${h.total}</td><td dir="auto">${esc(h.domains || '')}</td></tr>`).join('')}</table>` : '<p class="muted">لا نتائج بعد لهذه الشهادة — ابدأ محاكاة سريعة أو كاملة.</p>'}
  <button class="btn ghost" onclick="home()">الرئيسية</button></div>`, true);
}

/* ---------- التدريب ---------- */
let train = { source: 'الكل', domain: 'الكل', qs: [], idx: 0, revealed: false, ok: 0 };
function trainingSetup() {
  const sources = ['الكل', ...new Set(QUESTIONS.map(q => q.source).filter(Boolean))];
  const domains = ['الكل', ...new Set(QUESTIONS.map(q => q.domain || q.section).filter(Boolean))];
  show(`<div class="card"><h2>🎯 تدريب بشرح فوري</h2>
  <h3>المصدر</h3><div class="chips">${sources.map(s => `<button class="chip ${train.source === s ? 'on' : ''}" data-src="${esc(s)}">${esc(s)}</button>`).join('')}</div>
  <h3>المجال</h3><div class="chips">${domains.map(d => `<button class="chip ${train.domain === d ? 'on' : ''}" data-dom="${esc(d)}" dir="auto">${esc(d)}</button>`).join('')}</div>
  <p class="muted" id="trainCount"></p>
  <button class="btn amber" id="trainStart">ابدأ التدريب</button></div>`, true);
  const pool = () => QUESTIONS.filter(q => (train.source === 'الكل' || q.source === train.source) && (train.domain === 'الكل' || (q.domain || q.section) === train.domain));
  const upd = () => { $('#trainCount').textContent = tr('المتاح بهذا الاختيار: ' + pool().length + ' سؤالًا.'); $('#trainStart').disabled = !pool().length; };
  app.querySelectorAll('[data-src]').forEach(b => b.onclick = () => { train.source = b.dataset.src; trainingSetup(); });
  app.querySelectorAll('[data-dom]').forEach(b => b.onclick = () => { train.domain = b.dataset.dom; trainingSetup(); });
  $('#trainStart').onclick = () => { train.qs = shuffle(pool()).map(shuffledQuestion); train.idx = 0; train.ok = 0; renderTrain(); };
  upd();
}
function renderTrain() {
  if (train.idx >= train.qs.length) {
    const fresh = checkAchievements(); save();
    show(`<div class="card"><div class="bigscore"><b>${train.qs.length ? Math.round(train.ok / train.qs.length * 100) : 0}%</b><p class="muted">أنهيت ${train.qs.length} سؤال تدريب — ${train.ok} صحيحة.</p></div>${achHtml(fresh)}<button class="btn" onclick="trainingSetup()">جولة أخرى</button><button class="btn ghost" onclick="home()">الرئيسية</button></div>`, true);
    return;
  }
  const q = train.qs[train.idx]; train.revealed = false;
  show(`<div class="card">
  <div class="qmeta"><span><span class="tag amber">تدريب</span><span class="tag">${esc(q.source || '')}</span><span class="tag" dir="auto">${esc(q.domain || q.section || '')}</span>${q.difficulty ? `<span class="tag">${esc(q.difficulty)}</span>` : ''}</span><span class="muted small">${train.idx + 1} / ${train.qs.length}</span></div>
  <div class="bar" style="margin-top:12px"><i style="width:${(train.idx + 1) / train.qs.length * 100}%"></i></div>
  <p class="stem" dir="auto">${esc(q.stem)}</p>
  <div id="trainOpts">${(q.options || []).map((o, i) => `<button class="option" data-opt="${i}" dir="auto"><b>${'ABCD'[i] || i + 1}.</b> ${esc(o)}</button>`).join('')}</div>
  <div id="trainExplain"></div>
  <button class="btn ghost" onclick="trainingSetup()">إنهاء الجولة</button></div>`, true);
  app.querySelectorAll('[data-opt]').forEach(b => b.onclick = () => {
    if (train.revealed) return; train.revealed = true;
    const chosen = +b.dataset.opt, ok = chosen === q.correct;
    app.querySelectorAll('[data-opt]').forEach((x, i) => { if (i === q.correct) x.classList.add('correct'); else if (i === chosen) x.classList.add('wrong'); });
    S.answered++; if (ok) { S.correct++; train.ok++; S.points += 5; }
    else { S.mistakes = S.mistakes.filter(m => m.id !== q.id); S.mistakes.unshift({ id: q.id, stem: q.stem, options: q.options, correct: q.correct, chosen, explanation: q.explanation, source: q.source, domain: q.domain || q.section }); S.mistakes = S.mistakes.slice(0, 100); }
    touchStreak(); checkAchievements(); save();
    $('#trainExplain').innerHTML = `<div class="explain ${ok ? 'good' : 'bad'}"><b>${ok ? '✅ إجابة صحيحة (+5 نقاط)' : '❌ ليست الإجابة الصحيحة'}</b><br><span dir="auto">${esc(q.explanation || 'لا شرح مرفق لهذا السؤال.')}</span></div>
    <button class="btn amber" id="trainNext">${train.idx < train.qs.length - 1 ? 'السؤال التالي ←' : 'عرض نتيجة الجولة'}</button>`;
    $('#trainNext').onclick = () => { train.idx++; renderTrain(); };
  });
}

/* ---------- خريطة المناهج ---------- */
function curriculum() {
  const block = (name, sub, rows) => `<div class="card"><h2>${name}</h2><p class="muted small">${sub}</p>${rows.map(r => `<div class="bar-label"><span dir="auto">${esc(r[0])}</span><span>${esc(r[1])}</span></div><div class="bar ${r[2] ? 'amber' : ''}"><i style="width:${r[3]}%"></i></div><p class="muted small" style="margin:-6px 0 12px">${esc(r[4])}</p>`).join('')}</div>`;
  show(`<div class="notice">النسب التالية ملخص تقريبي لأوزان الامتحانات للاسترشاد بالمذاكرة — المرجع الرسمي دائمًا هو دليل كل شهادة الحالي (AACE PSP/CCP / PMI). تدريب غير معتمد رسميًا من AACE أو PMI.</div>` +
    block('🏆 AACE PSP — Planning & Scheduling Professional', '119 سؤال اختيار من متعدد + مذكرة (Memo) تزن نحو ثلث النتيجة.', [
      ['Planning (36 سؤالًا)', '30%', 0, 30, 'نطاق العمل وWBS والتقدير والموارد والتكلفة وخط الأساس.'],
      ['Scheduling (83 سؤالًا)', '70%', 0, 70, 'بناء الجدول والمسار الحرج وFloat والتحديث وتحليل التأخير.'],
      ['Memo — مذكرة مكتوبة', '≈ ثلث النتيجة', 1, 33, 'تحليل موقف وتوصية مكتوبة باحتراف؛ سؤال Planning الواحد أثقل نسبيًا من سؤال Scheduling.']
    ]) +
    block('📌 PMI PMP', '180 سؤالًا (170 محسوبة + 10 تجريبية) في 240 دقيقة وفاصلان اختياريان — ECO يوليو 2026.', [
      ['People — الأفراد', '33%', 0, 33, 'القيادة والفريق وأصحاب المصلحة والنزاعات.'],
      ['Process — العمليات', '41%', 0, 41, 'النطاق والجدول والتكلفة والجودة والمخاطر والمشتريات.'],
      ['Business Environment', '26%', 0, 26, 'الحوكمة والامتثال والقيمة والبيئة التنظيمية.']
    ]) +
    block('🗓️ PMI-SP — Scheduling Professional', '170 سؤالًا (150 محسوبة + 20 تجريبية) في 210 دقائق بلا فواصل مجدولة.', [
      ['Schedule Strategy', '14%', 0, 14, 'استراتيجية الجدولة ومواءمتها مع أهداف المشروع.'],
      ['Schedule Planning & Development', '31%', 0, 31, 'بناء نموذج الجدول والعلاقات والموارد وخط الأساس.'],
      ['Schedule Monitoring & Controlling', '35%', 0, 35, 'التحديث والتحليل والمسار الحرج والتنبؤ والمعالجة.'],
      ['Schedule Closeout', '6%', 0, 6, 'الإغلاق والدروس المستفادة والأرشفة.'],
      ['Stakeholder Communications', '14%', 0, 14, 'تقارير الجدول والتواصل مع أصحاب المصلحة.']
    ]) +
    block('⚠️ PMI-RMP — Risk Management Professional', '115 سؤالًا (100 محسوبة + 15 تجريبية) في 150 دقيقة وفاصل اختياري 10 دقائق.', [
      ['Risk Strategy & Planning', '22%', 0, 22, 'استراتيجية وخطة إدارة المخاطر.'],
      ['Risk Identification', '23%', 0, 23, 'تحديد المخاطر وسجل المخاطر.'],
      ['Risk Analysis', '23%', 0, 23, 'التحليل النوعي والكمي والمحاكاة.'],
      ['Risk Response', '13%', 0, 13, 'خطط الاستجابة والاحتياطيات.'],
      ['Monitor & Close Risk', '19%', 0, 19, 'المتابعة والإغلاق والدروس.']
    ]) +
    block('💰 AACE CCP — Certified Cost Professional', '119 سؤال اختيار من متعدد + مذكرة Communication واحدة، 300 دقيقة، كتاب مغلق (مخطط مايو 2026). النجاح 70% كمتوسط غير مرجح لدرجات المجالات السبعة.', [
      ['Managing Project Costs (43 سؤالًا)', '36%', 0, 36, 'تقدير وتسعير واحتياطيات وتصعيد وإنتاجية واقتصاديات هندسية NPV/IRR/EUAC.'],
      ['Interface with Other Disciplines (28 سؤالًا)', '24%', 0, 24, 'عقود ومشتريات وهندسة وتمويل وجودة وتشغيل.'],
      ['Create Reports and Documentation (13 سؤالًا)', '11%', 0, 11, 'تقارير تكلفة والتزامات وتوثيق أساس التقدير والتغييرات.'],
      ['Conduct Performance Measurement/Analysis (20 سؤالًا)', '17%', 0, 17, 'قيمة مكتسبة CPI/SPI وتوقع EAC/ETC/TCPI وتحليل انحرافات.'],
      ['Support/Inform the Scheduling Process (6 أسئلة)', '5%', 0, 5, 'مفاضلة وقت/تكلفة وتكلفة تمديد وبرنامج محمل بالتكلفة.'],
      ['Inform the Risk Management Process (9 أسئلة)', '7%', 0, 7, 'مخاطر تكلفة وMonte Carlo وEMV واحتياطي بمستوى ثقة.'],
      ['Communication Memo — مجال سابع', '1/7 الدرجة', 1, 14, 'مذكرة مهنية بتحليل تكلفة وتوصية وقرار مطلوب؛ وزنها يساوي أي مجال أسئلة مهما كان عدد أسئلته.']
    ]) +
    '<button class="btn" onclick="home()">الرئيسية</button>', true);
}

/* ---------- سجل / أخطاء / إنجازات ---------- */
function historyScreen() {
  show(`<div class="card"><h2>📈 سجل النتائج</h2>${S.history.length ? `<table><tr><th>التاريخ</th><th>النوع</th><th>النتيجة</th><th>صحيح</th></tr>${S.history.map(h => `<tr><td>${esc(h.date)}</td><td>${esc(h.name)}${h.memo != null ? ' · Memo ' + h.memo + '%' : ''}</td><td><b>${h.pct}%</b></td><td>${h.correct}/${h.total}</td></tr>`).join('')}</table>` : '<p class="muted">لا نتائج بعد — ابدأ بمحاكاة سريعة أو التحدي اليومي.</p>'}<button class="btn ghost" onclick="home()">الرئيسية</button></div>`, true);
}
function mistakesScreen() {
  show(`<div class="card"><h2>🔁 مراجعة الأخطاء</h2>${S.mistakes.length ? S.mistakes.map(m => `
    <div style="border-bottom:1px solid var(--line);padding:12px 0">
      <span class="tag">${esc(m.source || '')}</span><span class="tag" dir="auto">${esc(m.domain || '')}</span>
      <p class="stem" style="font-size:16px" dir="auto">${esc(m.stem)}</p>
      <p class="small"><span class="down">✗ إجابتك:</span> <span dir="auto">${esc((m.options || [])[m.chosen] || '—')}</span><br>
      <span class="up">✓ الصحيحة:</span> <span dir="auto">${esc((m.options || [])[m.correct] || '—')}</span></p>
      <div class="explain"><span dir="auto">${esc(m.explanation || '')}</span></div>
    </div>`).join('') + '<button class="btn amber" id="retryMistakes">تدرّب على أخطائي الآن</button>' : '<p class="muted">لا أخطاء محفوظة — أحسنت، أو لم تبدأ بعد.</p>'}
    <button class="btn ghost" onclick="home()">الرئيسية</button></div>`, true);
  const r = $('#retryMistakes');
  if (r) r.onclick = () => {
    const ids = new Set(S.mistakes.map(m => m.id));
    const pool = QUESTIONS.filter(q => ids.has(q.id));
    train.qs = shuffle(pool.length ? pool : S.mistakes.map(m => ({ id: m.id, stem: m.stem, options: m.options, correct: m.correct, explanation: m.explanation, source: m.source, domain: m.domain }))).map(shuffledQuestion);
    train.idx = 0; train.ok = 0; renderTrain();
  };
}
function achievementsScreen() {
  show(`<div class="card"><h2>🏅 الإنجازات</h2><p class="muted">لقبك الحالي: <b>${esc(title())}</b> · ${S.points} نقطة · سلسلة ${S.streak} يوم</p>
  ${ACHIEVEMENTS.map(a => { const on = S.achievements.includes(a.id); return `<div class="ach ${on ? '' : 'off'}"><div class="ico">${a.ico}</div><div><b>${esc(a.name)} ${on ? '✅' : '🔒'}</b><div class="muted small">${esc(a.desc)}</div></div></div>`; }).join('')}
  <button class="btn ghost" onclick="home()">الرئيسية</button></div>`, true);
}

/* ---------- محاكاة المشروع ---------- */
let sim = null;
function projectList() {
  if (!PROJECTS.length) { show('<div class="card"><h2>🏗️ محاكاة مشروع</h2><p class="muted">لا مشاريع في data.js بعد.</p><button class="btn" onclick="home()">الرئيسية</button></div>', true); return; }
  show(`<div class="card"><h2>🏗️ محاكاة مشروع</h2><p class="muted">أدر المشروع أسبوعًا بأسبوع: كل أسبوع حدث أصعب كلما تقدمت، وقرارك يحرّك التقدم والميزانية ورضا العميل وحماية المطالبات والتعرض للمخاطر. اربح مشروعًا لتفتح التالي.</p></div>
  <div class="grid">${PROJECTS.map((p, i) => {
    const locked = i >= S.unlocked, best = S.bestProject[i];
    return `<button class="action ${locked ? 'locked' : i === 0 ? 'blue' : ''}" data-proj="${i}" ${locked ? 'disabled' : ''}>
      <span class="ico">${locked ? '🔒' : ['🏢', '🏥', '🌉'][i] || '🏗️'}</span><b>${esc(p.name)}</b>
      <span>${esc(p.desc || '')}<br>${p.weeks} أسبوعًا · صعوبة ${esc(p.severity || '')}${best ? '<br>أفضل نتيجة: ' + esc(best) : ''}${locked ? '<br>اربح المشروع السابق لفتحه' : ''}</span></button>`;
  }).join('')}</div>
  <button class="btn ghost" onclick="home()">الرئيسية</button>`, true);
  app.querySelectorAll('[data-proj]').forEach(b => b.onclick = () => startProject(+b.dataset.proj));
}
function startProject(i) {
  const p = PROJECTS[i];
  const init = (window.GAME_DATA && window.GAME_DATA.initialState) || {}; sim = { i, p, week: init.week||1, progress: init.progress||0, budget: init.budget??100, satisfaction: init.satisfaction??65, claims: init.claims??50, risk: init.risk??35, score: init.score||0, usedEvents: new Set(), event: null, last: null };
  nextEvent(); renderSim();
}
function tierFor() { const r = Math.max(sim.progress / 100, (sim.week - 1) / Math.max(1, sim.p.weeks)); return r < 0.34 ? 1 : r < 0.70 ? 2 : 3; }
function nextEvent() {
  const tier = tierFor();
  let pool = EVENTS.filter(e => (+e.tier || 1) === tier && !sim.usedEvents.has(e.title));
  if (!pool.length) pool = EVENTS.filter(e => !sim.usedEvents.has(e.title));
  if (!pool.length) pool = EVENTS.slice();
  const picked = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
  sim.event = picked ? Object.assign({}, picked, { choices: shuffle(picked.choices || []) }) : null;
  if (sim.event) sim.usedEvents.add(sim.event.title);
}
function ganttHtml() {
  const p = sim.p, phases = [['التخطيط والتجهيز', 0, 20], ['الهيكل والتنفيذ', 15, 55], ['التشطيبات والكهروميكانيكا', 45, 85], ['الاختبار والتسليم', 80, 100]];
  const weekPct = clamp((sim.week - 1) / p.weeks * 100, 0, 100);
  return `<div class="gantt"><b class="small">📊 Gantt — الأسبوع ${Math.min(sim.week, p.weeks)} من ${p.weeks} (الخط الأحمر = اليوم، الكهرماني = المنجز)</b>
  ${phases.map(ph => { const done = clamp(sim.progress - ph[1], 0, ph[2] - ph[1]); return `<div class="g-row"><span>${ph[0]}</span><div class="g-track"><div class="g-plan" style="inset-inline-start:${ph[1]}%;width:${ph[2] - ph[1]}%"></div><div class="g-done" style="inset-inline-start:${ph[1]}%;width:${done}%"></div><div class="g-week" style="inset-inline-start:${weekPct}%"></div></div></div>`; }).join('')}</div>`;
}
function metersHtml() {
  const m = (label, v, cls) => `<div class="bar-label"><span>${label}</span><span>${Math.round(v)}%</span></div><div class="bar ${cls}"><i style="width:${clamp(v, 0, 100)}%"></i></div>`;
  return m('🏗️ تقدم المشروع', sim.progress, 'amber') + m('💰 الميزانية المتبقية', sim.budget, sim.budget < 25 ? 'red' : '') +
    m('😊 رضا العميل', sim.satisfaction, sim.satisfaction < 35 ? 'red' : 'green') + m('🛡️ حماية المطالبات', sim.claims, sim.claims < 35 ? 'red' : '') +
    m('⚠️ التعرض للمخاطر (الأقل أفضل)', sim.risk, sim.risk > 65 ? 'red' : 'amber');
}
function renderSim() {
  const p = sim.p, e = sim.event;
  show(`<div class="card">
    <div class="qmeta"><span><span class="tag amber">${esc(p.name)}</span><span class="tag">الأسبوع ${Math.min(sim.week, p.weeks)} / ${p.weeks}</span></span><span class="points-pill">⭐ ${sim.score}</span></div>
    ${ganttHtml()}<div style="margin-top:12px">${metersHtml()}</div>
    ${sim.last ? `<div class="explain ${sim.last.good ? 'good' : 'bad'}"><b>نتيجة قرارك:</b> <span dir="auto">${esc(sim.last.result)}</span><br><span dir="auto">${esc(sim.last.explanation || '')}</span><br><span class="tag">المصدر: ${esc(sim.last.source || '')}</span> <span class="small">${sim.last.deltas}</span></div>` : ''}
    ${e ? `<div class="event-ico">${esc(e.emoji || '📌')}</div>
    <div style="text-align:center"><span class="tag ${+e.tier === 3 ? 'red' : +e.tier === 2 ? 'amber' : 'green'}">حدث مستوى ${esc(e.tier || 1)}${+e.tier === 3 ? ' — متأخر/حرج' : +e.tier === 2 ? ' — متوسط' : ' — مبكر'}</span><span class="tag">المصدر: ${esc(e.source || '')}</span></div>
    <h2 style="text-align:center;margin-top:8px" dir="auto">${esc(e.title)}</h2>
    <p class="muted" style="text-align:center" dir="auto">${esc(e.body)}</p>
    <div>${(e.choices || []).map((ch, i) => `<button class="option" data-choice="${i}" dir="auto">${esc(ch.text)}</button>`).join('')}</div>`
    : '<p class="muted">لا أحداث في data.js بعد.</p>'}
    <button class="btn ghost" onclick="projectList()">الخروج من المشروع</button></div>`, true);
  app.querySelectorAll('[data-choice]').forEach(b => b.onclick = () => applyWeek((sim.event.choices || [])[+b.dataset.choice]));
}
function applyWeek(choice) {
  if (!choice) return;
  const p = sim.p, e = sim.event;
  const before = { progress: sim.progress, budget: sim.budget, satisfaction: sim.satisfaction, claims: sim.claims, risk: sim.risk };
  const tier = Math.max(1, Math.min(3, +e.tier || 1)), sev = +p.severity || 1, poor = (+choice.score || 0) < 0;
  const extraBudget = poor ? -(tier - 1) * 2 * sev : 0;
  const extraSat = poor ? -(tier - 1) * 2 : 0;
  const extraRisk = poor ? (tier - 1) * 4 : ((+choice.score || 0) >= 100 ? -(tier - 1) * 2 : 0);
  sim.progress = clamp(sim.progress + (+p.baseProgress || 0) + (+choice.progress || 0), 0, 100);
  sim.budget = clamp(sim.budget - (+p.weeklyCost || 0) + (+choice.budget || 0) + extraBudget, 0, 100);
  sim.satisfaction = clamp(sim.satisfaction + (+choice.satisfaction || 0) + extraSat, 0, 100);
  sim.claims = clamp(sim.claims + (+choice.claims || 0), 0, 100);
  sim.risk = clamp(sim.risk + (+choice.risk || 0) + extraRisk, 0, 100);
  const expected = Math.round(100 * sim.week / p.weeks);
  let pace = 0;
  if (sim.progress >= expected + 5) { sim.satisfaction = clamp(sim.satisfaction + 2, 0, 100); pace = 30; }
  else if (sim.progress < expected - 10) { sim.satisfaction = clamp(sim.satisfaction - 3 * sev, 0, 100); }
  if (sim.claims < 25) { sim.budget = clamp(sim.budget - 2 * sev, 0, 100); pace -= 20; }
  if (sim.risk >= 80) { sim.budget = clamp(sim.budget - 2 * sev, 0, 100); sim.satisfaction = clamp(sim.satisfaction - 2, 0, 100); pace -= 30; }
  else if (sim.risk <= 20) pace += 15;
  const gained = (+choice.score || 0) + (tier - 1) * ((+choice.score || 0) > 0 ? 25 : 0)
    + ((+choice.progress || 0) > 0 ? (+choice.progress) * 10 : 0) + pace;
  sim.score += gained; S.points += Math.max(0, gained);
  const d = (label, a, b, invert) => { const v = Math.round(b - a); if (!v) return ''; const good = invert ? v < 0 : v > 0; return `${label} <span class="delta ${good ? 'up' : 'down'}">${v > 0 ? '+' : ''}${v}</span>`; };
  sim.last = { result: choice.result || '', explanation: e.explanation || '', source: e.source || '', good: gained >= 0,
    deltas: [d('تقدم', before.progress, sim.progress), d('ميزانية', before.budget, sim.budget), d('رضا', before.satisfaction, sim.satisfaction), d('مطالبات', before.claims, sim.claims), d('مخاطر', before.risk, sim.risk, true), (pace ? 'تعديلات تقدم/مخاطر ' + (pace > 0 ? '+' : '') + pace : '')].filter(Boolean).join(' · ') };
  touchStreak();
  const won = sim.progress >= 100;
  const lost = !won && (sim.budget <= 0 || sim.satisfaction <= 0 || sim.week >= p.weeks);
  if (won || lost) { endProject(won); return; }
  sim.week++; nextEvent(); save(); renderSim();
}
function endProject(won) {
  const p = sim.p;
  const rating = won ? clamp(Math.round((sim.budget + sim.satisfaction + sim.claims + (100 - sim.risk)) / 100), 1, 5) : 0;
  const label = won ? 'فوز — ' + '★'.repeat(rating) + ' (' + sim.score + ' نقطة)' : 'خسارة — تقدم ' + Math.round(sim.progress) + '%';
  const prevBest = S.bestProject[sim.i];
  if (won || !prevBest) S.bestProject[sim.i] = label;
  let unlockedMsg = '';
  if (won) {
    S.projectsWon++;
    if (sim.i + 1 < PROJECTS.length && S.unlocked < sim.i + 2) { S.unlocked = sim.i + 2; unlockedMsg = '🔓 فتحت المشروع التالي: ' + PROJECTS[sim.i + 1].name; }
  }
  const reason = won ? 'سلّمت المشروع 100% قبل نفاد الميزانية أو رضا العميل.' :
    sim.budget <= 0 ? 'نفدت الميزانية قبل التسليم.' : sim.satisfaction <= 0 ? 'فقدت رضا العميل تمامًا.' : 'انتهت أسابيع المشروع قبل الوصول إلى 100%.';
  const fresh = checkAchievements(); save();
  show(`<div class="card"><div class="event-ico">${won ? '🏆' : '📉'}</div>
  <h2 style="text-align:center">${won ? 'مبروك! سلّمت «' + esc(p.name) + '»' : 'انتهى «' + esc(p.name) + '» دون تسليم'}</h2>
  ${won ? `<div class="stars">${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}</div>` : ''}
  <p class="muted" style="text-align:center">${esc(reason)}<br>الأسبوع ${Math.min(sim.week, p.weeks)} من ${p.weeks} · نقاط المشروع ${sim.score}</p>
  ${metersHtml()}
  ${sim.last ? `<div class="explain"><b>آخر قرار:</b> <span dir="auto">${esc(sim.last.result)}</span><br><span dir="auto">${esc(sim.last.explanation || '')}</span><br><span class="tag">المصدر: ${esc(sim.last.source || '')}</span></div>` : ''}
  ${unlockedMsg ? `<div class="explain good"><b>${esc(unlockedMsg)}</b></div>` : ''}
  ${achHtml(fresh)}
  <button class="btn amber" onclick="projectList()">قائمة المشاريع</button>
  <button class="btn ghost" onclick="home()">الرئيسية</button></div>`, true);
  sim = null;
}

/* ---------- إقلاع ---------- */
applyLang(); save(); home();
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
