/* ── 01 · 설정·공통 상태 ── */
const DPS_CONFIG = {
  storage: {
    version: window.DPS_BUILD_VERSION || 'dev',
    scope: 'browser_local',
    key: 'gbd_dps_calculator:personal_state',
    fontKey: 'nexusFontScaleV2',
    clientKey: 'gbd_dps_calculator:client_id',
    traitPresetKey: 'gbd_dps_calculator:trait_presets',
    traitPresetStatusKey: 'gbd_dps_calculator:trait_preset_status',
  },

  state: {
    skipElementIds: ['ep', 'artifactDpsViewToggle'],
  },

  dpsTable: DPS_TABLE_UI_RULES,

  ui: {
    updateDelay: 16,
    confirmDelayMs: 1600,
    traitHoldInitialDelay: 320,
    traitHoldRepeatMs: 55,
    traitHoldAccelEvery: 7,
    traitHoldMaxStep: 50,
    fontScaleDefault: 1,
    fontScaleMin: 0.8,
    fontScaleMax: 2,
    fontScaleStep: 0.05,
    mobileMaxWidth: 600,
  },
};

let calculationElementOverrides = null;
let calculationControlRoot = null;
function withCalculationElementOverrides(ids, callback) {
  const previous = calculationElementOverrides;
  const next = previous ? new Map(previous) : new Map();
  (ids || []).forEach((id) => {
    const real = $(id);
    if (!real) return;
    const clone = real.cloneNode(true);
    if ('value' in real) clone.value = real.value;
    if ('checked' in real) clone.checked = real.checked;
    if ('indeterminate' in real) clone.indeterminate = real.indeterminate;
    next.set(id, clone);
  });
  calculationElementOverrides = next;
  try {
    return callback();
  } finally {
    calculationElementOverrides = previous;
  }
}
const $ = (id) => calculationElementOverrides?.get(id) || (id ? qs('#' + CSS.escape(String(id))) : null);
const qs = (selector) => (calculationControlRoot || DPS_BODY).querySelector(selector);
const qsa = (selector) => (calculationControlRoot || DPS_BODY).querySelectorAll(selector);
const BUILDER_HTML_ESCAPE_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => BUILDER_HTML_ESCAPE_MAP[char]);
}

let INV = {};
TRAITS.forEach((t) => {
  INV[t[0]] = 0;
});
function appliedTraitInvestment(row) {
  return INV[row] || 0;
}
const ENCHANT_INPUT_IDS = ['enchAD', 'enchCRI', 'enchUA', 'enchTD', 'enchSR', 'enchHR'];
const ENCHANT_INPUT_ID_SET = new Set(ENCHANT_INPUT_IDS);

/* ── 02 · 공통 UI·입력 유틸리티 ── */
function rememberAppIssue(kind, label, error) {
  window.DPS_LAST_ISSUE = { kind, label, error, time: Date.now() };
}
function alertApp(message) {
  showToast(String(message ?? ''), 'err', 5600);
}
let pendingConfirmAction = null;
function clearConfirmAction() {
  if (!pendingConfirmAction) return;
  const { timer, trigger, label, original, description } = pendingConfirmAction;
  clearTimeout(timer);
  if (trigger) {
    trigger.classList.remove('is-confirming');
    if (label) label.textContent = original;
    if (description === null) trigger.removeAttribute('aria-description');
    else trigger.setAttribute('aria-description', description);
  }
  pendingConfirmAction = null;
}
function requestConfirmAction(key, message, run, trigger = null) {
  const now = Date.now();
  const delay = DPS_CONFIG.ui.confirmDelayMs || 1600;
  if (
    pendingConfirmAction &&
    pendingConfirmAction.key === key &&
    pendingConfirmAction.trigger === trigger &&
    now < pendingConfirmAction.until
  ) {
    clearConfirmAction();
    return run();
  }
  clearConfirmAction();
  const label = trigger?.matches('.ui-reset-btn')
    ? trigger.querySelector(':scope > span > strong') || trigger.querySelector(':scope > span')
    : null;
  pendingConfirmAction = {
    key,
    trigger,
    label,
    original: label?.textContent,
    description: trigger?.getAttribute('aria-description'),
    until: now + delay,
    timer: setTimeout(clearConfirmAction, delay),
  };
  if (trigger) {
    trigger.classList.add('is-confirming');
    trigger.setAttribute('aria-description', message);
    if (label) label.textContent = trigger.id === 'traitPresetResetAllBtn' ? '재확인' : '다시 누르세요';
  }
  if (
    trigger?.closest('#traitPresetManagerOverlay') ||
    key.startsWith('restoreTraitPreset:') ||
    key.startsWith('deleteTraitPreset:') ||
    key === 'resetAllTraitPresetState'
  )
    showTraitPresetFeedback('프리셋 확인', message, 'warn', { durationMs: delay });
  return false;
}

function v(id) {
  const el = $(id);
  if (!el) return 0;
  if (id === 'round') return normalizedRoundNumber(targetRoundStoredValue());
  if (id === 'challengeTowerFloor') return normalizedTowerFloorNumber(challengeTowerFloorStoredValue());
  if (id === 'planetExplorationFloor') return normalizedPlanetExplorationFloorNumber(planetExplorationFloorStoredValue());
  if (id === 'penance') return effectivePenanceValue();
  if (id === 'pbless') return effectivePowerBlessValue();
  const raw = String(el.value ?? '')
    .replace(/,/g, '')
    .trim();
  if (id === 'skillRound') return normalizedSkillRoundNumber(raw);
  return +raw || 0;
}
function vs(id) {
  const el = $(id);
  return el ? el.value : '';
}
function normalizeXpInput() {
  const el = $('xp');
  if (!el) return 1;
  const current = v('xp');
  const n = Math.max(1, current);
  if (current !== n) el.value = String(n.toLocaleString('ko-KR'));
  return n;
}
function setElementProp(id, prop, value) {
  const el = $(id);
  const next = value == null ? '' : String(value);
  if (el && el[prop] !== next) el[prop] = next;
}
function setHTMLIfChanged(el, html) {
  if (el && el._renderHTML !== html) {
    el.innerHTML = html;
    el._renderHTML = html;
  }
}
function setText(id, val) {
  setElementProp(id, 'textContent', val);
}
function setValue(id, val) {
  setElementProp(id, 'value', String(val));
}
function setSelectOptions(select, options) {
  if (!select) return;
  select.innerHTML = '';
  options.forEach(({ value, label, selected = false }) => {
    const option = document.createElement('option');
    option.value = String(value);
    option.textContent = String(label ?? value);
    option.selected = !!selected;
    select.appendChild(option);
  });
}
function syncSelectOptionsBySignature(select, signature, options, signatureKey = 'optionSignature') {
  if (!select) return;
  if (select.dataset[signatureKey] !== signature) {
    setSelectOptions(select, options);
    select.dataset[signatureKey] = signature;
  }
}
function normalizedUnsignedDigits(value, fallback = '0') {
  const digits = String(value ?? '')
    .replace(/[^0-9]/g, '')
    .replace(/^0+(?=\d)/, '');
  return digits || fallback;
}
function clampedIntegerString(value, min, max, fallback = 0) {
  const digits = normalizedUnsignedDigits(value, '');
  const number = digits ? Number(digits) : fallback;
  const finite = Number.isFinite(number) ? Math.round(number) : fallback;
  return String(Math.max(min, Math.min(max, finite)));
}
function setClassState(el, classNames, active) {
  if (!el) return;
  const names = Array.isArray(classNames) ? classNames : [classNames];
  names.forEach((name) => el.classList.toggle(name, !!active));
}
function setTogglePressed(el, active, options = {}) {
  if (!el) return;
  setClassState(el, options.classes || ['active', 'is-active'], active);
  el.setAttribute(options.attribute || 'aria-pressed', active ? 'true' : 'false');
  if (options.activeText || options.inactiveText)
    el.textContent = active ? options.activeText || '' : options.inactiveText || '';
}
function setTextMap(map) {
  Object.entries(map).forEach(([id, value]) => setText(id, value));
}

const RUNE_CHOICE_TARGETS = [
  ['ap', 'rAP'],
  ['ua', 'rUA'],
  ['td', 'rTD'],
  ['harmony', 'rHarmony'],
];
const SPEC_BOARD_PIERCE_VALUES = Object.freeze([0, 10, 15, 20, 25, 30, 35, 40]);
const SPEC_BOARD_PIERCE_VALUE_SET = new Set(SPEC_BOARD_PIERCE_VALUES.map(String));
function normalizeSpecBoardPierceValue(value) {
  const raw = String(value ?? '')
    .replace(/,/g, '')
    .trim();
  return SPEC_BOARD_PIERCE_VALUE_SET.has(raw) ? raw : '0';
}
function specBoardPierceValue() {
  return Number(normalizeSpecBoardPierceValue(vs('specBoardPierce'))) || 0;
}

/* ── 03 · 입력·화면 동기화 ── */
const ADDITIONAL_STAT_FIELDS = Object.freeze([
  ['addAD', 'ad'],
  ['addAS', 'as'],
  ['addCD', 'cd'],
  ['addCRI', 'cri'],
  ['addAP', 'ap'],
  ['addTD', 'td'],
  ['addUA', 'ua'],
]);
const ADDITIONAL_RUNE_NUMERIC_FIELDS = Object.freeze([
  'ad',
  'as',
  'cd',
  'cri',
  'modAD',
  'modAS',
  'modCD',
  'modCRI',
  'specialValue',
]);
const ADDITIONAL_RUNE_AWAKEN_BONUS = Object.freeze({ '없음': 0, a: 2, b: 5, c: 9, d: 14, e: 20, f: 30, g: 40 });
function emptyAdditionalRune() {
  return {
    registered: false,
    ad: '',
    as: '',
    cd: '',
    cri: '',
    modAD: '0',
    modAS: '0',
    modCD: '0',
    modCRI: '0',
    specialType: 'none',
    specialValue: '',
    reinf: '0',
    asc: '없음',
  };
}
function normalizeAdditionalRuneNumber(value, allowNegative = false) {
  const raw = String(value ?? '')
    .replace(/,/g, '')
    .trim();
  const prefix = allowNegative ? (raw.startsWith('-') ? '-' : raw.startsWith('+') ? '+' : '') : '';
  const digits = raw.replace(/\D/g, '');
  if (!digits) return allowNegative ? '0' : '';
  const numeric = Number(prefix + digits);
  const clamped = allowNegative ? Math.max(-10, Math.min(10, numeric)) : numeric;
  return String(clamped);
}
function normalizeAdditionalRune(value) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const rune = emptyAdditionalRune();
  rune.registered = source.registered === true;
  ADDITIONAL_RUNE_NUMERIC_FIELDS.forEach((key) => {
    if (key.startsWith('mod') && (source[key] === undefined || source[key] === '')) return;
    rune[key] = normalizeAdditionalRuneNumber(source[key], key.startsWith('mod'));
  });
  rune.specialType = normalizeRuneChoiceType(source.specialType ?? 'none');
  rune.reinf = String(Math.min(15, Math.max(0, Number(normalizeAdditionalRuneNumber(source.reinf)) || 0)));
  rune.asc = Object.hasOwn(ADDITIONAL_RUNE_AWAKEN_BONUS, source.asc) ? source.asc : '없음';
  return rune;
}
function parseAdditionalRuneSlots(value) {
  let parsed = value;
  if (typeof value === 'string') {
    try {
      parsed = JSON.parse(value);
    } catch {
      parsed = [];
    }
  }
  const source = Array.isArray(parsed) ? parsed : [];
  return Array.from({ length: 10 }, (_, index) => normalizeAdditionalRune(source[index]));
}
function normalizeAdditionalRuneSlotsValue(value) {
  return JSON.stringify(parseAdditionalRuneSlots(value));
}
function mainAdditionalRune() {
  const rune = emptyAdditionalRune();
  rune.registered = true;
  for (const [field, id] of Object.entries({
    ad: 'rAD',
    as: 'rAS',
    cd: 'rCD',
    cri: 'rCRI',
    modAD: 'rModAD',
    modAS: 'rModAS',
    modCD: 'rModCD',
    modCRI: 'rModCRI',
  }))
    rune[field] = String(v(id));
  rune.specialType = normalizeRuneChoiceType(vs('runeChoiceType'));
  rune.specialValue = String(v('runeChoiceValue'));
  rune.reinf = String(Math.max(0, Math.min(15, v('rReinf'))));
  rune.asc = Object.hasOwn(ADDITIONAL_RUNE_AWAKEN_BONUS, vs('rAsc')) ? vs('rAsc') : '없음';
  return rune;
}
function additionalRuneSlotsWithMain() {
  const slots = parseAdditionalRuneSlots($('additionalRuneSlots')?.value);
  slots[0] = mainAdditionalRune();
  return slots;
}
function additionalRuneAverage() {
  const slots = additionalRuneSlotsWithMain();
  const totals = { ad: 0, as: 0, cd: 0, cri: 0, ap: 0, td: 0, ua: 0 };
  const round = (value) => (value < 0 ? -Math.floor(-value + 0.5) : Math.floor(value + 0.5));
  slots.forEach((rune) => {
    if (!rune.registered) return;
    const n = (key) => Number(rune[key]) || 0;
    const bonus = Number(rune.reinf) || 0;
    const mod = (key) => n('mod' + key);
    totals.ad += round((n('ad') + bonus + mod('AD')) / 3) + (ADDITIONAL_RUNE_AWAKEN_BONUS[rune.asc] || 0);
    totals.as += round((n('as') + bonus + mod('AS')) / 3);
    totals.cd += round((n('cd') + Math.max(0, bonus - 10) + mod('CD')) / 3);
    totals.cri += round((n('cri') + bonus + mod('CRI')) / 3);
    const special = round(n('specialValue') / 3);
    if (rune.specialType === 'ap') totals.ap += special;
    if (rune.specialType === 'td' || rune.specialType === 'harmony') totals.td += special;
    if (rune.specialType === 'ua' || rune.specialType === 'harmony') totals.ua += special;
  });
  return Object.fromEntries(
    Object.entries(totals).map(([key, total]) => [key, key === 'cri' ? round(total / 10) : Number((total / 10).toFixed(1))])
  );
}
function syncAdditionalAverage() {
  const average = additionalRuneAverage();
  ADDITIONAL_STAT_FIELDS.forEach(([id, key]) => {
    const input = $(id);
    if (input) input.value = String(id === 'addAD' ? Math.round(average[key]) : average[key]);
  });
}
function syncMainRuneGrade() {
  const type = normalizeRuneChoiceType(vs('runeChoiceType'));
  const value = $('runeChoiceValue');
  if (value) value.disabled = type === 'none';
  const grade = runeGradeKey(type, v('rCD'));
  const name = $('runeGradeName');
  if (name) {
    name.dataset.runeGrade = grade;
    name.textContent = RUNE_GRADE_NAMES[grade];
  }
}
function additionalRuneCardHtml(rune, index) {
  const grade = runeGradeKey(rune.specialType, rune.cd);
  const fieldNames = {
    ad: '공격력',
    as: '공격속도',
    cd: '크리 데미지',
    cri: '크리 확률',
    modAD: '공격력 개조',
    modAS: '공격속도 개조',
    modCD: '크리 데미지 개조',
    modCRI: '크리 확률 개조',
    specialValue: '특수 스탯 수치',
  };
  const readonly = index === 0;
  const input = (key, mod = false) =>
    `<input data-additional-rune-index="${index}" data-additional-rune-field="${key}" type="text" inputmode="${mod ? 'decimal' : 'numeric'}" aria-label="룬 ${index + 1} ${fieldNames[key]}" value="${escapeHtml(mod && Number(rune[key]) === 0 ? '' : rune[key])}" ${readonly ? 'disabled' : ''}>`;
  const statLine = (label, base, mod) =>
    `<div class="additional-rune-stat-line"><label>${label}</label>${input(base)}${input(mod, true)}</div>`;
  const option = (value, label, selected) =>
    `<option value="${escapeHtml(value)}" ${value === selected ? 'selected' : ''}>${escapeHtml(label)}</option>`;
  const kinds = [
    ['none', '선택 안 함'],
    ['ap', '마법공격력'],
    ['ua', '유닛 가속'],
    ['td', '총 데미지'],
    ['harmony', '총 데미지 + 유닛 가속'],
  ];
  const awakening = ['없음', 'a', 'b', 'c', 'd', 'e', 'f', 'g'];
  return `<article class="additional-rune-card" data-additional-rune-card="${index}" data-rune-grade="${grade}">
    <header class="additional-rune-card-title"><strong>룬 ${index + 1}</strong><span data-additional-rune-grade>${RUNE_GRADE_NAMES[grade]}</span>${readonly ? '<span class="additional-rune-main-label">메인룬</span>' : `<button type="button" class="additional-rune-reset ui-reset-btn" data-additional-rune-reset="${index}" aria-label="룬 ${index + 1} 초기화" title="룬 ${index + 1} 초기화" ${!rune.registered ? 'disabled' : ''}><svg class="ui-command-glyph" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><use href="#dpsUiResetGlyph"/></svg><span>초기화</span></button>`}</header>
    <div class="additional-rune-stat-heading"><span aria-hidden="true"></span><span>기본 스탯</span><span>개조 스탯</span></div>
    ${statLine('공격력', 'ad', 'modAD')}
    <div class="additional-rune-stat-line"><select data-additional-rune-index="${index}" data-additional-rune-field="specialType" aria-label="룬 ${index + 1} 특수 스탯" ${readonly ? 'disabled' : ''}>${kinds.map(([key, label]) => option(key, label, rune.specialType)).join('')}</select><span class="additional-rune-special-value">${input('specialValue')}</span><i aria-hidden="true"></i></div>
    ${statLine('공격속도', 'as', 'modAS')}
    ${statLine('크리 데미지', 'cd', 'modCD')}
    ${statLine('크리 확률', 'cri', 'modCRI')}
    <div class="additional-rune-stat-line additional-rune-bottom-row"><label>룬 강화수</label><select data-additional-rune-index="${index}" data-additional-rune-field="reinf" aria-label="룬 ${index + 1} 강화수" ${readonly ? 'disabled' : ''}>${(readonly ? [Number(rune.reinf)] : Array.from({ length: 16 }, (_, n) => n)).map((n) => option(String(n), n === 0 ? '선택 안 함' : String(n), rune.reinf)).join('')}</select><span class="additional-rune-empty" aria-hidden="true"></span></div>
    <div class="additional-rune-stat-line additional-rune-bottom-row"><label>룬 각성</label><select data-additional-rune-index="${index}" data-additional-rune-field="asc" aria-label="룬 ${index + 1} 각성" ${readonly ? 'disabled' : ''}>${awakening.map((key) => option(key, key === '없음' ? '선택 안 함' : key, rune.asc)).join('')}</select><span class="additional-rune-empty" aria-hidden="true"></span></div>
  </article>`;
}
function renderAdditionalRuneGrid() {
  const grid = $('additionalRuneGrid');
  if (!grid) return;
  const scroll = grid.parentElement,
    left = scroll.scrollLeft;
  const slots = additionalRuneSlotsWithMain();
  grid.innerHTML = slots.map(additionalRuneCardHtml).join('');
  slots.forEach((rune, index) => syncAdditionalRuneCard(index, rune));
  scroll.scrollLeft = left;
  syncAdditionalRunePage();
}
function syncAdditionalRunePage() {
  const grid = $('additionalRuneGrid'),
    scroll = grid.parentElement;
  const pageSize = Number(getComputedStyle(grid).getPropertyValue('--additional-page-size'));
  if (!pageSize || !scroll.clientWidth || !grid.children[pageSize]) return null;
  const count = grid.children.length / pageSize;
  const stride = grid.children[pageSize].getBoundingClientRect().left - grid.firstElementChild.getBoundingClientRect().left;
  const index = Math.max(0, Math.min(count - 1, Math.round(scroll.scrollLeft / stride)));
  $('additionalRunePage').textContent = `${index + 1} / ${count}`;
  const nav = $('additionalRunePage').closest('.additional-rune-pagination');
  nav.querySelector('[data-additional-step="-1"]').disabled = index === 0;
  nav.querySelector('[data-additional-step="1"]').disabled = index === count - 1;
  nav.querySelectorAll('[data-additional-page]').forEach((button) => {
    const page = Number(button.dataset.additionalPage),
      first = page * pageSize + 1;
    button.hidden = page >= count;
    if (!button.hidden)
      button.setAttribute('aria-label', pageSize === 1 ? `룬 ${first}번` : `룬 ${first}~${first + pageSize - 1}번`);
    if (page === index) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  });
  return { index, count, stride };
}
function syncAdditionalRuneCard(index, rune) {
  const card = qs(`[data-additional-rune-card="${index}"]`);
  if (!card) return;
  const grade = runeGradeKey(rune.specialType, rune.cd);
  card.dataset.runeGrade = grade;
  const label = card.querySelector('[data-additional-rune-grade]');
  if (label) label.textContent = RUNE_GRADE_NAMES[grade];
  const special = card.querySelector('[data-additional-rune-field="specialValue"]');
  if (special) special.disabled = index === 0 || rune.specialType === 'none';
  card
    .querySelectorAll(
      '[data-additional-rune-field="specialType"], [data-additional-rune-field="reinf"], [data-additional-rune-field="asc"]'
    )
    .forEach((el) => {
      el.disabled = index === 0;
    });
  const reset = card.querySelector('[data-additional-rune-reset]');
  if (reset) reset.disabled = !rune.registered;
}
function closeAdditionalRuneModal() {
  const modal = $('additionalRuneModal');
  if (pendingConfirmAction?.key === 'resetAllAdditionalRunes') clearConfirmAction();
  if (modal) modal.hidden = true;
  DPS_BODY.classList.remove('additional-rune-open');
  $('additionalRuneOpen')?.focus();
}
function openAdditionalRuneModal() {
  renderAdditionalRuneGrid();
  const modal = $('additionalRuneModal');
  if (modal) modal.hidden = false;
  DPS_BODY.classList.add('additional-rune-open');
  $('additionalRuneGrid').parentElement.scrollLeft = 0;
  syncAdditionalRunePage();
  modal?.querySelector('.additional-rune-done')?.focus({ preventScroll: true });
}
function bindAdditionalRuneEvents() {
  DPS_BODY.addEventListener('click', (event) => {
    if (event.target.closest?.('#additionalRuneOpen')) {
      openAdditionalRuneModal();
      return;
    }
    if (event.target.closest?.('[data-additional-close]')) {
      closeAdditionalRuneModal();
      return;
    }
    const resetAll = event.target.closest?.('[data-additional-reset-all]');
    if (resetAll) {
      if (resetAll.disabled || isStorageLocked()) return;
      requestConfirmAction(
        'resetAllAdditionalRunes',
        '한 번 더 누르면 메인 룬 포함 10칸 전체 초기화',
        () => {
          if (isStorageLocked()) return;
          for (const id of [
            'rAD',
            'rAS',
            'rCD',
            'rCRI',
            'rModAD',
            'rModAS',
            'rModCD',
            'rModCRI',
            'runeChoiceValue',
            'rReinf',
          ])
            setValue(id, 0);
          setValue('runeChoiceType', 'none');
          setValue('rAsc', '없음');
          $('additionalRuneSlots').value = JSON.stringify(parseAdditionalRuneSlots([]));
          syncRuneChoice();
          renderAdditionalRuneGrid();
          commitAppUpdate({ recalculate: 'now' });
        },
        resetAll
      );
      return;
    }
    const reset = event.target.closest?.('[data-additional-rune-reset]');
    if (reset) {
      const index = Number(reset.dataset.additionalRuneReset);
      if (reset.disabled || isStorageLocked() || !Number.isInteger(index) || index < 1 || index >= 10) return;
      const slots = parseAdditionalRuneSlots($('additionalRuneSlots')?.value);
      slots[index] = emptyAdditionalRune();
      $('additionalRuneSlots').value = JSON.stringify(slots);
      renderAdditionalRuneGrid();
      commitAppUpdate();
    }
  });
  const handleRuneChange = (event) => {
    const field = event.target?.dataset?.additionalRuneField;
    const index = Number(event.target?.dataset?.additionalRuneIndex);
    if (!field || !Number.isInteger(index) || index < 1 || index >= 10 || event.target.disabled || isStorageLocked()) return;
    if (event.type === 'input' && event.isComposing) return;
    const slots = parseAdditionalRuneSlots($('additionalRuneSlots')?.value);
    const rune = slots[index];
    const numeric = ADDITIONAL_RUNE_NUMERIC_FIELDS.includes(field);
    const isMod = field.startsWith('mod');
    const raw = event.target.value;
    const value = numeric ? normalizeAdditionalRuneNumber(raw, isMod) : raw;
    const typingSign = isMod && event.type === 'input' && (raw === '-' || raw === '+');
    const visible = isMod && value === '0' ? '' : value;
    if (numeric && !typingSign && raw !== visible) event.target.value = visible;
    if (isMod && value === '0' && !rune.registered) return;
    if (rune[field] === value && rune.registered) return;
    rune[field] = value;
    rune.registered = true;
    $('additionalRuneSlots').value = JSON.stringify(slots);
    syncAdditionalRuneCard(index, rune);
    commitAppUpdate();
  };
  const grid = $('additionalRuneGrid'),
    scroll = grid.parentElement;
  scroll.addEventListener('scroll', syncAdditionalRunePage, { passive: true });
  $('additionalRunePage')
    .closest('.additional-rune-pagination')
    .addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      const page = syncAdditionalRunePage();
      if (!page) return;
      const index = button.hasAttribute('data-additional-page')
        ? Number(button.dataset.additionalPage)
        : page.index + Number(button.dataset.additionalStep);
      scroll.scrollTo({ left: Math.max(0, Math.min(page.count - 1, index)) * page.stride, behavior: 'instant' });
      syncAdditionalRunePage();
    });
  window.addEventListener('resize', syncAdditionalRunePage);
  grid.addEventListener('input', handleRuneChange);
  grid.addEventListener('change', handleRuneChange);
}
function syncRuneChoice() {
  const type = normalizeRuneChoiceType(vs('runeChoiceType'));
  const value = v('runeChoiceValue');
  RUNE_CHOICE_TARGETS.forEach(([kind, id]) => setValue(id, kind === type ? value : 0));
  syncMainRuneGrade();
}
function hydrateRuneChoiceFromHidden() {
  const typeEl = $('runeChoiceType');
  const valueEl = $('runeChoiceValue');
  if (!typeEl || !valueEl) return;
  const selected = RUNE_CHOICE_TARGETS.find(([, id]) => v(id) !== 0);
  typeEl.value = selected ? selected[0] : 'none';
  valueEl.value = String(selected ? v(selected[1]) : 0);
  syncRuneChoice();
}
function syncMonthlyRuneLimits() {
  ['aprRune', 'sepRune'].forEach((prefix) => {
    const normal = $(prefix + 'Normal');
    const plus = $(prefix + 'Plus');
    if (!normal || !plus) return;
    const limit = Math.max(0, Math.min(6, Number(normal.value) || 0));
    if (Number(plus.value) > limit) plus.value = String(limit);
    [...plus.options].forEach((option) => {
      const disabled = Number(option.value) > limit;
      if (option.disabled !== disabled) option.disabled = disabled;
    });
  });
}
function syncBuffChoiceButtons() {
  qsa('.buff-choice-item').forEach((item) => {
    const input = item.querySelector('input[type="checkbox"]');
    setTogglePressed(item, !!input?.checked, { classes: 'is-active' });
  });
}
function syncDonationBuffControl() {
  const select = $('donationBuffType');
  if (!select) return;
  const value = activeDonationBuffType();
  if (select.value !== value) select.value = value;
  const common = $('sharedDonation');
  if (common) {
    for (const button of common.children) button.setAttribute('aria-pressed', button.value === value);
    $('sharedDonationName').textContent = value === 'none' ? '나눔 혜택 미적용중' : select.selectedOptions[0].textContent;
  }
}
const originalDifficultyOptions = [];
let lastValidDifficultyByMode = new Map();
function syncDifficultyOptions({ restoreAll = false } = {}) {
  const el = $('diff');
  if (!el) return;
  if (!originalDifficultyOptions.length) {
    originalDifficultyOptions.push(...[...el.options].map((option) => ({ value: option.value, label: option.textContent })));
  }
  const monthlyPlanetDifficulty = currentPlanetExplorationDifficulty();
  const availableOptions = originalDifficultyOptions.map((option) =>
    isPlanetExplorationDifficulty(option.value) ? { ...option, value: monthlyPlanetDifficulty } : option
  );
  const coop = isCoopMode();
  const artifact = !restoreAll && isArtifactDpsViewEnabled();
  const honor = !restoreAll && honorModeEnabled();
  const key = `${coop ? 'coop' : 'solo'}:${artifact ? 'artifact' : 'normal'}:${honor ? 'honor' : 'open'}`;
  const options = availableOptions.filter(
    (option) =>
      restoreAll ||
      ((!coop || isCoopAllowedDifficulty(option.value)) &&
        (!artifact || !artifactDpsUnavailableDifficulty(option.value)) &&
        (!honor || HONOR_DIFFICULTIES.has(option.value)))
  );
  const current = isPlanetExplorationDifficulty(el.value) ? monthlyPlanetDifficulty : el.value;
  syncSelectOptionsBySignature(
    el,
    `${restoreAll ? 'all' : key}:${monthlyPlanetDifficulty}`,
    options,
    'difficultyOptionSignature'
  );
  const allowed = new Set(options.map((option) => option.value));
  const next = allowed.has(current)
    ? current
    : allowed.has(lastValidDifficultyByMode.get(key))
      ? lastValidDifficultyByMode.get(key)
      : honor
        ? 'The Final'
        : 'Hall Of Fame';
  el.value = next;
  if (!restoreAll) lastValidDifficultyByMode.set(key, next);
}
function penanceOptionLabel(value, honor = false) {
  return honor
    ? `${['B', 'A', 'S', 'X', 'XD'][HONOR_PENANCE_LEVELS.indexOf(Number(value))]} · ${value} 고행`
    : value > 0
      ? `${value} 고행`
      : '선택 안 함';
}
function syncPenanceOptions() {
  const el = $('penance');
  if (!el) return;
  const diff = vs('diff');
  const ignored = shouldIgnorePenanceForDifficulty(diff);
  const max = ignored ? 0 : diff === 'Abyss road' ? DPS_CONFIG.dpsTable.abyssRoadPenanceMax : currentPenanceMax();
  let current = normalizePenanceValue(el.value || el.dataset.penanceValue || '0', max);
  const honor = $('honorMode');
  const supported = honorModeSupported();
  if (honor && !supported) honor.value = 'OFF';
  const active = honorModeEnabled();
  if (active && !HONOR_PENANCE_LEVELS.includes(Number(current))) current = '0';
  const signature = `${max}:${active ? 'honor' : 'normal'}`;
  if (el.dataset.penanceMax !== signature) {
    const levels = active
      ? HONOR_PENANCE_LEVELS.filter((value) => value <= max)
      : Array.from({ length: max + 1 }, (_, value) => value);
    syncSelectOptionsBySignature(
      el,
      signature,
      levels.map((value) => ({ value, label: penanceOptionLabel(value, active) })),
      'penanceMax'
    );
  }
  el.value = current;
  el.dataset.penanceValue = current;
  const row = $('honorModeToggle')?.closest('[data-basic-row="honor-mode"]');
  if (row) row.hidden = false;
  syncOnOffSwitch($('honorModeToggle'), { active, disabled: !supported, label: '명예 모드' });
  el.disabled = ignored;
}
function powerBlessOptionLabel(value) {
  return Number(value) > 0 ? String(value) : '선택 안 함';
}
function syncPowerBlessOptions() {
  const el = $('pbless');
  if (!el) return;
  const current = normalizePowerBlessRawValue(el.value);
  syncSelectOptionsBySignature(
    el,
    `pbless:${POWER_BLESS_ALL_OPTIONS.join(',')}`,
    POWER_BLESS_ALL_OPTIONS.map((value) => ({ value, label: powerBlessOptionLabel(value) }))
  );
  el.value = current;
}
function syncModeChoiceButtons() {
  const coop = normalizeOnOffValue($('coopMode')?.value, 'OFF') === 'ON';
  const bank = normalizeSpBankApplyValue($('spBankApply')?.value);
  qsa('[data-mode-choice]').forEach((button) => {
    const group = button.dataset.modeChoice;
    const selected = group === 'battle' ? button.dataset.value === (coop ? 'coop' : 'solo') : button.dataset.value === bank;
    button.setAttribute('aria-pressed', selected ? 'true' : 'false');
    button.classList.toggle('is-selected', selected);
  });
}
function syncBattleMode(sourceId = '', options = {}) {
  const solo = $('soloMode'),
    coop = $('coopMode');
  if (!solo || !coop) return;
  const normalizedCoop = normalizeOnOffValue(coop.value, 'OFF');
  syncSelectOptionsBySignature(coop, 'coop-mode-toggle', [
    { value: 'OFF', label: 'OFF' },
    { value: 'ON', label: 'ON' },
  ]);
  coop.value = normalizedCoop;
  const sourceValue =
    sourceId === 'soloMode' ? normalizeOnOffValue(solo.value, 'ON') : normalizeOnOffValue(coop.value, 'OFF');
  const coopOn = sourceId === 'soloMode' ? sourceValue !== 'ON' : sourceValue === 'ON';
  solo.value = coopOn ? 'OFF' : 'ON';
  coop.value = coopOn ? 'ON' : 'OFF';
  syncDifficultyOptions();
  syncPenanceOptions();
  syncTeamSelect({
    restorePersonal: !!sourceId && !coopOn,
    preserveCurrent: !sourceId,
    defaultCoop: !!options.defaultCoop && coopOn,
  });
  syncModeChoiceButtons();
}
function syncTeamButtons() {
  const selected = vs('team');
  const available = new Set([...($('team')?.options || [])].map((option) => option.value));
  qsa('[data-team-count]').forEach((button) => {
    const active = button.dataset.teamCount === selected;
    button.disabled = !available.has(button.dataset.teamCount);
    button.classList.toggle('is-selected', active);
    button.setAttribute('aria-pressed', String(active));
  });
}
function syncTeamSelect(options = {}) {
  const el = $('team');
  if (!el) return;
  const row = el.closest?.('[data-basic-row="team"]');
  const coopActive = isCoopActive();
  const locked = !coopActive && SOLO_START_LOCK_DIFFICULTIES.has(difficultyName());
  const current = normalizeTeamCountValue(el.value);
  const optionValues = coopActive ? [2, 3] : locked ? [1] : [1, 2, 3];
  if (locked && current !== '1') el.dataset.personalTeamValue = current;
  syncSelectOptionsBySignature(
    el,
    `team:${coopActive ? 'coop' : locked ? 'locked' : 'solo'}:${optionValues.join(',')}`,
    optionValues.map((value) => ({ value, label: String(value) })),
    'teamOptionSignature'
  );
  el.disabled = false;
  row?.classList.toggle('is-locked', locked);
  if (coopActive) {
    const source = options.defaultCoop
      ? '3'
      : current === '2' || current === '3'
        ? current
        : el.dataset.coopTeamValue || '3';
    const value = normalizeTeamCountValue(source, 3) === '1' ? '3' : normalizeTeamCountValue(source, 3);
    el.value = value;
    el.dataset.coopTeamValue = value;
  } else {
    const restorePersonal =
      options.restorePersonal || (current === '1' && !!el.dataset.personalTeamValue && options.preserveCurrent !== true);
    const source = locked ? '1' : restorePersonal ? el.dataset.personalTeamValue || current : current;
    const value = normalizeTeamCountValue(source, 1);
    el.value = value;
    if (!locked) el.dataset.personalTeamValue = value;
  }
  syncTeamButtons();
}
function clampEnchantInput(el) {
  let n = parseInt(String(el.value || '0').replace(/[^0-9]/g, ''), 10);
  if (!Number.isFinite(n)) n = 0;
  n = Math.max(0, Math.min(9, n));
  el.value = String(n);
  return n;
}
function syncEnchantInputs() {
  const code = ENCHANT_INPUT_IDS.map((id) => {
    const el = $(id);
    return el ? clampEnchantInput(el) : 0;
  }).join('');
  const hidden = $('enchantCode');
  if (hidden) hidden.value = code;
}
function syncEnchantCodeFromInputs(updateInputs = true) {
  const hidden = $('enchantCode');
  const hasInputs = ENCHANT_INPUT_IDS.some((id) => $(id));
  if (!hasInputs) return;
  if (updateInputs && hidden) {
    const code = String(hidden.value || '999999').padEnd(6, '0');
    ENCHANT_INPUT_IDS.forEach((id, i) => {
      const el = $(id);
      if (el) el.value = String(Math.max(0, Math.min(9, parseInt(code[i] || '0', 10) || 0)));
    });
  }
  syncEnchantInputs();
}
function formatMoneyInput(el) {
  if (!el) return;
  if (typeof SHARD_VALUE_IDS !== 'undefined' && SHARD_VALUE_IDS.has(el.id)) {
    const normalized = normalizeShardStorageValue(el.value);
    el.value = normalized.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return;
  }
  const raw = String(el.value || '').replace(/[^\d-]/g, '');
  if (raw === '' || raw === '-') {
    el.value = raw;
    return;
  }
  const neg = raw[0] === '-';
  const digits = (neg ? raw.slice(1) : raw).replace(/^0+(?=\d)/, '');
  el.value = (neg ? '-' : '') + (digits ? digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : '0');
}
function formatAllMoneyInputs() {
  qsa('.money-input').forEach(formatMoneyInput);
}

function currentArtifactDpsResult() {
  const diff = vs('diff');
  const battleMode = isCoopMode() ? 'coop' : 'solo';
  if (isTowerDifficulty()) {
    return calculateArtifactDpsPreview(TOWER_DIFFICULTY_NAME, 0, challengeTowerFloorStoredValue(), { battleMode: 'solo' });
  }
  return calculateArtifactDpsPreview(diff, v('penance'), targetRoundStoredValue(), { battleMode });
}
function renderDpsSummary(s) {
  updateDpsContextSummary();
  syncDpsBaseUnitControl();
  const artifactView = isArtifactDpsViewEnabled();
  setText('dpsMainLabel', artifactView ? '유물 DPS' : '스펙 DPS');
  if (shouldHideDpsForRound()) {
    setText('dpsVal', '—');
    renderDpsBaseUnitSummary(s, true);
    return;
  }
  const artifactResult = artifactView ? currentArtifactDpsResult() : null;
  const displayDps = artifactView ? artifactResult.dps : s.M19;
  setText('dpsVal', Number.isFinite(displayDps) ? displayDps.toFixed(2) : '—');
  renderDpsBaseUnitSummary(s, false);
}
const STAT_COMPARE_ROWS = [
  ['AD', (s) => fmt(s.displayAD, 0), (s) => fmt(s.M4, 0)],
  ['APS', (s) => fmt(s.displayAPS, 0), (s) => fmt(s.displayAPS, 0)],
  ['APU', (s) => fmt(s.displayAPU, 0), (s) => fmt(s.actualAPU ?? s.displayAPU, 0)],
  ['AS', (s) => fmt(s.M7, 1), (s) => fmt(s.M7, 1)],
  ['CRI', (s) => fmt(s.M8, 1), (s) => fmt(s.M8, 1)],
  ['CD', (s) => fmt(s.displayCD, 1), (s) => fmt(s.actualCD, 2)],
  ['MC', (s) => fmt(s.M10, 0), (s) => fmt(s.M10, 0)],
  ['TD', (s) => fmt(s.rawTD, 1), (s) => fmt(s.M11, 2)],
  ['DR', (s) => fmt(s.M12, 0), (s) => fmt(s.actualM12, 0)],
  [
    'DR2P',
    () => fmt(coopPassengerDefenseReduceValue('coopPassenger2Dr'), 0),
    () => fmt(coopPassengerDefenseReduceValue('coopPassenger2Dr'), 0),
  ],
  [
    'DR3P',
    () => fmt(coopPassengerDefenseReduceValue('coopPassenger3Dr'), 0),
    () => fmt(coopPassengerDefenseReduceValue('coopPassenger3Dr'), 0),
  ],
  ['PIERCE', (s) => `${fmt(s.effectivePierce, 0)}%`, (s) => `${fmt(s.effectivePierce, 0)}%`],
  ['UA', (s) => fmt(s.displayUA, 4), (s) => fmt(s.M13, 4)],
  ['SR', (s) => fmt(s.displaySR, 2), (s) => fmt(s.actualSR ?? s.displaySR, 2)],
  ['HR', (s) => fmt(s.displayHR, 2), (s) => fmt(s.actualHR ?? s.displayHR, 2)],
  ['MD', (s) => fmt(s.M16, 0), (s) => fmt(s.M16, 0)],
  ['MP', (s) => fmt(s.M17, 0), (s) => fmt(s.M17, 0)],
  ['MCP', (s) => fmt(s.M18, 0), (s) => fmt(s.M18, 0)],
];
function dpsTargetDifficultyLabel() {
  return isPlanetExplorationDifficulty() ? planetExplorationDisplayName() : selectedControlText($('diff'));
}
function dpsBoardContextHtml(mode = getDpsContextValues().modePrimary, difficulty = dpsTargetDifficultyLabel()) {
  return `<span class="spec-board-mode" data-summary-fit><span class="summary-fit-value">${escapeHtml(mode)}</span></span><span class="spec-board-difficulty" data-summary-fit><span class="summary-fit-value">${escapeHtml(difficulty)}</span></span>`;
}
function renderRightHeroContext() {
  const { modePrimary, stageLabel, stage, round } = getDpsContextValues();
  const difficulty = dpsTargetDifficultyLabel();
  const target = $('rightHeroCompactContext');
  if (target) setHTMLIfChanged(target, dpsBoardContextHtml(modePrimary, difficulty));
  setTextMap({
    specHeroStageLabel: stageLabel,
    specHeroStage: stage,
    specHeroRound: round,
    basicGoalMode: modePrimary,
    basicGoalDifficulty: difficulty,
    basicGoalStageLabel: stageLabel,
    basicGoalStage: stage,
    basicGoalRound: round,
  });
  qsa('.basic-info-summary-context [data-summary-fit],#rightHeroCompactContext [data-summary-fit]').forEach(fitSummaryLine);
}
function renderStatSummary(s) {
  renderRightHeroContext();
  const artifactView = isArtifactDpsViewEnabled();
  const coopActive = isCoopActive();
  const teamCount =
    typeof effectiveTeamCount === 'function' ? effectiveTeamCount() : Math.max(1, Math.min(3, Number(v('team')) || 1));
  qsa('[data-coop-stat-row]').forEach((row) => {
    const player = Number(row.dataset.coopStatRow) || 0;
    row.hidden = !coopActive || player > teamCount;
  });
  STAT_COMPARE_ROWS.forEach(([key, display, actual]) => {
    const displayText = artifactView && key === 'PIERCE' ? '0%' : display(s);
    const actualText = artifactView && key === 'PIERCE' ? '0%' : actual(s);
    setText('s' + key + 'Display', displayText);
    setText('s' + key + 'Actual', actualText);
  });
}
let summaryFitMeasurements = new WeakMap();
function fitSummaryLine(box) {
  const value = box?.firstElementChild;
  const available = box?.clientWidth;
  if (!value || !available) return;
  const style = getComputedStyle(box);
  const signature = JSON.stringify([
    available,
    value.textContent,
    style.fontSize,
    style.fontFamily,
    style.fontWeight,
    style.fontStyle,
    style.fontStretch,
    style.fontVariantNumeric,
    style.letterSpacing,
    style.wordSpacing,
  ]);
  if (summaryFitMeasurements.get(value) === signature) return;
  value.style.removeProperty('font-size');
  const width = value.getBoundingClientRect().width;
  if (width > available) {
    const base = parseFloat(style.fontSize);
    value.style.fontSize = `${Math.floor(((base * Math.max(0.5, available - 0.5)) / width) * 100) / 100}px`;
  }
  summaryFitMeasurements.set(value, signature);
}
function fitSummaryLines() {
  qsa('[data-summary-fit]').forEach(fitSummaryLine);
}
function bindSummaryFit() {
  if (typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver(fitSummaryLines);
    qsa('[data-summary-fit],#statDpsSummary,#dpsBaseUnitSummary').forEach((box) => observer.observe(box));
  } else window.addEventListener('resize', fitSummaryLines, { passive: true });
  document.fonts?.addEventListener('loadingdone', () => {
    summaryFitMeasurements = new WeakMap();
    fitSummaryLines();
  });
}
function renderResourceSummary(s) {
  const totalSp = s.effectiveSP ?? effectiveSP();
  const usedSp = s.spUsedTotal ?? (s.spO || 0) + (s.spU || 0);
  const spRemain = fullNumber(totalSp - usedSp);
  const epRemain = fullNumber(v('ep') - s.epU);
  const rpRemain = fullNumber(v('rp') - s.rpU);
  const soulRemain = fullNumber(v('soul') - s.soulU);
  setTextMap({
    spTotalBasicView: fullNumber(totalSp),
    spAttackView: fullNumber(s.spO),
    spUtilityView: fullNumber(s.spU),
    spRemainBasicView: spRemain,
    epUsedBasicView: fullNumber(s.epU),
    epRemainBasicView: epRemain,
    rpUsedBasicView: fullNumber(s.rpU),
    rpRemainBasicView: rpRemain,
    soulUsedBasicView: fullNumber(s.soulU),
    soulRemainBasicView: soulRemain,
  });
  const spValue = $('basicSummarySpValue');
  if (spValue && spValue.textContent !== spRemain) {
    spValue.textContent = spRemain;
    fitSummaryLine($('basicSummarySp'));
  }
  Object.entries({
    basicSummaryEp: epRemain,
    basicSummaryRp: rpRemain,
    basicSummarySoul: soulRemain,
  }).forEach(([id, value]) => setHTMLIfChanged($(id), escapeHtml(value).replaceAll(',', ',<wbr>')));
  syncSpBankDisplay();
}
function syncControlDisplays() {
  [
    syncMonthlyRuneLimits,
    syncDonationBuffControl,
    syncBuffChoiceButtons,
    syncBattleMode,
    syncSpBankApplyControl,
    syncDifficultyTargetControls,
    syncErosionControlElements,
    syncPowerBlessOptions,
    syncSpecDpsSpeedSwitch,
    normalizeAllDpsBaseUnitQuantityInputs,
    formatAllMoneyInputs,
  ].forEach((fn) => fn());
}
function syncSpBankApplyControl() {
  const select = $('spBankApply');
  if (!select) return false;
  const state = normalizeSpBankApplyValue(select.value);
  if (select.value !== state) select.value = state;
  syncModeChoiceButtons();
  return true;
}
function syncPreCalculationViews() {
  normalizeRoundInputs();
  syncExclusiveRuneOptions();
  syncRuneChoice();
  syncAdditionalAverage();
  if (!calculationControlRoot && !$('additionalRuneModal')?.hidden) {
    const rune = mainAdditionalRune();
    const card = qs('[data-additional-rune-card="0"]');
    if (card) {
      for (const key of ADDITIONAL_RUNE_NUMERIC_FIELDS) {
        const input = card.querySelector(`[data-additional-rune-field="${key}"]`);
        const visible = key.startsWith('mod') && Number(rune[key]) === 0 ? '' : rune[key];
        if (input && input.value !== visible) input.value = visible;
      }
      for (const key of ['specialType', 'reinf', 'asc']) {
        const select = card.querySelector(`[data-additional-rune-field="${key}"]`);
        if (select && select.value !== rune[key]) select.value = rune[key];
      }
      syncAdditionalRuneCard(0, rune);
    }
  }
  syncEnchantInputs();
  syncControlDisplays();
  syncTraitLimitInputs();
  renderEnchantPreview();
  renderXpCut();
}
function renderCalculatedViews(s) {
  renderSkillDamage(s);
  renderDpsSummary(s);
  renderStatSummary(s);
  syncSpecDpsSpeedSwitch();
  syncArtifactDpsViewSwitch();
  syncPlanetExplorationRestrictedControls();
  renderEnhanceSummary(s.enhanceStats);
  renderResourceSummary(s);
  updateTraits();
}
const TRAIT_LIMIT_STATUS_FIELDS = [
  'traitLimitAS',
  'traitLimitCRI',
  'traitLimitLifeBonus',
  'traitLimitMagicAP',
  'traitLimitMultiTarget',
  'traitLimitInfinite',
];
function syncTraitLimitControlPresentation() {
  for (const id of ['traitLimitLifeBonus', 'traitLimitMagicAP', 'traitLimitMultiTarget', 'traitLimitInfinite']) {
    const field = $(id);
    if (!field) continue;
    const locked = id === 'traitLimitMultiTarget' && traitV1IsArtifactMode();
    if (locked) field.value = 'OFF';
    if (id === 'traitLimitMultiTarget') field.disabled = locked;
    const button = field.parentElement.querySelector('.limitSwitch');
    if (!button) continue;
    const active = field.value === 'ON';
    button.disabled = locked;
    button.dataset.limitValue = active ? 'OFF' : 'ON';
    button.setAttribute('aria-checked', String(active));
    const state = button.querySelector('.limitState');
    const label = locked ? '유물 모드 제한' : active ? '투자 가능' : '투자 제한';
    if (state.textContent !== label) state.textContent = label;
  }
}
function bindTraitLimitChoiceEvents() {
  DPS_BODY.addEventListener('click', (event) => {
    const button = event.target.closest?.('[data-limit-select][data-limit-value]');
    if (!button || button.disabled) return;
    const field = $(button.dataset.limitSelect);
    if (!field || field.value === button.dataset.limitValue) return;
    field.value = button.dataset.limitValue;
    field.dispatchEvent(new Event('change', { bubbles: true }));
  });
  ['input', 'change'].forEach((type) => {
    DPS_BODY.addEventListener(
      type,
      (event) => {
        if (TRAIT_LIMIT_STATUS_FIELDS.includes(event.target?.id)) syncTraitLimitControlPresentation();
      },
      true
    );
  });
}
/* ── 04 · 계산 실행·예약 ── */
let appCalculationRevision = 0;
let appUpdateTimer = 0;
let pendingAppUpdateSave = false;
function invalidateAppCalculations() {
  appCalculationRevision++;
}
function recalc(options = {}) {
  try {
    syncPreCalculationViews();
    syncTraitLimitControlPresentation();
    withArtifactDpsViewBuffApplied(() => {
      const stats = computeStatsRaw();
      invalidateAppCalculations();
      renderCalculatedViews(stats);
    });
    if (options.save !== false) saveState({ silent: true });
  } catch (e) {
    rememberAppIssue('error', 'recalc', e);
    try {
      updateTraits();
    } catch (traitError) {
      rememberAppIssue('error', '특성 표시', traitError);
    }
    return false;
  }
  return true;
}
function requestAppUpdate(options = {}) {
  invalidateAppCalculations();
  pendingAppUpdateSave = pendingAppUpdateSave || options.save !== false;
  if (appUpdateTimer) clearTimeout(appUpdateTimer);
  appUpdateTimer = setTimeout(() => {
    const save = pendingAppUpdateSave;
    appUpdateTimer = 0;
    pendingAppUpdateSave = false;
    recalc({ save });
  }, DPS_CONFIG.ui.updateDelay);
}
function commitAppUpdate(options = {}) {
  const recalculate = options.recalculate ?? 'defer';
  const save = options.save !== false && !dpsUnitSlotDraft;
  const saveNow = options.saveNow === true;
  if (recalculate === 'now') {
    if (appUpdateTimer) clearTimeout(appUpdateTimer);
    appUpdateTimer = 0;
    pendingAppUpdateSave = false;
    recalc({ save: save && saveNow });
  } else if (recalculate !== false) requestAppUpdate({ save: save && saveNow });
  if (save) scheduleAutoSave();
}
function renderEnhanceSummary(stats = null) {
  const e = stats || unitEnhanceStats();
  const unitLimit = dpsBaseUnitQuantityLimit();
  const sepPlusUniqueAd = SYSTEM_COMMON_BUFFS.uniqueUnit.baseAd + septemberPlusUniqueAdBonus(e.septemberPlus);
  setTextMap({
    enhanceChanceView: (e.chance * 100).toFixed(2) + '%',
    enhanceCountView: `${fmt(e.count, 0)}회`,
    enhanceValueView: fmt(e.value, 0),
    sepRuneQuantityView: fmt(unitLimit, 0),
    sepRuneAttackView: `+${fmt(sepPlusUniqueAd, 0)}`,
  });
}
const ENCHANT_PREVIEW_FIELDS = Object.freeze([
  ['ad', 'enchOutAD'],
  ['cri', 'enchOutCRI'],
  ['ua', 'enchOutUA'],
  ['td', 'enchOutTD'],
  ['sr', 'enchOutSR'],
  ['hr', 'enchOutHR'],
]);
function renderEnchantPreview() {
  const enchantStats = currentEnchantStats();
  ENCHANT_PREVIEW_FIELDS.forEach(([key, outId], i) => {
    const e = enchantStats[i];
    const val = key === 'ua' ? e[key].toFixed(2) + '×' : fmt(e[key], ['ad', 'cri', 'td'].includes(key) ? 0 : 2);
    const out = $(outId);
    if (out) out.textContent = val;
  });
}

function renderXpCut() {
  const base = xpCutCoopBase(v('sp'));
  const target = $('xpCutRows');
  if (!target) return;
  setHTMLIfChanged(
    target,
    XP_CUT_DIVISOR_GROUPS.map((group) => {
      const rows = group.rows
        .map((row) => {
          const value = big(base / row.divisor);
          return `<div class="bus-cut-row"><span class="bus-cut-stage">${row.stage}·${row.divisor}배</span><span class="bus-cut-value">${value}</span></div>`;
        })
        .join('');
      return `<div class="bus-cut-group"><span class="bus-cut-mode">${group.label}</span><div class="bus-cut-group-rows">${rows}</div></div>`;
    }).join('')
  );
}

function planetExplorationRestrictionsActive() {
  return typeof isPlanetExplorationDifficulty === 'function' && isPlanetExplorationDifficulty();
}
function artifactDpsUnavailableDifficulty(diff = vs('diff')) {
  return diff === 'Abyss road' || diff === 'Deep Abyss' || isPlanetExplorationDifficulty(diff);
}
function isArtifactDpsViewEnabled() {
  const toggle = $('artifactDpsViewToggle');
  return !artifactDpsUnavailableDifficulty() && toggle?.getAttribute('aria-checked') === 'true';
}
function setArtifactDpsViewEnabled(enabled) {
  const toggle = $('artifactDpsViewToggle');
  if (!toggle) return;
  toggle.setAttribute('aria-checked', enabled && !artifactDpsUnavailableDifficulty() ? 'true' : 'false');
  syncArtifactDpsViewSwitch();
  syncDifficultyOptions();
}
function syncArtifactDpsViewSwitch() {
  const toggle = $('artifactDpsViewToggle');
  if (!toggle) return;
  const disabled = artifactDpsUnavailableDifficulty();
  if (disabled) toggle.setAttribute('aria-checked', 'false');
  const active = isArtifactDpsViewEnabled();
  if ($('traitLimitMultiTarget')?.disabled !== active) syncTraitLimitControlPresentation();
  const dpsTableTitle = active ? '유물 DPS표' : 'DPS표';
  setText('dpsCompareOpen', dpsTableTitle);
  setText('dpsCompareModalLabel', dpsTableTitle);
  setText('traitOptimizeScopeTitle', active ? '유물 최적화' : '특성 최적화');
  const optimizeButton = qs('[data-action="optimizeSP"]');
  if (optimizeButton) optimizeButton.setAttribute('aria-label', active ? '유물 최적화 실행' : '특성 최적화 실행');
  syncOnOffSwitch(toggle, {
    active,
    disabled,
    label: '유물 DPS',
    disabledLabel: '유물 DPS 사용 불가',
    containerSelector: '.artifact-dps-switch-wrap',
  });
}
function syncOnOffSwitch(
  toggle,
  { active = false, disabled = false, label = '설정', disabledLabel = '', containerSelector = '' }
) {
  if (!toggle) return;
  toggle.disabled = disabled;
  toggle.classList.toggle('is-active', active);
  toggle.setAttribute('aria-checked', active ? 'true' : 'false');
  toggle.setAttribute('aria-disabled', disabled ? 'true' : 'false');
  toggle.setAttribute('aria-label', disabled && disabledLabel ? disabledLabel : `${label} ${active ? '켬' : '끔'}`);
  if (containerSelector) toggle.closest(containerSelector)?.classList.toggle('is-disabled', disabled);
}
const UNIFIED_DPS_SPEED_MODE_INPUT_IDS = Object.freeze(['specDpsSpeedMode', 'dpsBaseUnitSpeedMode']);
function setUnifiedDpsSpeedModeValue(enabled) {
  const disabled = !speedModeSupported();
  const active = !disabled && !!enabled;
  UNIFIED_DPS_SPEED_MODE_INPUT_IDS.forEach((id) => {
    const input = $(id);
    if (input) input.value = active ? 'ON' : 'OFF';
  });
  return { active, disabled };
}
function normalizeUnifiedDpsSpeedModeValue() {
  const active = UNIFIED_DPS_SPEED_MODE_INPUT_IDS.some((id) => storedSpeedModeEnabled(id));
  return setUnifiedDpsSpeedModeValue(active);
}
function syncSpecDpsSpeedSwitch() {
  const toggles = qsa('[data-spec-dps-speed-toggle]');
  if (!toggles.length) return;
  const { active, disabled } = normalizeUnifiedDpsSpeedModeValue();
  toggles.forEach((toggle) =>
    syncOnOffSwitch(toggle, { active, disabled, label: '스피드 모드', containerSelector: '.spec-dps-speed-switch-wrap' })
  );
}
function syncPlanetExplorationRestrictedControls() {
  const restricted = planetExplorationRestrictionsActive();
  Object.entries(DPS_UNIT_LINKED_BUFF_UNITS).forEach(([id, unitId]) => {
    const input = $(id);
    if (!input) return;
    const disabled = restricted && (id === 'prodArtifact' || !dpsBaseUnitAllowedForCurrentPlanet(unitId));
    if (disabled) input.checked = false;
    input.disabled = disabled;
    const item = input.closest('.buff-choice-item');
    item?.classList.toggle('is-disabled', disabled);
    item?.setAttribute('aria-disabled', String(disabled));
  });
  syncBuffChoiceButtons();
  if (restricted) setArtifactDpsViewEnabled(false);
}
function applyUnifiedDpsSpeedModeToggle(active) {
  setUnifiedDpsSpeedModeValue(!active);
  syncSpecDpsSpeedSwitch();
  commitAppUpdate();
  return true;
}
function toggleSpecDpsSpeedMode() {
  const toggle = $('specDpsSpeedModeToggle');
  const { active, disabled } = normalizeUnifiedDpsSpeedModeValue();
  if (toggle?.disabled || disabled) return false;
  return applyUnifiedDpsSpeedModeToggle(active);
}
function withArtifactDpsViewBuffApplied(callback) {
  const artifactEl = $('prodArtifact');
  if (!artifactEl || !isArtifactDpsViewEnabled()) return callback();
  const checked = artifactEl.checked;
  artifactEl.checked = true;
  try {
    return callback();
  } finally {
    artifactEl.checked = checked;
  }
}
function renderSkillDamage(s) {
  const ap = s?.displayAPU ?? 535;
  const rows = calculateSkillDamageRows({
    ap,
    doubleSpace: v('skillDouble'),
    round: v('skillRound'),
    mode: vs('skillMode'),
  });
  const apView = $('skillAPView');
  if (apView) apView.textContent = fmt(ap, 0);
  const pv = $('skillPenaltyView');
  if (pv) pv.textContent = `${(rows.penalty * 100).toFixed(1)}%`;
  const el = $('skillRows');
  if (!el) return;
  setHTMLIfChanged(
    el,
    rows.items
      .map(
        (row) =>
          `<tr><td>${row.name}</td><td>${fmt(row.total, 1)}%</td><td>AP ${fmt(ap, 0)} / 더블 ${fmt(rows.doubleSpace, 2)}</td></tr>`
      )
      .join('')
  );
}
/* ── 05 · DPS표 및 미리보기 ── */
const DPS_TABLE_DIFFICULTIES = DPS_CONFIG.dpsTable.difficulties;
const COOP_DPS_TABLE_DIFFICULTIES = DPS_TABLE_DIFFICULTIES.slice(0, DPS_TABLE_DIFFICULTIES.indexOf('Hall Of Fame') + 1);
const COOP_DPS_TABLE_PENANCE_MIN = 0;
const COOP_DPS_TABLE_PENANCE_MAX = COOP_PENANCE_MAX;
const DPS_TABLE_PENANCE_MIN = Math.max(0, DPS_CONFIG.dpsTable.penanceMin ?? 0);
const DPS_TABLE_PENANCE_MAX = DPS_CONFIG.dpsTable.penanceMax ?? 20;
let dpsPreviewCacheRevision = -1;
const dpsPreviewValueCache = new Map();
const dpsPreviewCoreCache = new Map();
function dpsTablePreviewCore(diff, round, options, artifactView) {
  const cacheKey = JSON.stringify([artifactView, diff, round, options.battleMode || '', options.teamCount || '']);
  if (dpsPreviewCoreCache.has(cacheKey)) return dpsPreviewCoreCache.get(cacheKey);
  try {
    const core = calculateDpsPreviewCore(diff, round, options, artifactView);
    dpsPreviewCoreCache.set(cacheKey, core);
    return core;
  } catch (e) {
    rememberAppIssue('error', '[DPS preview core failed]', e);
    return null;
  }
}
function dpsTablePreviewValue(diff, penance, round, options = {}) {
  if (dpsPreviewCacheRevision !== appCalculationRevision) {
    dpsPreviewValueCache.clear();
    dpsPreviewCoreCache.clear();
    dpsPreviewCacheRevision = appCalculationRevision;
  }
  const artifactView = isArtifactDpsViewEnabled();
  const cacheKey = JSON.stringify([artifactView, diff, penance, round, options.battleMode || '', options.teamCount || '']);
  if (dpsPreviewValueCache.has(cacheKey)) return dpsPreviewValueCache.get(cacheKey);
  const previewOptions = { ...options, previewCore: dpsTablePreviewCore(diff, round, options, artifactView) };
  const value = artifactView
    ? calculateArtifactDpsPreview(diff, penance, round, previewOptions).dps
    : computeDpsPreview(diff, penance, round, previewOptions);
  dpsPreviewValueCache.set(cacheKey, value);
  return value;
}
function selectedDpsTableTeamCount(coop = false) {
  const teamCount = Number(normalizeTeamCountValue(vs('team'), coop ? 2 : 1));
  return coop ? Math.max(2, teamCount) : teamCount;
}
let activeDpsCompareMode = 'solo';
function formatDpsCompareValue(value) {
  if (!Number.isFinite(value)) return '—';
  const displayed = value.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return Number(displayed.replace(/,/g, '')) <= 0 ? '-' : displayed;
}
function dpsCompareMatrixHtml(coop) {
  const round = normalizedRoundNumber(targetRoundStoredValue());
  const teamCount = selectedDpsTableTeamCount(coop);
  const difficulties = (coop ? COOP_DPS_TABLE_DIFFICULTIES : DPS_TABLE_DIFFICULTIES).filter(
    (diff) => !isArtifactDpsViewEnabled() || !artifactDpsUnavailableDifficulty(diff)
  );
  const min = coop ? COOP_DPS_TABLE_PENANCE_MIN : DPS_TABLE_PENANCE_MIN;
  const max = coop ? COOP_DPS_TABLE_PENANCE_MAX : DPS_TABLE_PENANCE_MAX;
  const currentDiff = vs('diff');
  const currentPenance = Number(penanceStoredValue());
  const head = difficulties
    .map((diff) => `<th scope="col"${diff === currentDiff ? ' class="is-current"' : ''}>${escapeHtml(diff)}</th>`)
    .join('');
  const rows = Array.from({ length: max - min + 1 }, (_, index) => {
    const pen = min + index;
    const values = difficulties
      .map((diff) => {
        const unavailable =
          (diff === 'Deep Abyss' && pen > 0) || (diff === 'Abyss road' && pen > DPS_CONFIG.dpsTable.abyssRoadPenanceMax);
        const displayed = unavailable
          ? '-'
          : formatDpsCompareValue(dpsTablePreviewValue(diff, pen, round, { battleMode: coop ? 'coop' : 'solo', teamCount }));
        const current = diff === currentDiff && pen === currentPenance;
        const classes = [
          current ? 'is-current' : '',
          diff === currentDiff ? 'is-reference-column' : '',
          unavailable ? 'is-unavailable' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return `<td${classes ? ` class="${classes}"` : ''}${current ? ' aria-current="true"' : ''} aria-label="${escapeHtml(diff)} · ${pen}고행 · ${escapeHtml(displayed)}">${displayed}</td>`;
      })
      .join('');
    return `<tr${pen === currentPenance ? ' class="is-reference-row"' : ''}><th scope="row"${pen === currentPenance ? ' class="is-current"' : ''}>${pen}고행</th>${values}</tr>`;
  }).join('');
  return `<div class="dps-compare-scroll"><table class="dps-compare-matrix${coop ? ' is-coop' : ' is-solo'}" aria-label="${coop ? '협동전' : '개인전'} 고행별 전체 난이도 DPS"><thead><tr><th scope="col">고행</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
}
function dpsCompareFloorsHtml() {
  const teamCount = selectedDpsTableTeamCount();
  const planetDifficulty = currentPlanetExplorationDifficulty();
  const tables = [
    {
      title: '도전의 탑',
      diff: '도전의 탑',
      config: DPS_CONFIG.dpsTable.tower,
      current: normalizedTowerFloorNumber(challengeTowerFloorStoredValue()),
    },
    {
      title: planetExplorationDisplayName(planetDifficulty),
      diff: planetDifficulty,
      config: DPS_CONFIG.dpsTable.planet,
      current: normalizedPlanetExplorationFloorNumber(planetExplorationFloorStoredValue()),
    },
  ]
    .filter((item) => !isArtifactDpsViewEnabled() || !artifactDpsUnavailableDifficulty(item.diff))
    .map((item) => {
      const min = Math.max(1, Math.round(item.config.minFloor || 1));
      const max = Math.max(min, Math.round(item.config.maxFloor || 1));
      const mid = Math.floor((min + max) / 2);
      const halves = [
        { start: min, end: mid },
        { start: mid + 1, end: max },
      ].map((range) => {
        const rows = [];
        for (let floor = range.start; floor <= range.end; floor++) {
          const dps = dpsTablePreviewValue(item.diff, 0, floor, { battleMode: 'solo', teamCount });
          const current = floor === item.current;
          rows.push(
            `<tr${current ? ' class="is-current" aria-current="true"' : ''}><th scope="row">${floor}층</th><td>${formatDpsCompareValue(dps)}</td></tr>`
          );
        }
        return `<div class="dps-compare-floor-half"><table class="dps-compare-floor-table" aria-label="${item.title} ${range.start}~${range.end}층 DPS"><thead><tr><th class="dps-compare-floor-range" colspan="2" scope="colgroup">${range.start}~${range.end}층</th></tr><tr><th scope="col">층</th><th scope="col">DPS</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
      });
      return `<section class="dps-compare-floor" aria-label="${item.title} 전체 층 DPS"><h3>${item.title}</h3><div class="dps-compare-floor-halves">${halves.join('')}</div></section>`;
    });
  return `<div class="dps-compare-scroll"><div class="dps-compare-floor-grid">${tables.join('')}</div></div>`;
}
function renderDpsCompareContent() {
  const content = $('dpsCompareContent');
  if (!content) return;
  qsa('[data-dps-compare-tab]').forEach((tab) => {
    const active = tab.dataset.dpsCompareTab === activeDpsCompareMode;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  });
  content.setAttribute('aria-labelledby', `dpsCompareTab-${activeDpsCompareMode}`);
  content.innerHTML =
    activeDpsCompareMode === 'floor' ? dpsCompareFloorsHtml() : dpsCompareMatrixHtml(activeDpsCompareMode === 'coop');
}
function switchDpsCompareMode(mode) {
  if (!['solo', 'coop', 'floor'].includes(mode) || mode === activeDpsCompareMode) return;
  activeDpsCompareMode = mode;
  renderDpsCompareContent();
}
let dpsCompareReturnFocus = null;
function openDpsCompareModal(trigger) {
  const overlay = $('dpsCompareModalOverlay');
  if (!overlay || !overlay.hidden) return;
  dpsCompareReturnFocus = trigger || document.activeElement;
  activeDpsCompareMode = isTowerDifficulty() || isPlanetExplorationDifficulty() ? 'floor' : isCoopActive() ? 'coop' : 'solo';
  overlay.hidden = false;
  DPS_BODY.classList.add('dps-compare-modal-open');
  renderDpsCompareContent();
  $('dpsCompareModal')?.focus({ preventScroll: true });
}
function closeDpsCompareModal() {
  const overlay = $('dpsCompareModalOverlay');
  if (!overlay || overlay.hidden) return;
  overlay.hidden = true;
  DPS_BODY.classList.remove('dps-compare-modal-open');
  const focus = dpsCompareReturnFocus;
  dpsCompareReturnFocus = null;
  if (focus?.isConnected) focus.focus({ preventScroll: true });
}
function bindDpsCompareEvents() {
  const overlay = $('dpsCompareModalOverlay');
  const open = $('dpsCompareOpen');
  if (!overlay || !open) return;
  open.addEventListener('click', () => openDpsCompareModal(open));
  overlay.addEventListener('click', (event) => {
    const tab = event.target.closest('[data-dps-compare-tab]');
    if (tab) {
      switchDpsCompareMode(tab.dataset.dpsCompareTab);
      return;
    }
    if (event.target === overlay || event.target.closest('[data-dps-compare-close]')) closeDpsCompareModal();
  });
  overlay.addEventListener('keydown', (event) => {
    const tab = event.target.closest('[data-dps-compare-tab]');
    if (tab && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      const tabs = [...overlay.querySelectorAll('[data-dps-compare-tab]')];
      const i = tabs.indexOf(tab);
      const next =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? tabs.length - 1
            : (i + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      event.preventDefault();
      switchDpsCompareMode(tabs[next].dataset.dpsCompareTab);
      tabs[next].focus({ preventScroll: true });
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      closeDpsCompareModal();
      return;
    }
    if (event.key !== 'Tab') return;
    const dialog = $('dpsCompareModal');
    const focusable = [...dialog.querySelectorAll('button:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(
      (el) => el.getClientRects().length
    );
    if (!focusable.length) {
      dialog.focus();
      event.preventDefault();
      return;
    }
    const first = focusable[0],
      last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
}
/* 05-A · 클리어 기록 생성 */
function formatDpsClearReport(report) {
  const {
    context,
    stageMain,
    stageRound,
    achievement,
    specDps,
    dpsLabel,
    required,
    expected,
    resourceRows,
    buildRows,
    effects,
    units,
    sanctuaryRows = [],
  } = report;
  const lines = [
    '클리어 기록',
    `- 모드 난이도: ${context}`,
    `- 고행: ${stageMain}`,
    `- 라운드: ${stageRound}`,
    `- ${dpsLabel}: ${specDps}`,
    `- 클리어 기준: ${required}`,
    `- 클리어 기대값: ${expected}`,
    `- 클리어 달성률: ${achievement}`,
    '',
    '재화 현황',
    ...resourceRows.map(({ label, value }) => `- ${label}: ${value}`),
    '',
    '빌드 설정',
    ...buildRows.map(({ label, value }) => `- ${label}: ${value}`),
  ];
  for (const group of effects.filter((group) => group.lines.length)) {
    lines.push('', group.title, ...group.lines.map((line) => `- ${line}`));
  }
  lines.push('', '성소 정보');
  if (sanctuaryRows.length) {
    for (const slot of sanctuaryRows)
      lines.push(
        `- ${slot.number} · ${slot.start} ~ ${slot.end} · ${slot.skill1 || '—'} · ${slot.count1 || '—'} · ${slot.skill2 || '—'} · ${slot.count2 || '—'}`
      );
  } else lines.push('성소 스킬 사용 없이 클리어됨');
  const totalQuantity = units.reduce((sum, unit) => sum + Math.max(1, Number(unit.quantity) || 1), 0);
  lines.push('', `선택 유닛 정보 (${units.length}슬롯 · ${totalQuantity}마리)`);
  for (const unit of units) {
    const title = `- ${unit.slot} · ${unit.name} · ${unit.quantity}마리 · 강화 ${unit.enhance}`;
    if (!unit.extras.length) {
      lines.push(`${title} · 돌파 ${unit.limitBreak} · ${unit.jewel}`);
    } else {
      lines.push(
        title,
        `  - 1번 · 돌파 ${unit.limitBreak} · ${unit.jewel}`,
        ...unit.extras.map((extra) => `  - ${extra.number}번 · 돌파 ${extra.limitBreak} · ${extra.jewel}`)
      );
    }
  }
  return lines.join('\n');
}

// 명예의 전당 등록용: 화면 출력 대신 독립 계산 결과를 사용한다.
function createDpsClearReport(stats, artifactDps) {
  const artifactView = isArtifactDpsViewEnabled();
  if (shouldHideDpsForRound())
    return { error: artifactView ? '스펙 보드의 유물 DPS 정보를 확인할 수 없습니다.' : '현재 유닛 분석 결과가 없습니다.' };
  const jewels = dpsJewelSettingsObject();
  const unitEntries = currentDpsBaseUnitSlots().flatMap((id, index) => {
    const unit = dpsBaseUnitById(id);
    return unit ? [dpsUnitSummaryEntry(unit, index, jewels)] : [];
  });
  if (!artifactView && !unitEntries.length) return { error: '선택된 유닛이 없습니다.' };
  const { modePrimary, stage, round } = getDpsContextValues();
  const context = `${modePrimary} · ${dpsTargetDifficultyLabel()}`;
  const stageMain = honorModeEnabled() ? `${effectivePenanceValue()} 고행` : stage;
  const stageRound = round || '—';
  const { required, expected, achievement } = dpsBaseUnitClearMetrics(stats);
  const displayDps = artifactView ? artifactDps : stats.M19;
  const specDps = Number.isFinite(displayDps) ? displayDps.toFixed(2) : '—';
  const dpsLabel = artifactView ? '유물 DPS' : '스펙 DPS';
  if (artifactView && specDps === '—') return { error: '스펙 보드의 유물 DPS 정보를 확인할 수 없습니다.' };
  const runeNames = { ap: '파이널룬', td: '카오스룬', ua: '코스모스룬', harmony: '하모니아룬' };
  const runeName = runeNames[$('runeChoiceType')?.value] || '미분류';
  const readOption = (id) => {
    const option = $(id)?.selectedOptions?.[0];
    return !option ? '—' : ['none', '없음'].includes(option.value) ? '없음' : option.textContent.trim() || '—';
  };
  const asc = readOption('rAsc');
  const race = readOption('raceOpt');
  const opt10 = readOption('opt10');
  const opt15 = readOption('opt15');
  const trans = readOption('transOpt');
  const enchants = ENCHANT_INPUT_IDS.map((id) => $(id)?.value.trim() || '—').join(' · ');
  const resourceRows = [
    { label: '총 SP', value: fullNumber(stats.effectiveSP ?? effectiveSP()) },
    { label: '사용한 EP', value: fullNumber(stats.epU) },
    { label: '사용한 RP', value: fullNumber(stats.rpU) },
    { label: '사용한 심연의혼', value: fullNumber(stats.soulU) },
  ];
  const buildRows = [
    { label: '룬', value: `${runeName} · 각성 ${asc}` },
    { label: '종족업', value: race },
    { label: '10강', value: opt10 },
    { label: '15강', value: opt15 },
    { label: '초월', value: trans },
    { label: '인챈트', value: enchants },
  ];
  const activeNumber = (id, label) => {
    const value = Number($(id)?.value || 0);
    return Number.isFinite(value) && value > 0 ? `${label} ${value}` : null;
  };
  const monthRuneRows = [
    {
      label: '4월',
      value: [activeNumber('aprRuneNormal', '일반'), activeNumber('aprRunePlus', '강화')].filter(Boolean).join(' · '),
    },
    {
      label: '9월',
      value: [activeNumber('sepRuneNormal', '일반'), activeNumber('sepRunePlus', '강화')].filter(Boolean).join(' · '),
    },
  ].filter((row) => row.value);
  const monthRuneLines = monthRuneRows.map((row) => `${row.label} ${row.value}`);
  const repairValue = $('repairEnhance')?.value;
  const masterValue = $('enhanceMaster')?.value;
  const overEnhance = activeNumber('overEnhance', '오버핸스');
  const repairEnhance = ['ON', 'ON+'].includes(repairValue) ? (repairValue === 'ON+' ? '리페핸스+' : '리페핸스') : null;
  const masterEnhance = ['ON', 'ON+'].includes(masterValue) ? (masterValue === 'ON+' ? '선택 강화' : '전체활성화') : null;
  // 방어력 관통은 스펙 보드 정보이므로 클리어 기록에는 중복 출력하지 않는다.
  const enhanceRows = [
    { label: '오버핸스', value: overEnhance?.slice('오버핸스 '.length) },
    { label: '리페핸스', value: repairEnhance },
    { label: '강화의 달인', value: masterEnhance },
  ].filter((row) => row.value);
  const enhanceLines = enhanceRows.map((row) => (row.label === '리페핸스' ? row.value : `${row.label} ${row.value}`));
  const buffIds = [
    'prodArtifact',
    'prodNova',
    'prodTeratron',
    'prodAmon',
    'prodAdun',
    'prodKerrigan',
    'prodOvermind',
    'prodNarud',
    'flowerSkill1',
    'flowerSkill2',
    'flowerSkill3',
  ];
  const selectedBuffs = buffIds.map((id) => ({ id, input: $(id) })).filter(({ input }) => input?.checked && !input.disabled);
  const buffNames = (items) =>
    items.map(({ id, input }) => input.closest('label')?.querySelector('span')?.textContent.trim() || id).join(' · ');
  const unitBuffs = buffNames(selectedBuffs.filter(({ id }) => id.startsWith('prod')));
  const flowerBuffs = buffNames(selectedBuffs.filter(({ id }) => id.startsWith('flower')));
  const buffLines = [unitBuffs && `유닛 버프: ${unitBuffs}`, flowerBuffs && `꽃 버프: ${flowerBuffs}`].filter(Boolean);
  if (!buffLines.length) buffLines.push('없음');
  const effects = [
    { title: '이달의 룬 효과', lines: monthRuneLines },
    { title: '강화 효과', lines: enhanceLines },
    { title: '선택 버프', lines: buffLines },
  ];
  const report = {
    context,
    stageMain,
    stageRound,
    achievement,
    specDps,
    dpsLabel,
    required,
    expected,
    resourceRows,
    buildRows,
    effects,
    units: unitEntries,
    sanctuaryRows: dpsSanctuaryValidRows(),
  };
  return { plainText: formatDpsClearReport(report), report };
}
/* ── 06 · 저장 필드 레지스트리 ── */
const FIELD_REGISTRY = {
  sp: { kind: '기본 정보', name: '시작 SP', save: true },
  xp: { kind: '기본 정보', name: '보유 XP', save: true },
  bxp: { kind: '기본 정보', name: '보유 BXP', save: true },
  rp: { kind: '기본 정보', name: '보유 RP', save: true },
  soul: { kind: '기본 정보', name: '본인 심연의혼', save: true },
  coralShard: { kind: '목표설정', name: '코랄의 파편', save: true },
  aiurShard: { kind: '목표설정', name: '아이어의 파편', save: true },
  xerusShard: { kind: '목표설정', name: '제루스의 파편', save: true },
  diff: { kind: '목표설정', name: '난이도', save: true },
  round: { kind: '목표설정', name: '목표 라운드', save: true },
  challengeTowerFloor: { kind: '목표설정', name: '도전의 탑 층', save: true },
  planetExplorationFloor: { kind: '목표설정', name: '행성탐사 층', save: true },
  soloMode: { kind: '목표설정', name: '개인전', save: true },
  coopMode: { kind: '목표설정', name: '협동전', save: true },
  honorMode: { kind: '목표설정', name: '명예 모드', save: true },
  coopPassenger2Dr: { kind: '목표설정', name: '협동전 2P 방어력 감소', save: true },
  coopPassenger3Dr: { kind: '목표설정', name: '협동전 3P 방어력 감소', save: true },
  team: { kind: '목표설정', name: '출발 지원 인원수', save: true },
  pbless: { kind: '목표설정', name: '파워 블레스', save: true },
  spBankApply: { kind: '기본 정보', name: 'SP 은행', save: true },
  penance: { kind: '목표설정', name: '고행 단계', save: true },
  titleTdBonus: { kind: '목표설정', name: '타이틀 총 데미지', save: true },
  specDpsSpeedMode: { kind: '스펙 보드', name: '스피드 모드', save: true },
  dpsBaseUnits: { kind: '유닛 보드', name: '유닛 구성', save: true },
  dpsBaseUnitSlots: { kind: '유닛 보드', name: '유닛 선택 위치', save: true },
  dpsBaseUnitVisibleSlotCount: { kind: '유닛 보드', name: '표시 슬롯 수', save: true },
  dpsJewelSettings: { kind: '쥬얼 설정', name: '전설·신화 쥬얼', save: true },
  dpsBaseUnitExtraSettings: { kind: '유닛 보드', name: '추가 유닛 쥬얼 & 한계 돌파', save: true },
  dpsBaseUnitSlotExpansions: { kind: '유닛 보드', name: '슬롯 확장', save: true },
  dpsBaseUnitSpeedMode: { kind: '유닛 보드', name: '스피드 모드', save: true },
  dpsSanctuaryInfo: { kind: '유닛 보드', name: '성소 정보', save: true },
  erosionStack: { kind: '목표설정', name: '어비스 침식 스택', save: true },
  jewelErosionRes: { kind: '목표설정', name: '어비스 심연 내성', save: true },
  aprRuneNormal: { kind: '룬효과 버프', name: '4월 일반', save: true },
  aprRunePlus: { kind: '룬효과 버프', name: '4월 강화+', save: true },
  sepRuneNormal: { kind: '룬효과 버프', name: '9월 일반', save: true },
  sepRunePlus: { kind: '룬효과 버프', name: '9월 강화+', save: true },
  overEnhance: { kind: '룬효과 버프', name: '오버핸스', save: true },
  repairEnhance: { kind: '룬효과 버프', name: '리페핸스', save: true },
  enhanceMaster: { kind: '룬효과 버프', name: '강화의 달인', save: true },
  prodArtifact: { kind: '룬효과 버프', name: '유물', save: true },
  prodNova: { kind: '룬효과 버프', name: '비밀 작전 노바', save: true },
  prodTeratron: { kind: '룬효과 버프', name: '테라트론', save: true },
  prodAmon: { kind: '룬효과 버프', name: '아몬', save: true },
  prodAdun: { kind: '룬효과 버프', name: '아둔의 창', save: true },
  prodKerrigan: { kind: '룬효과 버프', name: '불새 케리건', save: true },
  prodOvermind: { kind: '룬효과 버프', name: '초월체', save: true },
  prodNarud: { kind: '룬효과 버프', name: '나루드', save: true },
  flowerSkill1: { kind: '룬효과 버프', name: '근성의 꽃가루', save: true },
  flowerSkill2: { kind: '룬효과 버프', name: '바람의 꽃가루', save: true },
  flowerSkill3: { kind: '룬효과 버프', name: '안개의 꽃가루', save: true },
  specBoardPierce: { kind: '룬효과 버프', name: '방어력 관통', save: true },
  donationBuffType: { kind: '룬효과 버프', name: '나눔 유저 적용', save: false },
  rAD: { kind: '룬정보', name: '공격력', save: true },
  rModAD: { kind: '룬정보', name: '공격력 개조', save: true },
  runeChoiceType: { kind: '룬정보', name: '룬 특수 옵션', save: true },
  runeChoiceValue: { kind: '룬정보', name: '룬 특수 옵션', save: true },
  rAS: { kind: '룬정보', name: '공격속도', save: true },
  rModAS: { kind: '룬정보', name: '공격속도 개조', save: true },
  rCD: { kind: '룬정보', name: '크리 데미지', save: true },
  rModCD: { kind: '룬정보', name: '크리 데미지 개조', save: true },
  rCRI: { kind: '룬정보', name: '크리 확률', save: true },
  rModCRI: { kind: '룬정보', name: '크리 확률 개조', save: true },
  rReinf: { kind: '룬정보', name: '룬 강화 수', save: true },
  rAsc: { kind: '룬정보', name: '룬 각성', save: true },
  raceOpt: { kind: '룬정보', name: '종족 업그레이드', save: true },
  opt10: { kind: '룬정보', name: '10강 옵션', save: true },
  opt15: { kind: '룬정보', name: '15강 옵션', save: true },
  transOpt: { kind: '룬정보', name: '초월 옵션', save: true },
  additionalRuneSlots: { kind: '에디셔널', name: '룬 10칸 설정', save: true },
  addAD: { kind: '에디셔널', name: '공격력', save: false },
  addAS: { kind: '에디셔널', name: '공격속도', save: false },
  addCD: { kind: '에디셔널', name: '크리 데미지', save: false },
  addCRI: { kind: '에디셔널', name: '크리 확률', save: false },
  addAP: { kind: '에디셔널', name: '마법공격력', save: false },
  addTD: { kind: '에디셔널', name: '총 데미지', save: false },
  addUA: { kind: '에디셔널', name: '유닛 가속', save: false },
  enchAD: { kind: '인첸트 레벨 · 결과', name: '공격력', save: true },
  enchCRI: { kind: '인첸트 레벨 · 결과', name: '크리 확률', save: true },
  enchUA: { kind: '인첸트 레벨 · 결과', name: '유닛 가속', save: true },
  enchTD: { kind: '인첸트 레벨 · 결과', name: '총 데미지', save: true },
  enchSR: { kind: '인첸트 레벨 · 결과', name: '실드 감소', save: true },
  enchHR: { kind: '인첸트 레벨 · 결과', name: '체력 감소', save: true },
  enchantCode: { kind: '인첸트 레벨 · 결과', name: '인첸트 코드', save: true },
  optTier: { kind: '특성 보드', name: '특성 최적화', save: true },
  utilOptTier: { kind: '특성 보드', name: '유틸 마스터', save: true },
  traitLimitAD: { kind: '특성 투자 제한', name: '공격력', save: true },
  traitLimitAS: { kind: '특성 투자 제한', name: '공격속도', save: true },
  traitLimitCRI: { kind: '특성 투자 제한', name: '크리 확률', save: true },
  traitLimitCD: { kind: '특성 투자 제한', name: '크리 데미지', save: true },
  traitLimitLifeBonus: { kind: '특성 투자 제한', name: '목숨 보너스', save: true },
  traitLimitMagicAP: { kind: '특성 투자 제한', name: '마법공격력 1·2·3', save: true },
  traitLimitMultiTarget: { kind: '특성 투자 제한', name: '멀티 타겟', save: true },
  traitLimitInfinite: { kind: '특성 투자 제한', name: '무한특성', save: true },
  skillDouble: { kind: '성소 보드', name: '더블스페', save: true },
  skillMode: { kind: '성소 보드', name: '모드', save: true },
  skillRound: { kind: '성소 보드', name: '라운드', save: true },
  unitGrade: { kind: '룬효과 버프', name: '유닛 등급' },
  unitLevel: { kind: '룬효과 버프', name: '유닛 레벨' },
};

/* ── 07~08 · 유닛·쥬얼·성소 (unit.js) ── */
/* ── 09 · 통합 헤더·화면 전환 ── */
function nextHorizontalTabIndex(key, current, length) {
  return key === 'Home' ? 0 : key === 'End' ? length - 1 : (current + (key === 'ArrowRight' ? 1 : -1) + length) % length;
}
/* 통합 헤더 하위 탭: 원래 DOM을 유지하여 계산·저장 필드 재생성을 방지 */
function activateIntegratedTab(group, index) {
  const tabs = [...qsa(`[data-integrated-tab="${group}"]`)];
  const panels = qsa(`[data-integrated-panel="${group}"]`);
  if (!tabs.some((button) => button.dataset.integratedIndex === String(index))) return;
  tabs.forEach((button) => {
    const active = button.dataset.integratedIndex === String(index);
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-selected', String(active));
    button.tabIndex = active ? 0 : -1;
  });
  panels.forEach((panel) => {
    const active = panel.dataset.integratedIndex === String(index);
    panel.classList.toggle('is-active', active);
    panel.hidden = !active;
  });
  if (group === 'unitBoard' && index !== 2) setUnitSanctuaryGuideVisible(false);
  if (group === 'traitWorkspace') {
    if (index !== 0) setBattleModeGuideVisible(false);
    if (index !== 1 && $('stepGuide')) $('stepGuide').hidden = true;
  }
}
function bindIntegratedTabEvents() {
  DPS_BODY.addEventListener('click', (event) => {
    const button = event.target.closest?.('[data-integrated-tab]');
    if (!button) return;
    activateIntegratedTab(button.dataset.integratedTab, Number(button.dataset.integratedIndex));
  });
  DPS_BODY.addEventListener('keydown', (event) => {
    const button = event.target.closest?.('[data-integrated-tab]');
    if (!button || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const group = button.dataset.integratedTab;
    const tabs = [...qsa(`[data-integrated-tab="${group}"]`)];
    const current = tabs.indexOf(button);
    const next = nextHorizontalTabIndex(event.key, current, tabs.length);
    event.preventDefault();
    activateIntegratedTab(group, Number(tabs[next].dataset.integratedIndex));
    tabs[next].focus({ preventScroll: true });
  });
}

let activeDamageBoardMode = 'spec';
function setDamageBoardTab(active) {
  const next = ['spec', 'unit', 'jewel'].includes(active) ? active : activeDamageBoardMode;
  activeDamageBoardMode = next;
  qsa('[data-damage-board-subtab]').forEach((tab) => {
    const isActive = tab.dataset.damageBoardSubtab === next;
    tab.classList.toggle('is-active', isActive);
    tab.setAttribute('aria-selected', String(isActive));
    tab.tabIndex = isActive ? 0 : -1;
  });
  const panelMode = next === 'jewel' ? 'unit' : next;
  qsa('[data-damage-board-panel]').forEach((panel) => {
    const isActive = panel.dataset.damageBoardPanel === panelMode;
    panel.classList.toggle('is-active', isActive);
    panel.hidden = !isActive;
  });
  qsa('[data-damage-board-unit-panel]').forEach((panel) => {
    const isActive = panel.dataset.damageBoardUnitPanel === (next === 'jewel' ? 'jewel' : 'unit');
    panel.classList.toggle('is-active', isActive);
    panel.hidden = !isActive;
  });
  if (next !== 'unit') setUnitSanctuaryGuideVisible(false);
  if (next === 'jewel') renderDpsJewelConfigGrids();
}
function bindDamageBoardTabEvents() {
  DPS_BODY.addEventListener(
    'click',
    (event) => {
      const tab = event.target?.closest?.('[data-damage-board-subtab]');
      if (!tab || tab.disabled) return;
      event.preventDefault();
      setDamageBoardTab(tab.dataset.damageBoardSubtab);
    },
    true
  );
  DPS_BODY.addEventListener('keydown', (event) => {
    const tab = event.target?.closest?.('[data-damage-board-subtab]');
    if (!tab || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const tabs = [...tab.parentElement.querySelectorAll('[data-damage-board-subtab]')].filter((button) => !button.disabled);
    const current = tabs.indexOf(tab);
    if (current < 0 || !tabs.length) return;
    const next = nextHorizontalTabIndex(event.key, current, tabs.length);
    event.preventDefault();
    setDamageBoardTab(tabs[next].dataset.damageBoardSubtab);
    tabs[next].focus({ preventScroll: true });
  });
}
function setBattleModeGuideVisible(visible) {
  const guide = $('battleModeGuideDetails'),
    trigger = $('battleModeGuideOpen');
  if (!guide || !trigger || guide.hidden === !visible) return;
  guide.hidden = !visible;
  $('traitLimitContent').hidden = visible;
  $('traitOptimizeContent').hidden = visible;
  $('battleModeGuideTitle').textContent = visible ? '최적화 안내' : '투자 제한';
  trigger.setAttribute('aria-expanded', String(visible));
  trigger.querySelector('span').textContent = visible ? '뒤로가기' : '최적화 안내';
  trigger.querySelector('use').setAttribute('href', visible ? '#dpsUiBackGlyph' : '#dpsUiInfoGlyph');
}
function bindDamageBoardSwitchEvents() {
  const guide = $('battleModeGuideDetails');
  const guideOpen = $('battleModeGuideOpen');
  if (guide && guideOpen) {
    guideOpen.addEventListener('click', () => setBattleModeGuideVisible(guide.hidden));
  }
  DPS_BODY.addEventListener(
    'click',
    (e) => {
      const speedToggle = e.target?.closest?.('[data-spec-dps-speed-toggle]');
      if (speedToggle) {
        e.preventDefault();
        toggleSpecDpsSpeedMode();
        return;
      }
      const honorToggle = e.target?.closest?.('#honorModeToggle');
      if (honorToggle) {
        e.preventDefault();
        if (honorToggle.disabled || !honorModeSupported()) return;
        const active = honorModeEnabled();
        if (!active) {
          const penance = $('penance');
          penance.value = '0';
          penance.dataset.penanceValue = '0';
        }
        $('honorMode').value = active ? 'OFF' : 'ON';
        syncDifficultyOptions();
        syncPenanceOptions();
        commitAppUpdate();
        return;
      }
      const artifactToggle = e.target?.closest?.('#artifactDpsViewToggle');
      if (!artifactToggle) return;
      e.preventDefault();
      if (artifactToggle.disabled || artifactDpsUnavailableDifficulty()) return;
      setArtifactDpsViewEnabled(!isArtifactDpsViewEnabled());
      requestAppUpdate();
    },
    true
  );
}
/* ── 10 · 특성 보드·투자·최적화 ── */
const OPTIMIZATION_TIERS = TIERS;
// 게임 모드에 따른 특성 입력 제한을 두지 않는다. 기존 효과 계산 조건은 그대로 유지한다.
/* 10-A · 특성 표시·투자 가능 상태 */
function setAccordionContentExpanded(content, expanded) {
  if (!content) return;
  const oldAnimation = content.getAnimations?.().find((animation) => animation.id === 'dpsAccordion');
  oldAnimation?.cancel();
  const wasOpen = !content.hidden;
  const fromHeight = wasOpen ? content.getBoundingClientRect().height : 0;
  if (expanded) content.hidden = false;
  content.inert = !expanded;
  content.setAttribute('aria-hidden', String(!expanded));
  if (fromHeight === 0 && !expanded) {
    content.hidden = true;
    return;
  }
  const toHeight = expanded ? content.scrollHeight : 0;
  if (
    Math.abs(fromHeight - toHeight) < 1 ||
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
    !content.animate
  ) {
    content.hidden = !expanded;
    return;
  }
  const animation = content.animate(
    [
      { height: `${fromHeight}px`, opacity: expanded ? 0 : 1 },
      { height: `${toHeight}px`, opacity: expanded ? 1 : 0 },
    ],
    { duration: 250, easing: 'cubic-bezier(.22,1,.36,1)' }
  );
  animation.id = 'dpsAccordion';
  animation.onfinish = () => {
    if (!expanded) content.hidden = true;
  };
}
function gameTitle(row,name){
 if(row>=131)return '<span class="abyssTag">[심연]</span> '+name.replace(/ A$/,'');
 if(row>=117 && row<=124)return name.slice(0,-1)+'<span class="epTag">E</span>';
 return ({88:'성소 최대 에너지',97:'등급재설정 보정 II',91:'처치 시 경험치',106:'한계 경험치 II'})[row] || name.replace(/처치시/,'처치 시').replace(/([1-4])$/,(_,n)=>' '+['','I','II','III','IV'][n]).replace(/∞$/,' ∞');
}
const skillSymbols = (() => {
 const featured=(()=>{
const P=(d,f='url(#metal)',s='none',w=1)=>'<path d="'+d+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'"/>'
const L=(d,s='white',w=1)=>P(d,'none',s,w)
const star=(x,y,r)=>'<g transform="translate('+x+' '+y+') scale('+r/10+')">'+P('M0 -11 1 -2 8 0 1 1 0 11 -1 1 -8 0 -1 -2Z','white')+'</g>'
const blade='<g transform="rotate(45 50 50)">'+
P('M50 -5 59 13 57 65 43 65 41 13Z', 'url(#metal)','#2a0d11',2)+
P('M50 -5 50 66 43 62 41 13Z','#fff5d6')+
P('M50 4 55 16 52 56 50 61 48 56 45 16Z','url(#deep)')+
P('M50 5 50 55 47 18Z','#fffbda')+
P('M45 70H55V96L50 101 45 96Z','#341528','#ffb553',2)+L('M46 78 54 75M46 85 54 82M46 92 54 89','#c97536',3)+
P('M18 51 34 60 50 61 66 60 82 51 76 69 57 73 50 83 43 73 24 69Z','url(#gold)','#290e15',2.5)+
P('M18 51 34 60 50 61 66 60 82 51 70 65 50 68 30 65Z','#fff6bd')+
P('M50 53 63 66 50 80 37 66Z','url(#gold)','#68200d',1.5)+P('M50 59 57 66 50 74 43 66Z','#027694','#481533',1.4)+star(49,64,5)+'</g>'
const ring=(r,c,w)=>'<circle cx="50" cy="50" r="'+r+'" fill="none" stroke="'+c+'" stroke-width="'+w+'"/>'
const bolt='M52 9H86L57 39 78 36 19 95 40 56 21 59Z'
const inf='M50 50C31 15 12 25 12 50S31 85 50 50 88 25 88 50 69 85 50 50Z'
const glyph={
A:'M0 44L9 0H29L34 44H22L21 36H13L11 44ZM14 27H21L19 9H17Z',
T:'M0 0H34L32 11H22V44H10V11H0Z',
K:'M0 0H12V17L23 0H36L21 21L34 44H20L12 27V44H0Z',
D:'M0 0H24L32 8V36L24 44H0ZM12 10V34H18L20 32V12L18 10Z',
M:'M0 44V0H14L19 18L24 0H38V44H27V20L21 39H16L11 20V44Z',
G:'M32 15H20V11L18 9H14L12 11V33L14 35H18L20 33V27H16V19H32V37L25 44H7L0 37V7L7 0H25L32 7Z'};
function damageLabel(r){
const [light,hot,mid,shadow,base]=r?['#ffe4cb','#ff795a','#ff2239','#9a001e','#360314']:['#fffac0','#ffdb4c','#ff9300','#ad3700','#351100'];
const letters=(r?'DMG':'ATK').split('').map((v,i)=>'<path transform="translate('+ (r?[0,35,76]:[0,33,69])[i] +' 0)" d="'+glyph[v]+'"/>').join('');
let s=`<g transform="scale(.78125)"><defs>
<linearGradient id="face" x2="0" y2="1"><stop stop-color="white"/><stop offset=".14" stop-color="${light}"/><stop offset=".43" stop-color="${hot}"/><stop offset=".49" stop-color="${mid}"/><stop offset=".51" stop-color="${light}"/><stop offset=".88" stop-color="${mid}"/><stop offset="1" stop-color="${shadow}"/></linearGradient>
<linearGradient id="rim" x2=".3" y2="1"><stop stop-color="white"/><stop offset=".32" stop-color="${hot}"/><stop offset=".7" stop-color="${shadow}"/><stop offset="1" stop-color="${hot}"/></linearGradient>
<radialGradient id="ground"><stop stop-color="${mid}"/><stop offset=".63" stop-color="${base}"/><stop offset="1" stop-color="#090912"/></radialGradient>
<radialGradient id="flare"><stop stop-color="white"/><stop offset=".28" stop-color="${hot}"/><stop offset="1" stop-color="${mid}" stop-opacity="0"/></radialGradient>
<g id="word" fill-rule="evenodd">${letters}</g>
<g id="shine"><circle r="16" fill="url(#flare)"/><path d="M-18 0L-2 -1.6L0 -13L2 -1.6L18 0L2 1.6L0 13L-2 1.6Z" fill="white"/></g></defs>
<rect x="1" y="1" width="126" height="126" rx="15" fill="url(#ground)" stroke="${base}" stroke-width="2"/>
<g transform="rotate(-7 64 64)">`;
for(let i=0;i<36;i++)s+='<path transform="translate('+(11+i*47%107)+' '+(i%2?13+i*11%26:91+i*17%25)+') rotate(-22) scale('+(0.25+i%5*.16)+')" d="M-4 0L1 -1L3 0L0 1Z" fill="'+(i%3?mid:light)+'"/>';
for(let i of [0,180])s+=`<g transform="rotate(${i} 64 64)"><path d="M6 45L106 17L92 29L119 26L89 46Z" fill="${shadow}"/><path d="M7 44L106 17L76 34Z" fill="url(#face)"/><path d="M21 39L106 17L67 30Z" fill="${light}"/><path d="M36 30L76 15L62 23ZM83 36L120 25L99 36Z" fill="${mid}"/></g>`;
s+=`<g transform="translate(64 62) skewX(-12) translate(-54 -22)" stroke-linejoin="round">
<use href="#word" y="5" stroke="#07030a" stroke-width="6"/>
<use href="#word" stroke="#07030a" stroke-width="6"/>
<use href="#word" y="5" stroke="${shadow}" stroke-width="1.6"/>
<use href="#word" y="3" stroke="${base}" stroke-width="2"/>
<use href="#word" stroke="url(#rim)" stroke-width="2" fill="url(#face)"/>
<use href="#word" fill="url(#face)" stroke="${light}" stroke-opacity=".42" stroke-width=".6"/></g>
<use href="#shine" transform="translate(39 40) scale(.95)"/><use href="#shine" transform="translate(97 85) scale(.57)"/></g></g>`;
return s;
}
const rows=[
[42,'공격력','ffa412','ae4306',damageLabel(false)],
[92,'총 데미지','ff3733','960523',damageLabel(true)],
[43,'공격속도','5feeff','0058da',P('M10 73Q-6 8 88 5Q18 17 10 73Z')+P('M14 91Q5 27 91 14Q27 36 14 91Z')+P('M27 93Q34 39 94 28Q49 49 27 93Z','#05b8ff')+'<g transform="translate(14 13) scale(.87)">'+blade+'</g>'+star(82,25,10)],
[44,'마법공격력','69eaff','153aff',[0,1].map(i=>'<g transform="translate('+(i?35:-1)+' '+(i?9:0)+') scale(.67 .89)">'+L(bolt,'#1754ff',10)+P(bolt,'url(#metal)','#67eeff',2)+P('M52 9H86L56 14 31 49 47 47 19 95 40 56 21 59Z','white')+star(47,47,12)+'</g>').join('')],
[46,'크리율','ff4772','a00635',ring(32,'#650e2d',10)+ring(32,'url(#metal)',6)+ring(23,'#ff7288',1)+[0,90,180,270].map(a=>'<g transform="rotate('+a+' 50 50)">'+P('M45 5H55L53 26 50 34 47 26Z','url(#metal)','#490a29',1.5)+'</g>').join('')+P('M50 29 56 44 71 50 56 56 50 71 44 56 29 50 44 44Z','#ffcb60')+star(50,50,19)],
[100,'멀티 타겟','38ddff','1557ce',[0,1].map(i=>'<g transform="'+(i?'translate(0 100) scale(1 -1)':'')+'">'+P('M7 50 35 43 55 22 46 12 90 9 79 46 68 35 43 54 7 53Z','url(#metal)','#051a44',2)+P('M7 50 35 43 55 22 46 12 90 9 55 16 61 23 38 47Z','#edffff')+'</g>').join('')+P('M4 50 20 43 37 50 20 57Z','white')],
[51,'목숨 보너스','61fa91','008255',P('M50 93C40 83 4 58 4 32C4 9 32 1 50 20C68 1 96 9 96 32C96 58 60 83 50 93Z','url(#deep)','#6dffc1',2)+P('M6 36 18 15 32 13 50 24 23 23 12 45 50 87 20 63Z','#a3ffce88')+P('M41 26H59V40H74V58H59V73H41V58H26V40H41Z','url(#metal)','#003d32',3)+P('M41 26H59L54 31H46V45H31L26 40H41Z','white')+star(74,14,10)],
['infinity','무한 특성','46fdd7','018292',L(inf,'#002326',20)+L(inf,'url(#metal)',15)+L(inf,'#efffff',2)+star(26,29,8)]
]
return Object.fromEntries(rows.map(([id,,c,d,shape])=>[id,['#'+c,'#'+d,'<g transform="scale(.48)">'+shape+'</g>']]))
 })();
 const path=(d,fill='',stroke='',w=1.5)=>'<path d="'+d+'"'+(fill?' fill="'+fill+'"':'')+(stroke?' stroke="'+stroke+'" stroke-width="'+w+'"':'')+'/>';
 const line=(d,c='#fff',w=2)=>path(d,'none',c,w);
 const star=(x,y,r=5)=>'<path transform="translate('+x+' '+y+') scale('+r/6+')" fill="white" d="M0-6 1.5-1.5 6 0 1.5 1.5 0 6-1.5 1.5-6 0-1.5-1.5Z"/>';
 const text=(word,x,y,size,color='#fff',edge='#061020')=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" style="font:900 '+size+'px Arial,sans-serif;letter-spacing:-.6px" fill="'+color+'" stroke="'+edge+'" stroke-width="2.7" paint-order="stroke">'+word+'</text>';
 const colors={gold:['#ffd257','#ad4500'],blue:['#60dfff','#0755dc'],pink:['#ff6c9d','#bd1749'],green:['#afff68','#168a47'],ice:['#7affee','#007c99'],purple:['#d1a0ff','#7328e6'],orange:['#ff9955','#bc2a0d'],silver:['#d8f3ff','#436795']};
 const art=(tone,shape)=>[...colors[tone],shape];
 const white='#fff',ink='#091127',glow='currentColor';
 const shield=path('M24 4 42 11 39 29Q34 39 24 44Q13 39 9 29L6 11Z','',white)+path('M24 9 37 14 34 28Q31 35 24 39Z',ink)+path('M9 13 24 7V11L12 16Z',white)+path('M24 5 24 42 13 34 9 26 7 12Z','#ffffff40')+line('M10 13 24 8 38 13','#fff',1);
 const ticket=path('M4 11H44V19Q36 24 44 29V37H4V29Q12 24 4 19Z','',white)+line('M33 14V17M33 22V26M33 31V34',ink,2)+path('M7 14 28 14 7 32Z','#fff4')+line('M8 33H28M8 15H28','#fff9cd',1)+star(9,14,4);
 const coin=path('M5 22A17 17 0 1 1 39 22A17 17 0 1 1 5 22Z','',white)+line('M10 22a12 12 0 1 0 24 0a12 12 0 1 0-24 0', '#9a4905',1.8);
 const hero=path('M3 43 6 32 17 27 18 23 15 18 15 11 19 6 29 6 33 11 33 18 30 23 31 27 42 32 45 43Z',ink,glow,2)+path('M17 12 21 7 29 8 32 12 25 11 17 15ZM5 41 8 33 17 29 23 39 13 35ZM43 41 40 33 31 29 25 39 35 35Z')+line('M18 16 22 18M30 16 26 18',white,1.6)+path('M19 23 24 25 29 23 24 29Z',glow);
 const empowered=path('M2 35 5 10 11 19 13 3 20 12 25 1 32 13 39 6 38 23 46 13 44 37Z','url(#deep)')+hero+star(11,13,6)+star(38,8,4);
 const guarded=shield+path('M24 8 38 14 35 28 24 39 13 28 10 14Z',ink)+'<g transform="translate(8 7) scale(.67)">'+hero+'</g>';

 const mineral=path('M6 29 5 15 13 19 18 27 17 11 25 3 30 13 28 25 37 14 43 14 39 31 25 42 13 38Z','',white)+path('M25 3 25 38 18 11ZM6 16 18 31 22 40 11 30ZM42 15 26 39 36 19Z','#0a5cb6')+path('M19 11 25 4 27 16ZM6 17 12 20 13 27ZM36 16 42 15 37 21Z',white)+path('M25 4 23 30 18 12ZM38 16 26 35 32 32Z','#dfffff')+path('M25 4 29 14 24 34ZM6 17 14 21 19 35Z','#144fbc')+star(26,9,4);
 const gas=path('M9 15Q10 4 24 4Q38 4 39 15V34Q24 49 9 34Z','url(#deep)','#115328',2)+[29,19,9].map(y=>'<g transform="translate(0 '+y+')">'+path('M8 0Q24 12 40 0V6Q24 18 8 6Z','#084031','#07202c',1)+path('M9 0Q24 10 39 0L37 5Q24 14 11 5Z','','#cbff91',.7)+line('M13 4 18 6',white,1.2)+'</g>').join('')+path('M9 10Q11 2 24 2Q37 2 39 10Q24 22 9 10Z','#10372b','#d5f7d6')+path('M14 10Q24-2 34 10Q24 18 14 10Z','#91ff38')+star(19,8,5);
 const gem=path('M24 3 41 14 38 34 24 45 10 34 7 14Z','#b20720','#ffa57f',1.4)+path('M8 14 24 4 40 14 24 20Z','#ff7863')+path('M8 14 24 20 12 33Z','#ff2637')+path('M40 14 24 20 36 33Z','#790424')+path('M24 20 36 33 24 44 12 33Z','#e60019')+path('M24 20 24 44 13 33Z','#ff5837')+line('M9 14 24 20 39 14M24 4 17 14 24 20 32 14 24 4','#ffad8a',1)+star(16,13,7);
 const bolt=path('M24 3H39L27 20H37L12 45 19 28H9Z','',white,1.5)+path('M24 3H39L20 24H15Z',white);
 const rank=path('M3 21 21 21 21 40 12 46 3 40Z','#213444','#a2bbd2')+text('D',12,38,16)+path('M19 4 44 4 43 24 32 32 20 24Z','url(#gold)','#fff5bc')+path('M22 7H41L40 22 32 28 23 22Z','#4a2606')+text('S',32,23,19,'#ffed81')+path('M4 18 13 7 21 18 16 16V20H10V16Z','#fbcb45')+star(41,6,4);
 const rankLock=line('M13 21V15A11 11 0 0 1 35 15V21','#a9f7ff',5)+path('M7 18H41V38L24 45 7 38Z','','#b0fcff')+path('M11 21H37V35L24 41 11 35Z','#092039')+text('S',24,37,20,'#ffe076')+star(33,7,4);
 const unit=path('M9 24 6 14 15 6 33 6 42 14 39 24 34 24 33 35 24 42 15 35 14 24Z','',white)+path('M10 16 24 20 38 16 33 25 24 29 15 25Z',ink)+line('M14 19 22 22M34 19 26 22','#87ffff',3)+path('M24 28 29 35 24 38 19 35Z',ink);
 const sparkle=star(37,10)+star(9,35,3);
 const wings=path('M3 10 21 20 23 37 14 32 6 22 15 26 6 18ZM45 10 27 20 25 37 34 32 42 22 33 26 42 18Z','',white);
 const xp=text('XP',24,31,23);
 const mana=path('M24 8Q46 34 24 38Q2 34 24 8Z','url(#deep)','#70eaff',1.5)+path('M17 28Q19 19 24 15Q20 26 23 34Z','#ccffff')+[0,180].map(a=>'<g transform="rotate('+a+' 24 24)">'+path('M5 27Q5 3 32 4Q14 7 11 21L16 19 8 33 2 20Z','','#8cf2ff',.8)+'</g>').join('')+star(28,26,5);
 const critical=path('M5 42 10 25 4 21 17 19 16 5 23 15 32 5 29 18 44 16 33 24 43 32 27 29 23 44 18 33Z','','#84edff',1)+path('M6 41 15 23 44 3 25 31Z','#0e53c8',white,1)+path('M6 41 18 25 44 3 22 29Z',white)+star(21,25,8);
 const tri=path('M6 9 19 15 24 21 36 8 32 20 44 18 31 30 37 41 23 34 12 42 16 30 3 29 14 22Z','#7224cc')+line('M6 10 23 24 11 39M23 24 38 9M23 24 37 38','#935bff',6)+line('M6 10 23 24 11 39M23 24 38 9M23 24 37 38','#e0d8ff',2)+star(23,24,10)+star(6,10,5)+star(38,9,6)+star(11,39,5)+star(37,38,5);

 const swap= [0,180].map(a=>'<g transform="rotate('+a+' 24 24)">'+path('M20 6C4 8 0 28 10 37L5 42 21 40 17 25 13 31C7 24 10 12 20 10Z','','#c4fafa',1)+line('M19 7C6 10 2 24 9 34',white,1.5)+path('M6 41 20 39 17 28 16 36Z','#048393')+star(20,8,5)+'</g>').join('');
 const bank=path('M4 16 24 4 44 16V19H4ZM7 36H41V39H7ZM4 41H44V44H4Z','',white)+line('M11 21V34M20 21V34M29 21V34M37 21V34',glow,5)+star(24,13,4)+path('M10 15 24 7 38 15Z','#7b390a')+star(24,12,4)+line('M9 22V33M18 22V33M27 22V33M36 22V33','#ffbb35',2);
 const running=path('M18 6H34L29 25 43 31 45 37 33 41 9 35 15 24Z','','#aaeaff')+path('M15 23 27 22 30 29 41 32 28 34 19 29 12 32Z','#0b4089')+line('M10 35 33 41 44 37',white,2.5)+path('M23 17Q10 16 3 6Q4 14 12 18L4 16Q8 23 15 23L10 25Q18 28 23 17Z','#fff3bd','#ffa724',1)+line('M3 39H16M8 43H26','#52caff',2);
 const bow=line('M7 6 10 38 42 41','#b4daff',1.2)+path('M5 3Q39 6 45 44L41 40Q34 13 9 8Z','','#58ecff',1.5)+line('M5 43 37 11',ink,5)+line('M5 43 37 11','#fff9c2',2.5)+path('M29 9 45 3 39 19 36 12Z','#ffcc4f','#fff6ba',1)+path('M5 34 15 28 13 35 20 33 13 42 5 43Z','#5bceff')+star(29,19,4);
 const small=(shape,scale,x,y)=>'<g transform="translate('+x+' '+y+') scale('+scale+')">'+shape+'</g>';
 const flag=line('M10 44V6',white,3)+path('M12 6H42L36 16 42 26H12Z','',white)+path('M13 7H22V16H30V25H22V16H13ZM30 7H40L35 16H30Z',ink);
 const runestone=path('M24 4 40 13V35L24 44 8 35V13Z','',white)+path('M24 8 36 15V33L24 40 12 33V15Z','#32114f')+line('M24 36V12L32 20 17 29M16 15 24 22','#ffd6ff',3);
 const quick=path('M5 24A19 19 0 1 1 24 43Q8 41 5 24Z','#270d26',glow,3)+line('M24 7V11M39 24H42M6 24H10M24 40V42M24 23V13M24 23 35 16','#ffefaf',2.5)+small(hero,.55,9,15)+path('M3 36Q34 40 44 11Q46 39 3 36Z','#ffc153')+star(39,24,5);
 const unitTicket=ticket+small(unit,.46,9,13);
 const skull=path('M24 8 38 14 35 28Q31 35 24 39Q17 35 13 28L10 14Z',ink)+path('M13 21C13 8 35 8 35 21L33 27 29 28 28 34 20 34 19 28 15 27Z','url(#deep)',glow,1)+path('M15 18 23 21Q21 27 16 23ZM33 18 25 21Q27 27 32 23ZM24 23 26 28H22Z',ink)+line('M22 31V35M26 31V35',ink,1.5)+star(18,21,3);
 const main={
 atk:featured[42],speed:featured[43],aim:featured[46],dmg:featured[92],magic:featured[44],
 rare:['#68ffd6','#07858e',`
    <path d="M5 21 13 12H33L41 21 23 41Z" stroke="#a6ffe8" stroke-width="1.3"/>
    <path d="M5 21H41L31 22 23 41 15 22Z" fill="#1689a3"/>
    <path d="M15 21 23 12 31 21 23 39Z" fill="#8cf9d5"/>
    <path d="M5 21 13 12 15 21ZM15 21 23 12 31 21Z" fill="white"/>
    <path d="M23 21H31L23 39Z" fill="#1acdaa"/>
    <path d="M36 3 38 10 45 12 38 14 36 21 34 14 27 12 34 10Z" fill="white" stroke="#08535e"/>`],
 pierce:['#bf9aff','#5733cf',`
    <path d="M22 5 39 11V22Q38 35 22 43Q7 35 6 22V11Z" stroke="#ded3ff" stroke-width="1.5"/>
    <path d="M22 10 34 14V22Q33 32 22 38Z" fill="#4b278b"/>
    <path d="M22 10 10 14V22Q11 32 22 38Z" fill="#8c61e5"/>
    <path d="M4 39 27 16 23 14 45 4 35 26 33 22 8 43Z" stroke="#221345" stroke-width="3" paint-order="stroke" fill="#fff"/>
    <path d="M4 39 45 4 29 19Z" fill="#84e2ff"/>
    <path d="m19 17-3-6m10 19 3 5m-7-5-2 6" stroke="#fff" stroke-width="1.5"/>`],
 exchange:art('silver',swap),run:art('blue',running),
 range:art('blue',bow),
 crystal:art('blue',mineral),fuel:art('green',gas),life:featured[51],
 xp:art('blue',wings+xp),interest:art('gold',coin+text('%',22,29,20)),
 upgrade:art('gold',empowered),failure:art('blue',guarded),rank:art('gold',rank),
 reset:art('ice',rankLock),goldCard:art('gold',path('M8 4H36V42H8Z','',white)+path('M12 9H32V37H12Z','#84430a')+path('M14 17Q15 10 22 10Q31 10 30 18Q30 22 25 24V27H19V21Q28 17 22 15Q20 15 19 18ZM19 30H25V35H19Z','#ffdf63','#fff5ca',.8)+star(32,11,6)),
 crit:art('blue',critical),multiCrit:art('purple',tri),lottery:art('gold',unitTicket),
 bank:art('gold',bank),race:art('orange',flag+text('XP',27,41,17)),armor:art('orange',shield+line('M26 6 17 21 29 19 19 40',ink,4)),
 recharge:art('blue',mana),limit:art('ice',line('M7 8H41M7 39H41',glow,2)+star(33,8,4)+xp),
 xpDraw:art('purple',ticket+text('XP',20,30,15)),energy:art('blue',bolt),sp:art('gold',bank+text('SP',24,31,17)),
 sxd:art('pink',wings+star(24,10,6)+text('SXD',24,31,19,'#ffdf84')),haste:art('pink',quick),
 split:featured[100],splitCrit:art('pink',featured[100][2]+star(31,12,6)+star(31,36,6)),
 rune:art('purple',runestone),stone:['#ff5142','#92031b',gem],
 barrier:art('blue',shield+line('M12 18H36M14 25H34M18 32H30',glow,2)),
 vip:art('gold',path('M4 8 16 15 24 3 32 15 44 8 37 24H11Z','url(#gold)','#ffe898')+path('M24 11 29 17 24 23 19 17Z','#e73223','#fff6a5',1)+star(22,15,3)+line('M10 42H38',glow)+text('VIP',24,38,19,'#ffdb77')),
 protect:art('ice',shield+small(unit,.56,10,11)),
 abyss:art('blue',shield+skull),
 decay:art('orange',shield+skull)
 };
 const badges={
 up:path('M37 29 45 38H40V45H34V38H29Z','#85ffab'),
 down:path('M37 45 45 36H40V29H34V36H29Z','#ff8884'),
 plus:line('M37 31V43M31 37H43','#88ffe3',4),
 team:path('M29 43V40Q34 32 39 40V43Z M31 33a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M39 34a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0 M39 38Q46 36 46 43H41Z','#b7eaff'),
 kill:path('M30 36A7 7 0 0 1 44 36V39L41 40V44H33V40L30 39Z','#ffd1c0')+line('M33 35 35 36M41 35 39 36',ink,2.5),
 double:text('×2',37,42,15,'#ffe077'),draw:star(37,37,8),
 max:line('M31 31H43M31 42 37 35 43 42','#9deeff',3),
 inf:text('∞',37,43,21,'#a5ff80'),E:text('E',37,43,17,'#b2ff63'),
 A:path('M28 37Q37 24 46 37Q37 50 28 37Z','#80cdff')+path('M37 31 40 37 37 43 34 37Z',ink)
 };
 const rows=[
 'atk speed magic exchange',
 'aim run range crystal:plus fuel:plus life',
 'atk:II speed:II magic:II fuel:up xp:plus interest upgrade:plus crystal:draw',
 'atk:III speed:III magic:III rank upgrade:up failure:down reset goldCard:up',
 'aim:II run:II crit multiCrit lottery:up fuel:draw bank:double race',
 'range:II armor:down lottery:up recharge crystal:kill fuel:kill limit xpDraw:plus',
 'atk:team speed:team aim:team exchange:team energy:max sp energy:kill xp:kill',
 'dmg atk:IV speed:IV aim:III upgrade:double reset:II sxd haste',
 'split split:up splitCrit crit:II multiCrit:II rune:up limit:II xp:kill:II',
 'atk:inf speed:inf crit:inf haste:inf xpDraw:inf stone:double stone:up barrier:down',
 'vip',
 'atk:E speed:E aim:E crit:E multiCrit:E armor:E crystal:E protect:E',
 'atk speed aim rare dmg pierce',
 'abyss decay atk:A speed:A dmg:A haste:A crit:A rare:A'
 ].join(' ').split(' ');
 return {infinity:featured.infinity,...Object.fromEntries(rows.map((entry,i)=>{
   const row=i+42;
   const [symbol,mark,tier]=entry.split(':');
   const [light,dark,shape]=main[symbol];
   const badge=mark ? path('M31 27H48V48H27V31Z','#060e19',light,.85)+
     (badges[mark] || text(mark,37,42,15,'#ffe4a4')):'';
   const art=(mark?small(shape,.81,0,0):shape)+badge+
     (tier?text(tier,9,45,13,'#ffe4a4'):'');
   return [row,row===78?[...colors.ice,art]:[light,dark,art]];
 }))};
})();
function traitEmblem(type,name,row,key=row){
const [light,dark,art]=skillSymbols[row],c=light.slice(1),d=dark.slice(1);
const tag=row===116?'i':'span';
const shape='<g fill="url(#metal)" stroke-linejoin="round" stroke-linecap="round" transform="scale(2.08333333)">'+art+'</g>';
const gradient=(key,a)=>'<linearGradient id="'+key+'" x2=".27" y2="1">'+a.map((v,i)=>'<stop offset="'+i/(a.length-1)+'" stop-color="#'+v+'"/>').join('')+'</linearGradient>'
let bg='<rect width="100" height="100" rx="8" fill="#02070c"/><rect width="100" height="100" rx="8" fill="url(#bg)"/>'
if(row!=='infinity')bg+='<path fill="#'+c+'aa" d=" M37 19l2 -2 -1 4Z M74 38l3 -3 -1 4Z M13 57l4 -4 -1 4Z M50 76l1 -5 -1 4Z M87 95l2 -1 -1 4Z M26 17l3 -2 -1 4Z M63 36l4 -3 -1 4Z M2 55l1 -4 -1 4Z M39 74l2 -5 -1 4Z M76 93l3 -1 -1 4Z M15 15l4 -2 -1 4Z M52 34l1 -3 -1 4Z M89 53l2 -4 -1 4Z M28 72l3 -5 -1 4Z M65 91l4 -1 -1 4Z M4 13l1 -2 -1 4Z M41 32l2 -3 -1 4Z M78 51l3 -4 -1 4Z M17 70l4 -5 -1 4Z M54 89l1 -1 -1 4Z M91 11l2 -2 -1 4Z M30 30l3 -3 -1 4Z M67 49l4 -4 -1 4Z M6 68l1 -5 -1 4Z "/>';
return '<'+tag+' class="emblem'+(row>=125&&row<=130?' rpIcon':'')+'" aria-hidden="true">'+('<svg style="color:'+light+'" viewBox="0 0 100 100"><defs><radialGradient id="bg"><stop stop-color="#'+d+'"/><stop offset=".67" stop-color="#'+d+'" stop-opacity=".31"/><stop offset="1" stop-color="#'+d+'" stop-opacity=".08"/></radialGradient>'+gradient('metal',['ffffff',c,'dcf3ff',c,d])+(art.includes('url(#deep)')?gradient('deep',[c,d,'0a0e20']):'')+(art.includes('url(#gold)')?gradient('gold',['fffacd','ffca47','ac4517','ffbf37']):'')+'</defs>'+bg+shape+'<rect x=".75" y=".75" width="98.5" height="98.5" rx="8" stroke="#'+c+'48" fill="none" stroke-width="1.5"/></svg>').replace(/id="/g,'id="s' +key+'-').replace(/url\(#/g,'url(#s' +key+'-').replace(/href="#/g,'href="#s'+key+'-')+'</'+tag+'>'
}

const traitGlyph=path=>'<svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
function initTraitNavigation(body,groups){
  const make=(tag,cls,...nodes)=>{const el=document.createElement(tag);el.className=cls;el.append(...nodes);return el};
    const nav=document.createElement('nav');nav.id='tierNav';nav.setAttribute('aria-label','특성 등급');
  const bar=document.createElement('div');
  bar.id='traitSteps';
  const steps=make('div','tierSteps');
  steps.setAttribute('role','group');
  steps.setAttribute('aria-label','다음 한 번만 추가 투자');
  for(const amount of [10,50]){
   const btn=make('button','',make('b','', '+'+amount),' 투자');
   btn.type='button';
   btn.value=amount;
   btn.title='선택 후 원하는 특성의 ＋를 누르면 한 번만 '+amount+'개 투자';
   btn.setAttribute('aria-pressed','false');
   btn.onclick=()=>{
    const on=btn.getAttribute('aria-pressed')!=='true';
    for(const choice of steps.children)choice.setAttribute('aria-pressed',String(on && choice===btn));
   };
   steps.append(btn);
  }
  bar.append(steps);
  const help=make('button','tierHelp');
  help.type='button';
  help.setAttribute('aria-controls','stepGuide');
  help.innerHTML=traitGlyph('M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0 M9 9a3 3 0 1 1 4.5 2.6Q12 12.4 12 14 M12 17h.01')+'사용법';
  const guide=make('section','stepGuide');
  guide.id='stepGuide';
  guide.hidden=true;
  guide.setAttribute('aria-labelledby','stepGuideTitle');
  guide.innerHTML=`<header class="trait-limit-guide-heading">
   <h3 class="workspace-section-title" id="stepGuideTitle">특성 투자 사용법</h3>
   <button type="button" class="additional-settings-button inline-guide-trigger"><svg class="ui-command-glyph" aria-hidden="true" viewBox="0 0 24 24"><use href="#dpsUiBackGlyph"/></svg><span>뒤로가기</span></button>
  </header>
  <div class="sanctuary-guide-body">
   <section class="guide-step">
    <h3 class="guide-step-heading"><span class="guide-step-number" aria-hidden="true">01</span>수량과 효과</h3>
    <p>숫자를 눌러 수량을 직접 입력하거나 <b>−</b>와 <b>＋</b>로 하나씩 조절하세요.</p>
    <p>아이콘 아래에서 투자 전 <b>1회 효과</b>와 투자 후 <b>누적 효과</b>를 확인하세요.</p>
   </section>
   <section class="guide-step">
    <h3 class="guide-step-heading"><span class="guide-step-number" aria-hidden="true">02</span>빠른 투자</h3>
    <p><b>+10 투자</b> 또는 <b>+50 투자</b>를 선택하고 특성의 <b>＋</b>를 누르세요. 최대 수량이 50 이상인 특성에만 적용됩니다.</p>
    <p class="guide-emphasis">예시　5개 → +10 투자 → ＋ 클릭 → 15개</p>
    <p>같은 버튼을 다시 누르면 취소됩니다. 한 번 투자하면 1개씩 조절할 수 있습니다.</p>
   </section>
   <section class="guide-step">
    <h3 class="guide-step-heading" id="stepKeyHeading"><span class="guide-step-number" aria-hidden="true">03</span>PC 단축키</h3>
    <p>아래 키를 누른 채 <b>−</b> 또는 <b>＋</b>를 클릭하세요.</p>
    <table aria-labelledby="stepKeyHeading"><thead><tr><th scope="col">조절 단위</th><th scope="col">Windows</th><th scope="col">Mac</th></tr></thead>
    <tbody><tr><th scope="row">10개씩</th><td><kbd>Shift</kbd></td><td><kbd>Shift</kbd></td></tr>
    <tr><th scope="row">50개씩</th><td><kbd>Ctrl</kbd></td><td><kbd>⌘</kbd></td></tr></tbody></table>
   </section>
   <section class="guide-step">
    <h3 class="guide-step-heading"><span class="guide-step-number" aria-hidden="true">04</span>구간 마스터와 초기화</h3>
    <p><b>구간 마스터</b>를 누르면 현재 구간의 특성에 최대치까지 투자합니다. <b>초기화</b>를 두 번 누르면 이 구간의 투자만 취소됩니다.</p>
   </section>
  </div>`;
  const back=guide.querySelector('button');
  help.onclick=()=>{
   guide.hidden=false;
   back.focus({preventScroll:true});
  };
  back.onclick=()=>{
   guide.hidden=true;
   help.focus({preventScroll:true});
  };
  const limits=document.getElementById('traitWorkspacePanel0');
  const limitIcons={traitLimitAS:43,traitLimitCRI:46,traitLimitMagicAP:44,traitLimitMultiTarget:100,traitLimitLifeBonus:51,traitLimitInfinite:'infinity'};
  for(const field of limits.querySelectorAll('.trait-limit-field')){
   const control=field.querySelector('input,select');
   const title=field.firstElementChild;
   const row=limitIcons[control.id];
   title.insertAdjacentHTML('afterbegin',traitEmblem(null,null,row,'limit'+row));
   if(control.tagName==='INPUT')continue;
   const toggle=make('button','limitSwitch',title,make('span','limitState'),make('span','limitTrack'));
   toggle.type='button';
   toggle.setAttribute('role','switch');
   toggle.setAttribute('aria-labelledby',title.id);
   toggle.dataset.limitSelect=control.id;
   field.append(toggle);
  }
  syncTraitLimitControlPresentation();
  body.before(bar,help,make('div','tierRail',nav),guide);
  const original=document.getElementById('donationBuffType');
  const donationTitle=make('strong','donationTitle','나눔 혜택');
  bar.after(donationTitle);
  const shared=make('section','sharedDonationRow');
  const badge=make('div','sigil');
  badge.innerHTML=traitEmblem(null,null,116);
  const status=make('strong','');
  status.id='sharedDonationName';
  status.setAttribute('aria-live','polite');
  const buff=SYSTEM_COMMON_BUFFS.shareUser;
  const info=make('div','donationInfo',badge,status);
  const benefits=make('div','donationStats');
  for(const [name,amount] of [['공격력',buff.ad],['공격속도',buff.as],['크리 확률',buff.cri]]){
   benefits.append(make('div','',name,make('b','','+'+amount)));
  }
  const choices=make('div','');
  choices.id='sharedDonation';
  choices.setAttribute('role','group');
  choices.setAttribute('aria-label','나눔 혜택 선택');
  for(const option of original.options){
   const cost=option.value==='sp'?'−'+fullNumber(DONATION_BUFF_SP_COST)+' SP':option.value==='paid'?'비용 무료':'';
   const btn=make('button','',option.textContent,make('span','',cost));
   btn.type='button';
   btn.value=option.value;
   btn.onclick=()=>{
    if(original.value===btn.value)return;
    original.value=btn.value;
    original.dispatchEvent(new Event('change',{bubbles:true}));
   };
   choices.append(btn);
  }
  shared.append(info,benefits,make('h3','','혜택 선택'),choices);
  body.append(shared);
  syncDonationBuffControl();
  function select(i){
   const group=groups[i];
   clearConfirmAction();
   bar.querySelector('.tierCommands')?.remove();
   const donation=i===groups.length;
   shared.hidden=donationTitle.hidden=!donation;
   bar.hidden=donation;
   if(!donation)bar.prepend(commands[i]);
   const eligible=group?.querySelector('.canBoost');
   for(const choice of steps.children){
    choice.disabled=!eligible;
    choice.setAttribute('aria-pressed','false');
   }
   nav.lastElementChild.setAttribute('aria-pressed',donation);
   groups.forEach((g,j)=>{g.classList.toggle('selected',i===j);nav.children[j].setAttribute('aria-pressed',i===j)});
  }
  const commands=groups.map(g=>g.querySelector('.tierCommands'));
  [...groups.map(g=>g.dataset.tier),'나눔 혜택'].forEach((name,i)=>{
   const btn=make('button','',name);
   btn.onclick=()=>select(i);nav.append(btn);
  });
  select(0);
  }
function buildTraitBoard(body) {
  const shortcutHint = '클릭 1개 · Shift + 클릭 10개 · Ctrl 또는 ⌘ + 클릭 50개';
  const traitsByTier = new Map(TIERS.map((tier) => [tier, []]));
  for (const trait of TRAITS) {
    if (trait[0] !== 116) traitsByTier.get(trait[2])?.push(trait);
  }
  body.innerHTML = TIERS.map((tier, tierIndex) => {
    const tierTraits = traitsByTier.get(tier);
    const rows = tierTraits
      .map(([row, name, , type]) => {
        const mx = TMAX[row] || 999;
        return `<article class="trait-invest-card skillLine${mx>=50?' canBoost':''}" data-trait-id="${row}">
          <div class="sigil">${traitEmblem(type,name,row)}<span class="trait-effect-text"></span></div>
          <div class="identity"><div class="tr-name"><span class="gameTitle${name.length>=9?' longTitle':''}">${gameTitle(row,escapeHtml(name))}</span></div><span class="trait-cost-chip"></span></div>
          <div class="socket" aria-label="${escapeHtml(name)} 투자 조절">
            <button type="button" class="ui-step-btn" data-action="traitAdjust" title="${shortcutHint}" data-row="${row}" data-delta="-1" aria-label="${escapeHtml(name)} 1 환불">${traitGlyph('M5 12H19')}</button>
            <label class="level"><input class="tv-input" type="text" inputmode="numeric" data-row="${row}" aria-label="${escapeHtml(name)} 현재 투자"><span class="trait-max-val">/ ${mx}</span></label>
            <button type="button" class="ui-step-btn" data-action="traitAdjust" title="${shortcutHint}" data-row="${row}" data-delta="1" aria-label="${escapeHtml(name)} 1 투자">${traitGlyph('M5 12H19 M12 5V19')}</button>
            <button type="button" class="trait-master-btn" aria-label="${escapeHtml(name)} 마스터" data-action="traitMax" data-row="${row}">${traitGlyph('M5 12l7-6 7 6M5 18l7-6 7 6')}마스터</button>
          </div>
        </article>`;
      }).join('');
    return `<section class="trait-group trait-tier-panel" data-tier-index="${tierIndex + 1}" data-tier="${tier}">
      <div class="tierCommands">
        <button type="button" class="master" data-action="masterTier" data-tier="${tier}">${traitGlyph('M12 1 22 8V13L12 6 2 13V8Z M12 9 22 16V21L12 14 2 21V16Z M12 17 15 20 12 23 9 20Z')}<span>구간 마스터</span></button>
        <button type="button" class="reset ui-reset-btn" data-action="resetTier" data-tier="${tier}">${traitGlyph('M3 4v6h6 M3 10a9 9 0 1 1 2 8')}<span>초기화</span></button>
      </div>
      <div class="trait-invest-list">${rows}</div>
    </section>`;
  }).join('');
  return traitsByTier;
}
const traitBoardNodes = new WeakMap();
function updateTraits() {
  const body = $('traitBody');
  if (!body) return;
  let cached = traitBoardNodes.get(body);
  if (!cached || !cached.groups[0]?.panel.isConnected) {
    const traitsByTier = buildTraitBoard(body);
    const panelsByTier = new Map(Array.from(body.children, (el) => [el.dataset.tier, el]));
    cached = {
      groups: TIERS.map((tier) => {
        const panel = panelsByTier.get(tier);
        return {
          panel,
          master: panel.querySelector('[data-action=masterTier]'),
          reset: panel.querySelector('[data-action=resetTier]'),
          traits: traitsByTier.get(tier).map((trait) => {
            const card = panel.querySelector(`[data-trait-id="${trait[0]}"]`);
            return {
              trait,
              card,
              name: card.querySelector('.tr-name'),
              input: card.querySelector('.tv-input'),
              cost: card.querySelector('.trait-cost-chip'),
              effect: card.querySelector('.trait-effect-text'),
              buttons: [...card.querySelectorAll('button')],
            };
          }),
        };
      }),
    };
    traitBoardNodes.set(body, cached);
    initTraitNavigation(body,cached.groups.map(g=>g.panel));
  }
  const abyss = isAbyssDifficulty();
  const text = (el, value) => {
    if (el.textContent !== value) el.textContent = value;
  };
  const teamMultiplier = !isSoloStartDifficulty() ? effectiveTeamCount() : 1;
  for (const group of cached.groups) {
    let canInvest = false, canReset = false;
    for (const { trait, card, name, input, cost, effect, buttons } of group.traits) {
      const [row, , , type] = trait,
        n = INV[row] || 0,
        mx = TMAX[row] || 999,
        isMax = n >= mx;
      if (!isMax) canInvest = true;
      if (n > 0) canReset = true;
      card.classList.toggle('is-mastered', isMax);
      const currency = resourceKindForRow(row);
      const unit = currency === 'SOUL' ? '혼' : currency || '비용';
      const coopOnly = row === 45 && !isCoopMode();
      const price = isMax ? '' : coopOnly ? '협동전 전용' : fullNumber(nextCost(row));
      if (cost.dataset.unit !== unit) cost.dataset.unit = unit;
      if (cost.dataset.price !== price) cost.dataset.price = price;
      text(cost, isMax ? '마스터 완료' : coopOnly ? price : '다음 투자 · ' + price);
      cost.classList.toggle('is-complete', isMax);
      if (input.value !== String(n)) input.value = String(n);
      const currentRate = traitUnitRate(trait, abyss);
      const displayEffect = traitBadgeValue(trait, n, currentRate, teamMultiplier);
      if (effect.textContent !== displayEffect) {
        effect.textContent = displayEffect;
        effect.classList.toggle('long-value', displayEffect.length >= 7);
      }
      let description;
      if (displayEffect) {
        const kind = row === 64 ? '강화 성공 보정치' : row === 65 ? '실패당 추가 보정치' : row === 131 ? '심연 중첩' : trait[1];
        const prefix = row === 113 ? '당첨 시' : n ? '누적 효과' : '1회 기본 효과';
        description = prefix + ' · ' + kind + ' ' + displayEffect;
      } else {
        description = traitEffectText(row, type, currentRate);
      }
      if (effect.title !== description) effect.title = description;
      if (name.title !== description) name.title = description;
      for (const button of buttons) {
        const disabled = button.dataset.delta === '-1' ? n <= 0 : isMax;
        if (button.disabled !== disabled) button.disabled = disabled;
      }
    }
    if (group.master.disabled === canInvest) group.master.disabled = !canInvest;
    if (group.reset.disabled === canReset) group.reset.disabled = !canReset;
  }
}
let traitKeyNavInput = null;
/* 10-B · 수동 투자·반복 입력 */
function commitTraitInput(el) {
  const row = +(el && el.dataset ? el.dataset.row : NaN);
  if (!Number.isFinite(row) || el.disabled) return;
  setInv(row, +el.value);
}
function getTraitScrollHost() {
  return qs('.mobile-page-trait.active') || qs('.col-mid') || DPS_BODY;
}
function getNextTraitInputRow(el, dir) {
  const inputs = Array.from(qsa('.tv-input[data-row]:not(:disabled)'));
  const idx = inputs.indexOf(el);
  const nextIndex = Math.max(0, Math.min(inputs.length - 1, idx + dir));
  return +(inputs[nextIndex]?.dataset?.row ?? el?.dataset?.row);
}
function focusTraitInputRow(row, hostScroll, pageX, pageY) {
  const host = getTraitScrollHost();
  const focusNow = () => {
    const next = qs(`.tv-input[data-row="${row}"]`);
    if (!next) return false;
    const panel = next.closest('.trait-tier-panel[data-tier]');
    const nav = $('tierNav');
    if (nav && panel && !panel.classList.contains('selected')) nav.children[Number(panel.dataset.tierIndex) - 1].click();
    try {
      next.focus({ preventScroll: true });
    } catch {
      next.focus();
    }
    if (typeof next.select === 'function') next.select();
    if (host) host.scrollTop = hostScroll;
    DPS_BODY.scrollTo(pageX, pageY);
    return true;
  };
  setTimeout(() => {
    if (!focusNow()) requestAnimationFrame(focusNow);
    traitKeyNavInput = null;
  }, 0);
}
function bindTraitInputEvents() {
  DPS_BODY.addEventListener(
    'change',
    (e) => {
      if (e.target === traitKeyNavInput) return;
      const input = e.target.closest && e.target.closest('.tv-input[data-row]');
      if (input) commitTraitInput(input);
    },
    true
  );
  DPS_BODY.addEventListener(
    'keydown',
    (e) => {
      const input = e.target.closest && e.target.closest('.tv-input[data-row]');
      if (!input || (e.key !== 'Tab' && e.key !== 'Enter')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const dir = e.shiftKey ? -1 : 1;
      const nextRow = getNextTraitInputRow(input, dir);
      const host = getTraitScrollHost();
      const hostScroll = host ? host.scrollTop : 0;
      const pageX = DPS_BODY.scrollLeft, pageY = DPS_BODY.scrollTop;
      traitKeyNavInput = input;
      commitTraitInput(input);
      focusTraitInputRow(nextRow, hostScroll, pageX, pageY);
    },
    true
  );
  DPS_BODY.addEventListener(
    'click',
    (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      const input = target.closest('.tv-input[data-row]');
      if (input) {
        input.select();
        return;
      }
      const card = target.closest('.trait-invest-card[data-trait-id]');
      if (!card || target.closest('button, a, select, textarea, input, [role="button"]')) return;
      const field = card.querySelector('.tv-input[data-row]');
      if (!field || field.disabled || field.readOnly) return;
      field.focus({ preventScroll: true });
      field.select();
    },
    true
  );
}
function adjustTraitBy(row, d, step = 1) {
  row = +row;
  d = +d;
  step = Math.max(1, Math.round(+step || 1));
  if (row === 116 || !Number.isFinite(row) || !Number.isFinite(d) || d === 0) return false;
  const before = INV[row] || 0;
  let applied = 0;
  if (d > 0) {
    applied = setRowToAffordableValue(row, before + step) - before;
    if (applied === 0) showToast('보유 재화가 부족합니다', 'warn');
  } else {
    const next = Math.max(0, before - step);
    applied = before - next;
    INV[row] = next;
  }
  if (applied > 0) {
    commitAppUpdate({ recalculate: 'now' });
    return true;
  }
  return false;
}
let traitHoldTimer = null;
let traitHoldRepeatTimer = null;
let traitHoldSuppressClickUntil = 0;
function stopTraitAdjustHold() {
  if (traitHoldTimer) clearTimeout(traitHoldTimer);
  if (traitHoldRepeatTimer) clearTimeout(traitHoldRepeatTimer);
  traitHoldTimer = null;
  traitHoldRepeatTimer = null;
  traitHoldSuppressClickUntil = Date.now() + 260;
}
function traitStep(e, trigger) {
  const selected = document.querySelector('#traitSteps .tierSteps [aria-pressed=true]');
  const amount = selected && trigger.dataset.delta === '1' && TMAX[trigger.dataset.row] >= 50 ? +selected.value : 1;
  if (amount > 1) selected.setAttribute('aria-pressed', 'false');
  if (e.ctrlKey || e.metaKey) return 50;
  return e.shiftKey ? 10 : amount;
}
function startTraitAdjustHold(trigger, e) {
  if (!trigger || trigger.disabled) return;
  const row = +trigger.dataset.row;
  const delta = +trigger.dataset.delta;
  if (!Number.isFinite(row) || !Number.isFinite(delta) || delta === 0) return;
  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }
  stopTraitAdjustHold();
  const unit = traitStep(e, trigger);
  if (unit > 1) {
    adjustTraitBy(row, delta, unit);
    return;
  }
  let count = 0;
  const every = Math.max(1, DPS_CONFIG.ui.traitHoldAccelEvery || 7);
  const maxStep = Math.max(1, DPS_CONFIG.ui.traitHoldMaxStep || 50);
  const apply = () => {
    const step = Math.min(maxStep, 1 + Math.floor(count / every));
    count++;
    adjustTraitBy(row, delta, step);
  };
  apply();
  traitHoldTimer = setTimeout(function repeat() {
    apply();
    traitHoldRepeatTimer = setTimeout(repeat, DPS_CONFIG.ui.traitHoldRepeatMs || 55);
  }, DPS_CONFIG.ui.traitHoldInitialDelay || 320);
}
function commitTraitInvestmentChange() {
  commitAppUpdate({ recalculate: 'now' });
}
function bindTraitHoldEvents() {
  DPS_BODY.addEventListener(
    'pointerdown',
    (e) => {
      const btn = e.target.closest('[data-action="traitAdjust"]');
      if (!btn || e.button !== 0 || !e.isPrimary) return;
      startTraitAdjustHold(btn, e);
    },
    true
  );
  ['pointerup', 'pointercancel', 'pointerleave', 'blur'].forEach((type) => {
    window.addEventListener(type, stopTraitAdjustHold, true);
  });
}
function setInv(row, val) {
  if (row === 116) return;
  if (isNaN(val) || val < 0) val = 0;
  const wanted = Math.round(val);
  const applied = setRowToAffordableValue(row, wanted);
  if (applied < wanted) showToast('보유 재화 한도까지만 입력되었습니다', 'warn');
  commitTraitInvestmentChange();
}
function adjMax(row) {
  try {
    if (row === 116) return false;
    const before = INV[row] || 0;
    fillRowToBudget(row);
    commitTraitInvestmentChange();
    if ((INV[row] || 0) <= before) showToast('보유 재화가 부족합니다', 'warn');
    return (INV[row] || 0) > before;
  } catch (e) {
    rememberAppIssue('error', '[adjMax failed]', e);
    return false;
  }
}
function forEachTraitInTier(tier, callback) {
  TRAITS.forEach((t) => {
    const row = t[0];
    if (t[2] !== tier || row === 116) return;
    callback(t, row);
  });
}
function masterTier(tier) {
  forEachTraitInTier(tier, (_, row) => fillRowToBudget(row));
  commitTraitInvestmentChange();
}
function resetTier(tier) {
  forEachTraitInTier(tier, (_, row) => {
    INV[row] = 0;
  });
  commitTraitInvestmentChange();
}
const UTILITY_OPT_TYPES = new Set(['유틸', '경험치', 'AP', 'RA']);
const UTILITY_OPT_TIERS = OPTIMIZATION_TIERS;
/* 10-C · 재화별 투자 초기화·최적화 */
function isUtilityOptimizationTrait(t, maxTierIndex = null) {
  if (!Array.isArray(t)) return false;
  const row = t[0],
    tier = t[2],
    type = t[3];
  if (row === 116 || row === 112) return false;
  if (row === 45 && !isCoopMode()) return false;
  if (row === 51 && !traitLimitSwitchOn('traitLimitLifeBonus')) return false;
  if (type === 'AP' && !traitLimitSwitchOn('traitLimitMagicAP')) return false;
  if (TRAIT_LIMIT_MULTI_TYPES.has(type) && !traitLimitSwitchOn('traitLimitMultiTarget')) return false;
  const tierIdx = UTILITY_OPT_TIERS.indexOf(tier);
  if (tierIdx < 0) return false;
  if (maxTierIndex !== null && tierIdx > maxTierIndex) return false;
  return UTILITY_OPT_TYPES.has(type);
}
function utilityRowsOrNotify() {
  const idx = UTILITY_OPT_TIERS.indexOf(vs('utilOptTier') || '루키');
  const maxTierIndex = idx >= 0 ? idx : UTILITY_OPT_TIERS.indexOf('더원2');
  const rows = TRAITS.filter((t) => isUtilityOptimizationTrait(t, maxTierIndex)).map((t) => t[0]);
  if (rows.length) return rows;
  showToast('선택 범위에 유틸 특성이 없습니다', 'warn');
  return null;
}
function optimizeUtility() {
  const rows = utilityRowsOrNotify();
  if (!rows) return false;
  let changed = 0;
  rows.forEach((row) => {
    const before = INV[row] || 0;
    fillRowToBudget(row);
    if ((INV[row] || 0) !== before) changed++;
  });
  commitTraitInvestmentChange();
  if (!changed) showToast('보유 재화가 부족하거나 이미 최대입니다', 'warn');
  return changed > 0;
}
function isUtilityClearTrait(t) {
  if (!Array.isArray(t) || t[0] === 116) return false;
  // 엑셀의 유틸 초기화 범위: SP의 AP/경험치/각성석과 전 재화의 편의·보조 특성.
  return t[3] === '유틸' || (SP_ROWS.has(t[0]) && isUtilitySpTrait(t));
}
function isAttackClearTrait(t) {
  return Array.isArray(t) && t[0] !== 116 && !isUtilityClearTrait(t);
}
function clearTraitInvestmentsBy(predicate) {
  let changed = 0;
  TRAITS.forEach((t) => {
    if (!predicate(t)) return;
    const row = +t[0];
    if ((INV[row] || 0) > 0) {
      INV[row] = 0;
      changed++;
    }
  });
  commitTraitInvestmentChange();
  return changed;
}
function clearUtility() {
  const changed = clearTraitInvestmentsBy(isUtilityClearTrait);
  if (!changed) showToast('초기화할 유틸 특성이 없습니다', 'warn');
  return changed > 0;
}
function clearAll() {
  try {
    const changed = clearTraitInvestmentsBy(isAttackClearTrait);
    if (!changed) showToast('초기화할 공격 특성이 없습니다', 'warn');
    return changed > 0;
  } catch (e) {
    rememberAppIssue('error', '[clearAll failed]', e);
    alertApp('특성 초기화 실패: ' + (e && e.message ? e.message : e));
    return false;
  }
}
/* ── 11 · 화면 설정·승단 ── */
/* 11-A · 넥서스 공통 글씨 크기 설정 · 탭 간 동기화 */
function getFontScale() {
  const raw = DPS_ROOT.style.getPropertyValue('--app-font-scale');
  const scale = parseFloat(raw);
  return Number.isFinite(scale) ? scale : DPS_CONFIG.ui.fontScaleDefault;
}
function applyFontScale(scale, options = {}) {
  const next = Math.max(
    DPS_CONFIG.ui.fontScaleMin,
    Math.min(DPS_CONFIG.ui.fontScaleMax, Number(scale) || DPS_CONFIG.ui.fontScaleDefault)
  );
  DPS_ROOT.style.setProperty('--app-font-scale', next.toFixed(2));
  document.getElementById('toastRoot').style.setProperty('--app-font-scale', next.toFixed(2));
  fitSummaryLines();
  if (!options.fromHost) {
    try {
      localStorage.setItem(DPS_CONFIG.storage.fontKey, String(next));
    } catch (error) {
      rememberAppIssue('warn', '글씨 크기 저장', error);
    }
  }
  return true;
}
function loadFontScale() {
  let scale = DPS_CONFIG.ui.fontScaleDefault;
  try {
    const saved = parseFloat(localStorage.getItem(DPS_CONFIG.storage.fontKey) || '');
    if (Number.isFinite(saved)) scale = saved;
  } catch (error) {
    rememberAppIssue('warn', '글씨 크기 불러오기', error);
  }
  applyFontScale(scale, { fromHost: true });
}
window.NEXUS_SET_BUILDER_FONT_SCALE = (scale) => applyFontScale(scale, { fromHost: true });
window.addEventListener('storage', (event) => {
  if (event.key === DPS_CONFIG.storage.fontKey) loadFontScale();
});
/* 11-B · 더제로 승단 행 정의·선택지 생성 */

const ZERO_PENANCE_ROWS = [
  'Practice',
  'Very Easy',
  'Easy',
  'Normal',
  'Hard',
  'Very Hard',
  'Hell',
  'Inferno',
  'Lunatic',
  'Holic',
  'Epic',
  'Ultimate',
  'Impossible',
  'The Final',
].map((name, index) => ({ name, row: 13 + index }));
/* 11-C · 더제로 승단·계산 UI */
function zeroScoreInputHtml(className, options = {}) {
  const inputMode = options.inputmode || 'numeric';
  const placeholder = options.placeholder ? ` placeholder="${escapeHtml(options.placeholder)}"` : '';
  const maxLength = options.maxlength ? ` maxlength="${Number(options.maxlength)}"` : '';
  const label = options.label ? ` aria-label="${escapeHtml(options.label)}"` : '';
  const range = options.range ? ` min="${options.range[0]}" max="${options.range[1]}" step="1"` : '';
  return `<input class="${className}" inputmode="${inputMode}"${maxLength}${placeholder}${label}${range} autocomplete="off" type="${options.range ? 'number' : 'text'}" value="${options.range ? options.range[0] : '0'}"/>`;
}
const ZERO_PENANCE_SELECT_VALUES = Object.freeze([0, 7, 9, 13, 16, 17, 18, 19, 20]);
function zeroScorePenanceSelectHtml(className, label) {
  return `<select class="${className}" aria-label="${escapeHtml(label)}">${ZERO_PENANCE_SELECT_VALUES.map((value) => `<option value="${value}">${value === 0 ? '없음' : value}</option>`).join('')}</select>`;
}
function zeroScoreHonorSelectHtml(className, label) {
  const options = [['0', '없음'], ...ZERO_HONOR_STAGES.map(({ key }) => [key, key.toUpperCase()])];
  return `<select class="${className}" aria-label="${escapeHtml(label)}">${options.map(([value, name]) => `<option value="${value}">${name}</option>`).join('')}</select>`;
}
function zeroScoreStarButtonHtml() {
  return '<button class="ui-toggle-btn zero-star-toggle" data-action="zeroScoreStar" type="button" aria-pressed="false" aria-label="24스타 미적용">미적용</button>';
}
function buildZeroScoreCalcRow(config) {
  const name = escapeHtml(config.name);
  const penance = config.type === 'penance';
  const generalCurrent = penance
    ? zeroScorePenanceSelectHtml('zero-calc-current', `${config.name} 일반 현재`)
    : zeroScoreInputHtml('zero-calc-current', { label: `${config.name} 일반 현재` });
  const generalTarget = penance
    ? zeroScorePenanceSelectHtml('zero-calc-target', `${config.name} 일반 목표`)
    : zeroScoreInputHtml('zero-calc-target', { label: `${config.name} 일반 목표` });
  const honorCurrent = penance
    ? zeroScoreHonorSelectHtml(config.currentHonorClass, `${config.name} 명예 현재`)
    : zeroScoreInputHtml(config.currentHonorClass, { ...config.honorOptions, label: `${config.name} 명예 현재` });
  const honorTarget = penance
    ? zeroScoreHonorSelectHtml(config.targetHonorClass, `${config.name} 명예 목표`)
    : zeroScoreInputHtml(config.targetHonorClass, { ...config.honorOptions, label: `${config.name} 명예 목표` });
  const field = (label, control) => `<label class="zero-calc-field"><span>${label}</span>${control}</label>`;
  const generalLabel = penance ? '일반 고행' : '도전의 탑';
  const honorLabel = penance ? '명예' : '명예의탑';
  return `<article class="zero-calc-row" data-row-type="${config.type}">
    <div class="zero-calc-row-bar">
      <button class="zero-calc-row-head" type="button" aria-expanded="false" aria-controls="zeroScoreDetails${config.number}" aria-describedby="zeroScoreSummary${config.number}" aria-label="${name} 승단 점수 입력 펼치기">
        <span class="zero-calc-name"><span class="zero-calc-row-symbol" aria-hidden="true">${String(config.number).padStart(2, '0')}</span><strong>${name}</strong></span>
        <span class="zero-calc-head-summary" id="zeroScoreSummary${config.number}" hidden></span>
      </button>
    </div>
    <div class="zero-calc-details" id="zeroScoreDetails${config.number}" hidden>
      <div class="zero-calc-fields">
        <div class="zero-calc-input-row"><span class="zero-calc-kind">${generalLabel}</span>${field('현재', generalCurrent)}${field('목표', generalTarget)}</div>
        <div class="zero-calc-input-row"><span class="zero-calc-kind">${honorLabel}</span>${field('현재', honorCurrent)}${field('목표', honorTarget)}</div>
        <div class="zero-calc-input-footer">
        ${penance ? `<div class="zero-calc-metric"><span>24스타</span>${zeroScoreStarButtonHtml()}</div>` : ''}
        <div class="zero-calc-metric zero-calc-score"><span>목표 추가점수</span><b class="zero-row-score">+0</b></div>
        </div>
      </div>
    </div>
  </article>`;
}
function buildZeroPenanceCalcRow(name, number) {
  return buildZeroScoreCalcRow({
    type: 'penance',
    name,
    number,
    currentHonorClass: 'zero-current-honor zero-honor-input',
    targetHonorClass: 'zero-target-honor zero-honor-input',
    honorOptions: { inputmode: 'latin', maxlength: 2, placeholder: 'B' },
  });
}
function buildZeroTowerCalcRow() {
  return buildZeroScoreCalcRow({
    type: 'towerCombo',
    name: '도전의 탑',
    number: ZERO_PENANCE_ROWS.length + 1,
    currentHonorClass: 'zero-tower-honor-current',
    targetHonorClass: 'zero-tower-honor-target',
  });
}
function renderZeroScoreCalculatorRows() {
  const rows = $('zeroScoreRows');
  if (!rows || rows.dataset.rendered === '1') return;
  rows.innerHTML =
    ZERO_PENANCE_ROWS.map(({ name }, index) => buildZeroPenanceCalcRow(name, index + 1)).join('') + buildZeroTowerCalcRow();
  rows.dataset.rendered = '1';
}

function getZeroRankTable() {
  return ZERO_RANK_FALLBACK_TABLE;
}
function zeroRankEntry(score) {
  const value = Number(score) || 0;
  const table = getZeroRankTable();
  return table.reduce((best, item) => (value >= item.score ? item : best), table[0] || ZERO_RANK_FALLBACK_TABLE[0]);
}
/* 11-D · 승단 이름·혜택 미리보기 */
function zeroRankName(score) {
  return zeroRankEntry(score)?.name || '입문';
}
function zeroRankTone(score) {
  const value = Number(score) || 0;
  if (value >= 850) return 'mythic';
  if (value >= 700) return 'celestial';
  if (value >= 500) return 'royal';
  if (value >= 300) return 'master';
  if (value >= 200) return 'artisan';
  return 'novice';
}
function applyZeroRankSummaryTones(calc, currentScore, targetScore) {
  const currentWrap = calc?.querySelector('.zero-rank-current-wrap');
  const targetWrap = calc?.querySelector('.zero-rank-target-wrap');
  if (currentWrap) currentWrap.dataset.rankTone = zeroRankTone(currentScore);
  if (targetWrap) targetWrap.dataset.rankTone = zeroRankTone(targetScore);
}
// 혜택 미리보기는 조회 상태만 별도로 보관합니다. 승단 점수와 프리셋은 변경하지 않습니다.
let zeroBenefitActualIndex = 0;
let zeroBenefitViewIndex = null;
function renderZeroBenefitsPreview() {
  const table = getZeroRankTable();
  if (!table.length) return;
  const current = Math.max(0, Math.min(table.length - 1, zeroBenefitActualIndex));
  const index = Math.max(0, Math.min(table.length - 1, zeroBenefitViewIndex ?? current));
  const entry = table[index];
  const items = $('zeroCurrentBenefitsItems');
  const prev = $('zeroBenefitsPrev');
  const next = $('zeroBenefitsNext');
  setText('zeroCurrentBenefitsTitle', `더제로 ${entry.name} 혜택`);
  setText('zeroBenefitsViewLabel', index === current ? '현재 타이틀' : '단계 미리보기');
  setText('zeroBenefitsPosition', `${index + 1} / ${table.length}`);
  if (prev) prev.disabled = index === 0;
  if (next) next.disabled = index === table.length - 1;
  if (items) {
    const benefits = entry.benefits || [];
    const benefitsKey = JSON.stringify(benefits);
    if (items._benefitsKey === benefitsKey) return;
    items._benefitsKey = benefitsKey;
    // Column-major reading order: for 10 benefits, left 1~6 and right 7~10.
    // Longer tiers distribute the overflow to avoid unnecessarily tall columns.
    const rows = benefits.length <= 6 ? Math.ceil(benefits.length / 2) : Math.max(6, Math.ceil(benefits.length / 2));
    items.style.setProperty('--benefits-rows', String(Math.max(1, rows)));
    items.replaceChildren(
      ...benefits.map((text) => {
        const row = document.createElement('span');
        row.textContent = text;
        return row;
      })
    );
  }
}
function stepZeroBenefitsPreview(direction) {
  const table = getZeroRankTable();
  const current = zeroBenefitViewIndex ?? zeroBenefitActualIndex;
  zeroBenefitViewIndex = Math.max(0, Math.min(table.length - 1, current + direction));
  renderZeroBenefitsPreview();
}
/* 11-E · 승단 점수·접힌 행 요약 갱신 */
let zeroRenderedStateKey = null;
function updateZeroScoreCalculator(state = collectZeroScoreState()) {
  const calc = qs('.zero-score-calc');
  if (!calc || !state) return;
  zeroRenderedStateKey = JSON.stringify(state);
  let currentTotal = 0,
    total = 0;
  calc.querySelectorAll('#zeroScoreRows > .zero-calc-row').forEach((row, index) => {
    const result = zeroScoreRowCalculation(state.rows[index]);
    currentTotal += result.currentScore;
    total += result.score;
    const out = row.querySelector('.zero-row-score');
    if (out) {
      if (out.textContent !== `+${fullNumber(result.score)}`) out.textContent = `+${fullNumber(result.score)}`;
      out.classList.toggle('is-pending', result.score > 0);
    }
    const summary = row.querySelector('.zero-calc-head-summary');
    if (summary) {
      const saved = state.rows[index];
      const tower = saved.type === 'towerCombo';
      const progressRows = [];
      let achievedCount = 0;
      const normalResult = zeroScorePair(saved, tower ? zeroTowerScore : zeroPenanceScore);
      const honorResult = tower
        ? zeroScorePair(saved, zeroHonorTowerScore, 'towerHonor')
        : zeroScorePair({ current: saved.currentHonor, target: saved.targetHonor }, zeroHonorScore);
      const progress = (
        label,
        current,
        target,
        score,
        format = (value) => (Number(value) > 0 ? fullNumber(Number(value)) : '')
      ) => {
        const cells = [label, format(current), format(target)].map((value) => escapeHtml(value));
        if (!cells[1] && !cells[2]) return;
        const achieved = cells[1] === cells[2];
        if (achieved) achievedCount++;
        const scoreText = achieved ? '✓ 달성' : `+${fullNumber(score)}`;
        const scoreClass = achieved ? ' zero-progress-achieved' : score > 0 ? ' is-pending' : '';
        progressRows.push(
          `<span class="zero-progress-kind">${cells[0]}</span><b aria-label="${cells[0]} 현재 ${cells[1] || '미입력'}">${cells[1] || '—'}</b><span class="zero-progress-arrow" aria-hidden="true">→</span><b aria-label="${cells[0]} 목표 ${cells[2] || '미입력'}">${cells[2] || '—'}</b><b class="zero-progress-score${scoreClass}" aria-label="${cells[0]} ${achieved ? '목표 달성' : `목표 추가점수 +${fullNumber(score)}`}">${scoreText}</b>`
        );
      };
      progress(tower ? '일반탑' : '일반', saved.current, saved.target, normalResult.score);
      if (tower) {
        progress('명예탑', saved.honorCurrent, saved.honorTarget, honorResult.score);
      } else {
        progress('명예', saved.currentHonor, saved.targetHonor, honorResult.score, (value) =>
          value === '0' ? '' : String(value).toUpperCase()
        );
      }
      const progressTable = progressRows.length ? `<span class="zero-calc-progress">${progressRows.join('')}</span>` : '';
      summary.hidden = !progressRows.length;
      row.classList.toggle('is-complete', achievedCount === 2);
      setHTMLIfChanged(
        summary,
        achievedCount === 2
          ? '<span class="zero-calc-complete"><span class="zero-calc-all-achieved">✓ 목표 달성</span></span>'
          : progressTable
      );
    }
  });
  const targetScore = currentTotal + total;
  const currentRank = zeroRankName(currentTotal);
  const targetRank = zeroRankName(targetScore);
  const values = [
    ['.zero-current-score', currentTotal],
    ['.zero-total-add', `+${fullNumber(total)}`],
    ['.zero-target-score', targetScore],
    ['.zero-current-rank', currentRank],
    ['.zero-target-rank', targetRank],
  ];
  values.forEach(([selector, value]) => {
    const element = calc.querySelector(selector);
    if (element && element.textContent !== String(value)) element.textContent = String(value);
  });
  calc.querySelector('.zero-rank-result-card')?.classList.toggle('zero-rank-same', currentRank === targetRank);
  applyZeroRankSummaryTones(calc, currentTotal, targetScore);
  zeroBenefitActualIndex = getZeroRankTable().indexOf(zeroRankEntry(currentTotal));
  renderZeroBenefitsPreview();
}
/* 11-F · 승단 입력 필드·상태 수집·복원 */
const ZERO_SCORE_DOM_FIELDS = Object.freeze({
  current: { selector: '.zero-calc-current', fallback: '0' },
  target: { selector: '.zero-calc-target', fallback: '0' },
  currentHonor: { selector: '.zero-current-honor', fallback: '0', normalize: (value) => normalizeZeroHonorValue(value) },
  targetHonor: { selector: '.zero-target-honor', fallback: '0', normalize: (value) => normalizeZeroHonorValue(value) },
  honorCurrent: { selector: '.zero-tower-honor-current', fallback: '0' },
  honorTarget: { selector: '.zero-tower-honor-target', fallback: '0' },
});
function zeroScoreDomField(row, key) {
  const def = ZERO_SCORE_DOM_FIELDS[key];
  return def ? row.querySelector(def.selector) : null;
}
function readZeroScoreDomField(row, key) {
  const def = ZERO_SCORE_DOM_FIELDS[key];
  const value = zeroScoreDomField(row, key)?.value ?? def?.fallback ?? '0';
  return def?.normalize ? def.normalize(value) : value;
}
function writeZeroScoreDomField(row, key, value) {
  const def = ZERO_SCORE_DOM_FIELDS[key];
  const field = zeroScoreDomField(row, key);
  if (!field) return;
  if (row.dataset.rowType === 'penance' && (key === 'current' || key === 'target')) {
    const numeric = Math.max(0, Math.min(20, Math.trunc(Number(value) || 0)));
    // Keep previously saved levels readable without adding them to the new choice list.
    field.querySelector('option[data-legacy-penance]')?.remove();
    if (!ZERO_PENANCE_SELECT_VALUES.includes(numeric)) {
      const legacy = document.createElement('option');
      legacy.value = String(numeric);
      legacy.textContent = String(numeric);
      legacy.hidden = true;
      legacy.dataset.legacyPenance = '1';
      field.appendChild(legacy);
    }
    field.value = String(numeric);
    return;
  }
  field.value = def?.normalize ? def.normalize(value ?? def.fallback) : String(value ?? def?.fallback ?? '0');
}
function collectZeroScoreState() {
  const calc = qs('.zero-score-calc');
  if (!calc) return null;
  return {
    rows: Array.from(calc.querySelectorAll('#zeroScoreRows > .zero-calc-row')).map((row) => {
      const type = row.dataset.rowType || 'penance';
      const state = {
        type,
        current: readZeroScoreDomField(row, 'current'),
        target: readZeroScoreDomField(row, 'target'),
        star: type === 'penance' && !!row.querySelector('.zero-star-toggle.active'),
        currentHonor: readZeroScoreDomField(row, 'currentHonor').toLowerCase(),
        targetHonor: readZeroScoreDomField(row, 'targetHonor').toLowerCase(),
      };
      if (type === 'towerCombo') {
        state.honorCurrent = readZeroScoreDomField(row, 'honorCurrent');
        state.honorTarget = readZeroScoreDomField(row, 'honorTarget');
      }
      return state;
    }),
  };
}
function setZeroScoreStarButton(starBtn, active) {
  setTogglePressed(starBtn, active, { activeText: '적용', inactiveText: '미적용' });
  if (starBtn) starBtn.setAttribute('aria-label', active ? '24스타 적용중' : '24스타 미적용');
}
function applyZeroScoreState(zeroScore) {
  const calc = qs('.zero-score-calc');
  if (!calc) return;
  const rows = zeroScore ? normalizeZeroScoreState(zeroScore).rows : [];
  calc.querySelectorAll('#zeroScoreRows > .zero-calc-row').forEach((row, idx) => {
    const type = row.dataset.rowType || 'penance';
    const saved = type === 'towerCombo' ? zeroTowerComboFromRows(rows, idx) : rows[idx] || {};
    ['current', 'target', 'currentHonor', 'targetHonor', 'honorCurrent', 'honorTarget'].forEach((key) =>
      writeZeroScoreDomField(row, key, saved[key])
    );
    setZeroScoreStarButton(row.querySelector('.zero-star-toggle:not(:disabled)'), !!saved.star);
  });
  updateZeroScoreCalculator();
}
function commitZeroScoreChange() {
  const state = collectZeroScoreState();
  if (!state || JSON.stringify(state) === zeroRenderedStateKey) return;
  updateZeroScoreCalculator(state);
  if (!isStorageLocked()) scheduleAutoSave();
}
function toggleZeroScoreStar(trigger) {
  if (!trigger) return;
  setZeroScoreStarButton(trigger, !trigger.classList.contains('active'));
  commitZeroScoreChange();
}
function normalizeZeroHonorInputElement(el) {
  if (!el || !el.classList?.contains('zero-honor-input') || el.tagName === 'SELECT') return;
  el.value = normalizeZeroHonorValue(el.value).toUpperCase();
}
function setZeroScoreRowExpanded(header, expanded, exclusive = true) {
  const row = header?.closest('.zero-calc-row');
  const details = row?.querySelector('.zero-calc-details');
  if (!details) return;
  if (expanded && exclusive) {
    qs('.zero-rank-card')
      ?.querySelectorAll('.zero-calc-row-head[aria-expanded="true"]')
      .forEach((other) => {
        if (other !== header) setZeroScoreRowExpanded(other, false);
      });
  }
  header.setAttribute('aria-expanded', String(expanded));
  row.classList.toggle('is-expanded', expanded);
  const label = `${header.querySelector('.zero-calc-name strong')?.textContent || '승단'} 승단 점수 입력`;
  header.setAttribute('aria-label', `${label} ${expanded ? '접기' : '펼치기'}`);
  setAccordionContentExpanded(details, expanded);
}
/* 11-G · 승단 UI 이벤트 연결 */
function bindZeroScoreCalculator() {
  if (DPS_ROOT.dataset.zeroScoreCalcBound === '1') return;
  DPS_ROOT.dataset.zeroScoreCalcBound = '1';
  const card = qs('.zero-rank-card');
  const benefitsHelp = $('zeroTitleBenefitsPopover');
  benefitsHelp?.addEventListener('click', (event) => {
    const control = event.target.closest('[data-zero-benefits-step]');
    if (!control || control.disabled) return;
    event.preventDefault();
    stepZeroBenefitsPreview(Number(control.dataset.zeroBenefitsStep));
  });
  card?.addEventListener('click', (event) => {
    const header = event.target.closest('.zero-calc-row-head');
    if (!header || !card.contains(header)) return;
    setZeroScoreRowExpanded(header, header.getAttribute('aria-expanded') !== 'true');
    // 키보드 클릭(detail=0)은 포커스를 유지해 접근성을 보존합니다.
    if (event.detail > 0) header.blur();
  });
  const updateAndSave = (target, finalize = false) => {
    if (!target?.matches?.('.zero-calc-fields input,.zero-calc-fields select') || !card?.contains(target)) return;
    const penanceRow = target.closest('.zero-calc-row[data-row-type="penance"]');
    if (penanceRow && target.matches('.zero-calc-current,.zero-calc-target')) {
      if (target.value === '') {
        if (!finalize) return; // Allow replacing a number without saving an empty value.
        target.value = '0';
      }
      const value = Number(target.value);
      target.value = String(Number.isFinite(value) ? Math.max(0, Math.min(20, Math.trunc(value))) : 0);
    }
    normalizeZeroHonorInputElement(target);
    commitZeroScoreChange();
  };
  DPS_BODY.addEventListener('input', (e) => updateAndSave(e.target), true);
  DPS_BODY.addEventListener('change', (e) => updateAndSave(e.target, true), true);
  DPS_BODY.addEventListener(
    'focusout',
    (e) => {
      const target = e.target;
      if (
        target?.matches?.(
          '.zero-calc-row[data-row-type="penance"] .zero-calc-current,.zero-calc-row[data-row-type="penance"] .zero-calc-target'
        ) &&
        target.value === ''
      )
        updateAndSave(target, true);
    },
    true
  );
}

/* ── 12 · 화면 이벤트 및 연결 ── */
let appEventsBound = false;
const ACTION_HANDLERS = {
  optimizeSP,
  optimizeUtility,
  clearUtility: (trigger) => requestConfirmAction('clearUtility', '한 번 더 누르면 유틸 초기화', clearUtility, trigger),
  clearAll: (trigger) =>
    requestConfirmAction('clearAll', '한 번 더 누르면 편의 · 보조 제외 공격 특성 초기화', clearAll, trigger),
  saveTraitPreset: (...args) => window.DpsPreset.saveCurrent(...args),
  loadTraitPreset: (...args) => window.DpsPreset.loadSelected(...args),
  updateTraitPreset: (...args) => window.DpsPreset.updateCurrent(...args),
  deleteTraitPreset: (...args) => window.DpsPreset.deleteCurrent(...args),
  resetAllTraitPresetState: (...args) => window.DpsPreset.resetAll(...args),
  backupTraitPresets: (...args) => window.DpsPreset.openBackup(...args),
  importTraitPresets: (...args) => window.DpsPreset.openImport(...args),
  zeroScoreStar: (trigger) => toggleZeroScoreStar(trigger),
  traitAdjust: (trigger, e) => {
    if (e.detail && Date.now() < traitHoldSuppressClickUntil) return false;
    return adjustTraitBy(+trigger.dataset.row, +trigger.dataset.delta, traitStep(e, trigger));
  },
  traitMax: (trigger) => adjMax(+trigger.dataset.row),
  masterTier: (trigger) => masterTier(trigger.dataset.tier || ''),
  resetTier: (trigger) => {
    const tier = trigger.dataset.tier || '';
    return requestConfirmAction(`resetTier:${tier}`, `한 번 더 누르면 ${tier} 초기화`, () => resetTier(tier), trigger);
  },
};
/* 12-A · 사용자 조작 이벤트 */
function bindActionEvents() {
  DPS_BODY.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-action]');
    if (!trigger) return;
    const action = trigger.getAttribute('data-action');
    const fn = ACTION_HANDLERS[action];
    if (!fn) return;
    e.preventDefault();
    fn(trigger, e);
  });
}
const REACTIVE_INPUT_EXCLUDED_IDS = new Set([
  'traitPresetName',
  'traitPresetSelect',
  'traitPresetImportFile',
  'traitPresetImportSharedSource',
  'traitPresetBackupName',
  'artifactDpsViewToggle',
]);
const RUNE_CHOICE_SYNC_IDS = new Set(['runeChoiceType', 'runeChoiceValue']);
const DEDICATED_DPS_BASE_UNIT_REACTIVE_SELECTOR = [
  '[data-dps-base-unit-slot]',
  '[data-dps-jewel-field]',
  '[data-dps-base-unit-extra-limit-break]',
  '[data-dps-base-unit-extra-jewel]',
  '[data-dps-base-unit-slot-jewel]',
  '[data-dps-base-unit-slot-limit-break]',
].join(',');
/* 12-B · 반응형 입력·상태 이벤트 */
function shouldHandleReactiveInput(target) {
  if (isStorageLocked()) return false;
  if (!target || !target.id) return false;
  if (REACTIVE_INPUT_EXCLUDED_IDS.has(target.id) || target.closest?.('[data-player-editor-root]')) return false;
  if (target.matches?.('[data-dps-base-unit-slot-enhance]')) return false;
  if (target.matches?.(DEDICATED_DPS_BASE_UNIT_REACTIVE_SELECTOR)) return false;
  if (target.classList && target.classList.contains('tv-input')) return false;
  return target.matches && target.matches('input, select, textarea');
}
function bindReactiveInputs() {
  DPS_BODY.addEventListener('click', (event) => {
    const teamButton = event.target?.closest?.('[data-team-count]');
    if (teamButton) {
      if (teamButton.disabled) return;
      const team = $('team');
      if (
        team &&
        [...team.options].some((option) => option.value === teamButton.dataset.teamCount) &&
        team.value !== teamButton.dataset.teamCount
      ) {
        team.value = teamButton.dataset.teamCount;
        team.dispatchEvent(new Event('change', { bubbles: true }));
      }
      return;
    }
    const button = event.target?.closest?.('[data-mode-choice]');
    if (!button || button.disabled) return;
    event.preventDefault();
    if (button.dataset.modeChoice === 'battle') {
      const coop = $('coopMode');
      if (!coop || coop.value === (button.dataset.value === 'coop' ? 'ON' : 'OFF')) return;
      if (coop.value === 'OFF') {
        const team = $('team');
        if (team) team.dataset.personalTeamValue = team.value;
      }
      coop.value = button.dataset.value === 'coop' ? 'ON' : 'OFF';
      coop.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (button.dataset.modeChoice === 'sp-bank') {
      const bank = $('spBankApply');
      if (!bank || bank.value === button.dataset.value) return;
      bank.value = button.dataset.value;
      bank.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
  let raf = 0;
  const schedule = (target) => {
    if (!shouldHandleReactiveInput(target)) return;
    if (target.matches('.money-input')) formatMoneyInput(target);
    if (target.id === 'spBankApply') syncSpBankApplyControl();
    if (target.id === 'xp') normalizeXpInput();
    if (
      target.id === 'round' ||
      target.id === 'skillRound' ||
      target.id === 'challengeTowerFloor' ||
      target.id === 'planetExplorationFloor'
    )
      normalizeRoundInput(target.id);
    if (target.id === 'skillMode') normalizeRoundInput('skillRound');
    if (target.id === 'diff') {
      resetDifficultyDependentFields();
      syncArtifactDpsViewSwitch();
      syncErosionControlElements();
      syncPlanetExplorationRestrictedControls();
      renderDpsSanctuaryInfo();
    }
    if (RUNE_CHOICE_SYNC_IDS.has(target.id) || target.id === 'rCD') syncRuneChoice();
    if (ENCHANT_INPUT_ID_SET.has(target.id)) syncEnchantInputs();
    if (RUNE_OPTION_SELECT_ID_SET.has(target.id)) syncExclusiveRuneOptions();
    if (target.id === 'soloMode' || target.id === 'coopMode') {
      syncBattleMode(target.id, { defaultCoop: true });
    }
    if (target?.matches?.('[data-dps-base-unit-quantity-store],[data-dps-base-unit-slot-quantity]')) {
      normalizeDpsBaseUnitQuantityInput(target);
      syncDpsBaseUnitSelectionFromQuantities(false);
    }
    if (target.id === 'team') {
      syncTeamSelect({ preserveCurrent: true });
    }
    if (TRAIT_LIMIT_INPUT_IDS.has(target.id) && String(target.value).replace(/,/g, '').trim() === '0')
      syncTraitLimitInputDisplay(target);
    if (target.id === 'donationBuffType') {
      INV[116] = donationInvestmentFromType(target.value);
      syncDonationBuffControl();
    }
    if (target.matches('select')) syncMonthlyRuneLimits();
    if (target.matches('.buff-choice-input')) {
      if (DPS_UNIT_LINKED_BUFF_UNITS[target.id]) updateDpsUnitFromLinkedBuff(target);
      syncBuffChoiceButtons();
    }
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      commitAppUpdate();
    });
  };
  DPS_BODY.addEventListener(
    'input',
    (e) => {
      if (!e.isComposing) schedule(e.target);
    },
    true
  );
  DPS_BODY.addEventListener('change', (e) => schedule(e.target), true);
}
function bindButtonPressFeedback() {
  const selector = 'button,.btn';
  DPS_BODY.addEventListener(
    'pointerdown',
    (e) => {
      const btn = e.target && e.target.closest ? e.target.closest(selector) : null;
      if (!btn || btn.disabled || btn.classList.contains('ui-reset-btn')) return;
      btn.classList.add('is-pressed');
      setTimeout(() => btn.classList.remove('is-pressed'), 180);
    },
    true
  );
}
/* 12-C · 행성탐사 월 전환·화면 이벤트 */
function bindPlanetExplorationCalendar() {
  let syncedDifficulty = currentPlanetExplorationDifficulty();
  const checkMonth = () => {
    const current = currentPlanetExplorationDifficulty();
    if (current === syncedDifficulty) return;
    syncedDifficulty = current;
    const active = isPlanetExplorationDifficulty();
    syncDifficultyOptions();
    if (active) {
      syncDifficultyTargetControls();
      syncPlanetExplorationRestrictedControls();
    }
    commitAppUpdate({ save: false });
  };
  window.setInterval(checkMonth, 30000);
  window.addEventListener('focus', checkMonth);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkMonth();
  });
}
function bindAppEvents() {
  if (appEventsBound) return;
  appEventsBound = true;
  [
    bindActionEvents,
    bindTraitHoldEvents,
    bindTraitInputEvents,
    bindIntegratedTabEvents,
    () => window.DpsPreset.bindEvents(),
    bindJewelImageEvents,
    bindZeroScoreCalculator,
    bindTraitLimitDisplayEvents,
    bindTraitLimitChoiceEvents,
    bindAdditionalRuneEvents,
    bindDpsBaseUnitControlEvents,
    bindDpsSanctuaryEvents,
    bindReactiveInputs,
    bindButtonPressFeedback,
    bindDamageBoardTabEvents,
    bindDpsCompareEvents,
    bindDamageBoardSwitchEvents,
    bindPlanetExplorationCalendar,
    bindSummaryFit,
  ].forEach((fn) => fn());
}
/* ── 13 · 선택 목록 UI 및 동기화 ── */
// 일반 select는 계산·저장 이벤트의 원본으로 유지하고, 표시와 조작만 앱 내부 목록으로 대체합니다.
function initAppSelectDropdowns() {
  if (window.__dpsAppSelectDropdownsReady) return;
  window.__dpsAppSelectDropdownsReady = true;
  const nativeSelector =
    'select:not([data-preview-board]):not(#bp-version):not(#traitPresetSelect):not(#traitPresetImportSharedSource):not(.hidden-field):not(.trait-limit-source):not(.trait-preset-native-select):not([hidden]):not([aria-hidden="true"])';
  const triggerClass = 'app-select-trigger';
  const menu = document.createElement('div');
  menu.className = 'app-select-menu';
  menu.id = 'appSelectMenu';
  menu.setAttribute('role', 'listbox');
  menu.setAttribute('aria-label', '선택 항목');
  menu.hidden = true;
  DPS_BODY.appendChild(menu);
  let activeSelect = null;
  let activeButton = null;
  let scheduled = false;
  const buttons = new Map();
  const isSupported = (select) => select?.matches?.(nativeSelector) && !select.closest('[data-trait-preset-custom-select]');
  const label = (select) =>
    select.getAttribute('aria-label') ||
    (select.id ? DPS_BODY.querySelector(`label[for="${CSS.escape(select.id)}"]`)?.textContent.trim() : '') ||
    select.closest('label')?.querySelector('span')?.textContent.trim() ||
    '항목 선택';
  function syncButton(select, button) {
    if (!select.isConnected || !button.isConnected) return;
    const option = select.selectedOptions?.[0];
    const value = option?.textContent.trim() || '선택 안 함';
    const valueNode = button.querySelector('.app-select-button-value');
    if (valueNode.textContent !== value) valueNode.textContent = value;
    let hasSelectableOption = false;
    if (!select.disabled) {
      for (const item of select.options) {
        if (!item.hidden && !item.parentElement?.hidden && !item.disabled && !item.parentElement?.disabled) {
          hasSelectableOption = true;
          break;
        }
      }
    }
    const disabled = !hasSelectableOption;
    if (button.disabled !== disabled) button.disabled = disabled;
    const accessibleName = `${label(select)}: ${value}`;
    if (button.getAttribute('aria-label') !== accessibleName) button.setAttribute('aria-label', accessibleName);
    if (activeSelect === select && (button.disabled || button.hidden)) closeMenu();
  }
  function enhance(select) {
    if (!isSupported(select)) return;
    let button = buttons.get(select);
    if (button?.isConnected && button.previousElementSibling === select) {
      syncButton(select, button);
      return;
    }
    const computed = window.getComputedStyle(select);
    if (computed.display === 'none' || computed.visibility === 'hidden') return;
    button = document.createElement('button');
    button.type = 'button';
    button.className = triggerClass;
    button.setAttribute('aria-haspopup', 'listbox');
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', 'appSelectMenu');
    button.innerHTML =
      '<span class="app-select-button-value"></span><span class="app-select-button-chevron" aria-hidden="true"><svg class="ui-command-glyph" focusable="false" viewBox="0 0 24 24"><use href="#uiChevronGlyph"/></svg></span>';
    button.style.setProperty('--app-select-control-height', computed.height);
    button.style.setProperty('--app-select-control-font-size', computed.fontSize);
    button.style.setProperty('--app-select-control-font-family', computed.fontFamily);
    button.style.setProperty('--app-select-control-radius', computed.borderRadius);
    // 원본을 먼저 측정한 뒤 숨겨 기존 입력창의 배치·계산 연결을 유지합니다.
    select.insertAdjacentElement('afterend', button);
    select.classList.add('app-select-native-source');
    select.setAttribute('aria-hidden', 'true');
    select.tabIndex = -1;
    buttons.set(select, button);
  }
  function closeMenu(restoreFocus = false) {
    if (!activeSelect) return;
    const button = activeButton;
    activeSelect = null;
    activeButton = null;
    menu.hidden = true;
    menu.classList.remove('ub-unit-select-menu');
    menu.replaceChildren();
    if (button) {
      button.classList.remove('is-open');
      button.setAttribute('aria-expanded', 'false');
      if (restoreFocus && button.isConnected) button.focus({ preventScroll: true });
    }
  }
  function placeMenu() {
    if (!activeButton?.isConnected) {
      closeMenu();
      return;
    }
    const rect = activeButton.getBoundingClientRect();
    const viewport = window.visualViewport;
    const pane = DPS_ROOT.getBoundingClientRect();
    const originX = pane.left, originY = pane.top;
    const viewTop = Math.max(originY, viewport ? viewport.offsetTop : 0);
    const viewLeft = Math.max(originX, viewport ? viewport.offsetLeft : 0);
    const viewBottom = Math.min(
      pane.bottom,
      viewport ? viewport.offsetTop + viewport.height : window.innerHeight
    );
    const viewRight = Math.min(
      pane.right,
      viewport ? viewport.offsetLeft + viewport.width : window.innerWidth
    );
    const viewHeight = Math.max(0, viewBottom - viewTop),
      viewWidth = Math.max(0, viewRight - viewLeft);
    const padding = 8;
    const below = Math.max(0, viewTop + viewHeight - rect.bottom - padding);
    const above = Math.max(0, rect.top - viewTop - padding);
    const openAbove = below < Math.min(190, above) && above > below;
    const room = Math.max(84, (openAbove ? above : below) - 7);
    const width = Math.min(viewWidth - padding * 2, Math.max(rect.width, Math.min(210, viewWidth - padding * 2)));
    const left = Math.max(viewLeft + padding, Math.min(rect.left, viewLeft + viewWidth - padding - width));
    menu.style.width = `${Math.round(width)}px`;
    menu.style.maxHeight = `${Math.max(72, Math.min(300, Math.floor(room)))}px`;
    menu.style.left = `${Math.round(left - originX)}px`;
    menu.style.top = openAbove ? 'auto' : `${Math.round(rect.bottom - originY + 5)}px`;
    menu.style.bottom = openAbove
      ? `${Math.round(pane.bottom - rect.top + 5)}px`
      : 'auto';
    menu.classList.toggle('opens-up', openAbove);
  }
  function getItems() {
    return [...menu.querySelectorAll('[data-app-select-value]')];
  }
  function focusItem(item) {
    if (item) {
      item.focus({ preventScroll: true });
      item.scrollIntoView({ block: 'nearest' });
    }
  }
  function openMenu(select, button, focusList = false) {
    if (!select || select.disabled || !button?.isConnected) return;
    if (activeSelect) closeMenu();
    syncButton(select, button);
    activeSelect = select;
    activeButton = button;
    button.classList.add('is-open');
    button.setAttribute('aria-expanded', 'true');
    menu.setAttribute('aria-label', label(select));
    menu.replaceChildren();
    const unitMenu = select.matches('[data-dps-base-unit-slot]') && !!select.closest('#dpsUnitSlotModal');
    menu.classList.toggle('ub-unit-select-menu', unitMenu);
    [...select.children].forEach((node) => {
      if (node.tagName === 'OPTGROUP') {
        if (node.hidden) return;
        const group = document.createElement('div');
        group.className = 'app-select-group-label';
        group.textContent = node.label;
        if (unitMenu) {
          const section = document.createElement('div');
          section.className = 'ub-unit-select-group';
          section.setAttribute('role', 'group');
          section.setAttribute('aria-label', node.label);
          group.setAttribute('aria-hidden', 'true');
          group.dataset.unitGrade = node.label;
          section.appendChild(group);
          menu.appendChild(section);
          [...node.children].forEach((option) => appendOption(option, section));
        } else {
          menu.appendChild(group);
          [...node.children].forEach((option) => appendOption(option));
        }
      } else if (node.tagName === 'OPTION') appendOption(node);
    });
    function appendOption(option, parent = menu) {
      if (option.hidden) return;
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'app-select-option';
      item.dataset.appSelectValue = option.value;
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', String(select.value === option.value));
      item.disabled = option.disabled || option.parentElement?.disabled || false;
      if (select.value === option.value) item.classList.add('is-selected');
      const title = document.createElement('span');
      title.className = 'app-select-option-text';
      if (unitMenu && option.dataset.unitRaceLabel) {
        const race = document.createElement('span');
        race.className = 'ub-unit-select-race';
        race.textContent = option.dataset.unitRaceLabel;
        title.append(race, document.createTextNode(' ' + option.dataset.unitName));
      } else title.textContent = option.textContent.trim();
      item.append(title);
      parent.appendChild(item);
    }
    menu.hidden = false;
    placeMenu();
    const items = getItems();
    if (focusList) {
      focusItem(
        items.find((item) => item.classList.contains('is-selected') && !item.disabled) ||
          items.find((item) => !item.disabled)
      );
    } else items.find((item) => item.classList.contains('is-selected'))?.scrollIntoView({ block: 'nearest' });
  }
  function selectItem(item) {
    if (!activeSelect || !item || item.disabled) return;
    const select = activeSelect;
    const button = activeButton;
    const changed = select.value !== item.dataset.appSelectValue;
    select.value = item.dataset.appSelectValue;
    closeMenu(true);
    syncButton(select, button);
    if (changed) {
      // 기존 코드가 사용하는 네이티브 change 경로를 반드시 한 번만 실행합니다.
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    requestSync();
  }
  function refresh() {
    scheduled = false;
    DPS_BODY.querySelectorAll(nativeSelector).forEach((select) => {
      if (!select.classList.contains('app-select-native-source')) enhance(select);
    });
    for (const [select, button] of buttons) {
      if (select.isConnected && button.isConnected) syncButton(select, button);
      if (!select.isConnected || !button.isConnected) {
        if (select === activeSelect) closeMenu();
        buttons.delete(select);
      }
    }
  }
  function requestSync() {
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(refresh);
  }
  DPS_BODY.addEventListener('click', (event) => {
    const option = event.target.closest?.('.app-select-option');
    if (option?.closest('.app-select-menu')) {
      selectItem(option);
      return;
    }
    const trigger = event.target.closest?.(`.${triggerClass}`);
    if (trigger) {
      const select = trigger.previousElementSibling;
      if (activeButton === trigger) closeMenu();
      else openMenu(select, trigger);
      return;
    }
    const targetLabel = event.target.closest?.('label[for]');
    if (targetLabel) {
      const select = DPS_BODY.querySelector('#' + CSS.escape(targetLabel.htmlFor));
      const button = buttons.get(select);
      if (button && !targetLabel.contains(button)) {
        event.preventDefault();
        if (activeButton === button) closeMenu();
        else openMenu(select, button);
        return;
      }
    }
    if (activeSelect && !menu.contains(event.target)) closeMenu();
    requestSync();
  });
  // 에디설정 모달이 열린 상태에서는 메뉴와 모달을 Escape 한 번에 닫습니다.
  // 다른 화면에서는 기존 커스텀 Select의 Escape 동작을 유지합니다.
  window.addEventListener(
    'keydown',
    (event) => {
      if (DPS_ROOT.hidden || !DPS_BODY.contains(event.target) || event.key !== 'Escape') return;
      if (!$('additionalRuneModal')?.hidden) {
        event.preventDefault();
        event.stopPropagation();
        closeMenu();
        closeAdditionalRuneModal();
        return;
      }
      if (activeSelect) {
        event.preventDefault();
        event.stopPropagation();
        closeMenu(true);
      }
    },
    true
  );
  DPS_BODY.addEventListener('keydown', (event) => {
    const trigger = event.target.closest?.(`.${triggerClass}`);
    if (trigger && ['ArrowDown', 'ArrowUp', 'Home', 'End', ' '].includes(event.key)) {
      event.preventDefault();
      if (activeButton !== trigger) openMenu(trigger.previousElementSibling, trigger, true);
      return;
    }
    if (!activeSelect) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu(true);
      return;
    }
    if (!menu.contains(event.target)) return;
    const items = getItems().filter((item) => !item.disabled);
    const index = items.indexOf(document.activeElement);
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      let next = index;
      if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = items.length - 1;
      else if (event.key === 'ArrowDown') next = (index + 1) % items.length;
      else next = (index - 1 + items.length) % items.length;
      focusItem(items[next]);
    }
    if (event.key === 'Tab') closeMenu();
  });
  DPS_BODY.addEventListener('change', (event) => {
    if (event.target.matches?.('select')) requestSync();
  });
  DPS_BODY.addEventListener('input', requestSync);
  DPS_BODY.addEventListener('focusin', (event) => {
    if (activeSelect && !menu.contains(event.target) && event.target !== activeButton) closeMenu();
  });
  const observer = new MutationObserver((records) => {
    if (
      records.some((record) => {
        if (record.type === 'attributes') return record.target.matches?.('select,option,optgroup');
        if (record.target.matches?.('select,optgroup')) return true;
        return [...record.addedNodes].some(
          (node) => node.nodeType === 1 && (node.matches?.('select') || node.querySelector?.('select'))
        );
      })
    )
      requestSync();
  });
  observer.observe(DPS_BODY, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['disabled', 'hidden', 'selected', 'value'],
  });
  window.addEventListener(
    'resize',
    () => {
      if (activeSelect) placeMenu();
      requestSync();
    },
    { passive: true }
  );
  window.addEventListener(
    'scroll',
    (event) => {
      if (activeSelect && !menu.contains(event.target)) closeMenu();
    },
    { passive: true, capture: true }
  );
  window.visualViewport?.addEventListener(
    'resize',
    () => {
      if (activeSelect) placeMenu();
    },
    { passive: true }
  );
  window.addEventListener('dps:preset-loaded', requestSync);
  refresh();
}

/* ── 14 · 앱 초기화 및 준비 상태 ── */
function initApp() {
  loadFontScale();
  renderZeroScoreCalculatorRows();
  bindAppEvents();
  // 유닛별 저장 필드는 복원 전에 준비해야 강화·한계 돌파·쥬얼 값이 유지된다.
  ensureDpsBaseUnitStore();
  loadState();
  renderDpsSanctuaryInfo();
  window.DpsPreset.init();
  initAppSelectDropdowns();
  window.DpsHall.init();
}
function markAppReady() {
  try {
    if (typeof window.dpsSyncResponsiveLayout === 'function') window.dpsSyncResponsiveLayout();
  } catch (error) {
    rememberAppIssue('warn', '반응형 레이아웃 동기화', error);
  }
  if (typeof window.dpsMarkAppReady === 'function') {
    window.dpsMarkAppReady();
    return;
  }
  DPS_ROOT.classList.remove('dps-booting');
  try {
    const boot = $('dpsBootScreen');
    if (boot) boot.setAttribute('aria-hidden', 'true');
  } catch (error) {
    rememberAppIssue('warn', '부팅 화면 숨김', error);
  }
}
function markAppError(code, error) {
  if (typeof window.dpsShowBootError === 'function') window.dpsShowBootError(code, error);
  else {
    window.DPS_LAST_INIT_ERROR = { code, error, time: Date.now() };
  }
}
window.dpsStartApp = function () {
  if (window.__dpsAppStarted) return;
  window.__dpsAppStarted = true;
  try {
    initApp();
    markAppReady();
  } catch (e) {
    markAppError('E1001', e);
  }
};
