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
  const ABYSS_TIERS={'Abyss road':['#D9B8FF','#8861B1','#241735'],'Deep Abyss':['#C0B9FF','#6053A0','#17132C']};
  const FLOOR_TIERS={tower:['#D8EEFF','#6489B1','#21354B'],coral:['#F3D4AA','#A8754B','#4F3226'],aiur:['#D5F8E3','#50A78D','#20554D'],xerus:['#EBD1F8','#9969AF','#473251']};
  const ARTIFACT_GLYPH='<svg viewBox="0 0 32 36" aria-hidden="true"><path d="M16 2 27 9 29 22 22 31 16 35 10 31 3 22 5 9Z" fill="#263c4c" stroke="#a6c7d6"/><path d="m16 6 5 8-2 8-3 7-3-7-2-8z" fill="#8ee9ff" stroke="#d8f9ff"/><path d="m6 10 4 4-2 8 5 8m13-20-4 4 2 8-5 8M16 2v4m0 23v6" fill="none" stroke="#d7b880" stroke-width="1.5"/></svg>';
  const {API_URL,owner,playerProfile}=window.NexusPlayer;
  const STATS_LABELS={artifact:'유물 DPS',spec:'스펙 DPS',rate:'클리어 달성률'};
  const statsMetrics=battle=>[battle==='artifact'?'artifact':'spec','rate'];
  let svgSequence=0;
  let suspended=false;
  let overlay, body, state={tab:'all',searchTab:'group',scope:'all',group:'all',category:'all',battle:'',cursor:null,records:[],detail:null,preview:null,search:'',filters:{},loading:false,listError:false,revision:0};
  let searchTimer=null, listReturn=null;
  let playerLookup;
  let stopCardMetrics=()=>{};
  const cardMetricCache=new Map();
  let stats={scope:'solo',filters:{},preset:null,queryPreset:null,query:null,result:null,zoom:null,page:null};
  const el=selector=>overlay.querySelector(selector);
  const esc=escapeHtml;
  const supported=()=>Math.min(innerWidth,innerHeight)>600;
  const stageUnit=category=>FLOOR_TIERS[category]?'층':'라운드';
  const artifact=r=>!FLOOR_TIERS[r.category]&&(r.battleMode?r.battleMode==='artifact':/^-[ ]유물 DPS: /m.test(r.reportText||''));
  /* ── 02 · 등급 SVG 및 기록 카드 ── */
  function grade(r){
    if(r.category==='solo-honor') return ['B','A','S','X','XD'][HONOR_PENANCE_LEVELS.indexOf(r.penance)] || '';
    return Number(r.penance)===0?'RXD':r.penance<=16?`Ex ${r.penance}`:({17:'Ex M',18:'Le S',19:'Le SS',20:'Le SSS'})[r.penance]||'';
  }
  function tier(r){
    const honor=r.category==='solo-honor', floor=FLOOR_TIERS[r.category];
    const abyss=!floor&&!honor&&ABYSS_TIERS[r.difficulty], base=!floor&&!honor&&!abyss&&Number(r.penance)===0;
    const level=floor?3:honor?Math.max(0,HONOR_PENANCE_LEVELS.indexOf(r.penance)):r.penance<=9?0:r.penance<=13?1:r.penance<=16?2:r.penance-14;
    return {honor,floor,abyss,level,base,colors:abyss||(base?['#BECBD6','#697A89','#202B36']:floor||(honor?HONOR_TIERS[level]:NORMAL_TIERS[level])||NORMAL_TIERS[0])};
  }
  function rankShield(level,label,stage,base,paint,honor){
    const {metal,enamel,light,mid,dark}=paint;
    const split=level>=3&&!base&&label.includes(' ');
    const [prefix,rank]=split?label.split(' '):['',label];
    const reinforced=honor||level>=2, elite=honor?level>=2:level>=4;
    const fins=reinforced?`<path d="M29 45 16 54 13 92 29 119 49 134 38 102 33 69Z M151 45 164 54 167 92 151 119 131 134 142 102 147 69Z" fill="${dark}" stroke="${mid}" stroke-width="1.5"/><path d="M29 48 22 58 20 89 34 113 43 121 34 96 30 68Z M151 48 158 58 160 89 146 113 137 121 146 96 150 68Z" fill="${metal}" stroke="${light}" stroke-opacity=".65"/>`:'';
    const crown=elite?`<path d="M55 31 51 20 73 26 90 11 107 26 129 20 125 31 90 45Z" fill="${metal}" stroke="${mid}"/><path d="M90 11 104 25 90 39 76 25Z" fill="${metal}" stroke="${light}"/><path d="M90 11 104 25 90 23Z" fill="${light}"/>`:'';
    return `${fins}
      <path d="M90 13 124 28 155 45 158 80 147 118 125 143 90 166 55 143 33 118 22 80 25 45 56 28Z" fill="${dark}" stroke="${mid}" stroke-width="2"/>
      <path d="M90 20 148 50 151 80 140 115 90 156 40 115 29 80 32 50Z" fill="${metal}" stroke="${light}" stroke-opacity=".65"/>
      <path d="M90 32 137 55 140 79 131 111 90 145 49 111 40 79 43 55Z" fill="${enamel}" stroke="${light}" stroke-opacity=".65"/>
      <path d="M90 39 130 60 133 79 124 107 90 136 56 107 47 79 50 60Z" fill="none" stroke="${mid}"/>
      <path d="M33 50 43 55 40 76 29 70 M147 50 137 55 140 76 151 70" fill="${light}" opacity=".42"/>
      ${!base?`<path d="M33 83 39 103 54 121 M147 83 141 103 126 121" fill="none" stroke="${light}" stroke-width="2" opacity=".65"/>`:''}
      ${elite?`<path d="M51 122 90 156 129 122 90 145Z" fill="${metal}" stroke="${mid}"/>`:''}
      ${crown||`<path d="M90 26 100 37 90 48 80 37Z" fill="${base?mid:metal}" stroke="${light}" stroke-opacity=".8"/>`}
      ${honor&&level>=1||!honor&&level>=3?`<path d="M35 57 42 65 36 78 29 68Z M145 57 138 65 144 78 151 68Z" fill="${metal}" stroke="${light}"/>`:''}
      ${honor&&level>=3||!honor&&level>=5?`<path d="M30 83 39 93 32 104 23 94Z M150 83 141 93 148 104 157 94Z" fill="${light}" stroke="${mid}"/>`:''}
      ${honor&&level===4||!honor&&level===6?`<path d="M90 17 99 25 90 34 81 25Z" fill="#E8D1FF" stroke="${light}"/>`:''}
      ${prefix?`<text x="90" y="59" class="hof-emblem-grade" font-size="13" fill="${light}">${esc(prefix)}</text>`:''}
      <text x="90" y="85" class="hof-emblem-grade" fill="${light}" font-size="${prefix?27:label.length>4?24:29}">${esc(rank)}</text>
      <path d="M62 96h56" stroke="${light}" opacity=".4"/>
      <text x="90" y="123" class="hof-emblem-grade" fill="${light}" font-size="${String(stage).length>3?22:28}">${esc(stage)}</text>`;
  }

  function abyssCrest(r,paint){
    const {metal,enamel,light,mid,dark}=paint,deep=r.difficulty==='Deep Abyss',penance=Number(r.penance)>0?grade(r):'';
    return `<path d="M90 12 125 27 151 47 164 82 152 117 125 144 90 166 55 144 28 117 16 82 29 47 55 27Z" fill="${dark}" stroke="${mid}" stroke-width="2"/>
      <path d="M90 20 120 34 143 52 155 82 145 112 120 137 90 155 60 137 35 112 25 82 37 52 60 34Z" fill="${metal}" stroke="${light}" stroke-opacity=".7"/>
      <path d="M90 33 126 50 139 80 128 111 90 142 52 111 41 80 54 50Z" fill="${enamel}" stroke="${mid}"/>
      <path d="M90 40 118 55 130 80 119 107 90 132 61 107 50 80 62 55Z" fill="none" stroke="${light}" stroke-opacity=".35"/>
      <path d="M29 47 47 39 44 61 33 72 44 87 31 97 39 112 53 121 35 112 25 82Z M151 47 133 39 136 61 147 72 136 87 149 97 141 112 127 121 145 112 155 82Z" fill="${metal}" stroke="${mid}"/>
      <path d="M29 48 38 59 30 74 42 85 M151 48 142 59 150 74 138 85 M54 137 64 122 71 132 M126 137 116 122 109 132" fill="none" stroke="${light}" stroke-width="1.5"/>
      ${deep?`<path d="M55 27 39 17 24 36 29 55 47 43Z M125 27 141 17 156 36 151 55 133 43Z" fill="${metal}" stroke="${light}"/><path d="M16 82 27 70 35 95 28 117 17 104Z M164 82 153 70 145 95 152 117 163 104Z" fill="${dark}" stroke="${light}"/>`:''}
      <path d="M90 12 105 29 90 46 75 29Z" fill="${metal}" stroke="${light}"/><path d="M90 12 105 29 90 27Z" fill="${light}"/><path d="M90 27 105 29 90 46Z" fill="${dark}"/>
      <path d="M60 137 90 155 120 137 90 143Z" fill="${metal}"/>
      <text x="90" y="${penance?70:85}" class="hof-emblem-grade" font-size="${deep?21:24}" fill="${light}">${deep?'D.ABYSS':'ABYSS'}</text>
      ${penance?`<text x="90" y="89" class="hof-emblem-grade" font-size="15" fill="${light}">${esc(penance)}</text>`:''}
      <path d="M62 96h56" stroke="${light}" opacity=".4"/>
      <text x="90" y="123" class="hof-emblem-grade" font-size="${String(r.stage).length>3?22:28}" fill="${light}">${esc(r.stage)}</text>`;
  }

  function locationCrest(category, paint){
    const {metal, enamel, light, mid, dark, orbit, clip} = paint;
    const frame = `<path d="M90 16 135 34 153 79 135 124 90 142 45 124 27 79 45 34Z" fill="${enamel}" stroke="${metal}" stroke-width="2"/>
      <path d="M90 23 130 39 146 79 130 119 90 135 50 119 34 79 50 39Z" fill="none" stroke="${light}" opacity=".45"/>
      <path d="M90 11l5 5-5 5-5-5Zm0 126 5 5-5 5-5-5Z" fill="${light}"/>`;
    if(category==='tower') return frame + `
      <path d="M49 119h82m-73-7h64m-57-7h50" stroke="${light}" opacity=".52"/>
      <path d="M63 104l6-9 3-29 8-8 2-18 8-13 8 13 2 18 8 8 3 29 6 9Z" fill="${metal}" stroke="${light}"/>
      <path d="M90 30v74h27l-6-9-3-29-8-8-2-18Z" fill="${dark}"/>
      <path d="m90 46 4 9-4 9-4-9Zm0 24 6 14-6 14-6-14Z" fill="${light}"/>
      <path d="M65 105h50l-11 10H76Z" fill="${metal}"/>`;
    const surface = {
      coral: `<path d="M49 72q21-23 40-13t42-6v17q-20 15-41 7T49 86Z M50 105q23-16 40-7t41-6v28H50Z" fill="${mid}"/>
        <path d="m69 51 8 19-8 14 16 19-2 16m24-67-11 20 15 17-9 20" fill="none" stroke="${light}" opacity=".78"/>`,
      aiur: `<path d="m55 57 29-13 17 21-12 16-22 2-12 15Zm65 16 18 18-15 32-24-12 2-19Z" fill="#518276" stroke="#90d0ae"/>
        <path d="M88 46q23 26 20 72M56 69q28 36 68 28" fill="none" stroke="${light}" opacity=".35"/>`,
      xerus: `<path d="M45 75q22-20 46-10t44-5v15q-20 17-44 8t-46 10Zm5 25q21-14 40-3t42-7v14q-21 20-42 9t-40 2Z" fill="${mid}"/>
        <path d="M60 64q18 24 11 54m41-64q-14 24 12 51" fill="none" stroke="${light}" opacity=".48"/>`
    };
    const foreground = {
      coral: `<path d="M45 105Q57 84 90 76t45-17" fill="none" stroke="${light}" stroke-width="1.8"/>`,
      aiur: `<path d="m90 43 14 36-14 29-14-29Z" fill="${metal}" stroke="${light}"/><path d="M90 43v65L76 79Z" fill="${dark}"/><path d="m70 61 5 17-5 10-5-10Zm40 0 5 17-5 10-5-10Z" fill="${light}"/>`,
      xerus: `<path d="M60 49q-17 38 30 76-24-31-16-55l-9 6Zm60 0q17 38-30 76 24-31 16-55l9 6Z" fill="${metal}" stroke="${light}" stroke-width=".7"/><path d="m90 61 9 18-9 20-9-20Z" fill="${dark}" stroke="${light}"/><path d="m90 72 3 7-3 7-3-7Z" fill="${light}"/>`
    };
    return frame + `<ellipse cx="90" cy="80" rx="56" ry="16" transform="rotate(-29 90 80)" fill="none" stroke="${metal}"/>
      <circle cx="90" cy="79" r="36" fill="${orbit}" stroke="${light}"/>
      <g clip-path="${clip}">${surface[category]}</g>${foreground[category]}`;
  }

  function emblem(r,{honor,floor,abyss,level,base,colors:[light,mid,dark]}){
    const id = `hof${++svgSequence}`;
    const paint = {light,mid,dark,metal:`url(#${id}m)`,enamel:`url(#${id}e)`,orbit:`url(#${id}p)`,clip:`url(#${id}c)`};
    const location = floor && r.category !== 'tower';
    const motif=floor?`<path d="M90 8 143 33 163 82 146 135 90 172 34 135 17 82 37 33Z" fill="${paint.enamel}" stroke="${paint.metal}" stroke-width="3"/><path d="M90 17 136 39 154 82 139 130 90 162 41 130 26 82 44 39Z" fill="none" stroke="${mid}"/><g transform="translate(32.4 7) scale(.64)">${locationCrest(r.category,paint)}</g><path d="M62 109h56" stroke="${light}" opacity=".35"/><text x="90" y="136" class="hof-emblem-grade" font-size="28" fill="${light}">${esc(r.stage)}</text><text x="90" y="153" class="hof-emblem-grade" font-size="10" fill="${light}">FLOOR</text>`:abyss?abyssCrest(r,paint):rankShield(level,grade(r),r.stage,base,paint,honor);
    return `<svg class="hof-emblem" viewBox="10 5 160 170" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="${id}m" x1="12%" y1="0%" x2="78%" y2="100%">
          <stop stop-color="${light}"/><stop offset=".26" stop-color="${mid}"/><stop offset=".42" stop-color="${light}"/>
          <stop offset=".53" stop-color="${mid}"/><stop offset=".75" stop-color="${dark}"/><stop offset="1" stop-color="${light}"/>
        </linearGradient>
        <linearGradient id="${id}e" x2="0%" y2="100%">
          <stop stop-color="${dark}"/><stop offset="1" stop-color="#0c1119"/>
        </linearGradient>
        <radialGradient id="${id}a">
          <stop stop-color="${mid}" stop-opacity="${base ? .05 : .13}"/><stop offset="1" stop-color="${mid}" stop-opacity="0"/>
        </radialGradient>
        ${location?`<radialGradient id="${id}p" cx="35%" cy="28%" r="72%"><stop stop-color="${light}"/><stop offset=".52" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></radialGradient>
        <clipPath id="${id}c"><circle cx="90" cy="79" r="36"/></clipPath>`:''}
      </defs>
      <ellipse cx="90" cy="90" rx="87" ry="87" fill="url(#${id}a)"/>${motif}
    </svg>`;
  }
  const GLYPH_PATHS={trophy:'M7 3h10v8a5 5 0 0 1-10 0z M7 5H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4M12 16v4m-5 1h10',solo:'m4 3 16 16-2 2L2 5z M15 14l5-11 2 2-10 14 M2 17l5 5 M17 2l5 5',coop:'M8 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6m8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6M2 21v-4a6 6 0 0 1 12 0v4m1-9a6 6 0 0 1 7 5v4',tower:'M5 22h14l-2-13 2-6h-4v3H9V3H5l2 6z M7 10h10m-7 12v-6h4v6',planet:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 15C-2 19 5 24 16 14S26 0 18 5',all:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',mine:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 22v-3a8 8 0 0 1 16 0v3',stats:'M3 3v18h18M7 17v-6h3v6m3 0V7h3v10m3 0V4h2v13',upload:'M12 16V3m-5 5 5-5 5 5M3 16v5h18v-5',arrow:'m9 5 7 7-7 7',back:'M20 12H4m7-7-7 7 7 7',normal:'M12 2l8 4v7c0 4-4 7-8 9-4-2-8-5-8-9V6z M8 12l4 4 4-4',honor:'M3 6l5 4 4-7 4 7 5-4-3 13H6z M7 22h10',coral:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M4 9l6-3 3 5-4 4 5 5m5-13-4 6 4 3',aiur:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M12 4l4 8-4 8-4-8z',xerus:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M5 5q-3 9 7 14Q6 12 8 7m11-2q3 9-7 14 6-7 4-12',lock:'M5 10h14v11H5z M8 10V6a4 4 0 0 1 8 0v4 M12 14v3',logout:'M10 3H4v18h6 M9 12h13m-5-5 5 5-5 5'};
  function glyph(name){
    return `<svg class="hof-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${GLYPH_PATHS[name]||GLYPH_PATHS.all}"/></svg>`;
  }
  function recordMetrics(record){
    const label=STATS_LABELS[artifact(record)?'artifact':'spec'];
    const report=record.reportText||'';
    const clear=report.split(/\r?\n\s*\r?\n/).find(section=>section.trimStart().startsWith('클리어 기록'))||report;
    const match=clear.match(new RegExp(`^- ${label}: ([^\\r\\n]+)`,'m'));
    return {label,dps:match?.[1].trim()||'—',rate:clear.match(/^- 클리어 달성률: ([^\r\n]+)/m)?.[1].trim()||'—'};
  }

  function cachedCardMetrics(record){
    if(record.reportText)return recordMetrics(record);
    const cached=cardMetricCache.get(record.id);
    return cached&&cached.updatedAt===record.updatedAt?cached.metrics:null;
  }

  function playerIdentity(record,review=false){
    const player=esc(record.player||'플레이어명');
    if(record.handleTemporary===1||record.handleTemporary===true)return `<span>${player} <small class="hof-player-handle">(임시 인증)</small></span>`;
    if(!review&&!record.playerHandle)return `<span>${player}</span>`;
    const handle=record.playerHandle?esc(record.playerHandle):'고유번호 미등록';
    return `<span class="hof-player-identity">${player}<small class="hof-player-handle">${handle}</small></span>`;
  }

  function card(r,interactive=true){
    const rank=tier(r),{floor,honor,abyss,level,colors:[light,mid,dark]}=rank;
    const strength=floor?24:24+56*(honor?level/(HONOR_TIERS.length-1):Math.max(0,Math.min(20,Number(r.penance)||0))/20);
    const theme=`--hof-card-light:${light};--hof-card-edge:${mid};--hof-card-dark:${dark};--hof-edge-strength:${strength}%`;
    const heading=floor?(r.category==='tower'?'도전의 탑':LABELS[r.category]):r.difficulty;
    const gradeLabel=floor||abyss&&Number(r.penance)===0?'':grade(r);
    const metrics=cachedCardMetrics(r)||recordMetrics(r);
    const tag=interactive?'button':'div',mine=interactive&&state.tab==='mine'&&owner(),managed=mine&&r.id,pending=!!r.deleteRequestId;
    const parts=String(r.mode||'').split(' · '), people=r.category==='coop'?parts.find(part=>/^\d+인$/.test(part)):'';
    const modeLabel=honor?'명예 모드':r.category==='coop'?`협동 모드${people?` · ${people}`:''}`:'일반 모드';
    const mode=parts.filter(part=>part!==people).map(part=>part===(honor?'개인전 (명예)':'개인전 (일반)')?'개인전':part).join(' · ');
    const context=`<span class="hof-card-context is-combat"><small>${esc(modeLabel)}</small><strong title="${esc(r.mode)}" aria-label="${esc(r.mode)}">${esc(mode)}</strong></span>`;
    const confirmed=r.handleVerified===1||r.handleVerified===true,temporary=r.handleTemporary===1||r.handleTemporary===true;
    const markup=`<${tag} class="${managed?'hof-card-main':'hof-card'}" ${managed?'':`style="${theme}"`} ${interactive?`type="button" data-hof-record="${esc(r.id)}"`:''}>
      <span class="hof-card-core">
        <span class="hof-card-info">
          ${context}
          <span class="hof-card-difficulty"><small>난이도</small><strong class="hof-card-title">${esc(heading)}</strong></span>
          <span class="hof-visually-hidden">${esc(r.stage)}${stageUnit(r.category)} ${esc(gradeLabel)}</span>
          <span class="hof-card-metrics">
            <span><span data-hof-dps-label>${metrics.label}</span><strong data-hof-dps>${esc(metrics.dps)}</strong></span>
            <span><span>달성률</span><strong data-hof-rate>${esc(metrics.rate)}</strong></span>
          </span>
        </span>
        <span class="hof-card-emblem">${emblem(r,rank)}</span>
      </span>
      ${interactive?`<span class="hof-card-player${confirmed?' is-handle-verified':''}" title="${temporary?'등록 당시 임시 인증':confirmed?'등록 당시 핸들 조회 완료':'등록 당시 핸들 미확인'}">${glyph('mine')}${playerIdentity(r)}<span class="hof-visually-hidden">${temporary?'등록 당시 임시 인증':confirmed?'등록 당시 핸들 조회 완료':'등록 당시 핸들 미확인'}</span>${glyph('arrow')}</span>`:''}
    </${tag}>`;
    if(!managed)return markup;
    const actions=pending?[['cancel','삭제 요청 취소']]:[['request','삭제 요청']];
    return `<div class="hof-card hof-managed-card" style="${theme}">${markup}${pending?'<span class="hof-request-status">삭제 요청 중</span>':''}<div class="hof-card-actions">${actions.map(([action,label])=>`<button class="hof-action hof-card-delete ${action==='cancel'?'':'is-danger'}" type="button" data-hof-delete="${esc(r.id)}" data-hof-delete-action="${action}" ${window.NexusPlayer.restrictionFor()?'disabled':''} aria-label="${esc(r.player)} ${label}">${label}</button>`).join('')}</div></div>`;
  }
  /* ── 03 · 기록 API ── */
  async function api(path='',options={}){
    const headers={'Accept':'application/json'};
    if(options.auth){const token=owner(options.method==='POST'&&path==='');if(!token)throw Error('이 브라우저에 등록된 기록 소유권이 없습니다.');headers.Authorization=`Bearer ${token}`;}
    if(options.data)headers['Content-Type']='application/json';
    const res=await fetch(`${API_URL}${path}`,{method:options.method||'GET',headers,body:options.data?JSON.stringify(options.data):undefined,cache:'no-store',signal:options.signal});
    const data=await res.json().catch(()=>null);
    if(!res.ok||!data){if(options.method==='POST')window.NexusPlayer.restrictionResponse(data);const error=Error(data?.error||'기록 서버에 연결할 수 없습니다. D1 연결과 배포 설정을 확인해 주세요.');error.status=res.status;error.code=data?.code;throw error;}
    return data;
  }
  /* ── 04 · 조회 상태·분류·검색 ── */
  function notifyError(error,fallback){
    const message=String(error?.message||'');
    const warnings=[[/유닛 보드 정보가 없는/,'프리셋 최신화 필요'],[/사용할 수 없는 프리셋/,'유효하지 않은 프리셋'],[/협동전 3인/,'협동전 3인만 지원'],[/기록 소유권/,'기록 소유권 없음']];
    const warning=warnings.find(([pattern])=>pattern.test(message));
    if(error?.status===409&&fallback==='기록 등록 실패')showToast('내 기록에서 기존 기록의 삭제를 요청해 주세요.','warn',5600,'중복 기록');
    else if(error?.status===429)showToast(message,'warn',undefined,'명예의 전당');
    else if(warning)showToast(warning[1],'warn',undefined,'명예의 전당');
    else showToast(/Failed to fetch|NetworkError|기록 서버에 연결/.test(message)?'서버 연결 실패':fallback,'err',undefined,'명예의 전당');
  }
  function setBusy(target,busy){
    if(!target)return;
    target.toggleAttribute('data-hof-busy',busy);
    if(busy)target.setAttribute('aria-busy','true');else target.removeAttribute('aria-busy');
  }
  function clearBusy(){for(const node of overlay.querySelectorAll('[data-hof-busy]'))setBusy(node,false);}
  function resetView(){if($('hofCreatorAuthDialog')?.open)$('hofCreatorAuthDialog').close('cancel');uploadPlayerEditor?.dispose();uploadPlayerEditor=null;if(!overlay.hidden&&$('hofConfirmDialog')?.open)$('hofConfirmDialog').close('cancel');stopCardMetrics();clearTimeout(searchTimer);searchTimer=null;playerLookup=null;state.revision++;state.loading=false;state.listError=false;state.cursor=null;state.records=[];state.detail=null;state.preview=null;renderHeader();clearBusy();}
  const floorCategory=diff=>diff==='도전의 탑'?'tower':CATEGORIES.planet.find(c=>diff===`행성탐사 (${LABELS[c]})`);
  const queryCategory=()=>state.searchTab==='detail'?(floorCategory(state.filters.difficulty)||state.scope):state.category;
  function planetCategories(){const planets=CATEGORIES.planet,index=planets.indexOf(planetExplorationRegion(currentPlanetExplorationDifficulty()));return [...planets.slice(index),...planets.slice(0,index)];}
  function normalizeStage(field){
    const value=field.valueAsNumber;
    if(Number.isFinite(value))field.value=String(Math.min(Number(field.max),Math.max(Number(field.min),Math.trunc(value))));
    else if(field.validity.badInput)field.value='';
    return field.value;
  }
  function renderFilters(root,scope,values,exact){
    const attr=exact?'data-hof-stats-filter':'data-hof-filter',field=key=>root.querySelector(`[${attr}="${key}"]`),presetLocked=exact&&!!stats.preset;
    const floorNames=['도전의 탑',...planetCategories().map(category=>`행성탐사 (${LABELS[category]})`)];
    const allowed=scope==='coop'?COOP_DPS_TABLE_DIFFICULTIES:[...DPS_TABLE_DIFFICULTIES,...floorNames];
    const unavailable=diff=>['Abyss road','Deep Abyss',...floorNames.slice(1)].includes(diff);
    const switches=(key,selected,locked=false)=>{for(const b of root.querySelectorAll(`[data-hof-choice="${key}"]`)){b.setAttribute('aria-pressed',String(b.dataset.value===selected));b.disabled=locked||presetLocked;}};
    const setOptions=(key,items,defaultValue='',includeAll=!exact)=>{
      const f=field(key),options=items.map(item=>Array.isArray(item)?item:[String(item),String(item)]),list=includeAll?[['','전체'],...options]:options;
      const html=list.map(([v,label])=>`<option value="${esc(v)}">${esc(label)}</option>`).join('');if(f.dataset.hofOptions!==html){f.innerHTML=html;f.dataset.hofOptions=html;}
      if(!list.some(([v])=>v===values[key])){if(!includeAll&&list.length)values[key]=list.some(([v])=>v===defaultValue)?defaultValue:list[0][0];else delete values[key];}
      f.value=values[key]||'';
    };
    switches('scope',scope);
    if(scope==='coop')values.honor='off';
    if(exact){values.honor??='off';values.speed??='normal';values.battle??='normal';}
    const difficulties=allowed.filter(diff=>(values.battle!=='artifact'||!unavailable(diff))&&(values.honor!=='on'||HONOR_DIFFICULTIES.has(diff)));
    setOptions('difficulty',difficulties,values.honor==='on'?'Practice':'Hall Of Fame');
    const diff=values.difficulty||'',floor=floorNames.includes(diff),stageType=floor?'floor':'round';
    const honorSupported=scope!=='coop'&&!floor&&(!diff||HONOR_DIFFICULTIES.has(diff));
    if(!honorSupported)values.honor='off';
    switches('honor',values.honor||'',!honorSupported);
    if(floor)delete values.speed;else if(exact)values.speed??='normal';
    switches('speed',floor?'normal':values.speed||'',floor);
    if(unavailable(diff))values.battle='normal';
    switches('battle',values.battle||'',unavailable(diff));
    const penance=field('penance');penance.closest('label').hidden=floor;if(floor)delete values.penance;
    const max=scope==='coop'||diff==='Abyss road'?13:diff==='Deep Abyss'?0:20,honor=values.honor==='on';
    if(!floor)setOptions('penance',(honor?HONOR_PENANCE_LEVELS.filter(v=>v<=max):Array.from({length:max+1},(_,i)=>i)).map(v=>[String(v),honor?`${['B','A','S','X','XD'][HONOR_PENANCE_LEVELS.indexOf(v)]} · ${v} 고행`:`${v} 고행`]),'0');
    const stage=field('stage'),stageMax=diff==='도전의 탑'?TOWER_FLOOR_INPUT_MAX:floor?PLANET_EXPLORATION_FLOOR_INPUT_MAX:ROUND_INPUT_MAX,stageLabel=floor?'층수':'라운드';
    if(!presetLocked&&stage.dataset.hofStageType&&stage.dataset.hofStageType!==stageType)delete values.stage;
    stage.dataset.hofStageType=stageType;root.querySelector('[data-hof-stage-label]').textContent=stageLabel;stage.setAttribute('aria-label',stageLabel);
    stage.max=stageMax;stage.value=values.stage||'';if(stage.value)values.stage=normalizeStage(stage);
    if(exact){stage.placeholder=`1~${stageMax}`;const metrics=statsMetrics(values.battle);setOptions('metric',metrics.map(key=>[key,STATS_LABELS[key]]),metrics[0]);for(const key of ['difficulty','penance','stage'])field(key).disabled=presetLocked;}
  }
  function renderHeader(){
    const detail=!!state.detail,refresh=el('[data-hof-refresh]');
    refresh.hidden=detail||!['all','mine'].includes(state.tab);refresh.disabled=state.loading;
    const actions=el('.hof-header-actions');
    for(const [tab,icon,label,active] of [['main','all','기록 탐색',['all','mine'].includes(state.tab)],['stats','stats','기록 통계',state.tab==='stats'],['upload','upload','기록 등록',state.tab==='upload']]){
      const button=actions.querySelector(`[data-hof-tab="${tab}"]`),back=detail&&active;
      button.toggleAttribute('data-hof-back',back);
      button.setAttribute('aria-pressed',String(active));button.setAttribute('aria-label',back?'뒤로가기':label);button.title=back?'이전 화면으로':label;
      button.innerHTML=`${glyph(back?'back':icon)}<span>${back?'뒤로가기':label}</span>`;
    }
  }
  function renderNav(){
    const planets=planetCategories();
    el('[data-hof-main]').innerHTML=[['all','전체 기록','all'],['mine','내 기록','mine']].map(([id,label,icon])=>`<button type="button" data-hof-tab="${id}" aria-pressed="${state.tab===id}">${glyph(icon)}${label}</button>`).join('');
    renderHeader();
    const groups=el('[data-hof-classify]'),subs=el('[data-hof-sub]');
    const browsing=!['upload','stats'].includes(state.tab),detailed=state.searchTab==='detail',searchTabs=el('[data-hof-search-tabs]');
    el('.hof-workspace').dataset.view=state.tab;
    el('[data-hof-sidebar-title]').hidden=!browsing;
    el('[data-hof-main]').hidden=!browsing;
    searchTabs.hidden=!browsing;for(const button of searchTabs.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.hofSearchTab===state.searchTab));
    groups.hidden=!browsing||detailed;
    const subtitles={solo:'일반 / 명예',coop:'3인 · 일반 / 유물',planet:planets.map(category=>LABELS[category]).join(' / ')};
    groups.innerHTML=Object.keys(CATEGORIES).map(group=>`<button type="button" data-hof-group="${group}" aria-pressed="${state.group===group}">${glyph(group)}<span><strong>${GROUP_LABELS[group]}</strong>${subtitles[group]?`<small>${subtitles[group]}</small>`:''}</span></button>`).join('');
    const battleTabs=['solo-normal','coop'].includes(state.category)?[['all','전체'],['normal','일반'],['artifact','유물']].map(([battle,label])=>`<button type="button" data-hof-battle="${battle}" aria-pressed="${(state.battle||'all')===battle}">${battle==='artifact'?ARTIFACT_GLYPH:glyph(battle==='all'?'all':'normal')}${label}</button>`).join(''):'';
    subs.hidden=groups.hidden||(CATEGORIES[state.group].length===1&&!battleTabs);
    subs.innerHTML=state.group==='coop'?battleTabs:(state.group==='planet'?planets:CATEGORIES[state.group]).map(category=>`<button type="button" data-hof-category="${category}" aria-pressed="${state.category===category}">${glyph(category==='solo-normal'?'normal':category==='solo-honor'?'honor':category)}${LABELS[category]}</button>${category==='solo-normal'&&battleTabs?`<div class="hof-battle-tabs" role="group" aria-label="전투 모드">${battleTabs}</div>`:''}`).join('');
    groups.querySelector(`[data-hof-group="${state.group}"]`).after(subs);
    el('[data-hof-list-tools]').hidden=!browsing;el('[data-hof-search]').value=state.search;
    const filters=el('[data-hof-filters]'),statsFilters=el('[data-hof-stats-filters]');
    filters.hidden=!browsing||!detailed;statsFilters.hidden=state.tab!=='stats';
    if(browsing&&detailed)renderFilters(filters,state.scope,state.filters,false);
    if(state.tab==='stats'){const select=el('[data-hof-stats-preset]');try{select.innerHTML=presetOptions(savedPresets().presets,'선택 안함');select.value=stats.preset?.id||'';}catch(error){select.innerHTML=presetOptions([],'선택 안함');notifyError(error,'프리셋 조회 실패');}renderFilters(statsFilters,stats.scope,stats.filters,true);}
  }
  function renderListCount(){
    const count=el('[data-hof-count]');
    count.hidden=state.listError&&!state.records.length;
    count.textContent=`${state.records.length.toLocaleString('ko-KR')}개 표시`;
  }
  function renderList(){
    stopCardMetrics();
    renderListCount();
    const emptyText=state.tab==='mine'&&!owner()?'이 브라우저에서 등록한 기록이 없습니다.':state.search||state.searchTab==='detail'?'검색 조건과 일치하는 기록이 없습니다.':'등록된 기록이 없습니다.';
    body.innerHTML=`${state.records.length?`<div class="hof-grid">${state.records.map(r=>card(r)).join('')}</div>`:state.listError?`<div class="hof-empty hof-retry">${glyph('trophy')}<p>기록을 불러오지 못했습니다.</p><button class="hof-action" type="button" data-hof-retry>다시 조회</button></div>`:`<div class="hof-empty">${glyph('trophy')}<h3>${emptyText}</h3></div>`}${state.cursor?`<button class="hof-action hof-more" type="button" data-hof-more ${state.loading?'disabled':''}>더 보기</button>`:''}`;
    observeCardMetrics();
  }
  // 목록 응답에는 계산 보고서가 없으므로 화면 근처 카드의 상세 기록만 가져온다.
  function observeCardMetrics(){
    const records=new Map(state.records.map(record=>[String(record.id),record]));
    const cards=[...body.querySelectorAll('[data-hof-record]')].filter(card=>{
      const record=records.get(card.dataset.hofRecord);
      return !record.reportText&&!cachedCardMetrics(record);
    });
    if(!cards.length)return;
    const controller=new AbortController(),{signal}=controller,auth=state.tab==='mine';
    const pending=new Set();
    let active=0;
    const observer=new IntersectionObserver(entries=>{
      for(const {target,isIntersecting} of entries){
        if(isIntersecting)pending.add(target);
        else pending.delete(target);
      }
      loadPending();
    },{root:body,rootMargin:'100px 0px'});
    stopCardMetrics=()=>{
      observer.disconnect();
      controller.abort();
      pending.clear();
      stopCardMetrics=()=>{};
    };
    function loadPending(){
      while(!signal.aborted&&active<4&&pending.size){
        const card=pending.values().next().value;
        pending.delete(card);
        observer.unobserve(card);
        active++;
        fillCard(card).finally(()=>{active--;loadPending();});
      }
    }
    async function fillCard(card){
      const record=records.get(card.dataset.hofRecord);
      const busy=card.querySelector('.hof-card-metrics');setBusy(busy,true);
      try{
        const detail=await api(`/${encodeURIComponent(record.id)}`,{auth,signal});
        if(signal.aborted)return;
        const metrics=recordMetrics({...record,...detail});
        cardMetricCache.set(record.id,{updatedAt:record.updatedAt,metrics});
        card.querySelector('[data-hof-dps-label]').textContent=metrics.label;
        card.querySelector('[data-hof-dps]').textContent=metrics.dps;
        card.querySelector('[data-hof-rate]').textContent=metrics.rate;
      }catch{
        if(!signal.aborted)busy.title='수치를 불러오지 못했습니다.';
      }finally{setBusy(busy,false);}
    }
    for(const card of cards)observer.observe(card);
  }
  async function loadList(append=false,searching=false,refresh=false){
    if(state.loading)return;
    const refreshButton=el('[data-hof-refresh]'),previousSearch=state.search;
    if(refresh){clearTimeout(searchTimer);searchTimer=null;state.search=el('[data-hof-search]').value.trim();}
    if(!append&&!refresh){stopCardMetrics();state.cursor=null;state.records=[];state.detail=null;renderHeader();body.replaceChildren();}
    const rev=++state.revision;state.listError=false;state.loading=true;refreshButton.disabled=true;const more=el('[data-hof-more]'),busy=refresh?refreshButton:append&&more?more:el(searching?'[data-hof-list-tools]':'[data-hof-sidebar-title]');if(more)more.disabled=true;renderListCount();setBusy(busy,true);
    try{
      if(state.tab==='mine'&&!owner()){state.records=[];state.cursor=null;return;}
      const qs=new URLSearchParams({category:queryCategory()});if(state.tab==='mine')qs.set('mine','1');if(state.search)qs.set('q',state.search);if(state.searchTab==='detail'){for(const [key,value] of Object.entries(state.filters))if(value!=='')qs.set(key,value);if(state.scope==='all'&&state.filters.stage)qs.set('stageType',el('[data-hof-filter="stage"]').dataset.hofStageType);if(DPS_TABLE_DIFFICULTIES.includes(state.filters.difficulty))qs.set('mode',['Abyss road','Deep Abyss'].includes(state.filters.difficulty)?'eternal':'classic');}else if(state.battle)qs.set('battle',state.battle);if(append&&state.cursor)qs.set('cursor',state.cursor);
      const data=await api(`?${qs}`,{auth:state.tab==='mine'});
      if(rev!==state.revision)return;
      if(!Array.isArray(data.records))throw Error('유효하지 않은 기록 목록입니다.');
      if(refresh)state.records=data.records;else state.records.push(...data.records);state.cursor=data.cursor||null;
    }catch(error){if(rev===state.revision){state.listError=true;if(refresh)state.search=previousSearch;notifyError(error,'목록 조회 실패');}}
    finally{if(rev===state.revision){state.loading=false;refreshButton.disabled=false;setBusy(busy,false);if(refresh&&state.listError&&state.records.length){if(more)more.disabled=false;renderListCount();}else{renderList();if(!append)body.scrollTop=0;}}}
  }
  /* ── 04-A · 기록 통계 조회·통합 그래프 ── */
  const statsNumber=(value,metric)=>value==null?'—':Number(value).toLocaleString('ko-KR',{maximumFractionDigits:2,minimumFractionDigits:metric==='rate'?0:2})+(metric==='rate'?'%':'');
  function resetStats(scope='solo'){
    stats={scope,filters:{},preset:null,queryPreset:null,query:null,result:null,zoom:null,page:null};
  }
  function statsParams(){
    const f=stats.filters,scope=stats.scope,diff=f.difficulty,stage=el('[data-hof-stats-filter="stage"]');
    const category=scope==='coop'?'coop':floorCategory(diff)||(f.honor==='on'?'solo-honor':'solo-normal');
    f.stage=normalizeStage(stage);if(!diff||!f.stage||!stage.validity.valid||!f.battle||!statsMetrics(f.battle).includes(f.metric))return null;
    const qs=new URLSearchParams({category,difficulty:diff,stage:stage.value,battle:f.battle,metric:f.metric});
    if(!FLOOR_TIERS[category]){qs.set('speed',f.speed);qs.set('penance',f.penance);}
    return qs;
  }
  function statsComparison(result,metric){
    const preset=stats.queryPreset;
    if(!preset)return result.mine[0];
    const value=preset[metric];if(!Number.isFinite(value)||!result.n)return null;
    let lower=0,upper=result.n;
    for(const point of result.points){const through=Math.round(point.cdf*result.n);if(point.value<value)lower=through;else{upper=through-point.count;if(point.value===value)lower=upper;break;}}
    return {preset:true,player:preset.name,value,below:lower,upper};
  }
  function statsRecord(r,rank,metric){
    return `<button type="button" class="hof-stats-record" data-hof-record="${esc(r.id)}"><span class="hof-stats-player"><b>${rank?`${rank}. `:''}${esc(r.player)}</b></span><span class="hof-stats-tail">${glyph('arrow')}</span><span class="hof-stats-values">${statsMetrics(stats.query.get('battle')).map(key=>`<span><small>${STATS_LABELS[key]}</small><strong${key===metric?' class="is-highlight"':''}>${statsNumber(r[key],key)}</strong></span>`).join('')}</span></button>`;
  }
  function statsGraph(data,metric,mine){
    const {min,max,bins,points,n}=data,L=64,R=824,T=32,B=310,W=R-L,H=B-T,pad=min===max?Math.max(1,min*.02):0,lo=Math.max(0,min-pad),hi=max+pad||1,x=v=>L+(v-lo)/(hi-lo)*W,y=p=>B-p*H;
    const ceiling=Math.max(4,Math.ceil(Math.max(...bins.map(b=>b.count))/4)*4),ticks=Array.from({length:5},(_,i)=>i/4);
    const lines=ticks.map(p=>`<line class="hof-chart-grid" x1="${L}" x2="${R}" y1="${y(p)}" y2="${y(p)}"/><text x="${L-10}" y="${y(p)+4}" text-anchor="end">${Math.round(ceiling*p)}</text><text x="${R+10}" y="${y(p)+4}">${Math.round(p*100)}%</text>`).join('');
    const bars=bins.map((b,i)=>{const a=x(b.min),z=x(b.max),w=min===max?Math.min(80,W):Math.max(1,z-a-2),xx=min===max?x(min)-w/2:a+1,h=H*b.count/ceiling;return b.count?`<g class="hof-chart-hit" tabindex="0" role="button" data-hof-bin="${i}" aria-label="${esc(`${statsNumber(b.min,metric)} ~ ${statsNumber(b.max,metric)}, ${b.count}개 기록`)}"><rect class="hof-chart-bar" x="${xx}" y="${B-h}" width="${w}" height="${h}" rx="2"/><text x="${xx+w/2}" y="${B-h-5}" text-anchor="middle">${b.count}</text></g>`:'';}).join('');
    const curve=`M${L} ${B} ${points.map(p=>`H${x(p.value)} V${y(p.cdf)}`).join(' ')} H${R}`;
    const dots=points.map((p,i)=>`<g class="hof-chart-hit" tabindex="0" role="button" data-hof-point="${i}" aria-label="${esc(`${p.player}, ${statsNumber(p.value,metric)}, ${p.count}개 기록`)}"><circle cx="${x(p.value)}" cy="${y(p.cdf)}" r="10" fill="transparent"/><circle class="hof-chart-dot" cx="${x(p.value)}" cy="${y(p.cdf)}" r="3.7"/></g>`).join('');
    const own=mine&&mine.value>=min&&mine.value<=max?`<line class="hof-chart-mine" x1="${x(mine.value)}" x2="${x(mine.value)}" y1="${T}" y2="${B}"/><text class="hof-chart-mine-text" x="${Math.min(R-28,Math.max(L+28,x(mine.value)))}" y="${T-8}" text-anchor="middle">${mine.preset?'선택 프리셋':'내 기록'}</text>${!stats.zoom&&!mine.preset?`<g class="hof-chart-hit" tabindex="0" role="button" data-hof-mine aria-label="${esc(mine.player)} 내 기록"><circle cx="${x(mine.value)}" cy="${y(mine.cdf)}" r="11" fill="transparent"/><circle class="hof-chart-mine-dot" cx="${x(mine.value)}" cy="${y(mine.cdf)}" r="5"/></g>`:''}`:'';
    let compactFormatter;
    const axisFmt=v=>Math.abs(v)>=100000?(compactFormatter??=new Intl.NumberFormat('ko-KR',{notation:'compact',maximumFractionDigits:2})).format(v)+(metric==='rate'?'%':''):statsNumber(v,metric);
    const labels=(min===max?[min]:ticks.map(p=>min+(max-min)*p)).map(v=>`<text x="${x(v)}" y="${B+20}" text-anchor="middle">${axisFmt(v)}</text>`).join('');
    return `<div class="hof-stats-plot"><svg viewBox="0 0 900 364" role="group" aria-label="수직 분포 및 누적 비율 그래프"><text x="${L}" y="16">기록 수</text><text x="${R}" y="16" text-anchor="end">누적 비율</text>${lines}${bars}<path class="hof-chart-area" d="${curve} V${B} H${L} Z"/><path class="hof-chart-curve" d="${curve}"/>${dots}${own}<path class="hof-chart-axis" d="M${L} ${T} V${B} H${R} V${T}"/>${labels}<text x="${(L+R)/2}" y="356" text-anchor="middle">${STATS_LABELS[metric]}</text></svg><div class="hof-stats-tip" data-hof-tip role="status" hidden></div></div><div class="hof-stats-legend"><span><i></i>기록 수</span><span><i></i>누적 분포</span><span><i></i>${mine?.preset?'선택 프리셋':'내 기록'}</span></div><p class="hof-stats-note">${points.reduce((s,p)=>s+p.count,0)<n?'대표 데이터 포인트 표시 · 구간을 선택하면 상세 기록을 조회할 수 있습니다.':'포인트에 마우스를 올리면 기록 정보가 표시됩니다. 막대를 선택하면 해당 구간의 기록을 조회할 수 있습니다.'}${mine?.preset&&(mine.value<min||mine.value>max)?' 선택 프리셋 수치는 현재 그래프 범위 밖입니다.':''}</p>`;
  }
  function renderStats(){
    const result=stats.result,button=el('[data-hof-stats-query]');button.disabled=state.loading;
    if(!result){body.innerHTML=`<div class="hof-empty">${glyph('stats')}<h3>기록 통계</h3><p>조회 조건을 선택한 후 통계 조회를 눌러주세요.</p></div>`;return;}
    const q=stats.query,metric=q.get('metric'),diff=q.get('difficulty'),category=q.get('category'),floor=FLOOR_TIERS[category],battle=q.get('battle'),data=stats.zoom||result;
    const context=[...(!floor?[q.get('speed')==='speed'?'스피드':'일반']:[]),category==='solo-normal'?'개인전 (일반)':category==='solo-honor'?'개인전 (명예)':category==='coop'?'협동전 · 3인':LABELS[category],['Abyss road','Deep Abyss'].includes(diff)?'이터널':'클래식'].join(' · ');
    const header=`<div class="hof-stats-heading"><h3>기록 통계 분석</h3><span>${STATS_LABELS[metric]} · ${result.n} / ${result.total}개 유효 기록</span></div>`;
    const rows=items=>`<dl class="hof-stats-rows">${items.map(([label,value])=>`<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`;
    const conditions=`<section class="hof-stats-panel"><h4>분석 조건</h4>${rows([['모드',context],['난이도',diff],...(!floor?[['고행',q.get('penance')+' 고행']]:[]),[floor?'층':'라운드',q.get('stage')+stageUnit(category)],['전투 모드',battle==='artifact'?'유물':'일반'],['선택 프리셋',stats.queryPreset?.name||'선택 안함']])}</section>`;
    const mine=result.n?statsComparison(result,metric):null,details=[['하위 25%',result.q1],['중앙값',result.median],['상위 25% 경계',result.q3],['최고 기록',result.max],['사분위 범위',result.q3-result.q1],['표준편차',result.sd]];
    const summary=`<section class="hof-stats-panel hof-stats-key"><h4>핵심 기록 비교</h4><div class="hof-stats-summary"><div><small>최저 ${STATS_LABELS[metric]}</small><strong class="is-highlight">${statsNumber(result.n?result.min:null,metric)}</strong></div><div><small>${stats.queryPreset?'선택 프리셋':'내 최저 기록'}</small><strong>${statsNumber(result.n?mine?.value:stats.queryPreset?.[metric],metric)}</strong></div><div><small>전체 평균</small><strong>${statsNumber(result.n?result.mean:null,metric)}</strong></div></div></section>`;
    if(!result.n){body.innerHTML=`<div class="hof-stats">${header}<div class="hof-stats-grid">${conditions}${summary}</div><div class="hof-empty">${glyph('stats')}<p>${result.total?'선택한 분석 기준의 수치가 기록되어 있지 않습니다.':'해당 조건의 등록 기록이 없습니다.'}</p></div></div>`;return;}
    const page=stats.page||{records:data.records,next:data.next},rangeCount=mine?.preset&&mine.below!==mine.upper;
    body.innerHTML=`<div class="hof-stats">${header}<div class="hof-stats-grid">${conditions}${summary}
      <section class="hof-stats-panel"><h4>${stats.queryPreset?'선택 프리셋 분석':'내 기록 분석'}</h4>${mine?`${rows([[mine.preset?'프리셋보다 낮은 기록':'내 기록보다 낮은 기록',rangeCount?`${mine.below}~${mine.upper}개`:`${mine.below}개`],['전체 기록 대비 비율',rangeCount?`${(mine.below/result.n*100).toFixed(1)}~${(mine.upper/result.n*100).toFixed(1)}%`:`${(mine.below/result.n*100).toFixed(1)}%`],['최저 기록 대비 차이',metric==='rate'?statsNumber(mine.value-result.min,'rate')+'p':statsNumber(mine.value-result.min,metric)],['최저 기록 대비 감소폭',mine.value>0?((mine.value-result.min)/mine.value*100).toFixed(2)+'%':'—']])}${rangeCount?'<p class="hof-stats-note">대표 포인트 사이의 실제 기록 수는 범위로 표시합니다.</p>':''}${mine.preset?'':'<p class="hof-stats-note">동일 조건의 내 최저 기록 기준</p>'}`:`<p class="hof-stats-note">${stats.queryPreset?'선택 프리셋의 비교 수치가 없습니다.':'선택 프리셋 또는 동일 조건의 내 기록이 없어 비교할 수 없습니다.'}</p>`}</section>
      <section class="hof-stats-panel"><h4>세부 통계</h4>${rows(details.map(([label,v])=>[label,statsNumber(v,metric)]))}</section></div>
      <section class="hof-stats-panel"><h4>${STATS_LABELS[metric]} 분포 분석 <span>${data.n}개${stats.zoom?' · 선택 구간':''}</span>${stats.zoom?'<button type="button" class="hof-action" data-hof-stats-unzoom>전체 기록</button>':''}</h4>${statsGraph(data,metric,mine)}${result.n===1?'<p class="hof-stats-note">유효 기록이 1개이므로 기록 간 분포 비교가 제한됩니다.</p>':''}</section>
      <div class="hof-stats-grid"><section class="hof-stats-panel"><h4>${stats.zoom?'선택 구간 기록':'전체 분석 기록'} <span>낮은 수치 순</span></h4>${stats.zoom?`<p class="hof-stats-note">${statsNumber(stats.range.min,metric)} ~ ${statsNumber(stats.range.max,metric)}${stats.range.exclusive?' 미만':''}</p>`:''}${page.records.map(r=>statsRecord(r,0,metric)).join('')}${page.next?'<button type="button" class="hof-action hof-more" data-hof-stats-more>더 보기</button>':''}</section>
      <section class="hof-stats-panel hof-stats-lowest"><h4>최저 ${STATS_LABELS[metric]} 기록 바로가기 <span>TOP ${Math.min(3,result.n)}</span></h4>${result.records.slice(0,3).map((r,i)=>statsRecord(r,i+1,metric)).join('')}</section></div><p class="hof-stats-note">기록을 선택하면 상세 빌드 정보를 확인할 수 있습니다.</p><p class="hof-stats-note">프리셋 계산 기반 통계입니다. 실제 클리어를 인증하거나 보장하지 않습니다. 미기록 수치는 제외하며 달성률 100% 미만도 포함합니다. 기존 기록의 축약·반올림 표기값을 기준으로 집계합니다.</p></div>`;
  }
  async function loadStats(range=null,more=false){
    if(state.loading)return;
    const qs=range||more?new URLSearchParams(stats.query):statsParams();
    if(!qs){const stage=el('[data-hof-stats-filter="stage"]');showToast(stage.dataset.hofStageType==='floor'||stage.getAttribute('aria-label')==='층'?'층을 입력해 주세요.':'라운드를 입력해 주세요.','warn',undefined,'명예의 전당');stage.focus();return;}
    if(more){if(!stats.page?.next)return;const next=stats.page.next;qs.set('points','1');qs.set('after',next.value);qs.set('afterId',next.id);range=stats.range||null;}
    if(range){qs.set('min',range.min);qs.set('max',range.max);if(range.exclusive)qs.set('exclusive','1');}
    const preset=stats.preset,rev=++state.revision;state.loading=true;const button=el('[data-hof-stats-query]'),busy=more?el('[data-hof-stats-more]'):range?el('.hof-stats-plot'):button;button.disabled=true;if(more&&busy)busy.disabled=true;setBusy(busy,true);
    try{
      const data=await api(`/stats?${qs}`,{auth:!!owner()});if(rev!==state.revision)return;
      if(more){stats.page.records.push(...data.records);stats.page.next=data.next;}
      else if(range){if(!data.n){showToast('기록 없음','warn',undefined,'명예의 전당');return;}stats.zoom=data;stats.range=range;stats.page={records:[...data.records],next:data.next};}
      else{stats.query=qs;stats.queryPreset=preset;stats.result=data;stats.zoom=null;stats.range=null;stats.page={records:[...data.records],next:data.next};state.detail=null;renderHeader();body.scrollTop=0;}
    }catch(error){if(rev===state.revision)notifyError(error,'통계 조회 실패');}
    finally{if(rev===state.revision){state.loading=false;setBusy(busy,false);button.disabled=false;if(more&&busy)busy.disabled=false;if(!state.detail)renderStats();}}
  }
  function statsHit(target){
    const hit=target?.closest?.('[data-hof-point],[data-hof-bin],[data-hof-mine]');if(!hit||!stats.result)return null;
    const data=stats.zoom||stats.result,metric=stats.query.get('metric');
    if(hit.hasAttribute('data-hof-bin')){const b=data.bins[Number(hit.dataset.hofBin)];return {hit,bin:b,text:`${statsNumber(b.min,metric)} ~ ${statsNumber(b.max,metric)}${b.exclusive?' 미만':''}\n기록 수 ${b.count}개 · 선택하여 구간 기록 조회`};}
    const r=hit.hasAttribute('data-hof-mine')?stats.result.mine[0]:data.points[Number(hit.dataset.hofPoint)];
    return {hit,record:r,text:`${r.player}${r.count>1?` 외 ${r.count-1}개 동일 수치 기록`:''}\n${statsMetrics(stats.query.get('battle')).map(key=>`${STATS_LABELS[key]}  ${statsNumber(r[key],key)}`).join('\n')}\n${r.count>1?'선택하여 동일 수치 기록 조회':'선택하여 상세 기록 보기'}`};
  }
  function statsTooltip(info){
    const tip=el('[data-hof-tip]');if(!tip)return;if(!info){tip.hidden=true;return;}
    tip.textContent=info.text;tip.hidden=false;const plot=tip.parentElement.getBoundingClientRect(),box=info.hit.getBoundingClientRect();
    tip.style.left=`${Math.max(4,Math.min(plot.width-tip.offsetWidth-4,box.left+box.width/2-plot.left+9))}px`;tip.style.top=`${Math.max(4,box.top-plot.top-tip.offsetHeight-8)}px`;
  }
  function activateStatsHit(info){
    if(!info||state.loading)return;const {bin,record}=info;
    if(bin){if(stats.zoom&&stats.zoom.min===stats.zoom.max)return;loadStats({min:bin.min,max:bin.max,exclusive:bin.exclusive});}
    else if(record.count>1)loadStats({min:record.value,max:record.value});else showDetail(record.id,info.hit);
  }
  /* ── 05 · 상세 기록 렌더링 ── */
  function reportHtml(record,leadingCard=''){
    const sections=record.reportText.split(/\r?\n\s*\r?\n/).filter(part=>part.trim()).map(part=>part.split(/\r?\n/));
    const combat=['solo-normal','solo-honor','coop'].includes(record.category);
    const heading=FLOOR_TIERS[record.category]?(record.category==='tower'?'도전의 탑':LABELS[record.category]):record.difficulty;
    const table=(headers,rows)=>`<table class="hof-report-table"><thead><tr>${headers.map(label=>`<th scope="col">${esc(label)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`;
    const groups=[['빌드 설정','재화 현황'],['이달의 룬 효과','강화 효과','선택 버프']];
    const rendered=sections.map(([title,...lines])=>{
      const sanctuary=title==='성소 정보',units=title.startsWith('선택 유닛 정보'),clear=title==='클리어 기록';
      const section=clear?'<div class="hof-report-clear">':`<div class="hof-report-subsection"><h5>${esc(title==='빌드 설정'?'룬 정보':title)}</h5>`;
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
          const display=value=>/^(?:0(?:\.0+)?|없음)$/.test(value)?'-':value;
          const rows=groups.map(({cells,members})=>{
            const span=members.length>1?` rowspan="${members.length}"`:'';
            return members.map(([number,limit,jewel],i)=>`<tr>${i===0?`<th scope="row"${span}>${esc(cells[0])}</th>${cells.slice(1).map((c,index)=>`<td${span}>${esc(index===2?display(c):c)}</td>`).join('')}`:''}${expanded?`<td>${esc(number?number.replace(/번$/,'기'):parseInt(cells[2],10)>1?'공통':'1기')}</td>`:''}<td>${esc(display(limit))}</td><td>${esc(display(jewel))}</td></tr>`).join('');
          }).join('');
          return section+table(['슬롯 번호','유닛명','마리수','강화',...(expanded?['개체']:[]),'한계 돌파','전설·신화 쥬얼'],rows)+'</div>';
        }
      }
      const metrics=clear&&leadingCard?recordMetrics(record):null;
      const rows=lines.map(line=>{
        const nested=/^\s+- /.test(line), value=line.replace(/^\s*- /,'');
        const split=value.indexOf(': ');
        if(split>=0){const label=value.slice(0,split),data=value.slice(split+2);if(title==='선택 버프')return data.split(' · ').map(buff=>`<div><dt>${esc(label)}</dt><dd>${esc(buff)}</dd></div>`).join('');if(title==='클리어 기록'&&label==='모드 난이도'){const divider=record.mode&&data.startsWith(`${record.mode} · `)?record.mode.length:data.lastIndexOf(' · ');if(divider>=0){const mode=data.slice(0,divider),difficulty=data.slice(divider+3);return `${metrics&&mode===record.mode?'':`<div><dt>모드</dt><dd>${esc(mode)}</dd></div>`}${metrics&&difficulty===heading?'':`<div><dt>난이도</dt><dd>${esc(difficulty)}</dd></div>`}`;}}if(metrics&&((label===metrics.label&&data.trim()===metrics.dps)||(label==='클리어 달성률'&&data.trim()===metrics.rate)))return '';return `<div><dt>${esc(label)}</dt><dd>${esc(data)}</dd></div>`;}
        if(title==='이달의 룬 효과'||title==='강화 효과'){const match=/^(4월|9월|오버핸스|강화의 달인) (.+)$/.exec(value);if(match)return `<div><dt>${esc(match[1])}</dt><dd>${esc(match[2])}</dd></div>`;}
        const cells=value.split(' · ');
        return cells.length>1?`<div class="hof-report-line${nested?' is-nested':''}"><dd>${cells.map(cell=>`<span>${esc(cell)}</span>`).join('')}</dd></div>`:`<div class="hof-report-line"><dd>${esc(value)}</dd></div>`;
      });
      const metricIndex=title==='클리어 기록'?lines.findIndex(line=>/^\s*- (스펙 DPS|유물 DPS): /.test(line)):-1;
      if(metricIndex>=0){
        const battle=combat?`<div><dt>전투 모드</dt><dd>${lines[metricIndex].includes('유물 DPS:')?'유물':'일반'}</dd></div>`:'';
        return section+`<div class="hof-report-subsection"><h5>기록 요약</h5><dl>${rows.slice(0,metricIndex).join('')}${battle}</dl></div><div class="hof-report-subsection"><h5>성과 요약</h5><dl>${rows.slice(metricIndex).join('')}</dl></div></div>`;
      }
      return section+`<dl>${rows.join('')||'<div class="hof-report-line"><dd>없음</dd></div>'}</dl></div>`;
    });
    const grouped=new Map(groups.flat().map(title=>[title,[]]));
    let clear='',combatInfo='';const remaining=[];
    rendered.forEach((content,i)=>{
      const title=sections[i][0];
      if(title==='클리어 기록')clear+=content;
      else if(grouped.has(title))grouped.get(title).push(content);
      else if(title==='성소 정보'||title.startsWith('선택 유닛 정보'))combatInfo+=content;
      else remaining.push(content);
    });
    const columns=groups.map(titles=>titles.map(title=>grouped.get(title).join('')).join(''));
    return `<div class="hof-report"><div class="hof-report-section hof-report-top"><h4>클리어 기록${leadingCard?`<span class="hof-report-player${record.handleVerified===1||record.handleVerified===true?' is-handle-verified':''}">${glyph('mine')}${playerIdentity(record,!!record.id)}</span>`:''}</h4>${leadingCard||clear?`<div class="hof-report-columns">${leadingCard?`<div class="hof-detail-summary">${leadingCard}</div>`:''}${clear}</div>`:''}${columns.some(Boolean)?`<div class="hof-report-columns">${columns.filter(Boolean).map(content=>`<div>${content}</div>`).join('')}</div>`:''}${combatInfo?`<div class="hof-report-combat">${combatInfo}</div>`:''}${remaining.join('')}</div></div>`;
  }
  async function showDetail(id,trigger){
    if((state.tab==='stats'&&state.loading)||trigger?.hasAttribute('data-hof-detail-loading'))return;
    const scroll=body.scrollTop;
    const rev=++state.revision;state.loading=false;
    for(const pending of body.querySelectorAll('[data-hof-detail-loading]')){pending.removeAttribute('data-hof-detail-loading');pending.removeAttribute('aria-busy');}
    trigger?.setAttribute('data-hof-detail-loading',String(rev));trigger?.setAttribute('aria-busy','true');
    try{
      const r=await api(`/${encodeURIComponent(id)}`,{auth:state.tab==='mine'});
      if(rev!==state.revision)return;
      if(r.reportText)cardMetricCache.set(r.id,{updatedAt:r.updatedAt,metrics:recordMetrics(r)});
      stopCardMetrics();state.detail=r;state.detailScroll=scroll;body.scrollTop=0;
      body.innerHTML=`<div class="hof-detail"><section><h3>상세 기록</h3>${reportHtml(r,card(r,false))}</section></div>`;
      renderHeader();el('[data-hof-back]')?.focus({preventScroll:true});
    }catch(error){if(rev===state.revision)notifyError(error,'상세 기록 조회 실패');}
    finally{if(trigger?.dataset.hofDetailLoading===String(rev)){trigger.removeAttribute('data-hof-detail-loading');trigger.removeAttribute('aria-busy');}}
  }
  /* ── 06 · 프리셋 독립 계산·등록 ── */
  function savedPresets(){
    const store=loadTraitPresetStore();
    return {store,presets:store.presets.filter(p=>{const v=p.state.values;return traitPresetCategoryKey(p)!=='coop'||normalizeTeamCountValue(v.team,3)==='3';})};
  }
  function presetOptions(list,placeholder){return `<option value="">${placeholder}</option>${list.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}`;}
  function savedPresetReport(id){
    const {store,presets}=savedPresets(),p=presets.find(item=>item.id===id);if(!p)throw Error('사용할 수 없는 프리셋입니다.');
    return {name:p.name,record:createPresetReport(p,store)};
  }
  function selectStatsPreset(id){
    state.revision++;state.loading=false;stats.preset=null;clearBusy();
    const select=el('[data-hof-stats-preset]'),root=el('[data-hof-stats-filters]');
    if(id){try{
      const {name,record}=savedPresetReport(id),clear=record.reportText.split('\n\n')[0];
      const dps=/^-[ ](유물 DPS|스펙 DPS): (.+)$/m.exec(clear),rate=/^-[ ]클리어 달성률: ([0-9,]+(?:\.[0-9]+)?)([만억조]?)%$/m.exec(clear);
      if(!dps)throw Error('통계 전투 모드를 확인할 수 없는 프리셋입니다.');
      const battle=dps[1]==='유물 DPS'?'artifact':'normal',metrics=statsMetrics(battle),metric=metrics.includes(stats.filters.metric)?stats.filters.metric:metrics[0];
      stats.scope=record.category==='coop'?'coop':'solo';stats.filters={difficulty:record.difficulty,honor:record.category==='solo-honor'?'on':'off',speed:record.mode.startsWith('스피드 ·')?'speed':'normal',battle,penance:record.penance==null?'':String(record.penance),stage:String(record.stage),metric};
      const dpsValue=/^[0-9]+(?:\.[0-9]+)?$/.test(dps[2])?Number(dps[2]):null,rateValue=rate?Number(rate[1].replaceAll(',',''))*({'만':1e4,'억':1e8,'조':1e12}[rate[2]]||1):null;
      stats.preset={id,name,[metrics[0]]:Number.isFinite(dpsValue)&&dpsValue<=1e100?dpsValue:null,rate:Number.isFinite(rateValue)&&rateValue<=1e100?rateValue:null};
    }catch(error){select.value='';notifyError(error,'프리셋 조회 실패');}}
    renderFilters(root,stats.scope,stats.filters,true);el('[data-hof-stats-query]').disabled=false;
    if(stats.preset)loadStats();
  }
  function uploadPlaceholder(){
    return `<div class="hof-empty">${glyph('upload')}<p>저장된 프리셋을 선택하면 이곳에 기록이 표시됩니다.</p></div>`;
  }
  let uploadPlayerEditor;
  function renderUpload(){
    body.scrollTop=0;
    let list=[],errorMessage='';try{list=savedPresets().presets;}catch(error){errorMessage=error.message;}
    body.innerHTML=`<div class="hof-upload"><section class="hof-preview-report"><h3>기록 미리보기</h3><div data-hof-report>${uploadPlaceholder()}</div></section><section class="hof-form"><h3>기록 등록</h3><div class="hof-register-fields">
      <div class="hof-handle-field" data-player-editor-root><label>플레이어 정보</label><input type="hidden" data-hof-player><div class="hof-handle-row" data-player-summary hidden><div class="hof-player-summary"><strong data-player-name></strong><small data-player-suffix></small></div><button class="hof-action" type="button" data-player-edit>인증 변경</button></div><div class="hof-handle-row" data-player-editor><div class="player-input-group"><input data-player-handle inputmode="numeric" autocomplete="off" maxlength="15" aria-label="핸들 고유번호 뒷자리" placeholder="핸들 뒷자리 6~8자리"><button class="hof-action" type="button" data-player-lookup>인증</button></div><button class="hof-action" type="button" data-player-cancel hidden>취소</button></div><div class="hof-handle-status" data-player-status role="status" hidden></div></div><label>저장된 프리셋<select data-hof-preset>${presetOptions(list,'선택 안함')}</select></label><button class="hof-action is-primary" type="button" data-hof-submit disabled>${glyph('upload')}기록 업로드</button>
    </div></section></div>`;
    if(errorMessage)notifyError(Error(errorMessage),'프리셋 조회 실패');else if(!list.length)showToast('저장된 프리셋 없음','warn',undefined,'명예의 전당');
    uploadPlayerEditor=window.NexusPlayer.bindProfileEditor(el('[data-player-editor-root]'),syncUploadPlayer);
    syncUploadPlayer();
  }
  function syncUploadPlayer(){
    const input=el('[data-hof-player]');if(!input)return;
    const profile=playerProfile();
    playerLookup=window.NexusPlayer.profileUsable(profile)?profile:null;input.value=playerLookup?.player||'';updatePreview();
  }
  function updatePreview(refreshReport=false){
    const p=state.preview;const player=el('[data-hof-player]')?.value.trim()||'';
    if(p){
      if(refreshReport)el('[data-hof-report]').innerHTML=reportHtml({...p,player},card({...p,player},false));
      else{const name=el('[data-hof-report] .hof-report-player>span');if(name)name.textContent=player||'플레이어명';}
    }
    const restricted=!!window.NexusPlayer.restrictionFor();
    const submit=el('[data-hof-submit]'),preset=el('[data-hof-preset]');if(preset)preset.disabled=restricted||!!submit?.hasAttribute('data-hof-busy');
    if(submit)submit.disabled=state.loading||!p||!playerLookup||!!uploadPlayerEditor?.editing;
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
  async function selectPreset(id){
    const rev=++state.revision;clearBusy();state.preview=null;state.loading=!!id;updatePreview();
    const report=el('[data-hof-report]');report.innerHTML=uploadPlaceholder();if(!id)return;setBusy(report,true);
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));if(rev!==state.revision)return;
    try{
      state.preview=savedPresetReport(id).record;
    }catch(error){notifyError(error,'기록 계산 실패');}
    finally{state.loading=false;setBusy(report,false);updatePreview(true);}
  }
  function promptCreatorPassword(message){
    const dialog=$('hofCreatorAuthDialog');
    if(!dialog||dialog.open)return Promise.resolve(null);
    const input=$('hofCreatorPassword'),status=$('hofCreatorAuthStatus');
    const cancelButton=dialog.querySelector('button[value="cancel"]');
    const cancel=()=>dialog.close('cancel');
    status.textContent=message||'';
    input.value='';
    dialog.returnValue='cancel';
    return new Promise(resolve=>{
      cancelButton.addEventListener('click',cancel);
      dialog.addEventListener('close',()=>{
        cancelButton.removeEventListener('click',cancel);
        const password=dialog.returnValue==='confirm'?input.value:null;
        input.value='';
        status.textContent='';
        resolve(password);
      },{once:true});
      dialog.showModal();
      input.focus({preventScroll:true});
    });
  }
  async function postWithCreatorCheck(path,data,revision){
    let submitted=data,message='';
    for(;;){
      if(revision!==state.revision||overlay.hidden)break;
      try{return await api(path,{method:'POST',auth:true,data:submitted});}
      catch(error){
        if(error.code!=='creator_auth_required'&&error.code!=='creator_auth_invalid')throw error;
        message=error.code==='creator_auth_invalid'?error.message:'';
      }finally{
        submitted=data;
      }
      if(revision!==state.revision||overlay.hidden)break;
      const password=await promptCreatorPassword(message);
      if(!password)break;
      submitted={...data,adminPassword:password};
    }
    const cancelled=Error('관리자 암호 확인 취소');
    cancelled.name='CreatorCheckCancelled';
    throw cancelled;
  }
  async function submit(){
    if(state.loading||!state.preview||!playerLookup||!window.NexusPlayer.profileUsable()||uploadPlayerEditor?.editing)return;
    const rev=++state.revision;state.loading=true;updatePreview();const button=el('[data-hof-submit]'),preset=el('[data-hof-preset]'),lookupButton=el('[data-player-edit]');preset.disabled=lookupButton.disabled=true;setBusy(button,true);
    const {category,difficulty,mode,penance,stage,reportText}=state.preview;
    try{
      const {player,...handleLookup}=await window.NexusPlayer.ensureLookup();if(rev!==state.revision)return;
      await postWithCreatorCheck('',{player,handleLookup,category,difficulty,mode,penance,stage,reportText,consent:true},rev);
    }catch(error){
      if(rev!==state.revision)return;
      state.loading=false;preset.disabled=lookupButton.disabled=!!window.NexusPlayer.restrictionFor();setBusy(button,false);uploadPlayerEditor?.sync();
      if(error.status===422){uploadPlayerEditor?.message(error.message,true);}
      else if(error.name!=='CreatorCheckCancelled')notifyError(error,'기록 등록 실패');
      updatePreview();return;
    }
    if(rev!==state.revision)return;
    listReturn=null;state.group=state.category='all';state.battle='';state.tab='all';state.searchTab='group';state.scope='all';state.search='';state.filters={};resetView();renderNav();el('.hof-sidebar-scroll').scrollTop=0;
    const listRev=state.revision+1;await loadList();if(listRev===state.revision)showToast('기록 등록 완료','ok',undefined,'명예의 전당');
  }
  /* ── 07 · 삭제 요청 ── */
  function confirmAction(title,message,actionLabel,icon='uiTrashGlyph'){
    const dialog=$('hofConfirmDialog');if(!dialog||dialog.open)return Promise.resolve(false);
    $('hofConfirmTitle').textContent=title;$('hofConfirmMessage').textContent=message;
    dialog.querySelector('[data-hof-confirm-label]').textContent=actionLabel;
    dialog.querySelector('[value="confirm"] use').setAttribute('href',`#${icon}`);
    dialog.returnValue='cancel';
    return new Promise(resolve=>{
      dialog.addEventListener('close',()=>resolve(dialog.returnValue==='confirm'),{once:true});
      dialog.showModal();dialog.querySelector('[value="cancel"]').focus({preventScroll:true});
    });
  }
  async function removeRecord(id,button){
    const r=state.records.find(record=>record.id===id),action=button.dataset.hofDeleteAction;
    const tab=state.tab,requestId=r?.deleteRequestId;
    if(!r||state.loading||window.NexusPlayer.restrictionFor()||!(tab==='mine'&&owner()&&['request','cancel'].includes(action)))return;
    if(action==='request'&&requestId||action==='cancel'&&!requestId)return;
    const labels={request:['기록 삭제 요청','제작자 승인 전까지 기록은 유지되며, 요청을 취소할 수 있습니다.','삭제 요청','삭제 요청 접수 완료','uiTrashGlyph'],cancel:['삭제 요청 취소','기록은 삭제되지 않고 유지됩니다.','요청 취소','삭제 요청 취소 완료','uiCloseGlyph']};
    const [title,message,label,success,icon]=labels[action],confirmationRevision=state.revision;
    if(!await confirmAction(title,`${r.player} · ${r.difficulty} · ${r.stage}${stageUnit(r.category)} 기록의 ${label}을(를) 진행하시겠습니까? ${message}`,label,icon)||confirmationRevision!==state.revision||overlay.hidden||state.tab!==tab||state.loading||window.NexusPlayer.restrictionFor()||!owner()||!button.isConnected)return;
    const rev=++state.revision;state.loading=true;button.disabled=true;setBusy(button,true);
    try{
      const path=`/${encodeURIComponent(r.id)}`;
      await postWithCreatorCheck(`${path}/deletion/${action}`,requestId?{requestId}:{},rev);
      if(rev!==state.revision)return;
      resetView();const listRev=state.revision+1;await loadList();if(listRev===state.revision)showToast(success,'ok',undefined,'명예의 전당');
    }catch(error){if(rev===state.revision&&error.name!=='CreatorCheckCancelled'){if([404,409].includes(error.status)){showToast('기록 또는 삭제 요청 상태가 변경되었습니다.','warn',undefined,'명예의 전당');resetView();await loadList();}else notifyError(error,`${label} 실패`);}}finally{if(rev===state.revision){state.loading=false;setBusy(button,false);button.disabled=!!window.NexusPlayer.restrictionFor();}}
  }
  /* ── 08 · 모달 상태·이벤트 연결 ── */
  function close(){if(!overlay||overlay.hidden)return;suspended=false;listReturn=null;resetView();resetStats();cardMetricCache.clear();overlay.hidden=true;DPS_BODY.classList.remove('hof-modal-open');const trigger=document.getElementById(window.NEXUS_WINDOW_MODE==='main'?'btnGlobalPreset':'hofOpen');if(trigger&&!trigger.hidden)trigger.focus({preventScroll:true});}
  function sync(){const trigger=document.getElementById('hofOpen');if(!trigger||!overlay)return;const available=supported()&&!DPS_ROOT.hidden;trigger.hidden=!available;trigger.disabled=!available;if(!available&&!overlay.hidden){if(!supported()&&!DPS_ROOT.hidden){if($('hofConfirmDialog')?.open)$('hofConfirmDialog').close('cancel');if($('hofCreatorAuthDialog')?.open)$('hofCreatorAuthDialog').close('cancel');overlay.hidden=true;DPS_BODY.classList.remove('hof-modal-open');suspended=true;}else close();}}
  function open(){if(!supported()||DPS_ROOT.hidden||window.DpsPreset?.closeManager()===false)return;overlay.hidden=false;DPS_BODY.classList.add('hof-modal-open');if(suspended){suspended=false;if(state.tab==='upload'&&!state.loading)syncUploadPlayer();overlay.querySelector('[role=dialog]').focus({preventScroll:true});return;}suspended=false;state.tab='all';state.searchTab='group';state.scope='all';state.group=state.category='all';state.battle='';state.search='';state.filters={};resetView();renderNav();loadList();overlay.querySelector('[role="dialog"]').focus({preventScroll:true});}
  function init(){
    const trigger=document.getElementById('hofOpen');overlay=$('hofOverlay');if(!trigger||!overlay)return;
    if(window.NEXUS_WINDOW_MODE!=='main'){trigger.className='ui-toolbar-btn';const admin=document.getElementById('adminOpen');admin.className='ui-toolbar-btn';$('dpsCompareOpen').before(trigger);if(window.DPS_STANDALONE_VIEW==='utility')$('traitExpansionToggle').after(admin);else $('dpsCompareOpen').before(admin);}
    body=el('[data-hof-body]');
    const creatorPrompt=$('hofCreatorAuthDialog');
    creatorPrompt.addEventListener('keydown',event=>{if(event.key==='Escape')event.stopPropagation();});
    const confirmation=$('hofConfirmDialog');
    confirmation.addEventListener('keydown',event=>{
      if(event.key==='Escape'){event.stopPropagation();return;}
      if(event.key==='Tab'){event.stopPropagation();event.preventDefault();confirmation.querySelector(document.activeElement.value==='cancel'?'[value="confirm"]':'[value="cancel"]').focus();}
    });
    trigger.innerHTML=`${glyph('trophy')}명예의 전당`;
    el('[data-hof-heading]').innerHTML=`${glyph('trophy')}명예의 전당`;
    el('[data-hof-list-tools]').insertAdjacentHTML('afterbegin','<svg class="hof-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>');
    renderHeader();
    trigger.addEventListener('click',open);
    overlay.addEventListener('click',event=>{
      const t=event.target.closest('button');if(event.target===overlay||t?.hasAttribute('data-hof-close')){close();return;}if(!t){if(state.tab==='stats')activateStatsHit(statsHit(event.target));return;}
      if(t.hasAttribute('data-hof-back')){
        if(!state.detail)return;
        const id=state.detail.id;
        state.detail=null;renderHeader();
        if(state.tab==='stats')renderStats();else renderList();
        body.scrollTop=state.detailScroll;
        (body.querySelector(`[data-hof-record="${CSS.escape(String(id))}"]`)||el('[role="dialog"]')).focus({preventScroll:true});
      }
      else if(t.dataset.hofTab){
        const tab=t.dataset.hofTab;if(!['main','all','mine','stats','upload'].includes(tab))return;if(tab===state.tab&&(tab!=='all'||(state.searchTab==='group'&&state.category==='all'))){if(state.detail)el('[data-hof-back]').click();return;}
        if(tab==='main'&&['all','mine'].includes(state.tab)){if(state.detail)el('[data-hof-back]')?.click();return;}
        if(tab==='main'&&['stats','upload'].includes(state.tab)&&listReturn){
          const {scroll,sidebarScroll,refresh,...previous}=listReturn;listReturn=null;resetView();resetStats();
          Object.assign(state,previous);renderNav();el('.hof-sidebar-scroll').scrollTop=sidebarScroll;
          if(refresh)loadList();else{renderList();body.scrollTop=scroll;}return;
        }
        if(['stats','upload'].includes(tab)&&['all','mine'].includes(state.tab)){
          const search=el('[data-hof-search]').value.trim();listReturn={tab:state.tab,searchTab:state.searchTab,scope:state.scope,group:state.group,category:state.category,battle:state.battle,search,filters:{...state.filters},records:state.records,cursor:state.cursor,scroll:state.detail?state.detailScroll:body.scrollTop,sidebarScroll:el('.hof-sidebar-scroll').scrollTop,refresh:state.loading||state.listError||search!==state.search};
        }else if(!(['stats','upload'].includes(tab)&&['stats','upload'].includes(state.tab)))listReturn=null;
        resetView();state.tab=tab==='main'?'all':tab;if(state.tab==='all')state.group=state.category='all';state.battle='';state.searchTab='group';state.scope='all';state.search='';state.filters={};if(state.tab==='stats')resetStats();renderNav();if(state.tab==='upload')renderUpload();else if(state.tab==='stats'){body.scrollTop=0;el('.hof-sidebar-scroll').scrollTop=0;renderStats();}else loadList();
      }
      else if(t.dataset.hofSearchTab){if(t.dataset.hofSearchTab===state.searchTab)return;const query=el('[data-hof-search]').value.trim();resetView();state.search=query;state.searchTab=t.dataset.hofSearchTab;renderNav();loadList();}
      else if(t.dataset.hofGroup||t.dataset.hofCategory||t.dataset.hofBattle){const battle=t.dataset.hofBattle==='all'?'':t.dataset.hofBattle||'',same=t.dataset.hofGroup===state.group||t.dataset.hofCategory===state.category||t.dataset.hofBattle===(state.battle||'all'),query=el('[data-hof-search]').value.trim();if(same&&state.battle===battle&&state.loading&&query===state.search)return;resetView();state.search=query;if(t.dataset.hofGroup){if(!same){state.group=t.dataset.hofGroup;state.category=(state.group==='planet'?planetCategories():CATEGORIES[state.group])[0];}}else if(t.dataset.hofCategory)state.category=t.dataset.hofCategory;state.battle=battle;renderNav();loadList();}
      else if(t.hasAttribute('data-hof-choice')&&!t.disabled){const key=t.dataset.hofChoice,value=t.dataset.value,exact=state.tab==='stats',target=exact?stats:state,root=el(exact?'[data-hof-stats-filters]':'[data-hof-filters]');if((key==='scope'?target.scope:target.filters[key]||'')===value)return;
        if(!exact){const query=el('[data-hof-search]').value.trim();resetView();state.search=query;}if(key==='scope'){target.scope=value;target.filters={};}else if(value==='')delete target.filters[key];else target.filters[key]=value;
        if(exact){renderFilters(root,stats.scope,stats.filters,true);}else{renderNav();loadList();}}
      else if(t.dataset.hofRecord&&!state.loading)showDetail(t.dataset.hofRecord,t);
      else if(t.hasAttribute('data-hof-filter-reset')){const query=el('[data-hof-search]').value.trim();resetView();state.search=query;state.filters={};renderNav();loadList();}
      else if(t.hasAttribute('data-hof-refresh')&&!t.hidden&&!t.disabled&&!state.detail&&['all','mine'].includes(state.tab))loadList(false,false,true);
      else if(t.hasAttribute('data-hof-retry')){el('[role="dialog"]').focus({preventScroll:true});loadList();}
      else if(t.hasAttribute('data-hof-more'))loadList(true);
      else if(t.hasAttribute('data-hof-stats-query'))loadStats();
      else if(t.hasAttribute('data-hof-stats-reset')){resetView();resetStats();renderNav();renderStats();body.scrollTop=0;}
      else if(t.hasAttribute('data-hof-stats-unzoom')&&!state.loading){stats.zoom=null;stats.range=null;stats.page={records:[...stats.result.records],next:stats.result.next};renderStats();}
      else if(t.hasAttribute('data-hof-stats-more'))loadStats(null,true);
      else if(t.dataset.hofDelete)removeRecord(t.dataset.hofDelete,t);
      else if(t.hasAttribute('data-hof-submit'))submit();
    });
    for(const type of ['input','compositionend'])overlay.addEventListener(type,event=>{if(event.target.matches('[data-hof-search]')){clearTimeout(searchTimer);if(!event.isComposing)searchTimer=setTimeout(()=>{searchTimer=null;const query=event.target.value.trim();if(query!==state.search){resetView();state.search=query;loadList(false,true);}},500);}});
    overlay.addEventListener('change',event=>{if(event.target.matches('[data-hof-stats-preset]'))selectStatsPreset(event.target.value);else if(event.target.matches('[data-hof-stats-filter]')){const key=event.target.dataset.hofStatsFilter;stats.filters[key]=key==='stage'?normalizeStage(event.target):event.target.value;if(key!=='stage')renderFilters(el('[data-hof-stats-filters]'),stats.scope,stats.filters,true);}
      else if(event.target.matches('[data-hof-preset]'))selectPreset(event.target.value);else if(event.target.matches('[data-hof-filter]')){const field=event.target,key=field.dataset.hofFilter;const value=key==='stage'?normalizeStage(field):field.value;if((state.filters[key]||'')===value)return;const query=el('[data-hof-search]').value.trim();resetView();state.search=query;if(value==='')delete state.filters[key];else state.filters[key]=value;if(key==='difficulty')renderNav();loadList();}});
    for(const type of ['pointerover','focusin'])overlay.addEventListener(type,event=>{if(state.tab==='stats'&&stats.result)statsTooltip(statsHit(event.target));});
    for(const type of ['pointerout','focusout'])overlay.addEventListener(type,event=>{if(state.tab==='stats'&&statsHit(event.target)?.hit!==statsHit(event.relatedTarget||overlay)?.hit)statsTooltip(null);});
    overlay.addEventListener('keydown',event=>{
      if(['Enter',' '].includes(event.key)&&state.tab==='stats'&&statsHit(event.target)){event.preventDefault();activateStatsHit(statsHit(event.target));return;}
      if(event.key==='Escape'){event.preventDefault();close();return;}
      if(event.key==='Enter'&&event.target.matches('[data-hof-search]')&&!event.isComposing){event.preventDefault();const query=event.target.value.trim();if(query!==state.search||state.listError){resetView();state.search=query;loadList(false,true);}return;}
      if(event.key==='Enter'&&event.target.matches('[data-hof-filter="stage"],[data-hof-stats-filter="stage"]')){event.preventDefault();event.target.dispatchEvent(new Event('change',{bubbles:true}));return;}
      if(event.key!=='Tab')return;
      const items=[...overlay.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex="0"]')].filter(e=>e.getClientRects().length);
      const first=items[0],last=items.at(-1);if(!first)return;
      if(event.shiftKey&&(document.activeElement===first||document.activeElement===overlay.querySelector('[role="dialog"]'))){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    });
    sync();
  }
  window.addEventListener('nexus-player-change',()=>{if(body&&!overlay.hidden){if(uploadPlayerEditor&&!state.loading)uploadPlayerEditor.sync();else syncUploadPlayer();for(const button of body.querySelectorAll('[data-hof-delete]'))button.disabled=state.loading||!!window.NexusPlayer.restrictionFor();}});
  window.DpsHall={init,sync,open,close,confirmAction};
})();
