import {
  STORAGE_KEY,
  CASTLE_STAGES,
  STICKER_CATALOG,
  BADGES,
  DEFAULT_CONFIG,
  WEEKDAY_KO,
  WEEKDAY_ORDER,
  ROUTINE_EMOJIS,
  BONUS_EMOJIS,
  SHOP_EMOJIS,
  createInitialState,
  getCastleStage,
  formatDateKey,
  parseDateKey,
} from './data.js';
import { sound } from './sound.js';
import { confetti, spawnFloatPopup, spawnRippleRing, launchFlyingOrb } from './confetti.js';
import {
  initFirebaseSync,
  signInWithGoogleForSync,
  signOutFromSync,
  getSyncUser,
  pushBoardStateToCloud,
} from './firebase.js';
import { createBossQuizSet } from './quiz.js';
import { WEATHER_CITIES, fetchMorningWeather } from './weather.js';

// ============================================================================
// State & Persistence (Local + Real-Time Cloud Sync)
// ============================================================================

function mergeWithDefaults(parsed) {
  const base = createInitialState();
  if (!parsed || typeof parsed !== 'object') return base;

  const pCfg = { ...(parsed.config || {}) };
  // Upgrade old placeholder name '지우' -> '한서준' automatically while preserving any custom edit
  if (pCfg.childName === '지우') {
    pCfg.childName = '한서준';
  }
  if (typeof pCfg.cheerMessage === 'string' && pCfg.cheerMessage.includes('우리 지우')) {
    pCfg.cheerMessage = pCfg.cheerMessage.replaceAll('우리 지우', '우리 서준이');
  }

  const weekdaySchedules = { ...base.config.weekdaySchedules };
  const weekdayMeta = { ...base.config.weekdayMeta };

  if (pCfg.weekdaySchedules) {
    for (const k of WEEKDAY_ORDER) {
      if (Array.isArray(pCfg.weekdaySchedules[k])) {
        weekdaySchedules[k] = pCfg.weekdaySchedules[k];
      }
    }
  } else if (pCfg.schedules) {
    const map = pCfg.dayTypeMap || { 0: 'weekend', 1: 'mwf', 2: 'tth', 3: 'mwf', 4: 'tth', 5: 'mwf', 6: 'weekend' };
    for (const k of WEEKDAY_ORDER) {
      const legacyType = map[Number(k)] || 'mwf';
      if (Array.isArray(pCfg.schedules[legacyType])) {
        weekdaySchedules[k] = pCfg.schedules[legacyType].map((it) => ({ ...it }));
      }
    }
  }

  if (pCfg.weekdayMeta) {
    for (const k of WEEKDAY_ORDER) {
      if (pCfg.weekdayMeta[k]) {
        weekdayMeta[k] = { ...weekdayMeta[k], ...pCfg.weekdayMeta[k] };
      }
    }
  } else if (pCfg.dayTypeMeta) {
    const map = pCfg.dayTypeMap || { 0: 'weekend', 1: 'mwf', 2: 'tth', 3: 'mwf', 4: 'tth', 5: 'mwf', 6: 'weekend' };
    for (const k of WEEKDAY_ORDER) {
      const legacyType = map[Number(k)] || 'mwf';
      if (pCfg.dayTypeMeta[legacyType]?.summary) {
        weekdayMeta[k] = { ...weekdayMeta[k], summary: pCfg.dayTypeMeta[legacyType].summary };
      }
    }
  }

  return {
    ...base,
    ...parsed,
    config: {
      ...base.config,
      ...pCfg,
      weekdayMeta,
      weekdaySchedules,
    },
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    return mergeWithDefaults(JSON.parse(raw));
  } catch {
    return createInitialState();
  }
}

let state = loadState();
let selectedDateKey = formatDateKey(new Date());
let calendarViewDate = new Date(parseDateKey(selectedDateKey).getFullYear(), parseDateKey(selectedDateKey).getMonth(), 1);
let comboCount = 0;
let lastCheckTs = 0;
let deferredInstallPrompt = null;
let wakeLockSentinel = null;
let announcedAlarmKeys = new Set();
let cloudPushTimer = null;

// PIN modal runtime
let pinBuffer = '';
let pinCallback = null;

// Focus Timer runtime
let timerTotalSec = 15 * 60;
let timerRemainSec = 15 * 60;
let timerInterval = null;
let timerRunning = false;

// Admin 7-weekday routine editor runtime ('1'=월 .. '6'=토, '0'=일)
let adminWeekday = '1';

function scheduleCloudPush() {
  if (!getSyncUser()) return;
  if (cloudPushTimer) clearTimeout(cloudPushTimer);
  cloudPushTimer = setTimeout(async () => {
    try {
      await pushBoardStateToCloud(state);
    } catch (err) {
      console.error('Cloud sync write failed:', err);
      showToast('☁️ 클라우드 동기화 저장 중 오류가 발생했어요.');
    }
  }, 300);
}

function saveState(skipCloud = false) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    showToast('저장 공간이 부족해요.');
  }
  if (!skipCloud) {
    scheduleCloudPush();
  }
}

function getDayRecord(dateKey) {
  if (!state.days[dateKey]) {
    state.days[dateKey] = {
      checkedIds: [],
      comboCreditedIds: [],
      clearedBlocks: [],
      bonusIds: [],
      dayStarClaimed: false,
      bonusStarClaimed: false,
    };
  }
  if (!Array.isArray(state.days[dateKey].comboCreditedIds)) {
    state.days[dateKey].comboCreditedIds = [...(state.days[dateKey].checkedIds || [])];
  }
  if (!Array.isArray(state.days[dateKey].clearedBlocks)) {
    state.days[dateKey].clearedBlocks = [];
  }
  return state.days[dateKey];
}

function getScheduleForDate(dateKey) {
  const dt = parseDateKey(dateKey);
  const dowKey = String(dt.getDay());
  const meta = state.config.weekdayMeta[dowKey] || DEFAULT_CONFIG.weekdayMeta[dowKey];
  const colorToCalType = { sky: 'mwf', mint: 'tth', coral: 'weekend' };
  return {
    dowKey,
    type: colorToCalType[meta.color] || 'mwf',
    meta,
    items: state.config.weekdaySchedules[dowKey] || [],
  };
}

function computeStreak() {
  let streak = 0;
  const cursor = new Date();
  const todayKey = formatDateKey(cursor);
  if (state.days[todayKey]?.dayStarClaimed) {
    streak++;
  }
  cursor.setDate(cursor.getDate() - 1);
  for (let i = 0; i < 60; i++) {
    const k = formatDateKey(cursor);
    if (state.days[k]?.dayStarClaimed) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

function checkAndUnlockBadges() {
  const streak = computeStreak();
  const newlyUnlocked = [];
  for (const b of BADGES) {
    if (!state.unlockedBadges.includes(b.id) && b.check(state, streak)) {
      state.unlockedBadges.push(b.id);
      newlyUnlocked.push(b);
    }
  }
  if (newlyUnlocked.length > 0) {
    const first = newlyUnlocked[0];
    showToast(`🏅 새 칭찬 배지 획득! [${first.emoji} ${first.name}]`);
  }
}

// ============================================================================
// DOM Helpers
// ============================================================================

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function showToast(msg) {
  const stack = $('#toast-stack');
  if (!stack) return;
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = msg;
  stack.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    toast.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
    setTimeout(() => toast.remove(), 220);
  }, 2400);
}

function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.hidden = false;
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.hidden = true;
}

function showCelebration({ visualHtml, title, body, rewardText, shower = true }) {
  $('#celebrate-visual').innerHTML = visualHtml;
  $('#celebrate-title').textContent = title;
  $('#celebrate-body').textContent = body;
  $('#celebrate-reward-pill').textContent = rewardText;
  openModal('modal-celebrate');
  if (shower) confetti.shower(120);
  else confetti.burst(80);
}

// ============================================================================
// Renderers
// ============================================================================

function renderHeader() {
  const cfg = state.config;
  $('#hdr-season-tag').textContent = cfg.seasonBadge;
  $('#hdr-title').textContent = `${cfg.childName}의 ${cfg.vacationTitle}`;

  if (cfg.ddayDate) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = parseDateKey(cfg.ddayDate);
    const diff = Math.round((target - today) / (1000 * 60 * 60 * 24));
    const dText = diff > 0 ? `D-${diff}` : diff === 0 ? 'D-DAY!' : `D+${Math.abs(diff)}`;
    $('#hdr-dday-tag').textContent = `${cfg.ddayLabel} ${dText}`;
    $('#hdr-dday-tag').hidden = false;
  } else {
    $('#hdr-dday-tag').hidden = true;
  }

  $('#nav-star-badge').textContent = String(state.availableStars);
  const gachaBadge = $('#nav-gacha-badge');
  if (gachaBadge) {
    const pulls = state.gachaPulls || 0;
    gachaBadge.textContent = String(pulls);
    gachaBadge.hidden = pulls <= 0;
  }
  $('#btn-toggle-sound').textContent = cfg.soundMuted ? '🔇' : '🔊';
  sound.setMuted(cfg.soundMuted);
  sound.setVoiceEnabled(cfg.voiceAlarmEnabled);
}

function renderPetCard(customSpeech = null) {
  const stage = getCastleStage(state.totalStarsEarned);
  const cfg = state.config;

  $('#pet-level-badge').textContent = stage.badge;
  $('#stat-total-stars').textContent = String(state.totalStarsEarned);
  $('#stat-goal-stars').textContent = String(cfg.goalStars);
  $('#stat-avail-stars').textContent = String(state.availableStars);
  $('#pet-name').textContent = stage.name;

  const imgEl = $('#pet-image');
  if (imgEl.getAttribute('src') !== stage.image) {
    imgEl.setAttribute('src', stage.image);
    imgEl.setAttribute('alt', stage.name);
  }

  // Update Castle Owner Character (Beggar -> King Rank-Up)
  const ownerImgEl = $('#owner-image');
  if (ownerImgEl && stage.ownerImage && ownerImgEl.getAttribute('src') !== stage.ownerImage) {
    ownerImgEl.setAttribute('src', stage.ownerImage);
    ownerImgEl.setAttribute('alt', `${cfg.childName} · ${stage.rankName}`);
  }
  const ownerPillEl = $('#owner-rank-pill');
  if (ownerPillEl) {
    ownerPillEl.textContent = `${stage.rankEmoji} ${stage.rankName}`;
  }
  const ownerWrapEl = $('#owner-stage-wrap');
  if (ownerWrapEl) {
    ownerWrapEl.className = `owner-stage-wrap rank-stage-${stage.level}`;
  }

  if (stage.level < CASTLE_STAGES.length) {
    const span = stage.nextStars - stage.minStars;
    const progress = Math.max(0, state.totalStarsEarned - stage.minStars);
    const pct = Math.min(100, Math.round((progress / span) * 100));
    const remain = Math.max(0, stage.nextStars - state.totalStarsEarned);
    $('#pet-next-hint').textContent = `다음 신분까지 ⭐ ${remain}개`;
    $('#pet-evo-bar').style.width = `${pct}%`;
  } else {
    $('#pet-next-hint').textContent = '전설의 왕 등극! 👑';
    $('#pet-evo-bar').style.width = '100%';
  }

  // Render 5-stage Rank & Castle Stepper (future stages are strictly sealed — no sneak peek!)
  const stepsEl = $('#castle-steps');
  if (stepsEl) {
    stepsEl.innerHTML = CASTLE_STAGES.map((st) => {
      const unlocked = st.level <= stage.level;
      if (!unlocked) {
        return `<button type="button" class="castle-step is-locked" data-castle-locked="${st.minStars}" data-castle-level="${st.level}" title="별 ${st.minStars}개를 모으면 공개돼요!"><span>🔒 ${st.level}단계</span><span>???</span></button>`;
      }
      const cls = st.level < stage.level ? 'is-done' : 'is-current';
      return `<button type="button" class="castle-step ${cls}" data-castle-stage="${st.level}" title="${st.rankName} · ${st.name} 크게 보기"><span>${st.level}단계</span><span>${st.rankShort}</span></button>`;
    }).join('');
  }

  if (customSpeech) {
    $('#pet-speech').textContent = customSpeech;
  } else if (!$('#pet-speech').dataset.initialized) {
    $('#pet-speech').textContent = stage.lines[0];
    $('#pet-speech').dataset.initialized = '1';
  }

  $('#stat-streak').textContent = String(computeStreak());
  const pullsEl = $('#stat-gacha-pulls');
  if (pullsEl) pullsEl.textContent = String(state.gachaPulls || 0);
}

function renderSidebarSummary() {
  // Weekly stamp board (Mon to Sun)
  const selDate = parseDateKey(selectedDateKey);
  const dow = selDate.getDay();
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(selDate);
  monday.setDate(selDate.getDate() + mondayOffset);
  const todayKey = formatDateKey(new Date());

  let stampedCount = 0;
  const stampsHtml = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const k = formatDateKey(d);
    const stamped = Boolean(state.days[k]?.dayStarClaimed);
    if (stamped) stampedCount++;
    stampsHtml.push(`
      <button type="button" class="stamp-cell ${stamped ? 'is-stamped' : ''} ${k === todayKey ? 'is-today' : ''}" data-select-date="${k}">
        <span class="stamp-cell__day">${WEEKDAY_KO[d.getDay()]}</span>
        <span class="stamp-cell__icon">${stamped ? '⭐' : '▫️'}</span>
      </button>
    `);
  }
  $('#weekly-stamps').innerHTML = stampsHtml.join('');
  $('#weekly-stamp-summary').textContent = `${stampedCount} / 7일`;

  // Simple 2 Study Trackers
  const cfg = state.config;
  $('#book-count-label').textContent = `${state.booksRead} / ${cfg.bookGoal}권`;
  $('#book-progress-bar').style.width = `${Math.min(100, Math.round((state.booksRead / cfg.bookGoal) * 100))}%`;

  $('#math-count-label').textContent = `${state.mathPages} / ${cfg.mathGoal}쪽`;
  $('#math-progress-bar').style.width = `${Math.min(100, Math.round((state.mathPages / cfg.mathGoal) * 100))}%`;
}

function renderTodayMissions() {
  const cfg = state.config;
  $('#cheer-author').textContent = cfg.cheerAuthor;
  $('#cheer-msg').textContent = cfg.cheerMessage;

  const selDate = parseDateKey(selectedDateKey);
  const { meta, items } = getScheduleForDate(selectedDateKey);
  const rec = getDayRecord(selectedDateKey);

  $('#selected-day-title').textContent = `${selDate.getMonth() + 1}월 ${selDate.getDate()}일 (${WEEKDAY_KO[selDate.getDay()]})`;
  $('#selected-day-summary').textContent = meta.summary;

  const mainChip = $('#main-daytype-chip');
  mainChip.textContent = meta.label;
  mainChip.className = `daytype-chip daytype-chip--${meta.color}`;
  $('#day-star-earned-badge').hidden = !rec.dayStarClaimed;

  // Week Strip
  const dow = selDate.getDay();
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(selDate);
  monday.setDate(selDate.getDate() + mondayOffset);
  const weekBtns = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const k = formatDateKey(d);
    const claimed = Boolean(state.days[k]?.dayStarClaimed);
    const checkedCnt = state.days[k]?.checkedIds?.length || 0;
    weekBtns.push(`
      <button type="button" class="week-day-btn ${k === selectedDateKey ? 'is-selected' : ''}" data-select-date="${k}">
        <span class="week-day-btn__dow">${WEEKDAY_KO[d.getDay()]}</span>
        <span class="week-day-btn__num">${d.getDate()}</span>
        <span class="week-day-btn__dot">${claimed ? '⭐' : checkedCnt > 0 ? '●' : ''}</span>
      </button>
    `);
  }
  $('#week-strip').innerHTML = weekBtns.join('');

  // Progress bar
  const total = items.length;
  const doneCount = items.filter((it) => rec.checkedIds.includes(it.id)).length;
  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
  $('#daily-progress-stat').textContent = `${doneCount} / ${total} (${pct}%)`;
  $('#daily-progress-bar').style.width = `${pct}%`;

  // 3 Clean Routine Blocks
  const blocks = [
    { key: 'morning', label: '☀️ 오전 학습 루틴' },
    { key: 'afternoon', label: '🌤️ 오후 독서 · 학원' },
    { key: 'evening', label: '🌙 저녁 정리 · 취침' },
  ];

  $('#routine-sections').innerHTML = blocks
    .map((blk) => {
      const blkItems = items.filter((it) => it.block === blk.key);
      if (blkItems.length === 0) return '';
      const blkDone = blkItems.filter((it) => rec.checkedIds.includes(it.id)).length;
      return `
        <div class="routine-block">
          <div class="routine-block__head">
            <span class="routine-block__title">${blk.label}</span>
            <span class="routine-block__count">${blkDone} / ${blkItems.length}</span>
          </div>
          <div class="routine-grid">
            ${blkItems
              .map((it) => {
                const checked = rec.checkedIds.includes(it.id);
                return `
                  <div class="mission-tile mission-tile--${blk.key} ${checked ? 'is-checked' : ''}" data-mission-id="${it.id}" role="checkbox" aria-checked="${checked}" tabindex="0">
                    <span class="mission-checkbox">${checked ? '✓' : ''}</span>
                    <div class="mission-content">
                      <div class="mission-time">${it.emoji} ${escapeHtml(it.time)}</div>
                      <div class="mission-title">${escapeHtml(it.title)}</div>
                    </div>
                    ${
                      it.focusMinutes && !checked
                        ? `<button type="button" class="mission-focus-btn" data-focus-min="${it.focusMinutes}" data-focus-title="${escapeHtml(it.title)}" title="집중 타이머 켜기">🚀 ${it.focusMinutes}분</button>`
                        : ''
                    }
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>
      `;
    })
    .join('');

  // Sparkle Bonus Missions
  const bonusList = state.config.bonusMissions;
  const bonusDone = bonusList.filter((b) => rec.bonusIds.includes(b.id)).length;
  $('#bonus-chip').textContent = rec.bonusStarClaimed
    ? '⭐ 보너스 별 +1 완료!'
    : `${bonusList.length}개 다 하면 ⭐ +1 (${bonusDone}/${bonusList.length})`;

  $('#bonus-grid').innerHTML = bonusList
    .map((b) => {
      const checked = rec.bonusIds.includes(b.id);
      return `
        <button type="button" class="bonus-tile ${checked ? 'is-checked' : ''}" data-bonus-id="${b.id}">
          <span class="mission-checkbox">${checked ? '✓' : ''}</span>
          <span>${b.emoji} ${escapeHtml(b.title)}</span>
        </button>
      `;
    })
    .join('');

  // Claim Star Button
  const claimBtn = $('#btn-claim-day-star');
  const claimText = $('#claim-btn-text');
  if (rec.dayStarClaimed) {
    claimBtn.disabled = true;
    claimText.textContent = '⭐ 오늘의 별 도장 완료! 정말 잘했어요!';
  } else if (pct >= 80) {
    claimBtn.disabled = false;
    claimText.textContent = state.config.requireParentPin
      ? '엄마·아빠 확인받고 오늘의 ⭐ 별 받기!'
      : '오늘의 ⭐ 별 도장 받기!';
  } else {
    claimBtn.disabled = false;
    claimText.textContent = `할 일을 다 끝내면 ⭐ 별을 받아요! (${doneCount}/${total})`;
  }
}

function renderCalendar() {
  const year = calendarViewDate.getFullYear();
  const month = calendarViewDate.getMonth();
  $('#cal-month-title').textContent = `☃️ ${year}년 ${month + 1}월`;

  const startDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = formatDateKey(new Date());

  const cells = [];
  for (let i = 0; i < startDow; i++) {
    cells.push('<div class="cal-cell cal-cell--empty"></div>');
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(year, month, d);
    const key = formatDateKey(dt);
    const { type, meta, items } = getScheduleForDate(key);
    const rec = state.days[key];
    const done = rec ? items.filter((it) => rec.checkedIds.includes(it.id)).length : 0;
    const pct = items.length > 0 ? Math.round((done / items.length) * 100) : 0;
    const claimed = Boolean(rec?.dayStarClaimed);
    const special = state.specialDates[key];
    const dow = dt.getDay();
    const numClass = dow === 0 ? 'is-sun' : dow === 6 ? 'is-sat' : '';

    cells.push(`
      <button type="button" class="cal-cell cal-cell--${type} ${key === selectedDateKey ? 'is-selected' : ''} ${key === todayKey ? 'is-today' : ''}" data-cal-date="${key}">
        <div class="cal-cell__top">
          <span class="cal-day-num ${numClass}">${d}</span>
          <span class="cal-star-stamp">${claimed ? '⭐' : ''}</span>
        </div>
        <div>
          ${special ? `<span class="cal-special-badge">${escapeHtml(special)}</span>` : ''}
          <div class="cal-cell__summary">${escapeHtml(meta.summary)}</div>
          <div class="cal-mini-bar"><div class="cal-mini-bar__fill" style="width:${pct}%"></div></div>
        </div>
      </button>
    `);
  }

  $('#calendar-grid').innerHTML = cells.join('');
}

function renderShop() {
  const cfg = state.config;
  $('#shop-total-stars').textContent = String(state.totalStarsEarned);
  $('#shop-goal-stars').textContent = String(cfg.goalStars);
  $('#shop-avail-stars').textContent = String(state.availableStars);

  const pct = Math.min(100, Math.round((state.totalStarsEarned / cfg.goalStars) * 100));
  $('#shop-milestone-bar').style.width = `${pct}%`;

  $('#milestone-grid').innerHTML = cfg.milestones
    .map((m) => {
      const reached = state.totalStarsEarned >= m.stars;
      return `
        <div class="milestone-node ${reached ? 'is-reached' : ''}">
          <span class="milestone-node__stars">⭐ ${m.stars}개</span>
          <span class="milestone-node__reward">${m.emoji} ${escapeHtml(m.reward)}</span>
          <span class="milestone-node__state">${reached ? '✅ 달성!' : `${m.stars - state.totalStarsEarned}개 남음`}</span>
        </div>
      `;
    })
    .join('');

  $('#shop-stats-line').textContent = `보너스 별 +${state.bonusStarsEarned}개 · 교환 ${state.coupons.length}회`;

  $('#shop-grid').innerHTML = cfg.shopItems
    .map((item) => {
      const canBuy = state.availableStars >= item.cost;
      return `
        <div class="shop-item">
          <div class="shop-item__top">
            <div class="shop-item__emoji">${item.emoji}</div>
            <div>
              <h3 class="shop-item__title">${escapeHtml(item.title)}</h3>
              <p class="shop-item__desc">${escapeHtml(item.desc || '별을 모아 바꿀 수 있어요!')}</p>
            </div>
          </div>
          <button type="button" class="shop-buy-btn" data-buy-id="${item.id}" ${canBuy ? '' : 'disabled'}>
            ⭐ ${item.cost}개로 바꾸기
          </button>
        </div>
      `;
    })
    .join('');

  const couponsEl = $('#coupons-list');
  if (state.coupons.length === 0) {
    couponsEl.innerHTML = '<div class="empty-state">아직 바꾼 쿠폰이 없어요. 별을 모아 원하는 보상으로 바꿔 보세요! 🎁</div>';
  } else {
    couponsEl.innerHTML = state.coupons
      .slice()
      .reverse()
      .map(
        (c) => `
          <div class="coupon-ticket ${c.used ? 'is-used' : ''}">
            <div class="coupon-ticket__info">
              <span class="coupon-ticket__emoji">${c.emoji}</span>
              <div>
                <div class="coupon-ticket__title">${escapeHtml(c.title)}</div>
                <div class="coupon-ticket__date">${c.date} · ⭐ ${c.cost}개</div>
              </div>
            </div>
            <button type="button" class="btn-mini ${c.used ? 'btn-mini--ghost' : 'btn-mini--primary'}" data-toggle-coupon="${c.id}">
              ${c.used ? '사용 완료 ✓' : '사용하기'}
            </button>
          </div>
        `
      )
      .join('');
  }

  // Automatic Badges Shelf
  const unlockedSet = new Set(state.unlockedBadges);
  $('#badge-count-stat').textContent = `${unlockedSet.size} / ${BADGES.length}개 획득`;
  $('#badge-grid').innerHTML = BADGES.map((b) => {
    const open = unlockedSet.has(b.id);
    return `
      <div class="badge-tile ${open ? 'is-unlocked' : 'is-locked'}">
        <div class="badge-tile__emoji">${open ? b.emoji : '🔒'}</div>
        <div class="badge-tile__name">${escapeHtml(b.name)}</div>
        <div class="badge-tile__cond">${escapeHtml(b.cond)}</div>
      </div>
    `;
  }).join('');
}

function renderStickers() {
  const unlocked = new Set(state.unlockedStickers || []);
  const pulls = state.gachaPulls || 0;
  $('#gacha-pull-count').textContent = String(pulls);
  $('#btn-pull-gacha').disabled = pulls <= 0;
  $('#gacha-collected-stat').textContent = `모은 스티커 ${unlocked.size} / ${STICKER_CATALOG.length}종`;

  const rarityLabel = { common: '일반', rare: '레어', legend: '전설' };
  $('#sticker-grid').innerHTML = STICKER_CATALOG.map((stk) => {
    const isOpen = unlocked.has(stk.id);
    return `
      <div class="sticker-card ${isOpen ? `is-unlocked rarity-${stk.rarity}` : 'is-locked'}">
        <span class="rarity-tag rarity-tag--${stk.rarity}">${rarityLabel[stk.rarity]}</span>
        <div class="sticker-emoji">${isOpen ? stk.emoji : '❓'}</div>
        <div class="sticker-name">${isOpen ? escapeHtml(stk.name) : '???'}</div>
        <div class="sticker-desc">${isOpen ? escapeHtml(stk.desc) : '캡슐을 돌려 찾아보세요!'}</div>
      </div>
    `;
  }).join('');
}

function renderAll() {
  renderHeader();
  renderPetCard();
  renderSidebarSummary();
  renderTodayMissions();
  renderQuizEntry();
  renderCalendar();
  renderShop();
  renderStickers();
  updateClockAndAlarms();
}

// ============================================================================
// Live Clock & Gentle Korean Voice Alarm
// ============================================================================

function parseStartMinutes(timeStr) {
  const m = String(timeStr || '').match(/(\d{1,2}):(\d{2})/);
  if (!m) return null;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

function updateClockAndAlarms() {
  const now = new Date();
  $('#clock-time').textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  $('#clock-date').textContent = `${now.getMonth() + 1}월 ${now.getDate()}일 (${WEEKDAY_KO[now.getDay()]})`;

  const todayKey = formatDateKey(now);
  const { items } = getScheduleForDate(todayKey);
  const rec = getDayRecord(todayKey);
  const nowMin = now.getHours() * 60 + now.getMinutes();

  let nextItem = null;
  let minDiff = Infinity;

  for (const it of items) {
    const startMin = parseStartMinutes(it.time);
    if (startMin === null) continue;
    const diff = startMin - nowMin;

    if (diff === 0 && !rec.checkedIds.includes(it.id)) {
      const alarmKey = `${todayKey}_${it.id}`;
      if (!announcedAlarmKeys.has(alarmKey)) {
        announcedAlarmKeys.add(alarmKey);
        sound.playAlarm();
        showToast(`⏰ ${it.emoji} ${it.title} 시간이에요!`);
        sound.speak(`${state.config.childName}야, ${it.title} 시간이에요!`);
      }
    }

    if (diff >= -5 && !rec.checkedIds.includes(it.id) && diff < minDiff) {
      minDiff = diff;
      nextItem = it;
    }
  }

  const labelEl = $('#next-alarm-label');
  const titleEl = $('#next-alarm-title');
  if (nextItem) {
    if (minDiff <= 0) {
      labelEl.textContent = `지금 할 시간! (${nextItem.time})`;
    } else if (minDiff < 60) {
      labelEl.textContent = `${minDiff}분 뒤 · ${nextItem.time}`;
    } else {
      const hrs = Math.floor(minDiff / 60);
      const mins = minDiff % 60;
      labelEl.textContent = `${hrs}시간 ${mins > 0 ? `${mins}분 ` : ''}뒤 · ${nextItem.time}`;
    }
    titleEl.textContent = `${nextItem.emoji} ${nextItem.title}`;
    $('#btn-speak-next').dataset.speak = `다음 할 일은 ${nextItem.title}이에요!`;
  } else {
    labelEl.textContent = '오늘 예정된 할 일 끝!';
    titleEl.textContent = '✨ 정말 잘했어요! 푹 쉬어요';
    $('#btn-speak-next').dataset.speak = '오늘 예정된 할 일이 모두 끝났어요! 최고예요!';
  }
}

// ============================================================================
// Game Interactions (Simple, Tactile, Instant Joy)
// ============================================================================

function triggerCastleImpact() {
  const castleBtn = $('#btn-tap-pet');
  if (!castleBtn) return;
  castleBtn.classList.remove('is-impact');
  void castleBtn.offsetWidth;
  castleBtn.classList.add('is-impact');
}

function handleToggleMission(missionId, clickEvent) {
  const { items } = getScheduleForDate(selectedDateKey);
  const item = items.find((it) => it.id === missionId);
  if (!item) return;

  const rec = getDayRecord(selectedDateKey);
  const idx = rec.checkedIds.indexOf(missionId);
  const now = Date.now();

  if (idx >= 0) {
    rec.checkedIds.splice(idx, 1);
    // Reset active combo streak whenever any item is unchecked
    comboCount = 0;
    sound.playUncheck();
  } else {
    rec.checkedIds.push(missionId);
    const x = clickEvent?.clientX || window.innerWidth / 2;
    const y = clickEvent?.clientY || window.innerHeight / 2;

    // Only credit COMBO & celebration the FIRST time this mission is checked today!
    const isFreshToday = !rec.comboCreditedIds.includes(missionId);
    if (isFreshToday) {
      rec.comboCreditedIds.push(missionId);
      if (now - lastCheckTs < 4500 && comboCount > 0) comboCount++;
      else comboCount = 1;
      lastCheckTs = now;

      sound.playCheck(comboCount);
      spawnRippleRing(x, y, comboCount >= 2 ? 'gold' : 'mint');
      launchFlyingOrb(x, y, $('#btn-tap-pet'), comboCount >= 2 ? '⭐' : '🧱', triggerCastleImpact);

      const popText = comboCount >= 2 ? `🔥 ${comboCount} COMBO! 최고!` : '🧱 벽돌 하나 뚝딱!';
      spawnFloatPopup(popText, x, y, comboCount >= 2 ? 'gold' : 'mint');

      const blockItems = items.filter((it) => it.block === item.block);
      if (blockItems.every((it) => rec.checkedIds.includes(it.id)) && !rec.clearedBlocks.includes(item.block)) {
        rec.clearedBlocks.push(item.block);
        sound.playBlockClear();
        confetti.burst(65, x, y);
        const names = { morning: '오전 공부', afternoon: '오후 할 일', evening: '저녁 루틴' };
        renderPetCard(`우와!! ${names[item.block]}를 다 끝냈어!! 성이 더 튼튼해졌어! 🏰🎉`);
        showToast(`🎉 ${names[item.block]} 모두 완료!`);
      } else {
        renderPetCard(`"${item.title}" 완료! 멋진 성이 되어가고 있어요! 🧱`);
      }
    } else {
      // Re-checking a previously unchecked item: gentle pop only, zero combo abuse
      comboCount = 0;
      sound.playPop();
      spawnRippleRing(x, y, 'mint');
      spawnFloatPopup('다시 완료 ✓', x, y, 'mint');
    }
  }

  saveState();
  renderAll();
}

function handleToggleBonus(bonusId, clickEvent) {
  const rec = getDayRecord(selectedDateKey);
  const idx = rec.bonusIds.indexOf(bonusId);
  if (idx >= 0) {
    rec.bonusIds.splice(idx, 1);
    sound.playUncheck();
  } else {
    rec.bonusIds.push(bonusId);
    sound.playCheck(3);
    const x = clickEvent?.clientX || window.innerWidth / 2;
    const y = clickEvent?.clientY || window.innerHeight / 2;
    spawnRippleRing(x, y, 'gold');
    launchFlyingOrb(x, y, $('#btn-tap-pet'), '✨', triggerCastleImpact);
    spawnFloatPopup('반짝! ✨', x, y, 'gold');

    const bonusList = state.config.bonusMissions;
    const allDone = bonusList.length > 0 && bonusList.every((b) => rec.bonusIds.includes(b.id));
    if (allDone && !rec.bonusStarClaimed) {
      rec.bonusStarClaimed = true;
      const prevStage = getCastleStage(state.totalStarsEarned);
      state.totalStarsEarned += 1;
      state.availableStars += 1;
      state.bonusStarsEarned += 1;
      state.gachaPulls = (state.gachaPulls || 0) + 1;
      const newStage = getCastleStage(state.totalStarsEarned);
      checkAndUnlockBadges();

      sound.playFanfare();
      saveState();
      renderAll();

      if (newStage.level > prevStage.level) {
        triggerEvolutionModal(newStage);
      } else {
        showCelebration({
          visualHtml: '✨',
          title: '보너스 미션 성공!',
          body: `반짝 보너스 미션 ${bonusList.length}개를 모두 완료했어요!`,
          rewardText: '⭐ 보너스 별 +1개 · 🎰 스티커 뽑기 +1회!',
          shower: true,
        });
      }
      return;
    }
  }

  saveState();
  renderAll();
}

function handleClaimDailyStar() {
  const { items } = getScheduleForDate(selectedDateKey);
  const rec = getDayRecord(selectedDateKey);
  if (rec.dayStarClaimed) return;

  const doneCount = items.filter((it) => rec.checkedIds.includes(it.id)).length;
  const pct = items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0;

  if (pct < 80) {
    sound.playError();
    showToast(`오늘 할 일을 더 완료해 보세요! (${doneCount}/${items.length})`);
    return;
  }

  const grantStar = () => {
    const prevStage = getCastleStage(state.totalStarsEarned);
    rec.dayStarClaimed = true;
    state.totalStarsEarned += 1;
    state.availableStars += 1;
    state.gachaPulls = (state.gachaPulls || 0) + 1;
    const newStage = getCastleStage(state.totalStarsEarned);
    checkAndUnlockBadges();

    sound.playFanfare();
    saveState();
    renderAll();

    if (newStage.level > prevStage.level) {
      triggerEvolutionModal(newStage);
    } else {
      showCelebration({
        visualHtml: '🏰',
        title: '오늘의 별 도장 성공!',
        body: `${state.config.childName}의 별빛 성이 오늘도 한 칸 더 튼튼해졌어요!`,
        rewardText: '⭐ 오늘의 별 +1개 · 🎰 스티커 뽑기 +1회!',
        shower: true,
      });
    }
  };

  if (state.config.requireParentPin) {
    openPinModal('👨‍👩‍👧 엄마·아빠 확인받고 별 받기', '오늘 할 일을 확인하고 비밀번호 4자리를 눌러 주세요.', grantStar);
  } else {
    grantStar();
  }
}

function handlePullGacha() {
  if ((state.gachaPulls || 0) <= 0) {
    sound.playError();
    showToast('뽑기 기회가 없어요! 별을 모으면 뽑기 기회가 생겨요.');
    return;
  }

  const machine = $('#gacha-machine-visual');
  machine.classList.remove('is-shaking');
  void machine.offsetWidth;
  machine.classList.add('is-shaking');
  sound.playGachaSpin();

  state.gachaPulls -= 1;
  state.unlockedStickers = state.unlockedStickers || [];

  const unlockedSet = new Set(state.unlockedStickers);
  const locked = STICKER_CATALOG.filter((s) => !unlockedSet.has(s.id));
  const pool = locked.length > 0 ? locked : STICKER_CATALOG;

  const weighted = [];
  pool.forEach((stk) => {
    const w = stk.rarity === 'common' ? 6 : stk.rarity === 'rare' ? 3 : 1;
    for (let i = 0; i < w; i++) weighted.push(stk);
  });
  const picked = weighted[Math.floor(Math.random() * weighted.length)];
  const isNew = !unlockedSet.has(picked.id);
  if (isNew) state.unlockedStickers.push(picked.id);

  saveState();

  setTimeout(() => {
    sound.playFanfare();
    renderAll();
    const rarityKo = { common: '일반', rare: '✨ 레어', legend: '👑 전설' }[picked.rarity];
    showCelebration({
      visualHtml: picked.emoji,
      title: isNew ? `NEW! ${picked.name}` : `${picked.name} 다시 뽑았어요!`,
      body: picked.desc,
      rewardText: `${rarityKo} 스티커 도감 등록!`,
      shower: picked.rarity !== 'common',
    });
  }, 520);
}

function triggerEvolutionModal(newStage) {
  renderPetCard(`신분 상승!! ${newStage.rankEmoji} "${newStage.rankName}"(이)가 되었어요!! 👑🏰✨`);
  showCelebration({
    visualHtml: `<div class="celebrate-duo"><img src="${newStage.image}" alt="${escapeHtml(newStage.name)}" /><img src="${newStage.ownerImage}" alt="${escapeHtml(newStage.rankName)}" /></div>`,
    title: `👑 신분 상승! ${newStage.rankName}`,
    body: `${newStage.rankDesc} "${newStage.name}"도 함께 완공되었어요!`,
    rewardText: `${newStage.badge} 달성!`,
    shower: true,
  });
}

function handleTapPet() {
  const btn = $('#btn-tap-pet');
  btn.classList.remove('is-bouncing');
  void btn.offsetWidth;
  btn.classList.add('is-bouncing');

  sound.playPetTap();
  const stage = getCastleStage(state.totalStarsEarned);
  const line = stage.lines[Math.floor(Math.random() * stage.lines.length)];
  renderPetCard(line);

  const rect = btn.getBoundingClientRect();
  spawnFloatPopup('🔨 뚝딱뚝딱!', rect.left + rect.width / 2, rect.top + 20, 'gold');
}

// ============================================================================
// 3D Castle & Owner Interactive Zoom Showcase (Locked Future Stages Sealed!)
// ============================================================================

let castleZoomStageLevel = 1;
let castleZoomMode = 'castle'; // 'castle' | 'owner'
let castleZoomScale = 1;
let castleZoomPanX = 0;
let castleZoomPanY = 0;
let castleZoomDragging = false;
let castleZoomDragStartX = 0;
let castleZoomDragStartY = 0;
let castleZoomOriginPanX = 0;
let castleZoomOriginPanY = 0;
let castleZoomLastTapAt = 0;

function clampCastleZoomPan() {
  const vp = $('#castle-zoom-viewport');
  if (!vp || castleZoomScale <= 1.01) {
    castleZoomPanX = 0;
    castleZoomPanY = 0;
    return;
  }
  const maxX = ((castleZoomScale - 1) * vp.clientWidth) * 0.48;
  const maxY = ((castleZoomScale - 1) * vp.clientHeight) * 0.48;
  castleZoomPanX = Math.max(-maxX, Math.min(maxX, castleZoomPanX));
  castleZoomPanY = Math.max(-maxY, Math.min(maxY, castleZoomPanY));
}

function applyCastleZoomTransform() {
  clampCastleZoomPan();
  const img = $('#castle-zoom-img');
  const vp = $('#castle-zoom-viewport');
  const label = $('#castle-zoom-level');
  const panHint = $('#castle-zoom-pan-hint');
  if (img) {
    img.style.transform = `translate3d(${castleZoomPanX.toFixed(1)}px, ${castleZoomPanY.toFixed(1)}px, 0) scale(${castleZoomScale.toFixed(2)})`;
  }
  if (vp) {
    vp.classList.toggle('is-zoomed', castleZoomScale > 1.02);
  }
  if (label) {
    label.textContent = `${Math.round(castleZoomScale * 100)}%`;
  }
  if (panHint) {
    panHint.hidden = castleZoomScale <= 1.05;
  }
}

function setCastleZoomScale(nextScale) {
  castleZoomScale = Math.max(1, Math.min(2.5, Math.round(nextScale * 100) / 100));
  applyCastleZoomTransform();
}

function resetCastleZoom() {
  castleZoomScale = 1;
  castleZoomPanX = 0;
  castleZoomPanY = 0;
  applyCastleZoomTransform();
}

function renderCastleZoom() {
  const currentStage = getCastleStage(state.totalStarsEarned);
  // Strictly clamp to unlocked stages only — never preview locked future castles or ranks!
  const safeLevel = Math.min(castleZoomStageLevel, currentStage.level);
  castleZoomStageLevel = safeLevel;
  const viewStage =
    CASTLE_STAGES.find((s) => s.level === safeLevel) || currentStage;

  // Update Castle / Owner mode tabs
  $$('[data-zoom-mode]').forEach((tab) => {
    tab.classList.toggle('is-active', tab.dataset.zoomMode === castleZoomMode);
  });

  const isOwner = castleZoomMode === 'owner';
  const img = $('#castle-zoom-img');
  if (img) {
    img.setAttribute('src', isOwner ? viewStage.ownerImage : viewStage.image);
    img.setAttribute(
      'alt',
      isOwner
        ? `${state.config.childName} · ${viewStage.rankName} 확대 이미지`
        : `${viewStage.name} 확대 이미지`
    );
  }

  const tapBtn = $('#btn-castle-zoom-tap');
  if (tapBtn) {
    tapBtn.textContent = isOwner ? '✨ 반짝!' : '🔨 뚝딱!';
  }

  $('#castle-zoom-badge').textContent = viewStage.badge;
  const rankChip = $('#castle-zoom-rank-chip');
  if (rankChip) {
    rankChip.textContent = `${viewStage.rankEmoji} 신분: ${viewStage.rankName}`;
  }
  $('#castle-zoom-name').textContent = isOwner
    ? `${state.config.childName} · ${viewStage.rankName}`
    : viewStage.name;
  $('#castle-zoom-desc').textContent = isOwner ? viewStage.rankDesc : viewStage.desc;

  const statusEl = $('#castle-zoom-status');
  if (statusEl) {
    statusEl.classList.remove('is-locked');
    if (viewStage.level === currentStage.level) {
      statusEl.textContent = isOwner
        ? `✨ 현재 ${state.config.childName}의 신분이에요!`
        : '✨ 지금 지어지고 있는 나의 성!';
    } else {
      statusEl.textContent = '✅ 달성 완료한 단계!';
    }
  }

  const goalStars = Math.max(1, state.config.goalStars || 20);
  const pct = Math.min(100, Math.round((state.totalStarsEarned / goalStars) * 100));
  $('#castle-zoom-progress-fill').style.width = `${pct}%`;
  $('#castle-zoom-progress-text').textContent = `현재 모은 별 ⭐ ${state.totalStarsEarned}개 / 목표 ${goalStars}개`;

  // 5-stage gallery: unlocked stages show real thumbnails; locked stages show sealed 🔒 ? mystery boxes (NO image preview!)
  const stagesEl = $('#castle-zoom-stages');
  if (stagesEl) {
    stagesEl.innerHTML = CASTLE_STAGES.map((st) => {
      const unlocked = st.level <= currentStage.level;
      if (!unlocked) {
        return `
          <button type="button" class="castle-stage-thumb is-locked-secret" data-zoom-locked="${st.minStars}" data-zoom-level="${st.level}" aria-label="${st.level}단계 잠김 (별 ${st.minStars}개 필요)">
            <div class="castle-secret-box" aria-hidden="true">🔒</div>
            <span>⭐ ${st.minStars}개</span>
          </button>
        `;
      }
      const selected = st.level === viewStage.level;
      const thumbSrc = isOwner ? st.ownerImage : st.image;
      const thumbLabel = isOwner ? st.rankShort : st.shortLabel;
      return `
        <button type="button" class="castle-stage-thumb ${selected ? 'is-selected' : ''}" data-zoom-stage="${st.level}" aria-label="${st.level}단계 ${escapeHtml(thumbLabel)} 보기">
          <img src="${thumbSrc}" alt="${escapeHtml(thumbLabel)}" />
          <span>${st.level}단계</span>
        </button>
      `;
    }).join('');
  }

  applyCastleZoomTransform();
}

function openCastleZoom(stageLevel = null, mode = 'castle') {
  const current = getCastleStage(state.totalStarsEarned);
  const requested = stageLevel || current.level;
  castleZoomStageLevel = Math.min(requested, current.level);
  castleZoomMode = mode === 'owner' ? 'owner' : 'castle';
  resetCastleZoom();
  renderCastleZoom();
  sound.playPop();
  openModal('modal-castle-zoom');
}

function triggerCastleZoomTap() {
  const vp = $('#castle-zoom-viewport');
  if (!vp) return;
  sound.playPetTap();
  vp.classList.remove('is-bouncing');
  void vp.offsetWidth;
  vp.classList.add('is-bouncing');
  setTimeout(() => vp.classList.remove('is-bouncing'), 420);
  const rect = vp.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  confetti.burst(28, cx, cy);
  spawnRippleRing(cx, cy, 'gold');
  const stage = getCastleStage(state.totalStarsEarned);
  spawnFloatPopup(
    castleZoomMode === 'owner' ? `${stage.rankEmoji} ${stage.rankName} 파이팅!` : '🔨 뚝딱뚝딱!',
    cx,
    rect.top + 48,
    'gold'
  );
}

function handleBuyShopItem(itemId) {
  const item = state.config.shopItems.find((s) => s.id === itemId);
  if (!item) return;
  if (state.availableStars < item.cost) {
    sound.playError();
    showToast('쓸 수 있는 별이 조금 더 필요해요!');
    return;
  }

  state.availableStars -= item.cost;
  state.coupons.push({
    id: `cp_${Date.now()}`,
    itemId: item.id,
    emoji: item.emoji,
    title: item.title,
    cost: item.cost,
    date: formatDateKey(new Date()),
    used: false,
  });

  sound.playFanfare();
  saveState();
  renderAll();
  showCelebration({
    visualHtml: item.emoji,
    title: '교환권 획득!',
    body: `[${item.title}]을 쿠폰함에 넣었어요! 엄마·아빠에게 보여 주세요.`,
    rewardText: `⭐ ${item.cost}개 사용 · 남은 별 ${state.availableStars}개`,
    shower: false,
  });
}

// ============================================================================
// Focus Rocket Timer
// ============================================================================

const RING_CIRCUMFERENCE = 2 * Math.PI * 94;

function updateTimerDisplay() {
  const mins = Math.floor(timerRemainSec / 60);
  const secs = timerRemainSec % 60;
  $('#timer-readout').textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const ratio = timerTotalSec > 0 ? timerRemainSec / timerTotalSec : 0;
  const circle = $('#timer-progress-circle');
  circle.style.strokeDasharray = String(RING_CIRCUMFERENCE);
  circle.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - ratio));
  circle.style.stroke = timerRemainSec <= 60 ? '#f43f5e' : '#0ea5e9';
}

function setTimerMinutes(minutes, missionLabel = null) {
  stopTimer();
  timerTotalSec = minutes * 60;
  timerRemainSec = timerTotalSec;
  if (missionLabel) {
    $('#timer-mission-label').textContent = `🎯 ${missionLabel}`;
  }
  $$('.preset-chip').forEach((btn) => {
    btn.classList.toggle('is-selected', Number(btn.dataset.minutes) === minutes);
  });
  $('#timer-status').textContent = '준비 완료!';
  $('#btn-timer-start').textContent = '▶ 출발하기!';
  updateTimerDisplay();
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  timerRunning = false;
  $('#timer-rocket').classList.remove('is-flying');
}

function toggleTimerStart() {
  if (timerRunning) {
    stopTimer();
    $('#timer-status').textContent = '잠시 멈춤';
    $('#btn-timer-start').textContent = '▶ 계속하기';
    sound.playPop();
    return;
  }
  if (timerRemainSec <= 0) timerRemainSec = timerTotalSec;
  timerRunning = true;
  $('#timer-rocket').classList.add('is-flying');
  $('#timer-status').textContent = '집중 비행 중! 🚀';
  $('#btn-timer-start').textContent = '⏸ 잠시 멈춤';
  sound.playPop();

  timerInterval = setInterval(() => {
    timerRemainSec -= 1;
    updateTimerDisplay();
    if (timerRemainSec <= 0) {
      stopTimer();
      state.focusSessionsDone += 1;
      checkAndUnlockBadges();
      saveState();
      renderAll();
      sound.playFanfare();
      closeModal('modal-timer');
      showCelebration({
        visualHtml: '🚀',
        title: '집중 로켓 도착!',
        body: '끝까지 집중해서 공부했어요! 정말 멋져요!',
        rewardText: `🔥 집중 완료 ${state.focusSessionsDone}회 달성!`,
        shower: true,
      });
    }
  }, 1000);
}

// ============================================================================
// Parent PIN Modal & Admin Mode
// ============================================================================

function openPinModal(title, desc, onSuccess) {
  pinBuffer = '';
  pinCallback = onSuccess;
  $('#pin-modal-title').textContent = title;
  $('#pin-modal-desc').textContent = desc;
  $('#pin-error').hidden = true;
  updatePinDots();
  openModal('modal-pin');
}

function updatePinDots() {
  $$('#pin-dots .pin-dot').forEach((dot, i) => {
    dot.classList.toggle('is-filled', i < pinBuffer.length);
  });
}

function handlePinKey(key) {
  sound.playPop();
  $('#pin-error').hidden = true;
  if (key === 'clear') {
    pinBuffer = '';
    updatePinDots();
    return;
  }
  if (key === 'back') {
    pinBuffer = pinBuffer.slice(0, -1);
    updatePinDots();
    return;
  }
  if (pinBuffer.length >= 4) return;
  pinBuffer += key;
  updatePinDots();

  if (pinBuffer.length === 4) {
    if (pinBuffer === state.config.parentPin) {
      const cb = pinCallback;
      pinCallback = null;
      closeModal('modal-pin');
      if (cb) cb();
    } else {
      sound.playError();
      $('#pin-error').hidden = false;
      pinBuffer = '';
      setTimeout(updatePinDots, 260);
    }
  }
}

function buildEmojiOptions(catalog, selectedEmoji) {
  const hasSelected = selectedEmoji && catalog.some((item) => item.emoji === selectedEmoji);
  const items = hasSelected
    ? catalog
    : selectedEmoji
    ? [{ emoji: selectedEmoji, label: `${selectedEmoji} 현재 아이콘` }, ...catalog]
    : catalog;
  return items
    .map(
      (item) =>
        `<option value="${escapeHtml(item.emoji)}"${
          item.emoji === selectedEmoji ? ' selected' : ''
        }>${escapeHtml(item.label)}</option>`
    )
    .join('');
}

function populateAdminEmojiSelects() {
  const routineSel = $('#adm-new-emoji');
  if (routineSel) {
    const cur = routineSel.value || ROUTINE_EMOJIS[0].emoji;
    routineSel.innerHTML = buildEmojiOptions(ROUTINE_EMOJIS, cur);
  }
  const bonusSel = $('#adm-bonus-emoji');
  if (bonusSel) {
    const cur = bonusSel.value || BONUS_EMOJIS[BONUS_EMOJIS.length - 1].emoji;
    bonusSel.innerHTML = buildEmojiOptions(BONUS_EMOJIS, cur);
  }
  const shopSel = $('#adm-shop-emoji');
  if (shopSel) {
    const cur = shopSel.value || SHOP_EMOJIS[5].emoji;
    shopSel.innerHTML = buildEmojiOptions(SHOP_EMOJIS, cur);
  }
}

function openAdminPanel() {
  const cfg = state.config;
  $('#adm-child-name').value = cfg.childName;
  $('#adm-vacation-title').value = cfg.vacationTitle;
  $('#adm-season-badge').value = cfg.seasonBadge;
  $('#adm-dday-label').value = cfg.ddayLabel;
  $('#adm-dday-date').value = cfg.ddayDate;
  $('#adm-goal-stars').value = cfg.goalStars;
  $('#adm-cheer-msg').value = cfg.cheerMessage;
  $('#adm-pin').value = cfg.parentPin;
  const citySel = $('#adm-weather-city');
  if (citySel) {
    citySel.innerHTML = WEATHER_CITIES.map(
      (c) => `<option value="${c.key}">${escapeHtml(c.name)}</option>`
    ).join('');
    citySel.value = cfg.weatherCity || 'seoul';
  }
  $('#adm-require-pin').checked = cfg.requireParentPin;
  $('#adm-voice-alarm').checked = cfg.voiceAlarmEnabled;

  populateAdminEmojiSelects();
  renderAdminRoutines();
  renderAdminRewards();
  openModal('modal-admin');
}

function renderAdminRoutines() {
  $$('#adm-weekday-seg .seg-btn').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.dow === adminWeekday);
  });
  const meta = state.config.weekdayMeta[adminWeekday] || DEFAULT_CONFIG.weekdayMeta[adminWeekday];
  const summaryEl = $('#adm-weekday-summary');
  if (summaryEl) summaryEl.value = meta?.summary || '';

  const list = state.config.weekdaySchedules[adminWeekday] || [];
  const blockBadge = { morning: '☀️오전', afternoon: '🌤️오후', evening: '🌙저녁' };
  $('#adm-routine-list').innerHTML = list
    .map(
      (it, idx) => `
      <div class="admin-row">
        <span>${blockBadge[it.block] || ''}</span>
        <span class="admin-row__time">${it.emoji} ${escapeHtml(it.time)}</span>
        <span class="admin-row__main">${escapeHtml(it.title)} ${it.focusMinutes ? '🚀' : ''}</span>
        <button type="button" class="btn-mini btn-mini--danger" data-del-routine="${idx}">삭제</button>
      </div>
    `
    )
    .join('');
}

function renderAdminRewards() {
  $('#adm-bonus-list').innerHTML = state.config.bonusMissions
    .map(
      (b, idx) => `
      <div class="admin-row">
        <select class="emoji-select emoji-select--compact" data-bonus-edit-emoji="${idx}" aria-label="보너스 아이콘 선택">
          ${buildEmojiOptions(BONUS_EMOJIS, b.emoji)}
        </select>
        <input type="text" value="${escapeHtml(b.title)}" class="input-grow" data-bonus-edit-title="${idx}" />
        <button type="button" class="btn-mini btn-mini--danger" data-del-bonus="${idx}">삭제</button>
      </div>
    `
    )
    .join('');

  $('#adm-shop-list').innerHTML = state.config.shopItems
    .map(
      (s, idx) => `
      <div class="admin-row">
        <span>${s.emoji}</span>
        <span class="admin-row__main">${escapeHtml(s.title)}</span>
        <strong>⭐ ${s.cost}개</strong>
        <button type="button" class="btn-mini btn-mini--danger" data-del-shop="${idx}">삭제</button>
      </div>
    `
    )
    .join('');
}

// ============================================================================
// Galaxy Tab Fullscreen, Screen Wake Lock & PWA Install
// ============================================================================

async function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
      showToast('⛶ 전체화면으로 전환되었어요!');
    } else {
      await document.exitFullscreen();
    }
  } catch {
    openModal('modal-install');
  }
}

async function toggleWakeLock() {
  if (!('wakeLock' in navigator)) {
    showToast('이 브라우저에서는 화면 켜짐 유지를 지원하지 않아요.');
    return;
  }
  try {
    if (wakeLockSentinel) {
      await wakeLockSentinel.release();
      wakeLockSentinel = null;
      showToast('화면 켜짐 유지를 껐어요.');
    } else {
      wakeLockSentinel = await navigator.wakeLock.request('screen');
      showToast('☀️ 책상 거치대 모드: 화면이 꺼지지 않아요!');
      wakeLockSentinel.addEventListener('release', () => {
        wakeLockSentinel = null;
      });
    }
  } catch {
    showToast('화면 켜짐 유지를 켤 수 없어요.');
  }
}

function initPwaAndFullscreen() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  const isStandalone =
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;

  const dismissed = sessionStorage.getItem('install_banner_dismissed') === '1';
  if (!isStandalone && !dismissed) {
    $('#install-banner').hidden = false;
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (!isStandalone) $('#install-banner').hidden = false;
  });

  document.addEventListener('fullscreenchange', () => {
    $('#btn-toggle-fullscreen').classList.toggle('is-on', Boolean(document.fullscreenElement));
  });
}

// ============================================================================
// Event Binding
// ============================================================================

function switchTab(tabName) {
  sound.playPop();
  $$('.nav-tab').forEach((btn) => btn.classList.toggle('is-active', btn.dataset.tab === tabName));
  $$('.view-pane').forEach((pane) => pane.classList.toggle('is-active', pane.id === `view-${tabName}`));
}

function shiftSelectedDate(deltaDays) {
  const d = parseDateKey(selectedDateKey);
  d.setDate(d.getDate() + deltaDays);
  selectedDateKey = formatDateKey(d);
  calendarViewDate = new Date(d.getFullYear(), d.getMonth(), 1);
  sound.playPop();
  renderAll();
}

function bindEvents() {
  $$('.nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  $('#btn-open-timer').addEventListener('click', () => {
    sound.playPop();
    openModal('modal-timer');
    updateTimerDisplay();
  });

  $('#btn-toggle-sound').addEventListener('click', () => {
    state.config.soundMuted = !state.config.soundMuted;
    saveState();
    renderHeader();
    if (!state.config.soundMuted) sound.playPop();
    showToast(state.config.soundMuted ? '🔇 소리를 껐어요.' : '🔊 소리를 켰어요!');
  });

  $('#btn-toggle-fullscreen').addEventListener('click', toggleFullscreen);
  $('#btn-toggle-wakelock').addEventListener('click', toggleWakeLock);

  $('#btn-open-parent').addEventListener('click', () => {
    sound.playPop();
    openPinModal('⚙️ 엄마·아빠 설정', '비밀번호 4자리를 입력해 주세요. (기본: 1234)', openAdminPanel);
  });

  $('#btn-install-pwa').addEventListener('click', async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const res = await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      if (res.outcome === 'accepted') {
        $('#install-banner').hidden = true;
        showToast('🎉 홈 화면에 설치되었어요!');
      }
    } else {
      openModal('modal-install');
    }
  });

  $('#btn-dismiss-install').addEventListener('click', () => {
    $('#install-banner').hidden = true;
    sessionStorage.setItem('install_banner_dismissed', '1');
  });

  $('#btn-trigger-fs-now').addEventListener('click', () => {
    closeModal('modal-install');
    toggleFullscreen();
  });

  $('#btn-tap-pet').addEventListener('click', handleTapPet);
  $('#btn-tap-pet').addEventListener('dblclick', () => openCastleZoom(null, 'castle'));
  $('#btn-open-castle-zoom')?.addEventListener('click', () => openCastleZoom(null, 'castle'));
  $('#btn-open-owner-zoom')?.addEventListener('click', () => openCastleZoom(null, 'owner'));
  $('#castle-steps')?.addEventListener('click', (e) => {
    const lockedBtn = e.target.closest('[data-castle-locked]');
    if (lockedBtn) {
      sound.playPop();
      const need = lockedBtn.dataset.castleLocked;
      const lvl = lockedBtn.dataset.castleLevel;
      showToast(`🔒 비밀이에요! 별 ${need}개를 모으면 ${lvl}단계 성과 새 신분이 공개돼요!`);
      return;
    }
    const stepBtn = e.target.closest('[data-castle-stage]');
    if (!stepBtn) return;
    openCastleZoom(Number(stepBtn.dataset.castleStage), 'castle');
  });

  $$('[data-zoom-mode]').forEach((tab) => {
    tab.addEventListener('click', () => {
      castleZoomMode = tab.dataset.zoomMode === 'owner' ? 'owner' : 'castle';
      sound.playPop();
      resetCastleZoom();
      renderCastleZoom();
    });
  });

  $('#btn-castle-zoom-in')?.addEventListener('click', () => {
    sound.playPop();
    setCastleZoomScale(castleZoomScale + 0.3);
  });
  $('#btn-castle-zoom-out')?.addEventListener('click', () => {
    sound.playPop();
    setCastleZoomScale(castleZoomScale - 0.3);
  });
  $('#btn-castle-zoom-reset')?.addEventListener('click', () => {
    sound.playPop();
    resetCastleZoom();
  });
  $('#btn-castle-zoom-tap')?.addEventListener('click', triggerCastleZoomTap);
  $('#castle-zoom-stages')?.addEventListener('click', (e) => {
    const lockedBtn = e.target.closest('[data-zoom-locked]');
    if (lockedBtn) {
      sound.playPop();
      const need = lockedBtn.dataset.zoomLocked;
      const lvl = lockedBtn.dataset.zoomLevel;
      showToast(`🔒 미리볼 수 없어요! 별 ${need}개를 모으면 ${lvl}단계가 열려요!`);
      return;
    }
    const thumb = e.target.closest('[data-zoom-stage]');
    if (!thumb) return;
    castleZoomStageLevel = Number(thumb.dataset.zoomStage);
    sound.playPop();
    resetCastleZoom();
    renderCastleZoom();
  });

  const zoomVp = $('#castle-zoom-viewport');
  if (zoomVp) {
    zoomVp.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.2 : -0.2;
        setCastleZoomScale(castleZoomScale + delta);
      },
      { passive: false }
    );
    zoomVp.addEventListener('pointerdown', (e) => {
      const now = Date.now();
      if (now - castleZoomLastTapAt < 320) {
        castleZoomLastTapAt = 0;
        sound.playPop();
        setCastleZoomScale(castleZoomScale > 1.15 ? 1 : 1.8);
        return;
      }
      castleZoomLastTapAt = now;
      if (castleZoomScale <= 1.02) return;
      castleZoomDragging = true;
      castleZoomDragStartX = e.clientX;
      castleZoomDragStartY = e.clientY;
      castleZoomOriginPanX = castleZoomPanX;
      castleZoomOriginPanY = castleZoomPanY;
      zoomVp.classList.add('is-dragging');
      zoomVp.setPointerCapture?.(e.pointerId);
    });
    zoomVp.addEventListener('pointermove', (e) => {
      if (!castleZoomDragging) return;
      castleZoomPanX = castleZoomOriginPanX + (e.clientX - castleZoomDragStartX);
      castleZoomPanY = castleZoomOriginPanY + (e.clientY - castleZoomDragStartY);
      applyCastleZoomTransform();
    });
    const endZoomDrag = () => {
      if (!castleZoomDragging) return;
      castleZoomDragging = false;
      zoomVp.classList.remove('is-dragging');
    };
    zoomVp.addEventListener('pointerup', endZoomDrag);
    zoomVp.addEventListener('pointercancel', endZoomDrag);
  }
  $('#btn-quick-gacha')?.addEventListener('click', () => switchTab('stickers'));
  $('#btn-pull-gacha')?.addEventListener('click', handlePullGacha);

  $('#btn-speak-next').addEventListener('click', (e) => {
    const text = e.currentTarget.dataset.speak;
    sound.playPop();
    if (text) {
      sound.speak(text);
      showToast(`📢 ${text}`);
    }
  });

  $('#btn-cheer-hug').addEventListener('click', (e) => {
    sound.playBlockClear();
    confetti.burst(40, e.clientX, e.clientY);
    spawnFloatPopup('💖 파이팅!', e.clientX, e.clientY, 'coral');
    renderPetCard('엄마·아빠 응원 힘 듬뿍 받았어! 오늘도 멋지게 해 보자! 💪✨');
  });

  $('#btn-prev-day').addEventListener('click', () => shiftSelectedDate(-1));
  $('#btn-next-day').addEventListener('click', () => shiftSelectedDate(1));
  $('#btn-go-today').addEventListener('click', () => {
    selectedDateKey = formatDateKey(new Date());
    const d = parseDateKey(selectedDateKey);
    calendarViewDate = new Date(d.getFullYear(), d.getMonth(), 1);
    sound.playPop();
    renderAll();
  });

  // Delegated interactive handlers
  document.addEventListener('click', (e) => {
    const focusBtn = e.target.closest('[data-focus-min]');
    if (focusBtn) {
      e.stopPropagation();
      sound.playPop();
      setTimerMinutes(Number(focusBtn.dataset.focusMin), focusBtn.dataset.focusTitle);
      openModal('modal-timer');
      return;
    }

    const missionTile = e.target.closest('[data-mission-id]');
    if (missionTile) {
      handleToggleMission(missionTile.dataset.missionId, e);
      return;
    }

    const bonusTile = e.target.closest('[data-bonus-id]');
    if (bonusTile) {
      handleToggleBonus(bonusTile.dataset.bonusId, e);
      return;
    }

    const selectDateEl = e.target.closest('[data-select-date]');
    if (selectDateEl) {
      selectedDateKey = selectDateEl.dataset.selectDate;
      sound.playPop();
      renderAll();
      return;
    }

    const calDateEl = e.target.closest('[data-cal-date]');
    if (calDateEl) {
      selectedDateKey = calDateEl.dataset.calDate;
      switchTab('today');
      renderAll();
      return;
    }

    const buyBtn = e.target.closest('[data-buy-id]');
    if (buyBtn) {
      handleBuyShopItem(buyBtn.dataset.buyId);
      return;
    }

    const couponBtn = e.target.closest('[data-toggle-coupon]');
    if (couponBtn) {
      const c = state.coupons.find((cp) => cp.id === couponBtn.dataset.toggleCoupon);
      if (c) {
        c.used = !c.used;
        sound.playPop();
        saveState();
        renderShop();
      }
      return;
    }

    const closeBtn = e.target.closest('[data-close-modal]');
    if (closeBtn) {
      sound.playPop();
      closeModal(closeBtn.dataset.closeModal);
    }
  });

  $('#btn-claim-day-star').addEventListener('click', handleClaimDailyStar);

  $('#btn-reset-day').addEventListener('click', () => {
    const rec = getDayRecord(selectedDateKey);
    rec.checkedIds = [];
    rec.bonusIds = [];
    sound.playUncheck();
    saveState();
    renderAll();
    showToast('오늘 체크를 초기화했어요.');
  });

  // Simple 2 Study Trackers
  $('#btn-add-book').addEventListener('click', (e) => {
    state.booksRead += 1;
    checkAndUnlockBadges();
    sound.playCheck(2);
    spawnFloatPopup('📚 +1권!', e.clientX, e.clientY, 'mint');
    saveState();
    renderAll();
  });

  $('#btn-add-math').addEventListener('click', (e) => {
    state.mathPages += 2;
    checkAndUnlockBadges();
    sound.playCheck(2);
    spawnFloatPopup('🔢 +2쪽!', e.clientX, e.clientY, 'gold');
    saveState();
    renderAll();
  });

  // Calendar Month Switch
  $('#btn-cal-prev').addEventListener('click', () => {
    calendarViewDate = new Date(calendarViewDate.getFullYear(), calendarViewDate.getMonth() - 1, 1);
    sound.playPop();
    renderCalendar();
  });
  $('#btn-cal-next').addEventListener('click', () => {
    calendarViewDate = new Date(calendarViewDate.getFullYear(), calendarViewDate.getMonth() + 1, 1);
    sound.playPop();
    renderCalendar();
  });

  $('#btn-close-celebrate').addEventListener('click', () => {
    sound.playPop();
    closeModal('modal-celebrate');
  });

  // Timer controls
  $$('.preset-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      sound.playPop();
      setTimerMinutes(Number(chip.dataset.minutes));
    });
  });
  $('#btn-timer-start').addEventListener('click', toggleTimerStart);
  $('#btn-timer-reset').addEventListener('click', () => {
    sound.playPop();
    setTimerMinutes(Math.round(timerTotalSec / 60));
  });

  // PIN keypad
  $('#pin-keypad').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-pin]');
    if (btn) handlePinKey(btn.dataset.pin);
  });

  // Admin tabs
  $$('.admin-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      sound.playPop();
      const target = tab.dataset.adminTab;
      $$('.admin-tab').forEach((t) => t.classList.toggle('is-active', t === tab));
      $$('.admin-pane').forEach((p) => p.classList.toggle('is-active', p.id === `admin-pane-${target}`));
    });
  });

  $('#btn-save-profile').addEventListener('click', () => {
    const pin = $('#adm-pin').value.trim();
    if (!/^\d{4}$/.test(pin)) {
      showToast('비밀번호는 숫자 4자리로 입력해 주세요.');
      return;
    }
    const cfg = state.config;
    cfg.childName = $('#adm-child-name').value.trim() || '한서준';
    cfg.vacationTitle = $('#adm-vacation-title').value.trim() || '별빛 성 만들기 루틴';
    cfg.seasonBadge = $('#adm-season-badge').value.trim() || '❄️ 겨울방학';
    cfg.ddayLabel = $('#adm-dday-label').value.trim();
    cfg.ddayDate = $('#adm-dday-date').value;
    cfg.goalStars = Math.max(5, Number($('#adm-goal-stars').value) || 20);
    cfg.cheerMessage = $('#adm-cheer-msg').value.trim() || cfg.cheerMessage;
    cfg.parentPin = pin;
    const prevCity = cfg.weatherCity;
    const cityVal = $('#adm-weather-city')?.value;
    if (cityVal) cfg.weatherCity = cityVal;
    cfg.requireParentPin = $('#adm-require-pin').checked;
    cfg.voiceAlarmEnabled = $('#adm-voice-alarm').checked;

    saveState();
    renderAll();
    if (prevCity !== cfg.weatherCity) {
      loadWeatherBriefing(true);
    }
    sound.playBlockClear();
    showToast('✅ 설정이 저장되었어요!');
  });

  $('#adm-weekday-seg').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-dow]');
    if (!btn) return;
    adminWeekday = btn.dataset.dow;
    renderAdminRoutines();
  });

  $('#adm-weekday-summary').addEventListener('change', (e) => {
    if (!state.config.weekdayMeta[adminWeekday]) {
      state.config.weekdayMeta[adminWeekday] = { ...DEFAULT_CONFIG.weekdayMeta[adminWeekday] };
    }
    state.config.weekdayMeta[adminWeekday].summary = e.target.value.trim();
    saveState();
    renderAll();
  });

  $('#btn-copy-weekday').addEventListener('click', () => {
    const targetVal = $('#adm-copy-target').value;
    const targets =
      targetVal === 'mwf'
        ? ['1', '3', '5']
        : targetVal === 'tth'
        ? ['2', '4']
        : targetVal === 'weekdays'
        ? ['1', '2', '3', '4', '5']
        : [targetVal];

    const srcList = state.config.weekdaySchedules[adminWeekday] || [];
    const srcSummary = state.config.weekdayMeta[adminWeekday]?.summary || '';

    targets.forEach((tDow) => {
      if (tDow === adminWeekday) return;
      state.config.weekdaySchedules[tDow] = srcList.map((it, i) => ({
        ...it,
        id: `d${tDow}_${Date.now()}_${i}`,
      }));
      if (state.config.weekdayMeta[tDow]) {
        state.config.weekdayMeta[tDow].summary = srcSummary;
      }
    });

    saveState();
    renderAll();
    sound.playBlockClear();
    showToast('📋 선택한 요일에 할 일을 복사했어요!');
  });

  $('#adm-routine-list').addEventListener('click', (e) => {
    const delBtn = e.target.closest('[data-del-routine]');
    if (!delBtn) return;
    state.config.weekdaySchedules[adminWeekday].splice(Number(delBtn.dataset.delRoutine), 1);
    saveState();
    renderAdminRoutines();
    renderAll();
  });

  $('#btn-add-routine').addEventListener('click', () => {
    const title = $('#adm-new-title').value.trim();
    if (!title) return;
    if (!Array.isArray(state.config.weekdaySchedules[adminWeekday])) {
      state.config.weekdaySchedules[adminWeekday] = [];
    }
    state.config.weekdaySchedules[adminWeekday].push({
      id: `d${adminWeekday}_${Date.now()}`,
      block: $('#adm-new-block').value,
      emoji: $('#adm-new-emoji').value.trim() || '✏️',
      time: $('#adm-new-time').value.trim() || '자유 시간',
      title,
      focusMinutes: $('#adm-new-timer').checked ? 15 : undefined,
    });
    $('#adm-new-title').value = '';
    $('#adm-new-time').value = '';
    $('#adm-new-timer').checked = false;
    saveState();
    renderAdminRoutines();
    renderAll();
    showToast(`➕ ${WEEKDAY_KO[Number(adminWeekday)]}요일 할 일이 추가되었어요!`);
  });

  $('#adm-bonus-list').addEventListener('change', (e) => {
    const eIdx = e.target.dataset.bonusEditEmoji;
    const tIdx = e.target.dataset.bonusEditTitle;
    if (eIdx !== undefined) state.config.bonusMissions[Number(eIdx)].emoji = e.target.value.trim() || '✨';
    if (tIdx !== undefined) state.config.bonusMissions[Number(tIdx)].title = e.target.value.trim();
    saveState();
    renderTodayMissions();
  });

  $('#adm-bonus-list').addEventListener('click', (e) => {
    const delBtn = e.target.closest('[data-del-bonus]');
    if (!delBtn) return;
    if (state.config.bonusMissions.length <= 1) {
      showToast('반짝 보너스 미션은 최소 1개 이상 있어야 해요!');
      return;
    }
    state.config.bonusMissions.splice(Number(delBtn.dataset.delBonus), 1);
    saveState();
    renderAdminRewards();
    renderTodayMissions();
    showToast('보너스 미션을 삭제했어요.');
  });

  $('#btn-add-bonus').addEventListener('click', () => {
    const title = $('#adm-bonus-title').value.trim();
    if (!title) return;
    if (state.config.bonusMissions.length >= 6) {
      showToast('보너스 미션은 최대 6개까지 추가할 수 있어요!');
      return;
    }
    state.config.bonusMissions.push({
      id: `b_${Date.now()}`,
      emoji: $('#adm-bonus-emoji').value.trim() || '🌟',
      title,
    });
    $('#adm-bonus-title').value = '';
    saveState();
    renderAdminRewards();
    renderTodayMissions();
    sound.playPop();
    showToast('✨ 새 반짝 보너스 미션이 추가되었어요!');
  });

  $('#adm-shop-list').addEventListener('click', (e) => {
    const delBtn = e.target.closest('[data-del-shop]');
    if (!delBtn) return;
    state.config.shopItems.splice(Number(delBtn.dataset.delShop), 1);
    saveState();
    renderAdminRewards();
    renderShop();
  });

  $('#btn-add-shop').addEventListener('click', () => {
    const title = $('#adm-shop-title').value.trim();
    const cost = Math.max(1, Number($('#adm-shop-cost').value) || 3);
    if (!title) return;
    state.config.shopItems.push({
      id: `shop_${Date.now()}`,
      emoji: $('#adm-shop-emoji').value.trim() || '🎁',
      title,
      desc: '엄마·아빠가 준비한 특별 보상!',
      cost,
    });
    $('#adm-shop-title').value = '';
    saveState();
    renderAdminRewards();
    renderShop();
    showToast('🎁 상점 교환권이 추가되었어요!');
  });

  $('#btn-gift-star').addEventListener('click', () => {
    const prev = getCastleStage(state.totalStarsEarned);
    state.totalStarsEarned += 1;
    state.availableStars += 1;
    checkAndUnlockBadges();
    const next = getCastleStage(state.totalStarsEarned);
    saveState();
    renderAll();
    sound.playBlockClear();
    showToast('⭐ 칭찬 별 +1개를 선물했어요!');
    if (next.level > prev.level) {
      closeModal('modal-admin');
      triggerEvolutionModal(next);
    }
  });

  $('#btn-deduct-star').addEventListener('click', () => {
    state.availableStars = Math.max(0, state.availableStars - 1);
    saveState();
    renderAll();
    showToast('쓸 수 있는 별을 1개 조정했어요.');
  });

  $('#btn-export-json').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vacation-routine-backup-${formatDateKey(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('⬇️ 백업 파일을 저장했어요!');
  });

  $('#input-import-json').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed.config || !parsed.days) throw new Error('invalid');
      state = { ...createInitialState(), ...parsed };
      saveState();
      renderAll();
      closeModal('modal-admin');
      showToast('⬆️ 백업을 복원했어요!');
    } catch {
      showToast('올바른 백업 파일이 아니에요.');
    }
    e.target.value = '';
  });

  $('#btn-reset-all').addEventListener('click', () => {
    if (!confirm('정말 모든 기록을 처음 상태로 초기화할까요?')) return;
    state = createInitialState();
    saveState();
    renderAll();
    closeModal('modal-admin');
    showToast('초기화가 완료되었어요.');
  });

  // Real-Time Cloud Sync UI
  $('#btn-sync-status')?.addEventListener('click', () => {
    sound.playPop();
    const standalone = new URL(window.location.href);
    if (standalone.hostname === '127.0.0.1') standalone.hostname = 'localhost';
    const linkEl = $('#sync-fallback-link');
    if (linkEl) linkEl.href = standalone.toString();
    if (window.self !== window.top) {
      $('#sync-fallback-box').hidden = false;
    }
    openModal('modal-sync');
  });

  $('#btn-google-signin')?.addEventListener('click', async () => {
    sound.playPop();
    const btn = $('#btn-google-signin');
    btn.disabled = true;
    btn.textContent = 'Google 로그인 중...';
    $('#sync-fallback-box').hidden = true;
    try {
      await signInWithGoogleForSync();
      showToast('☁️ Google 계정으로 실시간 동기화가 연결되었어요!');
    } catch (err) {
      const code = err?.code || '';
      const msg = err instanceof Error ? err.message : String(err);
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain' ||
        window.self !== window.top
      ) {
        $('#sync-fallback-msg').textContent =
          code === 'auth/unauthorized-domain'
            ? '도메인 인증이 반영 중일 수 있어요(최대 60초). 잠시 후 새로고침하거나 새 창에서 열어 보세요.'
            : '팝업이 차단되었거나 창이 닫혔어요. 아래 링크로 새 브라우저 창에서 로그인해 주세요.';
        $('#sync-fallback-box').hidden = false;
      } else {
        showToast(`로그인 오류: ${msg}`);
      }
    } finally {
      btn.disabled = false;
      btn.textContent = 'G Google 계정으로 실시간 연결하기';
    }
  });

  $('#btn-sync-now')?.addEventListener('click', async () => {
    sound.playPop();
    try {
      await pushBoardStateToCloud(state);
      showToast('☁️ 지금 클라우드에 안전하게 저장했어요!');
    } catch {
      showToast('클라우드 저장 중 오류가 발생했어요.');
    }
  });

  $('#btn-google-signout')?.addEventListener('click', async () => {
    sound.playPop();
    await signOutFromSync();
    showToast('연결이 해제되었어요. 이제 이 기기에만 저장됩니다.');
  });
}

function updateSyncUI({ connected, syncing, user, offline, error }) {
  const pill = $('#btn-sync-status');
  const label = $('#sync-btn-label');
  const card = $('#sync-status-card');
  const title = $('#sync-modal-status-title');
  const desc = $('#sync-modal-status-desc');
  const signinBtn = $('#btn-google-signin');
  const syncNowBtn = $('#btn-sync-now');
  const signoutBtn = $('#btn-google-signout');

  if (!pill) return;

  if (connected && user) {
    pill.classList.add('is-connected');
    label.textContent = syncing ? '동기화 중...' : '실시간 연결됨';
    card.classList.add('is-connected');
    title.textContent = `● 실시간 연결됨 (${user.email || 'Google 계정'})`;
    desc.textContent = '이름·시간표·체크 기록·별 도장이 같은 계정으로 로그인한 모든 갤럭시 탭과 휴대폰에 실시간으로 반영됩니다.';
    signinBtn.hidden = true;
    syncNowBtn.hidden = false;
    signoutBtn.hidden = false;
  } else {
    pill.classList.remove('is-connected');
    label.textContent = offline ? '오프라인' : '동기화';
    card.classList.remove('is-connected');
    title.textContent = error ? '연결 확인 필요' : '현재 이 기기에만 저장 중';
    desc.textContent = error
      ? `동기화 오류: ${error}`
      : '엄마·아빠 Google 계정으로 로그인하면 다른 갤럭시 탭과 부모님 폰에도 이름·시간표·별 도장이 실시간으로 똑같이 동기화됩니다.';
    signinBtn.hidden = false;
    syncNowBtn.hidden = true;
    signoutBtn.hidden = true;
  }
}

// ============================================================================
// Morning Weather Briefing & Daily Boss Quiz Controller
// ============================================================================

let currentWeather = null;
let quizSession = null;

async function loadWeatherBriefing(force = false) {
  const cityKey = state.config.weatherCity || 'seoul';
  if (!force && currentWeather && currentWeather.cityKey === cityKey) return;

  const tempEl = $('#weather-temp');
  const minmaxEl = $('#weather-minmax');
  const emojiEl = $('#weather-emoji');
  const tagsEl = $('#weather-tags');
  if (!tempEl) return;

  const cityName = WEATHER_CITIES.find((c) => c.key === cityKey)?.name || '서울';
  tempEl.textContent = `${cityName} 날씨 불러오는 중...`;

  try {
    const w = await fetchMorningWeather(cityKey);
    currentWeather = w;
    emojiEl.textContent = w.emoji;
    tempEl.textContent = `${w.cityName} ${w.temp}°C · ${w.condition}`;
    minmaxEl.textContent = `최저 ${w.minTemp}° / 최고 ${w.maxTemp}° · 공기 ${w.airGrade}`;

    const tags = (w.items || []).map(
      (item) => `<span class="weather-tag ${item.includes('마스크') || item.includes('우산') ? 'weather-tag--warn' : ''}">${escapeHtml(item)}</span>`
    );
    tagsEl.innerHTML = tags.join('');
  } catch {
    emojiEl.textContent = '🌤️';
    tempEl.textContent = `${cityName} 오늘의 준비물`;
    minmaxEl.textContent = '외출 전 창밖을 확인해요';
    tagsEl.innerHTML = '<span class="weather-tag">🧥 따뜻한 외투</span><span class="weather-tag">💧 물병 챙기기</span>';
  }
}

function renderQuizEntry() {
  const tile = $('#quiz-entry-tile');
  const sub = $('#quiz-entry-sub');
  const btn = $('#btn-open-quiz');
  const icon = $('#quiz-entry-icon');
  if (!tile) return;

  const todayKey = formatDateKey(new Date());
  const cleared = (state.quizClearedDates || []).includes(todayKey);
  tile.classList.toggle('is-cleared', cleared);
  if (cleared) {
    icon.textContent = '🏆';
    sub.textContent = '오늘 보스 클리어 완료! 더 연습할까요?';
    btn.textContent = '🎲 연습하기';
  } else {
    icon.textContent = '👾';
    sub.textContent = '연산·국어·영어 3문제 → 🎰 뽑기 +1회!';
    btn.textContent = '⚔️ 도전!';
  }
}

function startBossQuiz() {
  const todayKey = formatDateKey(new Date());
  const alreadyCleared = (state.quizClearedDates || []).includes(todayKey);
  const seed = alreadyCleared ? `practice_${Date.now()}` : todayKey;

  quizSession = {
    todayKey,
    isPractice: alreadyCleared,
    questions: createBossQuizSet(seed),
    index: 0,
    answered: false,
  };

  sound.playPop();
  $('#quiz-modal-title').textContent = alreadyCleared ? '🎲 보스 퀴즈 연습 모드' : '👾 오늘의 보스 퀴즈';
  renderQuizQuestion();
  openModal('modal-quiz');
}

function renderQuizQuestion() {
  if (!quizSession) return;
  const q = quizSession.questions[quizSession.index];
  const total = quizSession.questions.length;
  const remainingHp = total - quizSession.index - (quizSession.answered ? 1 : 0);

  $('#quiz-subject-pill').textContent = `${quizSession.index + 1} / ${total} · ${q.subject}`;
  $('#quiz-hp-row').textContent = '❤️'.repeat(Math.max(0, remainingHp)) + '🤍'.repeat(Math.max(0, total - remainingHp));
  $('#quiz-boss-emoji').textContent = q.bossEmoji;
  $('#quiz-prompt-box').textContent = q.prompt;

  $('#quiz-options-grid').innerHTML = q.options
    .map(
      (opt, i) => `
      <button type="button" class="quiz-opt-btn" data-quiz-opt="${i}">
        ${escapeHtml(opt)}
      </button>
    `
    )
    .join('');

  $('#quiz-feedback').hidden = true;
  $('#quiz-next-wrap').hidden = true;
}

function handleQuizOption(optIdx, btnEl, event) {
  if (!quizSession || quizSession.answered) return;
  const q = quizSession.questions[quizSession.index];
  const chosen = q.options[optIdx];
  const fb = $('#quiz-feedback');

  if (chosen === q.answer) {
    quizSession.answered = true;
    btnEl.classList.add('is-correct');
    $$('#quiz-options-grid .quiz-opt-btn').forEach((b) => (b.disabled = true));

    const bossEl = $('#quiz-boss-emoji');
    bossEl.classList.remove('is-hit');
    void bossEl.offsetWidth;
    bossEl.classList.add('is-hit');

    const total = quizSession.questions.length;
    const remain = total - quizSession.index - 1;
    $('#quiz-hp-row').textContent = '❤️'.repeat(Math.max(0, remain)) + '🤍'.repeat(total - remain);

    sound.playBlockClear();
    const x = event?.clientX || window.innerWidth / 2;
    const y = event?.clientY || window.innerHeight / 2;
    confetti.burst(45, x, y);
    spawnFloatPopup('💥 명중! 정답!', x, y, 'gold');

    fb.className = 'quiz-feedback quiz-feedback--ok';
    fb.textContent = `🎉 ${q.explain}`;
    fb.hidden = false;

    const isLast = quizSession.index >= total - 1;
    $('#btn-quiz-next').textContent = isLast ? '🏆 보스 처치 완료! 보상 받기' : '다음 보스 만나기 ▶';
    $('#quiz-next-wrap').hidden = false;
  } else {
    btnEl.classList.add('is-wrong');
    btnEl.disabled = true;
    sound.playError();
    fb.className = 'quiz-feedback quiz-feedback--hint';
    fb.textContent = `💡 아깝다! 다시 해 볼까요? 힌트: ${q.hint}`;
    fb.hidden = false;
  }
}

function handleQuizNext() {
  if (!quizSession) return;
  sound.playPop();

  if (quizSession.index < quizSession.questions.length - 1) {
    quizSession.index += 1;
    quizSession.answered = false;
    renderQuizQuestion();
    return;
  }

  // All 3 rounds cleared!
  const wasPractice = quizSession.isPractice;
  const todayKey = quizSession.todayKey;
  closeModal('modal-quiz');
  quizSession = null;

  if (!wasPractice) {
    state.quizClearedDates = state.quizClearedDates || [];
    if (!state.quizClearedDates.includes(todayKey)) {
      state.quizClearedDates.push(todayKey);
      state.gachaPulls = (state.gachaPulls || 0) + 1;
    }
    saveState();
    renderAll();
    sound.playFanfare();
    renderPetCard('우와!! 오늘의 보스 퀴즈 3문제를 다 맞혔어!! 천재 탐험가야! 👾🏆');
    showCelebration({
      visualHtml: '👾',
      title: '오늘의 보스 퀴즈 클리어!',
      body: '연산 · 국어 · 영어 3라운드를 모두 멋지게 이겼어요!',
      rewardText: '🎰 스티커 뽑기 +1회 획득!',
      shower: true,
    });
  } else {
    sound.playFanfare();
    confetti.shower(90);
    renderPetCard('연습 보스 퀴즈까지 3문제 올클리어! 실력이 쑥쑥 자라고 있어! 🌟');
    showToast('🏆 연습 보스 퀴즈 3문제 완벽 클리어!');
  }
}

function bindWeatherAndQuizEvents() {
  $('#btn-weather-brief')?.addEventListener('click', () => {
    sound.playPop();
    if (currentWeather) {
      const msg = `${currentWeather.cityName} 지금 ${currentWeather.temp}도, ${currentWeather.condition}이에요. ${currentWeather.tip}`;
      renderPetCard(`🌤️ ${currentWeather.tip}`);
      sound.speak(msg);
      showToast(`🌤️ ${currentWeather.tip}`);
    } else {
      loadWeatherBriefing(true);
    }
  });

  $('#btn-open-quiz')?.addEventListener('click', startBossQuiz);
  $('#btn-quiz-next')?.addEventListener('click', handleQuizNext);

  $('#quiz-options-grid')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-quiz-opt]');
    if (btn) handleQuizOption(Number(btn.dataset.quizOpt), btn, e);
  });
}

function init() {
  bindEvents();
  bindWeatherAndQuizEvents();
  initPwaAndFullscreen();
  setTimerMinutes(15);
  renderAll();
  loadWeatherBriefing();
  setInterval(updateClockAndAlarms, 15000);
  setInterval(() => loadWeatherBriefing(true), 30 * 60 * 1000);

  initFirebaseSync({
    onStatusChange: updateSyncUI,
    onRemoteState: async (remoteState, { exists }) => {
      if (!exists) {
        try {
          await pushBoardStateToCloud(state);
          showToast('☁️ 현재 대시보드를 클라우드에 처음 저장했어요!');
        } catch (err) {
          console.error('Initial cloud seed failed:', err);
        }
        return;
      }
      if (remoteState) {
        const prevCity = state.config.weatherCity;
        state = mergeWithDefaults(remoteState);
        saveState(true);
        renderAll();
        if (prevCity !== state.config.weatherCity) {
          loadWeatherBriefing(true);
        }
        showToast('☁️ 다른 기기의 변경 내용이 실시간 반영되었어요!');
      }
    },
  });
}

init();


