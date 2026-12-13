export const STORAGE_KEY = 'vremya-est-products-v1';
export const visuals = Object.freeze({
  'Молочные': { emoji: '🥛', bg: '#F2F1E8' },
  'Овощи и зелень': { emoji: '🥬', bg: '#EAF5E7' },
  'Фрукты и ягоды': { emoji: '🍓', bg: '#FCECE9' },
  'Крупы': { emoji: '🌾', bg: '#F9F0E2' },
  'Другое': { emoji: '🧺', bg: '#F0F0F8' }
});
export function localToday(now = new Date()) {
  return [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
}
export function isValidDate(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso) || iso.startsWith('0000')) return false;
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isFinite(+d) && d.toISOString().slice(0,10) === iso;
}
export function dateWithOffset(days, today = localToday()) {
  const d = new Date(`${today}T00:00:00Z`); d.setUTCDate(d.getUTCDate()+days);
  return d.toISOString().slice(0,10);
}
export function diffDays(iso, today = localToday()) {
  return Math.round((Date.parse(`${iso}T00:00:00Z`)-Date.parse(`${today}T00:00:00Z`))/86400000);
}
export const isSoon = days => days >= 0 && days <= 3;
export function statusFor(days) {
  if (days < 0) return { text:'Срок истёк', className:'status-expired' };
  if (days === 0) return { text:'Сегодня', className:'status-today' };
  if (days <= 3) return { text:days===1?'Остался 1 день':`Осталось ${days} дня`, className:'status-soon' };
  return { text:`Ещё ${days} дн.`, className:'status-later' };
}
export function validateInput({name, category, expiry}, today = localToday(), allowPast = false) {
  const errors = {};
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 50) errors.name = 'Введи название от 1 до 50 символов.';
  if (!Object.hasOwn(visuals, category)) errors.category = 'Выбери категорию из списка.';
  if (!isValidDate(expiry) || (!allowPast && expiry < today)) errors.expiry = 'Выбери корректную дату не раньше сегодняшнего дня.';
  return errors;
}
export function validRecord(p) {
  return p && typeof p === 'object' && !Array.isArray(p) && typeof p.id === 'string' && p.id.trim().length > 0 && p.id.length <= 100 &&
    Object.keys(validateInput(p, '2000-01-01', true)).length === 0 && typeof p.createdAt === 'number' && Number.isFinite(p.createdAt) && p.createdAt >= 0 &&
    (p.usedAt === undefined ? p.outcome === undefined : Number.isFinite(p.usedAt) && p.usedAt >= 0 && ['used','removed'].includes(p.outcome));
}
export function parseRecords(raw) {
  const records = JSON.parse(raw);
  if (!Array.isArray(records) || !records.every(validRecord) || new Set(records.map(p=>p.id)).size !== records.length) throw new Error('Некорректные данные');
  return records;
}
export function seed(today = localToday(), now = Date.now()) {
  return [['Свежая малина','Фрукты и ягоды',1],['Греческий йогурт','Молочные',2],['Помидоры черри','Овощи и зелень',5],['Овсяные хлопья','Крупы',34]].map(([name,category,offset],i)=>({id:`seed-${i+1}`,name,category,expiry:dateWithOffset(offset,today),createdAt:now-4000+i*1000}));
}
export function activeRecords(records) { return records.filter(p=>p.usedAt === undefined); }
export function filterRecords(records, {filter='all', query='', day='', today=localToday()}={}) {
  const q = query.trim().toLowerCase();
  return activeRecords(records).filter(p=>{
    const days=diffDays(p.expiry,today);
    return (!day || p.expiry===day) && (filter==='all'||filter==='soon'&&isSoon(days)||filter==='later'&&days>3||filter==='expired'&&days<0) && (p.name.toLowerCase().includes(q)||p.category.toLowerCase().includes(q));
  }).sort((a,b)=>a.expiry.localeCompare(b.expiry)||b.createdAt-a.createdAt);
}
export function finishProduct(records,id,today=localToday(),now=Date.now()) {
  return records.map(p=>p.id===id&&p.usedAt===undefined?{...p,usedAt:now,outcome:p.expiry<today?'removed':'used'}:p);
}
export function restoreProduct(records,id) {
  return records.map(p=>{if(p.id!==id)return p; const {usedAt,outcome,...rest}=p; return rest;});
}
export function statistics(records) {
  const used=records.filter(p=>p.outcome==='used').length, removed=records.filter(p=>p.outcome==='removed').length;
  return {used,removed,total:used+removed,percent:used+removed?Math.round(100*used/(used+removed)):null};
}
export function week(records,today=localToday()) {
  const active=activeRecords(records);
  return Array.from({length:7},(_,i)=>{const date=dateWithOffset(i,today);return {date,count:active.filter(p=>p.expiry===date).length};});
}
