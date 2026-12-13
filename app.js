import { STORAGE_KEY, visuals, localToday, dateWithOffset, diffDays, statusFor, isSoon, validateInput, parseRecords, seed, activeRecords, filterRecords, finishProduct, restoreProduct, statistics, week } from './model.js';
const el = id => document.getElementById(id);
let products=[], activeFilter='all', query='', selectedDay='', editingId=null, previousFocus=null, toastTimer, storageBlocked=false;
const formatDate=iso=>new Date(`${iso}T12:00:00`).toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
function notice(message){el('storageNotice').textContent=message;el('storageNotice').hidden=false;}
function initialize(){
  try {const raw=localStorage.getItem(STORAGE_KEY);if(raw===null){products=seed();localStorage.setItem(STORAGE_KEY,JSON.stringify(products));}else products=parseRecords(raw);}
  catch {storageBlocked=true;products=[];notice('Не удалось прочитать или создать локальные данные. Записи не перезаписываются. Проверь настройки хранилища и перезагрузи страницу.');}
}
function persist(next){
  if(storageBlocked)return false;
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(next));products=next;return true;}catch{return false;}
}
function make(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function button(text,handler,cls='text-action'){const n=make('button',cls,text);n.type='button';n.addEventListener('click',handler);return n;}
function toast(message){clearTimeout(toastTimer);const messageNode=make('div','alert toast-message',`✓  ${message}`);messageNode.setAttribute('role','status');el('toastArea').replaceChildren(messageNode);toastTimer=setTimeout(()=>el('toastArea').replaceChildren(),3500);}
function changeFilter(key){activeFilter=key;selectedDay='';render();}
function resetFilters(){query='';el('searchInput').value='';changeFilter('all');}
function productCard(p,today){
  const card=make('article','card product-item');card.dataset.productId=p.id;
  const visual=visuals[p.category];const emoji=make('div','product-emoji',visual.emoji);emoji.style.background=visual.bg;emoji.setAttribute('aria-hidden','true');
  const info=make('div','product-info');const name=make('div','product-name',p.name);name.title=p.name;
  info.append(make('div','product-category',p.category),name,make('div','product-expiry',`Годен до ${formatDate(p.expiry)}`));
  const status=statusFor(diffDays(p.expiry,today));const badge=make('span',`badge status-badge ${status.className}`,status.text);
  const actions=make('div','product-actions');const edit=button('Изменить',()=>openModal(p.id));edit.setAttribute('aria-label',`Изменить ${p.name}`);
  const finish=button(p.expiry<today?'Убрать':'Использовано',()=>{if(persist(finishProduct(products,p.id))){render();toast('Запись перенесена в историю');}else notice('Не удалось сохранить изменение. Запись осталась в списке.');},'text-action finish-action');finish.setAttribute('aria-label',`${p.expiry<today?'Убрать':'Использовано'}: ${p.name}`);
  actions.append(edit,finish);card.append(emoji,info,badge,actions);return card;
}
function render(){
  const today=localToday(), active=activeRecords(products), total=active.length, soon=active.filter(p=>isSoon(diffDays(p.expiry,today))).length;
  el('currentDate').textContent=new Date().toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'});
  for(const id of ['totalCount','sideCount','filterAllCount'])el(id).textContent=total;
  el('inlineCount').textContent=String(total).padStart(2,'0');el('soonCount').textContent=soon;
  el('heroSummary').textContent=soon?`Продуктов, которые стоит использовать скоро: ${soon}. Загляни в список ниже.`:'Сейчас ничего не требует спешки. Пусть всё идёт своим чередом.';
  document.querySelectorAll('[data-filter]').forEach(b=>{const on=b.dataset.filter===activeFilter;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
  const days=week(products,today);if(selectedDay&&!days.some(d=>d.date===selectedDay))selectedDay='';
  el('weekGrid').replaceChildren(...days.map(({date,count},i)=>{const b=button('',()=>{selectedDay=selectedDay===date?'':date;activeFilter='all';query='';el('searchInput').value='';render();},'week-day');b.setAttribute('aria-pressed',String(date===selectedDay));b.setAttribute('aria-label',`${formatDate(date)}, продуктов: ${count}`);b.append(make('span','week-label',i===0?'Сегодня':new Date(`${date}T12:00:00`).toLocaleDateString('ru-RU',{weekday:'short'})),make('strong','week-number',String(Number(date.slice(-2)))),make('span',`week-count ${count?'has-count':''}`,String(count)));return b;}));
  el('clearDay').hidden=!selectedDay;el('dayLabel').hidden=!selectedDay;el('dayLabel').textContent=selectedDay?`Срок годности до ${formatDate(selectedDay)}`:'';
  const list=filterRecords(products,{filter:activeFilter,query,day:selectedDay,today});const holder=el('productList');holder.replaceChildren(...list.map(p=>productCard(p,today)));
  if(!list.length){const empty=make('div','empty-state');empty.append(make('span','','🌿'),make('h3','','Здесь пока пусто'),make('p','','Попробуй другой фильтр или добавь продукт.'),button('Показать все продукты ↗',resetFilters));holder.append(empty);}
  const stats=statistics(products);el('usedCount').textContent=stats.used;el('removedCount').textContent=stats.removed;el('usedPercent').textContent=stats.percent===null?'—':`${stats.percent}%`;el('usedProgress').value=stats.percent??0;el('statsDescription').textContent=stats.total?`${stats.used} из ${stats.total} завершённых записей`:'Пока нет завершённых записей';
  const history=products.filter(p=>p.usedAt!==undefined).sort((a,b)=>b.usedAt-a.usedAt);el('historyList').replaceChildren(...history.map(p=>{const row=make('article','history-item');const info=make('div','history-info');info.append(make('strong','',p.name),make('small','',`${p.outcome==='used'?'Использовано вовремя':'Убрано после срока'} · ${new Date(p.usedAt).toLocaleDateString('ru-RU')}`));const restore=button('Восстановить',()=>{if(persist(restoreProduct(products,p.id))){render();toast('Продукт возвращён в список');}else notice('Не удалось восстановить запись.');});restore.setAttribute('aria-label',`Восстановить ${p.name}`);row.append(info,restore);return row;}));
  if(!history.length)el('historyList').append(make('p','history-empty','Здесь появятся продукты, которые ты использовала или убрала.'));
}
const fields={name:['productName','nameError'],category:['productCategory','categoryError'],expiry:['expiryDate','dateError']};
function clearErrors(){for(const [id,error] of Object.values(fields)){el(id).classList.remove('is-invalid');el(id).removeAttribute('aria-invalid');el(error).hidden=true;}el('saveError').hidden=true;}
function openModal(id=null){editingId=id;previousFocus=document.activeElement;el('productForm').reset();clearErrors();const p=products.find(x=>x.id===id);el('dialogTitle').textContent=p?'Изменить продукт ✳':'Новый продукт ✳';el('expiryDate').min=p&&p.expiry<localToday()?p.expiry:localToday();el('expiryDate').value=p?p.expiry:dateWithOffset(3);if(p){el('productName').value=p.name;el('productCategory').value=p.category;}el('modalLayer').hidden=false;document.querySelector('.app-shell').inert=true;document.body.style.overflow='hidden';el('productName').focus();}
function closeModal(){el('modalLayer').hidden=true;document.querySelector('.app-shell').inert=false;document.body.style.overflow='';if(previousFocus?.isConnected)previousFocus.focus();else el('addTop').focus();}
function save(e){e.preventDefault();clearErrors();const name=el('productName').value.trim(),category=el('productCategory').value,expiry=el('expiryDate').value;const old=products.find(p=>p.id===editingId);const allowPast=!!old&&expiry===old.expiry;const errors=validateInput({name,category,expiry},localToday(),allowPast);const keys=Object.keys(errors);if(keys.length){for(const key of keys){const [id,error]=fields[key];el(id).classList.add('is-invalid');el(id).setAttribute('aria-invalid','true');el(error).textContent=errors[key];el(error).hidden=false;}el(fields[keys[0]][0]).focus();return;}
  const next=old?products.map(p=>p.id===editingId?{...p,name,category,expiry}:p):[...products,{id:crypto.randomUUID?.()??`${Date.now()}-${Math.random().toString(36).slice(2)}`,name,category,expiry,createdAt:Date.now()}];
  if(!persist(next)){el('saveError').hidden=false;el('saveError').focus();return;}closeModal();resetFilters();toast(old?'Изменения сохранены':'Продукт добавлен — теперь всё под контролем!');el('products').scrollIntoView({behavior:'smooth',block:'start'});
}
initialize();
for(const id of ['addTop','sideAdd'])el(id).addEventListener('click',()=>openModal());
for(const id of ['closeModal','cancelModal','modalBackdrop'])el(id).addEventListener('click',closeModal);
el('productForm').addEventListener('submit',save);el('searchInput').addEventListener('input',e=>{query=e.target.value;render();});
document.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>changeFilter(b.dataset.filter)));el('clearDay').addEventListener('click',resetFilters);el('showSoon').addEventListener('click',()=>{query='';el('searchInput').value='';changeFilter('soon');el('products').scrollIntoView({behavior:'smooth'});});
document.addEventListener('keydown',e=>{if(el('modalLayer').hidden)return;if(e.key==='Escape')closeModal();if(e.key==='Tab'){const nodes=[...el('modalLayer').querySelectorAll('button,input,select')].filter(n=>!n.disabled);if(e.shiftKey&&document.activeElement===nodes[0]){e.preventDefault();nodes.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===nodes.at(-1)){e.preventDefault();nodes[0].focus();}}});
window.addEventListener('storage',e=>{if(e.key===STORAGE_KEY||e.key===null){try{const raw=localStorage.getItem(STORAGE_KEY);if(raw===null)throw Error();products=parseRecords(raw);storageBlocked=false;render();}catch{storageBlocked=true;notice('Локальные данные изменились в другой вкладке. Перезагрузи страницу перед продолжением.');}}});
let renderedDay=localToday();setInterval(()=>{if(localToday()!==renderedDay){renderedDay=localToday();render();}},30000);
render();
