/* 명예의 전당: 저장 프리셋의 독립 계산, SVG 카드, 공개 기록 API */
(() => {
  'use strict';
  /* ── 01 · 분류·테마·상태 ── */
  const CATEGORIES={all:['all'],solo:['solo-normal','solo-honor'],coop:['coop'],tower:['tower'],planet:['coral','aiur','xerus']};
  const GROUP_LABELS={all:'전체',solo:'개인전',coop:'협동전',tower:'도전의 탑',planet:'행성탐사'};
  const LABELS={all:'전체','solo-normal':'일반','solo-honor':'명예',coop:'협동전',tower:'도전의 탑',coral:'코랄',aiur:'아이어',xerus:'제루스'};
  const NORMAL_TIERS=[
    ['#C1D0DC','#60798D','#223240'],['#B4E4FF','#397FBE','#173753'],['#E2CBFF','#9160D1','#392454'],['#D8FFF1','#439F9C','#123E44'],['#FFF0B4','#C39946','#55401D'],['#FFD1B2','#C84E55','#562131'],['#FFF3D3','#B08DEB','#342653']
  ];
  const HONOR_TIERS=[['#D7B494','#956243','#3C2925'],['#E0EAF8','#7D94B4','#26364D'],['#FFE4A0','#B28A39','#4C3519'],['#F0B5FF','#A45AC7','#43204E'],['#FFF2CB','#D2A35A','#322A50']];
  const FLOOR_TIERS={tower:['#D8EEFF','#6489B1','#21354B'],coral:['#F3D4AA','#A8754B','#4F3226'],aiur:['#D5F8E3','#50A78D','#20554D'],xerus:['#EBD1F8','#9969AF','#473251']};
  const ARTIFACT_GLYPH='<svg viewBox="0 0 32 36" aria-hidden="true"><path d="M16 2 27 9 29 22 22 31 16 35 10 31 3 22 5 9Z" fill="#263c4c" stroke="#a6c7d6"/><path d="m16 6 5 8-2 8-3 7-3-7-2-8z" fill="#8ee9ff" stroke="#d8f9ff"/><path d="m6 10 4 4-2 8 5 8m13-20-4 4 2 8-5 8M16 2v4m0 23v6" fill="none" stroke="#d7b880" stroke-width="1.5"/></svg>';
  const OWNER_KEY='nexus.hall.owner.v1', PLAYER_KEY='nexus.hall.player', ADMIN_KEY='nexus.hall.admin.v1';
  const OWNER_TOKEN_PATTERN=/^[a-f0-9]{64}$/;
  let svgSequence=0;
  let overlay, body, status, state={tab:'all',searchTab:'group',scope:'all',group:'all',category:'all',battle:'',cursor:null,records:[],detail:null,preview:null,search:'',filters:{},duplicate:false,loading:false,listError:false,revision:0};
  let searchTimer=null, statusTimer=null;
  const el=selector=>overlay.querySelector(selector);
  const esc=escapeHtml;
  const pc=()=>!DPS_BODY.classList.contains('is-mobile')&&!DPS_BODY.classList.contains('is-tablet')&&!(Math.min(innerWidth,innerHeight)<=600 || (Math.min(innerWidth,innerHeight)<=1024&&Math.max(innerWidth,innerHeight)<=1366));
  const stageUnit=category=>FLOOR_TIERS[category]?'층':'라운드';
  const artifact=r=>!FLOOR_TIERS[r.category]&&(r.battleMode?r.battleMode==='artifact':/^-[ ]유물 DPS: /m.test(r.reportText||''));
  /* ── 02 · 등급 SVG 및 기록 카드 ── */
  function grade(r){
    if(r.category==='solo-honor') return ['B','A','S','X','XD'][HONOR_PENANCE_LEVELS.indexOf(r.penance)] || '';
    return r.penance<=16?`Ex ${r.penance}`:({17:'Ex M',18:'Le S',19:'Le SS',20:'Le SSS'})[r.penance];
  }
  function tier(r){
    const honor=r.category==='solo-honor', floor=FLOOR_TIERS[r.category];
    const level=floor?3:honor?Math.max(0,HONOR_PENANCE_LEVELS.indexOf(r.penance)):r.penance<=9?0:r.penance<=13?1:r.penance<=16?2:r.penance-14;
    return {honor,floor,level,colors:floor||(honor?HONOR_TIERS[level]:NORMAL_TIERS[level])||NORMAL_TIERS[0]};
  }
  function emblem(r,{honor,floor,level,colors:[light,mid,dark]}){
    const id=`hof${++svgSequence}`;
    const metal=`url(#${id}m)`, aura=`url(#${id}a)`, planet=`url(#${id}p)`;
    const rays=level>=3?Array.from({length:level>=4?16:8},(_,i)=>`<path d="M120 5l4 20-4 9-4-9z" transform="rotate(${i*360/(level>=4?16:8)} 120 105)" fill="${light}" opacity=".45"/>`).join(''):'';
    const wings=Array.from({length:Math.min(level+1,6)},(_,i)=>`<path d="M${72-i*2} ${65+i*12}L${43-i*5} ${34+i*17}L${50-i*3} ${68+i*14}L${77-i} ${98+i*9}Z M${168+i*2} ${65+i*12}L${197+i*5} ${34+i*17}L${190+i*3} ${68+i*14}L${163+i} ${98+i*9}Z" fill="${metal}" stroke="${light}" stroke-width=".65"/>`).join('');
    const gems=Array.from({length:Math.min(level+1,5)},(_,i)=>`<path d="M${120+(i-(Math.min(level+1,5)-1)/2)*11} 143l3.5 5-3.5 5-3.5-5Z" fill="${light}"/>`).join('');
    let center;
    if(floor){
      const art={
        tower:`<path d="M75 155L86 141 89 103 99 91 102 62 120 30 138 62 141 91 151 103 154 141 165 155Z" fill="${metal}" stroke="${light}"/><path d="M120 34v121h37l-11-50-13-14-7-32z" fill="${dark}"/><path d="M120 48l6 19-6 19-6-19z M120 98l7 23-7 23-7-23z" fill="${light}"/><path d="M75 156l45 20 45-20" fill="none" stroke="${metal}" stroke-width="4"/>`,
        coral:`<circle cx="120" cy="105" r="47" fill="${planet}" stroke="${light}"/><g clip-path="url(#${id}c)"><path d="M68 90q36-31 57-12t49-9v23q-28 18-57 4T65 110z M67 130q26-22 49-9t58-9l-5 37-93 5z" fill="${mid}"/><path d="M82 69l20 19-11 23 30 28 M148 62l-18 30 16 24-18 30" fill="none" stroke="${light}" opacity=".7"/><path d="M89 103l12-8 10 9-10 8z M139 116l12-6 12 10-14 9z" fill="${dark}" stroke="${light}"/></g><ellipse cx="120" cy="105" rx="78" ry="23" transform="rotate(-30 120 105)" fill="none" stroke="${metal}" stroke-width="2"/>`,
        aiur:`<circle cx="120" cy="105" r="47" fill="${planet}" stroke="${light}"/><g clip-path="url(#${id}c)"><path d="M77 61l36 7 11 24-29 13-20 23-11-28z M148 88l29 7-5 46-37 15-13-26z" fill="#648F57" stroke="#A3C28C"/></g><ellipse cx="120" cy="105" rx="77" ry="22" transform="rotate(-30 120 105)" fill="none" stroke="${metal}"/><path d="M120 40l20 60-20 48-20-48z" fill="${metal}" stroke="${light}"/><path d="M120 40v108l-20-48z" fill="#387F82"/><path d="M95 68l-17 33 14 32 11-33z M145 68l17 33-14 32-11-33z" fill="${mid}" stroke="${light}"/>`,
        xerus:`<circle cx="120" cy="105" r="47" fill="${planet}" stroke="${light}"/><g clip-path="url(#${id}c)"><path d="M68 82q26-24 46-7t56 6l-13 29q-26-11-42 1T68 123z M73 144q23-21 43-8t53-7l-5 30H74z" fill="${mid}"/><path d="M85 64q32 36 15 80 M114 60q-16 38 22 90 M148 70q-20 38 6 72" fill="none" stroke="${light}" opacity=".55"/></g><path d="M59 44Q29 122 120 179Q67 132 81 90L62 107Z M181 44Q211 122 120 179Q173 132 159 90L178 107Z" fill="${metal}" stroke="${light}"/><path d="M120 73q26 30 0 62-26-32 0-62z" fill="${dark}" stroke="${light}"/><path d="M120 86l7 18-7 18-7-18z" fill="${light}"/>`
      }[r.category];
      center=`<path d="M120 19L186 55 178 141 120 190 62 141 54 55Z" fill="${dark}" stroke="${metal}" stroke-width="2"/><path d="M120 30l57 31-7 74-50 44-50-44-7-74z" fill="none" stroke="${mid}"/>${art}`;
    }else if(honor){
      const laurels=Array.from({length:level+4},(_,i)=>`<path d="M46 111Q20 99 28 81 49 91 46 111Z" transform="rotate(${i*14-30} 120 105)" fill="${metal}"/><path d="M194 111Q220 99 212 81 191 91 194 111Z" transform="rotate(${-i*14+30} 120 105)" fill="${metal}"/>`).join('');
      center=`<path d="M120 192Q38 166 43 84 M120 192Q202 166 197 84" fill="none" stroke="${metal}" stroke-width="3"/>${laurels}<circle cx="120" cy="105" r="66" fill="${metal}" stroke="${light}"/><circle cx="120" cy="105" r="58" fill="${dark}" stroke="${mid}" stroke-width="2"/><circle cx="120" cy="105" r="51" fill="none" stroke="${light}" opacity=".4"/><path d="M85 62L78 35 101 46 120 21 139 46 162 35 155 62Z" fill="${metal}" stroke="${light}"/><path d="M120 29l9 15-9 15-9-15z" fill="${level===4?'#D6BEFF':light}" stroke="${light}"/><text x="120" y="124" fill="${light}" font-size="46" font-weight="800" text-anchor="middle">${esc(grade(r))}</text>${gems}`;
    }else{
      center=`${level>=4?`<path d="M67 57L53 13 84 34 101 18 120 38 139 18 156 34 187 13 173 57Z" fill="${metal}" stroke="${light}"/>`:''}<path d="M120 23L181 55 174 133 120 185 66 133 59 55Z" fill="${metal}" stroke="${light}" stroke-width="1.5"/><path d="M120 32L172 60 165 129 120 173 75 129 68 60Z" fill="${dark}" stroke="${mid}" stroke-width="1.5"/><path d="M120 41L164 64 157 123 120 160 83 123 76 64Z" fill="none" stroke="${light}" opacity=".4"/><path d="M120 45l${level>=2?10:6} 15-${level>=2?10:6} 15-${level>=2?10:6}-15Z" fill="${light}"/><text x="120" y="111" fill="${light}" font-size="${r.penance===20?25:30}" font-weight="800" text-anchor="middle">${esc(grade(r))}</text><path d="M95 125h50m-37 6h24" stroke="${mid}"/>${gems}`;
    }
    return `<svg class="hof-emblem" viewBox="0 0 240 210" aria-hidden="true" focusable="false"><defs><linearGradient id="${id}m" x2="1" y2="1"><stop stop-color="${light}"/><stop offset=".25" stop-color="${mid}"/><stop offset=".47" stop-color="${light}"/><stop offset=".75" stop-color="${dark}"/><stop offset="1" stop-color="${light}"/></linearGradient><radialGradient id="${id}a"><stop stop-color="${mid}" stop-opacity=".45"/><stop offset="1" stop-color="${dark}" stop-opacity="0"/></radialGradient><radialGradient id="${id}p" cx=".3" cy=".25"><stop stop-color="${light}"/><stop offset=".55" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></radialGradient><clipPath id="${id}c"><circle cx="120" cy="105" r="47"/></clipPath></defs><circle cx="120" cy="105" r="102" fill="${aura}"/>${level>=2?`<circle cx="120" cy="105" r="92" fill="none" stroke="${mid}" opacity=".45"/><circle cx="120" cy="105" r="85" fill="none" stroke="${light}" stroke-dasharray="1 7" opacity=".5"/>`:''}${rays}${wings}${center}<path d="M120 3l6 11-6 11-6-11z M120 185l8 11-8 12-8-12z" fill="${metal}" stroke="${light}"/>${level>=4?`<path d="M10 105h24m-12-12v24 M206 105h24m-12-12v24" stroke="${light}" opacity=".8"/>`:''}</svg>`;
  }
  const GLYPH_PATHS={trophy:'M7 3h10v8a5 5 0 0 1-10 0z M7 5H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4M12 16v4m-5 1h10',solo:'m4 3 16 16-2 2L2 5z M15 14l5-11 2 2-10 14 M2 17l5 5 M17 2l5 5',coop:'M8 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6m8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6M2 21v-4a6 6 0 0 1 12 0v4m1-9a6 6 0 0 1 7 5v4',tower:'M5 22h14l-2-13 2-6h-4v3H9V3H5l2 6z M7 10h10m-7 12v-6h4v6',planet:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 15C-2 19 5 24 16 14S26 0 18 5',all:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',mine:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 22v-3a8 8 0 0 1 16 0v3',upload:'M12 16V3m-5 5 5-5 5 5M3 16v5h18v-5',arrow:'m9 5 7 7-7 7',back:'m14 5-7 7 7 7',normal:'M12 2l8 4v7c0 4-4 7-8 9-4-2-8-5-8-9V6z M8 12l4 4 4-4',honor:'M3 6l5 4 4-7 4 7 5-4-3 13H6z M7 22h10',coral:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M4 9l6-3 3 5-4 4 5 5m5-13-4 6 4 3',aiur:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M12 4l4 8-4 8-4-8z',xerus:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M5 5q-3 9 7 14Q6 12 8 7m11-2q3 9-7 14 6-7 4-12',lock:'M5 10h14v11H5z M8 10V6a4 4 0 0 1 8 0v4 M12 14v3',logout:'M10 3H4v18h6 M9 12h13m-5-5 5 5-5 5'};
  function glyph(name){
    return `<svg class="hof-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${GLYPH_PATHS[name]||GLYPH_PATHS.all}"/></svg>`;
  }
  function card(r,interactive=true){
    const rank=tier(r),{floor,honor,level,colors:[light,mid]}=rank;
    const strength=floor?24:24+56*(honor?level/(HONOR_TIERS.length-1):Math.max(0,Math.min(20,Number(r.penance)||0))/20);
    const theme=`--hof-card-light:${light};--hof-card-edge:${mid};--hof-edge-strength:${strength}%`;
    const heading=floor?(r.category==='tower'?'도전의 탑':LABELS[r.category]):r.difficulty;
    const tag=interactive?'button':'div',managed=state.tab==='admin'&&adminToken()&&r.id;
    const markup=`<${tag} class="${managed?'hof-card-main':'hof-card'}" style="${theme}" ${interactive?`type="button" data-hof-record="${esc(r.id)}"`:''}><span class="hof-card-context">${esc(r.mode)}</span><span class="hof-card-core"><span class="hof-card-emblem">${emblem(r,rank)}</span><span class="hof-card-info"><strong class="hof-card-title">${esc(heading)}</strong><span class="hof-card-stage"><b>${esc(r.stage)}</b><span>${stageUnit(r.category)}</span></span>${artifact(r)?`<span class="hof-artifact-mark" title="유물 · 중추석">${ARTIFACT_GLYPH}<span>유물</span></span>`:''}</span></span><span class="hof-card-player">${glyph('mine')}<span>${esc(r.player||'플레이어명')}</span>${interactive?glyph('arrow'):''}</span></${tag}>`;
    return managed?`<div class="hof-card hof-managed-card" style="${theme}">${markup}<button class="hof-action is-danger hof-card-delete" type="button" data-hof-delete="${esc(r.id)}" aria-label="${esc(r.player)} 기록 삭제">기록 삭제</button></div>`:markup;
  }
  /* ── 03 · 소유권·인증·API ── */
  function owner(create=false){
    let token=localStorage.getItem(OWNER_KEY);
    if(!token&&create){token=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');localStorage.setItem(OWNER_KEY,token);}
    return OWNER_TOKEN_PATTERN.test(token||'')?token:'';
  }
  // 소유권은 전체 백업에서만 이전하며 제작자 인증 정보는 포함하지 않는다.
  function validateOwnership(data){
    if(!data||typeof data!=='object'||Array.isArray(data)||typeof data.ownerToken!=='string'||!OWNER_TOKEN_PATTERN.test(data.ownerToken)||typeof data.player!=='string'||data.player.length>40||Object.keys(data).some(key=>key!=='ownerToken'&&key!=='player'))throw Error('명예의 전당 소유권 정보가 올바르지 않습니다. 기존 저장값은 유지됩니다.');
    return {ownerToken:data.ownerToken,player:data.player};
  }
  function backupOwnership(){
    const token=owner();
    return token?validateOwnership({ownerToken:token,player:localStorage.getItem(PLAYER_KEY)||''}):null;
  }
  function restoreOwnership(data){
    const {ownerToken,player}=validateOwnership(data);
    localStorage.setItem(OWNER_KEY,ownerToken);
    localStorage.setItem(PLAYER_KEY,player);
    if(owner()!==ownerToken||localStorage.getItem(PLAYER_KEY)!==player)throw Error('명예의 전당 소유권을 저장하지 못했습니다.');
  }
  function adminToken(){
    const token=sessionStorage.getItem(ADMIN_KEY)||'';
    if(!/^\d{13}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(token)||Number(token.split('.')[0])<=Date.now()){sessionStorage.removeItem(ADMIN_KEY);return '';}
    return token;
  }
  async function api(path='',options={}){
    const headers={'Accept':'application/json'};
    if(options.auth){const token=owner(options.method==='POST');if(!token)throw Error('이 브라우저에 등록된 기록 소유권이 없습니다.');headers.Authorization=`Bearer ${token}`;}
    if(options.admin){const token=adminToken();if(!token)throw Error('관리자 인증이 필요합니다.');headers.Authorization=`Bearer ${token}`;}
    if(options.data)headers['Content-Type']='application/json';
    const res=await fetch(`https://nexus-hall-api.nexus-db.workers.dev/api/hof${path}`,{method:options.method||'GET',headers,body:options.data?JSON.stringify(options.data):undefined,cache:'no-store'});
    const data=await res.json().catch(()=>null);
    if(res.status===401&&options.admin){sessionStorage.removeItem(ADMIN_KEY);state.tab='all';resetView();renderNav();loadList();}
    if(!res.ok||!data){const error=Error(data?.error||'기록 서버에 연결할 수 없습니다. D1 연결과 배포 설정을 확인해 주세요.');error.status=res.status;throw error;}
    return data;
  }
  /* ── 04 · 조회 상태·분류·검색 ── */
  const STATUS_LABELS={'기록 조회 중…':'조회 중…','상세 기록 조회 중…':'상세 조회 중…','기록 계산 중…':'계산 중…','기록 저장 중…':'등록 중…','기록 저장 완료':'등록 완료','기록 삭제 완료':'삭제 완료','이 브라우저에서 등록한 기록이 없습니다.':'내 기록 없음','등록된 기록이 없습니다.':'기록 없음','기록 서버에 연결할 수 없습니다.':'서버 연결 실패','기록 서버에 연결할 수 없습니다. D1 연결과 배포 설정을 확인해 주세요.':'서버 연결 실패','Failed to fetch':'서버 연결 실패','관리자 암호가 올바르지 않습니다.':'암호 불일치','관리자 암호 설정이 필요합니다.':'관리자 암호 설정 필요','관리자 인증이 필요합니다.':'인증 필요','등록 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.':'요청 제한 · 잠시 후 재시도','저장된 유닛 보드 정보가 없는 프리셋입니다. 기존 프리셋을 먼저 갱신해 주세요.':'프리셋 갱신 필요','클리어 기준·기대값·달성률을 계산할 수 없는 프리셋입니다.':'계산 불가','프리셋 데이터가 올바르지 않습니다.':'프리셋 오류'};
  function setStatus(message='',error=false,temporary=false){
    clearTimeout(statusTimer);statusTimer=null;
    const text=STATUS_LABELS[message]||message;status.textContent=text.length>36?text.slice(0,35)+'…':text;status.title=message;status.classList.toggle('is-error',error);
    const success=!error&&['기록 저장 완료','기록 삭제 완료','인증 완료'].includes(message);status.classList.toggle('is-success',success);
    if(!error&&(temporary||success))statusTimer=setTimeout(()=>setStatus(),2000);
  }
  function resetView(){clearTimeout(searchTimer);searchTimer=null;state.revision++;state.loading=false;state.listError=false;state.cursor=null;state.records=[];state.detail=null;state.preview=null;state.duplicate=false;setStatus();}
  const queryCategory=()=>state.searchTab==='detail'?state.scope:state.category;
  function planetCategories(){const planets=CATEGORIES.planet,index=planets.indexOf(planetExplorationRegion(currentPlanetExplorationDifficulty()));return [...planets.slice(index),...planets.slice(0,index)];}
  function renderNav(){
    const planets=planetCategories();
    const authenticated=!!adminToken();
    el('[data-hof-main]').innerHTML=[['all','전체 기록','all'],['mine','내 기록','mine'],...(authenticated?[['admin','기록 관리','lock']]:[])].map(([id,label,icon])=>`<button type="button" data-hof-tab="${id}" aria-pressed="${state.tab===id&&(id!=='all'||queryCategory()==='all')}">${glyph(icon)}${label}</button>`).join('');
    el('[data-hof-tab="upload"]').setAttribute('aria-pressed',String(state.tab==='upload'));
    const groups=el('[data-hof-classify]'),subs=el('[data-hof-sub]');
    const browsing=!['upload','auth'].includes(state.tab),detailed=state.searchTab==='detail',searchTabs=el('[data-hof-search-tabs]');
    searchTabs.hidden=!browsing;for(const button of searchTabs.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.hofSearchTab===state.searchTab));
    groups.hidden=!browsing||detailed;
    const count='<span class="hof-nav-count" data-hof-count aria-live="polite" title="현재 불러온 기록 수"></span>';
    const subtitles={all:'모든 기록 분류',solo:'일반 / 명예',coop:'3인 · 일반 / 유물',tower:'층수 기록',planet:planets.map(category=>LABELS[category]).join(' / ')};
    groups.innerHTML=Object.keys(CATEGORIES).map(group=>`<button type="button" data-hof-group="${group}" aria-pressed="${state.group===group}">${glyph(group)}<span><strong>${GROUP_LABELS[group]}</strong><small>${subtitles[group]}</small></span>${state.group===group&&CATEGORIES[group].length===1&&group!=='coop'?count:''}</button>`).join('');
    const battleTabs=['solo-normal','coop'].includes(state.category)?[['all','전체'],['normal','일반'],['artifact','유물']].map(([battle,label])=>`<button type="button" data-hof-battle="${battle}" aria-pressed="${(state.battle||'all')===battle}">${battle==='artifact'?ARTIFACT_GLYPH:glyph(battle==='all'?'all':'normal')}${label}${(state.battle||'all')===battle?count:''}</button>`).join(''):'';
    subs.hidden=groups.hidden||(CATEGORIES[state.group].length===1&&!battleTabs);
    subs.innerHTML=state.group==='coop'?battleTabs:(state.group==='planet'?planets:CATEGORIES[state.group]).map(category=>`<button type="button" data-hof-category="${category}" aria-pressed="${state.category===category}">${glyph(category==='solo-normal'?'normal':category==='solo-honor'?'honor':category)}${LABELS[category]}${state.category===category&&CATEGORIES[state.group].length>1&&!battleTabs?count:''}</button>${category==='solo-normal'&&battleTabs?`<div class="hof-battle-tabs" role="group" aria-label="전투 모드">${battleTabs}</div>`:''}`).join('');
    groups.querySelector(`[data-hof-group="${state.group}"]`).after(subs);
    el('[data-hof-list-tools]').hidden=!browsing;el('[data-hof-search]').value=state.search;
    const filters=el('[data-hof-filters]');filters.hidden=!browsing||!detailed;el('[data-hof-scope]').value=state.scope;
    if(browsing&&detailed){
      const scope=state.scope,stage=filters.querySelector('[data-hof-filter="stage"]');
      const combatDifficulties=scope==='coop'?COOP_DPS_TABLE_DIFFICULTIES:DPS_TABLE_DIFFICULTIES;
      const planetDifficulties=planets.map(category=>`행성탐사 (${LABELS[category]})`),floorDifficulties=scope==='tower'?['도전의 탑']:scope==='planet'?planetDifficulties:['도전의 탑',...planetDifficulties];
      const difficulties=scope==='tower'||scope==='planet'?floorDifficulties:scope==='all'?[...combatDifficulties,...floorDifficulties]:combatDifficulties;
      const floor=scope==='tower'||scope==='planet'||(scope==='all'&&floorDifficulties.includes(state.filters.difficulty)),stageType=floor?'floor':'round';
      const honor=state.filters.honor==='honor',penances=honor?HONOR_PENANCE_LEVELS:Array.from({length:scope==='coop'?14:21},(_,i)=>i);
      for(const [key,items] of [['difficulty',difficulties],['penance',penances]]){const field=filters.querySelector(`[data-hof-filter="${key}"]`);field.innerHTML='<option value="">전체</option>'+items.map(v=>`<option value="${esc(v)}">${key==='penance'&&honor?esc(`${['B','A','S','X','XD'][HONOR_PENANCE_LEVELS.indexOf(v)]} · ${v}`):esc(v)}</option>`).join('');if(!items.some(v=>String(v)===state.filters[key]))delete state.filters[key];}
      filters.querySelectorAll('[data-hof-combat-filter],[data-hof-honor-filter]').forEach(label=>{label.hidden=floor||(label.hasAttribute('data-hof-honor-filter')&&scope==='coop');if(label.hidden)delete state.filters[label.querySelector('[data-hof-filter]').dataset.hofFilter];});
      if(stage.dataset.hofStageType&&stage.dataset.hofStageType!==stageType)delete state.filters.stage;
      stage.closest('label').classList.toggle('hof-filter-wide',floor);stage.dataset.hofStageType=stageType;stage.max=scope==='tower'||state.filters.difficulty==='도전의 탑'?90:floor?100:300;const stageLabel=floor?'층수':'라운드';el('[data-hof-stage-label]').textContent=stageLabel;stage.setAttribute('aria-label',stageLabel);if(Number(state.filters.stage)>Number(stage.max))delete state.filters.stage;
      for(const field of filters.querySelectorAll('[data-hof-filter]'))field.value=state.filters[field.dataset.hofFilter]||'';
    }
    const adminLabel=authenticated?'로그아웃':'제작자 인증';
    el('[data-hof-admin]').innerHTML=`<button class="hof-admin-button" type="button" ${authenticated?'data-hof-logout':`data-hof-tab="auth" aria-pressed="${state.tab==='auth'}"`} aria-label="${adminLabel}" title="${adminLabel}">${glyph(authenticated?'logout':'lock')}</button>`;
  }
  function renderList(){
    const count=state.listError||state.loading&&!state.records.length?'':`${state.records.length}${state.cursor?'+':''}`;el('[data-hof-count]').textContent=count;
    body.innerHTML=`${state.records.length?`<div class="hof-grid">${state.records.map(r=>card(r)).join('')}</div>`:''}${state.cursor?`<button class="hof-action hof-more" type="button" data-hof-more ${state.loading?'disabled':''}>더 보기</button>`:''}`;
  }
  async function loadList(append=false){
    if(state.loading)return;
    if(!append){state.cursor=null;state.records=[];state.detail=null;body.scrollTop=0;}
    const rev=++state.revision;state.listError=false;state.loading=true;renderList();setStatus('기록 조회 중…');
    try{
      if(state.tab==='mine'&&!owner()){state.cursor=null;return;}
      const qs=new URLSearchParams({category:queryCategory()});if(state.tab==='mine')qs.set('mine','1');if(state.tab==='admin')qs.set('admin','1');if(state.search)qs.set('q',state.search);if(state.searchTab==='detail'){for(const [key,value] of Object.entries(state.filters))if(value!=='')qs.set(key,value);if(state.scope==='all'&&state.filters.stage)qs.set('stageType',el('[data-hof-filter="stage"]').dataset.hofStageType);}else if(state.battle)qs.set('battle',state.battle);if(append&&state.cursor)qs.set('cursor',state.cursor);
      const data=await api(`?${qs}`,{auth:state.tab==='mine',admin:state.tab==='admin'});
      if(rev!==state.revision)return;
      state.records.push(...data.records);state.cursor=data.cursor||null;setStatus(state.records.length?(state.searchTab==='detail'?`${state.records.length}${state.cursor?'+':''}건 조회`:''):'등록된 기록이 없습니다.',false,state.records.length>0&&state.searchTab==='detail');
    }catch(error){if(rev===state.revision){state.listError=true;setStatus(error.message==='Failed to fetch'?'기록 서버에 연결할 수 없습니다.':error.message,true);}}
    finally{if(rev===state.revision){state.loading=false;renderList();if(state.tab==='mine'&&!owner())setStatus('이 브라우저에서 등록한 기록이 없습니다.');}}
  }
  /* ── 05 · 상세 기록 렌더링 ── */
  function reportHtml(record,leadingCard=''){
    const sections=record.reportText.split(/\r?\n\s*\r?\n/).filter(part=>part.trim()).map(part=>part.split(/\r?\n/));
    const combat=['solo-normal','solo-honor','coop'].includes(record.category);
    const table=(headers,rows)=>`<table class="hof-report-table"><thead><tr>${headers.map(label=>`<th scope="col">${esc(label)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`;
    const groups=[['빌드 설정','재화 현황'],['이달의 룬 효과','강화 효과','선택 버프']];
    const rendered=sections.map(([title,...lines])=>{
      const sanctuary=title==='성소 정보',units=title.startsWith('선택 유닛 정보'),sub=groups.some(titles=>titles.includes(title));
      const section=sub?`<div class="hof-report-subsection"><h5>${esc(title==='빌드 설정'?'룬 정보':title)}</h5>`:`<div class="hof-report-section${sanctuary||units?' hof-report-wide':''}"><h4>${esc(title)}</h4>`;
      const values=sanctuary||units?lines.map(line=>line.replace(/^\s*- /,'').split(' · ')):[];
      if(sanctuary&&values.length&&values.every(c=>c.length===6&&/^\d+$/.test(c[0])&&/^\d+ ~ \d+$/.test(c[1])&&[2,4].every(i=>c[i]==='—'?c[i+1]==='—':/^\d+$/.test(c[i+1])))){
        const rows=values.map(([slot,range,skill1,count1,skill2,count2])=>`<tr><th scope="row">${esc(slot)}</th><td>${esc(range)}</td><td>${esc(skill1==='—'?'—':`${skill1} ${count1}회`)}</td><td>${esc(skill2==='—'?'—':`${skill2} ${count2}회`)}</td></tr>`).join('');
        return section+table(['슬롯 번호',combat?'라운드 구간':'층 구간','1번 스킬 · 사용 횟수','2번 스킬 · 사용 횟수'],rows)+'</div>';
      }
      if(units&&values.length){
        const groups=[];let valid=true;
        for(const c of values){
          if((c.length===4||c.length===6)&&/^\d+$/.test(c[0])&&/^강화 /.test(c[3])&&(c.length===4||/^돌파 /.test(c[4]))){
            groups.push({cells:[c[0],c[1],c[2],c[3].slice(3)],members:c.length===6?[['',c[4].slice(3),c[5]]]:[]});
          }else if(c.length===3&&/^\d+번$/.test(c[0])&&/^돌파 /.test(c[1])&&groups.length&&groups.at(-1).members.every(m=>m[0])){
            groups.at(-1).members.push([c[0],c[1].slice(3),c[2]]);
          }else{valid=false;break;}
        }
        if(valid&&groups.length&&groups.every(g=>g.members.length)){
          const expanded=groups.some(g=>g.members[0][0]);
          const rows=groups.map(({cells,members})=>{
            const span=members.length>1?` rowspan="${members.length}"`:'';
            return members.map(([number,limit,jewel],i)=>`<tr>${i===0?`<th scope="row"${span}>${esc(cells[0])}</th>${cells.slice(1).map(c=>`<td${span}>${esc(c)}</td>`).join('')}`:''}${expanded?`<td>${esc(number?number.replace(/번$/,'기'):parseInt(cells[2],10)>1?'공통':'1기')}</td>`:''}<td>${esc(limit)}</td><td>${esc(jewel)}</td></tr>`).join('');
          }).join('');
          return section+table(['슬롯 번호','유닛명','마리수','강화',...(expanded?['개체']:[]),'한계 돌파','전설·신화 쥬얼'],rows)+'</div>';
        }
      }
      return section+`<dl>${lines.map(line=>{
        const nested=/^\s+- /.test(line), value=line.replace(/^\s*- /,'');
        const split=value.indexOf(': ');
        if(split>=0){const label=value.slice(0,split),data=value.slice(split+2);if(title==='선택 버프')return data.split(' · ').map(buff=>`<div><dt>${esc(label)}</dt><dd>${esc(buff)}</dd></div>`).join('');return `${combat&&title==='클리어 기록'&&['스펙 DPS','유물 DPS'].includes(label)?`<div><dt>전투 모드</dt><dd>${label==='유물 DPS'?'유물':'일반'}</dd></div>`:''}<div><dt>${esc(label)}</dt><dd>${esc(data)}</dd></div>`;}
        if(title==='이달의 룬 효과'||title==='강화 효과'){const match=/^(4월|9월|오버핸스|강화의 달인) (.+)$/.exec(value);if(match)return `<div><dt>${esc(match[1])}</dt><dd>${esc(match[2])}</dd></div>`;}
        const cells=value.split(' · ');
        return cells.length>1?`<div class="hof-report-line${nested?' is-nested':''}"><dd>${cells.map(cell=>`<span>${esc(cell)}</span>`).join('')}</dd></div>`:`<div class="hof-report-line"><dd>${esc(value)}</dd></div>`;
      }).join('')||'<div class="hof-report-line"><dd>없음</dd></div>'}</dl></div>`;
    });
    const clear=rendered.filter((_,i)=>sections[i][0]==='클리어 기록').join('');
    const columns=groups.map((titles,i)=>{const content=titles.map(title=>rendered.filter((_,j)=>sections[j][0]===title).join('')).join('');return content?`<div class="hof-report-section"><h4>${i===0?'빌드 설정':'효과 및 버프'}</h4>${content}</div>`:'';});
    const remaining=rendered.filter((_,i)=>sections[i][0]!=='클리어 기록'&&!groups.some(titles=>titles.includes(sections[i][0])));
    return `<div class="hof-report"><div class="hof-report-top">${leadingCard?`<div class="hof-detail-summary">${leadingCard}</div>`:''}${clear}</div>${columns.join('')}${remaining.join('')}</div>`;
  }
  async function showDetail(id){
    const rev=++state.revision;state.loading=false;setStatus('상세 기록 조회 중…');
    try{
      const r=await api(`/${encodeURIComponent(id)}`,{auth:state.tab==='mine'});
      if(rev!==state.revision)return;
      state.detail=r;setStatus();body.scrollTop=0;
      body.innerHTML=`<button class="hof-action" type="button" data-hof-back>${glyph('back')} 목록으로</button><div class="hof-detail"><section><h3>상세 기록</h3>${reportHtml(r,card(r,false))}</section></div>`;
    }catch(error){if(rev===state.revision)setStatus(error.message,true);}
  }
  /* ── 06 · 프리셋 독립 계산·등록 ── */
  function savedPresets(){
    const store=loadTraitPresetStore();
    return {store,presets:store.presets.filter(p=>{const v=p.state.values;return traitPresetCategoryKey(p)!=='coop'||normalizeTeamCountValue(v.team,3)==='3';})};
  }
  function renderUpload(){
    body.scrollTop=0;
    let list;try{list=savedPresets().presets;setStatus(list.length?'프리셋 선택':'저장된 프리셋 없음');}catch(error){list=[];setStatus(error.message,true);}
    let player='';try{player=localStorage.getItem(PLAYER_KEY)||'';}catch{}
    body.innerHTML=`<div class="hof-upload"><section class="hof-form"><div class="hof-register-heading"><h3>기록 등록</h3><button class="hof-action" type="button" data-hof-tab="all">${glyph('back')}목록으로</button></div><div class="hof-register-fields"><label>플레이어명<input data-hof-player maxlength="40" value="${esc(player)}" autocomplete="off" placeholder="플레이어명 입력"></label><label>저장된 프리셋<select data-hof-preset><option value="">프리셋 선택</option>${list.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></label><div data-hof-preview class="hof-preview"></div><p class="hof-duplicate-notice" data-hof-duplicate role="alert" hidden><strong>중복된 기록입니다.</strong><span>제작자에게 기존 기록 삭제를 요청한 후 다시 업로드해 주세요.</span></p></div><div class="hof-register-actions"><small id="hofPublicNotice">업로드하면 플레이어명과 기록이 공개됩니다.</small><button class="hof-action is-primary" type="button" data-hof-submit aria-describedby="hofPublicNotice" disabled>${glyph('upload')}기록 업로드</button></div></section><section class="hof-preview-report"><h3>기록 미리보기</h3><div data-hof-report></div></section></div>`;
  }
  function updatePreview(refreshReport=false){
    const p=state.preview;const player=el('[data-hof-player]')?.value.trim()||'';
    if(p){el('[data-hof-preview]').innerHTML=card({...p,player},false);if(refreshReport)el('[data-hof-report]').innerHTML=reportHtml(p);}
    const notice=el('[data-hof-duplicate]');if(notice)notice.hidden=!p||!state.duplicate;
    const submit=el('[data-hof-submit]');if(submit)submit.disabled=state.loading||!p||!player;
  }
  function createPresetReport(preset,store){
    if(!traitPresetHasUnitBoard(store,preset.id))throw Error('저장된 유닛 보드 정보가 없는 프리셋입니다. 기존 프리셋을 먼저 갱신해 주세요.');
    return withPresetCalculation(preset,store.jewelSettings,traitPresetUnitBoardState(store,preset.id),(stats,artifactDps)=>{
      const result=createDpsClearReport(stats,artifactDps);if(result.error)throw Error(result.error);
      const diff=vs('diff'), tower=isTowerDifficulty(),planet=isPlanetExplorationDifficulty(),coop=isCoopActive();
      if(coop&&effectiveTeamCount(diff)!==3)throw Error('협동전 3인 프리셋만 등록할 수 있습니다.');
      const category=tower?'tower':planet?planetExplorationRegion(diff):coop?'coop':honorModeEnabled()?'solo-honor':'solo-normal';
      const data={category,difficulty:dpsTargetDifficultyLabel(),mode:getDpsContextValues().modePrimary,penance:tower||planet?null:effectivePenanceValue(),stage:effectiveTargetRound(),reportText:result.plainText};
      if(result.report.required==='—'||result.report.expected==='—'||result.report.achievement==='—')throw Error('클리어 기준·기대값·달성률을 계산할 수 없는 프리셋입니다.');
      return data;
    });
  }
  function selectPreset(id){
    state.revision++;state.preview=null;state.duplicate=false;state.loading=!!id;updatePreview();
    el('[data-hof-preview]').innerHTML='';el('[data-hof-report]').textContent='';setStatus(id?'기록 계산 중…':'프리셋 선택');if(!id)return;
    try{
      const {store,presets}=savedPresets();const p=presets.find(item=>item.id===id);if(!p)throw Error('등록할 수 없는 프리셋입니다.');
      state.preview=createPresetReport(p,store);setStatus();
    }catch(error){setStatus(error.message,true);}
    finally{state.loading=false;updatePreview(true);}
  }
  async function submit(){
    if(state.loading||!state.preview)return;
    const player=el('[data-hof-player]').value.trim();if(!player)return;
    const rev=++state.revision;state.loading=true;state.duplicate=false;updatePreview();setStatus('기록 저장 중…');
    const {category,difficulty,mode,penance,stage,reportText}=state.preview;
    try{
      localStorage.setItem(PLAYER_KEY,player);
      await api('',{method:'POST',auth:true,data:{player,category,difficulty,mode,penance,stage,reportText,consent:true}});
    }catch(error){if(rev!==state.revision)return;state.loading=false;if(error.status===409){state.duplicate=true;updatePreview();const fields=el('.hof-register-fields');fields.scrollTop=fields.scrollHeight;setStatus();}else{updatePreview();setStatus(error.message,true);}return;}
    if(rev!==state.revision)return;
    state.group=Object.keys(CATEGORIES).find(g=>CATEGORIES[g].includes(category));state.category=category;state.battle='';state.tab='mine';state.searchTab='group';state.scope='all';state.filters={};resetView();renderNav();
    const listRev=state.revision+1;await loadList();if(listRev===state.revision&&!state.listError)setStatus('기록 저장 완료');
  }
  /* ── 07 · 관리자 기록 관리 ── */
  async function removeRecord(id){
    const r=state.detail?.id===id?state.detail:state.records.find(record=>record.id===id);if(!r||state.tab!=='admin'||!adminToken()||state.loading||!confirm(`${r.player} · ${r.difficulty} · ${r.stage}${stageUnit(r.category)} 기록을 영구 삭제하시겠습니까?`))return;
    const rev=++state.revision;state.loading=true;setStatus('삭제 중…');
    try{await api(`/${encodeURIComponent(r.id)}`,{method:'DELETE',admin:true});if(rev!==state.revision)return;resetView();const listRev=state.revision+1;await loadList();if(listRev===state.revision&&!state.listError)setStatus('기록 삭제 완료');}
    catch(error){if(rev===state.revision)setStatus(error.message,true);}finally{if(rev===state.revision)state.loading=false;}
  }
  function renderAuth(){setStatus('관리자 암호 입력');body.innerHTML=`<form class="hof-form hof-auth" data-hof-auth><h3>제작자 인증</h3><label>관리자 암호<input type="password" data-hof-password required maxlength="1024" autocomplete="current-password"></label><button class="hof-action is-primary" type="submit">인증</button></form>`;el('[data-hof-password]').focus();}
  async function authenticate(){
    if(state.loading)return;const input=el('[data-hof-password]'),password=input.value;if(!password)return;input.value='';const rev=++state.revision;state.loading=true;setStatus('인증 중…');
    try{const data=await api('/admin/login',{method:'POST',data:{password}});if(rev!==state.revision)return;sessionStorage.setItem(ADMIN_KEY,data.token);resetView();state.tab='admin';state.search='';state.filters={};renderNav();const listRev=state.revision+1;await loadList();if(listRev===state.revision&&!state.listError)setStatus('인증 완료');}catch(error){if(rev===state.revision)setStatus(error.message,true);}finally{if(rev===state.revision)state.loading=false;}
  }
  /* ── 08 · 모달 상태·이벤트 연결 ── */
  function close(){if(!overlay||overlay.hidden)return;resetView();overlay.hidden=true;DPS_BODY.classList.remove('hof-modal-open');const trigger=document.getElementById('hofOpen');if(trigger&&!trigger.hidden)trigger.focus({preventScroll:true});}
  function sync(){const trigger=document.getElementById('hofOpen');if(!trigger||!overlay)return;const available=pc()&&!DPS_ROOT.hidden;trigger.hidden=!available;trigger.disabled=!available;if(!available)close();}
  function open(){if(!pc()||DPS_ROOT.hidden)return;overlay.hidden=false;DPS_BODY.classList.add('hof-modal-open');state.tab='all';state.searchTab='group';state.scope='all';state.group=state.category='all';state.battle='';state.search='';state.filters={};resetView();renderNav();loadList();overlay.querySelector('[role="dialog"]').focus({preventScroll:true});}
  function init(){
    const trigger=document.getElementById('hofOpen');overlay=$('hofOverlay');if(!trigger||!overlay)return;
    if(window.NEXUS_WINDOW_MODE!=='main'){trigger.className='ui-toolbar-btn';$('dpsCompareOpen').before(trigger);}
    body=el('[data-hof-body]');status=el('[data-hof-status]');
    trigger.innerHTML=`${glyph('trophy')}명예의 전당`;
    el('[data-hof-heading]').innerHTML=`${glyph('trophy')}<span><strong>명예의 전당</strong></span>`;
    el('[data-hof-tab="upload"]').innerHTML=`${glyph('upload')}기록 업로드`;
    trigger.addEventListener('click',open);
    overlay.addEventListener('click',event=>{
      const t=event.target.closest('button');if(event.target===overlay||t?.hasAttribute('data-hof-close')){close();return;}if(!t)return;
      if(t.dataset.hofTab){if(t.dataset.hofTab===state.tab&&(state.tab!=='all'||(state.searchTab==='group'&&state.category==='all')))return;resetView();state.tab=t.dataset.hofTab;if(state.tab==='all')state.group=state.category='all';state.battle='';state.searchTab='group';state.scope='all';state.search='';state.filters={};renderNav();if(state.tab==='upload')renderUpload();else if(state.tab==='auth')renderAuth();else loadList();}
      else if(t.dataset.hofSearchTab){if(t.dataset.hofSearchTab===state.searchTab)return;const query=el('[data-hof-search]').value.trim();resetView();state.search=query;state.searchTab=t.dataset.hofSearchTab;renderNav();loadList();}
      else if(t.dataset.hofGroup||t.dataset.hofCategory||t.dataset.hofBattle){const battle=t.dataset.hofBattle==='all'?'':t.dataset.hofBattle||'',same=t.dataset.hofGroup===state.group||t.dataset.hofCategory===state.category||t.dataset.hofBattle===(state.battle||'all'),query=el('[data-hof-search]').value.trim();if(same&&state.battle===battle&&state.loading&&query===state.search)return;resetView();state.search=query;if(t.dataset.hofGroup){if(!same){state.group=t.dataset.hofGroup;state.category=(state.group==='planet'?planetCategories():CATEGORIES[state.group])[0];}}else if(t.dataset.hofCategory)state.category=t.dataset.hofCategory;state.battle=battle;renderNav();loadList();}
      else if(t.dataset.hofRecord)showDetail(t.dataset.hofRecord);
      else if(t.hasAttribute('data-hof-filter-reset')){const query=el('[data-hof-search]').value.trim();resetView();state.search=query;state.filters={};renderNav();loadList();}
      else if(t.hasAttribute('data-hof-more'))loadList(true);
      else if(t.hasAttribute('data-hof-back')){state.detail=null;renderList();setStatus();}
      else if(t.hasAttribute('data-hof-logout')){sessionStorage.removeItem(ADMIN_KEY);resetView();state.tab='all';state.searchTab='group';state.scope='all';state.group=state.category='all';state.battle='';state.search='';state.filters={};renderNav();loadList();}
      else if(t.dataset.hofDelete)removeRecord(t.dataset.hofDelete);
      else if(t.hasAttribute('data-hof-submit'))submit();
    });
    overlay.addEventListener('submit',event=>{if(event.target.matches('[data-hof-auth]')){event.preventDefault();authenticate();}});
    for(const type of ['input','compositionend'])overlay.addEventListener(type,event=>{if(type==='input'&&event.target.matches('[data-hof-player]')){state.duplicate=false;updatePreview();}else if(event.target.matches('[data-hof-search]')){clearTimeout(searchTimer);if(!event.isComposing)searchTimer=setTimeout(()=>{searchTimer=null;const query=event.target.value.trim();if(query!==state.search){resetView();state.search=query;loadList();}},500);}});
    overlay.addEventListener('change',event=>{if(event.target.matches('[data-hof-preset]'))selectPreset(event.target.value);else if(event.target.matches('[data-hof-scope]')){const scope=event.target.value;if(scope===state.scope)return;const query=el('[data-hof-search]').value.trim();resetView();state.search=query;state.scope=scope;state.filters={};renderNav();loadList();}else if(event.target.matches('[data-hof-filter]')){const field=event.target,key=field.dataset.hofFilter;if(!field.validity.valid){setStatus('조회 범위를 확인하세요.',true);return;}const value=field.value;if((state.filters[key]||'')===value)return;const query=el('[data-hof-search]').value.trim();resetView();state.search=query;if(value==='')delete state.filters[key];else state.filters[key]=value;if(['difficulty','honor'].includes(key))renderNav();loadList();}});
    overlay.addEventListener('keydown',event=>{
      if(event.key==='Escape'){event.preventDefault();close();return;}
      if(event.key==='Enter'&&event.target.matches('[data-hof-search]')&&!event.isComposing){event.preventDefault();const query=event.target.value.trim();if(query!==state.search||state.listError){resetView();state.search=query;loadList();}return;}
      if(event.key==='Enter'&&event.target.matches('[data-hof-filter="stage"]')){event.preventDefault();event.target.dispatchEvent(new Event('change',{bubbles:true}));return;}
      if(event.key!=='Tab')return;
      const items=[...overlay.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled])')].filter(e=>e.getClientRects().length);
      const first=items[0],last=items.at(-1);if(!first)return;
      if(event.shiftKey&&(document.activeElement===first||document.activeElement===overlay.querySelector('[role="dialog"]'))){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    });
    sync();
  }
  window.DpsHall={init,sync,backupOwnership,validateOwnership,restoreOwnership,ownershipKeys:Object.freeze([OWNER_KEY,PLAYER_KEY])};
})();
