/* NEXUS ADMIN web console. Credentials and event contents live in this dialog session. */
(() => {
  'use strict';
  if (window.NexusAdmin) return;
  const get = id => document.getElementById(id), dialog = get('adminDialog'), form = get('adminLogin'), panel = get('adminPanel');
  const tabs = Array.from(dialog.querySelectorAll('[data-admin-tab]')), panes = dialog.querySelectorAll('[data-admin-pane]');
  const authButtons = dialog.querySelectorAll('[data-admin-action="logout"],.nx-admin-bar [data-admin-action="status"]');
  const scroll = panel.querySelector('.nx-admin-scroll');
  const countFields = dialog.querySelectorAll('[data-admin-count]');
  const alertCategories = dialog.querySelectorAll('.nx-admin-scopes [data-admin-category]');
  const lockedControls = dialog.querySelectorAll('button[data-admin-check],button[data-admin-test],button[data-admin-action="emergency"]');
  const eventKinds = {record:'기록 등록',deletion:'삭제 요청',feedback:'건의사항',outage:'시스템 장애',recovery:'시스템 복구',error:'시스템 오류'};
  const deletionLabels = {pending:'승인 대기',approve:'승인 완료',reject:'반려',cancel:'취소',unknown:'상태 미확인'};
  const terminalDeletion = new Set(['approve','reject','cancel']);
  const serviceIcons = {"Worker":"server","D1":"database","Blizzard":"globe","Discord":"feedback","Cron":"clock","비상 인증":"key"};
  const eventIcons = {"record":"record","deletion":"deletion","feedback":"feedback","outage":"outage","recovery":"recovery","error":"error"};
  const glyphPaths = {
    "bell":"M 5 17 L 7 14 L 7 10 C 7 6 9 4 12 4 C 15 4 17 6 17 10 L 17 14 L 19 17 Z M 10 20 C 11 22 13 22 14 20",
    "clock":"M 21 12 C 21 7 17 3 12 3 C 7 3 3 7 3 12 C 3 17 7 21 12 21 C 17 21 21 17 21 12 Z M 12 6 L 12 12 L 16 14",
    "database":"M 19 6 C 19 4 16 3 12 3 C 8 3 5 4 5 6 C 5 8 8 9 12 9 C 16 9 19 8 19 6 Z M 5 6 L 5 18 C 5 20 8 21 12 21 C 16 21 19 20 19 18 L 19 6 M 5 12 C 5 14 8 15 12 15 C 16 15 19 14 19 12",
    "deletion":"M 4 6 L 20 6 M 9 6 L 9 3 L 15 3 L 15 6 M 6 6 L 7 21 L 17 21 L 18 6 M 10 10 L 10 17 M 14 10 L 14 17",
    "error":"M 12 3 L 22 20 L 2 20 Z M 12 9 L 12 13 M 12 16 L 12.1 16",
    "feedback":"M 4 5 L 20 5 L 20 16 L 10 16 L 5 20 L 5 16 L 4 16 Z M 8 9 L 16 9 M 8 12 L 13 12",
    "globe":"M 21 12 C 21 7 17 3 12 3 C 7 3 3 7 3 12 C 3 17 7 21 12 21 C 17 21 21 17 21 12 Z M 3 12 L 21 12 M 12 3 C 7 8 7 16 12 21 M 12 3 C 17 8 17 16 12 21",
    "key":"M 9 13 C 6 14 3 12 3 9 C 3 6 5 4 8 4 C 12 4 14 8 12 11 L 21 20 L 18 20 L 18 17 L 15 17 L 15 14 M 7 8 L 7.1 8",
    "outage":"M 4 4 L 20 4 L 20 18 L 4 18 Z M 7 21 L 17 21 M 8 11 L 11 11 M 14 11 L 17 11",
    "record":"M 4 14 L 4 20 L 20 20 L 20 14 M 12 16 L 12 3 M 7 8 L 12 3 L 17 8",
    "recovery":"M 20 8 C 18 4 13 3 9 5 C 6 6 4 9 4 12 C 4 17 8 21 13 20 C 17 20 20 17 21 14 M 20 3 L 20 8 L 15 8 M 8 12 L 11 15 L 16 10",
    "server":"M 4 5 L 20 5 L 20 11 L 4 11 Z M 4 14 L 20 14 L 20 20 L 4 20 Z M 7 8 L 8 8 M 7 17 L 8 17 M 12 8 L 17 8 M 12 17 L 17 17"
  };
  const services = ['Worker','D1','Blizzard','Discord','Cron','비상 인증'];
  const serviceStates = {ok:'정상',warn:'주의',error:'오류',unknown:'미확인'};
  const dateFormat = new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
  const tokenPattern = /^\d{13}\.[a-f0-9]{32}\.[a-f0-9]{64}$/;
  const idleMs = 10 * 60 * 1000;
  const summaryIntervalMs = 60 * 1000;
  const fmt = new Intl.NumberFormat('ko-KR');
  const idPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
  let authToken = '', generation = 0, expires = 0, idle = 0, expiryTimer, pollTimer, busy = false, polling = false, requestsLoading = false, requestsQuiet = false;
  const moderationTabs=['records','restrictions'];
  const moderationViews={records:['nxRecordRows','nxRecordNote','nxMoreRecords'],restrictions:['nxRestrictionRows','nxRestrictionNote','nxMoreRestrictions']};
  let tab, state = initialState();
  let interval = 15;

  function initialState() {
    return {counts:null,activity:null,summaryAt:null,feedAt:0,watchOffset:0,kind:"all",unreadOnly:false,statuses:[],statusAt:0,events:[],cursor:null,unread:new Set(),checks:new Map(),requests:[],
      requestsLoaded:false,requestError:'',requestCursor:null,openedEvent:null,requestExpanded:null,decision:null,scope:'history',requestOutcome:null,showingChecks:false,activeCheck:false,moderation:moderationState()};
  }
  function element(tag, value, className) {
    const el = document.createElement(tag);
    if (value !== undefined) el.textContent = value;
    if (className) el.className = className;
    return el;
  }
  function icon(name) {
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('class','nx-admin-icon');
    svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',glyphPaths[name]||glyphPaths.bell);
    path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','1.8');
    path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');
    svg.append(path);
    return svg;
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
  function eventPresentation(event) {
    const original=eventDetail(event).trim();
    if(event.kind==='feedback'){
      const newline=original.indexOf('\n');
      const heading=newline<0?original:original.slice(0,newline),body=newline<0?'':original.slice(newline+1).trim();
      const divider=heading.indexOf(' · '),title=(divider<0?heading:heading.slice(divider+3))||'건의사항';
      return {title,detail:body&&body!==title?(divider<0?body:'작성자 '+heading.slice(0,divider)+'\n\n'+body):''};
    }
    if(event.kind==='error'){
      const divider=original.lastIndexOf(' · ');
      if(divider>=0){
        const type=original.slice(divider+3);
        const cause={'HTTP 503':'설정 또는 외부 서비스 연결 오류','HTTP 502':'외부 서비스 응답 오류','처리 예외':'Worker 또는 데이터베이스 처리 예외'}[type];
        return {title:original.slice(0,divider)||'시스템 오류',detail:cause?type+'\n'+cause:type};
      }
    }
    return {title:original,detail:''};
  }
  function eventCanExpand(event,presentation=eventPresentation(event)) {
    return Boolean(presentation.detail)||(event.kind==='deletion'&&!terminalDeletion.has(event.deletionState));
  }
  function loginNotice(text='') {
    get('nxAdminLoginNotice').hidden=Boolean(text);
    get('nxAdminLoginError').hidden=!text;
    get('adminLoginStatus').textContent=text;
  }
  function emergencyResult(message='검사 결과 —',result='unknown') {
    const output=get('nxAdminEmergencyNote');
    output.value=message;
    output.dataset.state=result;
  }
  function selectSystem(section) {
    for(const control of dialog.querySelectorAll('[data-admin-system]'))
      control.setAttribute('aria-pressed',String(control.dataset.adminSystem===section));
    for(const pane of dialog.querySelectorAll('[data-admin-system-pane]'))
      pane.hidden=pane.dataset.adminSystemPane!==section;
  }
  const deliveryLabels={...eventKinds,'restriction-add':'제한 등록','restriction-release':'제한 해제'};
  const deliveryStore='nexus.admin.delivery.v1';
  function loadDelivery() {
    try {
      const saved=JSON.parse(localStorage.getItem(deliveryStore)||'{}')||{};
      const volume=[0,25,50,75,100].includes(saved.volume)?saved.volume:100;
      const types=Object.fromEntries(Object.keys(deliveryLabels).map(kind=>[kind,{
        notification:saved.types?.[kind]?.notification===true,voice:saved.types?.[kind]?.voice===true
      }]));
      return {volume,types};
    }catch{return {volume:100,types:{}};}
  }
  const delivery=loadDelivery();
  function storeDelivery() {
    try{localStorage.setItem(deliveryStore,JSON.stringify(delivery));}catch{/* Keep settings in this tab. */}
    renderDelivery();
  }
  function renderDelivery() {
    const root=get('nxBrowserDelivery');
    const header=element('div',undefined,'nx-admin-delivery-row nx-admin-column-labels');
    header.append(...['알림 종류','알림','음성'].map(text=>element('span',text)));
    root.replaceChildren(header);
    for(const [kind,title] of Object.entries(deliveryLabels)){
      const row=element('div',undefined,'nx-admin-delivery-row');
      const name=element('strong',title,'nx-admin-test-label');name.prepend(icon(eventIcons[kind]||'key'));row.append(name);
      for(const [type,label] of [['notification','알림'],['voice','음성']]){
        const enabled=delivery.types[kind]?.[type]===true;
        const control=button(enabled?'켜짐':'꺼짐',()=>{
          delivery.types[kind]??={};delivery.types[kind][type]=!enabled;
          storeDelivery();
          root.querySelector('[data-delivery="'+kind+'-'+type+'"]').focus();
        },'nx-admin-switch');
        control.dataset.delivery=kind+'-'+type;
        control.setAttribute('aria-label',title+' '+label);control.setAttribute('aria-pressed',String(enabled));
        row.append(control);
      }
      root.append(row);
    }
    for(const choice of dialog.querySelectorAll('[data-admin-volume]'))
      choice.setAttribute('aria-pressed',String(Number(choice.dataset.adminVolume)===delivery.volume));
    const permission=window.Notification?.permission;
    get('nxBrowserPermission').textContent={granted:'허용됨',denied:'차단됨',default:'권한 필요'}[permission]||'브라우저에서 미지원';
    get('nxAskBrowserPermission').disabled=permission!=='default';
  }
  function speak(text) {
    if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return '음성 미지원';
    const voice=speechSynthesis.getVoices().find(voice=>voice.localService&&/^ko(?:-|$)/i.test(voice.lang));
    if(!voice)return '기기에 한국어 음성이 없습니다.';
    if(delivery.volume===0)return '음량 0%';
    const utterance=new SpeechSynthesisUtterance(text);
    utterance.voice=voice;utterance.lang=voice.lang;utterance.volume=delivery.volume/100;
    speechSynthesis.speak(utterance);
    return '음성 요청 완료';
  }
  function alertBrowser(title,text) {
    if(window.Notification?.permission!=='granted')return '브라우저 알림 권한 필요';
    try{new Notification(title,{body:text});return '알림 요청 완료';}
    catch{return '이 브라우저에서 알림을 표시할 수 없습니다.';}
  }
  function deliver(kind,text,summary=text) {
    const setting=delivery.types[kind],title=deliveryLabels[kind];
    if(setting?.notification)alertBrowser(title,summary);
    if(setting?.voice)speak(title+'. '+text);
  }
  function notifyModeration(focus) {
    const kind=focus.type==='register'?'restriction-add':'restriction-release';
    const summary=[focus.entry.player,focus.period].filter(Boolean).join(' · ');
    deliver(kind,[summary,focus.reason?.trim()].filter(Boolean).join('. '),summary);
  }
  async function askBrowserPermission() {
    try{await Notification.requestPermission();renderDelivery();}
    catch{note('nxBrowserVoiceNote','이 브라우저에서 알림 권한을 요청할 수 없습니다.');}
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
    form.querySelector('button').disabled=value||!form.elements.password.value;
    if(tab==='events')renderEvents();
  }
  function logout(expired=false) {
    authToken=''; expires=idle=0; generation++; polling=requestsLoading=requestsQuiet=false;
    clearTimeout(expiryTimer); clearTimeout(pollTimer);
    state=initialState(); form.reset();
    dialog.querySelector('#nxAdminEmergencyForm').reset();
    get('nxAdminEventSearch').value='';
    for(const id of ['nxAdminStatusNote','nxAdminFeedNote','nxAdminEventNote','nxAdminCheckNote','nxAdminTestNote','nxAdminRequestNote','nxBrowserVoiceNote']) note(id);
    loginNotice(expired?'관리자 인증이 만료되었습니다. 다시 로그인해 주세요.':'');
    emergencyResult();selectSystem('checks');window.speechSynthesis?.cancel();
    dialog.querySelector('[data-admin-action="status"]').disabled=false;
    dialog.querySelector('[data-admin-action="requests"]').disabled=false;
    setBusy(false); selectTab('dashboard'); renderCounts(); renderDashboard(); renderRequests(); renderEvents(); renderChecks(); renderEmergency(); resetModeration(); updateAuth();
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
    scroll.scrollTop=0;
  }
  function openTab(value,focus=false) {
    selectTab(value,focus);
    if(value==='events') renderEvents();
    if(moderationTabs.includes(value))void loadModeration(value);
  }
  function changeCategory(category,quick=false) {
    const pending=category==='pending',kind=pending||category==='unread'?'all':category;
    state.scope=pending?'pending':'history';
    state.kind=kind;state.decision=null;state.openedEvent=null;
    if(quick||pending||category==='all'){
      get('nxAdminEventSearch').value='';
      state.unreadOnly=category==='unread';
    }
    if(tab!=='events')selectTab('events',true);
    renderEvents();
    if(pending)void loadRequests();
  }
  function feedNotice(message='') {
    const display=message&&state.feedAt?message+' · 마지막 확인 '+formatDate(state.feedAt):message;
    note('nxAdminEventNote',display);
    note('nxAdminFeedNote',display);
  }
  function renderCounts() {
    const values={...state.counts,...state.activity,unread:state.cursor===null?null:state.unread.size};
    for(const el of countFields) {
      const value=values[el.dataset.adminCount];
      const text=Number.isFinite(value)?fmt.format(value):'—';
      if(el.textContent!==text)el.textContent=text;
    }
    get('nxAdminMarkAll').disabled=state.unread.size===0;
    const pending=get('nxAdminPendingBadge');
    pending.hidden=!Number.isFinite(values.pending)||values.pending===0;
    pending.textContent=pending.hidden?'':values.pending>99?'99+':fmt.format(values.pending);
    get('nxAdminWindowDays').textContent=state.activity ? '최근 '+state.activity.windowDays+'일' : '';
  }
  function renderDashboard() {
    const root=get('adminStatus');
    const statuses=state.statuses.length?state.statuses:services.map(name=>({name,state:'unknown',detail:'미점검'}));
    root.replaceChildren(...statuses.map(item=>{
      const title=item.displayName || (item.name==='Worker'?'NEXUS API':item.name);
      let detail=detailText(item.detail);
      if(detail.startsWith(title+' · '))detail=detail.slice(title.length+3);
      const line=element('div',undefined,'nx-admin-service-row');
      line.title=detail;
      const label=element('strong',title);
      label.prepend(icon(serviceIcons[item.name]));
      line.append(label,element('small',detail.replaceAll(' / ',' · '),'nx-admin-overview'),statusText(item.state));
      return line;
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
    const category=pending?'pending':state.kind;
    for(const control of alertCategories)
      control.setAttribute('aria-pressed',String(control.dataset.adminCategory===category));
    get('nxAdminUnreadOnly').setAttribute('aria-pressed',String(state.unreadOnly));
    get('nxAdminClearSearch').hidden=!get('nxAdminEventSearch').value;
    get('nxAdminHistoryPane').hidden=pending;
    get('nxAdminPendingPane').hidden=!pending;
    if(pending){renderRequests();return;}
    const kind=state.kind,q=get('nxAdminEventSearch').value.trim().toLocaleLowerCase();
    const root=get('nxAdminHistory');
    const visible=state.events.filter(e=>state.openedEvent===e.id||((kind==='all'||e.kind===kind)&&(!state.unreadOnly||state.unread.has(e.id))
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
      const presentation=eventPresentation(event),expandable=eventCanExpand(event,presentation);
      const entry=element('article',undefined,'nx-admin-event-entry'),expanded=expandable&&state.openedEvent===event.id;
      const row=button('',()=>openEvent(event),'nx-admin-event');
      row.dataset.eventId=event.id;
      if(expandable)row.setAttribute('aria-expanded',String(expanded));
      const title=element('strong',eventKinds[event.kind]||'운영 알림','nx-admin-event-title');
      title.prepend(icon(eventIcons[event.kind]));
      if(state.unread.has(event.id))title.dataset.unread='true';
      const content=element('span',undefined,'nx-admin-event-content');
      content.append(element('span',presentation.title,'nx-admin-event-description'));
      if(event.kind==='deletion'){
        const result=event.deletionState||'unknown';
        const label=element('span',deletionLabels[result],'nx-admin-deletion-state');
        label.dataset.result=result;
        content.append(label);
      }
      row.append(title,content,element('time',formatDate(event.createdAt)));
      entry.append(row);
      if(expanded){
        const detail=element('div',undefined,'nx-admin-detail');
        if(presentation.detail)detail.append(element('p',presentation.detail));
        if(event.kind==='deletion') renderLinkedRequest(event,detail);
        entry.append(detail);
      }
      root.append(entry);
    }
  }
  function openEvent(event) {
    const focused=document.activeElement?.dataset.eventId===String(event.id);
    state.unread.delete(event.id);
    state.openedEvent=state.openedEvent===event.id||!eventCanExpand(event)?null:event.id;
    state.decision=null;
    renderCounts();renderEvents();
    if(focused)get('nxAdminHistory').querySelector('[data-event-id="'+event.id+'"]')?.focus({preventScroll:true});
    if(state.openedEvent&&event.kind==='deletion'&&!terminalDeletion.has(event.deletionState))void loadRequests();
  }
  function renderLinkedRequest(event,root) {
    const request=state.requests.find(r=>r.requestId===event.requestId), outcome=state.requestOutcome;
    if(terminalDeletion.has(event.deletionState)){
      if(outcome?.id===event.requestId)root.append(element('p',outcome.text,'nx-admin-muted'));
      return;
    }
    if(request){
      root.append(element('p',requestSummary(request),'nx-admin-muted'));
      if(outcome?.id===request.requestId)root.append(element('p',outcome.text,'nx-admin-note'));
      root.append(requestActions(request));
    }else if(requestsLoading){
      root.append(element('p','삭제 요청 확인 중','nx-admin-muted'));
    }else if(outcome&&outcome.id===event.requestId){
      root.append(element('p',outcome.text,'nx-admin-muted'));
    }else if(!event.requestId||state.requestCursor){
      root.append(button('승인 대기 목록 보기',()=>changeCategory('pending'),'nx-admin-accent'));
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
      applyDeletionStates({[request.requestId]:decision});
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
  const checkLabels={all:'전체 점검',d1:'D1',blizzard:'Blizzard',discord:'Discord',config:'설정'};
  function renderChecks() {
    const results=[...state.checks.values()];
    get('nxAdminCheckTools').hidden=state.showingChecks;
    get('nxAdminCheckResults').hidden=!state.showingChecks;
    get('nxAdminOpenResults').hidden=!results.length&&!state.activeCheck;
    dialog.querySelector('[data-admin-action="copy"]').disabled=Boolean(state.activeCheck)||!results.length;
    const log=get('adminLog');
    if(state.activeCheck){
      log.replaceChildren(element('p',`${checkLabels[state.activeCheck]||'시스템'} 진행 중`,'nx-admin-muted nx-admin-check-progress'));
      return;
    }
    if(!results.length){
      log.replaceChildren();
      return;
    }
    const columns=element('div',undefined,'nx-admin-result-columns nx-admin-column-labels');
    columns.append(...['점검 항목','소요 시간','상태'].map(label=>element('span',label)));
    log.replaceChildren(columns,...results.map(result=>{
      const row=element('article');
      const header=element('div',undefined,'nx-admin-result-columns');
      header.append(element('strong',checkLabels[result.name]||result.name),element('small',String(result.ms)+'ms'),statusText(result.ok?'ok':'error'));
      row.append(header,element('p',detailText(result.detail).replaceAll(' / ','\n')));
      return row;
    }));
  }
  function renderEmergency() {
    const emergency=state.statuses.find(s=>s.name==='비상 인증');
    get('nxAdminEmergencyState').replaceChildren(statusText(emergency?.state||'unknown'));
    get('nxAdminEmergencyDetail').textContent=emergency?.detail||'현재 상태 미확인';
  }
  function moderationState() {
    return {history:false, mode:'release', records:[], restrictions:[], cursors:{}, queries:{}, focus:{},
      verified:null, unit:'days', busy:false, queued:null};
  }
  function resetModeration() {
    for(const id of ['nxRecordSearch','nxRestrictionSearch','nxRestrictionForm'])get(id).reset();
    for(const key of moderationTabs){note(moderationViews[key][1]);renderModeration(key);}
  }
  function moderationButton(title,action,style='nx-admin-control',disabled=false) {
    const control=button(title,action,style);
    control.disabled=disabled;
    return control;
  }
  function rowHeader(title,handle,meta) {
    const row=element('article',undefined,'nx-admin-management-row');
    const head=element('div',undefined,'nx-admin-line');
    const text=element('div'), name=element('strong',title,'nx-admin-record-name');
    if(handle)name.append(element('small',handle));
    text.append(name);
    if(meta)text.append(element('p',meta,'nx-admin-muted'));
    head.append(text);row.append(head);
    return {row,head};
  }
  function recordSummary(record) {
    return [record.mode,record.difficulty,record.penance,record.stage].filter(value=>value!==null&&value!==undefined&&value!=='').join(' · ');
  }
  function renderManagedRecord(record,current) {
    const {row,head}=rowHeader(record.player,record.playerHandle,recordSummary(record));
    const actions=element('div',undefined,'nx-admin-actions');
    actions.append(element('small',formatDate(record.createdAt)));
    if(current.history){
      if(record.removalReason)row.append(element('p',record.removalReason,'nx-admin-muted'));
    }else {
      actions.append(moderationButton('상세',()=>void openManagedRecord(record.id),undefined,current.busy));
      if(!record.deleteRequestId)actions.append(deleteButton(()=>void openManagedRecord(record.id,true),current.busy));
    }
    head.append(actions);
    return row;
  }
  function deleteButton(action,disabled) {
    const control=moderationButton('',action,'nx-admin-control nx-admin-danger',disabled);
    control.setAttribute('aria-label','기록 삭제');control.title='기록 삭제';control.append(icon('deletion'));
    return control;
  }
  function targetIdentity(entry) {
    const identity=element('div',undefined,'nx-admin-target');
    identity.append(element('strong',entry.player),element('small',entry.handle||entry.playerHandle||''));
    if(entry.isTest||entry.handle==='TEST')identity.append(element('small','테스트 핸들','nx-admin-test-badge'));
    return identity;
  }
  function recordReport(report) {
    const result=element('div',undefined,'nx-admin-report');
    let section, table;
    const sectionFor=title=>{
      section=element('section');table=null;result.append(section);
      if(title)section.append(element('h3',title));
    };
    for(const raw of String(report||'').split('\n')){
      const line=raw.trim();
      if(!line){section=null;table=null;continue;}
      if(!line.startsWith('- ')&&!section){sectionFor(line);continue;}
      if(!section)sectionFor('기록 요약');
      const match=line.match(/^- ([^:]+):\s*(.*)$/);
      if(!match){section.append(element('p',line.replace(/^- /,'')));table=null;continue;}
      if(!table){table=element('dl');section.append(table);}
      table.append(element('dt',match[1]),element('dd',match[2]));
    }
    if(!result.childElementCount)result.append(element('p','상세 기록이 없습니다.','nx-admin-muted'));
    return result;
  }
  function reasonField(label,value,onInput) {
    const field=element('label',undefined,'nx-admin-reason');
    const input=element('input');
    input.maxLength=250;input.value=value||'';input.placeholder=label;input.setAttribute('aria-label',label);
    input.addEventListener('input',()=>onInput(input.value));
    field.append(element('span',label),input);
    return field;
  }
  function changeFocus(key,focus,offset=0) {
    state.moderation.focus[key]=focus;
    note(moderationViews[key][1]);renderModeration(key);
    if(tab===key)scroll.scrollTop=offset;
  }
  function backControl(fn,disabled) {
    return moderationButton('‹ 뒤로',fn,'nx-admin-accent',disabled);
  }
  function renderRecordFocus(target,focus,current) {
    const row=element('div',undefined,'nx-admin-line nx-admin-focus-bar');
    const entry=focus.entry;
    row.append(backControl(()=>{
      if(focus.type==='delete'&&!focus.done&&focus.fromDetail)changeFocus('records',{...focus,type:'detail',reason:''});
      else changeFocus('records',null,focus.offset);
    },current.busy));
    target.append(row,targetIdentity(entry),element('p',recordSummary(entry),'nx-admin-muted nx-admin-centered'));
    if(focus.type==='detail'){
      if(entry.deleteRequestId)row.append(moderationButton('승인 대기 보기',()=>changeCategory('pending',true)));
      else row.append(deleteButton(()=>changeFocus('records',{...focus,type:'delete',fromDetail:true}),current.busy));
      target.append(recordReport(entry.reportText));
      return;
    }
    target.append(element('h3','기록 직접 삭제'));
    if(focus.done){target.append(element('p',focus.done,'nx-admin-note'));return;}
    const commit=moderationButton('기록 삭제 확정',()=>void mutateModeration('records','records/'+entry.id+'/remove',
      {reason:focus.reason?.trim()},focus),'nx-admin-control nx-admin-danger',current.busy||!focus.reason?.trim());
    row.append(commit);
    target.append(element('p','삭제하면 기록을 복구할 수 없습니다.','nx-admin-muted'),
      reasonField('삭제 사유 (필수)',focus.reason,value=>{focus.reason=value;commit.disabled=!value.trim()||current.busy;}));
  }
  function restrictionStatus(entry) {
    if(entry.releasedAt)return '해제';
    return entry.endsAt===null||entry.endsAt>Date.now()?'제한 중':'만료';
  }
  function restrictionDates(entry) {
    return ['등록 '+formatDate(entry.createdAt),entry.endsAt===null?'영구':'만료 '+formatDate(entry.endsAt),
      entry.releasedAt?'해제 '+formatDate(entry.releasedAt):''].filter(Boolean).join(' · ');
  }
  function renderRestriction(entry,current,history=false) {
    const {row,head}=rowHeader(entry.player,entry.handle,history?entry.reason?'최근 사유 · '+entry.reason:'최근 사유 없음':entry.reason);
    const actions=element('div',undefined,'nx-admin-actions');
    actions.append(element('small',history?'누적 '+fmt.format(entry.attemptCount||1)+'회':restrictionStatus(entry)));
    if(history)actions.append(moderationButton('이력 보기',()=>void openRestrictionHistory(entry),undefined,current.busy));
    else actions.append(moderationButton('제한 해제',()=>changeFocus('restrictions',{type:'release',entry,offset:scroll.scrollTop}),undefined,current.busy));
    head.append(actions);
    row.append(element('small',restrictionDates(entry)));
    return row;
  }
  function renderRestrictionFocus(target,toolbar,focus,current) {
    const goBack=()=>changeFocus('restrictions',null,focus.offset);
    target.append(backControl(goBack,current.busy),targetIdentity(focus.entry));
    if(focus.type==='history'){
      target.append(element('h3','이용 제한 이력 · 누적 '+fmt.format(focus.entry.attemptCount||focus.rows.length)+'회'));
      for(const entry of focus.rows){
        const {row,head}=rowHeader('조치 #'+entry.id,'',restrictionDates(entry));
        head.append(element('small',restrictionStatus(entry)));
        row.append(element('p','등록 사유 · '+(entry.reason||'미입력'),'nx-admin-muted'));
        if(entry.releasedAt)row.append(element('p','해제 사유 · '+(entry.releaseReason||'미입력'),'nx-admin-muted'));
        target.append(row);
      }
      if(focus.cursor)target.append(moderationButton('더 보기',()=>void openRestrictionHistory(focus.entry,focus),undefined,current.busy));
      toolbar.append(moderationButton('재등록',()=>{
        get('nxRestrictionForm').reset();
        get('nxRestrictionHandle').value=focus.entry.handle;current.unit='days';current.verified=null;
        selectRestrictionTab('register');void lookupRestriction();
      },undefined,current.busy));
      return;
    }
    if(focus.type==='register'){
      target.append(element('h3','최종 등록 정보'),element('p','제한 기간 · '+focus.period),element('p','등록 사유 · '+(focus.reason||'미입력')));
      if(!focus.done)toolbar.append(moderationButton('제한 등록 확정',()=>void mutateModeration('restrictions','restrictions',
        {handle:focus.entry.handle,player:focus.entry.player,unit:focus.unit,amount:focus.amount,reason:focus.reason},focus),
        'nx-admin-control nx-admin-danger',current.busy));
    }else{
      target.append(element('h3','이용 제한 해제'),element('p',restrictionDates(focus.entry),'nx-admin-muted'),
        element('p','등록 사유 · '+(focus.entry.reason||'미입력')));
      if(!focus.done){
        target.append(reasonField('해제 사유 (선택)',focus.reason,value=>{focus.reason=value;}));
        toolbar.append(moderationButton('제한 해제 확정',()=>void mutateModeration('restrictions',
          'restrictions/'+focus.entry.id+'/release',{reason:focus.reason?.trim()||''},focus),'nx-admin-control nx-admin-accent',current.busy));
      }else target.append(element('p','해제 사유 · '+(focus.reason?.trim()||'미입력')));
    }
    if(focus.done)target.append(element('p',focus.done,'nx-admin-note'));
  }
  function renderModeration(key) {
    const current=state.moderation, focus=current.focus[key], records=key==='records';
    const [rows,,more]=moderationViews[key], root=get(rows);
    const target=get(records?'nxRecordFocus':'nxRestrictionFocus');
    const toolbar=records?null:get('nxRestrictionActions');
    target.replaceChildren();toolbar?.replaceChildren();target.hidden=!focus;
    get(more).hidden=!current.cursors[key]||Boolean(focus);
    get(more).disabled=current.busy;
    if(records){
      get('nxCurrentRecords').setAttribute('aria-pressed',String(!current.history));
      get('nxRemovedRecords').setAttribute('aria-pressed',String(current.history));
      get('nxRecordSearch').hidden=root.hidden=Boolean(focus);
      if(focus)renderRecordFocus(target,focus,current);
    }else{
      const register=current.mode==='register';
      for(const control of dialog.querySelectorAll('[data-restriction-tab]'))
        control.setAttribute('aria-pressed',String(control.dataset.restrictionTab===current.mode));
      get('nxRestrictionForm').hidden=!register||Boolean(focus);
      get('nxRestrictionListing').hidden=register||Boolean(focus);
      get('nxRestrictionLookup').disabled=current.busy;
      const player=current.verified;
      get('nxRestrictionFields').hidden=!player;
      get('nxRestrictionIdentity').replaceChildren(...(player?[targetIdentity(player)]:[]));
      get('nxRestrictionAmount').hidden=current.unit==='permanent';
      for(const control of dialog.querySelectorAll('[data-restriction-unit]'))
        control.setAttribute('aria-pressed',String(control.dataset.restrictionUnit===current.unit));
      if(focus)renderRestrictionFocus(target,toolbar,focus,current);
      else if(register)toolbar.append(moderationButton('등록 내용 확인',reviewRegistration,undefined,current.busy||!player));
    }
    if(!authToken||focus||(!records&&current.mode==='register')){root.replaceChildren();return;}
    let entries=current[key];
    const history=!records&&current.mode==='history';
    if(history){
      const unique=new Set();
      entries=entries.filter(entry=>!unique.has(entry.handle)&&unique.add(entry.handle));
    }
    if(!entries.length){
      root.replaceChildren(element('p',current.busy?'조회 중…':records?'표시할 기록이 없습니다.':
        history?'이용 제한 이력이 없습니다.':'현재 적용 중인 제한이 없습니다.','nx-admin-empty'));
    }else root.replaceChildren(...entries.map(entry=>records?renderManagedRecord(entry,current):renderRestriction(entry,current,history)));
  }
  async function useModeration(key,work) {
    const current=state.moderation,epoch=generation;
    if(current.busy||!token())return;
    current.busy=true;note(moderationViews[key][1]);renderModeration(key);
    try{await work(current,epoch);}
    catch(error){if(active(epoch))note(moderationViews[key][1],error.message);}
    finally{
      if(epoch===generation){
        current.busy=false;renderModeration(key);
        const queued=current.queued;current.queued=null;
        if(queued&&tab===queued)void loadModeration(queued);
      }
    }
  }
  async function fetchModeration(key,current,epoch,more=false) {
    const params=new URLSearchParams({q:current.queries[key]||''});
    if(more&&current.cursors[key])params.set('cursor',current.cursors[key]);
    if(key==='restrictions')params.set(current.mode==='release'?'active':'historySummary','1');
    const path=key==='records'&&current.history?'record-removals':key;
    const response=await api(path+'?'+params);
    if(!active(epoch))return;
    if(!Array.isArray(response[key]))throw Error('관리 데이터 형식 오류');
    current[key]=(more?current[key]:[]).concat(response[key]);
    current.cursors[key]=response.cursor;
  }
  async function loadModeration(key,more=false,newQuery) {
    const current=state.moderation;
    if(key==='restrictions'&&current.mode==='register')return;
    if(current.focus[key])return;
    if(current.busy){if(!more&&newQuery===undefined)current.queued=key;return;}
    await useModeration(key,async (data,epoch)=>{
      if(newQuery!==undefined)data.queries[key]=newQuery;
      await fetchModeration(key,data,epoch,more);
    });
  }
  async function openManagedRecord(id,remove=false) {
    const offset=scroll.scrollTop;
    await useModeration('records',async (_,epoch)=>{
      if(!idPattern.test(id))return;
      const entry=await api('records/'+id);
      if(active(epoch))changeFocus('records',{type:remove&&!entry.deleteRequestId?'delete':'detail',entry,offset});
    });
  }
  async function openRestrictionHistory(entry,focus) {
    const offset=focus?.offset??scroll.scrollTop;
    await useModeration('restrictions',async (_,epoch)=>{
      const params=new URLSearchParams({q:entry.handle,historySummary:'1'});
      if(focus?.cursor)params.set('cursor',focus.cursor);
      const page=await api('restrictions?'+params);
      if(active(epoch)){
        const rows=[...(focus?.rows||[]),...page.restrictions.filter(item=>item.handle===entry.handle)];
        changeFocus('restrictions',{type:'history',entry,rows,cursor:page.cursor,offset},focus?scroll.scrollTop:0);
      }
    });
  }
  async function lookupRestriction() {
    await useModeration('restrictions',async (current,epoch)=>{
      const input=get('nxRestrictionHandle'),handle=input.value.trim();
      if(!handle){input.focus();return;}
      current.verified=null;renderModeration('restrictions');
      const response=await api('restrictions/lookup',{handle});
      if(active(epoch)&&input.value.trim()===handle)current.verified=response;
    });
  }
  function reviewRegistration() {
    const current=state.moderation,{unit,verified:entry}=current;
    if(!entry)return;
    const value=get('nxRestrictionAmount').value.trim(),amount=Number(value);
    if(unit!=='permanent'&&(!/^\d+$/.test(value)||amount<1||amount>(unit==='days'?3650:120))){
      note('nxRestrictionNote','지원하는 제한 기간을 선택해 주세요.');get('nxRestrictionAmount').focus();return;
    }
    const period=unit==='permanent'?'영구':amount+(unit==='days'?'일':'개월');
    changeFocus('restrictions',{type:'register',entry,unit,amount,period,reason:get('nxRestrictionReason').value.trim()});
  }
  async function mutateModeration(key,path,body,focus) {
    await useModeration(key,async (current,epoch)=>{
      const result=await api(path,body);
      if(!active(epoch))return;
      focus.done=result.message||'처리했습니다.';
      state.summaryAt=null;void refresh(false);
      if(focus.type==='register'||focus.type==='release')notifyModeration(focus);
      if(focus.type==='register'){
        get('nxRestrictionForm').reset();current.verified=null;current.unit='days';return;
      }
      current[key]=current[key].filter(entry=>entry.id!==focus.entry.id);
      try{await fetchModeration(key,current,epoch);}
      catch{focus.done+=' 목록을 다시 조회해 주세요.';}
    });
  }
  function selectRestrictionTab(mode) {
    const current=state.moderation;
    if(current.busy||!['register','release','history'].includes(mode))return;
    if(current.mode!==mode){
      current.mode=mode;current.restrictions=[];current.cursors.restrictions=null;current.queries.restrictions='';
      get('nxRestrictionSearch').reset();
    }
    changeFocus('restrictions',null);
    if(mode==='register')get('nxRestrictionHandle').focus();
    else void loadModeration('restrictions');
  }
  function bindModeration() {
    for(const [key,id] of [['records','nxRecordSearch'],['restrictions','nxRestrictionSearch']]){
      get(id).addEventListener('submit',event=>{
        event.preventDefault();void loadModeration(key,false,event.currentTarget.elements.q.value.trim());
      });
      get(moderationViews[key][2]).addEventListener('click',()=>void loadModeration(key,true));
    }
    for(const [id,history] of [['nxCurrentRecords',false],['nxRemovedRecords',true]]){
      get(id).addEventListener('click',()=>{
        const current=state.moderation;
        if(current.busy)return;
        if(current.history!==history){current.history=history;current.records=[];current.cursors.records=null;}
        changeFocus('records',null);
        void loadModeration('records',false,get('nxRecordSearch').elements.q.value.trim());
      });
    }
    get('nxRestrictionHandle').addEventListener('input',()=>{
      state.moderation.verified=null;note('nxRestrictionNote');renderModeration('restrictions');
    });
    get('nxRestrictionForm').addEventListener('submit',event=>{event.preventDefault();void lookupRestriction();});
  }

  // Scheduled refresh
  async function refresh(force) {
    if(!token()||polling) return;
    const epoch=generation,refreshButton=dialog.querySelector('[data-admin-action="status"]');
    polling=true;refreshButton.disabled=true;clearTimeout(pollTimer);
    try {
      const tasks=[fetchEvents(epoch,force)];
      if(force||Date.now()-state.statusAt>=300000)tasks.push(fetchStatus(epoch));
      if(tab==='events'&&(state.scope==='pending'||state.events.some(e=>e.id===state.openedEvent&&e.kind==='deletion'&&!terminalDeletion.has(e.deletionState))))
        tasks.push(loadRequests(false,true));
      await Promise.all(tasks);
    }finally{
      if(epoch===generation){polling=false;refreshButton.disabled=false;schedulePoll();}
    }
  }
  async function fetchStatus(epoch) {
    try {
      const data=await api('status?counts=0');
      if(!active(epoch))return;
      if(!Array.isArray(data.items))throw Error('서비스 상태 응답 형식 오류');
      state.statuses=data.items;state.statusAt=Date.now();
      if(!state.counts) {
        const match=state.statuses.find(item=>item.name==='D1'&&item.state==='ok')?.detail.match(/^기록 (\d+) · 삭제 대기 (\d+) · \d+ms$/);
        if(match){state.counts={total:Number(match[1]),pending:Number(match[2])};renderCounts();}
      }
      note('nxAdminStatusNote');renderDashboard();renderEmergency();
    }catch(error){
      if(active(epoch))note('nxAdminStatusNote','서비스 상태 조회 실패 · '+error.message+
        (state.statusAt?' · 마지막 확인 '+formatDate(state.statusAt):''));
    }
  }
  function deletionWatch(started) {
    const cutoff=started-14*86400000;
    const ids=state.events.filter(event=>event.createdAt>=cutoff&&idPattern.test(event.requestId||'')
      &&!terminalDeletion.has(event.deletionState)).map(event=>event.requestId);
    if(ids.length<=40){state.watchOffset=0;return ids;}
    const start=state.watchOffset%ids.length;
    state.watchOffset=(start+40)%ids.length;
    return Array.from({length:40},(_,index)=>ids[(start+index)%ids.length]);
  }
  function applyDeletionStates(states) {
    if(!states||typeof states!=='object'||Object.keys(states).length===0)return false;
    let changed=false;
    for(const event of state.events) {
      const status=states[event.requestId];
      if(!Object.hasOwn(deletionLabels,status)||terminalDeletion.has(event.deletionState)||event.deletionState===status)continue;
      event.deletionState=status;
      changed=true;
    }
    return changed;
  }
  async function fetchEvents(epoch,force) {
    const started=Date.now();
    const summaryDue=force||state.summaryAt===null||started-state.summaryAt>=summaryIntervalMs;
    try {
      for(let page=0;page<10;page++){
        const initial=state.cursor===null,withSummary=page===0&&summaryDue;
        const query=new URLSearchParams({deletionStatus:'1'});
        if(page===0){
          const watch=deletionWatch(started);
          if(watch.length)query.set('watch',watch.join(','));
        }
        if(!initial)query.set('after',state.cursor);
        if(!withSummary)query.set('summary','0');
        const data=await api('events?'+query);
        if(!active(epoch))return;
        if(!Array.isArray(data.events)||!Number.isSafeInteger(data.latest))throw Error('운영 알림 응답 형식 오류');
        if(!initial&&data.latest>0&&data.latest<state.cursor){
          feedNotice('서버 알림 번호가 초기화되었습니다. 시스템 설정의 환경설정에서 알림 동기화를 초기화하세요.');
          return;
        }
        const valid=data.events.filter(event=>Number.isSafeInteger(event.id)&&event.id>(state.cursor||0));
        if(valid.length){
          if(!initial)for(const event of valid){
            state.unread.add(event.id);
            const settings=delivery.types[event.kind];
            if(Object.hasOwn(deliveryLabels,event.kind)&&(settings?.notification||settings?.voice))
              deliver(event.kind,eventPresentation(event).title);
          }
          state.events=[...valid,...state.events].sort((a,b)=>b.id-a.id).slice(0,1000);
          const available=new Set(state.events.map(event=>event.id));
          state.unread=new Set([...state.unread].filter(id=>available.has(id)));
        }
        state.cursor=Math.max(state.cursor||0,...valid.map(event=>event.id));
        const receivedSummary=withSummary&&Boolean(data.counts);
        if(receivedSummary){
          state.counts=data.counts;state.activity=data.activity;state.summaryAt=started;
        }
        const changed=applyDeletionStates(data.deletionStates);
        state.feedAt=Date.now();
        feedNotice();
        if(receivedSummary||initial||valid.length)renderCounts();
        if(tab==='events'&&(initial||valid.length||changed))renderEvents();
        if(!data.hasMore||!valid.length)return;
      }
    }catch(error){
      if(active(epoch))feedNotice(error.status===404?'Worker에 운영 알림 API를 적용해야 합니다.':'운영 알림 조회 실패 · '+error.message);
    }
  }
  async function run(path,body) {
    if(busy||!token())return;
    const epoch=generation,messageId={check:'nxAdminCheckNote',test:'nxAdminTestNote',emergency:'nxAdminEmergencyNote'}[path];
    if(path==='check'){
      state.showingChecks=true;state.activeCheck=body.kind;
      scroll.scrollTop=0;
      renderChecks();
    }
    setBusy(true);if(path==='emergency')emergencyResult('검사 중…');else note(messageId);
    try {
      const result=await api(path,body);
      if(!active(epoch))return;
      if(path==='check'){
        if(!Array.isArray(result.results))throw Error('점검 응답 형식 오류');
        for(const entry of result.results)state.checks.set(entry.name,entry);
        renderChecks();
      }else if(path==='emergency')emergencyResult(result.message||'검사 완료',result.ok?'ok':'error');
      else note(messageId,result.message||'완료');
    }catch(error){
      if(active(epoch)){
        if(path==='emergency')emergencyResult(error.message,'error');
        else note(messageId,error.message);
      }
    }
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
    logout();dialog.showModal();form.elements.password.focus();
  }

  get('adminOpen').addEventListener('click',open);
  form.elements.password.addEventListener('input',()=>{form.querySelector('button').disabled=busy||!form.elements.password.value;});
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(busy||!dialog.open||token())return;
    const password=form.elements.password.value,epoch=generation;
    if(!password)return;
    form.reset();loginNotice();setBusy(true);
    try {
      const response=await api('login',{password},false);
      if(epoch!==generation||!dialog.open)return;
      if(typeof response.token!=='string'||!tokenPattern.test(response.token)||Number(response.token.split('.')[0])<=Date.now())throw Error('관리자 인증 응답 오류');
      authToken=response.token;expires=Number(authToken.split('.')[0]);idle=Date.now()+idleMs;
      scheduleExpiry();updateAuth();tabs[0].focus();
    }catch(error){if(epoch===generation&&dialog.open){loginNotice(error.message);form.elements.password.focus();}}
    finally{if(epoch===generation)setBusy(false);}
    if(active(epoch))void refresh(true);
  });
  dialog.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(event.target===dialog||button?.hasAttribute('data-admin-close')){logout();dialog.close();return;}
    if(!button||!token())return;
    if(button.dataset.adminCategory){changeCategory(button.dataset.adminCategory);return;}
    if(button.dataset.adminFilter){changeCategory(button.dataset.adminFilter,true);return;}
    if(button.dataset.adminTab){openTab(button.dataset.adminTab,true);return;}
    if(button.dataset.restrictionTab){selectRestrictionTab(button.dataset.restrictionTab);return;}
    if(button.dataset.restrictionUnit){state.moderation.unit=button.dataset.restrictionUnit;renderModeration('restrictions');return;}
    if(button.dataset.adminSystem){selectSystem(button.dataset.adminSystem);return;}
    if(button.dataset.adminVolume){delivery.volume=Number(button.dataset.adminVolume);storeDelivery();return;}
    if(button.dataset.browserTest){
      const title=deliveryLabels[button.dataset.browserTest];
      note('nxAdminTestNote',[alertBrowser(title,'NEXUS ADMIN 알림 테스트'),speak(title+' 알림 테스트입니다.')].join(' · '));
      return;
    }
    if(button.dataset.adminCheck) {void run('check',{kind:button.dataset.adminCheck});return;}
    if(button.dataset.adminTest) {void run('test',{kind:button.dataset.adminTest});return;}
    switch(button.dataset.adminAction){
      case 'open-records':
        selectTab('records',true);if(state.moderation.history)get('nxCurrentRecords').click();
        else {changeFocus('records',null);void loadModeration('records');}break;
      case 'open-restrictions':selectTab('restrictions',true);selectRestrictionTab('release');break;
      case 'logout':logout();break;
      case 'status':void refresh(true);break;
      case 'requests':note('nxAdminRequestNote');void loadRequests();break;
      case 'more-requests':void loadRequests(true);break;
      case 'unread-only':
        state.unreadOnly=!state.unreadOnly;state.openedEvent=null;renderEvents();break;
      case 'clear-search':{
        const search=get('nxAdminEventSearch');
        search.value='';state.openedEvent=null;renderEvents();search.focus();break;
      }
      case 'mark-all':state.unread.clear();renderCounts();renderEvents();break;
      case 'check-results':state.showingChecks=true;renderChecks();break;
      case 'check-back':state.showingChecks=false;scroll.scrollTop=0;renderChecks();break;
      case 'copy':{
        const epoch=generation,text=[...state.checks.values()].map(r=>[r.name,r.ok?'정상':'오류',r.ms+'ms',r.detail].join(' · ')).join('\n');
        if(!navigator.clipboard?.writeText){note('nxAdminCheckNote','복사 기능을 사용할 수 없습니다.');break;}
        navigator.clipboard.writeText(text).catch(()=>{if(active(epoch))note('nxAdminCheckNote','복사 실패');});
        break;
      }
      case 'reset-feed':
        if(!polling){
          state.events=[];state.cursor=null;state.summaryAt=null;state.feedAt=0;state.watchOffset=0;state.unread.clear();state.openedEvent=null;renderCounts();renderEvents();void refresh(false);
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
    else emergencyResult('비상 인증키를 입력해 주세요.','error');
  });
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
  for(const title of dialog.querySelectorAll('[data-test-icon]'))title.prepend(icon(eventIcons[title.dataset.testIcon]||'key'));
  get('nxAskBrowserPermission').addEventListener('click',()=>void askBrowserPermission());
  get('nxPreviewVoice').addEventListener('click',()=>note('nxBrowserVoiceNote',speak('넥서스 관리자 음성 안내입니다.')));
  renderDelivery();
  bindModeration();
  window.NexusAdmin={logout,open};
  logout();
})();
