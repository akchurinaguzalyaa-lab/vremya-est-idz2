const STORAGE_KEY = 'vremya-est-products-v1';
const emojis = {
  'Молочные': { emoji: '🥛', bg: '#F2F1E8' },
  'Овощи и зелень': { emoji: '🥬', bg: '#EAF5E7' },
  'Фрукты и ягоды': { emoji: '🍓', bg: '#FCECE9' },
  'Крупы': { emoji: '🌾', bg: '#F9F0E2' },
  'Другое': { emoji: '🧺', bg: '#F0F0F8' }
};
const el = (id) => document.getElementById(id);
let products = loadProducts();
let activeFilter = 'all';
let query = '';
let previousFocus = null;
let toastTimer;

function localToday() {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
}
function dateWithOffset(days) {
  const d = new Date(); d.setHours(12,0,0,0); d.setDate(d.getDate()+days);
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}
function diffDays(iso) {
  const d = new Date(`${iso}T12:00:00`);
  const today = new Date(`${localToday()}T12:00:00`);
  return Math.round((d-today) / 86400000);
}
function formatDate(iso) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('ru-RU', {day:'numeric', month:'long'});
}
function seed() {
  return [
    { id:'seed-1', name:'Свежая малина', category:'Фрукты и ягоды', expiry:dateWithOffset(1), createdAt:Date.now()-4000 },
    { id:'seed-2', name:'Греческий йогурт', category:'Молочные', expiry:dateWithOffset(2), createdAt:Date.now()-3000 },
    { id:'seed-3', name:'Помидоры черри', category:'Овощи и зелень', expiry:dateWithOffset(5), createdAt:Date.now()-2000 },
    { id:'seed-4', name:'Овсяные хлопья', category:'Крупы', expiry:dateWithOffset(34), createdAt:Date.now()-1000 }
  ];
}
function isValidDate(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const date = new Date(`${iso}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === iso;
}
function isValidProduct(product) {
  return product !== null && typeof product === 'object' && !Array.isArray(product)
    && typeof product.id === 'string' && product.id.trim().length > 0
    && typeof product.name === 'string' && product.name.trim().length > 0 && product.name.length <= 50
    && typeof product.category === 'string' && Object.hasOwn(emojis, product.category)
    && isValidDate(product.expiry)
    && typeof product.createdAt === 'number' && Number.isFinite(product.createdAt) && product.createdAt >= 0;
}
function loadProducts() {
  try {
    const cached = localStorage.getItem(STORAGE_KEY);
    if (cached !== null) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed)) return parsed.filter(isValidProduct);
    }
  } catch (e) { console.warn('Локальное хранилище недоступно', e); }
  return seed();
}
function persist(nextProducts) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextProducts));
    return true;
  } catch (e) {
    console.warn('Не удалось сохранить локально', e);
    return false;
  }
}
function escapeHTML(raw) {
  return String(raw).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
}
function statusFor(days) {
  if (days < 0) return { text:'Срок истёк', className:'status-expired' };
  if (days === 0) return { text:'Сегодня', className:'status-today' };
  if (days <= 3) return { text:days === 1 ? 'Остался 1 день' : `Осталось ${days} дня`, className:'status-soon' };
  return { text:`Ещё ${days} дн.`, className:'status-later' };
}
function isSoon(days) { return days >= 0 && days <= 3; }
function render() {
  const total = products.length;
  const soon = products.filter(p => isSoon(diffDays(p.expiry))).length;
  el('totalCount').textContent = total;
  el('soonCount').textContent = soon;
  el('inlineCount').textContent = String(total).padStart(2,'0');
  el('sideCount').textContent = total;
  el('filterAllCount').textContent = total;
  el('heroSummary').innerHTML = soon === 0 ? 'Сейчас ничего не требует спешки.<br />Пусть всё идёт своим чередом.' : `${soon} ${plural(soon,'продукт','продукта','продуктов')} ${soon === 1 ? 'ждёт' : 'ждут'} своего часа.<br />Загляни в список ниже.`;
  const list = products.filter(p => {
    const days = diffDays(p.expiry);
    const passFilter = activeFilter==='all' || (activeFilter==='soon' && isSoon(days)) || (activeFilter==='later' && days>3);
    return passFilter && (p.name.toLowerCase().includes(query) || p.category.toLowerCase().includes(query));
  }).sort((a,b)=>a.expiry.localeCompare(b.expiry) || b.createdAt-a.createdAt);
  const holder = el('productList');
  holder.innerHTML = list.length ? list.map(p => {
    const d=diffDays(p.expiry), status=statusFor(d), visual=emojis[p.category]||emojis['Другое'];
    return `<article class="card product-item"><div class="product-emoji" style="background:${visual.bg}" aria-hidden="true">${visual.emoji}</div><div class="product-info"><div class="product-category">${escapeHTML(p.category)}</div><div class="product-name">${escapeHTML(p.name)}</div><div class="product-expiry">Годен до ${formatDate(p.expiry)}</div></div><span class="badge status-badge ${status.className}">${status.text}</span></article>`;
  }).join('') : '<div class="empty-state"><span aria-hidden="true">🌿</span><h3>Здесь пока пусто</h3><p>В этом списке ничего нет. Попробуй другой фильтр или добавь продукт.</p><button type="button" id="resetFilters">Показать все продукты ↗</button></div>';
  const reset = el('resetFilters');
  if (reset) reset.addEventListener('click',()=> { el('searchInput').value=''; query=''; changeFilter('all'); });
}
function plural(n,one,few,many){const a=Math.abs(n)%100, b=a%10;return a>10&&a<20?many:b>1&&b<5?few:b===1?one:many}
function changeFilter(key) {
  activeFilter=key;
  document.querySelectorAll('[data-filter]').forEach(btn=>{
    const yes=btn.dataset.filter===key;
    btn.classList.toggle('active',yes);btn.setAttribute('aria-pressed',yes?'true':'false');
  });
  render();
}
function openModal() {
  previousFocus = document.activeElement;
  el('productForm').reset();
  clearErrors();
  el('expiryDate').min=localToday();
  el('expiryDate').value=dateWithOffset(3);
  el('modalLayer').hidden=false;
  document.body.style.overflow='hidden';
  el('productName').focus();
}
function closeModal() {
  el('modalLayer').hidden=true;
  document.body.style.overflow='';
  if (previousFocus && previousFocus.focus) previousFocus.focus();
}
function clearErrors(){['productName','expiryDate'].forEach(id=>el(id).classList.remove('is-invalid'));el('nameError').hidden=true;el('dateError').hidden=true;el('saveError').hidden=true}
function showToast(message) {
  const container=el('toastArea');
  container.innerHTML=`<div class="alert toast-message" role="status">✓ &nbsp; ${escapeHTML(message)}</div>`;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>{container.innerHTML=''},3500);
}
function saveNew(e) {
  e.preventDefault();
  clearErrors();
  const name=el('productName').value.trim();
  const category=el('productCategory').value;
  const expiry=el('expiryDate').value;
  let invalid=null;
  if (!name) { el('productName').classList.add('is-invalid'); el('nameError').hidden=false;invalid=el('productName'); }
  if (!isValidDate(expiry) || expiry<localToday()) { el('expiryDate').classList.add('is-invalid'); el('dateError').hidden=false;if(!invalid)invalid=el('expiryDate'); }
  if (invalid) { invalid.focus(); return; }
  const nextProducts = [...products, {id:globalThis.crypto?.randomUUID?.() || String(Date.now()),name,category,expiry,createdAt:Date.now()}];
  if (!persist(nextProducts)) {
    clearTimeout(toastTimer);
    el('toastArea').innerHTML='';
    el('saveError').hidden=false;
    el('saveError').focus();
    return;
  }
  products = nextProducts;
  el('searchInput').value='';query='';
  changeFilter('all');
  closeModal();
  showToast('Продукт добавлен — теперь всё под контролем!');
  el('products').scrollIntoView({behavior:'smooth',block:'start'});
}

el('currentDate').textContent=new Date().toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'});
el('addTop').addEventListener('click',openModal);
el('sideAdd').addEventListener('click',openModal);
el('closeModal').addEventListener('click',closeModal);
el('cancelModal').addEventListener('click',closeModal);
el('modalBackdrop').addEventListener('click',closeModal);
el('productForm').addEventListener('submit',saveNew);
el('searchInput').addEventListener('input',e=>{query=e.target.value.toLowerCase().trim();render()});
document.querySelectorAll('[data-filter]').forEach(btn=>btn.addEventListener('click',()=>changeFilter(btn.dataset.filter)));
el('showSoon').addEventListener('click',()=>{changeFilter('soon');el('products').scrollIntoView({behavior:'smooth',block:'start'});});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && !el('modalLayer').hidden) closeModal();
  if(e.key==='Tab' && !el('modalLayer').hidden){
    const focusables=[...el('modalLayer').querySelectorAll('button,input,select')].filter(x=>!x.disabled);
    const first=focusables[0],last=focusables.at(-1);
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
    if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
  }
});
render();
