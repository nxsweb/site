(() => {
  'use strict';
  if (window.NexusPlayer) return;
  const API_URL = 'https://nexus-hall-api.nexus-db.workers.dev/api/hof';
  const OWNER_KEY = 'nexus.hall.owner.v1',
    PLAYER_KEY = 'nexus.hall.player',
    LOOKUP_KEY = 'nexus.hall.handle-lookup.v1';
  const HANDLE_PREFIX = '3-S2-1-',
    HANDLE_SUFFIX = /^\d{6,8}$/,
    OWNER_TOKEN_PATTERN = /^[a-f0-9]{64}$/;
  try {
    const wasTest = sessionStorage.getItem('nexus.test.mode') === '1';
    for (const storage of [localStorage, sessionStorage])
      for (const key of Object.keys(storage))
        if (key.startsWith('nexus.test.') || key.startsWith('nexus.feature.')) storage.removeItem(key);
    if (wasTest) {
      sessionStorage.removeItem(OWNER_KEY);
      sessionStorage.removeItem(PLAYER_KEY);
      sessionStorage.removeItem(LOOKUP_KEY);
    }
    const retiredOwner = (localStorage.getItem(OWNER_KEY) || '').startsWith('7e570000');
    if (retiredOwner) localStorage.removeItem(OWNER_KEY);
    const retiredLookup = /^3-S2-1-0000000[012]$/.test(JSON.parse(localStorage.getItem(LOOKUP_KEY))?.handle || '');
    if (retiredOwner || retiredLookup) {
      localStorage.removeItem(PLAYER_KEY);
      localStorage.removeItem(LOOKUP_KEY);
    }
  } catch {}
  const TEMP_HANDLE = 'TEMP',
    TEMP_PLAYER = '임시 사용자',
    CREATOR_PROOF_MS = 24 * 60 * 60 * 1000;
  let challengedHandle = '';
  let authState = null,
    authFetchedAt = 0,
    authPending = null,
    authKey = '',
    authCreatorKey = '',
    creatorChallengeKey = '';
  const restrictions = new Map();
  let ipBlock = null;

  /* API 상태·비상 인증 */
  function authStatus() {
    return authState;
  }
  function restrictionFor(profile = playerProfile()) {
    return profile ? restrictions.get(profile.handle) || null : null;
  }
  function restrictionMessage(restriction) {
    if (restriction.endsAt === undefined) return '현재 서비스 이용이 제한되었습니다.';
    return `제한 사유: ${restriction.reason || '입력 없음'}\n만료: ${restriction.endsAt === null ? '영구' : new Date(restriction.endsAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', hour12: false })}`;
  }
  function applyRestriction(handle, restriction) {
    const previous = restrictions.get(handle);
    restrictions.set(handle, restriction);
    return previous === undefined || JSON.stringify(previous) !== JSON.stringify(restriction);
  }
  function ipRestriction() {
    return ipBlock;
  }
  function applyIpBlock(value) {
    const next = value && typeof value === 'object' ? value : null;
    if (JSON.stringify(next) === JSON.stringify(ipBlock)) return false;
    ipBlock = next;
    return true;
  }
  function restrictionResponse(data, handle = playerProfile()?.handle) {
    if (data?.code === 'ip_restricted' && data.restriction) {
      if (applyIpBlock(data.restriction)) notifyProfile();
      return;
    }
    if (data?.code !== 'upload_restricted' || !data.restriction) return;
    const key = handle === TEMP_HANDLE ? handle : data.restriction.handle;
    if (key && applyRestriction(key, data.restriction)) notifyProfile();
  }
  function lookupKey(token, lookup) {
    return token && lookup ? [token, lookup.handle, lookup.player, lookup.proofCheckedAt, lookup.proof].join('|') : '';
  }
  function canOpenAdmin() {
    return (
      !!authCreatorKey &&
      authCreatorKey === lookupKey(owner(), storedLookup()) &&
      Date.now() - authFetchedAt < 120000 &&
      !ipBlock &&
      profileUsable()
    );
  }
  async function refreshAuthStatus(force = false) {
    const token = owner(),
      lookup = token ? storedLookup() : null,
      handle = lookup?.handle,
      key = lookupKey(token, lookup);
    if (authPending) {
      await authPending;
      if (key !== authKey) return refreshAuthStatus(force);
      return authState;
    }
    if (!force && key === authKey && authFetchedAt && Date.now() - authFetchedAt < 60000) return authState;
    authKey = key;
    const previousRestriction = restrictions.get(handle);
    authPending = (async () => {
      let next = null,
        restrictionChanged = false;
      try {
        const response = await fetch(API_URL + '/auth-status', {
          ...(handle
            ? {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  handle,
                  player: lookup.player,
                  checkedAt: lookup.proofCheckedAt,
                  proof: lookup.proof,
                  ...(lookup.creatorPlayerGrant ? { creatorPlayerGrant: lookup.creatorPlayerGrant } : {}),
                }),
              }
            : token
              ? { headers: { Authorization: 'Bearer ' + token } }
              : {}),
          cache: 'no-store',
          signal: AbortSignal.timeout(5000),
        });
        if (response.ok) {
          const data = await response.json();
          if (lookupKey(owner(), storedLookup()) !== key) return authState;
          if (
            ['up', 'down', 'unknown'].includes(data.state) &&
            typeof data.emergency === 'boolean' &&
            Number.isSafeInteger(data.outageSince) &&
            Number.isSafeInteger(data.checkedAt)
          ) {
            next = data;
            if (applyIpBlock(data.ipRestriction)) restrictionChanged = true;
            if (
              handle &&
              Object.hasOwn(data, 'restriction') &&
              owner() === token &&
              playerProfile()?.handle === handle &&
              restrictions.get(handle) === previousRestriction
            )
              restrictionChanged = applyRestriction(handle, data.restriction) || restrictionChanged;
          }
        }
      } catch {}
      if (lookupKey(owner(), storedLookup()) !== key) return authState;
      if (next?.creator === true && OWNER_TOKEN_PATTERN.test(next.creatorPlayerGrant || '') && lookup?.creator === true) {
        const current = storedLookup();
        if (current && current.creatorPlayerGrant === lookup.creatorPlayerGrant)
          localStorage.setItem(LOOKUP_KEY, JSON.stringify({ ...current, creatorPlayerGrant: next.creatorPlayerGrant }));
      }
      const challenge = next?.creatorAuthRequired === true && lookup?.creator === true ? key : '';
      const nextCreatorKey = next?.creator === true ? key : '',
        changed =
          creatorChallengeKey !== challenge ||
          authCreatorKey !== nextCreatorKey ||
          restrictionChanged ||
          JSON.stringify(
            authState && [authState.state, authState.emergency, authState.outageSince, authState.creatorAuthRequired]
          ) !== JSON.stringify(next && [next.state, next.emergency, next.outageSince, next.creatorAuthRequired]) ||
          !!(next?.emergency && Date.now() - authFetchedAt >= 120000);
      if (next?.creatorAuthRequired && handle) challengedHandle = handle;
      creatorChallengeKey = challenge;
      authCreatorKey = nextCreatorKey;
      authState = next;
      authFetchedAt = Date.now();
      if (changed) notifyProfile();
      return authState;
    })();
    try {
      return await authPending;
    } finally {
      authPending = null;
    }
  }
  function localProfileUsable(profile = playerProfile()) {
    const lookup = storedLookup(),
      key = lookupKey(owner(), lookup);
    if (
      profile?.handle === lookup?.handle &&
      ((lookup?.creator &&
        !OWNER_TOKEN_PATTERN.test(lookup.creatorPlayerGrant || '') &&
        (!OWNER_TOKEN_PATTERN.test(lookup.proof || '') ||
          !Number.isSafeInteger(lookup.proofCheckedAt) ||
          lookup.proofCheckedAt <= 0 ||
          lookup.proofCheckedAt > Date.now() ||
          Date.now() - lookup.proofCheckedAt >= CREATOR_PROOF_MS)) ||
        (authKey === key && authState?.creatorAuthRequired))
    )
      return false;
    return (
      !!profile &&
      (profile.handle !== TEMP_HANDLE ||
        !!(authState?.emergency && Date.now() - authFetchedAt < 120000 && profile.checkedAt >= authState.outageSince))
    );
  }
  function profileUsable(profile = playerProfile()) {
    return localProfileUsable(profile) && restrictions.has(profile.handle) && !restrictionFor(profile);
  }
  function validInput(value) {
    const text = value.trim(),
      suffix = text.replace(/^3-S2-1-/i, '');
    return authState?.state === 'down'
      ? !!(authState.emergency && text.length > 0 && text.length <= 128)
      : HANDLE_SUFFIX.test(suffix);
  }

  /* 플레이어 정보·인증 증명 */
  function owner(create = false) {
    let token = localStorage.getItem(OWNER_KEY);
    if ((!token || token.startsWith('7e570000')) && create) {
      token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');
      if (token.startsWith('7e570000')) token = '0' + token.slice(1);
      localStorage.setItem(OWNER_KEY, token);
    }
    return OWNER_TOKEN_PATTERN.test(token || '') && !token.startsWith('7e570000') ? token : '';
  }
  function validLookup(data) {
    return (
      !!data &&
      typeof data.handle === 'string' &&
      ((data.handle.startsWith(HANDLE_PREFIX) &&
        HANDLE_SUFFIX.test(data.handle.slice(HANDLE_PREFIX.length)) &&
        !/^3-S2-1-0000000[012]$/.test(data.handle)) ||
        (data.handle === TEMP_HANDLE && data.player === TEMP_PLAYER)) &&
      typeof data.player === 'string' &&
      data.player.length > 0 &&
      data.player.length <= 40 &&
      data.player.trim() === data.player &&
      !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(data.player) &&
      Number.isSafeInteger(data.checkedAt) &&
      data.checkedAt > 0
    );
  }
  function nicknameHistory(...sources) {
    const previous = new Map();
    return sources
      .flat()
      .filter((entry) => validLookup(entry) && entry.handle !== TEMP_HANDLE)
      .sort((a, b) => a.checkedAt - b.checkedAt)
      .filter((entry) => {
        if (previous.get(entry.handle) === entry.player) return false;
        previous.set(entry.handle, entry.player);
        return true;
      })
      .map(({ handle, player, checkedAt }) => ({ handle, player, checkedAt }));
  }
  function storedLookup() {
    try {
      const data = JSON.parse(localStorage.getItem(LOOKUP_KEY));
      return validLookup(data)
        ? {
            ...data,
            nicknameHistory: nicknameHistory(Array.isArray(data.nicknameHistory) ? data.nicknameHistory : [], data),
          }
        : null;
    } catch {
      return null;
    }
  }
  async function requestHandleLookup(handle, ownerToken, signal, emergencyCode, adminPassword, creatorGrant) {
    const timeout = AbortSignal.timeout(9000);
    const token = ownerToken || owner(true);
    if (!token) throw Error('플레이어 인증 정보를 확인할 수 없습니다.');
    const res = await fetch(API_URL + '/handle-lookup', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        handle,
        ...(typeof emergencyCode === 'string' ? { emergencyCode } : {}),
        ...(adminPassword ? { adminPassword } : {}),
        ...(creatorGrant ? { creatorGrant } : {}),
      }),
      cache: 'no-store',
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) {
      const error = Error(data?.error || '닉네임 조회에 실패했습니다. 다시 시도해 주세요.');
      error.status = res.status;
      if (data?.code) error.code = data.code;
      if (['creator_auth_required', 'creator_auth_invalid'].includes(error.code)) challengedHandle = handle;
      if (data?.code === 'ip_restricted' && data.restriction && applyIpBlock(data.restriction)) notifyProfile();
      if (data?.code === 'upload_restricted' && handle === playerProfile()?.handle && owner() === token)
        await refreshAuthStatus(true);
      throw error;
    }
    if (
      (data.handle !== handle && !(typeof emergencyCode === 'string' && data.handle === TEMP_HANDLE)) ||
      !validLookup(data) ||
      !OWNER_TOKEN_PATTERN.test(data.proof || '')
    )
      throw Error('핸들 조회 응답이 올바르지 않습니다.');
    if (data.creator === true) challengedHandle = data.handle;
    applyRestriction(data.handle, null);

    if (data.creator && data.consoleGrant) {
      consoleTicket = { key: data.consoleGrant, owner: token, until: Date.now() + 295000 };
      delete data.consoleGrant;
    }
    return data;
  }
  function playerProfile() {
    const lookup = owner() ? storedLookup() : null;
    return lookup
      ? {
          player: lookup.player,
          handle: lookup.handle,
          ...(lookup.handle === TEMP_HANDLE ? { checkedAt: lookup.checkedAt } : {}),
        }
      : null;
  }
  async function confirmPlayerHandle(handle, signal) {
    const token = owner(true);
    const data = await requestHandleLookup(handle, token, signal);
    signal?.throwIfAborted();
    if (owner() !== token) throw Error('플레이어 인증 정보가 변경되었습니다. 다시 조회해 주세요.');
    return storeLookup(data);
  }
  function storeLookup(data) {
    const { handle, player, checkedAt } = data;
    const current = storedLookup(),
      history = current?.nicknameHistory || [];
    const latest = current?.handle === handle ? current : history.findLast((entry) => entry.handle === handle);
    if (latest?.player !== player && latest?.checkedAt > checkedAt) {
      const error = Error('이전 조회 결과입니다. 잠시 후 다시 조회해 주세요.');
      error.status = 409;
      throw error;
    }
    const observed = { handle, player, checkedAt };
    localStorage.setItem(
      LOOKUP_KEY,
      JSON.stringify({
        ...observed,
        checkedAt: Math.max(checkedAt, latest?.checkedAt || 0),
        proof: data.proof,
        proofCheckedAt: checkedAt,
        ...(data.creator === true
          ? {
              creator: true,
              ...(OWNER_TOKEN_PATTERN.test(data.creatorPlayerGrant || '')
                ? { creatorPlayerGrant: data.creatorPlayerGrant }
                : {}),
            }
          : {}),
        nicknameHistory: nicknameHistory(history, current, observed),
      })
    );
    localStorage.setItem(PLAYER_KEY, player);
    if (data.creator === true) applyIpBlock(null);
    notifyProfile();
    void refreshAuthStatus(true);
    return { ...data, previousPlayer: latest?.player };
  }
  async function requestEnteredHandle(value, ownerToken, signal, adminPassword, creatorGrant) {
    const text = value.trim(),
      suffix = text.replace(/^3-S2-1-/i, '');
    if (!validInput(text))
      throw Error(
        authState?.emergency
          ? '비상 인증키를 입력해 주세요.'
          : authState?.state === 'down'
            ? 'Blizzard API 인증 장애 상태입니다.'
            : '핸들 뒷자리 숫자 6~8개를 입력해 주세요.'
      );
    try {
      return await requestHandleLookup(
        authState?.emergency ? '' : HANDLE_PREFIX + suffix,
        ownerToken,
        signal,
        authState?.emergency ? text : undefined,
        adminPassword,
        creatorGrant
      );
    } catch (error) {
      if (!signal?.aborted && !(error.status === 403 && restrictionFor())) await refreshAuthStatus(true);
      throw error;
    }
  }
  async function savePlayerHandle(value, signal, adminPassword) {
    const token = owner(true),
      data = await requestEnteredHandle(value, token, signal, adminPassword);
    signal?.throwIfAborted();
    if (owner() !== token) throw Error('플레이어 인증 정보가 변경되었습니다. 다시 조회해 주세요.');
    applyRestriction(data.handle, null);
    return storeLookup(data);
  }
  function lookupProofUsable(data, checkedAt = data?.checkedAt) {
    return (
      !!data &&
      profileUsable(data) &&
      OWNER_TOKEN_PATTERN.test(data.proof || '') &&
      Number.isSafeInteger(checkedAt) &&
      checkedAt > 0 &&
      checkedAt <= Date.now() &&
      Date.now() - checkedAt < (data.creator ? CREATOR_PROOF_MS : 29 * 60 * 1000)
    );
  }
  function confirmedLookup() {
    const data = owner() ? storedLookup() : null;
    if (!data || !lookupProofUsable(data, data.proofCheckedAt)) return null;
    return { handle: data.handle, player: data.player, checkedAt: data.proofCheckedAt, proof: data.proof };
  }
  function currentCreatorGrant() {
    const data = storedLookup(),
      ownerToken = owner();
    return ownerToken && data?.creator
      ? {
          ownerToken,
          handle: data.handle,
          player: data.player,
          checkedAt: data.proofCheckedAt,
          proof: data.proof,
          ...(data.creatorPlayerGrant ? { creatorPlayerGrant: data.creatorPlayerGrant } : {}),
        }
      : undefined;
  }
  async function ensureLookup(signal) {
    const profile = playerProfile(),
      token = owner();
    if (profile?.handle === TEMP_HANDLE) await refreshAuthStatus(true);
    if (ipBlock || restrictionFor(profile)) throw Error('현재 서비스 이용이 제한되었습니다.');
    if (!profileUsable(profile) || !token)
      throw Error(profile ? '플레이어 이용 상태를 확인해 주세요.' : '실제 플레이어 핸들을 등록해 주세요.');
    const confirmed = confirmedLookup();
    if (confirmed) return confirmed;
    const data = await requestHandleLookup(profile.handle, token, signal, undefined, undefined, currentCreatorGrant());
    signal?.throwIfAborted();
    if (owner() !== token || playerProfile()?.handle !== profile.handle)
      throw Error('플레이어 정보가 변경되었습니다. 다시 시도해 주세요.');
    storeLookup(data);
    return confirmedLookup();
  }
  function notifyProfile() {
    window.dispatchEvent(new Event('nexus-player-change'));
  }

  function creatorInputRequired(value) {
    return (
      !authState?.emergency &&
      !!challengedHandle &&
      HANDLE_PREFIX + value.trim().replace(/^3-S2-1-/i, '') === challengedHandle
    );
  }
  function creatorPasswordField() {
    const field = document.createElement('div');
    field.className = 'nx-creator-password';
    field.hidden = true;
    const input = document.createElement('input');
    Object.assign(input, {
      type: 'password',
      autocomplete: 'current-password',
      placeholder: '관리자 암호',
      maxLength: 1024,
    });
    input.setAttribute('aria-label', '관리자 암호');
    field.append(input);
    return { field, input };
  }
  /* 공통 인증 입력 UI */
  function bindProfileEditor(
    root,
    onChange = () => {},
    { getProfile = playerProfile, saveHandle = savePlayerHandle, prefill = () => '' } = {}
  ) {
    const find = (name) => root.querySelector(`[data-player-${name}]`);
    const summary = find('summary'),
      editor = find('editor'),
      name = find('name'),
      suffix = find('suffix'),
      edit = find('edit'),
      input = find('handle'),
      lookup = find('lookup'),
      cancel = find('cancel'),
      status = find('status');
    const lookupLabel = lookup.textContent.trim(),
      password = creatorPasswordField();
    input.closest('.player-input-group').after(password.field);
    function passwordState(busy = false) {
      const needed = creatorInputRequired(input.value);
      editor.toggleAttribute('data-password', needed);
      password.field.hidden = !needed;
      password.input.disabled = busy;
      if (!needed) password.input.value = '';
      lookup.disabled = busy || !validInput(input.value) || (needed && !password.input.value);
    }
    password.input.addEventListener('input', () => passwordState(!!request));
    password.input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault();
        if (!lookup.disabled) lookup.click();
      }
    });
    let request,
      editing = false,
      shownKey = '',
      lastWidth = -1,
      inputMode = '';
    function fit() {
      if (summary.hidden || !summary.getClientRects().length) return;
      const texts = [suffix.querySelector('strong'), name.querySelector('span')];
      for (const text of texts) text?.style.removeProperty('font-size');
      for (const [i, text] of texts.entries()) {
        if (!text) continue;
        const natural = parseFloat(getComputedStyle(text).fontSize),
          minimum = i === 0 ? 1 : Math.min(10, natural);
        if (!Number.isFinite(natural) || !text.clientWidth || text.scrollWidth <= text.clientWidth || natural <= minimum)
          continue;
        let low = minimum,
          high = natural;
        while (high - low > 0.25) {
          const size = (low + high) / 2;
          text.style.fontSize = size + 'px';
          if (text.scrollWidth > text.clientWidth) high = size;
          else low = size;
        }
        text.style.fontSize = Math.floor(low * 4) / 4 + 'px';
      }
    }
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (width !== lastWidth) {
        lastWidth = width;
        fit();
      }
    });
    observer.observe(summary);
    function layout() {
      requestAnimationFrame(fit);
    }
    function updateInputMode() {
      const mode = authState?.emergency ? 'emergency' : authState?.state === 'down' ? 'down' : 'handle';
      if (inputMode && inputMode !== mode) input.value = '';
      inputMode = mode;
      input.type = mode === 'emergency' ? 'password' : 'text';
      input.inputMode = mode === 'emergency' ? 'text' : 'numeric';
      input.maxLength = mode === 'emergency' ? 128 : 15;
      input.placeholder =
        mode === 'emergency' ? '비상 인증키 입력' : mode === 'down' ? '인증 서비스 장애' : '핸들 뒷자리를 입력하세요.';
      input.setAttribute('aria-label', mode === 'emergency' ? '비상 인증키' : '핸들 고유번호 뒷자리');
    }
    function profileKey(profile) {
      return profile ? profile.handle + '|' + profile.player + '|' + (profile.checkedAt || 0) : '';
    }
    function message(text = '', error = false) {
      const profile = getProfile(),
        restriction = restrictionFor(profile);
      if (restriction) {
        text = '';
        error = false;
      }
      const guidance = authState?.emergency
        ? 'Blizzard API 장애 · 관리자에게 비상 인증키를 받아 입력해 주세요.'
        : authState?.state === 'down'
          ? 'Blizzard API 장애 · 관리자 안내를 확인해 주세요.'
          : profile?.handle === TEMP_HANDLE && !profileUsable(profile)
            ? '핸들을 다시 인증해 주세요.'
            : '';
      status.textContent = text || (editing ? guidance : '');
      status.hidden = !status.textContent;
      status.toggleAttribute('data-error', error);
    }
    function lookupState(busy = false) {
      updateInputMode();
      lookup.textContent = busy ? '인증 중…' : lookupLabel;
      if (busy) lookup.setAttribute('aria-busy', 'true');
      else lookup.removeAttribute('aria-busy');
      input.disabled = busy || inputMode === 'down';
      passwordState(busy);
    }
    function refresh(change = false) {
      request?.abort();
      request = null;
      const profile = getProfile(),
        temporary = profile?.handle === TEMP_HANDLE,
        usable = localProfileUsable(profile),
        restriction = restrictionFor(profile);
      editing = !restriction && (change || !profile || !usable);
      shownKey = profileKey(profile);
      summary.hidden = editing;
      editor.hidden = !editing;
      summary.dataset.auth = temporary ? (usable ? 'temporary' : 'reauth') : 'normal';
      edit.textContent = temporary && !usable ? '재인증' : root.closest('.nx-player-pop') ? '인증 변경' : '인증\n변경';
      edit.disabled = !!restriction;
      name.replaceChildren();
      suffix.replaceChildren();
      if (profile) {
        const text = document.createElement('span'),
          value = document.createElement('strong');
        text.textContent = temporary && !usable ? '재인증 필요' : profile.player;
        text.title = profile.player;
        name.append(text);
        value.textContent = temporary
          ? usable
            ? '임시 인증'
            : authState?.state === 'up'
              ? 'API 복구'
              : '확인 필요'
          : profile.handle;
        value.title = value.textContent;
        suffix.append(value);
      }
      cancel.hidden = !profile || (temporary && !usable);
      input.value = !authState?.emergency
        ? change && profile && !temporary
          ? profile.handle.slice(HANDLE_PREFIX.length)
          : !profile
            ? prefill()
            : ''
        : '';
      password.input.value = '';
      lookupState();
      message();
      onChange();
      layout();
      void refreshAuthStatus();
    }
    input.addEventListener('input', () => {
      if (!authState?.emergency) input.value = input.value.trim().replace(/^3-S2-1-/i, '');
      passwordState(!!request);
      message();
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault();
        if (!lookup.disabled) lookup.click();
      }
    });
    edit.addEventListener('click', () => {
      if (restrictionFor(getProfile())) return;
      refresh(true);
      input.focus();
      input.select();
    });
    cancel.addEventListener('click', () => {
      refresh();
      edit.focus();
    });
    lookup.addEventListener('click', async () => {
      if (request || lookup.disabled || !validInput(input.value)) return;
      const pending = new AbortController();
      request = pending;
      message();
      lookupState(true);
      try {
        const result = await saveHandle(input.value, pending.signal, password.input.value);
        if (request !== pending) return;
        request = null;
        refresh();
        edit.focus();
        window.showToast?.(
          result.handle === TEMP_HANDLE || result.handleLookup?.handle === TEMP_HANDLE
            ? '비상 임시 인증 완료'
            : `플레이어 ${result.player}님 확인됨`,
          'ok',
          undefined,
          '플레이어 확인'
        );
      } catch (error) {
        if (request === pending) {
          password.input.value = '';
          message(error.message || '닉네임 조회에 실패했습니다.', true);
        }
      } finally {
        if (request === pending) {
          request = null;
          const mode = inputMode;
          lookupState();
          if (!password.field.hidden) password.input.focus();
          if (mode !== inputMode) message();
        }
      }
    });
    refresh();
    return {
      refresh,
      sync() {
        if (restrictionFor(getProfile())) {
          refresh();
          return;
        }
        if (request) {
          onChange();
          return;
        }
        if (editing && shownKey === profileKey(getProfile())) {
          lookupState();
          message();
          onChange();
          return;
        }
        refresh();
      },
      get editing() {
        return editing;
      },
      dispose() {
        request?.abort();
        request = null;
        observer.disconnect();
        lookupState();
      },
      message,
    };
  }

  /* 이벤트 연결 및 공통 인터페이스 */
  let lastActive = Date.now();
  const markActive = () => {
    const idle = Date.now() - lastActive >= 600000;
    lastActive = Date.now();
    if (idle && !document.hidden) void refreshAuthStatus(true);
  };
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((type) =>
    window.addEventListener(type, markActive, { capture: true, passive: true })
  );
  window.setInterval(() => {
    if (
      !document.hidden &&
      Date.now() - lastActive < 600000 &&
      (playerProfile() ||
        gate?.isConnected ||
        Array.from(document.querySelectorAll('[data-player-editor-root]')).some((root) => root.getClientRects().length))
    )
      void refreshAuthStatus(true);
  }, 60000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    lastActive = Date.now();
    if (playerProfile()) void refreshAuthStatus(true);
  });
  window.addEventListener('storage', (event) => {
    if (event.key === null || [OWNER_KEY, LOOKUP_KEY, PLAYER_KEY].includes(event.key)) {
      restrictions.delete(TEMP_HANDLE);
      notifyProfile();
      void refreshAuthStatus(true);
    }
  });
  /* 입장 인증·이용 제한 화면: 인증 전·제한 중에는 사이트 전체를 차단 */
  const DAY_MS = 86400000,
    KST = {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    };
  const GATE_CSS = `
#nexusGate{position:fixed;inset:0;z-index:1000000;display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto;background:#000;color:#f5f5f5;font:13px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI","Apple SD Gothic Neo","Noto Sans KR",sans-serif;-webkit-font-smoothing:antialiased;text-align:center}
#nexusGate[data-mode=blocked],#nexusGate[data-mode=rejected]{background:radial-gradient(ellipse 70% 55% at 50% 38%,rgba(227,148,155,.07),transparent 70%),#000}
#nexusGate *{box-sizing:border-box}
#nexusGate .ng-card{width:100%;max-width:398px;margin:auto;padding:30px 30px 20px;border:1px solid #383838;border-radius:16px;background:#0c0c0c;box-shadow:none}
#nexusGate .ng-card.ng-block{border-color:#3a1d1d;background:linear-gradient(180deg,#151010,#0c0a0a)}
#nexusGate .ng-brand{display:flex;flex-direction:column;align-items:center;gap:6px;margin-bottom:22px}
#nexusGate .ng-brand img{width:64px;height:64px;border-radius:14px;box-shadow:0 0 0 1px #343434}
#nexusGate h2{margin:0;font-size:24px;font-weight:700;color:#f5f5f5;letter-spacing:-.2px}
#nexusGate .ng-brand p{margin:0;color:#b5b5b5;font-size:14px}
#nexusGate .ng-welcome{font-size:16px;font-weight:700;color:#fff;line-height:1.35}
#nexusGate[data-mode=auth] .ng-card{animation:ngEnter .28s ease-out both}
#nexusGate[data-mode=auth] .ng-brand img{animation:ngLogo .36s ease-out both}
#nexusGate[data-mode=auth] .ng-welcome{animation:ngEnter .32s ease-out both}
@keyframes ngEnter{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}
@keyframes ngLogo{from{opacity:0;transform:scale(.94)}to{opacity:1;transform:scale(1)}}
#nexusGate .ng-label{display:block;margin:0 0 7px;text-align:left;font-size:14px;color:#d0d0d0}
#nexusGate .ng-field{display:flex;align-items:stretch;height:48px;border:1px solid #4b4b4b;border-radius:9px;background:#151515;overflow:hidden}
#nexusGate .ng-field:focus-within{border-color:#eeeeee;box-shadow:0 0 0 3px rgba(255,255,255,.12)}
#nexusGate .ng-field[data-error]{border-color:#8a4b52;box-shadow:0 0 0 3px rgba(227,148,155,.10)}
#nexusGate .ng-prefix{display:flex;align-items:center;padding:0 10px;border-right:1px solid #4b4b4b;color:#bcbcbc;font:600 14px/1 ui-monospace,Menlo,monospace}
#nexusGate .ng-prefix[hidden]{display:none}
#nexusGate .ng-field input{flex:1;min-width:0;padding:0 10px;border:0;outline:0;background:transparent;color:#f5f5f5;font:600 16px/1 ui-monospace,Menlo,monospace;letter-spacing:.5px}
#nexusGate .ng-field input::placeholder{color:#a1a1a1;font:14px/1 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;letter-spacing:0}
#nexusGate .ng-field input:disabled{opacity:.6}
#nexusGate .nx-creator-password:not([hidden]){margin-top:8px;}
#nexusGate .nx-creator-password input{height:46px;font-size:16px;border-radius:9px;padding-inline:14px;}
#nexusGate .ng-btn{display:flex;align-items:center;justify-content:center;gap:7px;width:100%;height:46px;margin-top:12px;border:0;border-radius:9px;background:#ededed;color:#141414;font:700 15px/1 var(--font-sans,sans-serif);cursor:pointer}
#nexusGate .ng-review{margin:16px 0 0;display:grid;gap:6px;min-width:0}
#nexusGate .ng-review textarea{width:100%;resize:vertical;min-height:92px;box-sizing:border-box;padding:10px 12px;background:#161719;color:#f1f3f4;border:1px solid #43464e;border-radius:9px;font-family:inherit;font-size:16px;line-height:1.5}
#nexusGate .ng-review small{font-size:12px;color:#acb6c5}
#nexusGate .ng-review textarea+small{text-align:right}
#nexusGate .ng-review .ng-denied{color:#ffc375;font-size:13px;margin:0}
#nexusGate .ng-review p:empty{display:none}
#nexusGate .ng-review .ng-actions{display:flex;gap:8px}
#nexusGate .ng-review .ng-btn{margin-top:5px}
#nexusGate .ng-btn:disabled{opacity:.45;cursor:default}
#nexusGate .ng-btn.ng-ghost{background:transparent;border:1px solid #4b4b4b;color:#eeeeee;font-weight:600}
#nexusGate .ng-btn:focus-visible{outline:2px solid #eeeeee;outline-offset:2px}
#nexusGate .ng-spin{width:14px;height:14px;border:2px solid rgba(20,20,20,.25);border-top-color:#141414;border-radius:50%;animation:ngSpin .8s linear infinite}
@keyframes ngSpin{to{transform:rotate(360deg)}}
#nexusGate .ng-hint{margin:12px 0 0;color:#b5b5b5;font-size:13px;line-height:1.55;text-align:center;word-break:keep-all;white-space:pre-line}
#nexusGate .ng-msg{display:flex;gap:8px;align-items:flex-start;margin:10px 0 0;padding:9px 11px;border-radius:8px;font-size:13px;line-height:1.5;text-align:left}
#nexusGate .ng-msg[hidden]{display:none}
#nexusGate .ng-msg::before{content:'!';font-weight:700;flex:none}
#nexusGate .ng-msg.ng-err{background:rgba(227,148,155,.08);border:1px solid rgba(227,148,155,.25);color:#f0b9be}
#nexusGate .ng-msg.ng-warn{margin:0 0 14px;background:rgba(233,185,110,.08);border:1px solid rgba(233,185,110,.28);color:#f2cf98}
#nexusGate .ng-player{display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid rgba(159,201,180,.3);border-radius:10px;background:rgba(159,201,180,.06);text-align:left}
#nexusGate .ng-player i{width:9px;height:9px;border-radius:50%;background:#9fc9b4;flex:none}
#nexusGate .ng-player b{display:block;font-size:17px;color:#f5f5f5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#nexusGate .ng-player span{font:12px ui-monospace,Menlo,monospace;color:#b5b5b5}
#nexusGate .ng-icon{width:52px;height:52px;margin:0 auto 14px;border-radius:50%;display:grid;place-items:center;background:rgba(227,148,155,.1);border:1px solid rgba(227,148,155,.3);color:#e3949b;font-size:24px;font-weight:700}
#nexusGate .ng-block h2{font-size:19px;color:#ff9a9a;margin-bottom:6px}
#nexusGate .ng-sub{margin:0 0 16px;color:#d0d0d0;font-size:13px}
#nexusGate .ng-who{margin:0 0 16px;color:#d0d0d0;font-size:13px;overflow-wrap:anywhere}
#nexusGate .ng-rows{border:1px solid #2a1c1c;border-radius:10px;overflow:hidden;text-align:left}
#nexusGate .ng-rows div{display:flex;justify-content:space-between;gap:12px;padding:10px 14px;font-size:13px}
#nexusGate .ng-rows div+div{border-top:1px solid #2a1c1c}
#nexusGate .ng-rows span{color:#b5b5b5;flex:none}
#nexusGate .ng-rows b{min-width:0;font-weight:600;text-align:right;overflow-wrap:anywhere}
#nexusGate .ng-rows .ng-reason{display:grid;grid-template-columns:minmax(0,1fr);gap:6px}
#nexusGate[data-mode=blocked][tabindex="-1"]:focus{outline:none}
#nexusGate .ng-reason b{word-break:keep-all;white-space:pre-wrap;text-align:left;line-height:1.6;font-size:13px}
#nexusGate .ng-rows b[data-permanent]{color:#ff9a9a}
#nexusGate .ng-note{margin:14px 0 0;color:#b5b5b5;font-size:13px;line-height:1.55}
#nexusGate .ng-foot{margin:20px 0 0;padding-top:14px;border-top:1px solid #2b2b2b;color:#a1a1a1;font-size:12px}
#nexusGate .ng-block .ng-foot{border-color:#2a1c1c}
@media(max-width:420px){#nexusGate{padding:10px}#nexusGate .ng-card{padding:20px 16px 16px}}
@media(prefers-reduced-motion:reduce){#nexusGate :is(.ng-spin,.ng-card,.ng-brand img,.ng-welcome){animation:none!important}}
:is(.gh-right,#buildDirectBody) .nx-player-chip{position:relative;width:auto;flex:0 0 auto;gap:7px;padding:0 10px 0 11px;font:600 12px var(--font-sans,sans-serif);white-space:nowrap}
:is(.gh-right,#buildDirectBody) .nx-player-chip[hidden]{display:none!important}
.nx-player-chip .nx-chip-dot{width:8px;height:8px;border-radius:50%;background:#9fc9b4;box-shadow:0 0 0 3px rgba(159,201,180,.16);flex:none}
.nx-player-chip[data-state=temp] .nx-chip-dot{background:#e9b96e;box-shadow:0 0 0 3px rgba(233,185,110,.16)}
.nx-player-chip[data-state=reauth] .nx-chip-dot{background:#e3949b;box-shadow:0 0 0 3px rgba(227,148,155,.16)}
.nx-player-chip .nx-chip-name{max-width:120px;overflow:hidden;text-overflow:ellipsis}
:is(.gh-right,#buildDirectBody) .nx-player-chip>svg{pointer-events:none}
:is(.gh-right,#buildDirectBody) .nx-player-chip>svg.nx-chip-chev{width:12px;height:12px;opacity:.7}
:is(.gh-right,#buildDirectBody) .nx-player-chip>svg.nx-chip-person{display:none;width:18px;height:18px}
@media(max-width:767px){:is(.gh-right,#buildDirectBody) .nx-player-chip{flex-basis:32px;width:32px;padding:0;gap:0}.nx-player-chip :is(.nx-chip-name,.nx-chip-chev){display:none}:is(.gh-right,#buildDirectBody) .nx-player-chip>svg.nx-chip-person{display:block}.nx-player-chip .nx-chip-dot{position:absolute;top:5px;right:5px;width:7px;height:7px;box-shadow:0 0 0 2px #000}}
.nx-player-pop{position:fixed;z-index:9000;box-sizing:border-box;width:min(340px,calc(100vw - 20px));padding:16px;border:1px solid #414141;border-radius:10px;background:#0e0e0e;box-shadow:0 8px 24px rgba(0,0,0,.5);color:#f5f5f5;text-align:left}
.nx-player-pop[hidden]{display:none}
.nx-player-pop::before{content:'';position:absolute;top:-6px;right:var(--nx-arrow,20px);width:10px;height:10px;transform:rotate(45deg);background:#0e0e0e;border-left:1px solid #414141;border-top:1px solid #414141}
.nx-player-pop-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:14px}
.nx-player-pop-head b{font-size:16px;font-weight:700;color:#fff}
.nx-player-pop-pill[data-state=ok]{display:flex;color:#8ce0b7}
.nx-player-pop-pill svg{width:22px;height:22px}
.nx-player-pop-pill:not([data-state=ok]){font-size:12px;padding:2px 8px;border-radius:999px;color:#bfe0cf;background:rgba(159,201,180,.1);border:1px solid rgba(159,201,180,.3)}
.nx-player-pop-pill[data-state=temp]{color:#f2cf98;background:rgba(233,185,110,.08);border-color:rgba(233,185,110,.3)}
.nx-player-pop-pill[data-state=reauth]{color:#f0b9be;background:rgba(227,148,155,.08);border-color:rgba(227,148,155,.3)}
.nx-player-pop [data-player-editor-root] [data-player-editor]:not([hidden]){display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:stretch}
.nx-player-pop [data-player-editor-root] [data-player-editor] .player-input-group{display:contents}
.nx-player-pop [data-player-editor-root] [data-player-editor] .player-input-group>input[data-player-handle]{grid-column:1/-1;width:100%;padding:8px 10px;border:1px solid #414141;border-radius:7px;background:#141414;color:#f5f5f5;font-size:16px}
.nx-player-pop [data-player-editor-root] [data-player-editor] :is(.player-input-group>button[data-player-lookup],button[data-player-cancel]){box-sizing:border-box;min-width:0;inline-size:100%;height:42px;margin:0;padding:0 6px;border:1px solid #4a4a4a;border-radius:7px;background:#222222;color:#f0f0f0;white-space:nowrap}
.nx-player-pop [data-player-editor-root] [data-player-editor]:not(:has([data-player-cancel]:not([hidden]))) .player-input-group>button[data-player-lookup]{grid-column:1/-1}
.nx-player-pop [data-player-editor-root] .player-input-group>input[data-player-handle]::placeholder{color:#bcbcbc}
.nx-player-pop [data-player-editor-root] [data-player-summary]:not([hidden]){height:auto;min-height:0;display:flex;flex-direction:column;border:0;background:transparent;align-items:center;gap:14px;padding:4px 0 0}
.nx-player-pop .nx-auth-lines{display:grid;grid-template-columns:minmax(0,100%);flex:1 1 auto;justify-items:center;align-content:center;gap:3px;min-width:0;width:100%;padding:0;text-align:center}
.nx-player-pop [data-player-editor-root] .nx-auth-lines [data-player-name]{display:block;flex:none;max-width:100%;padding:0;font-size:18px;line-height:1.4;font-weight:700;color:#fff;text-shadow:0 0 4px rgba(255,255,255,.15)}
.nx-player-pop [data-player-editor-root] .nx-auth-lines [data-player-suffix]{display:block;flex:none;max-width:100%;padding:0;border-left:0;border-bottom:0;width:100%;text-align:center}
.nx-player-pop [data-player-editor-root] .nx-auth-lines [data-player-suffix]>strong{font:500 14px/1.4 ui-monospace,Menlo,monospace;color:#bcbcbc;white-space:nowrap}
.nx-player-pop .nx-auth-actions{flex:0 0 auto;display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:4px;width:100%}
.nx-player-pop [data-player-editor-root] [data-player-summary] .nx-auth-actions button{width:100%;min-height:40px;height:auto;flex:none;padding:6px 3px;border:1px solid #4a4a4a;border-radius:6px;background:#222222;color:#f0f0f0;font:600 14px/1.25 var(--font-sans,sans-serif);white-space:nowrap;cursor:pointer}
.nx-player-pop [data-player-summary] .nx-auth-actions #adminOpen{background:#303030;color:#ffffff;border-color:#686868}
.nx-player-pop [data-player-summary] .nx-auth-actions button:hover:not(:disabled){filter:brightness(1.2)}
.nx-player-pop [data-player-summary] .nx-auth-actions button:focus-visible{outline:2px solid #f0f0f0;outline-offset:1px}
@media(max-width:767px){.nx-player-pop{width:min(300px,calc(100vw - 20px));padding:10px}.nx-player-pop-head{margin-bottom:8px}}

.nx-creator-password{display:flex;align-items:stretch;gap:6px;width:100%;min-width:0;box-sizing:border-box;grid-column:1/-1;flex:0 0 100%;order:2}
.nx-creator-password[hidden]{display:none!important}
.nx-creator-password input{flex:1;min-width:0;width:100%;box-sizing:border-box;min-height:36px;padding:8px 10px;border:1px solid #4b4b4b;border-radius:6px;background:#151515;color:#f5f5f5;font:inherit}
`;
  function kstTime(value) {
    return new Date(value).toLocaleString('ko-KR', KST);
  }
  function addMonths(start, amount) {
    const end = new Date(start),
      day = end.getUTCDate();
    end.setUTCDate(1);
    end.setUTCMonth(end.getUTCMonth() + amount);
    end.setUTCDate(Math.min(day, new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate()));
    return +end;
  }
  function restrictionPeriod(restriction) {
    if (restriction.endsAt === null) return '영구';
    if (!Number.isSafeInteger(restriction.createdAt) || !Number.isSafeInteger(restriction.endsAt)) return '';
    for (let months = 1; months <= 120; months++) {
      const end = addMonths(restriction.createdAt, months);
      if (end === restriction.endsAt) return months % 12 === 0 ? months / 12 + '년' : months + '개월';
      if (end > restriction.endsAt) break;
    }
    const days = Math.round((restriction.endsAt - restriction.createdAt) / DAY_MS);
    return days > 0 ? days + '일' : '';
  }
  let gate = null,
    gateKey = '',
    gateTimer = 0,
    gateRequest = null,
    gateEntered = null,
    gateRejected = null,
    gateEnterTimer = 0,
    gateObserver = null,
    gateCreatorRecovery = false;
  function gateStyle() {
    if (!document.getElementById('nexusGateStyle')) {
      const style = document.createElement('style');
      style.id = 'nexusGateStyle';
      style.textContent = GATE_CSS;
      document.head.append(style);
    }
  }
  // Only resume a previous creator login challenged by the API for this exact profile.
  function creatorRecoveryAvailable() {
    const lookup = storedLookup();
    return !!creatorChallengeKey && lookup?.creator === true && creatorChallengeKey === lookupKey(owner(), lookup);
  }
  function gateMode() {
    const profile = playerProfile();
    if (gateCreatorRecovery && !creatorRecoveryAvailable()) gateCreatorRecovery = false;
    if (gateCreatorRecovery) return 'auth';
    if (ipBlock || restrictionFor(profile)) return 'blocked';
    if (gateRejected) return 'rejected';
    if (gateEntered) return 'done';
    return localProfileUsable(profile) ? '' : 'auth';
  }
  function gateInputMode() {
    return gateCreatorRecovery
      ? 'handle'
      : authState?.emergency
        ? 'emergency'
        : authState?.state === 'down'
          ? 'down'
          : 'handle';
  }
  function element(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.filter((child) => child != null));
    return node;
  }
  function gateBrand(sub, welcome = false) {
    return element(
      'div',
      { className: 'ng-brand' },
      element('img', {
        src: window.nexusAssetUrl('./asset/brand/icon/android-chrome-192.png'),
        alt: '',
        width: 64,
        height: 64,
      }),
      element('h2', { id: 'nexusGateTitle', textContent: '개복디 넥서스' }),
      welcome ? element('div', { className: 'ng-welcome', textContent: '어서 오세요!' }) : null,
      element('p', { textContent: sub })
    );
  }
  function gateFoot() {
    return element('p', {
      className: 'ng-foot',
      textContent: 'by VAERON · ' + window.APP_VERSION.replace(/^(?:GH|CF)-/, ''),
    });
  }
  function gateAuthCard() {
    const mode = gateInputMode(),
      profile = playerProfile(),
      emergency = mode === 'emergency',
      recovery = gateCreatorRecovery;
    const warn = element('p', {
      className: 'ng-msg ng-warn',
      hidden: mode === 'handle' && profile?.handle !== TEMP_HANDLE,
      textContent: emergency
        ? 'Blizzard 인증 서비스 장애 중입니다. 관리자에게 받은 비상 인증키로 입장할 수 있습니다.'
        : mode === 'down'
          ? 'Blizzard 인증 서비스 장애 중입니다. 복구되거나 관리자가 비상 인증을 열 때까지 기다려 주세요.'
          : '비상 인증이 종료되었습니다. 핸들로 다시 인증해 주세요.',
    });
    const input = element('input', {
      id: 'nexusGateInput',
      autocomplete: 'off',
      spellcheck: false,
      type: emergency ? 'password' : 'text',
      inputMode: emergency ? 'text' : 'numeric',
      maxLength: emergency ? 128 : 15,
      placeholder: emergency ? '비상 인증키 입력' : mode === 'down' ? '인증 서비스 장애' : '숫자 6~8자리',
      disabled: mode === 'down',
    });
    const field = element(
        'div',
        { className: 'ng-field' },
        element('span', { className: 'ng-prefix', textContent: HANDLE_PREFIX, hidden: emergency }),
        input
      ),
      password = creatorPasswordField();
    if (!emergency && profile && !localProfileUsable(profile) && profile.handle !== TEMP_HANDLE) {
      challengedHandle = profile.handle;
      input.value = profile.handle.slice(HANDLE_PREFIX.length);
    }
    const error = element('p', { className: 'ng-msg ng-err', hidden: true });
    error.setAttribute('role', 'alert');
    const label = emergency ? '비상 인증하고 입장' : '인증하고 입장';
    const button = element('button', { type: 'submit', className: 'ng-btn', textContent: label, disabled: true });
    const hint = element('p', {
      className: 'ng-hint',
      textContent: emergency
        ? '비상 인증은 장애가 끝나면 종료되며, 그 뒤에는 핸들로 다시 인증해야 합니다.'
        : '배틀넷 핸들의 마지막 6~8자리를 입력하세요.\n이 브라우저에서는 다음부터 바로 입장합니다.',
    });
    const form = element(
      'form',
      { className: 'ng-card', noValidate: true },
      gateBrand('플레이어 인증 후 입장해 주세요.', true),
      warn,
      element('label', {
        className: 'ng-label',
        htmlFor: 'nexusGateInput',
        textContent: emergency ? '비상 인증키' : '스타크래프트 II 핸들',
      }),
      field,
      password.field,
      error,
      button,
      hint,
      gateFoot()
    );
    if (recovery) {
      const cancel = element('button', { type: 'button', className: 'ng-btn ng-ghost', textContent: '취소' });
      cancel.addEventListener('click', () => {
        gateRequest?.abort();
        gateRequest = null;
        gateCreatorRecovery = false;
        renderGate();
      });
      button.after(cancel);
    }
    const showError = (text) => {
      error.textContent = text || '';
      error.hidden = !text;
      field.toggleAttribute('data-error', !!text);
    };
    const valid = () => (recovery ? HANDLE_SUFFIX.test(input.value.trim()) : validInput(input.value));
    const passwordState = () => {
      const needed = recovery || creatorInputRequired(input.value);
      password.field.hidden = !needed;
      password.input.disabled = !!gateRequest;
      if (!needed) password.input.value = '';
      button.disabled = !!gateRequest || !valid() || (needed && !password.input.value);
    };
    input.addEventListener('input', () => {
      if (!emergency) input.value = input.value.trim().replace(/^3-S2-1-/i, '');
      showError('');
      passwordState();
    });
    password.input.addEventListener('input', () => {
      showError('');
      passwordState();
    });
    passwordState();
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (gateRequest || button.disabled || !valid()) return;
      const pending = new AbortController(),
        entered = input.value.trim();
      gateRequest = pending;
      showError('');
      input.disabled = true;
      passwordState();
      button.replaceChildren(element('span', { className: 'ng-spin' }), '인증 중…');
      try {
        let result;
        if (recovery) {
          const token = owner(true),
            data = await requestHandleLookup(
              HANDLE_PREFIX + entered,
              token,
              pending.signal,
              undefined,
              password.input.value
            );
          pending.signal.throwIfAborted();
          if (!data.creator || owner() !== token) throw Error('관리자 인증을 확인하지 못했습니다.');
          result = storeLookup(data);
        } else result = await savePlayerHandle(entered, pending.signal, password.input.value);
        if (gateRequest !== pending) return;
        gateRequest = null;
        gateCreatorRecovery = false;
        gateRejected = null;
        gateEntered = result.handle === TEMP_HANDLE ? { player: result.player, handle: result.handle } : null;
        renderGate();
      } catch (error) {
        if (gateRequest !== pending) return;
        gateRequest = null;
        if (error.code === 'ip_restricted' && ipBlock && !recovery) {
          renderGate();
          return;
        }
        if (!recovery && error.status === 403 && error.code === 'upload_restricted') {
          gateRejected = { handle: emergency ? '' : HANDLE_PREFIX + entered.replace(/^3-S2-1-/i, '') };
          renderGate();
          return;
        }
        if (gateKey !== gateCurrentKey()) {
          renderGate();
          return;
        }
        input.disabled = gateInputMode() === 'down';
        button.replaceChildren(label);
        password.input.value = '';
        passwordState();
        showError(error.message || '인증에 실패했습니다. 다시 시도해 주세요.');
        (password.field.hidden ? input : password.input).focus();
      }
    });
    return form;
  }
  function gateDoneCard() {
    const { player, handle } = gateEntered,
      temporary = handle === TEMP_HANDLE;
    const enter = element('button', { type: 'button', className: 'ng-btn', textContent: '입장하기' });
    enter.addEventListener('click', enterSite);
    return element(
      'div',
      { className: 'ng-card' },
      gateBrand('인증되었습니다'),
      element(
        'div',
        { className: 'ng-player' },
        element('i'),
        element(
          'div',
          {},
          element('b', { textContent: player }),
          element('span', { textContent: temporary ? '비상 임시 인증' : handle })
        )
      ),
      enter,
      element('p', { className: 'ng-hint', textContent: '잠시 후 자동으로 입장합니다.', style: 'text-align:center' }),
      gateFoot()
    );
  }
  let consoleTicket = null;
  function takeConsoleGrant() {
    const grant = consoleTicket;
    consoleTicket = null;
    return grant && grant.until > Date.now() && grant.owner === owner() ? grant.key : undefined;
  }
  function reviewPanel(review) {
    const box = element('section', { className: 'ng-review' });
    box.setAttribute('aria-live', 'polite');
    if (review.submittedAt) {
      box.append(element('button', { type: 'button', className: 'ng-btn', disabled: true, textContent: '관리자 검토 중' }));
      return box;
    }
    if (review.rejectedAt)
      box.append(
        element('p', { className: 'ng-denied', textContent: '이전 해제 요청이 반려되었습니다.' }),
        element('small', { textContent: kstTime(review.rejectedAt) })
      );
    const open = element('button', {
      type: 'button',
      className: 'ng-btn',
      textContent: review.rejectedAt ? '해제 요청 다시 작성' : '해제 요청',
    });
    box.append(open);
    open.onclick = () => {
      const input = element('textarea', { rows: 4, placeholder: '해제 요청 내용을 입력해 주세요.', autocomplete: 'off' });
      input.setAttribute('aria-label', '해제 요청 내용');
      const counter = element('small'),
        error = element('p', { className: 'ng-denied', role: 'alert' }),
        cancel = element('button', { type: 'button', className: 'ng-btn ng-ghost', textContent: '취소' }),
        send = element('button', { type: 'button', className: 'ng-btn', textContent: '요청 보내기' });
      const text = () => input.value.normalize('NFC');
      function update() {
        const n = Array.from(text()).length;
        counter.textContent = n + ' / 100';
        counter.className = n > 100 ? 'ng-denied' : '';
        send.disabled = !text().trim() || n > 100 || input.disabled;
      }
      input.oninput = update;
      update();
      cancel.onclick = () => {
        box.replaceWith(reviewPanel(review));
      };
      send.onclick = async () => {
        if (send.disabled) return;
        const saved = storedLookup(),
          token = owner(true);
        const identity = {
          handle: saved?.handle,
          player: saved?.player,
          proof: saved?.proof,
          checkedAt: saved?.proofCheckedAt,
        };
        input.disabled = send.disabled = cancel.disabled = true;
        send.textContent = '전송 중…';
        error.textContent = '';
        try {
          const res = await fetch(API_URL + '/review', {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
            cache: 'no-store',
            signal: AbortSignal.timeout(9000),
            body: JSON.stringify({
              banId: review.banId,
              identity: review.banId ? undefined : identity,
              restrictionId: review.restrictionId,
              revision: review.revision,
              text: text(),
            }),
          });
          const data = await res.json();
          if (!res.ok || !data?.ok) {
            error.textContent = data?.error || '요청을 보내지 못했습니다.';
            return;
          }
          const record = restrictionFor();
          if (ipBlock?.review === review && owner() === token) {
            applyIpBlock({ ...ipBlock, review: { ...review, submittedAt: data.submittedAt } });
            notifyProfile();
          } else if (record?.review === review && owner() === token) {
            applyRestriction(identity.handle, { ...record, review: { ...review, submittedAt: data.submittedAt } });
            notifyProfile();
          }
        } catch {
          error.textContent = '연결을 확인한 뒤 다시 시도해 주세요.';
        } finally {
          input.disabled = cancel.disabled = false;
          send.textContent = '요청 보내기';
          update();
          void refreshAuthStatus(true);
        }
      };
      box.replaceChildren(input, counter, error, element('div', { className: 'ng-actions' }, cancel, send));
      input.focus();
    };
    return box;
  }
  // Poll only while a review is visible. Background tabs catch up on return.
  const visibleReview = () => restrictionFor()?.review || ipBlock?.review;
  function checkReview() {
    if (!document.hidden && visibleReview()) void refreshAuthStatus(true);
  }
  document.addEventListener('visibilitychange', checkReview);
  window.addEventListener('pageshow', checkReview);
  window.addEventListener('online', checkReview);
  setInterval(() => {
    if (visibleReview()?.submittedAt) checkReview();
  }, 5000);
  setInterval(() => {
    if (!visibleReview()?.submittedAt) checkReview();
  }, 30000);
  function gateBlockedCard() {
    const profile = playerProfile(),
      personal = restrictionFor(profile),
      restriction = personal?.review ? personal : ipBlock || personal,
      review = restriction?.review,
      rows = element('div', { className: 'ng-rows' }),
      detailed = restriction.endsAt !== undefined,
      auto = !!restriction.auto;
    const row = (name, value, permanent) => {
      const b = element('b', { textContent: value });
      if (permanent) b.dataset.permanent = '';
      rows.append(element('div', {}, element('span', { textContent: name }), b));
    };
    if (detailed) {
      row('제한 사유', restriction.reason || '입력 없음');
      rows.lastElementChild.className = 'ng-reason';
      const period = review?.temporary
        ? '임시'
        : restriction.endsAt === null && (auto || restriction === ipBlock)
          ? '무기한'
          : restrictionPeriod(restriction);
      if (period) row('정지 기간', period, restriction.endsAt === null);
      row('만료일', restriction.endsAt === null ? '없음' : kstTime(restriction.endsAt));
    }
    const who = auto
      ? element('p', { className: 'ng-sub', textContent: '부정 행위가 감지되어 서비스 이용이 제한되었습니다.' })
      : profile
        ? element('p', {
            className: 'ng-who',
            textContent: profile.handle === TEMP_HANDLE ? profile.player : profile.player + ' · ' + profile.handle,
          })
        : null;
    let retry = null;
    if (creatorRecoveryAvailable()) {
      retry = element('button', { type: 'button', className: 'ng-btn ng-ghost', textContent: '관리자 재인증' });
      retry.addEventListener('click', () => {
        gateCreatorRecovery = creatorRecoveryAvailable();
        renderGate();
      });
    }
    return element(
      'div',
      { className: 'ng-card ng-block' },
      element('div', { className: 'ng-icon', textContent: '!' }),
      element('h2', {
        id: 'nexusGateTitle',
        textContent: review?.temporary ? '임시 이용제한' : '서비스 이용이 제한되었습니다',
      }),
      who,
      detailed ? rows : null,
      review ? reviewPanel(review) : null,
      retry,
      gateFoot()
    );
  }
  function gateRejectedCard() {
    const retry = element('button', { type: 'button', className: 'ng-btn ng-ghost', textContent: '다시 인증' });
    retry.addEventListener('click', () => {
      gateRejected = null;
      renderGate();
    });
    return element(
      'div',
      { className: 'ng-card ng-block' },
      element('div', { className: 'ng-icon', textContent: '!' }),
      element('h2', { id: 'nexusGateTitle', textContent: '이용이 제한된 핸들입니다' }),
      gateRejected.handle ? element('p', { className: 'ng-who', textContent: gateRejected.handle }) : null,
      element('p', {
        className: 'ng-note',
        style: 'margin-top:0',
        textContent: '이 핸들은 현재 서비스 이용이 제한되어 입장할 수 없습니다.',
      }),
      retry,
      gateFoot()
    );
  }
  function gateCurrentKey() {
    const mode = gateMode(),
      profile = playerProfile();
    return (
      mode +
      '|' +
      (mode === 'auth'
        ? gateInputMode() + '|' + gateCreatorRecovery + '|' + (profile?.handle === TEMP_HANDLE)
        : mode === 'blocked'
          ? JSON.stringify([creatorRecoveryAvailable(), profile?.player, profile?.handle, ipBlock, restrictionFor(profile)])
          : '')
    );
  }
  function lockPage(locked) {
    document.documentElement.style.overflow = locked ? 'hidden' : '';
    for (const node of document.body.children) node.inert = locked && node !== gate && node.id !== 'toastRoot';
    if (locked && !gateObserver) {
      gateObserver = new MutationObserver((records) => {
        for (const record of records)
          for (const node of record.addedNodes)
            if (node.nodeType === 1 && node !== gate && node.id !== 'toastRoot') node.inert = true;
      });
      gateObserver.observe(document.body, { childList: true });
    }
    if (!locked && gateObserver) {
      gateObserver.disconnect();
      gateObserver = null;
    }
  }
  function enterSite() {
    clearTimeout(gateEnterTimer);
    gateEntered = null;
    renderGate();
  }
  function renderGate() {
    const mode = gateMode(),
      profile = playerProfile(),
      personal = restrictionFor(profile),
      restriction = personal?.review ? personal : ipBlock || personal;
    clearTimeout(gateTimer);
    if (restriction && Number.isSafeInteger(restriction.endsAt))
      gateTimer = setTimeout(
        async () => {
          await refreshAuthStatus(true);
          if (gate?.isConnected && gateMode() === 'blocked') renderGate();
        },
        Math.min(Math.max(restriction.endsAt - Date.now() + 1000, 5000), 2147483647)
      );
    if (!mode && !gateRequest) {
      if (gate) {
        gateRequest?.abort();
        gateRequest = null;
        gate.remove();
        gate = null;
        gateKey = '';
        lockPage(false);
      }
      renderChip();
      return;
    }
    if (gateRequest && mode !== 'blocked') return;
    const key = gateCurrentKey();
    if (gate?.isConnected && key === gateKey) {
      renderChip();
      return;
    }
    gateRequest?.abort();
    gateRequest = null;
    gateStyle();
    if (!gate) {
      gate = element('div', { id: 'nexusGate' });
      gate.setAttribute('role', 'dialog');
      gate.setAttribute('aria-modal', 'true');
      gate.setAttribute('aria-labelledby', 'nexusGateTitle');
    }
    const previous = gate.querySelector('#nexusGateInput'),
      keepValue = mode === 'auth' && gateKey.split('|')[1] === gateInputMode() && previous ? previous.value : '';
    gate.dataset.mode = mode;
    gateKey = key;
    gate.replaceChildren(
      mode === 'auth'
        ? gateAuthCard()
        : mode === 'done'
          ? gateDoneCard()
          : mode === 'blocked'
            ? gateBlockedCard()
            : gateRejectedCard()
    );
    if (!gate.isConnected) document.body.append(gate);
    lockPage(true);
    closePlayerPop();
    renderChip();
    const input = gate.querySelector('#nexusGateInput');
    if (input) {
      if (keepValue) {
        input.value = keepValue;
        input.dispatchEvent(new Event('input'));
      }
      if (!input.disabled) input.focus();
    } else if (mode === 'blocked' && !gate.querySelector('button')) {
      gate.tabIndex = -1;
      gate.focus({ preventScroll: true });
    } else gate.querySelector('button')?.focus();
    clearTimeout(gateEnterTimer);
    if (mode === 'done') gateEnterTimer = setTimeout(enterSite, 1200);
  }

  /* 상단 플레이어 칩: 기존 인증 칸(bindProfileEditor)을 작은 창에 연결 */
  let chip = null,
    playerPop = null,
    playerPopEditor = null;
  function chipState(profile = playerProfile()) {
    if (!profile || restrictionFor(profile)) return '';
    if (profile.handle !== TEMP_HANDLE) return 'ok';
    return localProfileUsable(profile) ? 'temp' : 'reauth';
  }
  function svg(className, body) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    node.setAttribute('class', className);
    node.setAttribute('viewBox', '0 0 24 24');
    node.setAttribute('fill', 'none');
    node.setAttribute('stroke', 'currentColor');
    node.setAttribute('stroke-width', className === 'nx-chip-chev' ? '2' : '1.7');
    node.setAttribute('stroke-linecap', 'round');
    node.setAttribute('aria-hidden', 'true');
    node.innerHTML = body;
    return node;
  }
  function mountChip() {
    if (chip?.isConnected) return chip;
    const standalone = window.NEXUS_WINDOW_MODE === 'builder',
      anchor = standalone
        ? document.getElementById(window.DPS_STANDALONE_VIEW === 'utility' ? 'traitExpansionToggle' : 'dpsCompareOpen')
        : document.getElementById('btnGlobalFeedback');
    const right = standalone ? anchor?.parentElement : document.querySelector('#globalHeader .gh-right');
    if (!right) return null;
    gateStyle();
    chip = element(
      'button',
      {
        type: 'button',
        className: (standalone ? 'ui-toolbar-btn' : 'gh-tool-btn') + ' nx-player-chip',
        id: 'btnGlobalPlayer',
        hidden: true,
      },
      svg('nx-chip-person', '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c1.2-3.6 4-5.4 7-5.4s5.8 1.8 7 5.4"/>'),
      element('span', { className: 'nx-chip-dot' }),
      element('span', { className: 'nx-chip-name' }),
      svg('nx-chip-chev', '<path d="M6 9l6 6 6-6"/>')
    );
    chip.setAttribute('aria-haspopup', 'dialog');
    chip.setAttribute('aria-expanded', 'false');
    right.insertBefore(chip, anchor?.parentElement === right ? anchor : right.firstChild);
    chip.addEventListener('click', () => (playerPop && !playerPop.hidden ? closePlayerPop() : openPlayerPop()));
    return chip;
  }
  function renderChip() {
    if (!mountChip()) return;
    const profile = playerProfile(),
      state = chipState(profile);
    chip.hidden = !state;
    chip.dataset.state = state;
    const label = state === 'temp' ? '임시 인증' : state === 'reauth' ? '재인증 필요' : profile?.player || '';
    chip.querySelector('.nx-chip-name').textContent = label;
    chip.setAttribute('aria-label', '플레이어 인증: ' + label);
    chip.title = state === 'ok' ? profile.player + ' · ' + profile.handle : label;
    if (!state) closePlayerPop();
    if (playerPop) {
      const pill = playerPop.querySelector('.nx-player-pop-pill');
      if (pill.dataset.state !== state) {
        pill.dataset.state = state;
        pill.title = state === 'ok' ? '인증됨' : state === 'temp' ? '임시 인증' : state === 'reauth' ? '재인증 필요' : '';
        pill.setAttribute('aria-label', pill.title);
        pill.replaceChildren(
          state === 'ok'
            ? svg(
                'nx-verified',
                '<path stroke-linejoin="round" d="M12 2 21 6v6c0 5-5 8-9 10-4-2-9-5-9-10V6z"/><path stroke-linejoin="round" d="m8 12 2.6 2.6L16 9"/>'
              )
            : pill.title
        );
      }
    }
  }
  function buildPlayerPop() {
    playerPop = element('div', { className: 'nx-player-pop', id: 'nexusPlayerPop', hidden: true });
    playerPop.setAttribute('role', 'dialog');
    playerPop.setAttribute('aria-label', '플레이어 인증');
    playerPop.innerHTML =
      '<div class="nx-player-pop-head"><b>플레이어 인증</b><span class="nx-player-pop-pill" role="img"></span></div><section class="gh-feedback-identity" data-player-editor-root><div class="gh-feedback-lookup" data-player-summary hidden><div class="nx-auth-lines"><strong data-player-name></strong><small data-player-suffix></small></div><div class="nx-auth-actions"><button type="button" data-player-edit>인증 변경</button></div></div><div class="gh-feedback-lookup" data-player-editor><div class="player-input-group"><input data-player-handle inputmode="numeric" autocomplete="off" maxlength="15" aria-label="핸들 고유번호 뒷자리" placeholder="핸들 뒷자리 6~8자리"><button type="button" data-player-lookup>인증</button></div><button type="button" data-player-cancel hidden>취소</button></div><p data-player-status role="status" aria-live="polite" hidden></p></section>';
    document.body.append(playerPop);
    playerPopEditor = bindProfileEditor(playerPop.querySelector('[data-player-editor-root]'), placePlayerPop);
    document.addEventListener(
      'pointerdown',
      (event) => {
        if (playerPop && !playerPop.hidden && !playerPop.contains(event.target) && !chip?.contains(event.target))
          closePlayerPop();
      },
      true
    );
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && playerPop && !playerPop.hidden) {
        closePlayerPop();
        chip?.focus();
      }
    });
    window.addEventListener('resize', placePlayerPop);
    renderChip();
  }
  function placePlayerPop() {
    if (!playerPop || playerPop.hidden || !chip) return;
    const actions = playerPop.querySelector('.nx-auth-actions'),
      admin = actions.querySelector('#adminOpen');
    if (canOpenAdmin() && !playerPop.querySelector('[data-player-summary]').hidden) {
      if (!admin) {
        const button = element('button', { type: 'button', id: 'adminOpen', textContent: 'ADMIN' });
        button.setAttribute('aria-haspopup', 'dialog');
        button.setAttribute('aria-controls', 'adminDialog');
        button.addEventListener('click', () => {
          if (canOpenAdmin()) {
            closePlayerPop();
            window.NexusAdmin?.open();
          }
        });
        actions.append(button);
      }
    } else admin?.remove();
    const r = chip.getBoundingClientRect(),
      width = playerPop.offsetWidth,
      right = Math.max(10, Math.min(innerWidth - r.right, innerWidth - width - 10));
    playerPop.style.top = Math.round(r.bottom + 10) + 'px';
    playerPop.style.right = Math.round(right) + 'px';
    playerPop.style.setProperty(
      '--nx-arrow',
      Math.round(Math.max(12, Math.min(width - 22, innerWidth - right - r.right + r.width / 2 - 5))) + 'px'
    );
  }
  function openPlayerPop() {
    if (!chip || chip.hidden || gate) return;
    if (!playerPop) buildPlayerPop();
    playerPop.hidden = false;
    chip.setAttribute('aria-expanded', 'true');
    playerPopEditor.refresh();
    placePlayerPop();
    void refreshAuthStatus(true).then(placePlayerPop);
  }
  function closePlayerPop() {
    if (!playerPop || playerPop.hidden) return;
    playerPop.hidden = true;
    const password = playerPop.querySelector('.nx-creator-password input');
    if (password) password.value = '';
    chip?.setAttribute('aria-expanded', 'false');
  }
  window.addEventListener('nexus-player-change', () => {
    renderGate();
    if (playerPop && !playerPop.hidden) playerPopEditor.sync();
  });
  if (document.body) renderGate();
  else document.addEventListener('DOMContentLoaded', renderGate, { once: true });
  window.NexusPlayer = Object.freeze({
    API_URL,
    OWNER_KEY,
    PLAYER_KEY,
    LOOKUP_KEY,
    HANDLE_PREFIX,
    HANDLE_SUFFIX,
    OWNER_TOKEN_PATTERN,
    owner,
    validLookup,
    nicknameHistory,
    storedLookup,
    requestHandleLookup,
    requestEnteredHandle,
    playerProfile,
    localProfileUsable,
    profileUsable,
    restrictionFor,
    restrictionMessage,
    restrictionResponse,
    ipRestriction,
    authStatus,
    refreshAuthStatus,
    canOpenAdmin,
    takeConsoleGrant,
    TEMP_HANDLE,
    confirmPlayerHandle,
    savePlayerHandle,
    confirmedLookup,
    lookupProofUsable,
    ensureLookup,
    notifyProfile,
    bindProfileEditor,
  });
  void refreshAuthStatus();
})();
