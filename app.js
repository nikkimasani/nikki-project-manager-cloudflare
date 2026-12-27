const KEY='nikki-project-manager-cloudflare-v1';
const state=load();
const statuses=[['todo','To do'],['doing','In progress'],['done','Done']];
const $=id=>document.getElementById(id);
const board=$('board'),search=$('search'),notes=$('notes'),modal=$('modal'),form=$('taskForm');
notes.value=state.notes||'';
function load(){try{return JSON.parse(localStorage.getItem(KEY))||{tasks:[],notes:''}}catch{return{tasks:[],notes:''}}}
function save(){state.notes=notes.value;localStorage.setItem(KEY,JSON.stringify(state))}
function esc(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
const ymd=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const daysTo=due=>Math.round((new Date(due+'T12:00:00')-new Date(ymd(new Date())+'T12:00:00'))/864e5);
function dueTag(t){
  if(!t.due||t.status==='done')return'';
  const n=daysTo(t.due),day=new Date(t.due+'T12:00:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
  if(n<0)return`<span class="late">Overdue, was due ${day}</span>`;
  if(n===0)return'<span class="today">Due today</span>';
  if(n===1)return'<span class="today">Due tomorrow</span>';
  return`<span>Due ${day}</span>`;
}
const rank={high:0,'':1,low:2};
// Dated work first by date, then by priority, so the top of the list is what to do next.
function order(a,b){return(a.due||'9999').localeCompare(b.due||'9999')||(rank[a.priority||'']-rank[b.priority||''])||(a.updatedAt||0)-(b.updatedAt||0)}
function render(){
  const q=search.value.trim().toLowerCase();
  board.innerHTML=statuses.map(([id,label])=>{
    const items=state.tasks.filter(t=>t.status===id&&(!q||`${t.title} ${t.project} ${t.detail}`.toLowerCase().includes(q))).sort(id==='done'?(a,b)=>(b.updatedAt||0)-(a.updatedAt||0):order);
    const none=q?'No match.':id==='todo'?'Nothing to do. Add a task to get started.':id==='doing'?'Start a task and it moves here.':'Finished tasks land here.';
    return `<section class="col"><h2>${label}<span class="count">${items.length}</span></h2><div class="cards">${items.length?items.map(taskCard).join(''):`<div class="empty">${none}</div>`}</div></section>`}).join('');
  const open=state.tasks.filter(t=>t.status!=='done'&&t.due),late=open.filter(t=>daysTo(t.due)<0).length,now=open.filter(t=>daysTo(t.due)===0).length;
  $('dueLine').hidden=!late&&!now;
  $('dueLine').textContent=[now?`${now} due today`:'',late?`${late} overdue`:''].filter(Boolean).join(', ');
  $('clearDone').hidden=!state.tasks.some(t=>t.status==='done');
  $('projectList').innerHTML=[...new Set(state.tasks.map(t=>t.project).filter(Boolean))].map(p=>`<option value="${esc(p)}">`).join('');
}
function taskCard(t){
  const next={todo:['doing','Start'],doing:['done','Finish'],done:['todo','Reopen']}[t.status];
  const tags=[dueTag(t),t.priority==='high'&&t.status!=='done'?'<span class="high">High priority</span>':t.priority==='low'?'<span>Low priority</span>':'',t.project?`<span>${esc(t.project)}</span>`:''].filter(Boolean).join('');
  return `<article class="card ${t.priority==='high'&&t.status!=='done'?'high':''}"><h3>${esc(t.title)}</h3>${t.detail?`<p>${esc(t.detail)}</p>`:''}${tags?`<div class="tags">${tags}</div>`:''}<div class="move"><button data-to="${next[0]}" data-id="${esc(t.id)}">${next[1]}</button><button data-edit="${esc(t.id)}">Edit</button></div></article>`;
}
let undoTimer;
function undoable(text,change){
  const before=JSON.stringify(state.tasks);change();save();render();
  const el=$('toast');el.querySelector('span').textContent=text;el.hidden=false;clearTimeout(undoTimer);undoTimer=setTimeout(()=>el.hidden=true,8000);
  el.querySelector('button').onclick=()=>{state.tasks=JSON.parse(before);save();render();el.hidden=true};
}
board.addEventListener('click',e=>{
  const move=e.target.closest('[data-to]'),edit=e.target.closest('[data-edit]');
  if(edit)return open(state.tasks.find(t=>t.id===edit.dataset.edit));
  const t=move&&state.tasks.find(x=>x.id===move.dataset.id);if(!t)return;
  undoable({doing:'Started',done:'Finished',todo:'Reopened'}[move.dataset.to],()=>{t.status=move.dataset.to;t.updatedAt=Date.now()});
});
function open(t=null){
  form.dataset.id=t?.id||'';$('modalTitle').textContent=t?'Edit task':'New task';$('deleteBtn').hidden=!t;
  $('taskTitle').value=t?.title||'';$('taskProject').value=t?.project||'';$('taskDetail').value=t?.detail||'';$('taskStatus').value=t?.status||'todo';$('taskDue').value=t?.due||'';$('taskPriority').value=t?.priority||'';
  modal.classList.add('open');$('taskTitle').focus();
}
function close(){modal.classList.remove('open');form.reset();form.dataset.id=''}
form.addEventListener('submit',e=>{
  e.preventDefault();
  const item={id:form.dataset.id||crypto.randomUUID(),title:$('taskTitle').value.trim(),project:$('taskProject').value.trim(),detail:$('taskDetail').value.trim(),status:$('taskStatus').value,due:$('taskDue').value,priority:$('taskPriority').value,updatedAt:Date.now()};
  const i=state.tasks.findIndex(t=>t.id===item.id);if(i>=0)state.tasks[i]=item;else state.tasks.push(item);save();close();render();
});
$('deleteBtn').onclick=()=>{const id=form.dataset.id;close();undoable('Task deleted',()=>{state.tasks=state.tasks.filter(t=>t.id!==id)})};
$('newTaskBtn').onclick=()=>open();$('cancelBtn').onclick=close;modal.addEventListener('click',e=>{if(e.target===modal)close()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
search.addEventListener('input',render);notes.addEventListener('input',save);
$('clearDone').onclick=()=>{const n=state.tasks.filter(t=>t.status==='done').length;undoable(`${n} finished task${n===1?'':'s'} cleared`,()=>{state.tasks=state.tasks.filter(t=>t.status!=='done')})};
$('exportBtn').onclick=()=>{save();const blob=new Blob([JSON.stringify({version:1,exportedAt:new Date().toISOString(),...state},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`nikki-project-manager-${ymd(new Date())}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
$('importInput').addEventListener('change',async e=>{
  const f=e.target.files?.[0];if(!f)return;
  try{const data=JSON.parse(await f.text());if(!Array.isArray(data.tasks))throw Error();
    undoable('Backup restored',()=>{state.tasks=data.tasks.filter(t=>t&&t.title&&['todo','doing','done'].includes(t.status)).map(t=>({...t,id:t.id||crypto.randomUUID()}));notes.value=String(data.notes||'')});
  }catch{const el=$('toast');el.querySelector('span').textContent='That file isn’t a Project Manager backup.';el.hidden=false;el.querySelector('button').onclick=()=>el.hidden=true}
  e.target.value=''});
render();
