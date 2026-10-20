"""Builds public/index.html for the hosted site from the Claude artifact page.

The artifact keeps its data through Claude's runtime; the hosted site keeps it
through its own /api server. This script swaps the storage and sign-in parts and
leaves everything else (editor, stickers, templates UI) identical.

Usage: python3 tools/build_from_artifact.py <artifact.html> <out index.html>
"""
import re
import sys

src, out = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()


def R(a, b, n=1):
    global s
    c = s.count(a)
    assert c == n, (a[:70], c)
    s = s.replace(a, b)


def cut(start, end, new):
    global s
    i = s.index(start)
    j = s.index(end, i)
    s = s[:i] + new + s[j:]


# ---- document skeleton (the artifact host adds this itself) ----
s = s.replace('<meta name="claude:viewport-fit-sides" content="cover">\n', '', 1)
s = ('<!doctype html>\n<html lang="ru">\n<head>\n<meta charset="utf-8">\n'
     '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
     '<meta name="theme-color" content="#0a0a0a">\n<meta name="robots" content="noindex,nofollow">\n'
     '<link rel="icon" href="/icon.png">\n<link rel="apple-touch-icon" href="/icon.png">\n') + s
R('<style>\n', '<style>\n:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}\nimg{max-width:100%}\n')
R('\n<div class="gate" id="gate">', '\n</head>\n<body>\n<div class="gate" id="gate" hidden>')
assert s.rstrip().endswith('</script>')
s = s.rstrip() + '\n</body>\n</html>\n'
R('<button class="btn primary" id="btnSaveFile">Сохранить файл</button>', '<button class="btn primary" id="btnSaveFile">Сохранить</button>')
R('<p>Нажмите и удерживайте картинку, чтобы сохранить её в галерею. Или сохраните файлом.</p>',
  '<p>Нажмите «Сохранить» и выберите «Сохранить изображение», или удерживайте картинку.</p>')

# ---- stickers: server storage ----
cut('/* ---------- stickers ---------- */', '/* text stickers drawn with Montserrat Medium */', r"""/* ---------- server api ---------- */
async function api(path, opts={}){
  let r;
  try{ r = await fetch('/api/' + path, { credentials:'same-origin', ...opts }); }
  catch { throw { code:'offline', message:'Нет связи с сервером. Проверьте интернет.' }; }
  if (r.status === 401 && path !== 'login'){ showGate(); throw { code:'auth', message:'Нужно войти снова.' }; }
  let data = null; try{ data = r.status === 204 ? null : await r.json(); } catch {}
  if (!r.ok) throw { code:'http', status:r.status, message: data?.error || 'Сервер не ответил. Попробуйте ещё раз.' };
  return data;
}
const fileURL = id => '/api/file?id=' + encodeURIComponent(id);

/* ---------- stickers ---------- */
const lib = { stickers: [], ready:false };
let stkEdit = false;
async function loadStickers(){
  try{ const d = await api('stickers'); lib.stickers = d.stickers; }
  catch(e){ if (e.code !== 'auth') toast('Не удалось загрузить стикеры: ' + e.message); }
  lib.ready = true; renderMy();
}
function renderMy(){
  const box = $('#myStickers'); box.innerHTML = '';
  const add = document.createElement('button'); add.className = 'stk add'; add.textContent = '+'; add.setAttribute('aria-label','Загрузить стикеры');
  add.onclick = () => { $('#fileSticker').value=''; $('#fileSticker').click(); }; box.append(add);
  for (const s of lib.stickers){
    const b = document.createElement('button'); b.className = 'stk'; b.setAttribute('aria-label','Стикер');
    const im = document.createElement('img'); im.alt = ''; im.loading = 'lazy'; im.src = fileURL(s.id); b.append(im);
    if (stkEdit){ const x = document.createElement('span'); x.className='x'; x.textContent='×'; b.append(x); }
    b.onclick = () => stkEdit ? deleteSticker(s) : addSticker(fileURL(s.id), 'st:' + s.id);
    box.append(b);
  }
  $('#btnStkEdit').hidden = lib.stickers.length === 0 && !stkEdit; $('#btnStkEdit').textContent = stkEdit ? 'Готово' : 'Удалить…';
  $('#storeNote').textContent = lib.ready
    ? 'Стикеры общие для всей команды и доступны с любого телефона. Лучше всего подходят PNG с прозрачным фоном.'
    : 'Загружаю стикеры…';
}
$('#btnStkEdit').onclick = () => { stkEdit = !stkEdit; renderMy(); };
async function deleteSticker(s){
  try{ await api('stickers?id=' + encodeURIComponent(s.id), { method:'DELETE' }); lib.stickers = lib.stickers.filter(x => x !== s); renderMy(); }
  catch(e){ toast('Не удалось удалить стикер: ' + e.message); }
}
$('#fileSticker').addEventListener('change', async e => {
  const files = [...e.target.files]; if (!files.length) return;
  toast(files.length > 1 ? `Загружаю стикеры: ${files.length}…` : 'Загружаю стикер…', 2000);
  let ok = 0;
  for (const f of files){
    try{
      const c = await readImage(f, 900);
      const blob = await new Promise(r => c.toBlob(r, 'image/png'));
      const d = await api('stickers', { method:'POST', headers:{ 'content-type':'image/png' }, body: blob });
      lib.stickers.push(d.item); ok++; renderMy();
    } catch(err){ toast('Стикер не сохранился: ' + (err.message || 'попробуйте другой файл.')); }
  }
  if (ok) toast(ok > 1 ? `Добавлено стикеров: ${ok}` : 'Стикер добавлен');
});
async function addSticker(src, ref){
  try{ const im = await loadImg(src); const ar = im.naturalHeight / im.naturalWidth || 1;
    const w = 380; const L = { id: uid++, type:'sticker', img: im, src, ref, x: W/2, y: H/2, w, h: w*ar, rot: 0, flip: false };
    S.layers.push(L); select(L);
  } catch { toast('Стикер не загрузился. Попробуйте ещё раз.'); }
}
function renderBase(){
  const box = $('#baseStickers'); box.innerHTML = '';
  baseList().forEach(({ id, src }) => { const b = document.createElement('button'); b.className='stk'; b.setAttribute('aria-label','Стикер');
    const im = document.createElement('img'); im.alt=''; im.src = src; b.append(im); b.onclick = () => addSticker(src, 'base:'+id); box.append(b); });
}
""")
cut('async function initCloud(){', '/* ---------- text ---------- */', '')

# ---- saved backgrounds: server storage ----
cut('/* storage: Claude version keeps backgrounds', '/* end saved backgrounds */', r"""/* storage: backgrounds live on the server, shared by the team */
const bgURL = id => '/api/file?kind=bg&id=' + encodeURIComponent(id);
async function loadBgs(){
  try{ const d = await api('backgrounds'); bgs.list = d.backgrounds.map(g => ({ id: g.id, src: bgURL(g.id) })); }
  catch(e){ if (e.code !== 'auth') toast('Не удалось загрузить фоны: ' + e.message); }
  renderBgs();
}
$('#btnBgSave').onclick = async () => {
  if (!S.bgImg) return; const btn = $('#btnBgSave'); btn.disabled = true;
  try{
    const d = await api('backgrounds', { method:'POST', headers:{ 'content-type':'image/jpeg' }, body: await bgBlob() });
    bgs.list.push({ id: d.item.id, src: bgURL(d.item.id) }); S.bgImg.saved = d.item.id;
    toast('Фон сохранён в «Мои фоны»'); syncBgPhoto();
  } catch(e){ toast('Фон не сохранился: ' + (e.message || 'попробуйте ещё раз.')); }
  finally { btn.disabled = false; }
};
async function deleteBg(g){
  try{
    await api('backgrounds?id=' + encodeURIComponent(g.id), { method:'DELETE' });
    bgs.list = bgs.list.filter(x => x.id !== g.id);
    if (S.bgImg?.saved === g.id) delete S.bgImg.saved;
    bgs.armed = null; toast('Фон удалён'); syncBgPhoto();
  } catch(e){ toast('Фон не удалился: ' + e.message); }
}
""")

# ---- export: native share sheet / download ----
cut('/* ---------- export ---------- */', '/* ---------- clear ---------- */', r"""/* ---------- export ---------- */
let lastBlob = null, lastURL = null;
function toast(msg, ms=3200){ const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, ms); }
const stamp = () => { const d = new Date(), p = n => String(n).padStart(2,'0'); return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`; };
$('#btnExport').onclick = async () => {
  try{ await document.fonts.ready; } catch {}
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  render(c.getContext('2d'), 1, true);
  try{ lastBlob = await new Promise((res, rej) => { try{ c.toBlob(b => b ? res(b) : rej(), 'image/jpeg', 0.94); } catch(e){ rej(e); } }); }
  catch { toast('Не получилось собрать картинку. Обновите страницу и попробуйте снова.'); return; }
  if (lastURL) URL.revokeObjectURL(lastURL); lastURL = URL.createObjectURL(lastBlob);
  $('#exportImg').src = lastURL; $('#exportSheet').hidden = false;
  if (S.layers.some(l => l.type==='photo' && !S.pool[l.slot])) toast('Пустые рамки в сторис не попадают');
};
$('#btnCloseSheet').onclick = () => $('#exportSheet').hidden = true;
$('#btnSaveFile').onclick = async () => {
  if (!lastBlob) return;
  const file = new File([lastBlob], `niro-story-${stamp()}.jpg`, { type:'image/jpeg' });
  if (navigator.canShare?.({ files:[file] })){
    try{ await navigator.share({ files:[file] }); return; } catch(e){ if (e?.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = lastURL; a.download = file.name; document.body.append(a); a.click(); a.remove();
};

""")

# ---- boot ----
R("""  renderMy(); syncBg();""", """  renderMy(); syncBg(); renderBgs();""")
R("""  loadLocal(); initCloud();
  try{ if (window.claude?.use) downloads = await claude.use('downloads'); } catch {}
}""", """  loadStickers(); loadTemplates(); loadBgs();
}""")

# ---- templates: server storage ----
s = re.sub(r"const T = \{ cloud: \[\], cur: null, hidden: .*?\n", "const T = { list: [], cur: null, hidden: new Set() };\n", s, count=1)
R("""  if (ref.startsWith('asset:')) return cloudSrc(ref.slice(6));
  if (ref.startsWith('local:')){ const k = ref.slice(6); let s = localStk.find(x => x.key === k); if (!s){ await loadLocal(); s = localStk.find(x => x.key === k); } if (s) return s.src; }
""", """  if (ref.startsWith('st:')) return fileURL(ref.slice(3));
""")
cut("const LS_KEY = 'gs-templates';", "const thumbCache = new Map();", """function savedList(){ return T.list; }
async function loadTemplates(){
  try{ const [d, st] = await Promise.all([api('templates'), api('settings')]);
    T.list = d.templates; T.hidden = new Set(st.hiddenBase || []); }
  catch(e){ if (e.code !== 'auth') toast('Не удалось загрузить шаблоны: ' + e.message); }
  renderTpl();
}
""")
R("""  try{
    if (cloud.db) await cloud.db.doc('settings/templates').set({ hiddenBase: [...set] });
    else localStorage.setItem(HIDDEN_KEY, JSON.stringify([...set]));
  } catch { toast('Не удалось сохранить изменения. Проверьте интернет.'); }""",
  """  try{ await api('settings', { method:'PUT', headers:{ 'content-type':'application/json' }, body: JSON.stringify({ hiddenBase: [...set] }) }); }
  catch(e){ toast('Изменение не сохранилось: ' + e.message); }""")
cut('function subscribeTemplates(){', "$('#tplNewCancel').onclick", '')
cut("$('#tplNewSave').onclick", 'let delArm = 0;', r"""$('#tplNewSave').onclick = async () => {
  const name = $('#tplNewName').value.trim() || 'Шаблон';
  try{
    const d = await api('templates', { method:'POST', headers:{ 'content-type':'application/json' }, body: JSON.stringify({ name, scene: sceneOf() }) });
    T.list.push(d.template); T.cur = { id: d.template.id, name };
    $('#tplNew').hidden = true; toast('Шаблон «' + name + '» сохранён'); renderTpl();
  } catch(e){ toast('Шаблон не сохранился: ' + e.message); }
};
$('#tplUpdate').onclick = async () => {
  const c = T.cur; if (!c || c.base) return; const name = $('#tplName').value.trim() || c.name;
  try{
    const d = await api('templates?id=' + encodeURIComponent(c.id), { method:'PUT', headers:{ 'content-type':'application/json' }, body: JSON.stringify({ name, scene: sceneOf() }) });
    T.list = T.list.map(t => t.id === c.id ? d.template : t);
    c.name = name; toast('Изменения в «' + name + '» сохранены'); renderTpl();
  } catch(e){ toast('Изменения не сохранились: ' + e.message); }
};
$('#tplDelMode').onclick = () => { T.del = !T.del; T.armed = null; $('#tplNew').hidden = true; renderTpl(); };
async function deleteTpl(t){
  try{
    await api('templates?id=' + encodeURIComponent(t.id), { method:'DELETE' });
    T.list = T.list.filter(x => x.id !== t.id);
    if (T.cur?.id === t.id) T.cur = null; T.armed = null;
    toast('Шаблон «' + t.name + '» удалён'); renderTpl();
  } catch(e){ toast('Шаблон не удалился: ' + e.message); }
}
""")

# ---- sign-in: checked on the server ----
cut('/* ---------- sign-in ---------- */', '})();\n</script>', r"""/* ---------- sign-in (checked on the server; the session cookie remembers this device for a year) ---------- */
function enter(){ $('#gate').hidden = true; $('#app').hidden = false; boot(); requestAnimationFrame(resize); }
function showGate(){ $('#app').hidden = true; $('#gate').hidden = false; $('#lgErr').hidden = true; setTimeout(() => $('#lgUser').focus(), 30); }
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault(); $('#lgErr').hidden = true;
  const btn = e.submitter || $('#loginForm button'); btn.disabled = true;
  try{
    await api('login', { method:'POST', headers:{ 'content-type':'application/json' },
      body: JSON.stringify({ user: $('#lgUser').value.trim(), password: $('#lgPass').value }) });
    $('#lgPass').value = '';
    if (booted){ $('#gate').hidden = true; $('#app').hidden = false; loadStickers(); loadTemplates(); loadBgs(); requestAnimationFrame(resize); } else enter();
  } catch(err){
    $('#lgErr').textContent = err.status === 401 ? 'Неверный логин или пароль. Проверьте раскладку и попробуйте снова.' : err.message;
    $('#lgErr').hidden = false;
  } finally { btn.disabled = false; }
});
$('#btnMe').onclick = e => { e.stopPropagation(); const m = $('#meMenu'); m.hidden = !m.hidden; $('#btnMe').setAttribute('aria-expanded', String(!m.hidden)); };
document.addEventListener('pointerdown', e => { if (!e.target.closest('.me')) $('#meMenu').hidden = true; });
$('#btnLogout').onclick = async () => { $('#meMenu').hidden = true; try{ await api('logout', { method:'POST' }); } catch {} showGate(); };
(async () => {
  try{ await api('me'); enter(); }
  catch(e){ if (e.code !== 'auth'){ showGate(); $('#lgErr').textContent = e.message; $('#lgErr').hidden = false; } }
})();
""")

script = s.split('<script>', 1)[1]
for bad in ['cloud.', 'claude.use', 'window.claude', 'localStk', 'idb.', 'loadLocal', 'downloads', 'localTpl', 'HIDDEN_KEY, JSON']:
    assert bad not in script, bad
open(out, 'w', encoding='utf-8').write(s)
print('ok', len(s))
