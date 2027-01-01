/**
 * Simple, clear Study & Routine data model for a 9-year-old (2019-born, 2nd grade).
 * Features 5-Stage Starlight Castle Builder + Individual 7-Day Schedules + Flexible Bonus Missions.
 */

export const STORAGE_KEY = 'starlight_9yo_routine_v3';

export const CASTLE_STAGES = [
  {
    level: 1,
    minStars: 0,
    nextStars: 4,
    shortLabel: '성터',
    name: '별빛 성터 공사장',
    badge: '1단계 · 성터 다지기',
    image: './assets/castle-lv1.webp',
    desc: '첫 주춧돌을 놓았어요! 별 4개를 모으면 아담한 별빛 망루가 세워져요.',
    lines: [
      '뚝딱뚝딱! 오늘 공부부터 시작해서 첫 돌을 올려 보자! 🧱',
      '별 4개를 모으면 파란 지붕 별빛 망루가 완성돼요! 🏰',
      '물 한 잔 마시고 바른 자세로 책상에 앉아 볼까? ✨',
      '🚀 타이머를 켜고 집중하면 성이 더 튼튼해져요!',
    ],
  },
  {
    level: 2,
    minStars: 4,
    nextStars: 9,
    shortLabel: '망루',
    name: '아담한 별빛 망루',
    badge: '2단계 · 별빛 망루',
    image: './assets/castle-lv2.webp',
    desc: '파란 지붕과 따뜻한 창문이 생겼어요! 별 9개가 모이면 튼튼한 기사 성이 돼요.',
    lines: [
      '우와! 파란 지붕 망루에 불이 켜졌어! 🔨✨',
      '오전 공부를 먼저 끝내면 성벽이 쑥쑥 높아져요!',
      '별 9개를 모으면 해자와 다리가 있는 기사 성이 된대요! 🏰',
      '책 한 권 읽고 독서 버튼도 눌러 보자! 📚',
    ],
  },
  {
    level: 3,
    minStars: 9,
    nextStars: 15,
    shortLabel: '기사성',
    name: '튼튼한 별빛 기사 성',
    badge: '3단계 · 별빛 기사 성',
    image: './assets/castle-lv3.webp',
    desc: '쌍둥이 탑과 다리가 완성됐어요! 별 15개가 모이면 멋진 천문대 궁전으로 업그레이드돼요.',
    lines: [
      '깃발이 펄럭이는 튼튼한 기사 성 완성! 멋지다! 🚩🏰',
      '스스로 책상 정리까지 하면 성이 반짝반짝 빛나요!',
      '별 15개를 모으면 별빛 천문대가 있는 궁전이 지어져요! 🔭',
      '오늘의 보스 퀴즈도 도전해서 스티커를 모아 보자! 👾',
    ],
  },
  {
    level: 4,
    minStars: 15,
    nextStars: 20,
    shortLabel: '궁전',
    name: '별빛 천문대 궁전',
    badge: '4단계 · 별빛 궁전',
    image: './assets/castle-lv4.webp',
    desc: '폭포와 망원경 돔이 있는 환상적인 궁전! 별 20개면 전설의 황금 대성이 완공돼요.',
    lines: [
      '우와! 폭포랑 별빛 천문대까지 생겼어! 정말 대단해! 🔭✨',
      '전설의 황금 대성 완공까지 이제 얼마 안 남았어! 💪',
      '매일 꾸준히 지킨 루틴이 이렇게 멋진 성이 되었구나! 🌟',
      '별 상점에서 좋아하는 보상으로 바꿔 볼까? 🎁',
    ],
  },
  {
    level: 5,
    minStars: 20,
    nextStars: 20,
    shortLabel: '대성',
    name: '전설의 황금 별빛 대성',
    badge: 'MAX · 전설의 대성 완공!',
    image: './assets/castle-lv5.webp',
    desc: '방학 학습 루틴을 끝까지 완주해 세운 최고의 황금 별빛 대성이에요!',
    lines: [
      '축하해!! 전설의 황금 별빛 대성을 완공했어!! 👑🏰✨',
      '매일 스스로 공부해 낸 네가 세상에서 제일 멋진 건축가야! 🌟',
      '완공된 성을 지키며 오늘도 즐겁게 루틴을 이어 가자!',
      '새 학기에도 이 멋진 습관이 반짝반짝 빛날 거야! 🏫',
    ],
  },
];

export const STICKER_CATALOG = [
  { id: 'stk-math', emoji: '🔢', name: '매일 연산 마법사', rarity: 'common', desc: '연산 문제를 척척 푸는 꼬마 수학자' },
  { id: 'stk-korean', emoji: '📝', name: '문해력 척척박사', rarity: 'common', desc: '글을 꼼꼼히 읽고 내용을 잘 이해해요' },
  { id: 'stk-english', emoji: '🔤', name: '영어 파닉스 요정', rarity: 'common', desc: '매일 영어를 듣고 신나게 따라 읽어요' },
  { id: 'stk-book', emoji: '📚', name: '책벌레 부엉이', rarity: 'common', desc: '책 속 이야기 여행을 좋아하는 친구' },
  { id: 'stk-posture', emoji: '🪑', name: '바른 자세 기사', rarity: 'common', desc: '허리를 꼿꼿이 펴고 집중해서 공부해요' },
  { id: 'stk-early', emoji: '🌅', name: '아침 햇살 루틴왕', rarity: 'common', desc: '스스로 일어나 상쾌하게 하루를 열어요' },
  { id: 'stk-tidy', emoji: '🎒', name: '책상 정리 달인', rarity: 'common', desc: '공부 후 연필과 책을 반듯하게 정리해요' },
  { id: 'stk-piano', emoji: '🎹', name: '멜로디 피아니스트', rarity: 'common', desc: '꾸준한 연습으로 예쁜 곡을 연주해요' },
  { id: 'stk-taekwondo', emoji: '🥋', name: '태권 체력 히어로', rarity: 'common', desc: '튼튼한 몸과 씩씩한 마음을 길러요' },
  { id: 'stk-sleep', emoji: '🌙', name: '9시 꿀잠 수호자', rarity: 'common', desc: '9시 취침으로 쑥쑥 키가 자라나요' },
  { id: 'stk-rocket', emoji: '🚀', name: '집중 로켓 조종사', rarity: 'rare', desc: '로켓 타이머가 끝날 때까지 끝까지 집중!' },
  { id: 'stk-handwriting', emoji: '✒️', name: '또박또박 명필가', rarity: 'rare', desc: '정성 들여 예쁜 글씨를 써 내려가요' },
  { id: 'stk-diary', emoji: '🖍️', name: '주말 동화 작가', rarity: 'rare', desc: '주말 그림일기를 멋지게 완성했어요' },
  { id: 'stk-streak', emoji: '🔥', name: '불꽃 루틴 수호자', rarity: 'rare', desc: '매일 빼먹지 않고 루틴을 이어가요' },
  { id: 'stk-builder', emoji: '🏰', name: '황금 벽돌 건축가', rarity: 'rare', desc: '매일 성벽을 한 칸씩 쌓아 올렸어요!' },
  { id: 'stk-crown', emoji: '👑', name: '황금 별빛 성주', rarity: 'legend', desc: '방학 학습 목표를 빛낸 전설의 성주 왕관!' },
  { id: 'stk-dragon', emoji: '🐉', name: '성 지키는 은하 별룡', rarity: 'legend', desc: '전설의 별빛 대성을 수호하는 용!' },
  { id: 'stk-trophy', emoji: '🏆', name: '방학 그랜드 챔피언', rarity: 'legend', desc: '스스로 해낸 멋진 어린이에게 주는 대상!' },
];

export const BADGES = [
  { id: 'b-first', emoji: '🧱', name: '첫 벽돌 쌓기', cond: '별 1개 모으기', check: (s) => s.totalStarsEarned >= 1 },
  { id: 'b-streak3', emoji: '🔥', name: '3일 연속 루틴', cond: '3일 연속 별 받기', check: (s, streak) => streak >= 3 },
  { id: 'b-stars4', emoji: '🗼', name: '별빛 망루 완성', cond: '별 4개 (2단계)', check: (s) => s.totalStarsEarned >= 4 },
  { id: 'b-book5', emoji: '📚', name: '꼬마 독서왕', cond: '책 5권 읽기', check: (s) => s.booksRead >= 5 },
  { id: 'b-math10', emoji: '🔢', name: '연산 척척박사', cond: '연산 10쪽 풀기', check: (s) => s.mathPages >= 10 },
  { id: 'b-focus3', emoji: '🚀', name: '집중 로켓 대장', cond: '타이머 3번 완료', check: (s) => s.focusSessionsDone >= 3 },
  { id: 'b-stars9', emoji: '🏰', name: '기사 성 완공', cond: '별 9개 (3단계)', check: (s) => s.totalStarsEarned >= 9 },
  { id: 'b-stars20', emoji: '👑', name: '전설의 대성 완공', cond: '별 20개 (5단계)', check: (s) => s.totalStarsEarned >= 20 },
];

function cloneWithPrefix(items, prefix) {
  return items.map((it) => ({ ...it, id: `${prefix}_${it.id}` }));
}

const TEMPLATE_MWF = [
  { id: 'm1', block: 'morning', time: '08:30', title: '스스로 일어나 이불 정리 & 아침·양치', emoji: '🛏️' },
  { id: 'm2', block: 'morning', time: '09:30', title: '매일 연산 2쪽 풀기', emoji: '🔢', focusMinutes: 15 },
  { id: 'm3', block: 'morning', time: '10:00', title: '국어 문해력 · 글씨 바르게 쓰기', emoji: '📝', focusMinutes: 15 },
  { id: 'm4', block: 'morning', time: '10:30', title: '영어 듣기 · 소리 내어 읽기', emoji: '🔤', focusMinutes: 15 },
  { id: 'a1', block: 'afternoon', time: '13:30', title: '좋아하는 책 1권 끝까지 읽기', emoji: '📚', focusMinutes: 20 },
  { id: 'a2', block: 'afternoon', time: '15:00', title: '피아노 학원 다녀오기', emoji: '🎹', isAcademy: true },
  { id: 'a3', block: 'afternoon', time: '16:30', title: '태권도 학원 다녀오기', emoji: '🥋', isAcademy: true },
  { id: 'e1', block: 'evening', time: '19:30', title: '책상 정리 & 내일 책 챙겨두기', emoji: '🎒' },
  { id: 'e2', block: 'evening', time: '21:00', title: '깨끗이 씻고 9시에 잠자리에 들기', emoji: '🌙' },
];

const TEMPLATE_TTH = [
  { id: 'm1', block: 'morning', time: '08:30', title: '스스로 일어나 이불 정리 & 아침·양치', emoji: '🛏️' },
  { id: 'm2', block: 'morning', time: '09:30', title: '매일 연산 2쪽 풀기', emoji: '🔢', focusMinutes: 15 },
  { id: 'm3', block: 'morning', time: '10:00', title: '국어 문해력 · 글씨 바르게 쓰기', emoji: '📝', focusMinutes: 15 },
  { id: 'm4', block: 'morning', time: '10:30', title: '영어 듣기 · 소리 내어 읽기', emoji: '🔤', focusMinutes: 15 },
  { id: 'a1', block: 'afternoon', time: '13:30', title: '좋아하는 책 1권 끝까지 읽기', emoji: '📚', focusMinutes: 20 },
  { id: 'a2', block: 'afternoon', time: '14:30', title: '미술 학원 다녀오기', emoji: '🎨', isAcademy: true },
  { id: 'a3', block: 'afternoon', time: '16:00', title: '수영(줄넘기) 다녀오기', emoji: '🏊', isAcademy: true },
  { id: 'e1', block: 'evening', time: '19:30', title: '책상 정리 & 내일 책 챙겨두기', emoji: '🎒' },
  { id: 'e2', block: 'evening', time: '21:00', title: '깨끗이 씻고 9시에 잠자리에 들기', emoji: '🌙' },
];

const TEMPLATE_WEEKEND = [
  { id: 'm1', block: 'morning', time: '09:00', title: '기분 좋게 기상 · 이불 정리 & 양치', emoji: '🛏️' },
  { id: 'm2', block: 'morning', time: '10:00', title: '주말 그림일기 쓰기', emoji: '🖍️', focusMinutes: 20, isAcademy: true },
  { id: 'm3', block: 'morning', time: '10:40', title: '이번 주 틀린 문제 다시 보기', emoji: '🔍', focusMinutes: 15 },
  { id: 'a1', block: 'afternoon', time: '13:30', title: '책 1권 읽기 & 가족과 신나게 놀기', emoji: '🌳' },
  { id: 'e1', block: 'evening', time: '19:30', title: '내일 공부할 책 준비 & 정리하기', emoji: '🎒' },
  { id: 'e2', block: 'evening', time: '21:00', title: '깨끗이 씻고 9시에 잠자리에 들기', emoji: '🌙' },
];

// Weekday keys: '1'=월, '2'=화, '3'=수, '4'=목, '5'=금, '6'=토, '0'=일
export const WEEKDAY_ORDER = ['1', '2', '3', '4', '5', '6', '0'];
export const WEEKDAY_KO = ['일', '월', '화', '수', '목', '금', '토'];

// Curated emoji dropdown catalogs for Parent Admin (zero typing required!)
export const ROUTINE_EMOJIS = [
  { emoji: '✏️', label: '✏️ 공부' },
  { emoji: '🔢', label: '🔢 연산·수학' },
  { emoji: '📝', label: '📝 국어·받아쓰기' },
  { emoji: '🔤', label: '🔤 영어' },
  { emoji: '📚', label: '📚 독서' },
  { emoji: '🖍️', label: '🖍️ 그림일기' },
  { emoji: '🔍', label: '🔍 복습' },
  { emoji: '🎹', label: '🎹 피아노' },
  { emoji: '🥋', label: '🥋 태권도' },
  { emoji: '🎨', label: '🎨 미술' },
  { emoji: '🏊', label: '🏊 수영·줄넘기' },
  { emoji: '⚽', label: '⚽ 축구·체육' },
  { emoji: '🎻', label: '🎻 악기·음악' },
  { emoji: '🤖', label: '🤖 코딩·과학' },
  { emoji: '🛏️', label: '🛏️ 기상·이불정리' },
  { emoji: '🪥', label: '🪥 양치·세수' },
  { emoji: '🍙', label: '🍙 식사' },
  { emoji: '🍎', label: '🍎 간식' },
  { emoji: '🎒', label: '🎒 책상정리·준비' },
  { emoji: '🛁', label: '🛁 씻기' },
  { emoji: '🌙', label: '🌙 9시 취침' },
  { emoji: '🌳', label: '🌳 야외·가족활동' },
  { emoji: '🧩', label: '🧩 보드게임·놀이' },
  { emoji: '⭐', label: '⭐ 특별 할 일' },
];

export const BONUS_EMOJIS = [
  { emoji: '🪑', label: '🪑 바른 자세' },
  { emoji: '✏️', label: '✏️ 글씨 쓰기' },
  { emoji: '👟', label: '👟 신발·정리' },
  { emoji: '💧', label: '💧 물 마시기' },
  { emoji: '💛', label: '💛 고운 말' },
  { emoji: '😊', label: '😊 웃으며 인사' },
  { emoji: '🧹', label: '🧹 방 청소' },
  { emoji: '🥦', label: '🥦 골고루 먹기' },
  { emoji: '⏰', label: '⏰ 시간 약속' },
  { emoji: '🤝', label: '🤝 가족 돕기' },
  { emoji: '📖', label: '📖 책 더 읽기' },
  { emoji: '🌟', label: '🌟 반짝 미션' },
];

export const SHOP_EMOJIS = [
  { emoji: '🍪', label: '🍪 간식' },
  { emoji: '🍦', label: '🍦 아이스크림' },
  { emoji: '💵', label: '💵 용돈' },
  { emoji: '📚', label: '📚 서점 책' },
  { emoji: '🎬', label: '🎬 영화·팝콘' },
  { emoji: '🎁', label: '🎁 보물 선물' },
  { emoji: '🧸', label: '🧸 장난감' },
  { emoji: '🎮', label: '🎮 게임 시간' },
  { emoji: '🍕', label: '🍕 외식·피자' },
  { emoji: '🎢', label: '🎢 나들이' },
  { emoji: '🎨', label: '🎨 만들기 키트' },
  { emoji: '⭐', label: '⭐ 특별 쿠폰' },
];

export const DEFAULT_CONFIG = {
  childName: '한서준',
  vacationTitle: '별빛 성 만들기 루틴',
  seasonBadge: '❄️ 2027 겨울방학',
  ddayLabel: '🏫 개학',
  ddayDate: '2027-02-01',
  goalStars: 20,
  cheerAuthor: '엄마·아빠의 응원',
  cheerMessage: '오늘도 스스로 책상에 앉은 우리 서준이 최고! 별을 모아 멋진 황금 성을 세워 보자 🏰✨',
  parentPin: '1234',
  requireParentPin: true,
  soundMuted: false,
  voiceAlarmEnabled: true,
  weatherCity: 'seoul',
  mathGoal: 30,
  bookGoal: 20,
  weekdayMeta: {
    '1': { label: '월요일', color: 'sky', summary: '연산·국어·영어 · 피아노 · 태권도' },
    '2': { label: '화요일', color: 'mint', summary: '연산·국어·영어 · 미술 · 수영' },
    '3': { label: '수요일', color: 'sky', summary: '연산·국어·영어 · 피아노 · 태권도' },
    '4': { label: '목요일', color: 'mint', summary: '연산·국어·영어 · 미술 · 수영' },
    '5': { label: '금요일', color: 'sky', summary: '연산·국어·영어 · 피아노 · 태권도' },
    '6': { label: '토요일', color: 'coral', summary: '주말 그림일기 · 복습 · 책 읽기' },
    '0': { label: '일요일', color: 'coral', summary: '주말 독서 · 가족 시간 · 내일 준비' },
  },
  weekdaySchedules: {
    '1': cloneWithPrefix(TEMPLATE_MWF, 'mon'),
    '2': cloneWithPrefix(TEMPLATE_TTH, 'tue'),
    '3': cloneWithPrefix(TEMPLATE_MWF, 'wed'),
    '4': cloneWithPrefix(TEMPLATE_TTH, 'thu'),
    '5': cloneWithPrefix(TEMPLATE_MWF, 'fri'),
    '6': cloneWithPrefix(TEMPLATE_WEEKEND, 'sat'),
    '0': cloneWithPrefix(TEMPLATE_WEEKEND, 'sun'),
  },
  bonusMissions: [
    { id: 'b1', emoji: '🪑', title: '바른 자세로 공부하기' },
    { id: 'b2', emoji: '✏️', title: '글씨 또박또박 쓰기' },
    { id: 'b3', emoji: '👟', title: '신발·책 스스로 정리하기' },
  ],
  shopItems: [
    { id: 'shop-snack', emoji: '🍪', title: '간식 1개 교환권', desc: '좋아하는 간식 1개 골라 먹기!', cost: 3 },
    { id: 'shop-allowance', emoji: '💵', title: '용돈 1,000원 교환권', desc: '저금통에 쏙! 용돈 1,000원', cost: 5 },
    { id: 'shop-book', emoji: '📚', title: '서점에서 내 책 1권', desc: '읽고 싶은 책 1권 직접 고르기!', cost: 6 },
    { id: 'shop-movie', emoji: '🎬', title: '주말 영화 & 팝콘권', desc: '가족 영화 주인공 고르기!', cost: 8 },
    { id: 'shop-treasure', emoji: '🎁', title: '갖고 싶은 보물권', desc: '방학 완주 특별 선물 교환권!', cost: 15 },
  ],
  milestones: [
    { stars: 4, emoji: '🗼', reward: '간식 1개' },
    { stars: 9, emoji: '💵', reward: '용돈 3,000원' },
    { stars: 15, emoji: '📚', reward: '내 책 1권' },
    { stars: 20, emoji: '👑', reward: '5,000원 + 완공상' },
  ],
};

export function createInitialState() {
  return {
    config: structuredClone(DEFAULT_CONFIG),
    days: {},
    totalStarsEarned: 0,
    availableStars: 0,
    bonusStarsEarned: 0,
    gachaPulls: 1,
    unlockedStickers: [],
    coupons: [],
    booksRead: 0,
    mathPages: 0,
    focusSessionsDone: 0,
    quizClearedDates: [],
    unlockedBadges: [],
    specialDates: {
      '2027-01-01': '새해 첫날 🎍',
      '2027-02-01': '개학 🏫',
    },
  };
}

export function getCastleStage(totalStars) {
  let current = CASTLE_STAGES[0];
  for (const stage of CASTLE_STAGES) {
    if (totalStars >= stage.minStars) {
      current = stage;
    }
  }
  return current;
}

export function formatDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}
