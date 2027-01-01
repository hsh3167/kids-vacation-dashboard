/**
 * Simple, clear Study & Routine data model for a 9-year-old (2019-born, 2nd grade).
 * Single currency: ⭐ Stars. Zero cognitive clutter.
 */

export const STORAGE_KEY = 'starlight_9yo_routine_v3';

export const PET_STAGES = [
  {
    level: 1,
    minStars: 0,
    nextStars: 5,
    name: '반짝 별빛 알',
    badge: '1단계 · 별빛 알',
    image: './assets/pet-lv1.webp',
    desc: '별 5개를 모으면 알에서 귀여운 친구가 태어나요!',
    lines: [
      '안녕! 오늘 공부부터 같이 시작해 볼까? ✏️',
      '별 5개를 모으면 내가 알에서 짠! 하고 나와!',
      '물 한 잔 마시고 바른 자세로 앉아 보자! ✨',
      '🚀 타이머를 켜고 공부하면 금방 끝나!',
    ],
  },
  {
    level: 2,
    minStars: 5,
    nextStars: 12,
    name: '아기 별빛 몽이',
    badge: '2단계 · 아기 몽이',
    image: './assets/pet-lv2.webp',
    desc: '알에서 태어난 아기 몽이! 별 12개가 모이면 탐험가로 자라요.',
    lines: [
      '야호! 매일 공부하니까 내가 쑥쑥 크고 있어! 🐾',
      '오전 공부를 먼저 끝내면 오후가 정말 신나!',
      '하나씩 누를 때마다 별빛이 반짝반짝해! ⭐',
      '책 한 권 읽고 독서 버튼도 눌러 보자! 📚',
    ],
  },
  {
    level: 3,
    minStars: 12,
    nextStars: 20,
    name: '탐험가 별빛 몽이',
    badge: '3단계 · 탐험가 몽이',
    image: './assets/pet-lv3.webp',
    desc: '스스로 공부하는 멋진 탐험가! 별 20개면 전설 대장이 돼요.',
    lines: [
      '우와! 이제 스스로 공부하는 멋진 습관이 생겼어! 🎒',
      '책상 정리까지 마치면 오늘도 완벽한 하루야!',
      '별 20개가 얼마 안 남았어! 끝까지 힘내자! 💪',
      '별 상점에서 좋아하는 보상으로 바꿔 볼까? 🎁',
    ],
  },
  {
    level: 4,
    minStars: 20,
    nextStars: 20,
    name: '전설의 별빛 대장 몽이',
    badge: 'MAX · 전설 대장',
    image: './assets/pet-lv4.webp',
    desc: '방학 학습 루틴을 완주한 최고의 챔피언이에요!',
    lines: [
      '축하해! 우리가 방학 목표를 이뤄냈어! 👑✨',
      '매일 꾸준히 해낸 네가 세상에서 제일 멋져! 🌟',
      '오늘도 흔들림 없이 나만의 루틴을 지켜 보자!',
      '새 학기에도 이 멋진 습관이 빛날 거야! 🏫',
    ],
  },
];

// 18 collectible study & routine stickers (Common / Rare / Legend) for the Gacha Capsule Machine!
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
  { id: 'stk-dino', emoji: '🦖', name: '방학 티라노 대장', rarity: 'rare', desc: '어려운 숙제도 한입에 꿀꺽 해치워요!' },
  { id: 'stk-crown', emoji: '👑', name: '황금 별빛 학습왕', rarity: 'legend', desc: '방학 학습 목표를 빛낸 전설의 왕관!' },
  { id: 'stk-dragon', emoji: '🐉', name: '은하수 습관 별룡', rarity: 'legend', desc: '꾸준한 루틴의 힘을 가진 전설의 용!' },
  { id: 'stk-trophy', emoji: '🏆', name: '방학 그랜드 챔피언', rarity: 'legend', desc: '스스로 해낸 멋진 어린이에게 주는 대상!' },
];

export const BADGES = [
  { id: 'b-first', emoji: '🌱', name: '첫 별 도장', cond: '별 1개 모으기', check: (s) => s.totalStarsEarned >= 1 },
  { id: 'b-streak3', emoji: '🔥', name: '3일 연속 루틴', cond: '3일 연속 별 받기', check: (s, streak) => streak >= 3 },
  { id: 'b-stars5', emoji: '🐣', name: '몽이 탄생', cond: '별 5개 모으기', check: (s) => s.totalStarsEarned >= 5 },
  { id: 'b-book5', emoji: '📚', name: '꼬마 독서왕', cond: '책 5권 읽기', check: (s) => s.booksRead >= 5 },
  { id: 'b-math10', emoji: '🔢', name: '연산 척척박사', cond: '연산 10쪽 풀기', check: (s) => s.mathPages >= 10 },
  { id: 'b-focus3', emoji: '🚀', name: '집중 로켓 대장', cond: '타이머 3번 완료', check: (s) => s.focusSessionsDone >= 3 },
  { id: 'b-stars12', emoji: '🎒', name: '루틴 탐험가', cond: '별 12개 모으기', check: (s) => s.totalStarsEarned >= 12 },
  { id: 'b-stars20', emoji: '👑', name: '방학 완주 챔피언', cond: '별 20개 달성', check: (s) => s.totalStarsEarned >= 20 },
];

export const DEFAULT_CONFIG = {
  childName: '지우',
  vacationTitle: '겨울방학 학습 루틴',
  seasonBadge: '❄️ 2027 겨울방학',
  ddayLabel: '🏫 개학',
  ddayDate: '2027-02-01',
  goalStars: 20,
  cheerAuthor: '엄마·아빠의 응원',
  cheerMessage: '오늘도 스스로 책상에 앉은 우리 지우 최고! 오전 공부부터 하나씩 눌러 보자 🌟',
  parentPin: '1234',
  requireParentPin: true,
  soundMuted: false,
  voiceAlarmEnabled: true,
  weatherCity: 'seoul',
  mathGoal: 30,
  bookGoal: 20,
  dayTypeMap: {
    0: 'weekend',
    1: 'mwf',
    2: 'tth',
    3: 'mwf',
    4: 'tth',
    5: 'mwf',
    6: 'weekend',
  },
  dayTypeMeta: {
    mwf: { label: '월·수·금', color: 'sky', summary: '연산·국어·영어 · 피아노 · 태권도' },
    tth: { label: '화·목', color: 'mint', summary: '연산·국어·영어 · 미술 · 수영' },
    weekend: { label: '주말', color: 'coral', summary: '그림일기 · 복습 · 책 읽기' },
  },
  schedules: {
    mwf: [
      { id: 'm1', block: 'morning', time: '08:30', title: '스스로 일어나 이불 정리 & 아침·양치', emoji: '🛏️' },
      { id: 'm2', block: 'morning', time: '09:30', title: '매일 연산 2쪽 풀기', emoji: '🔢', focusMinutes: 15 },
      { id: 'm3', block: 'morning', time: '10:00', title: '국어 문해력 · 글씨 바르게 쓰기', emoji: '📝', focusMinutes: 15 },
      { id: 'm4', block: 'morning', time: '10:30', title: '영어 듣기 · 소리 내어 읽기', emoji: '🔤', focusMinutes: 15 },
      { id: 'a1', block: 'afternoon', time: '13:30', title: '좋아하는 책 1권 끝까지 읽기', emoji: '📚', focusMinutes: 20 },
      { id: 'a2', block: 'afternoon', time: '15:00', title: '피아노 학원 다녀오기', emoji: '🎹', isAcademy: true },
      { id: 'a3', block: 'afternoon', time: '16:30', title: '태권도 학원 다녀오기', emoji: '🥋', isAcademy: true },
      { id: 'e1', block: 'evening', time: '19:30', title: '책상 정리 & 내일 책 챙겨두기', emoji: '🎒' },
      { id: 'e2', block: 'evening', time: '21:00', title: '깨끗이 씻고 9시에 잠자리에 들기', emoji: '🌙' },
    ],
    tth: [
      { id: 't_m1', block: 'morning', time: '08:30', title: '스스로 일어나 이불 정리 & 아침·양치', emoji: '🛏️' },
      { id: 't_m2', block: 'morning', time: '09:30', title: '매일 연산 2쪽 풀기', emoji: '🔢', focusMinutes: 15 },
      { id: 't_m3', block: 'morning', time: '10:00', title: '국어 문해력 · 글씨 바르게 쓰기', emoji: '📝', focusMinutes: 15 },
      { id: 't_m4', block: 'morning', time: '10:30', title: '영어 듣기 · 소리 내어 읽기', emoji: '🔤', focusMinutes: 15 },
      { id: 't_a1', block: 'afternoon', time: '13:30', title: '좋아하는 책 1권 끝까지 읽기', emoji: '📚', focusMinutes: 20 },
      { id: 't_a2', block: 'afternoon', time: '14:30', title: '미술 학원 다녀오기', emoji: '🎨', isAcademy: true },
      { id: 't_a3', block: 'afternoon', time: '16:00', title: '수영(줄넘기) 다녀오기', emoji: '🏊', isAcademy: true },
      { id: 't_e1', block: 'evening', time: '19:30', title: '책상 정리 & 내일 책 챙겨두기', emoji: '🎒' },
      { id: 't_e2', block: 'evening', time: '21:00', title: '깨끗이 씻고 9시에 잠자리에 들기', emoji: '🌙' },
    ],
    weekend: [
      { id: 'w_m1', block: 'morning', time: '09:00', title: '기분 좋게 기상 · 이불 정리 & 양치', emoji: '🛏️' },
      { id: 'w_m2', block: 'morning', time: '10:00', title: '주말 그림일기 쓰기', emoji: '🖍️', focusMinutes: 20, isAcademy: true },
      { id: 'w_m3', block: 'morning', time: '10:40', title: '이번 주 틀린 문제 다시 보기', emoji: '🔍', focusMinutes: 15 },
      { id: 'w_a1', block: 'afternoon', time: '13:30', title: '책 1권 읽기 & 가족과 신나게 놀기', emoji: '🌳' },
      { id: 'w_e1', block: 'evening', time: '19:30', title: '내일 공부할 책 준비 & 정리하기', emoji: '🎒' },
      { id: 'w_e2', block: 'evening', time: '21:00', title: '깨끗이 씻고 9시에 잠자리에 들기', emoji: '🌙' },
    ],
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
    { stars: 5, emoji: '🍪', reward: '간식 1개' },
    { stars: 10, emoji: '💵', reward: '용돈 3,000원' },
    { stars: 15, emoji: '📚', reward: '내 책 1권' },
    { stars: 20, emoji: '🏆', reward: '5,000원 + 완주상' },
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

export function getPetStage(totalStars) {
  let current = PET_STAGES[0];
  for (const stage of PET_STAGES) {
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

export const WEEKDAY_KO = ['일', '월', '화', '수', '목', '금', '토'];
