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
  const summaryIntervalMs = 60 * 1000;
  const fmt = new Intl.NumberFormat('ko-KR');
  const idPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
  let authToken = '', generation = 0, expires = 0, idle = 0, expiryTimer, pollTimer, busy = false, polling = false, requestsLoading = false, requestsQuiet = false;
  let tab, state = initialState();
  let interval = 15;

  function initialState() {
    return {counts:null,activity:null,summaryAt:null,statuses:[],statusAt:0,events:[],cursor:null,unread:new Set(),checks:new Map(),requests:[],
      requestsLoaded:false,requestError:'',requestCursor:null,openedEvent:null,requestExpanded:null,decision:null,scope:'history',requestOutcome:null,showingChecks:false,activeCheck:false};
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
    if(el.textContent!==text)el.textContent=text;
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
  // Session and request lifecycle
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
    if(tab==='events')renderEvents();
  }
  function logout(expired=false) {
    authToken=''; expires=idle=0; generation++; polling=requestsLoading=requestsQuiet=false;
    clearTimeout(expiryTimer); clearTimeout(pollTimer);
    state=initialState(); form.reset();
    dialog.querySelector('#nxAdminEmergencyForm').reset();
    get('nxAdminEventKind').value='all';get('nxAdminEventSearch').value='';get('nxAdminUnreadOnly').checked=false;
    for(const id of ['nxAdminStatusNote','nxAdminEventNote','nxAdminCheckNote','nxAdminTestNote','nxAdminEmergencyNote','nxAdminRequestNote']) note(id);
    note('adminLoginStatus',expired?'제작자 인증이 만료되었습니다. 다시 인증하세요.':'');
    dialog.querySelector('[data-admin-action="status"]').disabled=false;
    dialog.querySelector('[data-admin-action="requests"]').disabled=false;
    setBusy(false); selectTab('dashboard'); renderCounts(); renderDashboard(); renderRequests(); renderEvents(); renderChecks(); renderEmergency(); updateAuth();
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
  // Console views and status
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
    selectTab(value,focus);
    if(value==='events') renderEvents();
  }
  function changeScope(scope,focus=false) {
    state.scope=scope;state.decision=null;state.openedEvent=null;
    selectTab('events',focus);renderEvents();
    if(scope==='pending') void loadRequests();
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
    const pending=get('nxAdminPendingBadge');
    pending.hidden=!Number.isFinite(values.pending)||values.pending===0;
    pending.textContent=pending.hidden?'':fmt.format(values.pending);
    get('nxAdminWindowDays').textContent=state.activity ? '최근 '+state.activity.windowDays+'일' : '';
  }
  function renderDashboard() {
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
  }
  // Alert Center
  function renderEvents() {
    const pending=state.scope==='pending';
    for(const control of dialog.querySelectorAll('.nx-admin-scopes [data-admin-scope]'))
      control.setAttribute('aria-pressed',String(control.dataset.adminScope===state.scope));
    get('nxAdminHistoryPane').hidden=pending;
    get('nxAdminPendingPane').hidden=!pending;
    if(pending){renderRequests();return;}
    const kind=get('nxAdminEventKind').value,q=get('nxAdminEventSearch').value.trim().toLocaleLowerCase();
    const onlyUnread=get('nxAdminUnreadOnly').checked,root=get('nxAdminHistory');
    const visible=state.events.filter(e=>state.openedEvent===e.id||((kind==='all'||e.kind===kind)&&(!onlyUnread||state.unread.has(e.id))
      &&(!q||eventDetail(e).toLocaleLowerCase().includes(q)||(eventKinds[e.kind]||'').toLocaleLowerCase().includes(q))));
    root.replaceChildren();
    if(!visible.length){
      root.append(element('p',state.cursor===null?'알림 조회 대기 중':state.events.length?'검색 조건에 맞는 알림이 없습니다.':'아직 수신된 알림이 없습니다.','nx-admin-empty'));
      return;
    }
    const header=element('div',undefined,'nx-admin-event-head');
    header.append(element('span','분류'),element('span','내용'),element('span','수신 시각'));
    root.append(header);
    for(const event of visible){
      const entry=element('article',undefined,'nx-admin-event-entry'),expanded=state.openedEvent===event.id;
      const row=button('',()=>openEvent(event),'nx-admin-event');
      row.setAttribute('aria-expanded',String(expanded));
      const title=element('strong',eventKinds[event.kind]||'운영 알림');
      if(state.unread.has(event.id))title.dataset.unread='true';
      row.append(title,element('span',eventDetail(event)),element('time',formatDate(event.createdAt)));
      entry.append(row);
      if(expanded){
        const detail=element('div',undefined,'nx-admin-detail');
        detail.append(element('p',eventDetail(event)));
        if(event.kind==='deletion') renderLinkedRequest(event,detail);
        entry.append(detail);
      }
      root.append(entry);
    }
  }
  function openEvent(event) {
    state.unread.delete(event.id);
    state.openedEvent=state.openedEvent===event.id?null:event.id;
    state.decision=null;
    renderCounts();renderEvents();
    if(state.openedEvent&&event.kind==='deletion') void loadRequests();
  }
  function renderLinkedRequest(event,root) {
    const request=state.requests.find(r=>r.requestId===event.requestId), outcome=state.requestOutcome;
    if(request){
      root.append(element('p',requestSummary(request),'nx-admin-muted'));
      if(outcome?.id===request.requestId)root.append(element('p',outcome.text,'nx-admin-note'));
      root.append(requestActions(request));
    }else if(requestsLoading){
      root.append(element('p','삭제 요청 확인 중','nx-admin-muted'));
    }else if(outcome&&outcome.id===event.requestId){
      root.append(element('p',outcome.text,'nx-admin-muted'));
    }else if(!event.requestId||state.requestCursor){
      root.append(button('삭제 대기 목록 보기',()=>changeScope('pending'),'nx-admin-accent'));
    }else if(state.requestError){
      root.append(element('p',state.requestError,'nx-admin-note'));
    }else if(state.requestsLoaded){
      root.append(element('p','이미 처리되었거나 취소된 요청입니다.','nx-admin-muted'));
    }
  }
  function requestSummary(request) {
    const level=['tower','coral','aiur','xerus'].includes(request.category)?'층':'라운드';
    return [request.mode,request.difficulty,request.stage+level].join(' · ');
  }
  function requestActions(request){
    const box=element('div',undefined,'nx-admin-actions nx-admin-request-actions');
    if(state.decision?.request.requestId===request.requestId){
      const decision=state.decision.decision;
      const confirm=button(decision==='approve'?'영구 삭제 확정':'반려 확정',()=>void resolveRequest(request,decision),'nx-admin-accent');
      confirm.disabled=busy||(requestsLoading&&!requestsQuiet);
      box.append(element('p',decision==='approve'?'기록을 영구 삭제합니다.':'기록을 유지하고 삭제 요청을 닫습니다.'),
        button('취소',()=>{state.decision=null;renderEvents();}),confirm);
    }else{
      const select=decision=>{state.decision={request,decision};renderEvents();};
      const reject=button('요청 반려',()=>select('reject')),approve=button('삭제 승인',()=>select('approve'),'nx-admin-accent');
      reject.disabled=approve.disabled=busy||(requestsLoading&&!requestsQuiet);
      box.append(reject,approve);
    }
    return box;
  }
  function renderRequests(){
    const root=get('nxAdminRequestRows');
    root.replaceChildren();
    if(state.requestsLoaded&&!state.requests.length)root.append(element('p','승인 대기 중인 요청이 없습니다.','nx-admin-empty'));
    for(const request of state.requests){
      const row=element('article',undefined,'nx-admin-request');
      const expanded=state.requestExpanded===request.requestId;
      const head=button('',()=>{
        state.requestExpanded=expanded?null:request.requestId;
        state.decision=null;renderRequests();
      },'nx-admin-request-main');
      head.setAttribute('aria-expanded',String(expanded));
      head.append(element('strong',request.player),element('span',requestSummary(request)),element('time',formatDate(request.requestedAt)));
      row.append(head);
      if(expanded)row.append(requestActions(request));
      root.append(row);
    }
    get('nxAdminMoreRequests').hidden=!state.requestCursor;
    get('nxAdminMoreRequests').disabled=busy||(requestsLoading&&!requestsQuiet);
  }
  async function loadRequests(more=false,quiet=false) {
    if(!token()||requestsLoading||(more&&!state.requestCursor)) return;
    const epoch=generation,refresh=dialog.querySelector('[data-admin-action="requests"]');
    let redraw=!quiet;
    requestsLoading=true;requestsQuiet=quiet;refresh.disabled=true;
    if(redraw)renderEvents();
    try {
      const data=await api('deletions'+(more?'?cursor='+encodeURIComponent(state.requestCursor):''));
      if(!active(epoch))return;
      if(!Array.isArray(data.requests))throw Error('삭제 요청 응답 형식 오류');
      const prior=more?state.requests:[];
      const known=new Set(prior.map(r=>r.requestId));
      const requests=[...prior,...data.requests.filter(r=>idPattern.test(r.id)&&idPattern.test(r.requestId)&&!known.has(r.requestId))];
      const cursor=data.cursor||null;
      redraw ||= !state.requestsLoaded || state.requestCursor!==cursor || Boolean(state.requestError)
        || JSON.stringify(state.requests)!==JSON.stringify(requests);
      if(state.requestError)note('nxAdminRequestNote');
      state.requests=requests;state.requestCursor=cursor;state.requestsLoaded=true;state.requestError='';
    }catch(error){
      if(active(epoch)){
        const message=error.status===404?'삭제 요청을 처리하려면 Worker 업데이트가 필요합니다.':error.message;
        redraw ||= state.requestError!==message;
        state.requestError=message;note('nxAdminRequestNote',message);
      }
    }finally{
      if(epoch===generation){requestsLoading=requestsQuiet=false;refresh.disabled=false;if(redraw)renderEvents();}
    }
  }
  async function resolveRequest(request,decision) {
    if(busy||requestsLoading||!token()||!['approve','reject'].includes(decision)
      ||!state.requests.some(r=>r.requestId===request.requestId))return;
    const epoch=generation;
    state.decision=null;state.requestOutcome=null;setBusy(true);note('nxAdminRequestNote');
    try {
      const result=await api('deletions/'+request.id+'/'+decision,{requestId:request.requestId});
      if(!active(epoch))return;
      if(!result.ok)throw Error('처리 결과를 확인하지 못했습니다.');
      state.requests=state.requests.filter(r=>r.requestId!==request.requestId);
      state.requestOutcome={id:request.requestId,text:(decision==='approve'?'기록 영구 삭제 완료':'요청 반려 완료')+' · Discord 표시를 갱신합니다.'};
      note('nxAdminRequestNote',state.requestOutcome.text);
    }catch(error){
      if(active(epoch)){
        state.requestOutcome={id:request.requestId,text:[404,409].includes(error.status)?'이미 처리되었거나 취소된 요청입니다.':error.message};
        note('nxAdminRequestNote',state.requestOutcome.text);
      }
    }finally{if(epoch===generation)setBusy(false);}
    if(active(epoch)){
      await loadRequests();
      if(active(epoch)){state.summaryAt=null;void refresh(false);}
    }
  }
  // System checks
  function renderChecks() {
    const results=[...state.checks.values()];
    get('nxAdminCheckTools').hidden=state.showingChecks;
    get('nxAdminCheckResults').hidden=!state.showingChecks;
    const latest=get('nxAdminOpenResults');
    latest.hidden=!results.length&&!state.activeCheck;
    dialog.querySelector('[data-admin-action="copy"]').disabled=state.activeCheck||!results.length;
    if(state.activeCheck){get('adminLog').replaceChildren(element('p','시스템 점검 중','nx-admin-muted'));return;}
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
  // Scheduled refresh
  async function refresh(force) {
    if(!token()||polling) return;
    const epoch=generation,refreshButton=dialog.querySelector('[data-admin-action="status"]');
    polling=true;refreshButton.disabled=true;clearTimeout(pollTimer);
    try {
      const tasks=[fetchEvents(epoch,force)];
      if(force||Date.now()-state.statusAt>=300000)tasks.push(fetchStatus(epoch));
      if(tab==='events'&&(state.scope==='pending'||state.events.some(e=>e.id===state.openedEvent&&e.kind==='deletion')))
        tasks.push(loadRequests(false,true));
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
        if(match){state.counts={total:Number(match[1]),pending:Number(match[2])};renderCounts();}
      }
      note('nxAdminStatusNote');renderDashboard();renderEmergency();
    }catch(error){if(active(epoch))note('nxAdminStatusNote','서비스 상태 조회 실패 · '+error.message);}
  }
  async function fetchEvents(epoch,force) {
    const started=Date.now();
    const summaryDue=force||state.summaryAt===null||started-state.summaryAt>=summaryIntervalMs;
    try {
      for(let page=0;page<10;page++){
        const initial=state.cursor===null,withSummary=page===0&&summaryDue;
        const query=new URLSearchParams();
        if(!initial)query.set('after',state.cursor);
        if(!withSummary)query.set('summary','0');
        const params=query.toString();
        const data=await api(params?'events?'+params:'events');
        if(!active(epoch))return;
        if(!Array.isArray(data.events)||!Number.isSafeInteger(data.latest))throw Error('운영 알림 응답 형식 오류');
        if(!initial&&data.latest>0&&data.latest<state.cursor){
          note('nxAdminEventNote','서버 알림 번호가 초기화되었습니다. 환경설정에서 알림 동기화를 초기화하세요.');
          return;
        }
        const valid=data.events.filter(event=>Number.isSafeInteger(event.id)&&event.id>(state.cursor||0));
        if(valid.length){
          if(!initial)for(const event of valid)state.unread.add(event.id);
          state.events=[...valid,...state.events].sort((a,b)=>b.id-a.id).slice(0,1000);
          const available=new Set(state.events.map(event=>event.id));
          state.unread=new Set([...state.unread].filter(id=>available.has(id)));
        }
        state.cursor=Math.max(state.cursor||0,...valid.map(event=>event.id));
        const receivedSummary=withSummary&&Boolean(data.counts);
        if(receivedSummary){
          state.counts=data.counts;state.activity=data.activity;state.summaryAt=started;
        }
        note('nxAdminEventNote');
        if(receivedSummary||initial||valid.length)renderCounts();
        if(initial||valid.length)renderEvents();
        if(!data.hasMore||!valid.length)return;
      }
    }catch(error){
      if(active(epoch))note('nxAdminEventNote',error.status===404?'Worker에 운영 알림 API를 적용해야 합니다.':'운영 알림 조회 실패 · '+error.message);
    }
  }
  async function run(path,body) {
    if(busy||!token())return;
    const epoch=generation,messageId={check:'nxAdminCheckNote',test:'nxAdminTestNote',emergency:'nxAdminEmergencyNote'}[path];
    if(path==='check'){
      state.showingChecks=state.activeCheck=true;
      panel.querySelector('.nx-admin-scroll').scrollTop=0;
      renderChecks();
    }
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
    finally{
      if(epoch===generation){
        if(path==='check'){state.activeCheck=false;renderChecks();}
        setBusy(false);
      }
    }
  }
  // UI event handlers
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
    if(button.dataset.adminScope){changeScope(button.dataset.adminScope);return;}
    if(button.dataset.adminTab){openTab(button.dataset.adminTab,true);return;}
    if(button.dataset.adminCheck) {void run('check',{kind:button.dataset.adminCheck});return;}
    if(button.dataset.adminTest) {void run('test',{kind:button.dataset.adminTest});return;}
    switch(button.dataset.adminAction){
      case 'logout':logout();break;
      case 'status':void refresh(true);break;
      case 'requests':note('nxAdminRequestNote');void loadRequests();break;
      case 'more-requests':void loadRequests(true);break;
      case 'mark-all':state.unread.clear();renderCounts();renderEvents();break;
      case 'check-results':state.showingChecks=true;renderChecks();break;
      case 'check-back':state.showingChecks=false;panel.querySelector('.nx-admin-scroll').scrollTop=0;renderChecks();break;
      case 'copy':{
        const epoch=generation,text=[...state.checks.values()].map(r=>[r.name,r.ok?'정상':'오류',r.ms+'ms',r.detail].join(' · ')).join('\n');
        if(!navigator.clipboard?.writeText){note('nxAdminCheckNote','복사 기능을 사용할 수 없습니다.');break;}
        navigator.clipboard.writeText(text).catch(()=>{if(active(epoch))note('nxAdminCheckNote','복사 실패');});
        break;
      }
      case 'reset-feed':
        if(!polling){
          state.events=[];state.cursor=null;state.summaryAt=null;state.unread.clear();state.openedEvent=null;renderCounts();renderEvents();void refresh(false);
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
  for(const id of ['nxAdminEventKind','nxAdminUnreadOnly'])get(id).addEventListener('change',()=>{state.openedEvent=null;renderEvents();});
  get('nxAdminEventSearch').addEventListener('input',()=>{state.openedEvent=null;renderEvents();});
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
