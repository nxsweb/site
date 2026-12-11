/* NEXUS ADMIN web console. Credentials and event contents live in this dialog session. */
(() => {
  'use strict';
  if (window.NexusAdmin) return;
  const get = id => document.getElementById(id), dialog = get('adminDialog'), form = get('adminLogin'), panel = get('adminPanel');
  const tabs = Array.from(dialog.querySelectorAll('[data-admin-tab]')), panes = dialog.querySelectorAll('[data-admin-pane]');
  const authButtons = dialog.querySelectorAll('[data-admin-action="logout"],.nx-admin-bar [data-admin-action="status"]');
  const lockedControls = dialog.querySelectorAll('button[data-admin-check],button[data-admin-test],button[data-admin-action="emergency"]');
  const eventKinds = {record:'기록 등록',deletion:'삭제 요청',feedback:'건의 사항',outage:'시스템 장애',recovery:'시스템 복구',error:'시스템 오류'};
  const services = ['Worker','D1','Blizzard','Discord','Cron','비상 인증'];
  const serviceStates = {ok:'정상',warn:'주의',error:'오류',unknown:'미확인'};
  const dateFormat = new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
  const tokenPattern = /^\d{13}\.[a-f0-9]{32}\.[a-f0-9]{64}$/;
  const idleMs = 10 * 60 * 1000;
  const fmt = new Intl.NumberFormat('ko-KR');
  const idPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
  let authToken = '', generation = 0, expires = 0, idle = 0, expiryTimer, pollTimer, busy = false, polling = false, requestsLoading = false;
  let tab, state = initialState();
  let interval = 60;

  function initialState() {
    return {counts:null,activity:null,statuses:[],statusAt:0,events:[],cursor:null,unread:new Set(),checks:new Map(),requests:[],
      requestsLoaded:false,requestCursor:null,openedEvent:null,focusedRequest:null,decision:null};
  }
  function element(tag, value, className) {
    const el = document.createElement(tag);
    if (value !== undefined) el.textContent = value;
    if (className) el.className = className;
    return el;
  }
  function button(title, fn, className) {
    const el = element('button',title,className);
    el.type = 'button';
    el.addEventListener('click',fn);
    return el;
  }
  function note(id,text = '') {
    const el=get(id);
    el.textContent=text;
    el.hidden=!text;
  }
  function statusText(state) {
    const el=element('span',serviceStates[state] || serviceStates.unknown,'nx-admin-service-state');
    el.dataset.state=state;
    return el;
  }
  function formatDate(value) {
    const date = new Date(value);
    return Number.isFinite(+date) ? dateFormat.format(date) : '—';
  }
  function detailText(text) {
    return String(text || '').replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z/g,formatDate);
  }
  function eventDetail(event) {
    const detail=String(event.detail || '');
    return event.kind==='deletion' ? detail.replace(' · 삭제 승인 대기',' · 삭제 요청 접수') : detail;
  }
  function token() {
    if (authToken && (!dialog.open || Date.now() >= Math.min(expires,idle))) logout(dialog.open);
    return authToken;
  }
  function active(epoch) { return epoch===generation && Boolean(token()); }
  function updateAuth() {
    form.hidden=Boolean(authToken);
    panel.hidden=!authToken;
    for(const button of authButtons) button.hidden=!authToken;
    dialog.classList.toggle('is-authenticated',Boolean(authToken));
  }
  function scheduleExpiry() {
    clearTimeout(expiryTimer);
    if(authToken) expiryTimer=setTimeout(()=>logout(true),Math.max(0,Math.min(expires,idle)-Date.now()));
  }
  function schedulePoll() {
    clearTimeout(pollTimer);
    if(authToken) pollTimer=setTimeout(()=>void refresh(false),interval*1000);
  }
  function setBusy(value) {
    busy=value;
    for(const control of lockedControls) control.disabled=value;
    form.querySelector('button').disabled=value;
    renderRequests();
  }
  function logout(expired=false) {
    authToken=''; expires=idle=0; generation++; polling=requestsLoading=false;
    clearTimeout(expiryTimer); clearTimeout(pollTimer);
    state=initialState(); form.reset();
    dialog.querySelector('#nxAdminEmergencyForm').reset();
    get('nxAdminEventKind').value='all';get('nxAdminEventSearch').value='';get('nxAdminUnreadOnly').checked=false;
    for(const id of ['nxAdminStatusNote','nxAdminEventNote','nxAdminCheckNote','nxAdminTestNote','nxAdminEmergencyNote','nxAdminRequestNote']) note(id);
    note('adminLoginStatus',expired?'제작자 인증이 만료되었습니다. 다시 인증하세요.':'');
    dialog.querySelector('[data-admin-action="status"]').disabled=false;
    dialog.querySelector('[data-admin-action="requests"]').disabled=false;
    setBusy(false); selectTab('dashboard'); renderDashboard(); renderEvents(); renderChecks(); renderEmergency(); updateAuth();
  }
  async function api(path,body,auth=true) {
    const current=token(),epoch=generation;
    if(auth&&!current) throw Error('제작자 인증이 필요합니다.');
    const response=await fetch(window.NexusPlayer.API_URL+'/admin/'+path,{
      method:body===undefined?'GET':'POST',headers:{Accept:'application/json',...(auth?{Authorization:'Bearer '+current}:{}),
        ...(body===undefined?{}:{'Content-Type':'application/json'})},
      body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(35000)
    });
    const data=await response.json().catch(()=>null);
    if(response.status===401&&auth&&epoch===generation) logout(true);
    if(!response.ok||!data) {
      const error=Error(data?.error || '서버 응답 오류');
      error.status=response.status;
      throw error;
    }
    return data;
  }
  function selectTab(value,focus=false) {
    tab=value;
    for(const button of tabs) {
      const selected=button.dataset.adminTab===value;
      button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;
      if(selected&&focus) button.focus();
    }
    for(const pane of panes) pane.hidden=pane.dataset.adminPane!==value;
    panel.querySelector('.nx-admin-scroll').scrollTop=0;
  }
  function openTab(value,focus=false) {
    if(value==='requests') openRequests(null,focus);
    else selectTab(value,focus);
  }
  function renderCounts() {
    const values={...state.counts,...state.activity,unread:state.cursor===null?null:state.unread.size};
    for(const el of dialog.querySelectorAll('[data-admin-count]')) {
      const value=values[el.dataset.adminCount];
      el.textContent=Number.isFinite(value)?fmt.format(value):'—';
    }
    const badge=get('nxAdminUnreadBadge');
    badge.hidden=state.unread.size===0;
    badge.textContent=state.unread.size>99?'99+':String(state.unread.size);
    get('nxAdminWindowDays').textContent=state.activity ? '최근 '+state.activity.windowDays+'일' : '';
  }
  function renderDashboard() {
    renderCounts();
    const root=get('adminStatus'),expanded=new Set([...root.querySelectorAll('details[open]')].map(row=>row.dataset.service));
    const statuses=state.statuses.length?state.statuses:services.map(name=>({name,state:'unknown',detail:'미점검'}));
    root.replaceChildren(...statuses.map(item=>{
      const title=item.displayName || (item.name==='Worker'?'NEXUS API':item.name);
      let detail=detailText(item.detail);
      if(detail.startsWith(title+' · ')) detail=detail.slice(title.length+3);
      const row=element('details');
      row.dataset.service=item.name;
      row.open=expanded.has(item.name);
      const summary=element('summary');
      summary.append(element('strong',title),element('small',detail,'nx-admin-overview'),statusText(item.state));
      row.append(summary,element('p',detail.replaceAll(' / ','\n')));
      return row;
    }));
    const overall=get('nxAdminOverall');
    const health=statuses.some(s=>s.state==='error')?'error':statuses.some(s=>s.state!=='ok')?(state.statusAt?'warn':'unknown'):'ok';
    overall.dataset.state=health;
    overall.textContent={ok:'모든 시스템 정상',error:'시스템 오류',warn:'주의',unknown:'상태 미확인'}[health];
    get('nxAdminStatusTime').textContent=state.statusAt?formatDate(state.statusAt):'';
    renderEventList(get('nxAdminRecent'),state.events.slice(0,5),'수신된 알림이 없습니다.');
  }
  function renderEventList(root,events,empty) {
    root.replaceChildren();
    if(!events.length) {
      root.append(element('p',state.cursor===null?'알림 조회 대기 중':empty,'nx-admin-muted'));
      return;
    }
    for(const event of events) {
      const row=button('',()=>openEvent(event),'nx-admin-event');
      const title=element('strong',eventKinds[event.kind]||'운영 알림');
      const date=element('time',formatDate(event.createdAt));
      if(state.unread.has(event.id)) title.dataset.unread='true';
      row.append(title,element('span',eventDetail(event)),date);
      root.append(row);
    }
  }
  function renderEvents() {
    const kind=get('nxAdminEventKind').value,q=get('nxAdminEventSearch').value.toLocaleLowerCase(),onlyUnread=get('nxAdminUnreadOnly').checked;
    const visible=state.events.filter(e=>(kind==='all'||e.kind===kind)&&(!onlyUnread||state.unread.has(e.id))
      &&(!q||eventDetail(e).toLocaleLowerCase().includes(q)||(eventKinds[e.kind]||'').toLocaleLowerCase().includes(q)));
    renderEventList(get('nxAdminHistory'),visible,'표시할 알림이 없습니다.');
    const detail=get('nxAdminEventDetail'),selected=state.openedEvent;
    detail.hidden=!selected;
    detail.replaceChildren();
    if(selected) {
      const header=element('div',undefined,'nx-admin-line');
      header.append(element('h3',eventKinds[selected.kind]||'운영 알림'),button('닫기',()=>{state.openedEvent=null;renderEvents();}));
      detail.append(header,element('small',formatDate(selected.createdAt)),element('p',eventDetail(selected)));
    }
  }
  function openEvent(event) {
    state.unread.delete(event.id);
    renderDashboard(); renderEvents();
    if(event.kind==='deletion') { openRequests(event.requestId||null); return; }
    state.openedEvent=event;
    selectTab('events');
    renderEvents();
  }
  function openRequests(id=null,focus=false) {
    state.focusedRequest=id; state.decision=null;
    selectTab('requests',focus);
    renderRequests();
    void loadRequests();
  }
  function renderRequests() {
    const root=get('nxAdminRequestRows');
    root.replaceChildren();
    if(state.requestsLoaded&&!state.requests.length) root.append(element('p','승인 대기 중인 요청이 없습니다.','nx-admin-muted'));
    for(const request of state.requests) {
      const row=element('article',undefined,'nx-admin-request');
      const head=element('div',undefined,'nx-admin-request-main');
      const info=element('div');
      const level=['tower','coral','aiur','xerus'].includes(request.category)?'층':'라운드';
      info.append(element('strong',request.player),element('p',[request.mode,request.difficulty,request.stage+level].join(' · ')),element('small',formatDate(request.requestedAt)));
      const actions=element('div',undefined,'nx-admin-actions');
      const select=decision=>{state.decision={request,decision};renderRequests();};
      const reject=button('요청 반려',()=>select('reject')),approve=button('삭제 승인',()=>select('approve'),'nx-admin-accent');
      reject.disabled=approve.disabled=busy||requestsLoading;
      actions.append(reject,approve);head.append(info,actions);row.append(head);
      if(state.decision?.request.requestId===request.requestId) {
        const decision=state.decision.decision,confirmation=element('div',undefined,'nx-admin-confirm');
        const confirm=button(decision==='approve'?'영구 삭제 확정':'반려 확정',()=>void resolveRequest(request,decision),'nx-admin-accent');
        confirm.disabled=busy||requestsLoading;
        confirmation.append(element('p',decision==='approve'?'기록을 영구 삭제합니다.':'기록을 유지하고 삭제 요청을 닫습니다.'),
          button('취소',()=>{state.decision=null;renderRequests();}),confirm);
        row.append(confirmation);
      }
      if(state.focusedRequest===request.requestId) row.dataset.focused='true';
      root.append(row);
    }
    if(state.focusedRequest&&state.requestsLoaded&&!state.requestCursor&&!state.requests.some(r=>r.requestId===state.focusedRequest))
      root.append(element('p','선택한 요청은 이미 처리되었거나 취소되었습니다.','nx-admin-muted'));
    get('nxAdminMoreRequests').hidden=!state.requestCursor;
    get('nxAdminMoreRequests').disabled=requestsLoading||busy;
  }
  async function loadRequests(more=false) {
    if(!token()||requestsLoading||(more&&!state.requestCursor)) return;
    const epoch=generation,refresh=dialog.querySelector('[data-admin-action="requests"]');
    requestsLoading=true;refresh.disabled=true;renderRequests();
    try {
      const data=await api('deletions'+(more?'?cursor='+encodeURIComponent(state.requestCursor):''));
      if(!active(epoch))return;
      if(!Array.isArray(data.requests))throw Error('삭제 요청 응답 형식 오류');
      const prior=more?state.requests:[];
      const known=new Set(prior.map(r=>r.requestId));
      state.requests=[...prior,...data.requests.filter(r=>idPattern.test(r.id)&&idPattern.test(r.requestId)&&!known.has(r.requestId))];
      state.requestCursor=data.cursor||null;state.requestsLoaded=true;
    }catch(error){
      if(active(epoch))note('nxAdminRequestNote',error.status===404?'삭제 요청을 처리하려면 Worker 업데이트가 필요합니다.':error.message);
    }finally{
      if(epoch===generation){requestsLoading=false;refresh.disabled=false;renderRequests();}
    }
  }
  async function resolveRequest(request,decision) {
    if(busy||requestsLoading||!token()||!['approve','reject'].includes(decision)
      ||!state.requests.some(r=>r.requestId===request.requestId))return;
    const epoch=generation;
    state.decision=null;setBusy(true);note('nxAdminRequestNote');
    try {
      const result=await api('deletions/'+request.id+'/'+decision,{requestId:request.requestId});
      if(!active(epoch))return;
      if(!result.ok)throw Error('처리 결과를 확인하지 못했습니다.');
      state.requests=state.requests.filter(r=>r.requestId!==request.requestId);
      note('nxAdminRequestNote',(decision==='approve'?'기록 영구 삭제 완료':'요청 반려 완료')+' · Discord 표시를 갱신합니다.');
    }catch(error){
      if(active(epoch))note('nxAdminRequestNote',[404,409].includes(error.status)?'이미 처리되었거나 취소된 요청입니다.':error.message);
    }finally{if(epoch===generation)setBusy(false);}
    if(active(epoch)){await loadRequests();void refresh(false);}
  }
  function renderChecks() {
    const results=[...state.checks.values()];
    get('nxAdminResultsActions').hidden=!results.length;
    get('adminLog').replaceChildren(...results.map(result=>{
      const row=element('article');
      const header=element('div',undefined,'nx-admin-line');
      header.append(element('strong',result.name.toUpperCase()),element('small',String(result.ms)+'ms'),statusText(result.ok?'ok':'error'));
      row.append(header,element('p',detailText(result.detail).replaceAll(' / ','\n')));
      return row;
    }));
  }
  function renderEmergency() {
    const emergency=state.statuses.find(s=>s.name==='비상 인증');
    get('nxAdminEmergencyState').replaceChildren(statusText(emergency?.state||'unknown'));
    get('nxAdminEmergencyDetail').textContent=emergency?.detail||'현재 상태 미확인';
  }
  async function refresh(force) {
    if(!token()||polling) return;
    const epoch=generation,refreshButton=dialog.querySelector('[data-admin-action="status"]');
    polling=true;refreshButton.disabled=true;clearTimeout(pollTimer);
    try {
      const tasks=[fetchEvents(epoch)];
      if(force||Date.now()-state.statusAt>=300000)tasks.push(fetchStatus(epoch));
      if(tab==='requests')tasks.push(loadRequests());
      await Promise.all(tasks);
    }finally{
      if(epoch===generation){polling=false;refreshButton.disabled=false;schedulePoll();}
    }
  }
  async function fetchStatus(epoch) {
    try {
      const data=await api('status');
      if(!active(epoch))return;
      if(!Array.isArray(data.items))throw Error('서비스 상태 응답 형식 오류');
      state.statuses=data.items;state.statusAt=Date.now();
      if(!state.counts) {
        const match=state.statuses.find(item=>item.name==='D1'&&item.state==='ok')?.detail.match(/^기록 (\d+) · 삭제 대기 (\d+) · \d+ms$/);
        if(match)state.counts={total:Number(match[1]),pending:Number(match[2])};
      }
      note('nxAdminStatusNote');renderDashboard();renderEmergency();
    }catch(error){if(active(epoch))note('nxAdminStatusNote','서비스 상태 조회 실패 · '+error.message);}
  }
  async function fetchEvents(epoch) {
    try {
      for(let page=0;page<10;page++){
        const initial=state.cursor===null;
        const data=await api(initial?'events':'events?after='+state.cursor);
        if(!active(epoch))return;
        if(!Array.isArray(data.events)||!Number.isSafeInteger(data.latest))throw Error('운영 알림 응답 형식 오류');
        if(!initial&&data.latest>0&&data.latest<state.cursor){
          note('nxAdminEventNote','서버 알림 번호가 초기화되었습니다. 환경설정에서 알림 동기화를 초기화하세요.');
          return;
        }
        const valid=data.events.filter(event=>Number.isSafeInteger(event.id)&&event.id>(state.cursor||0));
        if(!initial) for(const event of valid) state.unread.add(event.id);
        state.events=[...valid,...state.events].sort((a,b)=>b.id-a.id).slice(0,1000);
        const available=new Set(state.events.map(event=>event.id));
        state.unread=new Set([...state.unread].filter(id=>available.has(id)));
        state.cursor=Math.max(state.cursor||0,...valid.map(event=>event.id));
        state.counts=data.counts;state.activity=data.activity;
        note('nxAdminEventNote');renderDashboard();renderEvents();
        if(!data.hasMore||!valid.length)return;
      }
    }catch(error){
      if(active(epoch))note('nxAdminEventNote',error.status===404?'Worker에 운영 알림 API를 적용해야 합니다.':'운영 알림 조회 실패 · '+error.message);
    }
  }
  async function run(path,body) {
    if(busy||!token())return;
    const epoch=generation,messageId={check:'nxAdminCheckNote',test:'nxAdminTestNote',emergency:'nxAdminEmergencyNote'}[path];
    setBusy(true);note(messageId);
    try {
      const result=await api(path,body);
      if(!active(epoch))return;
      if(path==='check'){
        if(!Array.isArray(result.results))throw Error('점검 응답 형식 오류');
        for(const entry of result.results)state.checks.set(entry.name,entry);
        renderChecks();
      }else note(messageId,result.message||'완료');
    }catch(error){if(active(epoch))note(messageId,error.message);}
    finally{if(epoch===generation)setBusy(false);}
  }
  function open() {
    if(dialog.open||window.DpsPreset?.closeManager()===false)return;
    logout();dialog.showModal();
  }

  for(const [kind,title] of Object.entries(eventKinds)){
    const option=element('option',title);option.value=kind;get('nxAdminEventKind').append(option);
  }
  get('adminOpen').addEventListener('click',open);
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(busy||!dialog.open||token())return;
    const password=form.elements.password.value,epoch=generation;
    if(!password)return;
    form.reset();note('adminLoginStatus');setBusy(true);
    try {
      const response=await api('login',{password},false);
      if(epoch!==generation||!dialog.open)return;
      if(typeof response.token!=='string'||!tokenPattern.test(response.token)||Number(response.token.split('.')[0])<=Date.now())throw Error('관리자 인증 응답 오류');
      authToken=response.token;expires=Number(authToken.split('.')[0]);idle=Date.now()+idleMs;
      scheduleExpiry();updateAuth();tabs[0].focus();
    }catch(error){if(epoch===generation&&dialog.open)note('adminLoginStatus',error.message);}
    finally{if(epoch===generation)setBusy(false);}
    if(active(epoch))void refresh(true);
  });
  dialog.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(event.target===dialog||button?.hasAttribute('data-admin-close')){logout();dialog.close();return;}
    if(!button||!token())return;
    if(button.dataset.adminTab||button.dataset.adminGo){openTab(button.dataset.adminTab||button.dataset.adminGo,true);return;}
    if(button.dataset.adminCheck) {void run('check',{kind:button.dataset.adminCheck});return;}
    if(button.dataset.adminTest) {void run('test',{kind:button.dataset.adminTest});return;}
    switch(button.dataset.adminAction){
      case 'logout':logout();break;
      case 'status':void refresh(true);break;
      case 'requests':note('nxAdminRequestNote');void loadRequests();break;
      case 'more-requests':void loadRequests(true);break;
      case 'mark-all':state.unread.clear();renderDashboard();renderEvents();break;
      case 'clear':state.checks.clear();renderChecks();note('nxAdminCheckNote');break;
      case 'copy':{
        const epoch=generation,text=[...state.checks.values()].map(r=>[r.name,r.ok?'정상':'오류',r.ms+'ms',r.detail].join(' · ')).join('\n');
        if(!navigator.clipboard?.writeText){note('nxAdminCheckNote','복사 기능을 사용할 수 없습니다.');break;}
        navigator.clipboard.writeText(text).catch(()=>{if(active(epoch))note('nxAdminCheckNote','복사 실패');});
        break;
      }
      case 'reset-feed':
        if(!polling){
          state.events=[];state.cursor=null;state.unread.clear();state.openedEvent=null;renderDashboard();renderEvents();void refresh(false);
        }
        break;
    }
  });
  dialog.querySelector('nav').addEventListener('keydown',event=>{
    const index=tabs.indexOf(event.target);
    if(index<0||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    event.preventDefault();
    const next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(index+(event.key==='ArrowLeft'?-1:1)+tabs.length)%tabs.length;
    openTab(tabs[next].dataset.adminTab,true);
  });
  get('nxAdminEmergencyForm').addEventListener('submit',event=>{
    event.preventDefault();
    const input=get('adminEmergencyKey'),code=input.value.trim();input.value='';
    if(code)void run('emergency',{code});
    else note('nxAdminEmergencyNote','비상 인증키를 입력해 주세요.');
  });
  for(const id of ['nxAdminEventKind','nxAdminUnreadOnly'])get(id).addEventListener('change',renderEvents);
  get('nxAdminEventSearch').addEventListener('input',renderEvents);
  get('nxAdminInterval').addEventListener('change',event=>{interval=Number(event.target.value);schedulePoll();});
  dialog.addEventListener('cancel',()=>logout());
  dialog.addEventListener('close',()=>{if(!dialog.open)logout();});
  for(const type of ['pointerdown','keydown','wheel','input'])dialog.addEventListener(type,event=>{
    if(event.isTrusted&&token()){idle=Date.now()+idleMs;scheduleExpiry();}
  },{passive:true});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)token();});
  window.addEventListener('pagehide',()=>logout());
  window.addEventListener('pageshow',event=>{if(event.persisted)logout();});
  try{sessionStorage.removeItem('nexus.hall.admin.v1');}catch{/* Credentials never use web storage. */}
  window.NexusAdmin={logout,open};
  logout();
})();
