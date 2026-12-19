/* NEXUS ADMIN. Credentials and event contents live in this dialog session. */
(() => {
  'use strict';
  if (window.NexusAdmin) return;
  const idleMs = 5 * 60 * 1000; let consoleGrant;
  const get = id => document.getElementById(id), dialog = get('adminDialog'), form = get('adminLogin'), panel = get('adminPanel');
  const tabs = Array.from(dialog.querySelectorAll('[data-admin-tab]')), panes = dialog.querySelectorAll('[data-admin-pane]');
  const authButtons = dialog.querySelectorAll('[data-admin-action="logout"],[data-admin-action="status"],#nxAdminBarStatus,#quickSettings'), refreshButtons = dialog.querySelectorAll('[data-admin-action="status"]');
  const scroll = panel.querySelector('.nx-admin-scroll');
  const countFields = dialog.querySelectorAll('[data-admin-count]'), badges = dialog.querySelectorAll('[data-admin-badge]');
  const lockedControls = dialog.querySelectorAll('button[data-admin-check],button[data-admin-test],button[data-admin-action="emergency"]');
  const eventKinds = {review:'해제 요청',record:'기록 등록',deletion:'삭제 요청',feedback:'건의사항',outage:'시스템 장애',recovery:'시스템 복구',error:'시스템 오류','restriction-add':'제한 등록','restriction-release':'제한 해제','restriction-auto':'자동 제한'};
  const deletionLabels = {direct:'관리자 직접 삭제',pending:'승인 대기',approve:'승인 완료',reject:'반려',cancel:'취소',unknown:'처리 상태 알 수 없음'};
  const serviceIcons = {"Worker":"server","D1":"database","Blizzard":"globe","Discord":"feedback","Cron":"clock","비상 인증":"key","설정":"settings","FCM":"bell","전송 대기열":"inbox","관리자 세션":"lock","예약 작업":"clock","관리 API":"server","GRID 인증":"key","GRID 진단":"inbox","기기 알림":"bell","ADMIN 업데이트":"server"};
  const eventIcons = {review:'unlock',"record":"record","deletion":"deletion","feedback":"feedback","outage":"outage","recovery":"recovery","error":"error","restriction-add":"lock","restriction-release":"unlock","restriction-auto":"shield","restriction":"lock","system":"activity"};
  const systemKinds = new Set(["error","outage","recovery"]), restrictionKinds=new Set(["restriction-add","restriction-release","restriction-auto"]);
  const glyphPaths = {
    "dashboard": "M3 6L6 3H10V12H3Z M14 3H21V8H14Z M3 16H10V21H3Z M14 12H21V18L18 21H14Z",
    "players": "M6 5L9 3L12 5V9L9 11L6 9Z M2 20V17L6 14H12L16 17V20Z M16 4L19 6V9L16 11 M18 14L22 17V20H20",
    "shield": "M3 6L12 2L21 6V13L18 18L12 22L6 18L3 13Z M8 12L11 15L16 9",
    "close": "M5 5L19 19 M19 5L5 19",
    "lock": "M5 10H19L21 12V19L19 21H5L3 19V12Z M7 10V6L10 3H14L17 6V10 M12 14V17",
    "unlock": "M5 10H19L21 12V19L19 21H5L3 19V12Z M7 10V6L10 3H14L17 6 M12 14V17",
    "arrow": "M3 12H21 M14 5L21 12L14 19",
    "back": "M21 12H3 M10 5L3 12L10 19",
    "spinner": "M12 3A9 9 0 1 1 3 12 M4 8L6 6",
    "previous": "M15 5L8 12L15 19",
    "next": "M9 5L16 12L9 19",
    "first": "M6 5V19 M18 5L11 12L18 19",
    "last": "M18 5V19 M6 5L13 12L6 19",
    "sort-desc": "M6 3V20L2 16 M6 20L10 16 M11 5H22 M13 10H20 M15 15H18",
    "sort-asc": "M6 21V4L2 8 M6 4L10 8 M11 19H22 M13 14H20 M15 9H18",
    "list": "M3 5H5 M3 12H5 M3 19H5 M10 5H21 M10 12H19 M10 19H21",
    "inbox": "M2 13L6 5H18L22 13V18L20 20H4L2 18Z M2 13H8L10 16H14L16 13H22",
    "chevron": "M5 9L12 16L19 9",
    "double-check": "M2 12L7 17L16 7 M12 16L14 18L23 8",
    "unread": "M10 4L6 7L5 14L3 17H21L19 14L18 12 M10 21H14 M18 3L21 6L18 9L15 6Z",
    "sync": "M3 10L5 6L10 3H14L20 7 M20 2V7H15 M21 14L19 18L14 21H10L4 17 M4 22V17H9",
    "activity": "M2 12H6L10 4L14 20L18 12H22",
    "check": "M3 12L9 18L21 6",
    "bell": "M12 2V4 M5 14L6 8L10 4H14L18 8L19 14L21 17H3Z M10 21H14",
    "clock": "M12 2L20 7V17L12 22L4 17V7Z M12 7V12L16 14",
    "database": "M2 7L12 2L22 7L12 12Z M2 12L12 17L22 12 M2 17L12 22L22 17",
    "deletion": "M3 6H21 M9 6V3H15V6 M5 6L6 19L8 21H16L18 19L19 6 M10 10V16 M14 10V16",
    "error": "M10 3H14L22 18L20 21H4L2 18Z M12 9V13 M12 16.5V17",
    "feedback": "M3 6L6 3H21V15L18 18H11L5 22V18H3Z M8 8H16 M8 12H13",
    "globe": "M12 2A10 10 0 1 1 11.99 2Z M12 2Q3 12 12 22Q21 12 12 2 M2 12H22",
    "key": "M3 12V6L7 3H12L15 6V11L12 14H9Z M13 13L21 21 M18 18L21 15 M8 8H9",
    "outage": "M13 2L4 14H11L10 22L20 9H13Z",
    "file-text": "M4 3H14L20 9V21H4Z M14 3V9H20 M8 13H16 M8 17H13",
    "record": "M6 3H18V10L15 14H9L6 10Z M6 5H2L3 9L6 10 M18 5H22L21 9L18 10 M12 14V20 M7 21H17",
    "recovery": "M4 7L12 2L20 7V17L12 22L4 17Z M8 12L11 15L16 9",
    "server": "M3 5L5 3H21V10H3Z M3 14H21V19L19 21H3Z M7 6.5H9 M7 17.5H9",
    "settings": "M3 7H6 M12 7H21 M6 7L9 4L12 7L9 10Z M3 17H12 M18 17H21 M12 17L15 14L18 17L15 20Z",
    "logout": "M10 3H5L3 5V19L5 21H10 M9 12H22 M17 7L22 12L17 17",
    "pencil": "M3 21L4 15L17 2L22 7L9 20Z M14 5L19 10",
    "copy": "M8 10L10 8H21V19L19 21H8Z M3 16V5L5 3H16",
    "search": "M10 3A7 7 0 1 1 9.99 3Z M15 15L21 21",
    "send": "M2 10L22 2L14 22L11 13Z M11 13L22 2",
    "power": "M12 2V11 M6 5A9 9 0 1 0 18 5",
    "sound": "M3 9H7L13 4V20L7 15H3Z M17 9Q20 12 17 15 M20 6Q25 12 20 18",
    "sound-off": "M3 9H7L13 4V20L7 15H3Z M17 9L22 15 M22 9L17 15",
    "minus": "M4 12H20",
    "login": "M14 3H19L21 5V19L19 21H14 M2 12H15 M10 7L15 12L10 17",
    "pc": "M2 5L4 3H22V15L20 17H2Z M12 17V21 M7 21H17",
    "tablet": "M4 5L6 3H20V19L18 21H4Z M11 17H13",
    "phone": "M6 4L8 2H18V20L16 22H6Z M11 18H13",
    "code": "M7 6L1 12L7 18 M17 6L23 12L17 18 M14 3L10 21",
    "cloud": "M7 19A5 5 0 0 1 6 9A7 7 0 0 1 19 10A4.5 4.5 0 0 1 18 19Z",
    "rotate": "M20 9A9 9 0 1 0 20 16 M15 9H21V3",
    "unitboard": "M12 2L21 7V17L12 22L3 17V7Z M3 7L12 12L21 7 M12 12V22",
    "checklist": "M3 6L5 8L9 3 M3 17L5 19L9 14 M13 6H21 M13 17H21",
    "builder": "M3 19V13L13 3L21 11L11 21H5Z M10 6L18 14 M4 14L10 20 M15 8L20 3",
    "refresh": "M3 10L5 6L10 3H14L20 7 M20 2V7H15 M21 14L19 18L14 21H10L4 17 M4 22V17H9",
    "confirm": "M3 12L9 18L21 6"
  };
  const services = ['Worker','D1','Blizzard','Discord','Cron','비상 인증','설정','FCM','전송 대기열','관리자 세션','예약 작업','관리 API','GRID 인증','GRID 진단','기기 알림','ADMIN 업데이트'];
  const serviceStates = {ok:'정상',warn:'확인 필요',error:'오류',unknown:'미점검',waiting:'점검 대기',stale:'갱신 필요'};
  const dateFormat = new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'2-digit',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
  const tokenPattern = /^\d{13}\.[a-f0-9]{32}\.[a-f0-9]{64}$/;
  const summaryIntervalMs = 60 * 1000;
  const fmt = new Intl.NumberFormat('ko-KR');
  const idPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
  let authToken = '', generation = 0, expires = 0, idle = 0, lastActivity = 0, expiryTimer, pollTimer, busy = false, polling = false;
  let pendingPush=null, pushSerial=0;
  let systemSection='checks';
  const moderationTabs=['records','restrictions'];
  const moderationViews={records:['nxRecordRows','nxRecordNote','nxMoreRecords'],restrictions:['nxRestrictionRows','nxRestrictionNote','nxMoreRestrictions']};
  const alertDay=(time=Date.now())=>Math.floor((time+32400000)/86400000)*86400000-32400000;
  let tab, state = initialState();
  const pollIntervalMs = 30_000;

  let viewRevision=0,eventRevision=0;
  let refreshQueued=false,forceQueued=false;
  function initialState() {
    return {stream:'all',counts:null,summaryAt:null,feedAt:0,statuses:[],statusAt:0,cursor:null,checks:new Map(),
      management:'records',pendingOnly:false,recordTarget:null,recordConfirm:null,emergencyPanel:false,lists:{},listCache:new Map(),feedbackFocus:null,historyRemoval:null,showingChecks:false,activeCheck:false,recent:[],openedEvent:null,moderationEvent:null,alertDay:alertDay(),moderation:moderationState()};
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
    svg.setAttribute('class','nx-admin-icon');svg.dataset.nexusIcon=name;
    svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',glyphPaths[name]||glyphPaths.bell);
    path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','1.9');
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
  for(const control of dialog.querySelectorAll('[data-symbol]')){
    const label=control.matches('.indicators button')?control.querySelector('span'):control;
    label.prepend(icon(control.dataset.symbol));
  }
  const toastTimers=new Map();
  function note(id,text = '',status='') {
    const el=get(id);if(!el)return;
    clearTimeout(toastTimers.get(id));toastTimers.delete(id);
    const floating=el.classList.contains('nx-admin-note')&&!['nxAdminStatusNote','nxAdminFeedNote','nxAdminCheckNote'].includes(id);
    el.textContent=text;
    if(status)el.dataset.state=status;else delete el.dataset.state;
    if(floating&&text){
      for(const other of dialog.querySelectorAll('.nx-admin-toast'))if(other!==el){other.hidden=true;clearTimeout(toastTimers.get(other.id));}
      if(!el.classList.contains('nx-admin-toast')){el.classList.add('nx-admin-toast');dialog.append(el);}
      const close=button('',()=>{el.hidden=true;clearTimeout(toastTimers.get(id));},'nx-admin-toast-close');close.setAttribute('aria-label','알림 닫기');close.append(icon('close'));el.append(close);
    }
    el.hidden=!text;
    if(text&&floating&&(id==='nxAdminTestNote'||id==='nxNativeTestNote'||id==='nxSampleNote')&&status!=='pending'){
      toastTimers.set(id,setTimeout(()=>{el.hidden=true;toastTimers.delete(id);},status==='ok'?3500:6500));
    }else if(text&&floating&&status!=='error'&&status!=='pending')toastTimers.set(id,setTimeout(()=>{el.hidden=true;},status==='ok'?(text.includes('복사')?2000:3000):5000));
  }
  async function copyText(text,id,message){
    const epoch=generation,view=viewRevision;
    try{if(window.NexusNative)await window.NexusNative.copy(text);else await navigator.clipboard.writeText(text);if(active(epoch)&&view===viewRevision){note(id,message,'ok');return true;}return false;}
    catch{if(active(epoch)&&view===viewRevision)note(id,'복사 실패','error');return false;}
  }
  function emptyMessage(text) {
    const el=element('div',undefined,'nx-admin-empty');
    el.append(icon(text==='조회 중…'?'spinner':'inbox'),element('p',text));
    return el;
  }
  function statusText(state) {
    const el=element('span',serviceStates[state] || serviceStates.unknown,'nx-admin-service-state');
    el.dataset.state=state;
    return el;
  }
  function formatDate(value,seconds=false) {
    if(value===null||value===undefined||value==='')return '—';
    const date=new Date(value);
    if(!Number.isFinite(+date))return '—';
    const parts=Object.fromEntries(dateFormat.formatToParts(date).map(({type,value})=>[type,value]));
    return `${parts.year}.${parts.month}.${parts.day} ${parts.hour}:${parts.minute}${seconds===true?':'+parts.second:''}`;
  }
  function discordSummary(item){
    if(item.name!=='Discord')return '';
    const parts=detailText(item.detail).split(/ \/ | · /);
    return parts.length>1&&parts.every(part=>/: ?정상$/.test(part))?'알림 채널 '+parts.length+'개 정상':'';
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
      const author=divider<0?'':heading.slice(0,divider);
      const handle=event.feedbackHandle==='TEMP'?'임시 인증':event.feedbackHandle||'기록 없음';
      const actualTitle=event.subject??title,actualAuthor=event.player??author,actualBody=event.content??body;
      const detail=[actualAuthor?'작성자 '+actualAuthor:'',event.feedbackHandle?'핸들 '+handle:'',actualBody].filter(Boolean).join('\n\n');
      const diagnostic=event.category==='grid'||actualTitle.startsWith('GRID 진단 · ');
      return {title:actualTitle,author:actualAuthor,handle,body:actualBody,detail,diagnostic};
    }
    if(event.kind==='error'&&!original.startsWith('시스템 주의 · ')){
      const [heading,...lines]=original.split('\n'),divider=heading.lastIndexOf(' · ');
      if(divider>=0){const type=heading.slice(divider+3);return {title:heading.slice(0,divider)||'시스템 오류',detail:lines.length?(lines.some(line=>line.startsWith('오류 유형:'))?lines.join('\n'):[type,...lines].join('\n')):[type,'상세 원인 미수집'].join('\n')};}
    }
    if(systemKinds.has(event.kind)){
      const [heading,...lines]=original.split('\n'),detail=lines.join('\n').trim();
      if(heading&&detail)return {title:heading,detail};
    }
    if(event.kind==='deletion'&&original.endsWith(' · 삭제 요청 접수'))return {title:original.slice(0,-' · 삭제 요청 접수'.length),detail:''};
    return {title:original,detail:systemKinds.has(event.kind)?'상세 원인 미수집':''};
  }
  function eventCanExpand(event) {
    return Boolean(event.id)&&(event.kind==='feedback'||systemKinds.has(event.kind)||restrictionKinds.has(event.kind));
  }
  function loginNotice(text='') {
    get('nxAdminLoginError').hidden=!text;
    get('adminLoginStatus').textContent=text;
  }
  function emergencyResult(message='검사 결과 —',result='unknown') {
    const output=get('nxAdminEmergencyNote');
    output.value=message;
    output.dataset.state=result;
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
    if(authToken&&dialog.open&&!document.hidden)pollTimer=setTimeout(()=>void refresh(false),pollIntervalMs);
  }
  function setBusy(value) {
    busy=value;
    for(const control of lockedControls) control.disabled=value;syncTestSupport();
    const submit=form.querySelector('button'),loading=value&&!authToken;
    submit.disabled=value||!form.elements.password.value;
    submit.classList.toggle('is-loading',loading);
    submit.setAttribute('aria-busy',String(loading));
    submit.replaceChildren(icon(loading?'spinner':'arrow'),element('span',loading?'확인 중':'로그인'));
  }
  function revokeSession(current) {
    if(current)void fetch(window.NexusPlayer.API_URL+'/admin/web-session/revoke',{method:'POST',headers:{Authorization:'Bearer '+current},cache:'no-store',keepalive:true}).catch(()=>{});
  }
  function logout(expired=false) {
    dialog.querySelector('.actionDialog[open]')?.close();
    drafts.clear();
    const current=authToken;
    authToken=''; expires=idle=lastActivity=0; generation++; polling=false;refreshQueued=forceQueued=false;systemSection='checks';
    revokeSession(current);
    clearTimeout(expiryTimer); clearTimeout(pollTimer);
    filterTests('all');
    get('nxStoragePage').replaceChildren();state=initialState();state.issuesOnly=issueDefault.checked;filterTests(groupDefault.value);form.reset();
    dialog.querySelector('#nxAdminEmergencyForm').reset();
    for(const id of ['nxAdminStatusNote','nxAdminFeedNote','nxAdminCheckNote','nxAdminTestNote','nxAdminEventNote','nxRecordNote','nxRestrictionNote']) note(id);
    loginNotice(expired?'관리자 인증이 만료되었습니다. 다시 로그인해 주세요.':'');
    emergencyResult();
    for(const control of refreshButtons)control.disabled=false;
    clearTimeout(searchTimer);setBusy(false); selectTab('events'); get('nxAdminClearConfirm')?.remove();renderCounts();renderEvents();renderDashboard(); renderChecks(); renderEmergency(); resetModeration(); renderManagement(); updateAuth();
  }
  async function api(path,body,auth=true) {
    const current=token(),epoch=generation;
    if(auth&&!current) throw Error('관리자 인증이 필요합니다.');
    const response=await fetch(window.NexusPlayer.API_URL+'/admin/'+path,{
      method:body===undefined?'GET':'POST',headers:{Accept:'application/json',...(auth?{Authorization:'Bearer '+current}:{}),
        ...(body===undefined?{}:{'Content-Type':'application/json'})},
      body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(35000)
    });
    const data=await response.json().catch(()=>null);
    if(response.status===401&&auth&&epoch===generation) logout(true);
    if(!response.ok||!data) {
      const error=Error(data?.error || '서버 응답 오류');
      error.status=response.status;error.code=data?.code;
      if(data?.code==='ip_restricted')window.NexusPlayer.restrictionResponse(data);
      throw error;
    }
    if(auth&&epoch===generation&&body!==undefined&&/^(?:records\/[^/]+\/remove|feedback\/[^/]+\/remove|deletions\/[^/]+\/(?:approve|reject)|restrictions(?:\/[^/]+\/(?:release|remove))?|ip-restrictions(?:\/[^/]+\/release)?|auto-restrictions\/[^/]+\/release|history\/[^/]+\/remove)$/.test(path))invalidateLists();
    return data;
  }
  // Console views and status
  function selectTab(value,focus=false) {
    if(tab!==value)dialog.querySelector('.actionDialog[open]')?.close();
    closeKindMenu(); hideTooltip();clearTimeout(searchTimer);dialog.removeAttribute('aria-busy');
    for(const menu of dialog.querySelectorAll('.moreTools[open]'))menu.open=false;
    if(tab!==value && tab==='restrictions' && state.moderation.focus.restrictions?.inline && !state.moderation.busy)
      state.moderation.focus.restrictions=null;
    if(tab!==value){get('nxStorageSheet')?.remove();if(resultsSheet.open)closeCheck();state.recordConfirm=null;state.moderation.ipConfirm='';state.feedbackConfirm=null;get('nxAdminClearConfirm')?.remove();viewRevision++;for(const id of ['nxAdminEventNote','nxRecordNote','nxRestrictionNote','nxAdminCheckNote','nxAdminTestNote'])note(id);state.recordConfirm=null;state.moderation.removeConfirm=null;state.emergencyPanel=false;if(!state.historyRemoval?.committing)state.historyRemoval=null;}
    tab=value;
    for(const button of tabs) {
      const selected=button.dataset.adminTab===value;
      button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;
      if(selected&&focus) button.focus();
    }
    for(const pane of panes) pane.hidden=pane.dataset.adminPane!==value;
    scroll.scrollTop=0;renderPageHead();
  }
  function renderPageHead(){
    const view=tab==='checks'?systemSection:tab;
    const heading=get('nxAdminPageTitle');
    const title={dashboard:'운영 현황',records:'기록 관리',restrictions:'이용 제한',checks:'시스템 점검',storage:'서버 데이터 관리',settings:'환경설정',auth:'비상 인증',tests:'알림 테스트'}[view]||'';
    let subtitle='';
    if(view==='restrictions'){
      const count=state.counts?.restricted;
      subtitle='제한 중 '+(Number.isFinite(count)?fmt.format(count):'—');
    }else if(view==='records'){
      const count=state.pendingOnly?state.counts?.pending:state.counts?.total;
      if(Number.isFinite(count))subtitle=(state.pendingOnly?'승인 대기 ':'전체 ')+fmt.format(count)+'건';
    }
    const prefs=view==='settings';
    heading.parentElement.hidden=view==='events';
    get('adminPanel').dataset.section=view;

    get('quickSettings').setAttribute('aria-pressed',String(prefs));
    get('settingsTitle').hidden=!prefs;
    get('nxAdminTabChecks').setAttribute('aria-selected',String(view==='checks'||view==='tests'||view==='storage'));
    get('nxAdminChecks').setAttribute('aria-labelledby',prefs?'settingsTitle':'nxAdminTabChecks');
    if(heading.textContent!==title)heading.textContent=title;
    const sub=get('nxAdminPageSub');
    if(sub.textContent!==subtitle)sub.textContent=subtitle;
  }
  function openTab(value,focus=false) {
    if(state.moderation.reading){
      state.moderation.nextView=()=>openTab(value,focus);
      dialog.setAttribute('aria-busy','true');return;
    }

    if(busy||state.moderation.busy||state.feedbackFocus?.busy)return;
    if(tab===value&&value!=='checks'){if(!stepBack())scroll.scrollTop=0;return;}
    selectTab(value,focus);
    if(value==='events')openAlertFilter('all',false);
    if(value==='records')selectManagement('records');
    if(value==='restrictions')void loadModeration(value);
    if(value==='checks'){systemSection='checks';renderChecks();renderPageHead();}
  }
  function revealInbox(){
    if(tab==='events')get('nxAdminHistoryPane').scrollIntoView({block:'start'});
  }
  function openAlertFilter(category='all',reveal=true,keepPosition=false) {
    if(busy||state.feedbackFocus?.busy||state.moderation.busy)return;
    if(tab!=='events')selectTab('events',true);
    get('nxAdminClearConfirm')?.remove();note('nxAdminEventNote');
    const inbox=get('nxAdminHistoryPane');
    // Keep the visible part of the inbox available when a shorter stream replaces it.
    const top=inbox.getBoundingClientRect().top-scroll.getBoundingClientRect().top;
    inbox.style.minHeight=keepPosition&&scroll.scrollTop>0?Math.max(0,scroll.clientHeight-top)+'px':'';
    setStream(category);
    void loadEvents(1).then(()=>{if(reveal&&state.stream===category)revealInbox();});
  }
  function setStream(category){
    state.feedbackConfirm=null;
    if(state.stream===category)return;
    state.stream=category;state.reviewOpen=null;state.openedEvent=null;state.moderationEvent=null;
    const data=listState('events');data.serial++;
    Object.assign(data,{page:1,displayPage:1,rows:[],total:0,loaded:false,loading:false});
    get('nxAdminClearConfirm')?.remove();
  }
  function feedNotice(message='') {
    const display=message&&state.feedAt?message+' · 마지막 확인 '+formatDate(state.feedAt):message;
    note('nxAdminFeedNote',display);
  }
  function renderPlayerCounts(){
    const data=state.lists['player-visits'],useSummary=state.summaryAt!==null&&state.summaryAt>=(data?.countsAt||0);
    const all=(useSummary?state.counts?.players30:data?.players30)??state.counts?.players30;
    let today=(useSummary?state.counts?.playersToday:data?.playersToday)??state.counts?.playersToday;
    const at=(useSummary?state.summaryAt:data?.countsAt)||state.summaryAt;
    if(at&&Math.floor((at+32400000)/86400000)!==Math.floor((Date.now()+32400000)/86400000))today=Number.isFinite(today)?0:today;
    const shared=data?.playersShared??state.counts?.playersShared;get('nxPlayerCountShared').textContent=Number.isFinite(shared)?fmt.format(shared):'—';
    get('nxPlayerCountAll').textContent=Number.isFinite(all)?fmt.format(all):'—';get('nxPlayerCountToday').textContent=Number.isFinite(today)?fmt.format(today):'—';
  }
  function renderCounts() {
    const values=state.counts;
    const stale=state.summaryAt!==null&&Math.floor((state.summaryAt+32400000)/86400000)!==Math.floor((Date.now()+32400000)/86400000);
    for(const el of countFields) {
      const key=el.dataset.adminCount;
      const value=stale&&key==='playersToday'?0:values?.[key];
      const valid=Number.isFinite(value);
      const text=valid?fmt.format(value):'—';
      const empty=String(!valid||value===0);
      if(el.textContent!==text)el.textContent=text;
      if(el.dataset.empty!==empty)el.dataset.empty=empty;
    }
    for(const badge of badges){
      const value=values?.[badge.dataset.adminBadge];
      const hidden=!Number.isFinite(value)||value===0;
      const text=hidden?'':value>99?'99+':fmt.format(value);
      if(badge.hidden!==hidden)badge.hidden=hidden;
      if(badge.textContent!==text)badge.textContent=text;
    }
    renderPlayerCounts();renderPageHead();
  }
  function renderDashboard() {

    const statuses=services.map(name=>state.statuses.find(item=>item.name===name)||{name,state:'unknown',detail:'미점검'});
    const fresh=state.statusAt&&Date.now()-state.statusAt<600000;
    const problems=statuses.filter(item=>item.state==='error'||item.state==='warn'||(state.statusAt&&!['ok','unknown'].includes(item.state)));
    const health=statuses.some(s=>s.state==='error')?'error':statuses.some(s=>s.state==='warn')?'warn':statuses.some(s=>s.state==='unknown')?'unknown':!fresh?'stale':statuses.some(s=>s.state==='waiting')?'waiting':'ok';
    const overall={ok:'',error:'시스템 오류',warn:'시스템 확인 필요',unknown:'미점검 항목 있음',waiting:'점검 대기',stale:'갱신 필요'}[health];
    const bar=get('nxAdminBarStatus');bar.dataset.state=health;bar.textContent=overall||'시스템 정상';
    get('nxOverviewTime').textContent=state.statusAt?formatDate(state.statusAt).slice(-5)+' 기준':'';
    const health6=get('nxAdminMetricHealth'),caption=get('nxAdminMetricHealthTime');
    const count=health==='unknown'?statuses.filter(item=>item.state==='unknown').length:problems.length||statuses.length;
    caption.textContent=fmt.format(count)+'개 항목';
    health6.textContent=serviceStates[health];health6.dataset.state=health;health6.parentElement.dataset.tone={ok:'green',warn:'gold',error:'red'}[health]||'';
  }
  function openRestrictionList(mode){
    const current=state.moderation;
    if(current.busy||busy||state.feedbackFocus?.busy)return;
    const key=mode==='players'?'player-visits':'restrictions';
    Object.assign(listState(key),{q:'',page:1,filter:'all',category:'all',rows:[],loaded:false,total:0});
    Object.assign(current,{playerScope:'all',ipPage:1,playerDetail:null,removeConfirm:null});
    get('nxRestrictionSearch').elements.q.value='';
    selectTab('restrictions',true);selectRestrictionTab(mode);
  }
  function openPlayers(){openRestrictionList('players');}
  // Common server list controls and overlay.
  const listSize=20, listCacheMs=15000, listCacheLimit=24;
  const categoryOptions=[['all','전체 분류'],['solo-normal','개인전'],['solo-honor','명예'],['coop','협동전'],['tower','도전의 탑'],['coral','코랄'],['aiur','아이어'],['xerus','제루스']];
  const kindMenu=get('nxAdminKindOptions'),tooltip=get('nxAdminTooltip');
  let menuAnchor=null,searchTimer;
  function listState(key){return state.lists[key]??=( {page:1,size:['ip-players','player-visits'].includes(key)?10:listSize,q:'',filter:'all',sort:'desc',total:0,overallTotal:0,displayPage:1,rows:[],loading:false,loaded:false,serial:0} );}
  function listKey(view){return view==='restrictions'?({history:'restriction-history',register:'ip-players',players:'player-visits'}[state.moderation.mode]||'restrictions'):view;}
  function listOptions(key){
    if(key==='records')return categoryOptions;
    if(key==='restrictions')return [['all','전체 조건'],['active','제한 중'],['released','해제'],['expired','만료'],['review','임시'],['permanent','영구·무기한'],['temporary','기간 제한']];
    if(key==='restriction-history')return [['all','전체 분류'],['active','최근 제한 중'],['released','최근 해제'],['expired','최근 만료']];
    return [];
  }
  function invalidateLists(){state.listCache=new Map();}
  function invalidateList(key){for(const [id] of state.listCache)if(id.startsWith(key+'?'))state.listCache.delete(id);}
  function cachedList(key,params,body,field){
    const cache=state.listCache,id=key+'?'+params+'|'+JSON.stringify(body??null),now=Date.now(),old=cache.get(id);
    if(old&&(old.pending||now-old.at<listCacheMs))return old.promise;
    const item={pending:true,at:now};cache.delete(id);cache.set(id,item);
    while(cache.size>listCacheLimit)cache.delete(cache.keys().next().value);
    item.promise=api('lists/'+key+'?'+params,body).then(result=>{
      if(!Array.isArray(result[field])||!Number.isSafeInteger(result.total)||result.total<0)throw Error('관리 목록 응답 형식 오류');
      item.pending=false;item.at=Date.now();return result;
    }).catch(error=>{if(cache.get(id)===item)cache.delete(id);throw error;});
    return item.promise;
  }
  async function fetchList(key,extra={},body){
    const data=listState(key),epoch=generation,serial=++data.serial;
    const field=['ip-players','player-visits'].includes(key)?'players':['restriction-history','restriction-entries'].includes(key)?'restrictions':key;
    const signature=JSON.stringify([data.size,data.q,data.filter,data.sort,extra,body??null]);
    if(data.signature!==signature){invalidateList(key);data.signature=signature;}
    for(;;){
      const page=data.page,cache=state.listCache;
      const params=new URLSearchParams({page,size:data.size,q:data.q,filter:data.filter,sort:data.sort,...extra});
      const started=Date.now(),result=await cachedList(key,params,body,field);
      let rows=result[field];

      if(!active(epoch)||serial!==data.serial)return false;
      if(cache!==state.listCache)continue;
      const last=Math.max(1,Math.ceil(result.total/data.size));
      if(page>last){data.page=last;continue;}
      Object.assign(data,{rows,total:result.total,overallTotal:result.overallTotal,outcomes:result.outcomes,playersToday:result.playersToday,players30:result.players30,playersShared:result.playersShared,countsAt:started,displayPage:page,loaded:true});
      for(const next of [page+1,page-1])if(!['ip-players','player-visits'].includes(key)&&next>=1&&next<=last){
        const adjacent=new URLSearchParams(params);adjacent.set('page',next);
        void cachedList(key,adjacent,body,field).catch(()=>{});
      }
      return true;
    }
  }
  function listHeader(root,layout,info,...labels){
    root.dataset.listLayout=layout;
    const header=element('div',undefined,'nx-admin-number-head'),right=element('div',undefined,'nx-admin-list-head-right');
    for(const label of labels)right.append(element('span',label));
    const left=Array.isArray(info)?element('div',undefined,'nx-admin-list-head-left'):element('span',info);
    if(Array.isArray(info))for(const label of info)left.append(element('span',label));
    header.append(left,right);root.append(header);
  }
  function renderPagination(root,data,load){
    root.replaceChildren();
    const count=Math.max(1,Math.ceil(data.total/data.size)),currentPage=data.displayPage;
    root.hidden=!data.loaded||count===1;
    if(root.hidden)return;
    const go=page=>{if(root.id!=='nxEventPages')scroll.scrollTop=0;load(page);};
    const bar=element('div',undefined,'nx-admin-page-buttons');
    const add=(title,glyph,page,disabled)=>{const control=moderationButton('',()=>go(page),'nx-admin-control nx-admin-page-arrow',disabled||data.loading);control.setAttribute('aria-label',title);control.dataset.adminTooltip=title;control.append(icon(glyph));bar.append(control);};
    add('첫 페이지','first',1,currentPage===1);add('이전 페이지','previous',currentPage-1,currentPage===1);
    const start=Math.max(1,Math.min(currentPage-2,count-4)),mobileStart=Math.max(1,Math.min(currentPage-1,count-2));
    for(let page=start;page<=Math.min(count,start+4);page++){
      const control=moderationButton(String(page),()=>go(page),'nx-admin-control nx-admin-page-number',data.loading||page===currentPage);
      if(page===currentPage)control.setAttribute('aria-current','page');if(page<mobileStart||page>mobileStart+2)control.dataset.mobileHidden='true';bar.append(control);
    }
    add('다음 페이지','next',currentPage+1,currentPage===count);add('마지막 페이지','last',count,currentPage===count);
    root.append(bar);
  }
  function renderListHeading(id,title){get(id).textContent=title;}
  function restrictionToggle(mode){
    for(const control of get('nxRestrictionHistoryToggle').querySelectorAll('[data-restriction-mode]')){
      control.setAttribute('aria-pressed',String(control.dataset.restrictionMode===mode));control.disabled=state.moderation.busy&&!state.moderation.reading;
    }
  }
  const historyViews={restrictions:['nxRestrictionHistoryToggle','nxRestrictionNote','nxRestrictionRows']};
  const feedbackLabels={category:{grid:'GRID 진단',unit:'유닛조합 관련',builder:'빌더 관련'}};
  function renderHistoryView(view){renderModeration(view);}
  function renderHistoryTools(view,enabled,disabled=false){
    const [toggleId,,rowsId]=historyViews[view],toggle=get(toggleId),toolbar=toggle.closest('.nx-admin-list-toolbar'),rows=get(rowsId),data=listState(listKey(view));
    let summary=rows.previousElementSibling,confirm=toolbar.nextElementSibling;
    if(!summary?.classList.contains('nx-admin-history-summary')){
      const control=moderationButton('이력 삭제',()=>void previewHistoryRemoval(view,{all:true},'전체 이력'),'nx-admin-control nx-admin-danger nx-admin-history-clear');control.prepend(icon('deletion'));
      summary=element('div',undefined,'nx-admin-history-summary');summary.append(element('span',undefined,'nx-admin-history-count'),control);rows.before(summary);
      confirm=decisionSheet('이력 삭제');confirm.classList.add('nx-admin-history-confirm');toolbar.after(confirm);
    }
    const count=summary.firstElementChild,control=summary.lastElementChild;count.replaceChildren();
    count.append('이력 ',element('b',fmt.format(data.total)),'건');
    const pending=state.historyRemoval,selected=enabled&&pending?.view===view&&pending.kind===listKey(view);
    const all=selected&&pending.scope.all;
    summary.hidden=!enabled;if(view==='restrictions')toggle.hidden=Boolean(all);control.hidden=Boolean(all);control.disabled=!enabled||disabled||Boolean(pending?.busy)||!data.loaded||!data.overallTotal;
    confirm.dataset.tone='';confirm.hidden=!selected;confirm.replaceChildren();if(!selected){if(confirm.open)confirm.close();return;}
    if(!confirm.open)confirm.showModal();
    const actions=element('div',undefined,'nx-admin-row-controls');
    confirm.append(element('h3','삭제 확인'));
    confirm.append(element('p',pending.label+' · '+(pending.count===null?'삭제 대상 확인 중…':fmt.format(pending.count)+'건 · 복구 불가'), 'nx-admin-danger nx-admin-delete-warning'));
    if(pending.scope.all)confirm.append(element('p','검색 조건과 관계없이 전체 이력을 삭제합니다.','nx-admin-muted'));
    if(view==='restrictions')confirm.append(element('p','활성 제한은 유지됩니다.','nx-admin-muted'));
    if(pending.error)confirm.append(element('p',pending.error,'nx-admin-danger'));else if(pending.count===0)confirm.append(element('p','삭제할 수 있는 이력이 없습니다.','nx-admin-muted'));
    actions.append(moderationButton('취소',()=>{state.historyRemoval=null;renderHistoryView(view);},undefined,pending.busy),moderationButton(pending.scope.all?'이력 삭제 확정':'삭제 확정',()=>void commitHistoryRemoval(pending),'nx-admin-control nx-admin-danger nx-admin-confirm-danger',pending.busy||!pending.count||Boolean(pending.error)));
    confirm.append(actions);
  }
  async function previewHistoryRemoval(view,scope,label){
    if(!token()||state.historyRemoval?.busy)return;
    const pending={view,kind:listKey(view),scope,label,count:null,busy:true,error:''},epoch=generation;
    state.historyRemoval=pending;renderHistoryView(view);
    const toolbar=get(historyViews[view][0]).closest('.nx-admin-list-toolbar');toolbar.nextElementSibling.scrollIntoView({block:'nearest'});
    try{const result=await api('history/'+pending.kind+'/preview',scope);if(!Number.isSafeInteger(result.count)||result.count<0)throw Error('삭제 대상 응답 오류');pending.count=result.count;}
    catch(error){pending.error=error.message;}
    finally{if(active(epoch)&&state.historyRemoval===pending){pending.busy=false;renderHistoryView(view);}}
  }
  async function commitHistoryRemoval(pending){
    if(!token()||state.historyRemoval!==pending||pending.busy||!pending.count||pending.error)return;
    const {view,kind,scope,count}=pending,epoch=generation;pending.busy=true;pending.committing=true;renderHistoryView(view);
    try{
      const result=await api('history/'+kind+'/remove',{...scope,expectedCount:count});if(!result.ok)throw Error('삭제 결과를 확인하지 못했습니다.');
      if(!active(epoch))return;state.historyRemoval=null;
      const notice=historyViews[view][1];note(notice);
      if(listKey(view)===kind)await loadView(view,listState(kind).page);
      if(active(epoch)){const output=get(notice),error=output.dataset.state==='error'?output.textContent:'';note(notice,result.message+(error?' 목록 갱신 실패: '+error:''),error?'warn':'ok');}
    }catch(error){if(active(epoch))pending.error=error.message;}
    finally{if(active(epoch)){pending.busy=false;pending.committing=false;renderHistoryView(view);}}
  }
  function renderSort(control,data){
    const label=data.sort==='desc'?'최신순':'오래된순';control.replaceChildren(icon(data.sort==='desc'?'sort-desc':'sort-asc'),element('span',label,'nx-admin-touch-label'));control.setAttribute('aria-label',label+' 정렬 전환');
  }
  function loadView(view,page=1,query){
    return loadModeration(view,page,query);
  }
  function bindListForm(view,id){
    const form=get(id),input=form.elements.q,submit=form.querySelector('[type=submit]');
    const filter=button('',()=>{const key=listKey(view),data=listState(key);openOptions(filter,listOptions(key),data.filter,value=>{data.filter=value;if(view==='records')state.recordTarget=null;else state.moderation.ipPage=1;clearTimeout(searchTimer);void loadView(view,1,input.value.trim());});},'nx-admin-control nx-admin-select');
    filter.setAttribute('aria-haspopup','listbox');filter.setAttribute('aria-controls','nxAdminKindOptions');filter.setAttribute('aria-expanded','false');filter.addEventListener('keydown',event=>{if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();filter.click();}});
    const sort=view==='restrictions'?null:button('',()=>{const data=listState(listKey(view));data.sort=data.sort==='desc'?'asc':'desc';void loadView(view,1);},'nx-admin-control nx-admin-sort');
    submit.className='nx-admin-control quickSubmit';
    submit.textContent='검색';
    const search=element('div',undefined,'nx-admin-search nx-admin-list-input');
    const clear=button('',()=>{saveDraft('search/'+listKey(view));input.value='';void loadView(view,1,'');input.focus();},'nx-admin-list-clear');clear.append(icon('close'));clear.setAttribute('aria-label','검색어 지우기');
    search.append(input,clear);form.prepend(filter,search);if(sort)submit.after(sort);form._listControls={filter,sort,clear};
    form.addEventListener('submit',event=>{event.preventDefault();clearTimeout(searchTimer);void loadView(view,1,input.value.trim());});
    input.addEventListener('input',()=>{saveDraft('search/'+listKey(view),input.value||undefined);clear.hidden=!input.value;clearTimeout(searchTimer);if(view==='restrictions'&&state.moderation.mode==='players')return;searchTimer=setTimeout(()=>{if(token()&&form.isConnected&&!form.closest('[hidden]'))void loadView(view,1,input.value.trim());},300);});
  }
  function renderListForm(view,id,data){
    const form=get(id),{filter,sort,clear}=form._listControls||{};if(!filter)return;
    const options=listOptions(listKey(view));filter.hidden=!options.length;
    filter.replaceChildren(element('span',options.find(([key])=>key===data.filter)?.[1]||'전체 분류'),icon('chevron'));
    filter.setAttribute('aria-label','분류 선택: '+filter.textContent);if(sort)renderSort(sort,data);
    if(view==='records'){filter.disabled=sort.disabled=state.moderation.busy;}
    clear.hidden=!form.elements.q.value;
  }
  function closeKindMenu(restore=false) {
    kindMenu.hidden=true;const anchor=menuAnchor;menuAnchor=null;anchor?.setAttribute('aria-expanded','false');
    if(restore&&anchor&&!anchor.hidden)anchor.focus();
  }
  function positionOverlay(overlay,anchor,preferAbove=false) {
    const a=anchor.getBoundingClientRect(),d=dialog.getBoundingClientRect();
    const below=a.bottom+5,aboveSpace=a.top-d.top-9,belowSpace=d.bottom-below-4;
    const useAbove=preferAbove&&aboveSpace>=overlay.offsetHeight||belowSpace<overlay.offsetHeight&&aboveSpace>belowSpace;
    if(overlay===kindMenu){
      overlay.style.maxHeight=Math.max(32,Math.min(280,useAbove?aboveSpace:belowSpace))+'px';
    }
    const w=overlay.offsetWidth,h=overlay.offsetHeight;
    const top=useAbove?Math.max(d.top+4,a.top-h-5):Math.max(d.top+4,Math.min(below,d.bottom-h-4));
    overlay.style.left=Math.max(d.left+4,Math.min(a.left,d.right-w-4))+'px';
    overlay.style.top=top+'px';
  }
  function openOptions(anchor,options,selected,onSelect){
    if(menuAnchor===anchor&&!kindMenu.hidden){closeKindMenu(true);return;}
    closeKindMenu();hideTooltip();menuAnchor=anchor;kindMenu.replaceChildren();kindMenu.style.maxHeight='';
    for(const [key,label] of options){
      const option=button('',()=>{closeKindMenu(true);onSelect(key);},'nx-admin-option');
      option.setAttribute('role','option');option.setAttribute('aria-selected',String(key===selected));
      if(eventIcons[key]){option.dataset.kind=key;option.append(icon(eventIcons[key]));}
      option.append(element('span',label));if(key===selected)option.append(icon('check'));kindMenu.append(option);
    }
    kindMenu.hidden=false;anchor.setAttribute('aria-expanded','true');positionOverlay(kindMenu,anchor);
    const item=kindMenu.querySelector('[aria-selected=true]')||kindMenu.firstElementChild;item?.focus({preventScroll:true});
    if(item)kindMenu.scrollTop=Math.max(0,item.offsetTop-kindMenu.clientHeight+item.offsetHeight+4);
  }
  // Alert Center.
  function hideTooltip(){tooltip.hidden=true;}
  function showTooltip(target){
    if(!target?.dataset.adminTooltip||!kindMenu.hidden)return;
    tooltip.textContent=target.dataset.adminTooltip;tooltip.hidden=false;positionOverlay(tooltip,target,true);
  }
  const linkedKinds=new Set(['record','deletion']);
  function diagnosticReport(text){
    const report=element('div',undefined,'nx-admin-diagnostic-report');
    for(const line of detailText(text).split('\n')){if(!line.trim())continue;const at=line.indexOf(': ');
      if(at>0&&at<30){const row=element('div',undefined,'nx-admin-check-item');row.append(element('span',line.slice(0,at)),element('span',line.slice(at+2)));report.append(row);}else report.append(element('p',line));}
    return report;
  }
  async function primaryHandles(ip){
    const visits=await cachedList('player-visits',new URLSearchParams({q:ip,size:50}),undefined,'players').catch(()=>null);
    return new Set(visits?.players.filter(player=>player.ip===ip).map(player=>player.handle));
  }
  function displayReason(reason,members){
    const lines=(reason||'').trim().split(/\r?\n/);
    while(lines.length>2&&members.some(m=>m.handle===lines.at(-1).trim()&&m.player===lines.at(-2).trim()))lines.length-=2;
    return lines.join('\n').trim()||reason||'입력 없음';
  }
  function renderModerationEvent(event,when){
    const root=element('section',undefined,'nx-admin-moderation-event nx-admin-alert-overview');
    let current=state.moderationEvent;
    const redraw=()=>{if(tab==='events'&&state.openedEvent===event.id&&state.moderationEvent===current)renderEvents();};
    const fetchDetail=async()=>{
      const epoch=generation;current.loading=true;current.error=null;
      try{
        const result=await api('events/'+event.id);
        if(!active(epoch)||state.moderationEvent!==current)return;
        const data=result.moderation||{targets:[]};
        if(data.ip&&data.targets.length){
          const primary=await primaryHandles(data.ip);
          for(const peer of data.targets)peer.primaryIp=primary.has(peer.handle);
        }
        current.data=data;
      }catch(error){if(active(epoch)&&state.moderationEvent===current)current.error=error.message;}
      finally{if(active(epoch)&&state.moderationEvent===current){current.loading=false;redraw();}}
    };
    if(!current||current.id!==event.id){current={id:event.id,loading:true};state.moderationEvent=current;void fetchDetail();}
    if(current.loading){root.append(emptyMessage('상세 조회 중…'));return root;}
    if(current.error){root.append(element('p',current.error,'nx-admin-note'),button('다시 조회',()=>{void fetchDetail();redraw();},'nx-admin-control'));return root;}
    const data=current.data||{targets:[]},target=data.targets[0];

    const overview=element('div',undefined,'nx-admin-alert-grid');
    const owner=data.targets.find(peer=>peer.primaryIp)||data.targets.find(peer=>peer.lastAt);
    const ip=element('div',undefined,'nx-admin-alert-ip');
    if(data.ip){
      ip.append(element('small',owner?.primaryIp?'대표 IP':owner?'사용 IP':'관련 IP'),element('strong',data.ip));
      if(data.ipBanned&&!owner?.restricted)ip.append(ipBadge('IP 제한 중','red'));

      if(!owner)overview.append(ip);
    }
    const related=element('section',undefined,'nx-admin-alert-targets');
    if(data.targets.length){
      related.append(element('h4','플레이어'));
      const labels={visit:'방문',auth:'인증',record:'기록 등록',feedback:'건의사항',deletion:'삭제 요청'};
      for(const [index,peer] of data.targets.entries()){

        const row=element('div',undefined,'nx-admin-alert-peer'),identity=element('span');
        identity.append(element('strong',peer.player||peer.handle));if(peer.player&&peer.player!==peer.handle)identity.append(element('small',peer.handle));
        if(event.actionNumber&&data.targets.length>1){
          identity.firstElementChild.append(element('span',index?'추가':'대표','playerRole'));
          if(index)row.classList.add('companion');
        }
        if(peer.restricted)identity.append(ipBadge(data.ipBanned&&peer===owner?'핸들·IP 제한 중':'핸들 제한 중','red'));
        row.append(identity);
        if(peer.lastAt){
          const recent=element('span',undefined,'nx-admin-alert-activity');
          recent.append(element('small',labels[peer.lastAction]||'최근 활동'),element('time',ipWhen(peer.lastAt)));row.append(recent);
        }
        if(data.ip&&peer===owner)row.append(ip);

        related.append(row);
      }
    }else related.append(emptyMessage('연결된 플레이어 기록 없음'));
    overview.append(related);root.append(overview);
    const footer=element('div',undefined,'nx-admin-alert-actions'),actions=element('div',undefined,'nx-admin-actions');

    if(data.reason){
      const note=element('span',undefined,'nx-admin-alert-reason');
      note.append(element('small',event.kind==='restriction-release'?'해제 사유':'등록 사유','nx-admin-muted'),element('small',displayReason(data.reason,data.targets),'nx-admin-reason-text'));
      footer.append(note);
    }
    if(target)actions.append(button('플레이어 조회',()=>{
      if(state.moderation.busy)return;
      selectTab('restrictions',true);Object.assign(state.moderation,{mode:'players',playerScope:'all',playerDetail:null,ipPage:1});
      state.moderation.focus.restrictions=null;get('nxRestrictionSearch').elements.q.value=data.ip||target.handle;
      void loadModeration('restrictions',1,data.ip||target.handle);
    },'nx-admin-control'));

    actions.append(button('이용 제한 조회',()=>{
      if(state.moderation.busy)return;
      selectTab('restrictions',true);Object.assign(state.moderation,{mode:'release',playerDetail:null,ipPage:1});
      Object.assign(listState('restrictions'),{filter:'all',category:'all'});state.moderation.focus.restrictions=null;const q=data.ip||target?.handle||'';
      get('nxRestrictionSearch').elements.q.value=q;void loadModeration('restrictions',1,q);
    },'nx-admin-control'));
    footer.append(actions);root.append(footer);return root;
  }
  function reviewDecision(row,reject){
    if(busy||state.moderation.busy||dialog.querySelector('.actionSheet[open]'))return;
    const sheet=decisionSheet(reject?'해제 요청 반려':'이용 제한 해제'),epoch=generation;
    sheet.classList.add('reviewDecision');
    const cancel=button('취소',()=>sheet.remove(),'nx-admin-control');
    const actions=element('div',undefined,'nx-admin-actions'),error=element('small','','reviewError');
    let reason='';
    const apply=button(reject?'반려':'해제',async()=>{
      if(!active(epoch)||apply.disabled)return;
      apply.disabled=cancel.disabled=true;error.textContent='';
      try{
        const result=await api('restrictions/'+row.id+(reject?'/reject':'/release'),{requestId:row.requestId,network:!!row.network,...(!reject?{reason}:{})});
        if(!active(epoch))return;
        if(!result?.ok)throw Error('처리 결과를 확인하지 못했습니다.');
        saveDraft('review/'+row.requestId);sheet.remove();eventRevision++;invalidateLists();state.summaryAt=null;
        state.reviews=null;state.reviewOpen=state.inlineRequest=null;renderEvents();
        if(tab==='restrictions')await loadModeration('restrictions');
        note(tab==='events'?'nxAdminEventNote':'nxRestrictionNote',reject?'요청을 반려했습니다.':result.message||'이용 제한을 해제했습니다.','ok');
        void refresh(true);
      }catch(e){if(active(epoch)){error.textContent=e.message;cancel.disabled=false;if(e.status===409)void refresh(true);else apply.disabled=false;}}
    },'nx-admin-control '+(reject?'nx-admin-danger':'nx-admin-success'));
    actions.append(cancel,apply);
    sheet.append(element('h3',reject?'해제 요청을 반려할까요?':'이용 제한을 해제할까요?'),targetIdentity(row),
      element('p',reject?'요청 삭제 · 제한 유지 · 재요청 가능':'요청과 반려 이력이 삭제됩니다.'));
    if(!reject&&row.keepIp)sheet.append(element('small','다른 제한으로 IP 차단 유지'));
    if(!reject)sheet.append(reasonField('해제 사유 (선택)','',value=>{reason=value;},apply,'review/'+row.requestId));
    sheet.append(error,actions);dialog.append(sheet);
  }
  function eventHeader(event,presentation,expandable,expanded,onClick){
      const entry=element('article',undefined,'nx-admin-event-entry'),row=button('',onClick,'nx-admin-event');
      row.dataset.eventId=event.id;row.dataset.kind=event.kind;
      if(linkedKinds.has(event.kind))row.dataset.link='true';
      if(expandable)row.setAttribute('aria-expanded',String(expanded));
      const warning=event.kind==='error'&&event.detail?.startsWith('시스템 주의 · ');
      const kind=warning?'시스템 주의':eventKinds[event.kind]||'운영 알림',prefix=kind+' · ';
      row.setAttribute('aria-label',kind+' · '+presentation.title);
      const glyph=element('span',undefined,'nx-admin-event-glyph');glyph.append(icon(eventIcons[event.kind]));
      const subject=presentation.title.startsWith(prefix)?presentation.title.slice(prefix.length):presentation.title;
      const content=element('span',undefined,'nx-admin-event-content'),title=element('strong',event.kind==='feedback'?(presentation.diagnostic?'GRID 진단 · '+(presentation.author||'플레이어 미기록'):state.stream==='feedback'?presentation.title:'건의사항 · '+(presentation.author||'작성자 미기록')):subject||kind,'nx-admin-event-description');
      const sub=element('small',(event.kind==='feedback'?(presentation.diagnostic?presentation.title.replace(/^GRID 진단 · /,''):(feedbackLabels.category[event.category]||'분류 미기록')):kind),'nx-admin-event-title');sub.dataset.kind=event.kind;
      if(state.stream!=='feedback'&&event.kind==='feedback'&&event.feedbackId&&event.createdAt<alertDay())sub.append(' · 처리 대기');
      if(['restriction-add','restriction-release'].includes(event.kind)&&event.detail&&(event.actionNumber||event.detail.includes('\n'))){
        const names=event.detail.split('\n').map(line=>line.split(' · ')[0]);
        title.textContent=(event.kind==='restriction-add'?'이용 제한 등록':'이용 제한 해제')+(event.actionNumber?' · #'+event.actionNumber:'');
        sub.textContent=names.join(', ');
        const counts=element('span',undefined,'actionScope');
        showTargetCounts(counts,names.length,String(event.actionNumber).startsWith('IP')&&event.kind==='restriction-add'?1:0);
        content.classList.add('restrictionSummary');content.append(title,sub,counts);

      }else content.append(title,sub);
      const priority=warning?'주의':event.kind==='error'?'시스템 오류':['outage','restriction-add','restriction-auto'].includes(event.kind)?'중요':['deletion'].includes(event.kind)?'주의':'';
      if(priority){
        title.prepend(element('span',priority,'priority'+(priority==='주의'?' caution':'')));
        row.setAttribute('aria-label',priority+' · '+row.getAttribute('aria-label'));
      }
      if(event.kind==='deletion'){const result=event.deletionState||'unknown',state_=element('span',deletionLabels[result],'nx-admin-deletion-state');state_.dataset.result=result;sub.append(state_);}
      const time=element('time',event.kind==='review'&&event.createdAt<alertDay()?formatDate(event.createdAt).slice(3):formatDate(event.createdAt).slice(-5));row.append(glyph,content,time);
      if(row.dataset.link)row.append(icon('next'));else if(expandable)row.append(icon('chevron'));entry.append(row);
      return {entry,row};
  }
  function renderReviewRows(root,data){
    if(!data?.rows.some(row=>row.requestId===state.reviewOpen))state.reviewOpen=null;
    for(const request of data?.rows||[]){
      const expanded=state.reviewOpen===request.requestId;
      const event={kind:'review',id:request.requestId,createdAt:request.submittedAt};
      const {entry,row}=eventHeader(event,{title:request.player||request.handle},true,expanded,()=>{
        state.reviewOpen=expanded?null:request.requestId;
        renderEvents();
        const current=root.querySelector('[data-event-id="'+request.requestId+'"]');
        current?.focus({preventScroll:true});
        if(!expanded)current?.parentElement.scrollIntoView({block:'nearest'});
      });
      row.querySelector('.nx-admin-event-title').textContent=request.handle+' · 검토 대기';
      if(expanded){
        const detail=element('div',undefined,'nx-admin-detail nx-admin-feedback-detail');
        const body=element('div',undefined,'nx-admin-feedback-body');
        body.append(element('small','요청 내용','nx-admin-muted'),element('p',request.content));
        const actions=element('div',undefined,'nx-admin-actions');
        actions.append(button('반려',()=>reviewDecision(request,true),'nx-admin-control nx-admin-danger'),
          button('이용 제한 조회',()=>locateReview(request),'nx-admin-control nx-admin-success'));
        detail.append(element('small','제한 사유','nx-admin-muted'),reasonPreview(request.reason,'제한 사유'));
        if(request.rejectedCount)detail.append(element('small','이전 반려 '+request.rejectedCount+'회','nx-admin-muted'));
        detail.append(body,actions);entry.append(detail);
      }
      root.append(entry);
    }
  }
  function requestPage(page){
    state.reviewPage=page;
    void refresh(false);
  }
  function reviewPages(root,data){
    renderPagination(root,{loaded:!!data,total:data?.total||0,size:10,displayPage:data?.page||1},requestPage);
  }
  function renderReviews(){
    const data=state.reviews,count=get('pendingReviewCount');
    count.hidden=!data?.total;count.textContent=data?.total>99?'99+':String(data?.total||0);
    if(!authToken)dialog.querySelector('.reviewDecision')?.remove();
  }
  function locateReview(request){
    if(state.moderation.busy)return;
    const q=request.network?request.ip:request.handle;
    state.inlineRequest=request.requestId;
    selectTab('restrictions',true);
    Object.assign(listState('restrictions'),{q,page:1,filter:'active',category:request.target||'handle'});
    Object.assign(state.moderation,{ipPage:1,playerDetail:null});
    invalidateLists();get('nxRestrictionSearch').elements.q.value=q;
    selectRestrictionTab('release');
  }
  function appendRequests(host,anchor,entry,current){
    const pending=entry.requests||[];
    if(!pending.length)return;
    const wrap=element('div',undefined,'requestName');
    anchor.before(wrap);wrap.append(anchor);
    const flag=button('해제 요청'+(pending.length>1?' '+pending.length:''),()=>{
      const open=panel.hidden;
      panel.hidden=!open;
      flag.setAttribute('aria-expanded',String(open));
      state.inlineRequest=open?pending[0].requestId:null;
    },'requestFlag');
    flag.append(icon('chevron'));wrap.append(flag);
    const panel=element('section',undefined,'inlineRequest');
    panel.hidden=!pending.some(r=>r.requestId===state.inlineRequest);
    flag.setAttribute('aria-expanded',String(!panel.hidden));
    for(const r of pending){
      const facts=element('dl');
      const field=(title,value)=>facts.append(element('dt',title),element('dd',value));
      if(entry.members?.length>1)field('요청자',(r.player||'')+' · '+r.handle);
      if(r.network)field('IP',r.ip);
      if(r.reason)facts.append(element('dt','제한 사유'),reasonPreview(r.reason,'제한 사유'));
      field('요청 시각',formatDate(r.submittedAt));
      field('요청 내용',r.content);
      if(r.rejectedCount)field('이전 반려',r.rejectedCount+'회');
      const tools=element('div',undefined,'nx-admin-actions');
      tools.append(moderationButton('요청 반려',()=>reviewDecision(r,true),'nx-admin-control nx-admin-danger',current.busy));
      panel.append(facts,tools);
    }
    host.append(panel);
    if(!panel.hidden&&!current.busy)requestAnimationFrame(()=>{if(panel.isConnected)panel.scrollIntoView({block:'nearest'});});
  }
  function renderEvents() {
    renderReviews();
    const data=listState('events'),root=get('nxAdminHistory');root.replaceChildren();
    const only=state.stream==='feedback';
    for(const b of dialog.querySelectorAll('[data-stream]'))b.setAttribute('aria-pressed',String(b.dataset.stream===state.stream));
    const reviewing=state.stream==='reviews';
    const clear=dialog.querySelector('[data-admin-action="clear-events"]');
    clear.hidden=state.stream!=='all';clear.disabled=!data.clearInfo?.count;
    if(reviewing){
      const pending=state.reviews;
      get('nxAdminTodayCount').textContent=pending?fmt.format(pending.total)+'건':'—';
      reviewPages(get('nxEventPages'),pending);
      if(pending?.total)renderReviewRows(root,pending);
      else root.append(emptyMessage(pending?'대기 중인 해제 요청이 없습니다.':'조회 중…'));
      return;
    }
    const rows=data.rows,count=data.total;
    get('nxAdminTodayCount').textContent=(only?'처리 대기 ':'')+(data.loaded?fmt.format(count)+'건':'—');
    renderPagination(get('nxEventPages'),data,page=>void loadEvents(page).then(revealInbox));
    if(!rows.length){root.append(emptyMessage(data.loading?'조회 중…':!data.loaded?'알림 조회 대기 중':only?'처리 대기 중인 건의가 없습니다.':'표시할 알림이 없습니다.'));return;}
    const today=alertDay();
    let previous;
    for(const event of rows){
      const day=alertDay(Number(event.createdAt));
      if(day!==previous){
        previous=day;
        const heading=element('h4',undefined,'nx-admin-event-day'),delta=today-day;
        const stamp=new Date(day+32400000).toISOString().slice(0,10).replaceAll('-','.');
        if(delta===0||delta===86400000)heading.append(element('strong',delta?'어제':'오늘'));
        heading.append(element('time',delta===0||delta===86400000?stamp.slice(5):stamp));root.append(heading);
      }
      const presentation=eventPresentation(event),expandable=eventCanExpand(event),expanded=expandable&&state.openedEvent===event.id;
      const {entry}=eventHeader(event,presentation,expandable,expanded,()=>openEvent(event));
      if(expanded){
        let diagnosticText='';
        const detail=element('div',undefined,'nx-admin-detail'),when=formatDate(event.createdAt,true);
        if(restrictionKinds.has(event.kind)){detail.append(renderModerationEvent(event,when));entry.append(detail);root.append(entry);continue;}
        if(event.kind==='feedback'){
          detail.classList.add('nx-admin-feedback-detail');

          if(presentation.diagnostic){
            detail.classList.add('grid-detail');
            let report;
            try{report=JSON.parse(presentation.body);}catch{}
            const meta=element('dl',undefined,'grid-who');
            const fields=[['핸들',presentation.handle],['접속 IP',report?.maskedIp||'미기록'],['접수 시각',when]];
            for(const [label,value] of fields){
              const cell=element('div');cell.append(element('dt',label),element('dd',value));meta.append(cell);
            }
            detail.append(meta);
            diagnosticText=[presentation.author,presentation.title,...fields.map(pair=>pair.join('  '))].join('\n');
            if(report?.issue){
              const message=element('div',undefined,'nx-admin-feedback-body');
              message.append(element('strong','오류 분류 · '+report.issue));
              const text=element('p',report.details||'세부 내용 미입력');
              text.style.whiteSpace='pre-wrap';text.style.overflowWrap='anywhere';
              message.append(text);detail.append(message);
              diagnosticText+='\n오류 분류  '+report.issue+'\n세부 내용  '+(report.details||'미입력');
            }
            if(report&&['catalog','game','hotkeys'].every(k=>typeof report[k]==='boolean')){
              const status=value=>value==='failed'?['실패','fail']:value==='ok'?['성공','pass']:['미확인','wait'];
              const checks=[
                ['유닛 데이터',...(report.catalog?['준비됨','pass']:['없음','warn'])],
                ['스타2 실행',...(report.game?['실행 중','pass']:['미확인','wait'])],
                ['단축키 설정',...(report.hotkeys?['사용','pass']:['꺼짐','warn'])],
                ['단축키 등록',...status(report.registration)],
                ['왼쪽 보정',...(report.calibrated?['저장됨','pass']:['미설정','wait'])],
                ['오버레이 표시',...status(report.overlay)]
              ];
              const panel=element('dl',undefined,'grid-checks');
              for(const [label,value,tone] of checks){
                const cell=element('div');cell.append(element('dt',label),element('dd',value,tone));panel.append(cell);
                diagnosticText+='\n'+label+'  '+value;
              }
              const hint=!report.catalog?'유닛 데이터를 먼저 받아 주세요.':!report.hotkeys?'단축키 사용을 켜고 표시 키와 전환 키를 지정하세요.':report.registration==='failed'?'다른 앱과 겹치지 않는 단축키로 변경하세요.':report.overlay==='failed'?'스타2 창을 선택한 뒤 표시 키를 다시 눌러 주세요.':report.overlay==='ok'?'최근 오버레이 표시 성공':'스타2 게임 창에서 표시 키를 누른 뒤 다시 진단해 주세요.';
              detail.append(panel,element('p',hint,'grid-advice'));
              diagnosticText+='\n'+hint;
            }else detail.append(element('p','진단 결과를 읽을 수 없습니다.','grid-advice'));
          }else{
          const meta=element('dl',undefined,'nx-admin-feedback-meta');for(const [label,value] of [['작성자',presentation.author||'기록 없음'],['핸들',presentation.handle||'미기록'],['작성 시각',when],['버전',event.version||'미기록']]){const row=element('div');row.append(element('dt',label),element('dd',value));meta.append(row);}detail.append(meta);
          const body=element('div',undefined,'nx-admin-feedback-body');body.append(element('small','건의 내용','nx-admin-muted'));if(!only&&presentation.title&&presentation.title!==presentation.body)body.append(element('strong',presentation.title));body.append(element('p',presentation.body||'내용 없음'));detail.append(body);
          }
        }else{detail.append(diagnosticReport(presentation.detail||'상세 원인 미수집'),element('p','발생 시각: '+when,'nx-admin-muted'));}
        const actions=element('div',undefined,'nx-admin-actions');
        actions.append(rowIconButton(presentation.diagnostic?'진단 결과 복사':event.kind==='feedback'?'건의 내용 복사':'오류 상세 복사','copy',e=>{e.stopPropagation();void copyText(diagnosticText||(event.kind==='feedback'?[feedbackLabels.category[event.category]||'건의사항',event.version||'',presentation.title,presentation.detail,when]:[presentation.title,presentation.detail,when]).filter(Boolean).join('\n'),'nxAdminEventNote','상세 정보를 복사했습니다.');},undefined,false,'복사'));
        if(event.kind==='feedback'&&event.feedbackId){
          const locked=Boolean(state.feedbackFocus?.busy)||!event.feedbackId;
          if(state.feedbackConfirm===event.feedbackId){
            const sheet=decisionSheet(presentation.diagnostic?'진단 로그 처리':'건의사항 처리');sheet.append(element('strong',presentation.diagnostic?'진단 로그를 확인하고 삭제할까요?':'건의사항을 확인하고 삭제할까요?'),element('p',presentation.title));actions.append(sheet);
            sheet.append(moderationButton('취소',()=>{state.feedbackConfirm=null;renderEvents();},'nx-admin-control',locked),
              moderationButton('삭제 확정',()=>{state.feedbackConfirm=null;void processFeedback(event);},'nx-admin-control nx-admin-danger',locked));
          }else actions.append(moderationButton('확인 및 삭제',()=>{state.feedbackConfirm=event.feedbackId;renderEvents();},'nx-admin-control nx-admin-danger',locked));
        }
        detail.append(actions);entry.append(detail);
      }
      root.append(entry);
    }
  }
  async function loadEvents(page=listState('events').page,preserve=false,focus={}){
    if(!token()||tab!=='events')return;
    if(Object.keys(focus).length){get('nxAdminClearConfirm')?.remove();setStream('all');}
    if(state.stream==='reviews'){renderEvents();return;}
    const data=listState('events'),epoch=generation,view=viewRevision;
    Object.assign(data,{page,q:'',filter:'all',sort:'desc',loading:true});if(!preserve){state.feedbackConfirm=null;state.openedEvent=null;state.moderationEvent=null;}
    const serial=data.serial+1;if(!preserve)renderEvents();let found;
    try{
      if(state.stream==='feedback'){
        data.serial=serial;
        let result;
        for(;;){
          result=await api('lists/feedback?'+new URLSearchParams({page,size:data.size,sort:'desc'}));
          if(!active(epoch)||data.serial!==serial||view!==viewRevision)return;
          if(!Array.isArray(result.feedback)||!Number.isSafeInteger(result.total)||result.total<0)throw Error('건의사항 조회 응답 오류');
          const last=Math.max(1,Math.ceil(result.total/data.size));
          if(page<=last)break;
          page=last;
        }
        const rows=result.feedback.map(x=>({...x,kind:'feedback',feedbackId:x.id}));
        Object.assign(data,{rows,total:result.total,overallTotal:result.total,page,displayPage:page,loaded:true});
        if(!rows.some(x=>x.id===state.openedEvent))state.openedEvent=null;
      }else{
        data.serial=serial;
        const scope=state.stream==='major'?'major':'all';
        for(;;){
          const result=await api('lists/events?'+new URLSearchParams({page,size:data.size,center:'1',scope,...focus}));
          if(!active(epoch)||data.serial!==serial||view!==viewRevision)return;
          if(!Array.isArray(result.events)||!Number.isSafeInteger(result.total))throw Error('알림 조회 응답 오류');
          const last=Math.max(1,Math.ceil(result.total/data.size));
          if(result.page>last){page=last;continue;}
          Object.assign(data,{rows:result.events,total:result.total,overallTotal:result.overallTotal,page:result.page,displayPage:result.page,clearInfo:result.clearInfo,loaded:true});
          if(Object.keys(focus).length){found=result.focusId??null;state.openedEvent=found;}
          if(!result.events.some(e=>e.id===state.openedEvent))state.openedEvent=null;
          break;
        }
      }
    }
    catch(error){if(active(epoch)&&data.serial===serial&&view===viewRevision)note('nxAdminEventNote',error.message,'error');return;}
    finally{if(active(epoch)&&data.serial===serial){data.loading=false;if(tab==='events'&&view===viewRevision){renderEvents();if(found)get('nxAdminHistory').querySelector('[data-event-id="'+found+'"]')?.scrollIntoView({block:'nearest'});}}}
    return found;
  }
  function openEvent(event){
    if(state.feedbackFocus?.busy)return;
    get('nxAdminClearConfirm')?.remove();state.feedbackConfirm=null;const focused=document.activeElement?.dataset.eventId===String(event.id);
    if(linkedKinds.has(event.kind)){
      if(event.kind==='deletion'&&event.deletionState&&event.deletionState!=='pending'){renderCounts();renderEvents();note('nxAdminEventNote','이미 처리되었거나 삭제된 요청입니다.','warn');return;}
      pendingPush=event.id;pushSerial++;void revealPush();return;
    }
    state.openedEvent=state.openedEvent===event.id?null:event.id;state.moderationEvent=null;renderCounts();renderEvents();
    if(focused)get('nxAdminHistory').querySelector('[data-event-id="'+event.id+'"]')?.focus({preventScroll:true});
  }
  function renderManagement(){renderModeration('records');renderPageHead();}
  function selectManagement(view,target=null,query=""){
    if(state.moderation.reading){
      state.moderation.nextView=()=>selectManagement(view,target,query);
      dialog.setAttribute('aria-busy','true');return;
    }
    if(state.moderation.busy||busy||state.feedbackFocus?.busy)return;
    if(view==='feedback'){openAlertFilter('feedback');return;}
    const wasFiltered=state.pendingOnly||state.recordTarget||tab!=='records';
    const pending=view==='deletions';if(!pending&&view!=='records')return;
    state.pendingOnly=pending;state.recordTarget=target;state.recordConfirm=null;state.management='records';
    closeKindMenu();clearTimeout(searchTimer);if(!state.historyRemoval?.committing)state.historyRemoval=null;state.moderation.focus.records=null;
    if(tab!=='records')selectTab('records',true);scroll.scrollTop=0;
    if(!pending&&!target&&!query&&wasFiltered)query=drafts.get('search/records')||'';
    const data=listState('records');if(pending||target||wasFiltered||query){data.page=1;data.q=query;data.filter='all';}get('nxRecordSearch').elements.q.value=data.q;
    if(pending||target||wasFiltered)Object.assign(data,{rows:[],total:0,loaded:false});
    renderManagement();void loadView('records',data.page);
  }
  async function processFeedback(event){
    if(state.feedbackFocus?.busy||!token()||!event.feedbackId)return;
    const epoch=generation,view=viewRevision;state.feedbackFocus={busy:true};renderEvents();note('nxAdminEventNote','건의사항 처리 중…','pending');
    try{
      const result=await api('feedback/'+event.feedbackId+'/remove',{outcome:'acknowledge'});if(!active(epoch))return;if(!result.ok)throw Error('처리 결과를 확인하지 못했습니다.');
      state.recent=state.recent.filter(row=>row.id!==event.id);state.openedEvent=null;
      if(Number.isFinite(state.counts?.feedbackOpen))state.counts.feedbackOpen=Math.max(0,state.counts.feedbackOpen-1);
      state.summaryAt=null;renderCounts();invalidateList('events');await loadEvents(listState('events').page,true);
      if(active(epoch)&&view===viewRevision)note('nxAdminEventNote','건의사항 확인 및 삭제 완료','ok');void refresh(true);
    }catch(error){if(active(epoch)&&view===viewRevision)note('nxAdminEventNote',error.message,'error');}
    finally{if(active(epoch)){state.feedbackFocus=null;queueMicrotask(flushDestination);if(tab==='events')renderEvents();}}
  }
  async function resolveRequest(request,decision) {
    if(busy||!token()||!['approve','reject'].includes(decision)
      ||!listState('records').rows.some(r=>r.id===request.id&&r.deleteRequestId===request.requestId))return;
    const epoch=generation;
    const notice='nxRecordNote';let resolved=false;
    let message='',tone='ok';state.recordConfirm=null;setBusy(true);renderModeration('records');note(notice);
    try {
      const result=await api('deletions/'+request.id+'/'+decision,{requestId:request.requestId});
      if(!active(epoch))return;
      if(!result.ok)throw Error('처리 결과를 확인하지 못했습니다.');
      resolved=true;message='처리 완료 · '+(decision==='approve'?'기록 삭제 승인':'요청 반려');
    }catch(error){
      if(active(epoch)){
        resolved=[404,409].includes(error.status);message=resolved?'이미 처리되었거나 취소된 요청입니다.':error.message;tone='error';
      }
    }finally{if(epoch===generation)setBusy(false);}
    if(active(epoch)){
      if(resolved){state.recordTarget=null;}
      invalidateLists();state.moderation.focus.records=null;await loadModeration('records');
      if(active(epoch)){note(notice,message,tone);state.summaryAt=null;void refresh(false);}
    }
  }
  // System checks
  const checkLabels={all:'전체 점검',worker:'NEXUS API',emergency:'비상 인증',cron:'Cron',queue:'전송 대기열',sessions:'관리자 세션',scheduled:'예약 작업',d1:'D1',blizzard:'Blizzard',discord:'Discord',config:'환경 설정',fcm:'FCM 인증',runtime:'예약 작업·대기열·세션',management:'관리 API',grid:'GRID 인증',reports:'GRID 진단',devices:'기기 알림',updates:'ADMIN 업데이트'};
  const serviceChecks={Worker:'worker',D1:'d1',Blizzard:'blizzard',Discord:'discord',Cron:'cron',FCM:'fcm','설정':'config','전송 대기열':'queue','관리자 세션':'sessions','예약 작업':'scheduled','비상 인증':'emergency','관리 API':'management','GRID 인증':'grid','GRID 진단':'reports','기기 알림':'devices','ADMIN 업데이트':'updates'};
  const testPanel=get('discordTests'), testRows=get('nxAdminTestRows');
  const tests=[...testRows.querySelectorAll('[data-admin-test]')];
  const groups={records:['record','floor','feedback','unit','grid-report','record-removal','deletion','deletion-approve','deletion-reject','deletion-cancel'],system:['outage','recovery','error','grid-auth','grid-report-error','discord-error','auth-status','record-error','stats-error','review-error','admin-error']};
  const sampleKind=get('nxSampleKind'), sampleSend=get('nxSampleSend');
  const isApp=!!window.NexusNative;
  let samples=[];
  function sampleRow(){return samples.find(item=>item.id===sampleKind.value);}
  function renderSample(){
    const row=sampleRow();
    sampleKind.replaceChildren(element('span',row?.label||'예시 없음'),icon('chevron'));
    sampleKind.setAttribute('aria-label','알림 예시 선택 · '+sampleKind.textContent);
    get('nxSampleTitle').textContent=row?'[테스트] '+row.notificationTitle:'알림 예시를 불러올 수 없습니다.';
    get('nxSampleBody').textContent=row?.notificationBody||'서비스 상태를 새로고침하세요.';
    sampleSend.querySelector('span').textContent=isApp?'이 기기로 받기':'이 브라우저로 받기';
    const supported=isApp||(window.isSecureContext&&'Notification' in window);
    sampleSend.disabled=!row||!supported||sampleSend.hasAttribute('aria-busy');
    get('nxSampleHint').textContent=!supported?'이 브라우저에서는 미리보기만 지원합니다.':
      (isApp?'현재 기기에만 전송합니다.':'이 브라우저에서 알림 권한이 필요합니다.')+' 운영 내역과 Discord에는 남기지 않습니다.';
  }
  function loadSamples(rows){
    const prev=sampleKind.value;
    const next=Array.isArray(rows)?rows.filter(r=>r?.id&&r.label&&r.notificationTitle&&r.notificationBody):[];
    if(samples.length&&JSON.stringify(next)===JSON.stringify(samples))return;
    samples=next;
    if(menuAnchor===sampleKind)closeKindMenu();
    sampleKind.disabled=!samples.length;
    sampleKind.value=samples.some(r=>r.id===prev)?prev:(samples.find(r=>r.id==='grid-auth')||samples[0])?.id||'';
    renderSample();
  }
  sampleKind.addEventListener('click',()=>openOptions(sampleKind,samples.map(row=>[row.id,row.label]),sampleKind.value,value=>{
    sampleKind.value=value;note('nxSampleNote');renderSample();
  }));
  sampleKind.addEventListener('keydown',event=>{
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();sampleKind.click();}
  });
  sampleSend.addEventListener('click',async()=>{
    const row=sampleRow(), epoch=generation;
    if(!row||sampleSend.disabled||!token())return;
    sampleSend.disabled=true;sampleKind.disabled=true;sampleSend.setAttribute('aria-busy','true');
    note('nxSampleNote','테스트 알림 요청 중…','pending');
    try{
      let message;
      if(isApp){
        const status=await window.NexusNative.alerts();
        if(!active(epoch))return;
        if(!status?.ready)throw Error(status?.notifications===false?'환경설정에서 기기 알림을 켜세요.':(status?.label||'기기 알림 권한과 등록 상태를 확인하세요.'));
        const result=await window.NexusNative.test(row);
        if(!result?.ok||result.error)throw Error(result?.error||result?.message||'전송 실패');
        message=result.message||'기기 알림을 요청했습니다.';
      }else{
        const permit=Notification.permission==='default'?await Notification.requestPermission():Notification.permission;
        if(!active(epoch))return;
        if(permit!=='granted')throw Error('브라우저 설정에서 이 사이트의 알림을 허용하세요.');
        const title='[테스트] '+row.notificationTitle, options={body:row.notificationBody,tag:'nexus-admin-test'};
        try{new Notification(title,options);}
        catch{
          const registration=await navigator.serviceWorker?.getRegistration();
          if(!registration?.showNotification)throw Error('이 브라우저에서는 미리보기만 지원합니다.');
          if(!active(epoch))return;
          await registration.showNotification(title,options);
        }
        message='브라우저에 알림 표시를 요청했습니다.';
      }
      if(active(epoch))note('nxSampleNote',message,'ok');
    }catch(error){if(active(epoch))note('nxSampleNote',error.message||'알림 권한과 연결 상태를 확인하세요.','error');}
    finally{sampleSend.removeAttribute('aria-busy');sampleKind.disabled=!samples.length;renderSample();}
  });
  function filterTests(group){
    for(const chip of testPanel.querySelectorAll('[data-test-group]'))chip.setAttribute('aria-pressed',String(chip.dataset.testGroup===group));
    for(const control of tests){
      const kind=control.dataset.adminTest;
      const category=groups.records.includes(kind)?'records':groups.system.includes(kind)?'system':'limits';
      control.parentElement.hidden=group!=='all'&&group!==category;
    }
  }
  for(const [group,label] of [['records','기록 및 건의'],['system','시스템'],['limits','이용 제한']]){
    const chunk=element('section',undefined,'testChunk');chunk.append(element('h4',label));testRows.append(chunk);
    for(const control of tests){
      const kind=control.dataset.adminTest;
      if((groups.records.includes(kind)?'records':groups.system.includes(kind)?'system':'limits')===group)chunk.append(control.parentElement);
    }
  }
  for(const chip of testPanel.querySelectorAll('[data-test-group]'))chip.addEventListener('click',()=>filterTests(chip.dataset.testGroup));
  function testResult(control,message,tone){
    const label=control.parentElement.querySelector('strong').textContent.trim();
    note('nxAdminTestNote',label+' · '+(tone==='ok'?'Discord 테스트 채널 전송 완료':message),tone);
  }
  function syncTestSupport(){
    for(const control of tests){
      const unsupported=state.testKinds&&!state.testKinds.includes(control.dataset.adminTest);
      control.disabled=Boolean(busy||unsupported);
      if(unsupported&&!control.dataset.unsupported){
        control.dataset.unsupported='true';
        control.title='연결된 API가 지원하지 않는 테스트입니다.';
        control.lastChild.textContent='미지원';
      }else if(!unsupported&&control.dataset.unsupported){
        delete control.dataset.unsupported;control.removeAttribute('title');control.lastChild.textContent='보내기';
      }
    }
    get('nxTestServer').textContent=state.testKinds?'API '+state.apiVersion+' · 같은 유형은 분당 1회, 전체는 분당 6회까지 전송할 수 있습니다.':(state.apiVersion?'API '+state.apiVersion+' · ':'')+'테스트 전용 채널 · 지원 목록 미확인';
  }
  const resultsSheet=element('dialog',undefined,'diagnosticsSheet');
  resultsSheet.setAttribute('aria-labelledby','diagnosticHeading');
  const resultsBody=get('nxAdminCheckResults');
  resultsBody.querySelector('h3').id='diagnosticHeading';
  resultsSheet.append(resultsBody);dialog.append(resultsSheet);
  let resultOrigin;
  // Preserve the top edge on keyboard resize. Move only the form's own scroller.
  let fieldFrame;
  function revealField(){
    cancelAnimationFrame(fieldFrame);
    fieldFrame=requestAnimationFrame(()=>{
      const field=document.activeElement;
      if(!field?.matches('input:not([type=checkbox]),textarea')||!dialog.contains(field))return;
      const container=field.closest('#nxAdminCheckResults,.nx-admin-scroll')||dialog;
      const rect=field.getBoundingClientRect(),bounds=container.getBoundingClientRect();
      const top=bounds.top+(container===resultsBody?74:10),bottom=Math.min(bounds.bottom,window.visualViewport?window.visualViewport.height+window.visualViewport.offsetTop:innerHeight)-12;
      if(bottom<=top)return;
      if(rect.height>bottom-top)return;
      if(rect.bottom>bottom)container.scrollTop+=Math.ceil(rect.bottom-bottom);
      else if(rect.top<top)container.scrollTop-=Math.ceil(top-rect.top);
    });
  }
  dialog.addEventListener('focusin',revealField);
  window.visualViewport?.addEventListener('resize',revealField);
  window.addEventListener('resize',revealField);
  for(const field of dialog.querySelectorAll('.finder input[name=q],#nxRestrictionHandle')){
    field.setAttribute('enterkeyhint','search');
    field.setAttribute('autocapitalize','none');
    field.setAttribute('spellcheck','false');
    field.form.addEventListener('submit',()=>{
      if(document.activeElement===field&&matchMedia('(pointer:coarse),(max-width:760px)').matches)field.blur();
    },true);
  }
  const signout=element('dialog',undefined,'leavePanel');
  signout.setAttribute('aria-labelledby','leaveTitle');
  const title=element('h3','로그아웃할까요?');title.id='leaveTitle';
  const buttons=element('div',undefined,'nx-admin-actions');
  const stay=button('취소',()=>signout.close());
  const leave=button('로그아웃',()=>{saveDraft(null);signout.close();logout();},'nx-admin-danger');
  buttons.append(stay,leave);
  signout.append(title,buttons);dialog.append(signout);
  signout.addEventListener('cancel',e=>{e.preventDefault();e.stopPropagation();signout.close();});
  function rememberCheckOrigin(control){
    resultOrigin={kind:control?.dataset.adminCheck,position:scroll.scrollTop,
      top:control?.getBoundingClientRect().top,recent:control?.id==='nxAdminOpenResults'};
  }
  function closeCheck(){
    state.showingChecks=false;state.emergencyPanel=false;
    get('adminEmergencyKey').value='';emergencyResult('검사 결과 —');renderChecks();
    const anchor=resultOrigin;resultOrigin=null;
    if(!anchor||tab!=='checks')return;
    const control=anchor.recent?get('nxAdminOpenResults'):[...get('nxAdminCheckTools').querySelectorAll('[data-admin-check]')].find(b=>b.dataset.adminCheck===anchor.kind);
    scroll.scrollTop=anchor.position;
    if(control?.getClientRects().length){
      scroll.scrollTop+=control.getBoundingClientRect().top-anchor.top;
      control.focus({preventScroll:true});
    }else get('nxIssueOnly').focus({preventScroll:true});
  }
  function presentCheck(){
    if(!authToken&&signout.open)signout.close();
    if(resultsBody.hidden||tab!=='checks'||!dialog.open||!authToken){
      if(resultsSheet.open)resultsSheet.close();
      return;
    }
    if(!resultsSheet.open){
      resultsSheet.showModal();resultsBody.scrollTop=0;resultsSheet.scrollTop=0;
      resultsBody.querySelector('[data-admin-action=check-back]').focus({preventScroll:true});
    }
  }
  resultsSheet.addEventListener('cancel',e=>{e.preventDefault();e.stopPropagation();closeCheck();});
  resultsSheet.addEventListener('click',e=>{
    if(e.target!==resultsSheet)return;
    const r=resultsSheet.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeCheck();
  });
  const issueDefault=get('nxDefaultIssues'),groupDefault=get('nxDefaultGroup');
  try{
    issueDefault.checked=localStorage.getItem('nexus.admin.issuesOnly')==='true';
    const group=localStorage.getItem('nexus.admin.testGroup');
    if(['all','records','system','limits'].includes(group))groupDefault.value=group;
  }catch{get('nxPrefsNote').textContent='현재 창에만 적용됩니다.';}
  for(const input of [issueDefault,groupDefault])input.addEventListener('change',()=>{
    state.issuesOnly=issueDefault.checked;filterTests(groupDefault.value);
    try{
      localStorage.setItem('nexus.admin.issuesOnly',String(issueDefault.checked));
      localStorage.setItem('nexus.admin.testGroup',groupDefault.value);
      get('nxPrefsNote').textContent='이 브라우저에 저장했습니다.';
    }catch{get('nxPrefsNote').textContent='현재 창에만 적용됩니다.';}
  });
  function renderSystemNav(){
    const section=systemSection;
    for(const btn of get('nxSystemNav').children)btn.setAttribute('aria-pressed',String(btn.dataset.nativeSettingsTab===section));
    testPanel.hidden=section!=='tests';
    get('nxAdminCheckTools').hidden=section!=='checks';
  }
  get('nxIssueOnly').addEventListener('click',()=>{
    state.issuesOnly=!state.issuesOnly;renderServiceCards();
  });
  function renderChecks() {
    renderSystemNav();
    resultsBody.hidden=systemSection!=='checks'||!(state.showingChecks||state.emergencyPanel);
    get('nxStoragePage').hidden=systemSection!=='storage';
    get('nxWebSettings').hidden=systemSection!=='settings';
    dialog.querySelector('.nx-admin-check-emergency').hidden=systemSection!=='checks'||!state.emergencyPanel;
    if(systemSection!=='checks'){presentCheck();return;}
    const results=[...state.checks.values()].sort((a,b)=>Number(a.state==='ok')-Number(b.state==='ok'));
    get('nxAdminOpenResults').hidden=false;get('nxAdminOpenResults').disabled=!!state.activeCheck||!results.length;renderServiceCards();
    const copy=dialog.querySelector('[data-admin-action="copy"]');
    resultsBody.querySelector('h3').textContent=state.activeCheck?'점검 중':'점검 결과';
    dialog.querySelector('[data-admin-action="check-back"]').hidden=!(state.showingChecks||state.emergencyPanel);copy.hidden=!state.showingChecks||state.emergencyPanel;
    copy.disabled=Boolean(state.activeCheck)||!results.length;copy.querySelector('span').textContent='결과 복사';copy.classList.remove('is-copied');
    const log=get('adminLog');log.hidden=state.emergencyPanel;
    get('nxAdminCheckNote').hidden=state.emergencyPanel||!get('nxAdminCheckNote').textContent;
    presentCheck();
    if(state.emergencyPanel){resultsBody.querySelector('h3').textContent='비상 인증 검사';return;}
    if(state.activeCheck){
      log.replaceChildren(element('p',`${checkLabels[state.activeCheck]||'시스템'} 진행 중`,'nx-admin-muted nx-admin-check-progress'));
      return;
    }
    if(!state.showingChecks||!results.length){log.replaceChildren();return;}
    log.replaceChildren(...results.map(result=>{
      const row=element('article'),header=element('div',undefined,'nx-admin-result-columns');
      header.append(element('strong',checkLabels[result.name]||result.name),element('small',String(result.ms)+'ms'),statusText(result.state||(result.ok?'ok':'error')));
      row.append(header);
      const detail=detailText(result.detail),body=element('div',undefined,'nx-admin-check-detail');
      const item=(label,value,description='')=>{
        const line=element('div',undefined,'nx-admin-check-item');line.append(element('span',label),value);
        if(description)line.append(element('small',description,'nx-admin-check-description'));return line;
      };
      const d1=detail.match(/^필수 테이블(?:·인덱스·VIEW·TRIGGER 및 통합 이력 조회)? 확인 · 기록 (\d+) · 대기 (\d+)$/);
      if(result.name==='d1'&&result.ok&&d1){
        body.append(item('필수 테이블·인덱스·VIEW·TRIGGER·통합 이력',statusText('ok')),item('전체 기록',element('span',d1[1])),item('승인 대기',element('span',d1[2])));
      }else if(result.name==='blizzard'&&result.ok&&detail==='OAuth 발급 및 프로필 조회 확인'){
        for(const label of ['OAuth 발급','프로필 조회'])body.append(item(label,statusText('ok')));
      }else if(['discord','config'].includes(result.name)&&detail.includes(': ')){
        const success=result.name==='discord'?'접근·전송·기록 읽기 권한 확인':'설정 확인';
        const entries=detail.split(' / ').map(part=>{const index=part.indexOf(': ');return index<0?null:[part.slice(0,index),part.slice(index+2)];});
        if(entries.every(Boolean)&&entries.every(([name])=>result.name==='discord'?['삭제관리','삭제 관리','건의 사항','건의사항','기록관리','기록 관리','시스템','이용 제한','테스트 알림'].includes(name):/^[A-Z_]+$/.test(name))){
          const good=message=>message===success||message==='정상';
          const make=([name,message])=>item(name,statusText(good(message)?'ok':'error'),good(message)?'':message);
          if(result.name==='discord'){
            body.append(...entries.sort((a,b)=>Number(good(a[1]))-Number(good(b[1]))).map(make));if(entries.some(([,message])=>message===success))body.append(element('small',success));
          }else{
            const groups=[['관리자 인증',/^HOF_/],['Discord 설정',/^DISCORD_/],['Blizzard 설정',/^BLIZZARD_/],['비상 인증',/^EMERGENCY_/]];
            for(const [label,pattern] of groups){
              const members=entries.filter(([name])=>pattern.test(name));if(!members.length)continue;
              const group=element('details',undefined,'nx-admin-check-group'),summary=element('summary');
              summary.append(element('span',label),statusText(members.every(([,message])=>message===success)?'ok':'error'),icon('chevron'));group.append(summary,...members.map(make));group.open=members.some(([,message])=>message!==success);body.append(group);
            }
            body.append(...entries.filter(([name])=>!groups.some(([,pattern])=>pattern.test(name))).map(make));
          }
        }else body.append(element('p',detail));
      }else if(!result.ok)body.append(diagnosticReport(detail));else body.append(element('p',detail));
      row.append(body);return row;
    }));
    if(state.checkAt)log.prepend(element('small','확인 '+formatDate(state.checkAt,true),'nx-admin-muted'));
  }
  function renderServiceCards(){
    const root=get('nxAdminServiceCards'),checkOf=serviceChecks;

    const statuses=services.map(name=>state.statuses.find(item=>item.name===name)||{name,state:'unknown',detail:'미점검'});
    for(const extra of state.statuses)if(!services.includes(extra.name))statuses.push(extra);
    const cards=statuses.map(item=>({
      title:item.displayName||(item.name==='Worker'?'NEXUS API':item.name),icon:serviceIcons[item.name],state:item.state,
      detail:discordSummary(item)||detailText(item.detail),check:checkOf[item.name]
    }));
    const issues=cards.filter(card=>card.state==='warn'||card.state==='error');
    const unknown=cards.filter(c=>!['warn','error','ok'].includes(c.state)).length;
    get('nxHealthCount').replaceChildren(...[['정상',cards.filter(c=>c.state==='ok').length,'success'],['확인 필요',issues.length,'attention'],['미점검',unknown,'quiet']].map(([label,n,tone])=>{
      const item=element('span',label+' '),value=element('b',n);value.style.color='var(--'+(n?tone:'quiet')+')';item.append(value);return item;
    }));
    get('nxHealthTime').textContent=state.statusAt?new Date(state.statusAt).toTimeString().slice(0,5)+' 기준':'조회 대기';
    get('nxIssueOnly').setAttribute('aria-pressed',String(!!state.issuesOnly));get('nxIssueOnly').textContent=state.issuesOnly?'전체 보기':'문제만 보기';
    if(!issues.length&&state.issuesOnly){
      const empty=element('div',undefined,'serviceEmpty');
      empty.append(icon('check'),element('strong',unknown?'확인 필요 항목 없음 · 미점검 '+unknown+'개':'전체 정상'));
      root.replaceChildren(empty);return;
    }
    const group=(title,rows)=>{
      const block=element('section',undefined,'serviceGroup');
      block.append(element('h4',title),...rows.map(card=>{
      const box=element('article',undefined,'nx-admin-service-card'),head=element('div',undefined,'nx-admin-service-card-head'),glyph=element('span',undefined,'nx-admin-event-glyph'),text=element('div');
      box.dataset.health=card.state;glyph.append(icon(card.icon));text.append(element('strong',card.title));head.append(glyph,text,card.state==='unknown'?element('small','미점검'):statusText(card.state));head.title=card.detail;
      const foot=element('div',undefined,'nx-admin-service-card-foot');
      if(card.check){
        const checking=state.activeCheck===card.check;
        const run=element('button',checking?'점검 중':'점검','nx-admin-control');
        run.type='button';run.dataset.adminCheck=card.check;
        run.disabled=Boolean(state.activeCheck);
        if(checking)run.setAttribute('aria-busy','true');
        foot.append(run);
      }
      box.append(head);
      if(card.state!=='ok'&&card.state!=='unknown'){
        const lines=new Set(card.detail.split(/ \/ | · (?=[^·:]+:)|\n/).map(line=>line.trim()).filter(line=>line&&!/:\s*정상$/.test(line)));
        lines.delete(serviceStates[card.state]);
        if(lines.size)box.append(element('small',[...lines].join('\n'),'nx-admin-service-description'));
      }
      box.append(foot);return box;
      }));
      return block;
    };
    const visible=state.issuesOnly?issues:cards;
    const primary=c=>['worker','d1','blizzard','discord','fcm','emergency','grid'].includes(c.check);
    root.replaceChildren(...[group('연결 및 인증',visible.filter(primary)),group('운영 및 관리',visible.filter(c=>!primary(c)))].filter(s=>s.childElementCount>1));
  }
  function renderEmergency() {
    const emergency=state.statuses.find(s=>s.name==='비상 인증');
    get('nxAdminEmergencyState').replaceChildren(statusText(emergency?.state||'unknown'));
    get('nxAdminEmergencyDetail').textContent=emergency?.detail||'점검 결과 없음';
  }
  function moderationState() {
    return {mode:'register', focus:{},
      verified:null, scope:'handle', unit:'days', playerScope:'all',playerDetail:null, removeConfirm:null, busy:false, queued:null, ips:new Set(), ipOpen:new Set(), ipData:null, ipPage:1, ipQuery:null, playerQuery:null, ipConfirm:''};
  }
  const drafts=new Map();
  const webDraftKey='nexus.admin.drafts.v1';
  async function readDrafts(){
    const epoch=generation;
    try{
      const raw=window.NexusNative?await window.NexusNative.drafts():sessionStorage.getItem(webDraftKey);
      if(!raw||!active(epoch))return;
      const saved=JSON.parse(raw);
      if(!Array.isArray(saved)||!Array.isArray(saved[1])||Date.now()-saved[0]>86400000){saveDraft(null);return;}
      for(const [key,value] of saved[1])if(!drafts.has(key))drafts.set(key,value);
    }catch{}
  }
  function saveDraft(key,value){
    if(key===null)drafts.clear();
    else{
      drafts.delete(key);
      if(value!==undefined)drafts.set(key,value);
      if(drafts.size>40)drafts.delete(drafts.keys().next().value);
    }
    const raw=drafts.size?JSON.stringify([Date.now(),[...drafts]]):'';
    try{
      if(window.NexusNative)void window.NexusNative.saveDrafts(raw).catch(()=>{});
      else if(raw)sessionStorage.setItem(webDraftKey,raw);
      else sessionStorage.removeItem(webDraftKey);
    }catch{}
  }
  function resetModeration() {
    for(const id of ['nxRecordSearch','nxRestrictionSearch','nxRestrictionForm'])get(id).reset();
    for(const key of moderationTabs){note(moderationViews[key][1]);renderModeration(key);}
  }
  function moderationButton(title,action,style='nx-admin-control',disabled=false) {
    const control=button(title,action,style);
    control.disabled=disabled;
    const glyph={'해제':'unlock','해제 확정':'unlock','제한 해제 확정':'unlock','제한 등록 확정':'lock','취소':'close','삭제 확정':'check','이력 삭제 확정':'check'}[title];
    if(glyph)control.prepend(icon(glyph));
    return control;
  }
  function rowIconButton(title,glyph,action,style='nx-admin-control',disabled=false,label=title){
    const control=moderationButton('',action,style+' nx-admin-row-icon',disabled);control.title=title;control.setAttribute('aria-label',title);control.append(icon(glyph),element('span',label,'nx-admin-touch-label'));return control;
  }
  function rowHeader(title,handle,meta) {
    const row=element('article',undefined,'nx-admin-management-row');
    const head=element('div',undefined,'nx-admin-line');
    const text=element('div'), name=element('strong',title,'nx-admin-record-name');
    text.append(name);
    if(handle)text.append(element('small',handle,'nx-admin-player-handle'));
    if(meta)text.append(element('p',meta,'nx-admin-muted nx-admin-row-summary'));
    head.append(text);row.append(head);
    return {row,head};
  }
  const stageUnit=category=>['tower','coral','aiur','xerus'].includes(category)?'층':'라운드';
  function recordColumns(record) {
    const floor=stageUnit(record.category)==='층';
    const mode=element('div',undefined,'nx-admin-record-cell nx-admin-record-mode');
    const progress=element('div',undefined,'nx-admin-record-cell nx-admin-record-progress');
    const stats=element('div',undefined,'nx-admin-record-cell recordStats');
    const tag=element('span',record.difficulty||'—','nx-admin-tag');
    if(/very hard|hall of fame|brutal|hell|명예/i.test(record.difficulty||''))tag.dataset.tone='gold';
    mode.append(tag,element('small',record.mode||'—'));
    if(!floor&&record.penance!=null)progress.append(element('span',record.penance+' 고행'));
    progress.append(element('strong',record.stage==null?'—':record.stage+' '+stageUnit(record.category)));
    const artifact=record.artifactDps!=null||record.battleMode==='artifact';
    for(const [label,value] of [[artifact?'유물 DPS':'스펙 DPS',artifact?record.artifactDps:record.specDps],['달성률',record.clearRate]]){
      const pair=element('span');pair.append(element('small',label),element('strong',value??'—'));stats.append(pair);
    }
    return [mode,progress,stats];
  }
  function recordDates(record){
    const dates=element('div',undefined,'recordDates');
    dates.append(element('small','등록 '+formatDate(record.createdAt)));
    if(record.deleteRequestedAt)dates.append(element('small','요청 '+formatDate(record.deleteRequestedAt)));
    return dates;
  }
  function returnToPlayerList(){
    const current=state.moderation,opened=current.playerDetail;
    if(!opened||current.busy)return;
    current.playerDetail=null;
    renderModeration('restrictions');
    const control=[...get('nxRestrictionRows').querySelectorAll('[data-player-id]')].find(b=>b.dataset.playerId===opened.handle);
    scroll.scrollTop=opened.offset||0;
    control?.focus({preventScroll:true});
    if(control){
      const rect=control.getBoundingClientRect(),port=scroll.getBoundingClientRect();
      if(rect.top<port.top||rect.bottom>port.bottom)control.scrollIntoView({block:'nearest'});
    }
  }
  function detailStrip(key,root,opened){
    const row=root.querySelector('.inspected');
    if(!row)return;
    const info=element('div',undefined,'detailStrip');
    const back=button('플레이어 목록',returnToPlayerList,'returnList');
    back.prepend(icon('back'));
    info.append(back,element('small','플레이어 상세'));
    root.prepend(info);
    if(opened.presented&&tab===key&&document.activeElement===document.body&&!state.recordConfirm)back.focus({preventScroll:true});
    if(!opened.presented&&tab===key){
      opened.presented=true;scroll.scrollTop=0;
      back.focus({preventScroll:true});
    }
  }
  function stepBack(){
    if(!authToken)return false;
    if(reasonSheet.open){closeReason();return true;}
    if(signout.open){signout.close();return true;}
    if(resultsSheet.open){closeCheck();return true;}
    if(!kindMenu.hidden){closeKindMenu(true);return true;}
    const current=state.moderation;
    if(busy||current.busy)return true;
    const sheet=dialog.querySelector('dialog.actionSheet[open]');
    if(sheet?.classList.contains('actionDialog')){sheet.querySelector('.actionClose').click();return true;}
    if(sheet){[...sheet.querySelectorAll('button')].find(b=>['취소','닫기'].includes(b.textContent.trim()))?.click();return true;}
    const menu=scroll.querySelector('.moreTools[open]');
    if(menu){menu.open=false;return true;}
    const cancel=[...scroll.querySelectorAll('.removeDecision button,.releaseDecision button,.ipDecision button,.recordDecision button,#nxRestrictionFocus .nx-admin-focus-actions button,#nxAdminClearConfirm button')].find(b=>b.getClientRects().length&&b.textContent.trim()==='취소');
    if(cancel){cancel.click();return true;}
    if(tab==='restrictions'&&current.mode==='players'&&current.playerDetail){returnToPlayerList();return true;}
    if(tab==='restrictions'&&current.focus.restrictions){changeFocus('restrictions',null,current.focus.restrictions.offset||0);return true;}
    if(tab==='checks'&&(state.emergencyPanel||state.showingChecks)&&systemSection==='checks'){dialog.querySelector('[data-admin-action=check-back]').click();return true;}
    return false;
  }
  window.nexusAdminBack=stepBack;
  document.addEventListener('keydown',event=>{
    if(dialog.open&&event.key==='Escape'&&!event.defaultPrevented&&stepBack()){event.preventDefault();event.stopPropagation();}
  },true);
  function renderManagedRecord(record,current) {
    const handle=record.handleTemporary||record.playerHandle==='TEMP'?'임시 인증':record.playerHandle||'핸들 미등록';
    const {row,head}=rowHeader(record.player,handle);
    const actions=element('div',undefined,'nx-admin-actions');
    head.append(...recordColumns(record));
    actions.append(recordDates(record));
      const controls=element('div',undefined,'nx-admin-row-controls'),requestId=record.deleteRequestId||null;
      const pending=state.recordConfirm,selected=pending?.id===record.id&&pending.requestId===requestId;
      const arm=action=>{
        state.recordConfirm={id:record.id,requestId,action};
        renderModeration('records');
      };
      const apply=action=>{if(current.busy||busy)return;const live=state.recordConfirm;if(live?.id!==record.id||live.requestId!==requestId||live.action!==action){arm(action);return;}state.recordConfirm=null;
        if(requestId)void resolveRequest({id:record.id,requestId},action);else void mutateModeration('records','records/'+record.id+'/remove',{}, {type:'delete',entry:record,inline:true});};
      if(selected){
        const cancel=moderationButton('취소',()=>{state.recordConfirm=null;renderModeration('records');},'nx-admin-control',false);
        const confirm=moderationButton(pending.action==='reject'?'반려 확정':'삭제 확정',()=>apply(pending.action),'nx-admin-control nx-admin-danger',current.busy||busy);
        controls.append(cancel,confirm);
      }else if(requestId){
        controls.append(moderationButton('삭제 승인',()=>apply('approve'),'nx-admin-control nx-admin-pending',current.busy||busy));
        controls.append(moderationButton('반려',()=>apply('reject'),'nx-admin-control nx-admin-danger',current.busy||busy));
      }else controls.append(moderationButton('삭제',()=>apply('delete'),'nx-admin-control nx-admin-danger',current.busy||busy));
      if(selected){
        const prompt=decisionSheet('기록 처리');prompt.classList.add('recordDecision');
        const reject=pending.action==='reject';
        const summary=element('div',undefined,'decisionRecord');
        summary.append(...recordColumns(record),recordDates(record));
        prompt.append(element('strong',reject?'삭제 요청을 반려할까요?':'기록을 삭제할까요?'),targetIdentity({...record,playerHandle:handle}),summary,
          element('p',reject?'기록 유지':'삭제 후 복구 불가'),controls);
        row.append(prompt);
      }else actions.append(controls);
      head.classList.add('recordHead');
    head.append(actions);
    return row;
  }
  function deleteButton(action,disabled,label='기록 삭제',showText=false) {
    const control=moderationButton(showText?'삭제':'',action,'nx-admin-control nx-admin-danger'+(showText?'':' nx-admin-row-icon'),disabled);
    control.setAttribute('aria-label',label);control.prepend(icon('deletion'));if(!showText)control.append(element('span','삭제','nx-admin-touch-label'));
    return control;
  }
  function targetIdentity(entry) {
    const identity=element('div',undefined,'nx-admin-target');
    identity.append(element('strong',entry.player),element('small',entry.handle||entry.playerHandle||''));

    return identity;
  }
  const reasonLimit=100;
  function checkReason(input,count){
    const length=Array.from(input.value.normalize('NFC')).length;
    const extra=length-reasonLimit;
    const valid=extra<=0;
    count.textContent=length+' / '+reasonLimit+(valid?'':' · '+extra+'자 초과');
    input.setAttribute('aria-invalid',String(!valid));
    count.classList.toggle('overLimit',!valid);
    return valid;
  }
  function reasonField(label,value,onInput,commit,key){
    const field=element('label',undefined,'nx-admin-reason');
    const input=element('textarea'),caption=element('span',undefined,'reasonCaption'),count=element('small',undefined,'reasonCount');
    const saved=drafts.get(key);
    if(typeof saved==='string'){value=saved;onInput(value);}
    input.rows=3;input.value=value||'';input.setAttribute('aria-label',label);
    count.id='nxReasonEditCount';input.setAttribute('aria-describedby',count.id);
    const busy=commit.disabled;
    const update=()=>{const valid=checkReason(input,count);commit.disabled=busy||!valid;};
    input.addEventListener('input',()=>{saveDraft(key,input.value);onInput(input.value);update();});
    caption.append(element('span',label),count);field.append(caption,input);update();
    return field;
  }
  function changeFocus(key,focus,offset=0) {
    state.moderation.focus[key]=focus;
    note(moderationViews[key][1]);renderModeration(key);
    if(tab===key){
      scroll.scrollTop=offset;
      if(focus?.inline&&['release','reason','detail'].includes(focus.type)){
        const area=get('nxRestrictionRows').querySelector('.nx-admin-release-open .nx-admin-restriction-detail');
        area?.scrollIntoView({block:'nearest'});
      }
    }
  }
  function backControl(fn,disabled) {
    const control=moderationButton('뒤로',fn,'nx-admin-control',disabled);control.prepend(icon('back'));return control;
  }
  const storageNames={players:'플레이어 접속 기록',errors:'시스템 오류',outages:'장애·복구',grid:'GRID 진단 로그',notices:'일반 알림',management:'관리자 작업 이력'};
  let storageRequest=0;
  async function loadStorage(){
    const page=get('nxStoragePage'),epoch=generation,request=++storageRequest;
    const current=()=>request===storageRequest&&active(epoch)&&tab==='checks'&&systemSection==='storage';
    if(!current())return;
    const status=element('p','저장 건수 확인 중…');
    status.setAttribute('role','status');page.replaceChildren(status);
    try{
      const {items}=await api('storage');
      if(!current())return;
      const timer=element('div',undefined,'storageSchedule');
      timer.append(icon('clock'),element('strong','매일 오전 4시'),element('span','보관 기간이 지난 기록 자동 정리 · 한국 시간'));
      const table=element('table',undefined,'storageList');
      table.setAttribute('aria-label','항목별 보관 기간과 정리 예정 건수');
      const header=table.createTHead().insertRow(),body=table.createTBody();
      for(const text of ['항목','보관 기간','저장 건수','정리 예정','']){
        const th=element('th',text);th.scope='col';header.append(th);
      }
      for(const item of items){
        const kind=item.kind,name=storageNames[kind];
        if(!name)continue;
        const row=body.insertRow(),label=element('th');
        label.scope='row';row.append(label);
        const title=element('div'),symbol={players:'players',errors:'error',outages:'activity',grid:'file-text',notices:'bell',management:'list'}[kind];
        title.append(icon(symbol),element('span',name));label.append(title);
        row.insertCell().textContent=item.days+'일';
        row.insertCell().textContent=fmt.format(item.total);
        const due=row.insertCell();due.textContent=fmt.format(item.expired);if(item.expired)due.className='storageDue';
        const manage=button('',()=>storageDialog(kind),'storageOpen');
        manage.append(icon('next'));manage.setAttribute('aria-label',name+' 관리');manage.title=name+' 관리';
        row.insertCell().append(manage);
        row.addEventListener('click',e=>{if(!manage.contains(e.target)&&!window.getSelection()?.toString())manage.click();});
      }
      const foot=element('p','이용 제한·해제 이력과 명예의 전당 기록은 유지됩니다.','storageFoot');
      foot.prepend(icon('shield'));page.replaceChildren(timer,table,foot);
    }catch(e){
      if(current())page.replaceChildren(element('p',e.message),moderationButton('다시 조회',loadStorage));
    }
  }
  function storageDialog(initialKind){
    if(get('nxStorageSheet')||!token())return;
    const epoch=generation,box=decisionSheet('서버 데이터 관리');
    box.id='nxStorageSheet';
    const live=()=>box.isConnected&&active(epoch);
    const close=()=>{dialog.removeEventListener('close',close);box.remove();};
    const cancel=()=>moderationButton('취소',close);
    const line=(...items)=>{const el=element('div',undefined,'storageActions');el.append(...items);return el;};
    const p=t=>element('p',t);
    const heading=t=>element('strong',t,'storageTitle');
    const control=(t,fn)=>moderationButton(t,fn);
    const busy=t=>box.replaceChildren(heading(t),cancel());
    const error=e=>{if(live())box.replaceChildren(heading('처리하지 못했습니다'),p(e.message),line(cancel(),control('다시 조회',start)));};
    const count=v=>fmt.format(v)+'건';
    const scopes={before:'어제까지 전체 기록',shared:'공유 IP 기록',expired:'보관 기간이 지난 기록',all:'전체 기록'};
    function choose(kind){
      const player=kind==='players';
      const choices=element('div',undefined,'scopeOptions');
      box.replaceChildren(heading(storageNames[kind]),p('정리할 범위를 선택하면 삭제 전에 대상 건수를 확인할 수 있습니다.'));
      if(player)box.append(p('검색 조건과 관계없이 서버 전체에 적용합니다. 이용 제한과 연결된 보호 기록은 제외합니다.'));
      for(const scope of (player?['before','shared']:['expired','all'])){
        const btn=control(scopes[scope],()=>preview(kind,scope));
        btn.classList.add('storageChoice');
        const option=element('div');
        option.append(btn,element('small',{
          before:'오늘 0시 이전 기록만 정리합니다. 오늘 접속이 포함된 누적 기록은 유지됩니다.',
          shared:'최근 30일간 여러 핸들이 사용한 IP의 기록입니다. 오늘 기록도 포함됩니다.',
          expired:'자동 정리 대상만 지금 삭제합니다.',
          all:'보관 기간이 남은 기록도 포함됩니다.'
        }[scope]));
        choices.append(option);
      }
      box.append(choices,line(cancel()));
    }
    async function preview(kind,scope){
      busy('삭제 대상 확인 중…');
      try{
        const data=await api('storage/preview',{kind,scope});
        if(!live())return;
        box.replaceChildren(heading(storageNames[kind]),p(scopes[scope]),element('strong',data.n?((kind==='players'?fmt.format(data.people)+'명 · ':'')+count(data.n)+' 삭제 예정'):'삭제할 기록이 없습니다.','storageTotal'));
        if(kind==='players')box.append(p('접속·인증 등 활동 기록 기준입니다. 이용 제한과 해제 이력은 유지됩니다.'+(scope==='shared'?' 오늘 기록 '+count(data.today)+'이 포함됩니다.':'')));
        if(kind==='management')box.append(p('삭제 요청 처리 내역과 기록 삭제 사유도 함께 지워집니다. 명예의 전당 원본은 유지됩니다.'));
        if(kind==='notices')box.append(p('알림만 지웁니다. 건의사항과 이용 제한 원본은 유지됩니다.'));
        if(data.n)box.append(p('삭제 후에는 되돌릴 수 없습니다.'));
        const actions=line(cancel(),control('이전',()=>choose(kind)));
        if(data.n)actions.append(moderationButton('삭제 확정',async()=>{
          busy('정리 중…');
          try{
            const result=await api('storage/remove',{kind,scope,...data,confirm:true});
            if(!live())return;
            if(kind==='players'){state.moderation.playerDetail=null;listState('player-visits').page=1;}
            state.summaryAt=null;invalidateLists();void refresh(true);
            box.replaceChildren(heading(count(result.removed)+' 삭제 완료'),line(control('닫기',close)));
          }catch(e){error(e);}
        },'nx-admin-danger'));
        box.append(actions);
      }catch(e){error(e);}
    }
    function start(){choose(initialKind);}
    dialog.append(box);dialog.addEventListener('close',close,{once:true});box.addEventListener('close',close);start();
  }
  get('nxClearPlayers').addEventListener('click',()=>storageDialog('players'));

  function decisionSheet(title){
    const sheet=element('dialog',undefined,'actionSheet');
    sheet.setAttribute('aria-label',title);
    sheet.addEventListener('cancel',e=>{
      e.preventDefault();e.stopPropagation();
      [...sheet.querySelectorAll('button')].find(b=>b.textContent.trim()==='취소')?.click();
    });
    queueMicrotask(()=>{if(sheet.isConnected&&!sheet.open&&!sheet.hidden&&sheet.closest('[hidden]')===null){
      sheet.showModal();sheet.scrollTop=0;
    }});
    return sheet;
  }
  const reasonSheet=element('dialog',undefined,'reasonSheet');
  reasonSheet.setAttribute('aria-labelledby','reasonHeading');
  dialog.append(reasonSheet);
  const closeReason=()=>{if(reasonSheet.open)reasonSheet.close();reasonSheet.replaceChildren();};
  reasonSheet.addEventListener('cancel',event=>{event.preventDefault();closeReason();});
  function reasonPreview(reason,title){
    const wrapper=element('div',undefined,'reasonPreview');
    const preview=element('span',reason||'사유 없음','reasonExcerpt');
    wrapper.append(preview);
    if(reason){
      const read=button('전문 보기',()=>{
        const panel=element('section'),heading=element('h3','제한 사유'),close=button('닫기',closeReason,'nx-admin-control');
        heading.id='reasonHeading';
        panel.append(heading,element('small',title),element('p',reason,'nx-admin-reason-text'),close);
        reasonSheet.replaceChildren(panel);reasonSheet.showModal();close.focus({preventScroll:true});
      },'reasonRead');
      read.setAttribute('aria-label',title+' 사유 전문 보기');
      read.hidden=true;wrapper.append(read);
      const check=()=>{read.hidden=preview.scrollHeight<=preview.clientHeight+1;};
      const observer=new ResizeObserver(check);
      observer.observe(preview);
      requestAnimationFrame(check);
    }
    return wrapper;
  }
  function restrictionStatus(entry) {
    if(entry.releasedAt)return '해제';
    return entry.endsAt===null||entry.endsAt>Date.now()?'제한 중':'만료';
  }
  function actionMembers(entry){return entry.members?.length?entry.members:[entry];}
  function actionNumber(entry){return '조치 #'+(entry.ipId?'IP'+entry.ipId:actionMembers(entry)[0].id);}
  function actionHeading(root){
    const labels=['플레이어','상태','기간','제한 대상','관리'];
    const head=element('div',undefined,'actionLabels');
    for(const title of labels)head.append(element('span',title));
    root.append(head);
  }
  function actionName(person,index){
    const name=element('span',undefined,'actionName'+(index?' companion':''));
    name.append(element('strong',person.player||'이름 기록 없음'),element('small',person.handle));
    return name;
  }
  function actionDialog(entry,mode,current,preferred){
    if(dialog.querySelector('.actionDialog[open]'))return;
    const request=entry.requests?.find(r=>r.requestId===state.inlineRequest);
    if(mode==='release'&&!preferred&&request&&!request.network)preferred=request.handle;
    const members=actionMembers(entry),limited=m=>restrictionStatus(m)==='제한 중';
    const live=members.filter(limited),detail=mode==='detail',edit=mode==='reason',remove=mode==='remove',release=mode==='release';
    const title={detail:'이용 제한 상세',reason:'이용 제한 수정',release:'이용 제한 해제',remove:'이용 제한 삭제'}[mode];
    const sheet=element('dialog',undefined,'actionSheet actionDialog'),header=element('div',undefined,'actionTitle');
    const anchor=document.activeElement,offset=scroll.scrollTop;
    const close=()=>{if(!sheet.hasAttribute('aria-busy'))sheet.close();};
    const cross=button('',close,'actionClose');cross.setAttribute('aria-label','닫기');cross.append(icon('close'));
    header.append(element('strong',title),cross);sheet.append(header);
    sheet.setAttribute('aria-label',title);
    sheet.addEventListener('cancel',e=>{e.preventDefault();e.stopPropagation();close();});
    sheet.addEventListener('close',()=>{
      sheet.remove();
      if(tab!=='restrictions'||current.mode!=='release'||!token())return;
      scroll.scrollTop=offset;
      const target=anchor?.isConnected?anchor:get('nxRestrictionRows').querySelector('[data-action-id="'+entry.id+'"] .actionInfo');
      target?.focus({preventScroll:true});
    },{once:true});
    const summary=element('div',undefined,'actionMeta');
    summary.append(element('strong',restrictionPeriod(entry,restrictionStatus(entry))[0][1]),ipBadge(restrictionStatus(entry),live.length?'red':'green'),element('small',actionNumber(entry)),element('time',formatDate(entry.createdAt,true)+' 등록'));
    sheet.append(summary);
    const people=element('div',undefined,'actionPeople'),checks=[],lines=new Map();
    if(detail)people.classList.add('actionDetails');
    for(const [index,m] of members.entries()){
      if((release||edit)&&!limited(m))continue;
      const choose=release&&live.length>1;
      const line=element(choose?'label':'div',undefined,'actionPerson');
      if(choose){
        const box=element('input');box.type='checkbox';box.value=String(m.id);
        box.checked=preferred?m.handle===preferred:true;checks.push(box);line.append(box);
      }
      line.append(element('small',index?'추가':'대표'),actionName(m,0),element('small','#'+m.id));
      people.append(line);
      if(detail){lines.set(m.handle,line);if(index)line.classList.add('companion');}
      if(detail&&m.releasedAt)people.append(element('small',formatDate(m.releasedAt,true)+' 해제'+(m.releaseReason?' · '+m.releaseReason:''),'actionText'));
      if(detail&&m.reason!==entry.reason)people.append(element('small','등록 당시 사유 · '+displayReason(m.reason,members),'actionText'));
    }
    if(entry.ips?.length){
      for(const ip of new Set(entry.ips)){
        const address=element('div',undefined,'actionPerson actionIp'),label=element('small','조치 IP');
        address.append(label,element('strong',ip));people.append(address);
        if(detail)void primaryHandles(ip).then(handles=>{
          if(!sheet.open)return;
          const matches=members.filter(m=>handles.has(m.handle));
          if(!matches.length)return;
          label.textContent='대표 IP';
          lines.get(matches[0].handle).append(address);
        });
      }
    }
    sheet.append(people);
    if(detail){
      if(entry.endsAt)sheet.append(element('small','만료 일시 '+formatDate(entry.endsAt,true)));
      if(entry.autoId)sheet.append(element('small','자동 제한 #'+entry.autoId));
      sheet.append(element('h4','등록 사유'),element('p',displayReason(entry.reason,members),'actionText'));
      if(entry.attempts?.length)sheet.append(element('h4','우회 시도'),element('p',entry.attempts.map(m=>m.player+' · '+m.handle).join('\n'),'actionText'));
      if(members.some(m=>m.attemptCount>1))sheet.append(element('small','누적 제한 · '+members.map(m=>m.player+' '+(m.attemptCount||1)+'회').join(', ')));
    }else{
      const controls=element('div',undefined,'nx-admin-row-controls'),warning=element('small',undefined,'actionWarning');
      const commit=moderationButton(edit?'저장':remove?'삭제':'해제',submit,'nx-admin-control '+(remove?'nx-admin-danger':'nx-admin-success'));
      const cancel=moderationButton('취소',close);
      controls.append(cancel,commit);
      const field=remove?null:reasonField(edit?'등록 사유':'해제 사유 (선택)',edit?entry.reason:'',()=>{},commit,'restrictions/'+entry.id+'/'+mode);
      const input=field?.querySelector('textarea');
      const selected=()=>checks.length?checks.filter(box=>box.checked).map(box=>Number(box.value)):live.map(m=>m.id);
      const update=()=>{
        const count=selected().length;
        commit.disabled=(release&&!count)||!!(input&&!checkReason(input,field.querySelector('.reasonCount')));
        warning.textContent=remove?(live.length?'적용 중인 제한을 해제하고 이 조치의 기록을 삭제합니다.':'이 조치의 기록을 삭제합니다. 복구할 수 없습니다.'):
          release&&entry.autoId?'연결된 자동 제한도 해제됩니다.':
          release&&entry.ips?.length&&count?(count<live.length?'선택하지 않은 핸들과 IP 제한은 유지됩니다.':entry.separateActive?'별도 IP 제한은 유지됩니다.':''):'';
        warning.hidden=!warning.textContent;
      };
      for(const box of checks)box.addEventListener('change',update);
      input?.addEventListener('input',update);update();sheet.append(warning);
      if(field)sheet.append(field);
      sheet.append(controls);
      async function submit(){
        if(commit.disabled||current.busy||!token())return;
        const ids=remove?members.map(m=>m.id):selected();
        const id=release?ids[0]:entry.id;
        const body=remove?{removeActive:true}:{reason:input.value.trim()};
        if(release&&request&&!request.network&&ids.length===1&&ids[0]===request.targetId)body.requestId=request.requestId;
        else if(!edit&&(members.length>1||entry.ipId))body.ids=ids;
        const focus={type:mode,inline:true,entry};
        sheet.setAttribute('aria-busy','true');
        sheet.querySelectorAll('button,input,textarea').forEach(el=>el.disabled=true);
        await mutateModeration('restrictions','restrictions/'+id+'/'+mode,body,focus);
        if(!sheet.isConnected)return;
        sheet.removeAttribute('aria-busy');
        if(focus.done){close();return;}
        sheet.querySelectorAll('button,input,textarea').forEach(el=>el.disabled=false);update();
        sheet.scrollTop=0;
      }
    }
    get('adminPanel').append(sheet);sheet.showModal();sheet.scrollTop=0;
  }
  function showTargetCounts(node,handles,ips){
    node.replaceChildren(element('span','핸들'),element('strong',fmt.format(handles)));
    if(ips)node.append(element('span','IP'),element('strong',fmt.format(ips)));
  }
  function renderRestriction(entry,current){
    const members=actionMembers(entry),row=element('article',undefined,'actionRecord');
    row.dataset.actionId=entry.id;
    const status=restrictionStatus(entry),active=status==='제한 중',live=members.filter(m=>restrictionStatus(m)==='제한 중');
    const info=element('button',undefined,'actionInfo');info.type='button';info.setAttribute('aria-label',[actionNumber(entry),...members.map(m=>m.player||m.handle),'이용 제한 상세'].join(' '));
    info.disabled=current.busy;info.setAttribute('aria-haspopup','dialog');
    members.forEach((m,i)=>{
      const name=actionName(m,i);
      if(members.length>1)name.firstElementChild.append(element('span',i?'추가':'대표','playerRole'));
      if(active&&m.releasedAt)name.append(element('small','해제'));
      info.append(name);
    });
    if(entry.ips?.length){
      const address=element('span',undefined,'actionAddress');
      address.append(element('small','IP'),element('span',entry.ips[0]));info.firstElementChild.after(address);
    }
    const stateCell=element('span',undefined,'actionStatus');
    stateCell.append(ipBadge(active?'제한 중':status==='해제'?'해제 완료':'기간 만료',active?'red':'green'),element('small',actionNumber(entry)));
    const identity=element('div',undefined,'actionIdentity');identity.append(info);
    const period=restrictionPeriod(entry,status)[0][1],bar=element('div',undefined,'actionTools');
    const make=(label,glyph,mode,extra='')=>{
      const control=moderationButton(label,()=>actionDialog(entry,mode,current),'nx-admin-control '+extra,current.busy);
      if(!control.querySelector('svg'))control.prepend(icon(glyph));
      control.dataset.change=mode;bar.append(control);
    };
    if(active){make('수정','pencil','reason');make('해제','unlock','release','nx-admin-success');}
    else bar.append(moderationButton('재등록',()=>openRestrictionLookup(entry.handle),'nx-admin-control nx-admin-warn',current.busy));
    make('삭제','deletion','remove','nx-admin-danger');
    const scope=element('span',undefined,'actionScope');
    showTargetCounts(scope,active?live.length:members.length,entry.ips?.length);
    row.append(identity,stateCell,
      element('span',period,'actionPeriod'),scope,bar);
    row.addEventListener('click',event=>{
      if(!current.busy&&!event.target.closest('.actionTools button,.requestFlag,.inlineRequest'))actionDialog(entry,'detail',current);
    });
    appendRequests(row,info,entry,current);
    return row;
  }
  function visitTime(value,scope){
    const date=Number.isFinite(Number(value))&&value?formatDate(Number(value)):'—';
    return scope==='today'?date.split(' ').pop():date;
  }
  function restrictionDeleteControl(path,current){
    const armed=current.removeConfirm?.path===path&&current.removeConfirm.until>Date.now();
    const control=moderationButton(armed?'삭제 확정':'삭제',()=>{
      if(!armed){current.ipConfirm='';const confirmation={path,until:Date.now()+30000};current.removeConfirm=confirmation;renderModeration('restrictions');get('nxRestrictionListing').querySelector('.removeDecision')?.scrollIntoView({block:'nearest'});setTimeout(()=>{if(current.removeConfirm===confirmation){current.removeConfirm=null;if(tab==='restrictions')renderModeration('restrictions');}},30000);return;}
      if(current.removeConfirm?.path!==path||current.removeConfirm.until<=Date.now()){current.removeConfirm=null;renderModeration('restrictions');return;}
      current.removeConfirm=null;void useModeration('restrictions',async(c,epoch)=>{const result=await api(path,{removeActive:true});if(!active(epoch))return;if(!result.ok)throw Error('삭제 결과를 확인하지 못했습니다.');invalidateLists();state.summaryAt=null;const [type,id]=path.split('/');if(type==='restrictions'){const data=listState('restrictions');data.rows=data.rows.filter(row=>row.id!==Number(id));}else if(c.ipData){const group=type==='auto-restrictions'?'autos':'ips';c.ipData[group]=c.ipData[group].filter(row=>row.id!==Number(id));}let message=result.message||'삭제 완료';try{await fetchModeration('restrictions',epoch);}catch{message+=' · 목록을 다시 조회해 주세요.';}note('nxRestrictionNote',message,'ok');void refresh(false);});
    },'nx-admin-control nx-admin-danger'+(armed?' nx-admin-confirm-danger':''),current.busy);
    if(!armed)return control;
    const box=decisionSheet('제한 기록 삭제');box.classList.add('removeDecision');
    box.append(element('strong','이 제한 기록을 삭제할까요?'));
    box.append(element('small','복구 불가 · 적용 중인 제한도 해제'),
      moderationButton('취소',()=>{current.removeConfirm=null;renderModeration('restrictions');},undefined,current.busy),control);
    return box;
  }
  async function releaseFromHistory(entry){
    const current=state.moderation;
    if(current.busy||!token())return;
    current.playerDetail=null;current.mode='release';current.focus.restrictions=null;closeKindMenu();clearTimeout(searchTimer);
    const data=listState('restrictions');data.filter='all';data.category='all';current.ipPage=1;data.q=entry.handle;data.page=1;get('nxRestrictionSearch').elements.q.value=entry.handle;
    invalidateLists();
    await useModeration('restrictions',async(c,epoch)=>{
      await fetchModeration('restrictions',epoch);
      if(!active(epoch)||tab!=='restrictions'||c.mode!=='release')return;
      const matches=data.rows.filter(row=>actionMembers(row).some(m=>(entry.id==null||m.id===entry.id)&&m.handle===entry.handle&&restrictionStatus(m)==='제한 중'));
      if(matches.length>1){note('nxRestrictionNote','목록에서 해제할 제한을 선택하세요.','warn');return;}
      const target=matches[0];
      if(!target){note('nxRestrictionNote','현재 적용 중인 제한이 없습니다.','warn');return;}
      actionDialog(target,'release',c,entry.handle);
    });
  }
  function detailList(fields,style='nx-admin-restriction-detail') {
    const details=element('dl',undefined,'adminFacts '+style);
    for(const [label,value] of fields)details.append(element('dt',label),element('dd',value));
    return details;
  }
  function restrictionPeriod(entry,status) {
    if(entry.endsAt===null)return [['제한 기간',entry.reviewable?'임시':'영구']];
    return [['제한 기간',Math.max(1,Math.floor((entry.endsAt-entry.createdAt)/86400000))+'일'],
      [status==='만료'?'만료 일시':'만료 예정',formatDate(entry.endsAt,true)]];
  }
  function restrictionDetails(entry,includeStatus=true,status=restrictionStatus(entry)) {
    return detailList([['등록 번호','#'+entry.id],...(includeStatus?[['현재 상태',status]]:[]),
      ...restrictionPeriod(entry,status),['등록 일시',formatDate(entry.createdAt,true)],['등록 사유',entry.reason||'입력 없음'],
      ...(entry.releasedAt?[['해제 일시',formatDate(entry.releasedAt,true)],['해제 사유',entry.releaseReason||'입력 없음']]:[]),
      ...(entry.ips?.length?[['정지 IP',entry.ips.join(', ')]]:[]),...(entry.autoId?[['자동 제한','#'+entry.autoId]]:[]),
      ...(entry.attempts?.length?[['우회 시도',entry.attempts.map(item=>(item.player||'-')+' · '+item.handle).join(', ')]]:[])]);
  }
  function renderRestrictionFocus(target,focus,current) {
    const goBack=()=>changeFocus('restrictions',null,focus.offset);
    const cancel=()=>{
      if(focus.type==='register'){changeFocus('restrictions',null,focus.offset);return;}
      if(focus.type==='release'&&focus.fromDetail&&!focus.done)changeFocus('restrictions',{...focus,type:'detail',reason:''});
      else goBack();
    };
    const bar=element('div',undefined,'nx-admin-line nx-admin-focus-bar'), controls=element('div',undefined,'nx-admin-actions nx-admin-focus-actions');
    if(focus.type==='register'){const cancelButton=moderationButton('취소',cancel,undefined,current.busy);controls.append(cancelButton);target.append(controls);}else{bar.append(backControl(cancel,current.busy),controls);target.append(bar,targetIdentity(focus.entry));}
    if(focus.type==='history'){
      target.append(element('h3','이력 · 누적 '+fmt.format(focus.entry.attemptCount??focus.rows.length)+'회'));
      if(focus.done)target.append(element('p',focus.done,'nx-admin-note'));
      if(focus.rows.length)listHeader(target,'restriction-entries','제한 정보','상태','관리');
      for(const entry of focus.rows){
        const status=restrictionStatus(entry),{row,head}=rowHeader('#'+entry.id,'');
        const actions=element('div',undefined,'nx-admin-actions');
        actions.append(element('small',status,status==='제한 중'?'nx-admin-restriction-active':undefined));
        if(status!=='제한 중'){
          const buttons=element('div',undefined,'nx-admin-row-controls');
          if(focus.removeId===entry.id)buttons.append(moderationButton('취소',()=>{focus.removeId=null;renderModeration('restrictions');},undefined,current.busy),moderationButton('삭제 확정',()=>void removeRestrictionHistory(focus,entry),'nx-admin-control nx-admin-danger nx-admin-confirm-danger',current.busy));
          else buttons.append(deleteButton(()=>{focus.removeId=entry.id;renderModeration('restrictions');},current.busy,'이력 삭제'));
          actions.append(buttons);
        }
        head.append(actions);
        if(focus.removeId===entry.id)row.append(element('p','삭제하면 복구할 수 없으며 누적 횟수가 감소합니다.','nx-admin-danger nx-admin-delete-warning'));
        row.append(detailList([...restrictionPeriod(entry,status),['등록 일시',formatDate(entry.createdAt,true)],['등록 사유',entry.reason||'입력 없음'],
          ...(entry.releasedAt?[['해제 일시',formatDate(entry.releasedAt,true)],['해제 사유',entry.releaseReason||'입력 없음']]:[])],'nx-admin-restriction-meta'));
        target.append(row);
      }
      renderPagination(get('nxRestrictionEntryPages'),listState('restriction-entries'),page=>void openRestrictionHistory(focus.entry,focus,page));
      return;
    }
    if(focus.type==='detail'){
      const entry=focus.entry;
      target.append(element('h3','제한 상세 · 누적 '+fmt.format(entry.attemptCount||1)+'회'));
      target.append(restrictionDetails(entry));
      controls.append(moderationButton('해제',()=>changeFocus('restrictions',{...focus,type:'release',fromDetail:true}),'nx-admin-control nx-admin-success',current.busy));
      return;
    }
    if(focus.type==='register'){
      const subject=focus.direct?['IP 전체 제한',focus.entry.observedIp]:['제한 핸들',focus.entry.player+' · '+focus.entry.handle];
      target.append(element('h3','최종 등록 정보'),detailList([subject,...(focus.pairedIp?[['IP 전체 제한',focus.pairedIp+' · 해당 IP의 모든 접속에 적용']]:[]),['제한 기간',focus.period],['등록 사유',focus.reason||'입력 없음']],'nx-admin-reason-text'));
      const body=focus.direct?{ip:focus.entry.observedIp,reason:focus.reason}:{handle:focus.entry.handle,player:focus.entry.player,unit:focus.unit,amount:focus.amount,reason:focus.reason,ips:focus.pairedIp?[focus.pairedIp]:[],scope:focus.pairedIp?'paired':'handle'};
      if(!focus.done)controls.append(moderationButton(focus.direct?'IP 전체 제한 확정':focus.pairedIp?'핸들 + IP 제한 확정':'핸들 제한 확정',()=>void mutateModeration('restrictions',focus.direct?'ip-restrictions':'restrictions',body,focus),'nx-admin-control nx-admin-danger',current.busy));

    }else{
      target.append(element('h3','제한 상세 · 누적 '+fmt.format(focus.entry.attemptCount||1)+'회'),restrictionDetails(focus.entry,true,focus.done?'해제':restrictionStatus(focus.entry)));
      if(!focus.done){
        const commit=moderationButton('제한 해제 확정',()=>void mutateModeration('restrictions',
          'restrictions/'+focus.entry.id+'/release',{reason:focus.reason?.trim()||''},focus),'nx-admin-control nx-admin-success',current.busy);
        target.append(reasonField('해제 사유 (선택)',focus.reason,value=>{focus.reason=value;},commit,'restrictions/'+focus.entry.id+'/release'));
        controls.append(commit);
      }else target.append(element('p','해제 사유 · '+(focus.reason?.trim()||'미입력')));
    }
    if(focus.done)target.append(element('p',focus.done,'nx-admin-note'));
  }
  function renderModeration(key) {
    const current=state.moderation, focus=current.focus[key], records=key==='records';
    const inline=Boolean(focus?.inline), fullFocus=Boolean(focus)&&!inline;
    const [rows,,more]=moderationViews[key], root=get(rows);
    if(!records)get('nxRestrictionEntryPages').hidden=true;
    const target=records?null:get('nxRestrictionFocus');
    if(target){target.replaceChildren();target.hidden=!fullFocus;}
    const data=listState(listKey(key));
    renderPagination(get(more),data,page=>void loadModeration(key,page));
    if(focus||(!records&&current.mode==='release'&&['ip','auto'].includes(data.category)))get(more).hidden=true;
    if(records){
      for(const b of dialog.querySelectorAll('[data-management-tab]')){
        b.setAttribute('aria-pressed',String(!state.recordTarget&&(b.dataset.managementTab==='deletions')===state.pendingOnly));
      }
      renderListHeading('nxRecordHeading',state.recordTarget?(state.pendingOnly?'해당 삭제 요청':'해당 기록'):state.pendingOnly?'승인 대기':'전체 기록');get('nxRecordHeading').closest('.nx-admin-list-toolbar').hidden=fullFocus;renderListForm('records','nxRecordSearch',data);
      get('nxRecordSearch').hidden=Boolean(focus);
      get('nxRecordListing').hidden=fullFocus;
    }else{
      const register=current.mode==='register',release=current.mode==='release',players=current.mode==='players';
      renderListHeading('nxRestrictionHeading',register?'이용 제한 등록':release?'이용 제한 해제':players?'플레이어 '+(Number.isFinite(data.players30)?fmt.format(data.players30)+'명':'—'):'이력');restrictionToggle(current.mode);
      renderReviews();const kinds=get('releaseKinds');kinds.hidden=!release||Boolean(focus);
      for(const item of kinds.querySelectorAll('button')){
        item.disabled=current.busy;
        item.setAttribute('aria-pressed',String(item.dataset.releaseKind===(data.category||'all')));
      }
      const scope=get('nxPlayerScope');scope.hidden=!players||fullFocus;
      get('nxClearPlayers').disabled=current.busy;
      for(const control of scope.querySelectorAll('[data-player-scope]')){control.setAttribute('aria-pressed',String(control.dataset.playerScope===current.playerScope));control.disabled=current.busy;}
      renderPlayerCounts();
      get('nxPlayerScopeCount').textContent=players&&data.loaded&&data.q?'검색 결과 '+fmt.format(data.rows.reduce((n,r)=>n+actionMembers(r).length,0))+'명 · 현재 페이지':'';
      get('nxRestrictionSearch').elements.q.placeholder='플레이어 · 핸들 · IP 검색';
      get('nxRestrictionHistoryToggle').closest('.nx-admin-list-toolbar').hidden=fullFocus;renderListForm('restrictions','nxRestrictionSearch',data);
      renderHistoryTools('restrictions',current.mode==='history'&&!focus,current.busy);get('nxRestrictionForm').hidden=!register||fullFocus;
      get('nxRestrictionListing').hidden=fullFocus;get('nxRestrictionSearch').hidden=register||Boolean(focus);
      const ipPane=get('nxRestrictionIpPane'),listing=get('nxRestrictionListing');if(register){if(ipPane.parentElement===listing)listing.parentElement.before(ipPane);}else if(ipPane.parentElement!==listing)listing.append(ipPane);ipPane.hidden=Boolean(fullFocus);if(!fullFocus)renderIpPane(current);
      for(const control of dialog.querySelectorAll('#nxRestrictionForm input,#nxRestrictionForm button,#nxRestrictionSearch button'))control.disabled=Boolean(inline)||current.busy;
      if(register&&!inline)get('nxRestrictionHandle').disabled=false;
      get('nxRestrictionSearch').elements.q.disabled=Boolean(inline); // Keep focus and the soft keyboard while results load.
      const player=current.verified;
      get('nxRestrictionFields').hidden=!player;
      get('nxRestrictionLookup').setAttribute('aria-label',player?'대상 다시 조회':'대상 조회');
      get('nxRestrictionIdentity').replaceChildren();
      renderIpPicks(player,current,Boolean(inline));
      get('nxRestrictionAmount').disabled=Boolean(inline)||current.busy||['permanent','review'].includes(current.unit);
      get('nxRestrictionAmount').hidden=['permanent','review'].includes(current.unit);
      for(const control of dialog.querySelectorAll('[data-restriction-unit]'))
        {control.disabled=Boolean(inline)||current.busy||current.scope==='ip';control.setAttribute('aria-pressed',String(control.dataset.restrictionUnit===current.unit));}
      if(fullFocus&&focus.type!=='register')renderRestrictionFocus(target,focus,current);
      target.classList.toggle('registrationReview',focus?.type==='register');
      if(register&&focus?.type==='register'){
        target.hidden=false;
        const sheet=decisionSheet('이용 제한 등록');target.append(sheet);
        renderRestrictionFocus(sheet,focus,current);sheet.append(sheet.querySelector('.nx-admin-focus-actions'));
      }
      updateRestrictionReview(current);if(register){const selected=Boolean(player)||Boolean(current.ipQuery)||Boolean(current.playerQuery);get('nxRestrictionListing').hidden=selected;if(selected)get(more).hidden=true;}
      get('nxRestrictionClear').hidden=!get('nxRestrictionHandle').value;
    }
    if(!authToken||fullFocus){root.replaceChildren();return;}
    const inRelease=!records&&current.mode==='release';
    if(inRelease&&data.loadFailed){
      root.replaceChildren(emptyMessage('기록 조회에 실패했습니다.'),moderationButton('다시 조회',()=>void loadModeration('restrictions'),undefined,current.busy));
      return;
    }
    const entries=inRelease&&(['ip','auto'].includes(data.category)||data.releaseKey!==releaseKey(data))?[]:!records&&current.mode==='register'&&data.q!==get('nxRestrictionHandle').value.trim()?[]:data.rows;
    const history=!records&&current.mode==='history';
    const hasIpRecords=!records&&['release','history'].includes(current.mode)&&current.ipData?.key===releaseKey(data)&&
      Boolean(current.ipData.ips?.length||current.ipData.autos?.length);
    if(!entries.length&&hasIpRecords){
      root.replaceChildren();
    }else if(!entries.length){
      root.replaceChildren(emptyMessage(current.busy?'조회 중…':records?(state.recordTarget?'이미 처리되었거나 삭제된 기록입니다.':'표시할 기록이 없습니다.'):
        history?'이용 제한 이력이 없습니다.':current.mode==='register'?data.q?'일치하는 플레이어가 없습니다.':'조회 결과 없음':current.mode==='players'?'방문 기록이 없습니다.':'이용 제한 기록이 없습니다.'));
    }else if(!records&&current.mode==='players'){
      root.replaceChildren();
      if(!current.playerDetail){
        if(current.playerScope==='shared'){
          const heading=groupHeading('공유 IP 사용 이력',data.total);
          heading.classList.add('sharedReview');heading.querySelector('small').textContent=fmt.format(data.total)+'명';root.append(heading);
        }
        listHeader(root,'player-visits','플레이어','대표 IP','IP 수','방문','상태','최근 접속');
      }
      root.append(...entries.map(entry=>renderIpPlayer(entry,current)));
    }else if(!records&&current.mode==='register'){
      root.replaceChildren();listHeader(root,'ip-players','플레이어','IP · 최근 시각');
      root.append(...entries.map(entry=>renderIpPlayer(entry,current)));
    }
    else {root.replaceChildren();
      if(records){
        listHeader(root,'records',['플레이어 · 핸들','난이도 · 모드','고행 · 라운드/층','DPS · 달성률'],'시간 · 관리');
        root.append(...entries.map(entry=>renderManagedRecord(entry,current)));
      }else{
        const heading=groupHeading('핸들 제한',entries.length);
        const people=entries.reduce((n,r)=>n+actionMembers(r).length,0);
        if(people!==entries.length)heading.querySelector('small').append(' · '+people+'명');
        root.append(heading);root.dataset.listLayout='actions';actionHeading(root);
        root.append(...entries.map(entry=>renderRestriction(entry,current)));
      }
    }
    const opened=!records&&current.mode==='players'?current.playerDetail:null;
    if(opened)detailStrip(key,root,opened);
    if(key==='restrictions'&&current.mode==='register'&&!current.verified&&!current.playerQuery&&!current.busy&&!get('nxRestrictionHandle').value.trim()){
      const guide=element('section',undefined,'lookupGuide');
      const players=button('플레이어 목록에서 선택',()=>selectRestrictionTab('players'),'lookupPlayers');
      players.prepend(icon('players'));guide.append(players);root.replaceChildren(guide);
    }
  }
  async function useModeration(key,work,reading=false) {
    const current=state.moderation,epoch=generation;
    if(current.busy||!token())return;
    current.busy=true;current.reading=reading;note(moderationViews[key][1]);renderModeration(key);
    try{await work(current,epoch);}
    catch(error){if(active(epoch)){
      note(moderationViews[key][1],error.message,'error');
      if(dialog.querySelector('dialog.actionSheet[open]'))current.actionError=error.message;
    }}
    finally{
      if(epoch===generation){
        current.busy=false;current.reading=false;renderModeration(key);
        if(current.actionError){
          const target=dialog.querySelector('dialog.actionSheet');
          if(target){target.querySelector('[role=alert]')?.remove();const msg=element('p',current.actionError,'nx-admin-danger');msg.setAttribute('role','alert');target.prepend(msg);}
          current.actionError=null;
        }
        queueMicrotask(flushDestination);
        if(current.nextView){
          const next=current.nextView;current.nextView=null;current.queued=null;
          dialog.removeAttribute('aria-busy');next();return;
        }
        const queued=current.queued;current.queued=null;
        if(queued&&tab===queued.key&&(queued.key!=='records'||state.management==='records'))void loadModeration(queued.key,queued.page,queued.query);
      }
    }
  }
  async function fetchIpRestrictions(current){
    current.ipConfirm='';
    const stateData=listState('restrictions'),{q,filter,category='all'}=stateData,key=releaseKey(stateData);
    if(category==='handle'){current.ipData=null;return;}
    const params=new URLSearchParams({unified:'1',handleFirst:'1',page:current.ipPage,q,filter,category});
    let data=await api('ip-restrictions?'+params);if(!data.autos.length&&!data.ips.length&&current.ipPage>1){current.ipPage--;params.set('page',current.ipPage);data=await api('ip-restrictions?'+params);}current.ipData={...data,key};
  }
  async function fetchModeration(key,epoch){
    const list=listKey(key),data=listState(list);data.loading=true;
    if(list==='restrictions'){
      const current=state.moderation;
      data.loadFailed=false;
      if(data.releaseKey!==releaseKey(data)){
        data.releaseKey=releaseKey(data);data.rows=[];data.loaded=false;current.ipData=null;
        current.ipPage=1;current.removeConfirm=null;renderModeration(key);
      }
      try{
        if(!['ip','auto'].includes(data.category))await fetchList(list,{includeEnded:'1',sets:'1'});
        if(active(epoch))await fetchIpRestrictions(current);
      }catch(error){data.loadFailed=true;current.ipData=null;data.loaded=false;throw error;}
      finally{if(active(epoch))data.loading=false;}
      return;
    }
    try{if(list==='ip-players'&&!data.q){Object.assign(data,{rows:[],total:0,overallTotal:0,loaded:true,displayPage:1});return;}await fetchList(list,list==='ip-players'?{searchOnly:'1'}:list==='player-visits'?{sets:'1',scope:state.moderation.playerScope,day:Math.floor((Date.now()+32400000)/86400000)}:list==='records'?{...(state.pendingOnly?{pending:'1'}:{}),...(state.recordTarget?{target:state.recordTarget}:{})}:{});if(key==='restrictions'&&['release','history'].includes(state.moderation.mode)&&active(epoch))await fetchIpRestrictions(state.moderation);}
    finally{if(active(epoch))data.loading=false;}
  }
  async function loadModeration(key,page=listState(listKey(key)).page,newQuery){
    const current=state.moderation;
    if(current.focus[key])return;
    if(key==='restrictions'&&tab===key&&current.mode==='register'&&!current.busy&&!current.verified&&newQuery===undefined&&!get('nxRestrictionHandle').value){
      const draft=drafts.get('register');
      if(draft?.query && draft.handle===undefined){
        get('nxRestrictionHandle').value=draft.query;
      }else if(draft?.query){
        current.observedIp=draft.observedIp||'';
        get('nxRestrictionHandle').value=draft.query;
        return lookupRestriction();
      }
    }
    if(key==='records'){state.recordConfirm=null;}
    if(current.busy){current.queued={key,page,query:newQuery};return;}
    const data=listState(listKey(key));
    if(key==='restrictions'&&current.mode!=='register'&&newQuery===undefined&&!data.q&&!data.loaded&&page===1){
      data.q=drafts.get('search/'+listKey(key))||'';
      get('nxRestrictionSearch').elements.q.value=data.q;
    }
    if(key==='restrictions'&&current.mode==='release'){current.removeConfirm=null;current.ipConfirm='';}if(key==='restrictions'&&current.mode==='players'&&(page!==data.page||newQuery!==undefined&&newQuery!==data.q))current.playerDetail=null;data.page=page;if(newQuery!==undefined){if(key==='records')state.recordTarget=null;if(data.q!==newQuery)current.ipPage=1;data.q=newQuery;}
    await useModeration(key,async(_,epoch)=>{await fetchModeration(key,epoch);},true);
  }
  async function openRestrictionHistory(entry,focus,page=1){
    const offset=focus?.offset??scroll.scrollTop;
    await useModeration('restrictions',async (_,epoch)=>{
      if(!focus)state.lists['restriction-entries']=undefined;
      const data=listState('restriction-entries');data.page=page;data.loading=true;
      try{await fetchList('restriction-entries',{handle:entry.handle});
        if(active(epoch))changeFocus('restrictions',{type:'history',entry:focus?.entry||entry,rows:data.rows,offset,done:focus?.done},focus?scroll.scrollTop:0);
      }finally{if(active(epoch))data.loading=false;}
    });
  }
  async function removeRestrictionHistory(focus,entry){
    if(restrictionStatus(entry)==='제한 중'||focus.removeId!==entry.id)return;
    await useModeration('restrictions',async(_,epoch)=>{
      const result=await api('restrictions/'+entry.id+'/remove',{});
      if(!active(epoch))return;if(!result.ok)throw Error('삭제 결과를 확인하지 못했습니다.');
      focus.removeId=null;focus.rows=focus.rows.filter(row=>row.id!==entry.id);focus.done=result.message||'이력을 삭제했습니다.';
      await fetchModeration('restrictions',epoch);
      const data=listState('restriction-entries');await fetchList('restriction-entries',{handle:entry.handle});if(!active(epoch))return;
      focus.rows=data.rows;
      if(focus.rows.length)focus.entry=listState('restriction-history').rows.find(row=>row.handle===entry.handle)||{...focus.entry,attemptCount:data.total};else{changeFocus('restrictions',null,focus.offset);note('nxRestrictionNote',focus.done,'ok');}
    });
  }
  function rememberRegistration(){
    const current=state.moderation,player=current.verified;
    if(!authToken||!player)return;
    saveDraft('register',{
      query:get('nxRestrictionHandle').value.trim(),handle:player.handle,
      ip:player.ips?.[0]?.ip||'',observedIp:current.observedIp,
      amount:get('nxRestrictionAmount').value,unit:current.unit,
      reason:get('nxRestrictionReason').value,extras:[...current.additionalHandles]
    });
  }
  function restoreRegistration(current){
    const saved=drafts.get('register'),player=current.verified;
    if(!saved||!player||player.restricted||saved.handle!==player.handle||!Array.isArray(saved.extras))return;
    if(saved.ip!==(player.ips?.[0]?.ip||''))return;
    get('nxRestrictionAmount').value=saved.amount;
    get('nxRestrictionReason').value=saved.reason;
    current.unit=saved.unit;

  }
  function resetRestrictionForm(current){
    get('nxRestrictionForm').reset();
    Object.assign(current,{verified:null,scope:'handle',unit:'days',ips:new Set(),ipOpen:new Set(),observedIp:'',additionalHandles:new Set(),ipQuery:null,playerQuery:null,ipConfirm:''});
  }
  function currentRegistrationList(query){const current=state.moderation;current.verified=null;current.ipQuery=null;current.playerQuery=null;current.focus.restrictions=null;get('nxRestrictionSearch').elements.q.value=query;void loadModeration('restrictions',1,query);}
  async function lookupRestriction() {
    clearTimeout(searchTimer);const input=get('nxRestrictionHandle'),text=input.value.trim();
    if(!text){currentRegistrationList('');return;}
    const ip=/^[0-9a-f:.]+$/i.test(text)&&/[.:]/.test(text),handle=/^(?:3-S2-1-\d{6,8}|\d{6,8})$/i.test(text);
    await useModeration('restrictions',async (current,epoch)=>{
      current.verified=null;current.ipQuery=null;current.playerQuery=null;current.ipConfirm='';current.scope='handle';current.additionalHandles=new Set();renderModeration('restrictions');
      if(ip){
        const result=await api('ips/lookup',{ip:text});
        if(!active(epoch)||input.value.trim()!==text)return;
        current.verified={player:'IP 전체 제한',handle:'',observedIp:result.ip,restricted:!!result.ban,ips:[{ip:result.ip,banned:!!result.ban}]};
        current.scope='ip';restoreRegistration(current);current.unit='permanent';

        return;
      }
      if(!handle){const result=await api('players/lookup',{name:text});if(active(epoch)&&input.value.trim()===text)current.playerQuery={value:text,rows:result.players||[]};return;}
      const response=await api('restrictions/lookup',{handle:text,observedIp:current.observedIp||undefined});
      if(active(epoch)&&input.value.trim()===text){current.verified=response;current.scope='handle';current.ips=new Set();current.ipOpen=new Set();restoreRegistration(current);}
    });
  }

  function updateRestrictionReview(current){
    const count=Number(!!current.verified?.handle),network=current.scope==='ip';
    const summaryLabel=get('nxTargetSummary');
    if(summaryLabel)showTargetCounts(summaryLabel,count,network||current.scope==='paired'?1:0);
    const review=get('nxRestrictionReview');
    review.disabled=!checkReason(get('nxRestrictionReason'),get('nxReasonCount'))||current.busy||!current.verified||!!current.focus.restrictions||current.verified.restricted||(!count&&!network);
    review.textContent=current.verified?.restricted?'이미 제한 중':network?'IP 전체 제한':current.scope==='paired'?'핸들 + IP 제한':'핸들 제한';
  }
  function reviewRegistration() {
    const current=state.moderation,{verified}=current,unit=current.unit;
    const entry=verified;
    if(!entry||entry.restricted||current.busy||current.focus.restrictions)return;
    const direct=!entry.handle;

    const value=get('nxRestrictionAmount').value.trim(),amount=Number(value);
    if(!['permanent','review'].includes(unit)&&(!/^\d+$/.test(value)||amount<1||amount>({days:3650,months:120,years:10}[unit]||0))){
      note('nxRestrictionNote','지원하는 제한 기간을 선택해 주세요.');get('nxRestrictionAmount').focus();return;
    }
    if(!checkReason(get('nxRestrictionReason'),get('nxReasonCount')))return;
    const reason=get('nxRestrictionReason').value.trim();
    const period=unit==='review'?'임시':unit==='permanent'?'영구':amount+({days:'일',months:'개월',years:'년'}[unit]);
    changeFocus('restrictions',{type:'register',inline:true,entry,unit,amount,period,reason,direct,pairedIp:!direct&&current.scope==='paired'?entry.ips[0].ip:null,offset:scroll.scrollTop},0);

  }
  function openRestrictionLookup(value,ipOnly=false,observedIp=''){
    const current=state.moderation;if(current.busy||busy)return;
    if(tab!=='restrictions')selectTab('restrictions',true);resetRestrictionForm(current);current.observedIp=observedIp;current.focus.restrictions=null;
    clearTimeout(searchTimer);get('nxRestrictionHandle').value=value;Object.assign(current,{verified:null,ipQuery:null,playerQuery:null,ipConfirm:''});selectRestrictionTab('register',true,ipOnly);
  }
  async function loadPlayerDetail(entry,current,page=1){
    const render=()=>renderModeration('restrictions');
    const prior=current.playerDetail;const epoch=generation,request={handle:entry.handle,page,loading:true,offset:prior?.handle===entry.handle?prior.offset:scroll.scrollTop};current.playerDetail=request;render();
    try{const data=await api('players/detail?'+new URLSearchParams({handle:entry.handle,page}));if(active(epoch)&&current.playerDetail===request){request.data=data;if(page===1&&!entry.ip)entry.ip=data.ips?.[0]?.ip;request.loading=false;render();}}
    catch(error){if(active(epoch)&&current.playerDetail===request){request.error=error.message;request.loading=false;render();}}
  }
  function renderPlayerDetail(entry,current){
    const detail=current.playerDetail,section=element('section',undefined,'nx-admin-player-detail');
    if(detail.loading){section.append(emptyMessage('조회 중…'));return section;}
    if(detail.error){section.append(element('p',detail.error,'nx-admin-note'),button('다시 조회',()=>void loadPlayerDetail(entry,current,detail.page),'nx-admin-control'));return section;}
    const data=detail.data,activity=data.activity||[];
    const network=element('div',undefined,'playerNetwork'),activityPanel=element('div',undefined,'playerActivity');
    const regions=element('div',undefined,'regions'),identity=element('header',undefined,'identity'),person=element('div');
    section.classList.add('playerSheet');
    const limited=entry.restricted||entry.ipBanned;
    const selectedPlayer=element('div',undefined,'selectedPlayer');
    selectedPlayer.append(element('h3',entry.player||'이름 기록 없음'),element('span',entry.handle,'handle'));
    person.append(selectedPlayer);
    const flag=element('span',limited?(entry.restricted&&entry.ipBanned?'핸들·IP 제한 중':entry.restricted?'핸들 제한 중':'IP 제한 중'):'제한 없음','state');
    if(limited)flag.classList.add('limited');
    selectedPlayer.append(flag);identity.append(person);regions.append(network,activityPanel);section.append(identity,regions);
      const heading=element('div',undefined,'nx-admin-line nx-admin-player-detail-head');heading.append(element('h4','IP 사용 내역'),element('small',data.ips?.length?fmt.format(data.ips.length)+'개 표시':'내역 없음','nx-admin-muted'));network.append(heading);
      for(const ip of data.ips||[]){
        const card=element('div',undefined,'nx-admin-player-ip-entry'),identity=element('div',undefined,'nx-admin-player-ip-identity');
        const shared=Boolean(ip.others?.length),address=element('strong',ip.ip);
        identity.append(address,element('small',shared?'공유 IP':ip.ip===entry.ip?'대표 IP':'추가 IP'));card.append(identity);
        const tools=element('div',undefined,'nx-admin-player-ip-tools');if(ip.banned||ip.ip===entry.ip&&entry.ipBanned){
          const history=moderationButton('IP 제한 조회',()=>{
            Object.assign(listState('restrictions'),{q:ip.ip,page:1,category:'all',filter:'active'});
            selectRestrictionTab('release');
          },'nx-admin-control',current.busy);tools.append(history);
        }else if(!entry.restricted){
          const restrict=moderationButton('제한 등록',()=>openRestrictionLookup(entry.handle,false,ip.ip),'nx-admin-control nx-admin-danger',current.busy);
          restrict.dataset.ipTarget=ip.ip;tools.append(restrict);
        }
        const meta=element('dl',undefined,'nx-admin-player-ip-meta');for(const [label,value] of [['방문',fmt.format(ip.hits||0)+'회'],['최근 접속',ipWhen(ip.lastAt)||'—']]){const item=element('div');item.append(element('dt',label),element('dd',value));meta.append(item);}if(ip.authenticated)identity.append(ipBadge('인증 이력','green'));identity.append(tools);card.append(meta);
        if(shared){
          const others=element('div',undefined,'nx-admin-player-shared');
          others.append(element('h5','공유 IP 사용 이력'));
          for(const other of ip.others){
            const row=element('div',undefined,'nx-admin-line'),name=element('strong',other.player||'이름 기록 없음');
            row.append(name,element('small',other.handle));if(other.authenticated)row.append(ipBadge('인증 이력','green'));others.append(row);
          }
          if(others.childElementCount>1)card.append(others);
        }
        network.append(card);
      }
      if(!data.ips?.length)network.append(emptyMessage('수집된 IP 내역 없음'));
      activityPanel.append(element('h4','활동 이력'));
      const activityHead=element('div',undefined,'nx-admin-player-activity nx-admin-player-activity-head');activityHead.append(element('small','활동'),element('small','횟수'),element('small','최근 시각'));activityPanel.append(activityHead);
      const types={visit:'방문',auth:'인증',record:'기록 등록',feedback:'건의사항',deletion:'삭제 요청'};
      const rows=activity.filter(item=>!item.action.startsWith('visit:')&&(item.action!=='visit'||!data.ips?.length));
      if(!rows.length)activityPanel.append(emptyMessage('수집된 활동 이력 없음'));
      for(const item of rows){const row=element('div',undefined,'nx-admin-player-activity');row.append(element('strong',types[item.action]||item.action),element('span',fmt.format(item.hits)+'회'),element('time',ipWhen(item.lastAt)||'—'));activityPanel.append(row);}
    const actions=element('div',undefined,'nx-admin-actions nx-admin-player-detail-actions');
    if(detail.page>1||data.hasMore){const pages=element('div',undefined,'nx-admin-player-detail-pages');pages.append(moderationButton('이전',()=>void loadPlayerDetail(entry,current,detail.page-1),'nx-admin-control',detail.page===1),element('small','상세 '+detail.page+'페이지'),moderationButton('다음',()=>void loadPlayerDetail(entry,current,detail.page+1),'nx-admin-control',!data.hasMore));actions.append(pages);}
    if(entry.ipBanned&&entry.ip&&!data.ips?.some(i=>i.ip===entry.ip)){
      actions.append(button('IP 제한 이력',()=>{
        if(current.busy)return;
        Object.assign(listState('restrictions'),{q:entry.ip,page:1,category:'all',filter:'all'});
        selectRestrictionTab('release');
      },'nx-admin-control'));
    }
    if(entry.restricted){
      actions.append(button('이용 제한 해제',()=>{if(state.moderation.busy)return;selectTab('restrictions',true);void releaseFromHistory({handle:entry.handle});},'nx-admin-control nx-admin-success'));
    }else if(!data.ips?.length&&!entry.ipBanned)actions.append(button('제한 등록',()=>openRestrictionLookup(entry.handle),'nx-admin-control nx-admin-danger'));if(actions.childElementCount)section.append(actions);return section;
  }
  function renderIpPlayer(entry,current){
    const row=element('article',undefined,'nx-admin-management-row nx-admin-ip-player'),who=element('div',undefined,'nx-admin-ip-player-who'),expanded=current.playerDetail?.handle===entry.handle;
    const toggle=()=>{if(current.busy)return;if(!expanded)void loadPlayerDetail(entry,current);};
    const name=button(entry.player||'이름 기록 없음',current.mode==='players'?toggle:()=>openRestrictionLookup(entry.handle),'nx-admin-ip-player-name');
    name.dataset.playerId=entry.handle;name.disabled=current.busy;name.setAttribute('aria-label',(entry.player||entry.handle)+(current.mode==='players'?' 상세 정보':' 이용 제한 등록'));who.append(name,element('small',entry.handle,'nx-admin-player-handle'));if(entry.restricted&&current.mode!=='players')who.append(ipBadge('제한 중','red'));
    const ips=entry.ips||[],list=element('div',undefined,'nx-admin-ip-tree');
    if(current.mode==='players'){
      if(expanded){name.disabled=true;name.removeAttribute('aria-label');}
      const ip=element('span',entry.ip||'—','playerAddress');
      const ipCount=element('strong',Number.isFinite(entry.ipCount)?fmt.format(entry.ipCount)+'개':'—','nx-admin-player-ip-count');ipCount.title='대표 IP 포함 전체 수집 IP 수';if(entry.ipCount>1)ipCount.dataset.multiple='true';
      const visits=element('span',fmt.format(entry.hits||0)+'회','nx-admin-player-visits');
      const risk=element('span',undefined,'nx-admin-player-risk nx-admin-player-status');
      const limited=entry.restricted||entry.ipBanned;
      risk.dataset.level=limited?'restricted':'none';
      risk.append(limited?ipBadge(entry.restricted&&entry.ipBanned?'핸들·IP 제한 중':entry.restricted?'핸들 제한 중':'IP 제한 중','red'):element('span','제한 없음'));
      if(entry.suspect)ip.append(element('small','공유 IP','sharedHint'));
      if(!limited&&entry.hasHistory)risk.replaceChildren(element('span','과거 제한 이력','pastLimit'));
      row.append(who,ip,ipCount,visits,risk,element('time',visitTime(entry.lastAt,current.playerScope)));row.classList.add('nx-admin-row-link');row.addEventListener('click',event=>{if(!event.target.closest('button,.nx-admin-player-detail'))toggle();});if(expanded){row.classList.add('expandedPlayer','inspected');row.replaceChildren(renderPlayerDetail(entry,current));}return row;
    }
    for(const item of ips.slice(0,1)){const link=button(item.ip,()=>openRestrictionLookup(item.ip),'nx-admin-ip-link');link.setAttribute('aria-label','대표 IP '+item.ip+' 조회');list.append(ipLeaf([link],['방문 '+fmt.format(item.hits||0)+'회 · '+ipWhen(item.at)],...(item.banned?[ipBadge('IP 제한 중','red')]:[])));}
    row.append(who,list);return row;
  }
  function ipWhen(value){return Number.isFinite(Number(value))&&value?formatDate(Number(value)).slice(3):'';}
  function renderIpPicks(player,current,locked){
    const root=get('nxRestrictionIps'),scopeRoot=get('restrictionScope'),item=player?.ips?.[0];
    scopeRoot.replaceChildren();root.hidden=!player;root.replaceChildren();
    if(!player)return;
    const direct=!player.handle;
    if(!direct&&player.restricted){
      scopeRoot.append(moderationButton('제한 조회 및 해제',()=>void releaseFromHistory(player),'nx-admin-control nx-admin-success',current.busy));
    }
    const info=element('div',undefined,'nx-admin-ip-selection');
    const facts=(person,usage)=>{
      const dl=element('dl',undefined,'details');
      const field=(label,value)=>dl.append(element('dt',label),element('dd',value));
      if(person.handle){
        field('플레이어',person.player||'이름 기록 없음');
        if(usage?.authenticated||person.authenticated||person.actions?.includes('auth')||person.lastAction==='auth')dl.lastElementChild.append(element('em','인증 이력'));
        field('핸들',person.handle);
      }
      if(person===player)field('IP',item?.ip||'기록 없음');
      if(!direct&&usage){field('방문',fmt.format(usage.hits||0)+'회');field('최근 접속',ipWhen(usage.lastAt)||'—');}
      return dl;
    };
    info.append(facts(player,item));

    if(item?.banned)info.append(ipBadge('IP 제한 중','red'));
    if(direct)info.append(element('small','이 IP를 사용하는 모든 플레이어가 해제 전까지 제한됩니다.'));
    else if(item?.ip&&!item.banned&&!player.restricted){
      const option=element('label',undefined,'pairIpOption'),toggle=element('input'),warning=element('small','같은 기간 동안 이 IP를 통한 모든 접속이 제한됩니다.');
      toggle.type='checkbox';toggle.checked=current.scope==='paired';toggle.disabled=locked||current.busy;
      warning.hidden=!toggle.checked;
      toggle.addEventListener('change',()=>{
        current.scope=toggle.checked?'paired':'handle';
        warning.hidden=!toggle.checked;updateRestrictionReview(current);
      });
      option.append(toggle,element('span','이 IP도 함께 제한'));info.append(option,warning);
    }
    root.append(info);

  }
  async function ipMutation(path,body,done){
    await useModeration('restrictions',async(current,epoch)=>{
      const result=await api(path,body);
      if(!active(epoch))return;
      if(!result.ok)throw Error('처리 결과를 확인하지 못했습니다.');
      saveDraft(path);invalidateLists();current.ipConfirm='';state.summaryAt=null;void refresh(false);
      if(done)done(current);
      try{await fetchModeration('restrictions',epoch);}catch{note('nxRestrictionNote','처리는 완료됐지만 목록을 다시 조회해야 합니다.','warn');return;}
      note('nxRestrictionNote',result.message||'처리했습니다.','ok');
    });
  }
  function ipBadge(text,tone){const tag=element('span',text,'nx-admin-tag');if(tone)tag.dataset.tone=tone;return tag;}
  function ipTree(head,rows){const box=element('div',undefined,'nx-admin-ip-tree');box.append(head);for(const row of rows)box.append(row);return box;}
  function ipLeaf(left,right,...tags){const row=element('div',undefined,'nx-admin-ip-leaf');const l=element('span');l.append(...left);const r=element('span',undefined,'nx-admin-ip-leaf-meta');r.append(...right,...tags);row.append(l,r);return row;}
  function renderIpPane(current){
    const root=get('nxRestrictionIpPane');root.replaceChildren();
    if(current.mode==='players')return;
    if(current.mode!=='register'){renderIpBans(root,current);return;}
    const players=current.playerQuery;
    if(players){
      const card=element('section',undefined,'nx-admin-ip-card'),head=element('div',undefined,'nx-admin-ip-head');head.append(element('strong',players.value),element('small','플레이어 '+fmt.format(players.rows.length)+'명'));
      card.append(element('h3','핸들 선택'),ipTree(head,players.rows.map(row=>{
        const leaf=ipLeaf([element('b',row.player||'-'),' '+row.handle],['최근 '+ipWhen(row.lastAt)],...(row.restricted?[ipBadge('제한 중','red')]:[]));
        const pick=button('',()=>{get('nxRestrictionHandle').value=row.handle;void lookupRestriction();},'nx-admin-ip-leaf nx-admin-player-pick');pick.disabled=current.busy;pick.append(...leaf.childNodes);return pick;
      })));
      if(!players.rows.length)card.append(element('p','일치하는 플레이어가 없습니다.','nx-admin-muted'));
      root.append(card);
    }

  }
  function releaseControls(current,group,id){
    const key=group+'/'+id+'/release';
    const redraw=value=>{
      current.ipConfirm=value;current.releaseNote='';current.removeConfirm=null;renderModeration('restrictions');
      if(value)get('nxRestrictionIpPane').querySelector('.ipDecision,.nx-admin-auto-card .scopeWarning')?.scrollIntoView({block:'nearest'});
    };
    if(current.ipConfirm!==key)return [moderationButton('해제',()=>redraw(key),'nx-admin-control nx-admin-success',current.busy)];
    const commit=moderationButton('해제 확정',()=>{if(current.ipConfirm===key)void ipMutation(key,{reason:current.releaseNote||''});},'nx-admin-control nx-admin-success',current.busy);
    commit.title=group==='auto-restrictions'?'연결된 핸들과 IP도 함께 해제':'이 IP 제한만 해제';
    return [moderationButton('취소',()=>redraw(''),undefined,current.busy),commit];
  }
  function releaseKey(data){return JSON.stringify([data.q,data.category||'all',data.filter]);}
  function groupHeading(title,count){
    const heading=element('h3',title,'releaseHeading');
    const amount=element('small',fmt.format(count)+'건');
    amount.title='현재 페이지 기준';heading.append(amount);return heading;
  }
  function renderIpBans(root,current){
    const data=current.ipData;
    if(!data||data.key!==releaseKey(listState('restrictions'))||current.focus.restrictions?.inline)return;
    if(data.autos.length)root.append(groupHeading('자동 제한',data.autos.length));
    for(const auto of data.autos){
      const live=!auto.releasedAt,card=element('section',undefined,'nx-admin-ip-card nx-admin-auto-card'+(live?' is-live':'')),title=element('div',undefined,'nx-admin-line'),name=element('h3');
      name.append(icon('shield'),'조치 #'+auto.id);title.append(name,live?ipBadge('자동 제한 중','red'):ipBadge('해제 완료 · '+formatDate(auto.releasedAt),'green'));
      card.append(title,element('small',(auto.reason==='admin'?'관리자 비밀번호 3회 오입력':'다른 핸들 반복 인증 · 5분 안에 '+auto.handles.filter(h=>h.source==='attempt').length+'개')+' · '+formatDate(auto.createdAt),'nx-admin-muted'));
      if(auto.releaseReason)card.append(element('small','해제 사유'),reasonPreview(auto.releaseReason,'해제 사유'));
      for(const ban of auto.ips.length?auto.ips:[{ip:auto.ip,source:'auto'}]){
        const head=element('div',undefined,'nx-admin-ip-head');head.append(element('strong',ban.ip||'(보관 기간 경과)'));if(ban.source==='bypass')head.append(element('small','우회 접속'));
        const rows=ban.source==='auto'?auto.handles.map(h=>ipLeaf([element('b',h.player||'-'),' '+h.handle],[ipWhen(h.at)],ipBadge(h.source==='bypass'?'우회 시도로 추가':'시도',h.source==='bypass'?'gold':'red'))):[];
        card.append(ipTree(head,rows));
      }
      const actions=element('div',undefined,'nx-admin-row-controls');if(live)actions.append(...releaseControls(current,'auto-restrictions',auto.id));
      if(current.ipConfirm==='auto-restrictions/'+auto.id+'/release'){const sheet=decisionSheet('자동 제한 해제');sheet.classList.add('ipDecision');sheet.append(element('strong','자동 제한 #'+auto.id+' 해제'),element('p','연결된 핸들과 IP도 함께 해제됩니다.','scopeWarning'),reasonField('해제 사유 (선택)',current.releaseNote,v=>current.releaseNote=v,actions.lastElementChild,current.ipConfirm),actions);card.append(sheet);}
      if(!live&&auto.ip)actions.append(moderationButton('재등록',()=>openRestrictionLookup(auto.ip,true),'nx-admin-control',current.busy));if(current.ipConfirm!=='auto-restrictions/'+auto.id+'/release')actions.append(restrictionDeleteControl('auto-restrictions/'+auto.id+'/remove',current));if(!actions.parentNode)card.append(actions);if(live)appendRequests(card,name,auto,current);root.append(card);
    }
    const bans=data.ips;
    if(bans.length){
      const card=element('section',undefined,'nx-admin-ip-card nx-admin-ip-history');card.append(groupHeading('별도 IP 제한',bans.length));
      const labels=element('div',undefined,'ipLabels');
      for(const label of ['IP 주소','상태','등록 사유','등록일 · 기간','관리'])labels.append(element('span',label));
      card.append(labels);
      for(const ban of bans){
        const status=restrictionStatus({...ban,endsAt:ban.endsAt??null}),live=status==='제한 중',head=element('div',undefined,'nx-admin-ip-head');
        const identity=element('div',undefined,'nx-admin-ip-history-identity'),meta=element('div',undefined,'nx-admin-ip-history-meta');
        identity.append(element('strong',ban.ip||'(보관 기간 경과)'));
        if(ban.ip){
          const history=button('플레이어 조회',()=>{
            if(current.busy)return;
            current.playerScope='all';
            Object.assign(listState('player-visits'),{page:1,q:ban.ip});
            selectRestrictionTab('players');
          },'ipRelated');history.prepend(icon('players'));history.disabled=current.busy;
          identity.append(history);
          head.classList.add('nx-admin-row-link');
          head.addEventListener('click',event=>{
            if(!event.target.closest('button,.inlineRequest,.ipDecision,.nx-admin-row-controls'))history.click();
          });
        }
        const badge=ipBadge(live?'IP 제한 중':status==='해제'?'해제 완료':'기간 만료',live?'red':status==='해제'?'green':'');
        const dates=element('div',undefined,'ipDates');
        dates.append(element('time',formatDate(ban.createdAt)),element('small',ban.endsAt?'만료 '+formatDate(ban.endsAt):'영구'));
        if(ban.releasedAt)dates.append(element('small','해제 '+formatDate(ban.releasedAt)));
        meta.append(reasonPreview(ban.reason,ban.ip||'IP 제한'));
        if(ban.releaseReason)meta.append(element('small','해제 사유'),reasonPreview(ban.releaseReason,'해제 사유'));
        head.append(identity,badge,meta,dates);const actions=element('div',undefined,'nx-admin-row-controls');
        if(live){
          const path='ip-restrictions/'+ban.id+'/reason';
          const edit=moderationButton('수정',()=>{
            const sheet=decisionSheet('IP 제한 사유 수정');
            let value=ban.reason||'';
            const save=moderationButton('저장',()=>{sheet.close();sheet.remove();void ipMutation(path,{reason:value.trim()});},'nx-admin-control nx-admin-success',false);
            const bar=element('div',undefined,'nx-admin-row-controls');
            bar.append(moderationButton('취소',()=>sheet.remove()),save);
            sheet.append(element('strong','IP 제한 사유 수정'),element('small',ban.ip),reasonField('제한 사유',value,v=>value=v,save,path),bar);
            head.append(sheet);
          },'nx-admin-control',current.busy);
          if(!current.ipConfirm)actions.append(edit);
          actions.append(...releaseControls(current,'ip-restrictions',ban.id));
        }
        if(!live&&ban.ip)actions.append(moderationButton('재등록',()=>openRestrictionLookup(ban.ip,true),'nx-admin-control',current.busy));if(current.ipConfirm!=='ip-restrictions/'+ban.id+'/release')actions.append(restrictionDeleteControl('ip-restrictions/'+ban.id+'/remove',current));head.append(actions);
        if(current.ipConfirm==='ip-restrictions/'+ban.id+'/release'){
          const prompt=decisionSheet('IP 제한 해제');prompt.classList.add('ipDecision');
          prompt.append(element('p',ban.ip+' 제한을 해제할까요?','scopeWarning'),reasonField('해제 사유 (선택)',current.releaseNote,v=>current.releaseNote=v,actions.lastElementChild,current.ipConfirm),actions);head.append(prompt);
        }
        if(live)appendRequests(head,identity.querySelector('strong'),ban,current);
        card.append(ipTree(head,ban.handles.map(h=>ipLeaf([element('b',h.player||'-'),' '+h.handle],[ipWhen(h.at)],ipBadge('우회 시도','gold')))));
      }
      root.append(card);
    }
    if(data.page>1||data.hasMore){const pages=element('div',undefined,'nx-admin-actions');for(const [delta,label,disabled] of [[-1,'이전 IP 기록',data.page<=1],[1,'다음 IP 기록',!data.hasMore]])pages.append(moderationButton(label,()=>void useModeration('restrictions',async c=>{c.ipPage+=delta;await fetchIpRestrictions(c);}), 'nx-admin-control',current.busy||disabled));root.append(pages);}

  }
  async function mutateModeration(key,path,body,focus) {
    await useModeration(key,async (current,epoch)=>{
      const result=await api(path,body);
      if(!active(epoch))return;
      if(!result.ok)throw Error('처리 결과를 확인하지 못했습니다.');
      if(key==='records'){state.recordTarget=null;}
      invalidateLists();focus.done=focus.type==='delete'?'처리 완료 · '+(result.message||'기록을 삭제했습니다.'):result.message||'처리했습니다.';
      state.summaryAt=null;void refresh(false);
      if(focus.type==='reason'||focus.type==='release')saveDraft('restrictions/'+focus.entry.id+'/'+focus.type);
      if(focus.type==='register'){saveDraft('register');resetRestrictionForm(current);const data=listState('ip-players');Object.assign(data,{q:'',page:1});get('nxRestrictionSearch').elements.q.value='';}
      if(focus.type!=='register'){const data=listState(listKey(key));if(focus.type==='reason'){const row=data.rows.find(entry=>entry.id===focus.entry.id);if(row)row.reason=body.reason;}else data.rows=data.rows.filter(entry=>entry.id!==focus.entry.id);}
      try{await fetchModeration(key,epoch);}
      catch{focus.done+=' 목록을 다시 조회해 주세요.';}
      if(focus.inline){current.focus[key]=null;note(moderationViews[key][1],focus.done,'ok');}
    });
  }
  function selectRestrictionTab(mode,lookup=false,ipOnly=false) {
    if(state.moderation.reading){
      state.moderation.nextView=()=>selectRestrictionTab(mode,lookup,ipOnly);
      dialog.setAttribute('aria-busy','true');return;
    }
    const current=state.moderation;
    if(current.busy||!['register','release','players'].includes(mode))return;
    clearTimeout(searchTimer);closeKindMenu();if(!state.historyRemoval?.committing)state.historyRemoval=null;
    current.ipConfirm='';if(current.mode!==mode){
      current.removeConfirm=null;current.ipPage=1;current.playerDetail=null;
      if(!lookup)resetRestrictionForm(current);
      current.mode=mode;const data=listState(listKey('restrictions'));if(mode==='register'&&!lookup)Object.assign(data,{q:'',rows:[],total:0,overallTotal:0,loaded:false,page:1});get('nxRestrictionSearch').elements.q.value=data.q;
    }
    changeFocus('restrictions',null);
    if(lookup&&current.mode==='register'){void lookupRestriction();return;}void loadModeration('restrictions');
  }
  function bindModeration() {
    get('nxRestrictionAmount').addEventListener('input',rememberRegistration);
    get('nxRestrictionReason').addEventListener('input',()=>{rememberRegistration();updateRestrictionReview(state.moderation);});
    get('nxRestrictionForm').addEventListener('reset',()=>queueMicrotask(()=>checkReason(get('nxRestrictionReason'),get('nxReasonCount'))));
    for(const [view,id] of [['records','nxRecordSearch'],['restrictions','nxRestrictionSearch']])bindListForm(view,id);
    get('nxRestrictionHistoryToggle').addEventListener('click',event=>{const part=event.target.closest('[data-restriction-mode]');if(part&&part.getAttribute('aria-pressed')!=='true')selectRestrictionTab(part.dataset.restrictionMode);});
    get('nxRestrictionLookup').append('조회');
    get('releaseKinds').addEventListener('click',event=>{
      const item=event.target.closest('[data-release-kind]'),current=state.moderation;
      if(!item||current.busy||current.mode!=='release'||current.focus.restrictions)return;
      clearTimeout(searchTimer);closeKindMenu();current.ipPage=1;current.ipConfirm='';current.removeConfirm=null;
      listState('restrictions').category=item.dataset.releaseKind;
      void loadModeration('restrictions',1,get('nxRestrictionSearch').elements.q.value.trim());
    });
    get('nxPlayerScope').addEventListener('click',event=>{const control=event.target.closest('[data-player-scope]'),current=state.moderation;if(!control||current.busy||control.dataset.playerScope===current.playerScope)return;current.playerScope=control.dataset.playerScope;current.playerDetail=null;const data=listState('player-visits');Object.assign(data,{rows:[],total:0,overallTotal:0,loaded:false,displayPage:1});invalidateList('player-visits');void loadModeration('restrictions',1,get('nxRestrictionSearch').elements.q.value.trim());});
    get('nxRestrictionHandle').addEventListener('input',event=>{
      const query=event.target.value;
      saveDraft('register',query?{query}:undefined);
      if(state.moderation.verified){
        get('nxRestrictionReason').value='';get('nxRestrictionAmount').value='1';state.moderation.unit='days';
      }
      Object.assign(state.moderation,{verified:null,ipQuery:null,playerQuery:null,ipConfirm:'',observedIp:'',additionalHandles:new Set()});const data=listState('ip-players');Object.assign(data,{q:'',rows:[],total:0,overallTotal:0,loaded:false,serial:data.serial+1});note('nxRestrictionNote');renderModeration('restrictions');clearTimeout(searchTimer);
    });
    get('nxRestrictionClear').addEventListener('click',()=>{clearTimeout(searchTimer);saveDraft('register');resetRestrictionForm(state.moderation);note('nxRestrictionNote');currentRegistrationList('');get('nxRestrictionHandle').focus();});
    get('nxRestrictionForm').addEventListener('submit',event=>{event.preventDefault();if(state.moderation.verified&&document.activeElement===get('nxRestrictionAmount')){get('nxRestrictionReason').focus();return;}clearTimeout(searchTimer);const value=get('nxRestrictionHandle').value.trim();if(/^(?:3-S2-1-\d{6,8}|\d{6,8})$/i.test(value)||/^[0-9a-f:.]+$/i.test(value)&&/[.:]/.test(value))void lookupRestriction();else currentRegistrationList(value);});
    get('nxRestrictionReview').addEventListener('click',reviewRegistration);
  }

  // Scheduled refresh
  async function refresh(force) {
    if(document.hidden||!token())return;
    if(polling){refreshQueued=true;forceQueued ||= force;return;}
    const today=alertDay(),dateChanged=state.alertDay!==today;
    if(dateChanged){state.alertDay=today;state.summaryAt=null;}
    if(force||dateChanged)invalidateLists();
    if(force&&tab==='checks'&&systemSection==='storage')void loadStorage();
    if(dateChanged){renderCounts();if(tab==='restrictions'&&state.moderation.mode==='players'&&state.moderation.playerScope==='today'&&!state.moderation.busy){state.moderation.playerDetail=null;const data=listState('player-visits');Object.assign(data,{rows:[],total:0,overallTotal:0,loaded:false,page:1,displayPage:1});void loadModeration('restrictions',1);}}
    const epoch=generation;
    polling=true;for(const control of refreshButtons)control.disabled=true;clearTimeout(pollTimer);
    try {
      const tasks=[fetchEvents(epoch,force)];
      if(force||Date.now()-state.statusAt>=300000)tasks.push(fetchStatus(epoch));
      if(force&&tab==='records'&&!busy&&!state.moderation.busy&&!(state.management==='records'&&state.moderation.focus.records))tasks.push(loadView(state.management,listState(listKey(state.management)).page));
      if(force&&tab==='restrictions'&&!state.moderation.focus.restrictions)tasks.push(loadModeration('restrictions'));
      await Promise.all(tasks);
    }finally{
      if(epoch===generation){polling=false;for(const control of refreshButtons)control.disabled=false;
        if(refreshQueued){const again=forceQueued;refreshQueued=forceQueued=false;void refresh(again);}
        else schedulePoll();}
    }
  }
  let statusRequest=0;
  async function fetchStatus(epoch) {
    const request=++statusRequest;
    try {
      const data=await api('status?counts=0&extended=1');
      if(!active(epoch)||request!==statusRequest)return;
      if(!Array.isArray(data.items))throw Error('서비스 상태 응답 형식 오류');
      if(data.eventsChanged){invalidateList('events');if(tab==='events')void refresh(false);}
      loadSamples(data.bannerSamples);
      state.testKinds=Array.isArray(data.testKinds)?data.testKinds:null;state.apiVersion=data.apiVersion||data.items.find(item=>item.name==='Worker')?.detail?.match(/\bV\d+\b/)?.[0]||'';syncTestSupport();
      state.statuses=services.map(name=>data.items.find(item=>item.name===name)||{name,state:'unknown',detail:'미점검'});state.statusAt=Date.now();
      if(!state.counts) {
        const match=state.statuses.find(item=>item.name==='D1'&&item.state==='ok')?.detail.match(/^기록 (\d+) · 삭제 대기 (\d+) · \d+ms$/);
        if(match){state.counts={total:Number(match[1]),pending:Number(match[2])};renderCounts();}
      }
      note('nxAdminStatusNote');renderDashboard();renderEmergency();if(tab==='checks'&&systemSection==='checks')renderServiceCards();
    }catch(error){
      if(active(epoch)&&request===statusRequest){note('nxAdminStatusNote','서비스 상태 조회 실패 · '+error.message);state.statuses=services.map(name=>({name,state:name==='Worker'?'error':'unknown',detail:'상태 조회 실패'}));state.statusAt=0;renderDashboard();renderEmergency();if(tab==='checks'&&systemSection==='checks')renderServiceCards();}
    }
  }
  async function clearEvents(box,range){
    if(busy||state.feedbackFocus?.busy||state.moderation.busy)return;
    const epoch=generation,view=viewRevision;setBusy(true);for(const b of box.querySelectorAll('button'))b.disabled=true;
    try{const result=await api('events/clear',{confirm:true,before:range.before,through:range.through});if(!active(epoch))return;eventRevision++;state.recent=state.recent.filter(e=>e.id>range.through||e.createdAt>=range.before);invalidateLists();box.remove();renderCounts();await loadEvents(1,true);if(active(epoch)&&view===viewRevision)note('nxAdminEventNote','지난 알림 '+fmt.format(result.removed)+'건을 삭제했습니다.','ok');}
    catch(error){if(active(epoch)&&view===viewRevision)note('nxAdminEventNote',error.message,'error');}
    finally{if(active(epoch)){setBusy(false);for(const b of box.querySelectorAll('button'))b.disabled=false;}}
  }
  async function fetchEvents(epoch,force){
    const started=Date.now(),summaryDue=force||state.summaryAt===null||started-state.summaryAt>=summaryIntervalMs||Math.floor((started+32400000)/86400000)!==Math.floor((state.summaryAt+32400000)/86400000);
    try{
      let changed=false;
      for(let page=0;page<10;page++){
        const initial=state.cursor===null,withSummary=page===0&&summaryDue,query=new URLSearchParams({activity:'0',center:'1'});
        if(!initial)query.set('after',state.cursor);if(!withSummary)query.set('summary','0');else query.set('players','1');
        const requestedPage=state.reviewPage||1;
        if(page===0)query.set('reviewPage',requestedPage);
        const revision=eventRevision,data=await api('events?'+query);if(!active(epoch)||revision!==eventRevision)return;
        if(data.reviews&&requestedPage===(state.reviewPage||1)){
          const changed=JSON.stringify(state.reviews)!==JSON.stringify(data.reviews);
          if(changed){
            invalidateList('restrictions');
            const c=state.moderation;
            if(tab==='restrictions'&&c.mode==='release'&&!c.focus.restrictions&&!c.ipConfirm&&!c.busy&&!dialog.querySelector('dialog[open]'))void loadModeration('restrictions');
          }
          state.reviews=data.reviews;state.reviewPage=data.reviews.page;renderReviews();}
        if(!Array.isArray(data.events)||!Number.isSafeInteger(data.latest))throw Error('운영 알림 응답 형식 오류');
        if(!initial&&data.latest<state.cursor){state.cursor=null;state.recent=[];state.summaryAt=null;changed=true;continue;}
        const valid=data.events.filter(event=>event.kind!=='security'&&Number.isSafeInteger(event.id)&&event.id>(state.cursor||0));
        if(valid.length){const known=new Set(valid.map(event=>event.id));state.recent=[...valid,...state.recent.filter(event=>!known.has(event.id))].sort((a,b)=>b.id-a.id).slice(0,10);}
        if(Number.isSafeInteger(data.oldest)){const before=state.recent.length;state.recent=state.recent.filter(e=>data.oldest>0&&e.id>=data.oldest);changed ||= before!==state.recent.length;}
        if(initial)state.cursor=data.latest;else state.cursor=Math.max(state.cursor,...valid.map(event=>event.id),...(!data.hasMore?[data.latest]:[]));
        if(withSummary&&data.counts){state.counts=data.counts;state.summaryAt=started;}if(Array.isArray(data.pendingFeedbackIds)){const pending=new Set(data.pendingFeedbackIds);const removed=state.recent.filter(e=>e.kind==='feedback'&&!pending.has(e.id));state.recent=state.recent.filter(e=>e.kind!=='feedback'||pending.has(e.id));changed ||= removed.length>0;}
        changed ||= initial||valid.length>0;state.feedAt=Date.now();feedNotice();renderCounts();
        if(!data.hasMore||!valid.length)break;
      }
      if(!active(epoch))return;
      if(changed&&!force)invalidateLists();else if(tab==='events')invalidateList('events');if(tab==='events'&&!state.feedbackFocus?.busy&&!listState('events').loading)await loadEvents(listState('events').page,true);
    }catch(error){if(active(epoch))feedNotice(error.status===404?'Worker에 운영 알림 API를 적용해야 합니다.':'운영 알림 조회 실패 · '+error.message);}
  }
  async function run(path,body) {
    if(busy||!token())return;
    const test=path==='test'?tests.find(button=>button.dataset.adminTest===body.kind):null;
    if(test){
      if(test.disabled)return;
      note('nxAdminTestNote');test.setAttribute('aria-busy','true');
      test.replaceChildren(icon('spinner'),document.createTextNode('전송 중'));
    }
    const epoch=generation,messageId={check:'nxAdminCheckNote',test:'nxAdminTestNote',emergency:'nxAdminEmergencyNote'}[path];
    if(path==='check'){
      systemSection='checks';if(tab!=='checks')selectTab('checks',true);state.showingChecks=true;state.activeCheck=body.kind;state.checks.clear();renderPageHead();
      renderChecks();
    }
    setBusy(true);if(path==='emergency')emergencyResult('검사 중…');else if(!test)note(messageId,'점검 중…','pending');
    try {
      const result=await api(path,path==='check'?{...body,extended:true,diagnostic:true}:body);
      if(!active(epoch))return;
      if(path==='check'){
        if(!Array.isArray(result.results)||!result.results.length)throw Error('점검 응답 형식 오류');
        for(const entry of result.results)state.checks.set(entry.name,entry);state.checkAt=Date.now();
        if(!state.statusAt){
          await fetchStatus(epoch);
          if(!active(epoch))return;
        }
        statusRequest++;
        if(result.eventsChanged)invalidateList('events');
        if(services.every(name=>state.checks.has(serviceChecks[name]))){
          state.statusAt=state.checkAt;
          note('nxAdminStatusNote');
        }
        for(const item of state.statuses){
          const entry=state.checks.get(serviceChecks[item.name]);
          if(!entry)continue;
          item.state=entry.state||(entry.ok?'ok':'error');
          item.detail=entry.detail||serviceStates[item.state]||'';
        }
        renderDashboard();renderEmergency();
        const failures=result.results.filter(r=>!r.ok||(r.state&&r.state!=='ok'));
        note(messageId,failures.length?'확인 필요 '+failures.length+'개':'점검 완료',failures.length?'warn':'ok');
      }else if(path==='emergency')emergencyResult(result.message||'검사 완료',result.ok?'ok':'error');
      else if(test)testResult(test,result.error||result.message||'전송 결과를 확인할 수 없습니다.',result.message&&!result.error&&result.ok!==false?'ok':'error');
    }catch(error){
      if(active(epoch)){
        if(path==='emergency')emergencyResult(error.message,'error');
        else if(test){
          const unsupported=/지원하지 않는 (테스트|관리 요청)/.test(error.message);
          testResult(test,unsupported?'연결된 서버가 이 테스트를 지원하지 않습니다. API 업데이트가 필요합니다.':error.message,error.status===429?'warn':'error');
        }else note(messageId,error.message,error.status===429?'warn':'error');
      }
    }
    finally{
      if(test){
        test.removeAttribute('aria-busy');
        test.replaceChildren(icon('send'),document.createTextNode(test.dataset.unsupported?'미지원':'보내기'));
      }
      if(epoch===generation){
        if(path==='check'){state.activeCheck=false;renderChecks();}
        setBusy(false);
      }
    }
  }
  // UI event handlers
  function open() {
    if(!window.NexusPlayer?.canOpenAdmin()||dialog.open||window.DpsPreset?.closeManager()===false)return;
    logout();dialog.showModal();
    consoleGrant=window.NexusPlayer.takeConsoleGrant?.();
    if(consoleGrant)form.requestSubmit();else form.elements.password.focus();
  }

  kindMenu.addEventListener('keydown',event=>{
    const options=Array.from(kindMenu.children),i=options.indexOf(document.activeElement);
    if(!['ArrowDown','ArrowUp','Home','End','Tab'].includes(event.key))return;
    if(event.key==='Tab'){closeKindMenu(true);return;}
    event.preventDefault();options[event.key==='Home'?0:event.key==='End'?options.length-1:(i+(event.key==='ArrowDown'?1:-1)+options.length)%options.length]?.focus();
  });
  dialog.addEventListener('keydown',event=>{if(event.key==='Escape'&&!kindMenu.hidden){event.preventDefault();event.stopPropagation();closeKindMenu(true);}},true);
  const pull=panel.querySelector('.nx-admin-pull'),pullMedia=matchMedia('(max-width:1023px)');let pullStart=null; // Pull down at the top to refresh on narrow screens.
  const pullSet=distance=>{pull.style.setProperty('--admin-pull',distance+'px');pull.classList.toggle('is-pulling',distance>0);pull.classList.toggle('is-ready',distance>=70);};
  const pullEnd=()=>{if(pullStart===null)return;const ready=pull.classList.contains('is-ready');pullStart=null;pullSet(0);if(!ready||polling)return;pull.classList.add('is-refreshing');void refresh(true).finally(()=>pull.classList.remove('is-refreshing'));};
  scroll.addEventListener('touchstart',event=>{pullStart=pullMedia.matches&&!polling&&scroll.scrollTop<=0&&event.touches.length===1?event.touches[0].clientY:null;},{passive:true});
  scroll.addEventListener('touchmove',event=>{if(pullStart===null)return;if(scroll.scrollTop>0){pullStart=null;pullSet(0);return;}pullSet(Math.min(90,Math.max(0,(event.touches[0].clientY-pullStart)*.5)));},{passive:true});
  scroll.addEventListener('touchend',pullEnd);scroll.addEventListener('touchcancel',()=>{pullStart=null;pullSet(0);});
  dialog.addEventListener('pointerdown',event=>{
    for(const menu of dialog.querySelectorAll('details.moreTools[open]'))if(!menu.contains(event.target))menu.open=false;
if(!kindMenu.hidden&&!kindMenu.contains(event.target)&&!menuAnchor?.contains(event.target))closeKindMenu();hideTooltip();});
  dialog.addEventListener('pointerover',event=>{if(event.pointerType==='mouse')showTooltip(event.target.closest('[data-admin-tooltip]'));}); // Touch taps keep no hover tooltip.
  dialog.addEventListener('pointerout',event=>{if(!event.target.closest('[data-admin-tooltip]')?.contains(event.relatedTarget))hideTooltip();});
  dialog.addEventListener('focusin',event=>{if(event.target.matches(':focus-visible'))showTooltip(event.target.closest('[data-admin-tooltip]'));});
  dialog.addEventListener('focusout',hideTooltip);
  scroll.addEventListener('scroll',()=>{closeKindMenu();hideTooltip();},{passive:true});
  window.addEventListener('resize',()=>{closeKindMenu();hideTooltip();});
  form.elements.password.addEventListener('input',()=>{form.querySelector('button').disabled=busy||!form.elements.password.value;});
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(busy||!dialog.open||token())return;
    const password=form.elements.password.value,epoch=generation;
    const ticket=consoleGrant;consoleGrant=undefined;if(!password&&!ticket)return;
    form.reset();loginNotice();setBusy(true);
    try {
      const lookup=await window.NexusPlayer.ensureLookup(),creatorIdentity={...lookup,ownerToken:window.NexusPlayer.owner()};if(epoch!==generation||!dialog.open)return;const response=await api('login',{password,session:'managed',creatorIdentity,consoleGrant:ticket},false);
      if(response.managed!==true||typeof response.token!=='string'||!tokenPattern.test(response.token)||Number(response.token.split('.')[0])<=Date.now())throw Error('관리자 인증 응답 오류');
      if(epoch!==generation||!dialog.open){revokeSession(response.token);return;}
      authToken=response.token;expires=Number(authToken.split('.')[0]);lastActivity=Date.now();idle=lastActivity+idleMs;
      scheduleExpiry();updateAuth();void readDrafts();tabs[0].focus();
    }catch(error){
      if(error.code==='ip_restricted'){logout();dialog.close();return;}
      if(epoch===generation&&dialog.open){loginNotice(error.message);form.elements.password.focus();}
    }
    finally{if(epoch===generation)setBusy(false);}
    if(active(epoch))void refresh(true);
  });
  dialog.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(event.target===dialog){event.stopPropagation();return;}
    if(button?.hasAttribute('data-admin-close')){logout();dialog.close();return;}
    if(!button||!token())return;
    if(button.dataset.adminTab){openTab(button.dataset.adminTab,true);return;}
    if(button.dataset.nativeSettingsTab)return;
    if(button.dataset.managementTab){selectManagement(button.dataset.managementTab);return;}
    if(button.dataset.restrictionUnit){state.moderation.unit=button.dataset.restrictionUnit;rememberRegistration();renderModeration('restrictions');return;}
    if(button.dataset.adminCheck) {rememberCheckOrigin(button);if(tab==='events'){selectTab('checks',true);systemSection='checks';}if(button.dataset.adminCheck==='emergency'){state.emergencyPanel=true;state.showingChecks=false;renderChecks();get('adminEmergencyKey').focus();return;}state.emergencyPanel=false;get('adminEmergencyKey').value='';void run('check',{kind:button.dataset.adminCheck});return;}
    if(button.dataset.adminTest) {void run('test',{kind:button.dataset.adminTest});return;}
    switch(button.dataset.adminAction){
      case 'clear-events':{
        const range=listState('events').clearInfo;
        if(state.stream!=='all'||!range?.count||get('nxAdminClearConfirm'))break;
        const box=decisionSheet('지난 알림 삭제');box.id='nxAdminClearConfirm';
        const until=new Date(range.before-1+32400000).toISOString().slice(0,10).replaceAll('-','.');
        box.append(element('strong','어제까지의 알림을 삭제할까요?'),element('p',until+'까지 받은 알림 '+fmt.format(range.count)+'건을 삭제합니다.'),element('p','오늘 알림과 건의사항·해제 요청 원본은 유지됩니다.'));
        const actions=element('div',undefined,'nx-admin-actions');
        actions.append(moderationButton('취소',()=>box.remove(),'nx-admin-control'),moderationButton('삭제',()=>void clearEvents(box,range),'nx-admin-control nx-admin-danger'));
        box.append(actions);get('nxAdminHistoryPane').append(box);break;
      }
      case 'open-records':selectManagement('records');break;
      case 'open-deletions':selectManagement('deletions');break;
      case 'open-deletion-history':selectManagement('records');break;
      case 'open-feedback':selectManagement('feedback');break;
      case 'open-restrictions':openRestrictionList('release');break;
      case 'open-players':void openPlayers();break;
      case 'logout':if(!signout.open){signout.showModal();stay.focus({preventScroll:true});}break;
      case 'status':void refresh(true);break;
      case 'emergency-close':state.emergencyPanel=false;get('adminEmergencyKey').value='';emergencyResult('검사 결과 —');renderChecks();break;
      case 'check-back':closeCheck();break;
      case 'check-results':rememberCheckOrigin(button);state.emergencyPanel=false;get('adminEmergencyKey').value='';state.showingChecks=true;renderChecks();break;
      case 'copy':{
        if(tab!=='checks'||!state.showingChecks||state.activeCheck)break;
        const text=[...state.checks.values()].map(r=>[checkLabels[r.name]||r.name,serviceStates[r.state||(r.ok?'ok':'error')],r.ms+'ms',r.detail].join(' · ')).join('\n');
        void copyText(text,'nxAdminCheckNote','결과를 복사했습니다.');break;
      }
    }
  });
  dialog.querySelector('nav').addEventListener('keydown',event=>{
    const items=[...event.currentTarget.querySelectorAll('button')].filter(button=>button.offsetParent!==null),index=items.indexOf(event.target);
    if(index<0||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
    event.preventDefault();
    const next=items[event.key==='Home'?0:event.key==='End'?items.length-1:(index+(['ArrowLeft','ArrowUp'].includes(event.key)?-1:1)+items.length)%items.length];
    next.click();next.focus();
  });
  get('nxAdminEmergencyForm').addEventListener('submit',event=>{
    event.preventDefault();
    const input=get('adminEmergencyKey'),code=input.value.trim();input.value='';
    if(code)void run('emergency',{code});
    else emergencyResult('비상 인증키를 입력해 주세요.','error');
  });
  dialog.addEventListener('cancel',()=>logout());
  dialog.addEventListener('close',()=>{if(!dialog.open)logout();});
  for(const type of ['pointerdown','keydown','wheel','input'])dialog.addEventListener(type,event=>{
    if(event.isTrusted&&token()){
      const now=Date.now();idle=now+idleMs;scheduleExpiry();
      if(now-lastActivity>=30000){
        lastActivity=now;
        void api('web-session/activity',{}).catch(()=>{});
      }
    }
  },{passive:true});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)clearTimeout(pollTimer);
    else void refresh(false);
  });
  window.addEventListener('pagehide',()=>logout());
  window.addEventListener('pageshow',event=>{if(event.persisted)logout();});
  try{sessionStorage.removeItem('nexus.hall.admin.v1');}catch{/* Credentials never use web storage. */}
  for(const control of dialog.querySelectorAll('[data-management-tab]'))control.prepend(icon({records:'database',deletions:'deletion',history:'clock',feedback:'feedback'}[control.dataset.managementTab]));
  get('quickSettings').append(icon('settings'),element('span','환경설정'));
  for(const title of dialog.querySelectorAll('[data-test-icon]'))title.prepend(icon(eventIcons[title.dataset.testIcon]||'key'));
  for(const b of dialog.querySelectorAll('[data-stream]'))b.addEventListener('click',()=>openAlertFilter(b.dataset.stream,false,true));
  for(const control of dialog.querySelectorAll('[data-restriction-mode],#nxSystemNav [data-native-settings-tab]')){
    const glyph={register:'lock',release:'clock',players:'players',checks:'activity',tests:'send',storage:'database',settings:'settings'}[control.dataset.restrictionMode||control.dataset.nativeSettingsTab];
    if(glyphPaths[glyph])control.prepend(icon(glyph));
  }
  bindModeration();
  function flushDestination(){
    if(!token()||busy||state.moderation.busy||state.feedbackFocus?.busy)return;
    if(pendingPush)void revealPush();
  }
  async function revealPush(){
    if(!token()||!pendingPush||state.moderation.busy||busy||state.feedbackFocus?.busy)return;
    const id=pendingPush,epoch=generation,serial=pushSerial;
    pendingPush=null;
    try{
      const cached=state.recent.find(row=>row.id===id),event=cached&&cached.kind!=='deletion'?cached:await api('events/'+id);
      if(!active(epoch)||serial!==pushSerial)return;
      if(event.id!==id)throw Error('선택한 알림을 찾을 수 없습니다.');
      if(state.moderation.busy||busy||state.feedbackFocus?.busy){pendingPush=id;return;}
      const presentation=eventPresentation(event),who=String((event.kind==='feedback'?presentation.author:event.player)||presentation.title.split(' · ')[0]||'').trim();
      switch(event.kind){
        case 'record': if(event.recordId&&idPattern.test(event.recordId))selectManagement('records',event.recordId);else selectManagement('records',null,who);return;
        case 'deletion': if(event.deletionState&&event.deletionState!=='pending'){selectTab('events',true);await loadEvents(1,false,{focus:String(event.id)});note('nxAdminEventNote','이미 처리된 삭제 요청입니다.','warn');return;}selectManagement('deletions',event.requestId&&idPattern.test(event.requestId)?event.requestId:null);return;
        case 'feedback': selectTab('events',true);
          if(await loadEvents(1,false,{focus:String(event.feedbackId||event.id)})===null)
            note('nxAdminEventNote','이미 처리되었거나 삭제된 건의사항입니다.','warn');
          return;
        case 'restriction-auto':
        case 'restriction-add':
        case 'restriction-release':

          selectTab('events',true);if(await loadEvents(1,false,{focus:String(event.id)})===null)note('nxAdminEventNote','알림을 찾을 수 없습니다.','warn');return;
        default:
          selectTab('events',true);const found=await loadEvents(1,false,{focus:String(event.id)});if(found===null)note('nxAdminEventNote','알림을 찾을 수 없습니다.','warn');
      }
    }catch(error){
      if(!active(epoch)||serial!==pushSerial)return;
      openAlertFilter('all');note('nxAdminEventNote',error.status===404?'삭제된 알림입니다.':error.message,'warn');
    }
  }

  for(const control of dialog.querySelectorAll('[data-native-settings-tab]'))control.addEventListener('click',()=>{
    if(!token()||busy||state.moderation.busy||state.feedbackFocus?.busy)return;
    if(tab==='checks'&&systemSection===control.dataset.nativeSettingsTab&&!state.showingChecks&&!state.emergencyPanel){scroll.scrollTop=0;return;}
    state.emergencyPanel=false;get('adminEmergencyKey').value='';systemSection=control.dataset.nativeSettingsTab;scroll.scrollTop=0;state.showingChecks=false;
    if(tab!=='checks')selectTab('checks');
    renderChecks();renderPageHead();if(systemSection==='storage')void loadStorage();
  });
  window.NexusAdmin={logout,open};
  logout();
})();
