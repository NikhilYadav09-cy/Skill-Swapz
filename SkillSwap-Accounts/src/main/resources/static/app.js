const $ = s => document.querySelector(s);
const modal = $('#dialog');
const main = $('#main');
const escapeHTML = text => String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = text => text.toLowerCase().trim().replace(/\s+/g,' ');

const pages = {explore:['Explore','compass'], sessions:['My Sessions','calendar'], messages:['Messages','message'], saved:['Saved','bookmark']};
const baseFilters = () => ({match:false,level:'All',availability:'All',rating:false});
let db = {
  notices:[{text:'New accounts start with 20 credits.',action:'wallet'}],
  unread:true
};
let current = '', category = 'All skills', query = '', sort = 'Recommended', filters = baseFilters(), sessionTab='Upcoming';
let chatId, timer, previousTrigger;
const avatar = (id,size=34) => `<img src="assets/student-${id}.webp" class="avatar" width="${size}" height="${size}" alt="">`;
const poster = p => `<img class="poster" src="assets/skill-${p.id}.webp" alt="" width="508" height="252">`;
const stars = p => `<span class="rating" aria-label="${p.rating} stars from ${p.reviews} reviews">${icon('star',16)}${p.rating.toFixed(1)} <span>(${p.reviews})</span></span>`;
const action = (key,label,symbol,css='',id='') => `<button type="button" class="${css}" data-do="${key}" data-id="${id}">${symbol?icon(symbol,19):''}${label}</button>`;
const iconBtn = (key,label,symbol,id='',css='') => `<button type="button" class="iconbtn ${css}" data-do="${key}" data-id="${id}" aria-label="${label}" title="${label}">${icon(symbol)}</button>`;
const selected = (v,x)=>v===x?'selected':'';
const optionList = (items,choice)=>items.map(x=>`<option ${selected(choice,x)}>${x}</option>`).join('');
const closeBtn = () => iconBtn('close','Close','close','','close');
const head = title => `<div class="dialog-heading"><h2 id="dialogTitle">${title}</h2>${closeBtn()}</div>`;

function toast(msg) {
  clearTimeout(timer);
  $('#toast').textContent = msg;
  $('#toast').classList.add('visible');
  timer=setTimeout(()=>$('#toast').classList.remove('visible'),2900);
}
function dialog(html,css='') {
  closeMenu();
  if (!modal.open) previousTrigger = document.activeElement;
  modal.className = css;
  modal.innerHTML = html;
  if (!modal.open) modal.showModal();
  modal.scrollTop=0;
  document.body.classList.add('has-dialog');
  const t=modal.querySelector('#dialogTitle');
  if(t) {t.tabIndex=-1;t.focus({preventScroll:true});}
}
function hide() {
  if(modal.open) modal.close();
}
modal.addEventListener('close',()=>{
  if (modal.open) return;
  document.body.classList.remove('has-dialog');
  if (previousTrigger?.isConnected) previousTrigger.focus({preventScroll:true});
});
modal.addEventListener('click',e=>{
  if(e.target===modal){
    const b=modal.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom) hide();
  }
});
function header() {
  $('nav').innerHTML=Object.entries(pages).map(([key,[name,symbol]])=>`<a href="#${key}" ${current===key?'aria-current="page"':''}>${icon(symbol,20)}<span>${name}</span></a>`).join('');
  $('.tools').innerHTML=`<button class="wallet" data-do="wallet" aria-label="Credit wallet, ${db.wallet} credits">${icon('coin',21)}<span>${db.wallet} credits</span></button>
    <button class="bell iconbtn ${db.unread?'unread':''}" data-do="notices" aria-label="Notifications${db.unread?', unread':''}">${icon('bell',22)}</button>
    <button class="user-menu" aria-label="Profile menu" aria-expanded="false" data-do="menu">${initials(39)}${icon('down',16)}</button>`;
}
function closeMenu(){
  $('#profileMenu')?.remove();
  $('.user-menu')?.setAttribute('aria-expanded','false');
}
function openMenu(){
  if($('#profileMenu')) return closeMenu();
  $('.user-menu').setAttribute('aria-expanded','true');
  $('.tools').insertAdjacentHTML('beforeend',`<div id="profileMenu" class="menu">
    <div class="menu-user">${initials(40)}<div><strong>${escapeHTML(db.profile.name)}</strong><small>${escapeHTML(accountSession.email)}</small></div></div>
    ${action('profile','My profile','user')}${action('wallet','Credit wallet','coin')}${action('help','How it works','help')}${action('signout','Sign out','logout','sign-out')}</div>`);
}
function go(path) {
  hide();
  closeMenu();
  if(location.hash.slice(1)===path) route();
  else location.hash=path;
}
function route(){
  hide();
  const [requested,chat] = location.hash.slice(1).split('/');
  current=Object.hasOwn(pages,requested)?requested:'explore';
  chatId = chat && /^\d+$/.test(chat) && listings[Number(chat)] ? Number(chat) : undefined;
  document.title=pages[current][0]+' · SkillSwap';
  header();
  if(current==='explore') explore();
  if(current==='saved') savedPage();
  if(current==='sessions') sessionsPage();
  if(current==='messages') messagesPage();
  window.scrollTo(0,0);
}


function canSwap(p) {
  return db.exchangeable.includes(p.id);
}
function wants(p) {
  return db.profile.learn.some(s=>[p.skill,p.title].some(x=>norm(x)===norm(s)));
}
function isMatch(p) { return db.matches.includes(p.id); }
function score(p) { return (wants(p)?2:0)+(canSwap(p)?1:0); }
function results() {
  let list = listings.filter(p=>{
    const corpus = norm([p.name,p.title,p.skill,p.category,p.bio].join(' '));
    return (category==='All skills'||p.category===category)
      && (!query || norm(query).split(' ').every(part=>corpus.includes(part)))
      && (!filters.match || isMatch(p))
      && (filters.level==='All'||p.level===filters.level)
      && (filters.availability==='All'||p.availability===filters.availability)
      && (!filters.rating || p.rating>=4.9);
  });
  if(sort==='Recommended') list.sort((a,b)=>score(b)-score(a));
  if(sort==='Highest rated') list.sort((a,b)=>b.rating-a.rating||b.reviews-a.reviews);
  if(sort==='Most reviewed') list.sort((a,b)=>b.reviews-a.reviews);
  if(sort==='A to Z') list.sort((a,b)=>a.title.localeCompare(b.title));
  return list;
}
function saveControl(p) {
  const saved=db.saved.includes(p.id), label=(saved?'Unsave ':'Save ')+p.title;
  return `<button class="save ${saved?'bookmarked':''}" aria-label="${label}" title="${label}" aria-pressed="${saved}" data-do="save" data-id="${p.id}">${icon('bookmark',19)}</button>`;
}
function card(p){
  return `<article class="skill-card">
    <div class="cover">${poster(p)}${saveControl(p)}</div>
    <div class="card-body">
      <h3><button data-do="peer" data-id="${p.id}">${p.title}</button></h3>
      <div class="teacher">${avatar(p.id,29)}<span>${p.name}</span>${stars(p)}</div>
      <div class="exchange">${icon('swap',18)}<span>Wants</span> <b>${p.wants}</b></div>
    </div></article>`;
}
function empty(iconName,title,copy,btn){
  return `<section class="empty"><div>${icon(iconName,31)}</div><h2>${title}</h2><p>${copy}</p>${btn}</section>`;
}
function explore() {
  main.innerHTML=`<section class="hero">
    <img class="hero-art" src="assets/campus.webp" fetchpriority="high" alt="" width="1942" height="809">
    <div class="hero-copy">
      <h1>Learn a skill. <span>Share yours.</span></h1>
      <p>Swap skills with fellow students and learn something new.</p>
      <form id="search" role="search">
        ${icon('search',23)}<input id="query" aria-label="Search skills or students" placeholder="Search skills or people" maxlength="100" autocomplete="off" value="${escapeHTML(query)}">
        ${iconBtn('clearSearch','Clear search','close','','clear')}<button class="primary" type="submit">Search</button>
      </form>
    </div>
  </section>
  <section class="browse" aria-label="Explore by category">
    <div id="categories">${Object.entries(categories).map(([name,symbol])=>`<button class="chip" aria-pressed="${category===name}" data-do="category" data-name="${name}">${icon(symbol,18)}${name}</button>`).join('')}</div>
    <button class="filters" data-do="filters"></button>
  </section>
  <div class="result-heading">
    <h2 id="resultTitle"></h2>
    <div class="sort"><span>Sort by</span><strong></strong>${icon('down',16)}<select id="sort" aria-label="Sort by">${optionList(['Recommended','Highest rated','Most reviewed','A to Z'],sort)}</select></div>
  </div>
  <div id="activeFilters"></div>
  <div id="results" class="grid"></div><div class="visually-hidden" id="count" role="status"></div>`;
  drawResults();
  $('#query').oninput=e=>{query=e.target.value;drawResults();};
  $('#sort').onchange=e=>{sort=e.target.value;drawResults();};
  $('#search').onsubmit=e=>{
    e.preventDefault();
    $('#query').blur();
    drawResults();
    if (query.trim()) $('.browse').scrollIntoView({behavior:motion(),block:'start'});
  };
}
function motion(){return matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth';}
function drawResults(){
  const list=results();
  const filterLabels = {match:'Mutual matches',level:filters.level,availability:filters.availability,rating:'4.9 stars & up'};
  const keys=Object.keys(filters).filter(k=>filters[k]!==baseFilters()[k]);
  $('.filters').innerHTML=icon('sliders',18)+'<span>Filters</span>'+(keys.length?' ('+keys.length+')':'');
  $('.filters').setAttribute('aria-label','Filters'+(keys.length?', '+keys.length+' active':''));
  $('.filters').classList.toggle('active',keys.length>0);
  $('.sort strong').textContent=sort;
  $('#resultTitle').textContent=query.trim()?'Search results':category!=='All skills'?category:keys.length?'Filtered skills':'Explore skills';
  $('.clear').hidden=!query;
  $('#activeFilters').innerHTML=keys.map(k=>`<button class="tag" data-do="clearFilter" data-key="${k}">${filterLabels[k]}${icon('close',16)}</button>`).join('');
  $('#results').innerHTML=list.map(card).join('')||empty('search','No skills found','Try a different search or clear the filters.',action('resetSearch','Show all skills','','primary'));
  $('#count').textContent=list.length+(list.length===1?' skill found':' skills found');
}
function filterDialog() {
  dialog(`${head('Filter skills')}<form id="filterForm" class="form">
    <label class="checkrow"><input type="checkbox" name="match" ${filters.match?'checked':''}><span>Mutual matches only<small>You each teach a skill the other wants to learn.</small></span></label>
    <label>Experience level<select name="level">${optionList(['All','Beginner','Intermediate'],filters.level)}</select></label>
    <label>Availability<select name="availability">${optionList(['All','Morning','Evening','Weekend'],filters.availability)}</select></label>
    <label class="checkrow"><input type="checkbox" name="rating" ${filters.rating?'checked':''}>4.9 stars & up</label>
    <div class="actions">${action('resetFilters','Reset','','secondary')}<button class="primary">Apply filters</button></div>
  </form>`);
  $('#filterForm').onsubmit=e=>{
    e.preventDefault();
    const data=new FormData(e.target);
    filters={match:data.has('match'),level:data.get('level'),availability:data.get('availability'),rating:data.has('rating')};
    hide();drawResults();
  };
}
function savedPage(){
  main.innerHTML=`<div class="page-head"><h1>Saved skills</h1><p>Keep your favourite teachers and skills in one place.</p></div>
  <div class="grid">${db.saved.map(id=>card(listings[id])).join('')||empty('bookmark','Your list is empty','Use the bookmark on a skill to save it here.',action('home','Explore skills','compass','primary'))}</div>`;
}
async function toggleSave(id) {
  const chosen=db.saved.includes(id);
  if (!await update('/saved/'+id, chosen?'DELETE':'PUT')) return;
  if(current==='saved') savedPage();
  document.querySelectorAll(`.save[data-id="${id}"]`).forEach(btn=>{
    const focused=btn===document.activeElement;
    const parent=btn.parentElement;
    btn.outerHTML=saveControl(listings[id]);
    if(focused) parent.querySelector('.save').focus({preventScroll:true});
  });
  if(!modal.open) toast(chosen?'Removed from saved skills':'Added to saved skills');
}


// Student and personal profiles
function peer(id) {
  const p=listings[id];
  dialog(`<div class="cover large-cover">${poster(p)}${closeBtn()}${saveControl(p)}</div>
    <div class="detail">
    <div class="small-meta">${p.level} <span>·</span> ${p.availability} sessions <span>·</span> 60 min</div>
    <h2 id="dialogTitle">${p.title}</h2>
    <div class="teacher">${avatar(id,40)}<strong>${p.name}</strong>${stars(p)}</div>
    <p>${p.bio}</p>
    <div class="callout"><strong>${icon('swap',19)} ${isMatch(p)?'Mutual match':'Wants to learn '+p.wants}</strong>
    ${canSwap(p)?`<p>Teach ${p.name.split(' ')[0]} ${p.wants} in return for ${p.skill}. No credits needed.</p>`:`<p>Learn with 10 credits, or add ${p.wants} to your profile if you can teach it.</p>${action('profile','Edit my skills','','text-btn',id)}`}</div>
    <div class="actions">${action('chat','Message','message','secondary',id)}${action('book','Book session','calendar','primary',id)}</div>
    </div>`,'peer');
}
function profile(backId) {
  const skills=Array.from(new Set([...listings.flatMap(p=>[p.skill,p.wants]),...db.profile.teach,...db.profile.learn]));
  dialog(`${head('My profile')}
    <form class="form" id="profileForm">
      <div class="identity">${initials(64)}<div><strong>Student account</strong><small>${escapeHTML(accountSession.email)}</small></div></div>
      ${!db.profile.teach.length?'<small>Choose a skill to offer and one to learn. You can also close this form and explore first.</small>':''}
      <label>Display name<input name="name" maxlength="42" required pattern=".*[^\\s].*" value="${escapeHTML(db.profile.name)}"></label>
      <datalist id="skillNames">${skills.map(name=>`<option value="${escapeHTML(name)}"></option>`).join('')}</datalist>
      ${['teach','learn'].map(k=>`<div class="skill-editor"><label for="${k}Input">${k==='teach'?'I can teach':'I want to learn'}</label>
        <div class="tokens" id="${k}List"></div>
        <div class="entry"><input type="text" maxlength="32" id="${k}Input" list="skillNames" placeholder="Add a skill" autocomplete="off"><button aria-label="Add skill to ${k}" type="button" class="secondary">${icon('plus',18)}</button></div></div>`).join('')}
      <small id="profileNote">Add at least one skill in each section to get personalised matches.</small>
      <button class="primary">Save changes</button>
    </form>`);
  const edited=structuredClone(db.profile);
  const render=k=>{
    $('#'+k+'List').innerHTML=edited[k].map((name,i)=>`<button type="button" class="tag" aria-label="Remove ${escapeHTML(name)}" data-index="${i}">${escapeHTML(name)} ${icon('close',16)}</button>`).join('');
  };
  function add(k) {
    const field=$('#'+k+'Input'), value=field.value.trim();
    if(value && !edited[k].some(s=>norm(s)===norm(value))) edited[k].push(value);
    render(k); field.value='';
  }
  for(const k of ['teach','learn']){
    render(k);
    const field=$('#'+k+'Input');
    field.nextElementSibling.onclick=()=>{add(k);field.focus();};
    field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();add(k);}};
    $('#'+k+'List').onclick=e=>{
      const el=e.target.closest('button');
      if(el){edited[k].splice(Number(el.dataset.index),1);render(k);}
    };
  }
  $('#profileForm').onsubmit=async e=>{
    e.preventDefault();
    const name=new FormData(e.target).get('name').trim();
    add('teach');add('learn');
    if(!name||!edited.teach.length||!edited.learn.length) {
      $('#profileNote').classList.add('error');return;
    }
    if (!await update('/profile','PUT',{...edited,name})) return;
    if(current==='explore') drawResults();
    if(Number.isInteger(backId)) peer(backId); else {hide();toast('Profile and matches updated');}
  };
}
function wallet() {
  dialog(`${head('Credit wallet')}<div class="balance">${icon('coin',42)}<strong>${db.wallet} credits</strong></div>
    <p>A one-hour lesson costs 10 credits. Swaps are free. Cancel an upcoming credit booking to get your credits back.</p>
    <h3>Activity</h3><div class="activity">${db.activity.map(x=>`<div><span>${x.name}</span><b class="${x.delta>0?'positive':''}">${x.delta>0?'+':''}${x.delta}</b></div>`).join('')}</div>
    ${action('viewSessions','My sessions','calendar','secondary full')}`);
}
function notices() {
  db.unread=false;header();
  dialog(`${head('Notifications')}<div class="notice-list">${db.notices.map(x=>`<button data-do="${x.action}" data-id="${x.id??''}">${icon(x.action==='wallet'?'coin':x.action==='peer'?'swap':'calendar',22)}<span>${escapeHTML(x.text)}</span></button>`).join('')}</div>`);
}
function info() {
  dialog(`${head('How SkillSwap works')}
    <div class="guide"><h3>Find a skill</h3><p>Choose what you can teach and what you want to learn in your profile. Mutual matches appear first in recommended results.</p>
    <h3>Trade time or use credits</h3><p>Offer the skill a student wants and learn from them for free. Arrange your return lesson in Messages. You can also book a lesson for 10 credits without teaching in return.</p>
    <h3>Plan your session</h3><p>Pick an available time and find your booking under My Sessions. You can reschedule or cancel before it starts.</p>
    <p class="callout">Your profile, credits and bookings belong to your account. The lesson catalogue uses example teachers. Practice messages are private to you.</p></div>
    ${action('profile','Edit my profile','edit','primary full')}`);
}

// Campus hours are Indian Standard Time (UTC+05:30) even when the browser is elsewhere.
const tz='Asia/Kolkata';
const longDate = value => new Date(value).toLocaleDateString('en-GB',{timeZone:tz,weekday:'short',day:'numeric',month:'short',year:'numeric'});
const shortTime = value => new Date(value).toLocaleTimeString('en-US',{timeZone:tz,hour:'numeric',minute:'2-digit'});
const indiaOffset=330*60000;
function availableDays(p) {
  let days=[];
  for(let i=1;i<=14;i++){
    const date=new Date(Date.now()+indiaOffset);
    date.setUTCDate(date.getUTCDate()+i);
    date.setUTCHours(0,0,0,0);
    if (p.availability==='Weekend' && ![0,6].includes(date.getUTCDay())) continue;
    const times=timeSlots[p.availability].map(hour=>new Date(date).setUTCHours(hour,0,0,0)-indiaOffset)
      .filter(time=>!db.sessions.some(s=>s.time===time));
    if(times.length) days.push({day:date.getTime()-indiaOffset,times});
  }
  return days;
}
function book(id,original=null){
  const p=listings[id], days=availableDays(p);
  if(!days.length) {
    dialog(`${head('No open times')}<p>There are no open times in the next two weeks. Message ${p.name} to discuss a different date.</p>${action('chat','Message','message','primary full',id)}`);return;
  }
  const possible=canSwap(p);
  dialog(`${head(original?'Reschedule session':'Book a session')}
    <div class="identity summary">${avatar(p.id,48)}<div><strong>${p.title}</strong><small>${p.name} · 60 min · Online</small></div></div>
    <form class="form" id="bookForm">
      ${original?`<div class="callout">Currently booked for ${longDate(original.time)} at ${shortTime(original.time)}. Your payment stays the same.</div>`:`
      <fieldset><legend>How would you like to learn?</legend>
        ${possible?`<label class="radio"><input type="radio" name="pay" value="swap" checked><span>Swap for ${p.wants}<small>Teach ${p.wants} in a separate session.</small></span><b>Free</b></label>`:''}
        <label class="radio"><input type="radio" name="pay" value="credit" ${possible?'':'checked'}><span>Use credits<small>Available balance · ${db.wallet} credits</small></span><b>10 credits</b></label></fieldset>`}
      <label>Choose a date<select id="date" name="date">${days.map(({day})=>`<option value="${day}">${longDate(day)}</option>`).join('')}</select></label>
      <fieldset><legend>Start time <small>(${tz})</small></legend><div id="slots"></div></fieldset>
      <small id="bookNote">This practice booking is saved to your account.</small>
      <button class="primary" id="confirm">${original?'Save new time':'Confirm booking'}</button>
    </form>`);
  const slots=()=>{
    const {times}=days.find(o=>o.day===Number($('#date').value));
    $('#slots').innerHTML=times.map((ts,i)=>`<label><input type="radio" name="time" value="${ts}" ${i===0?'checked':''}><span>${shortTime(ts)}</span></label>`).join('');
  };
  slots();$('#date').onchange=slots;
  const verify=()=>{
    const disabled=!original && new FormData($('#bookForm')).get('pay')==='credit' && db.wallet<10;
    $('#confirm').disabled=disabled;
    $('#bookNote').textContent=disabled?'You need 10 credits. Try a skill swap instead.':'This practice booking is saved to your account.';
    $('#bookNote').classList.toggle('error',disabled);
  };
  $('#bookForm').onchange=verify;verify();
  $('#bookForm').onsubmit=async e=>{
    e.preventDefault();
    const form=new FormData(e.target);
    const time=Number(form.get('time'));
    const paid=original?original.paid:form.get('pay')==='credit';
    if (!time || time<=Date.now() || db.sessions.some(s=>s.time===time)) return book(id,original);
    const ok=original
        ? await update('/sessions/'+original.time, 'PUT', {time})
        : await update('/sessions', 'POST', {id,time,paid});
    if(!ok) return;
    const text=`${p.title} with ${p.name} · ${longDate(time)}, ${shortTime(time)}`;
    db.notices.unshift({text:`${original?'Rescheduled':'Booked'} · ${text}`,action:'viewSessions'});
    db.unread=true;  header(); sessionTab='Upcoming';
    if(current==='sessions') sessionsPage();
    dialog(`<div class="success">${closeBtn()}<div class="tick">${icon('check',34)}</div><h2 id="dialogTitle">${original?'Session rescheduled':'Session booked!'}</h2>
    <p>${text}</p><small>${paid?'Credit lesson · '+db.wallet+' credits remaining':'Skill swap · You’ll teach '+p.wants+' in return'}</small>
    ${action('viewSessions','View my sessions','calendar','primary full')}${action('close','Close','','text-btn')}</div>`);
  };
}
function sessionsPage() {
  const upcoming=sessionTab==='Upcoming';
  const list=db.sessions.filter(s=>(s.time+3600000>Date.now())===upcoming).sort((a,b)=>upcoming?a.time-b.time:b.time-a.time);
  main.innerHTML=`<div class="page-head"><h1>My Sessions</h1><p>Manage your skill swaps and credit lessons. Times shown in ${tz}.</p></div>
    <div class="tabs">${['Upcoming','Past'].map(tab=>`<button class="chip" data-do="sessionTab" data-name="${tab}" aria-pressed="${sessionTab===tab}">${tab}</button>`).join('')}</div>
    <div class="session-list">${list.map(s=>{
      const p=listings[s.id];
      return `<article class="session">
        ${poster(p)}<div class="session-info"><small>${s.paid?'10 credits':'Swap for '+p.wants} · Online</small><h3>${p.title}</h3><div>with ${p.name}</div>
        <strong>${icon('calendar',17)}${longDate(s.time)} · ${shortTime(s.time)} · 60 min</strong></div>
        <div class="session-tools">${action('chat','Message','message','secondary',p.id)}
        ${s.time>Date.now()?action('move','Reschedule','calendar','secondary',s.time)+action('cancel','Cancel booking','','text-btn danger',s.time):action('book','Book again','','primary',p.id)}</div>
      </article>`;
    }).join('')||empty('calendar',upcoming?'No upcoming sessions':'No past sessions',upcoming?'Book a skill to start your learning calendar.':'Completed sessions will show up here.',action('home','Explore skills','compass','primary'))}</div>`;
}
function cancelSession(time){
  const s=db.sessions.find(x=>x.time===time);
  if(!s || time<=Date.now()) return sessionsPage();
  const p=listings[s.id];
  dialog(`${head('Cancel booking?')}<p>${p.title} with ${p.name} on ${longDate(time)} at ${shortTime(time)}. ${s.paid?'Your 10 credits will be refunded.':'No credits were used.'}</p>
    <div class="actions">${action('close','Keep booking','','secondary')}${action('confirmCancel','Cancel booking','','primary cancel',time)}</div>`);
}
async function refund(time) {
  const s=db.sessions.find(x=>x.time===time);
  if(!s || time<=Date.now()) { hide();sessionsPage();return; }
  const p=listings[s.id];
  if (!await update('/sessions/'+time, 'DELETE')) return;
  db.notices.unshift({text:'Cancelled · '+p.title+' with '+p.name,action:'viewSessions'});
  db.unread=true; hide();header();sessionsPage();toast(s.paid?'Booking cancelled · 10 credits returned':'Booking cancelled');
}

// Conversation previews use the signed-in account’s saved messages.
function messagesPage(){
  const open=Number.isInteger(chatId);
  const recent=Object.keys(db.chats).map(Number).sort((a,b)=>(db.chats[b].at(-1)?.time||0)-(db.chats[a].at(-1)?.time||0)||b-a);
  if(open && !recent.includes(chatId)) recent.unshift(chatId);
  if(!recent.length){
    main.innerHTML=`<div class="page-head"><h1>Messages</h1></div>
      ${empty('message','No conversations yet','Choose a sample teacher and practise writing a message. Only you can read it.',action('compose','New conversation','edit','primary'))}`;
    return;
  }
  const p=listings[open?chatId:recent[0]];
  const chats=recent.map(id=>{
    const peer=listings[id],msg=db.chats[id]?.at(-1);
    return `<a class="contact ${p.id===id?'selected':''}" href="#messages/${id}">${avatar(id,44)}<div><strong>${peer.name}</strong><small>${msg?escapeHTML(msg.text):'New conversation'}</small></div></a>`;
  }).join('');
  main.innerHTML=`<div class="page-head"><h1>Messages</h1></div>
    <section class="messenger ${open?'chat-open':''}">
      <div class="contacts"><div class="inbox"><h3>Inbox</h3>${iconBtn('compose','New conversation','edit')}</div>${chats}</div>
      <div class="conversation"><div class="thread-header">
        ${iconBtn('inbox','Back to inbox','close','','back-inbox')}
        <button class="person" data-do="peer" data-id="${p.id}">${avatar(p.id,40)}<span><strong>${p.name}</strong><small>${p.title}</small></span></button>
        ${action('book','Book','calendar','primary',p.id)}</div>
        <div class="bubbles"><small>Practice chat · Only you can read your messages.</small>
        ${(db.chats[p.id]||[]).map(m=>`<div class="bubble ${m.from==='me'?'me':''}">${escapeHTML(m.text)}</div>`).join('')||`<p>Start a conversation with ${p.name.split(' ')[0]} about ${p.skill}.</p>`}</div>
        <form id="sendForm"><input aria-label="Message" autocomplete="off" placeholder="Write a message…" name="message" maxlength="1200" required><button class="primary" aria-label="Send demo message">${icon('send')}</button></form>
      </div>
    </section>`;
  const log=$('.bubbles');log.scrollTop=log.scrollHeight;
  $('#sendForm').onsubmit=async e=>{
    e.preventDefault();
    const text=new FormData(e.target).get('message').trim();
    if(!text)return;
    if (!await update('/messages/'+p.id, 'POST', {text})) return;
    messagesPage();$('#sendForm input').focus({preventScroll:true});
  };
}
function compose() {
  dialog(`${head('New conversation')}<div class="choose-contact">${listings.map(p=>`<button class="contact" data-do="chat" data-id="${p.id}">${avatar(p.id,40)}<span><strong>${p.name}</strong><small>${p.title}</small></span></button>`).join('')}</div>`);
}
function resetSearch(){
  filters=baseFilters();query='';sort='Recommended';category='All skills';
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-do]');
  if(!e.target.closest('.user-menu')) closeMenu();
  if(!btn) return;
  e.preventDefault();
  const {do:key,id,name}=btn.dataset;
  const num=id?Number(id):undefined;
  switch(key){
    case 'close': hide();break;
    case 'signout':signOut();break;
    case 'home':resetSearch();go('explore');break;
    case 'menu':openMenu();break;
    case 'profile':profile(num);break;
    case 'notices':notices();break;
    case 'wallet':wallet();break;
    case 'help':info();break;
    case 'category':
      category=name;
      document.querySelectorAll('#categories button').forEach(el=>el.setAttribute('aria-pressed',el===btn));
      btn.scrollIntoView({inline:'nearest',block:'nearest',behavior:motion()});drawResults();break;
    case 'filters': filterDialog();break;
    case 'resetFilters':filters=baseFilters();hide();drawResults();break;
    case 'clearFilter': filters[btn.dataset.key]=baseFilters()[btn.dataset.key];drawResults();break;
    case 'clearSearch': query='';$('#query').value='';drawResults();$('#query').focus();break;
    case 'resetSearch':resetSearch();explore();break;
    case 'peer':peer(num);break;
    case 'save':toggleSave(num);break;
    case 'book':book(num);break;
    case 'move':{
      const s=db.sessions.find(x=>x.time===num);
      if(s && s.time>Date.now()) book(s.id,s);else sessionsPage();
      break;
    }
    case 'cancel':cancelSession(num);break;
    case 'confirmCancel':refund(num);break;
    case 'viewSessions':sessionTab='Upcoming';go('sessions');break;
    case 'sessionTab':sessionTab=name;sessionsPage();break;
    case 'chat':go('messages/'+id);break;
    case 'compose':compose();break;
    case 'inbox':go('messages');break;
  }
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && $('#profileMenu')){closeMenu();$('.user-menu').focus();}
});
document.addEventListener('focusin',e=>{if(!e.target.closest('.tools')) closeMenu();});

// Network boundary. The browser displays the server's balance and matching IDs.
// Notification popups live in memory only and disappear at sign-out.
async function fetchState() {
  const response=await fetch('/api/dashboard', {cache:'no-store'});
  if (response.status===401) return reloadAccount();
  if (!response.ok) throw new Error('Dashboard unavailable. Check the Java terminal.');
  const state=await response.json();
  listings=state.listings;
  const chats={};
  for (const m of state.messages) {
    (chats[m.id]??=[]).push({from:'me',text:m.text,time:m.time});
  }
  Object.assign(db,state,{chats});
}

let saving=false;
async function update(path,method,data) {
  if (saving) return false;
  saving=true;
  try {
    const response=await fetch('/api'+path,{
      method, headers:protectedHeaders('application/json'),body:JSON.stringify(data)
    });
    if (response.status===401 || response.status===403) {reloadAccount();return false;}
    if(!response.ok) {
      const details=await response.json().catch(()=>({}));
      throw new Error(details.message || 'Please refresh and try again.');
    }
    await fetchState();
    header();
    return true;
  } catch (error) {
    const message=error.message==='Failed to fetch'?'Cannot reach the server. Check Java, then refresh.':error.message;
    if(modal.open){
      let note=modal.querySelector('.api-error');
      if(!note){
        note=document.createElement('p');
        note.className='api-error callout error';
        note.setAttribute('role','alert');
        modal.append(note);
      }
      note.textContent=message;
      note.scrollIntoView({block:'nearest'});
    } else toast(message);
    return false;
  } finally {
    saving=false;
  }
}

async function start() {
  main.innerHTML='<div class="page-head"><h2>Opening SkillSwap…</h2></div>';
  try {
    accountSession=await getSession();
    if(!accountSession.authenticated) return accountPage();
    await fetchState();
    document.body.classList.remove('guest');
    window.addEventListener('hashchange',route);
    route();
    if(!db.profile.teach.length && !db.profile.learn.length && current==='explore') profile();
  } catch {
    main.innerHTML='<div class="page-head"><h2>Cannot reach SkillSwap</h2><p>Check that the Java server and MySQL are running. Open the app through the server and refresh to retry.</p></div>';
  }
}
start();
