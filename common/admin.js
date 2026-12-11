/* 공통 제작자 인증 및 관리 콘솔 */
(()=>{
  'use strict';
  if(window.NexusAdmin)return;
  const IDLE_MS=10*60*1000,TOKEN_PATTERN=/^\d{13}\.[a-f0-9]{32}\.[a-f0-9]{64}$/,get=id=>document.getElementById(id),dialog=get('adminDialog'),form=get('adminLogin'),panel=get('adminPanel'),log=get('adminLog');
  const statusRoot=get('adminStatus'),loginStatus=get('adminLoginStatus'),emergencyInput=get('adminEmergencyKey'),logoutButton=dialog.querySelector('[data-admin-action=logout]');
  const busyControls=dialog.querySelectorAll('button:not([data-admin-close]):not([data-admin-action=logout]),input');
  const dateFormat=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
  const statusNames=['Worker','D1','Blizzard','Discord','Cron','비상 인증'];
  const checkNames={d1:'D1 데이터베이스',blizzard:'Blizzard API',discord:'Discord',config:'환경 설정'},testNames={record:'기록 등록',deletion:'삭제 요청',feedback:'건의 사항',outage:'시스템 장애',recovery:'시스템 복구',error:'시스템 오류'};
  const groups=['상태 조회','시스템 점검','Discord 알림 테스트','비상 인증키 검사','기타'];
  let busy=false,expiryTimer=0,generation=0,authToken='',expiresAt=0,idleUntil=0;

  /* 제작자 인증·API 요청 */
  function token(){if(authToken&&(!dialog.open||Date.now()>=Math.min(expiresAt,idleUntil)))logout(dialog.open);return authToken;}
  function show(){const active=!!authToken;form.hidden=active;panel.hidden=!active;logoutButton.hidden=!active;dialog.classList.toggle('is-authenticated',active);}
  function schedule(){clearTimeout(expiryTimer);if(authToken)expiryTimer=setTimeout(()=>logout(true),Math.max(0,Math.min(expiresAt,idleUntil)-Date.now()));}
  function logout(expired=false){authToken='';expiresAt=idleUntil=0;generation++;clearTimeout(expiryTimer);setBusy(false);form.reset();log.replaceChildren();emergencyInput.value='';statusRoot.replaceChildren();loginStatus.textContent=expired?'인증이 만료되었습니다.':'';show();}
  async function api(path,body,auth=true){const value=token(),rev=generation;if(auth&&!value)throw Error('제작자 인증이 필요합니다.');const res=await fetch(window.NexusPlayer.API_URL+'/admin/'+path,{method:body===undefined?'GET':'POST',headers:{Accept:'application/json',...(auth?{Authorization:`Bearer ${value}`} : {}),...(body!==undefined?{'Content-Type':'application/json'}:{})},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(35000)});const data=await res.json().catch(()=>null);if(res.status===401&&auth&&rev===generation)logout(true);if(!res.ok||!data)throw Error(`${data?.error||'서버 응답 오류'} (HTTP ${res.status})`);return data;}
  function setBusy(value){busy=value;for(const el of busyControls)el.disabled=value;}

  /* 상태 및 점검 결과 표시 */
  function append(group,key,title,state,ms,detail=''){
    const sections=Array.from(log.children);let section=sections.find(el=>el.dataset.group===group);
    if(!section){section=document.createElement('div');section.className='nx-admin-log-group';section.dataset.group=group;const heading=document.createElement('h4');heading.textContent=group;section.append(heading);const index=groups.indexOf(group);log.insertBefore(section,sections.find(el=>groups.indexOf(el.dataset.group)>index)||null);}
    const entry=document.createElement('div');entry.className='nx-admin-log-entry';entry.dataset.key=key;
    const meta=document.createElement('div');meta.className='nx-admin-log-meta';const name=document.createElement('strong'),result=document.createElement('span'),time=document.createElement('small');name.textContent=title;result.dataset.state=state;result.textContent=state==='ok'?'정상':state==='error'?'실패':state==='warn'?'주의':'안내';time.textContent=`${new Date().toLocaleTimeString('ko-KR')} · ${ms==null?'':ms+'ms'}`.replace(/ · $/,'');meta.append(name,result,time);entry.append(meta);
    if(detail){const rows=key==='config'||key==='discord'?detail.split(' / '):[];
      if(rows.length&&rows.every(row=>row.includes(': '))&&!/^HTTP /.test(detail)){
        let category='',list;
        for(const row of rows){const split=row.indexOf(': '),label=row.slice(0,split),value=row.slice(split+2);const next=key==='config'?label.startsWith('HOF_')?'관리자 인증 및 요청 제한':label.startsWith('DISCORD_')?'Discord 연동':label.startsWith('BLIZZARD_')?'Blizzard 연동':label.startsWith('EMERGENCY_')?'비상 인증':'기타 설정':'채널 권한';if(next!==category){category=next;const heading=document.createElement('h5');heading.textContent=category;list=document.createElement('dl');entry.append(heading,list);}const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;if(value==='설정 확인'||value==='접근·전송·기록 읽기 권한 확인')dd.dataset.state='ok';else if(/오류|실패|누락|필요|^HTTP /.test(value))dd.dataset.state='error';list.append(dt,dd);}
      }else{const text=document.createElement('p');text.textContent=detail;entry.append(text);}
    }
    const old=Array.from(section.children).find(el=>el.dataset.key===key);if(old)old.replaceWith(entry);else section.append(entry);
    log.scrollTop=Math.max(0,entry.getBoundingClientRect().top-log.getBoundingClientRect().top+log.scrollTop-8);
  }
  function renderStatus(data,elapsed){
    statusRoot.replaceChildren();
    for(const item of data.items){
      const el=document.createElement('div');el.dataset.state=item.state;
      const name=document.createElement('strong'),status=document.createElement('span'),detail=document.createElement('small');
      name.textContent=item.name;status.textContent={ok:'정상',error:'오류',warn:'주의',unknown:'미점검'}[item.state]||'미확인';
      const text=(item.detail||'')+(item.name==='Worker'&&Number.isFinite(elapsed)?` · 왕복 ${elapsed}ms`:'');
      for(const part of text.split(item.name==='Discord'?' / ':' · ')){
        if(!part)continue;const field=document.createElement('span');
        field.textContent=part.replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z/g,value=>{const date=new Date(value);return Number.isFinite(date.getTime())?dateFormat.format(date)+' KST':value;});
        detail.append(field);
      }
      el.append(name,status,detail);statusRoot.append(el);
    }
  }

  /* 점검 실행 */
  async function execute(path,body){
    if(busy||!token())return;const rev=generation;setBusy(true);const start=performance.now();const group=path==='status'?'상태 조회':path==='check'?'시스템 점검':path==='test'?'Discord 알림 테스트':'비상 인증키 검사',key=body?.kind||path,title=path==='check'?checkNames[key]||'전체 점검':path==='test'?testNames[key]:group;
    if(path==='status')renderStatus({items:statusNames.map(name=>({name,state:'unknown',detail:'조회 중…'}))});
    try{const data=await api(path,body);if(rev!==generation||!token())return;const elapsed=Math.round(performance.now()-start);
      if(data.items){renderStatus(data,elapsed);const failed=data.items.filter(item=>item.state==='error'),uncertain=data.items.filter(item=>item.state==='warn'||item.state==='unknown');append(group,key,title,failed.length?'error':uncertain.length?'warn':'ok',elapsed,[...failed,...uncertain].map(item=>`${item.name}: ${item.detail||'미확인'}`).join('\n'));}
      else if(data.results){if(key==='all')log.querySelector('[data-group="시스템 점검"] [data-key=all]')?.remove();for(const result of data.results)append(group,result.name,checkNames[result.name]||result.name,result.ok?'ok':'error',result.ms,result.detail);if(key==='all')log.scrollTop=0;}
      else append(group,key,title,data.ok===false?'error':'ok',elapsed,data.message||'응답 확인');
    }catch(error){if(rev===generation&&token()){if(path==='status')renderStatus({items:statusNames.map(name=>({name,state:name==='Worker'?'error':'unknown',detail:name==='Worker'?'응답 확인 실패':'미확인'}))});append(group,key,title,'error',Math.round(performance.now()-start),error.message);}}finally{if(rev===generation)setBusy(false);}
  }

  /* 모달·이벤트 연결 */
  function open(){if(dialog.open||window.DpsPreset?.closeManager()===false)return;logout();dialog.showModal();}
  get('adminOpen').addEventListener('click',open);
  form.addEventListener('submit',async event=>{event.preventDefault();if(busy||!dialog.open||token())return;const password=form.elements.password.value;form.reset();loginStatus.textContent='';const rev=generation;setBusy(true);try{const result=await api('login',{password},false);if(rev!==generation||!dialog.open)return;if(typeof result.token!=='string'||!TOKEN_PATTERN.test(result.token)||Number(result.token.split('.')[0])<=Date.now())throw Error('관리자 인증 응답 오류');authToken=result.token;expiresAt=Number(authToken.split('.')[0]);idleUntil=Date.now()+IDLE_MS;schedule();show();}catch(error){if(rev===generation&&dialog.open)loginStatus.textContent=error.message;}finally{if(rev===generation)setBusy(false);}if(rev===generation&&token()&&dialog.open)void execute('status');});
  dialog.addEventListener('click',event=>{const button=event.target.closest('button');if(event.target===dialog||button?.hasAttribute('data-admin-close')){logout();dialog.close();return;}if(!button||!token())return;const action=button.dataset.adminAction;if(action==='logout'){logout();return;}if(action==='status')void execute('status');else if(action==='copy'){const rev=generation;if(navigator.clipboard?.writeText)navigator.clipboard.writeText(Array.from(log.children).map(section=>Array.from(section.children).map(el=>el.innerText).join('\n')).join('\n\n')).catch(()=>{if(rev===generation&&token())append('기타','copy','복사','error',null,'복사 실패');});else append('기타','copy','복사','error',null,'복사 기능을 사용할 수 없습니다.');}else if(action==='clear')log.replaceChildren();else if(action==='emergency'){const code=emergencyInput.value.trim();emergencyInput.value='';if(code)void execute('emergency',{code});else append('비상 인증키 검사','emergency','비상 인증키 검사','info',null,'비상 인증키를 입력해 주세요.');}else if(button.dataset.adminCheck)void execute('check',{kind:button.dataset.adminCheck});else if(button.dataset.adminTest)void execute('test',{kind:button.dataset.adminTest});});
  dialog.addEventListener('cancel',()=>logout());
  dialog.addEventListener('close',()=>{if(!dialog.open)logout();});
  for(const type of ['pointerdown','keydown','wheel','input'])dialog.addEventListener(type,event=>{if(event.isTrusted&&token()){idleUntil=Date.now()+IDLE_MS;schedule();}},{passive:true});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)token();});
  window.addEventListener('pagehide',()=>logout());
  window.addEventListener('pageshow',event=>{if(event.persisted)logout();});
  try{sessionStorage.removeItem('nexus.hall.admin.v1');}catch{/* 저장소 접근이 차단되어도 메모리 인증은 유지한다. */}
  window.NexusAdmin={logout,open};show();
})();
