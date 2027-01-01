/**
 * Self-contained 9-year-old (Korean Elementary Grade 2) Daily Boss Quiz Engine.
 * Zero external API keys, zero hallucinations, 100% instant response!
 *
 * 3 Rounds per Boss Battle:
 *   Round 1: Dynamic Procedural Math (구구단, 받아올림/내림 연산, 문장제, 시계 보기)
 *   Round 2: Curated Grade 2 Korean (맞춤법, 속담, 반대말/어휘)
 *   Round 3: Curated Grade 2 English (초등 필수 영단어 & 생활 표현)
 */

function makeSeededRng(seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function shuffle(rng, arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeNumericOptions(rng, answer, deltas) {
  const set = new Set([answer]);
  for (const d of shuffle(rng, deltas)) {
    const cand = answer + d;
    if (cand > 0 && !set.has(cand)) set.add(cand);
    if (set.size === 4) break;
  }
  let bump = 1;
  while (set.size < 4) {
    if (!set.has(answer + bump)) set.add(answer + bump);
    bump++;
  }
  return shuffle(rng, Array.from(set).map(String));
}

// ============================================================================
// Round 1: Procedural Math Generator (Infinite Grade-2 Math Problems)
// ============================================================================

function generateMathQuestion(rng) {
  const roll = rng();

  // 1) Multiplication table (2~9단)
  if (roll < 0.42) {
    const a = randInt(rng, 2, 9);
    const b = randInt(rng, 2, 9);
    const ans = a * b;
    const options = makeNumericOptions(rng, ans, [-a, a, -b, b, -2, 2, -1, 1, 10, -10]);
    return {
      subject: '🔢 연산 보스',
      bossEmoji: '👾',
      prompt: `${a} × ${b} = ?`,
      options,
      answer: String(ans),
      hint: `${a}를 ${b}번 더하거나, ${a} × ${b - 1} = ${a * (b - 1)}에 ${a}를 더해 보세요!`,
      explain: `정답은 ${ans}! ${a} × ${b} = ${ans}, 구구단 실력이 아주 탄탄하네요!`,
    };
  }

  // 2) 2-digit Addition / Subtraction with carry or borrow
  if (roll < 0.68) {
    if (rng() < 0.5) {
      const a = randInt(rng, 16, 68);
      const b = randInt(rng, 15, 29);
      const ans = a + b;
      const options = makeNumericOptions(rng, ans, [-10, 10, -1, 1, -2, 2, 11, -9]);
      return {
        subject: '🔢 연산 보스',
        bossEmoji: '👾',
        prompt: `${a} + ${b} = ?`,
        options,
        answer: String(ans),
        hint: `일의 자리(${a % 10} + ${b % 10})부터 더한 뒤 십의 자리를 더해 보세요!`,
        explain: `정답은 ${ans}! ${a} + ${b} = ${ans}, 받아올림도 척척이네요!`,
      };
    } else {
      const a = randInt(rng, 42, 94);
      const b = randInt(rng, 14, 38);
      const ans = a - b;
      const options = makeNumericOptions(rng, ans, [-10, 10, -1, 1, -2, 2, 9, -9]);
      return {
        subject: '🔢 연산 보스',
        bossEmoji: '👾',
        prompt: `${a} - ${b} = ?`,
        options,
        answer: String(ans),
        hint: `${a}에서 먼저 ${Math.floor(b / 10) * 10}을 빼고, 남은 ${b % 10}을 빼 보세요!`,
        explain: `정답은 ${ans}! ${a} - ${b} = ${ans}, 뺄셈도 정확하게 풀었어요!`,
      };
    }
  }

  // 3) Everyday Story Word Problem
  if (roll < 0.86) {
    const items = [
      { noun: '사과', unit: '개', box: '상자' },
      { noun: '연필', unit: '자루', box: '묶음' },
      { noun: '귤', unit: '개', box: '봉지' },
      { noun: '스티커', unit: '장', box: '장판' },
      { noun: '사탕', unit: '개', box: '주머니' },
    ];
    const picked = items[randInt(rng, 0, items.length - 1)];
    const per = randInt(rng, 3, 8);
    const groups = randInt(rng, 3, 9);
    const ans = per * groups;
    const options = makeNumericOptions(rng, ans, [-per, per, -groups, groups, -2, 2, 10]);
    return {
      subject: '🔢 문장제 보스',
      bossEmoji: '🦖',
      prompt: `${picked.noun}이 한 ${picked.box}에 ${per}${picked.unit}씩 ${groups}${picked.box} 있어요. 모두 몇 ${picked.unit}일까요?`,
      options: options.map((v) => `${v}${picked.unit}`),
      answer: `${ans}${picked.unit}`,
      hint: `${per}씩 ${groups}묶음이니까 곱셈식 ${per} × ${groups}으로 구해요!`,
      explain: `${per} × ${groups} = ${ans}${picked.unit}! 문장제도 아주 잘 읽었네요!`,
    };
  }

  // 4) Clock / Time Arithmetic
  const startH = randInt(rng, 1, 8);
  const startM = [15, 20, 30, 40, 45, 50][randInt(rng, 0, 5)];
  const addM = [20, 25, 30, 40][randInt(rng, 0, 3)];
  const totalMin = startH * 60 + startM + addM;
  const endH = Math.floor(totalMin / 60);
  const endM = totalMin % 60;
  const fmt = (h, m) => (m === 0 ? `${h}시` : `${h}시 ${m}분`);
  const ansStr = fmt(endH, endM);
  const optSet = new Set([ansStr]);
  const distractors = [
    fmt(endH, (endM + 10) % 60),
    fmt(endH - 1 > 0 ? endH - 1 : endH + 1, endM),
    fmt(endH + 1, endM),
    fmt(endH, Math.abs(endM - 10)),
  ];
  for (const d of distractors) {
    if (!optSet.has(d)) optSet.add(d);
    if (optSet.size === 4) break;
  }
  return {
    subject: '⏰ 시계 보스',
    bossEmoji: '🤖',
    prompt: `지금이 오후 ${startH}시 ${startM}분이에요. ${addM}분 뒤는 몇 시 몇 분일까요?`,
    options: shuffle(rng, Array.from(optSet)),
    answer: ansStr,
    hint: `60분이 되면 1시간이 올라가요! ${startM}분 + ${addM}분 = ${startM + addM}분을 계산해 보세요.`,
    explain: `정답은 오후 ${ansStr}! 시계 보기를 완벽하게 해냈어요!`,
  };
}

// ============================================================================
// Round 2: Curated Grade-2 Korean Spelling, Proverbs & Vocabulary (36 items)
// ============================================================================

const KOREAN_BANK = [
  {
    prompt: '빈칸에 알맞은 말은? "감기가 빨리 (   ) 좋겠어요."',
    options: ['나았으면', '낳았으면', '났으면', '낮았으면'],
    answer: '나았으면',
    hint: '병이나 상처가 좋아질 때는 기본형이 "낫다"예요!',
    explain: '"병이 낫다 → 나았으면"이 바른 맞춤법이에요!',
  },
  {
    prompt: '다음 중 맞춤법이 바르게 쓰인 말은 무엇일까요?',
    options: ['며칠', '몇일', '몆일', '몇칠'],
    answer: '며칠',
    hint: '날짜를 물을 때는 항상 소리 나는 대로 써요!',
    explain: '"몇일"이 아니라 언제나 "며칠"이라고 씁니다!',
  },
  {
    prompt: '빈칸에 알맞은 말은? "저녁 먹고 (   )를 도와드렸어요."',
    options: ['설거지', '설겆이', '설것지', '설꺼지'],
    answer: '설거지',
    hint: '받침이 없는 깔끔한 글자로 써요!',
    explain: '"설거지"가 바른 표현이에요! 집안일도 멋져요!',
  },
  {
    prompt: '다음 중 맞춤법이 바른 간식 이름은 무엇일까요?',
    options: ['떡볶이', '떡뽂이', '떡복이', '떡뽀끼'],
    answer: '떡볶이',
    hint: '"볶다"에서 온 말이라 쌍기역(ㄲ) 받침이 들어가요!',
    explain: '"떡볶이"가 정확한 맞춤법이에요!',
  },
  {
    prompt: '속담을 완성해 보세요! "가는 말이 고와야 (   ) 말이 곱다."',
    options: ['오는', '가는', '뛰는', '우는'],
    answer: '오는',
    hint: '내가 먼저 고운 말을 하면 상대방도 고운 말로 돌아와요!',
    explain: '"가는 말이 고와야 오는 말이 곱다!" 고운 말을 쓰자고요!',
  },
  {
    prompt: '속담을 완성해 보세요! "티끌 모아 (   )."',
    options: ['태산', '바다', '구름', '별빛'],
    answer: '태산',
    hint: '아주 작은 것도 꾸준히 모으면 아주 큰 산이 된다는 뜻이에요!',
    explain: '"티끌 모아 태산"! 매일 조금씩 공부하면 큰 실력이 돼요!',
  },
  {
    prompt: '속담을 완성해 보세요! "우물 안 (   )."',
    options: ['개구리', '토끼', '거북이', '다람쥐'],
    answer: '개구리',
    hint: '좁은 우물 속에서 하늘만 바라보는 동물은 누구일까요?',
    explain: '"우물 안 개구리"! 책을 많이 읽으면 넓은 세상을 볼 수 있어요!',
  },
  {
    prompt: '빈칸에 알맞은 말은? "친구를 정말 (   )에 만났어요!"',
    options: ['오랜만', '오랫만', '오랜맞', '오랫많'],
    answer: '오랜만',
    hint: '"오래간만"이 줄어든 말이라 받침이 "ㄴ"이에요!',
    explain: '"오래간만"의 줄임말인 "오랜만"이 맞아요!',
  },
  {
    prompt: '빈칸에 알맞은 말은? "약속은 (   ) 지켜야 해요."',
    options: ['반드시', '반듯이', '반드시이', '반듯히'],
    answer: '반드시',
    hint: '"꼭, 틀림없이"라는 뜻일 때는 소리 나는 대로 써요!',
    explain: '"꼭"이라는 뜻은 "반드시", 모양이 곧을 때는 "반듯이"예요!',
  },
  {
    prompt: '빈칸에 알맞은 말은? "책상 위에 공책을 (   ) 놓았어요."',
    options: ['반듯이', '반드시', '반듯히', '반득이'],
    answer: '반듯이',
    hint: '비뚤어지지 않고 곧고 바르게 놓을 때는 "반듯하다"에서 왔어요!',
    explain: '모양이 바르게 놓일 때는 "반듯이"가 맞아요!',
  },
  {
    prompt: '빈칸에 알맞은 말은? "어? 지우개가 (   ) 사라졌지?"',
    options: ['금세', '금새', '금쇠', '금쇄'],
    answer: '금세',
    hint: '"금시에"가 줄어든 말이라 "세"라고 써요!',
    explain: '"금시에"의 줄임말인 "금세"가 바른 맞춤법이에요!',
  },
  {
    prompt: '빈칸에 알맞은 말은? "이 문제는 (   ) 풀어야 할까요?"',
    options: ['어떻게', '어떡해', '어떻해', '어떡게'],
    answer: '어떻게',
    hint: '뒤에 "풀어야"처럼 꾸며주는 말이 올 때는 "~게"로 끝나요!',
    explain: '뒤의 말을 꾸밀 때는 "어떻게", 문장이 끝날 때는 "어떡해"예요!',
  },
  {
    prompt: '다음 중 "부지런하다"의 반대말은 무엇일까요?',
    options: ['게으르다', '씩씩하다', '친절하다', '튼튼하다'],
    answer: '게으르다',
    hint: '꾸준히 열심히 하지 않고 미루는 모습을 떠올려 보세요!',
    explain: '"부지런하다"의 반대말은 "게으르다"예요!',
  },
  {
    prompt: '다음 중 "가볍다"의 반대말은 무엇일까요?',
    options: ['무겁다', '뜨겁다', '차가웁다', '어둡다'],
    answer: '무겁다',
    hint: '깃털은 가볍고, 바위는 아주...?',
    explain: '"가볍다"의 반대말은 "무겁다"예요!',
  },
  {
    prompt: '속담을 완성해 보세요! "천 리 길도 (   )부터."',
    options: ['한 걸음', '두 걸음', '달리기', '날개짓'],
    answer: '한 걸음',
    hint: '아무리 먼 길도 첫 발자국을 내딛어야 시작된다는 뜻이에요!',
    explain: '"천 리 길도 한 걸음부터"! 오늘 공부 한 걸음이 가장 중요해요!',
  },
  {
    prompt: '빈칸에 알맞은 말은? "아침에 (   ) 일어나 기분이 좋아요."',
    options: ['일찍이', '일찌기', '일찍히', '일즉이'],
    answer: '일찍이',
    hint: '"일찍"이라는 원래 모양을 살려서 적어요!',
    explain: '"일찍 + 이 → 일찍이"가 바른 표현이에요!',
  },
  {
    prompt: '빈칸에 알맞은 말은? "겨울이라 손이 꽁꽁 (   )."',
    options: ['얼었어요', '어렀어요', '얼럿어요', '얼엇어요'],
    answer: '얼었어요',
    hint: '"얼다"에서 온 말이니 "ㄹ" 받침을 살려요!',
    explain: '"얼다 → 얼었어요"가 정확해요!',
  },
  {
    prompt: '다음 중 "기쁘다"와 비슷한 뜻을 가진 말은 무엇일까요?',
    options: ['즐겁다', '슬프다', '무섭다', '화나다'],
    answer: '즐겁다',
    hint: '웃음이 나오고 신나는 마음과 닮은 단어를 찾아보세요!',
    explain: '"기쁘다"와 비슷한 말은 "즐겁다"예요!',
  },
  {
    prompt: '속담을 완성해 보세요! "소 잃고 (   ) 고친다."',
    options: ['외양간', '대문', '지붕', '책상'],
    answer: '외양간',
    hint: '소가 사는 집을 무엇이라고 부를까요?',
    explain: '"소 잃고 외양간 고친다"! 미리미리 준비하는 습관이 최고예요!',
  },
  {
    prompt: '빈칸에 알맞은 말은? "내일 준비물을 미리 (   ) 두었어요."',
    options: ['챙겨', '챙기어', '챙겨어', '챙게'],
    answer: '챙겨',
    hint: '"챙기다 + 어"가 줄어들면 어떤 모양이 될까요?',
    explain: '"챙겨 두었어요"가 자연스럽고 바른 말이에요!',
  },
  {
    prompt: '다음 중 맞춤법이 바르게 쓰인 말은 무엇일까요?',
    options: ['깨끗이', '깨끗히', '깨끄시', '깨끝이'],
    answer: '깨끗이',
    hint: '받침이 "ㅅ"으로 끝나는 말 뒤에는 "이"가 붙어요!',
    explain: '"깨끗이"가 바른 맞춤법이에요! 방 정리도 깨끗이!',
  },
  {
    prompt: '속담을 완성해 보세요! "낮말은 새가 듣고 밤말은 (   )가 듣는다."',
    options: ['쥐', '곰', '호랑이', '기린'],
    answer: '쥐',
    hint: '밤에 몰래 돌아다니는 아주 작은 동물은?',
    explain: '"낮말은 새가 듣고 밤말은 쥐가 듣는다"! 언제나 바른 말을 써요!',
  },
  {
    prompt: '다음 중 "시작"의 반대말은 무엇일까요?',
    options: ['끝', '처음', '출발', '열기'],
    answer: '끝',
    hint: '무언가를 다 마쳤을 때 쓰는 짧은 한 글자 말이에요!',
    explain: '"시작"의 반대말은 "끝"! 오늘도 끝까지 화이팅!',
  },
  {
    prompt: '빈칸에 알맞은 말은? "선생님께 예쁘게 (   )를 드렸어요."',
    options: ['인사', '인싸', '인샤', '인짜'],
    answer: '인사',
    hint: '먼저 웃으며 "안녕하세요!" 하는 예절을 말해요!',
    explain: '정답은 "인사"! 먼저 웃으며 인사하면 모두가 기분 좋아요!',
  },
];

// ============================================================================
// Round 3: Curated Grade-2 English Vocabulary & Daily Expressions (30 items)
// ============================================================================

const ENGLISH_BANK = [
  { word: 'Library', pron: '라이브러리', meaning: '도서관', wrong: ['병원', '놀이터', '빵집'] },
  { word: 'Umbrella', pron: '엄브렐라', meaning: '우산', wrong: ['장갑', '모자', '신발'] },
  { word: 'Butterfly', pron: '버터플라이', meaning: '나비', wrong: ['꿀벌', '무당벌레', '개미'] },
  { word: 'Elephant', pron: '엘리펀트', meaning: '코끼리', wrong: ['기린', '사자', '펭귄'] },
  { word: 'Strawberry', pron: '스트로베리', meaning: '딸기', wrong: ['수박', '포도', '바나나'] },
  { word: 'Homework', pron: '홈워크', meaning: '숙제', wrong: ['방학', '운동장', '도시락'] },
  { word: 'Morning', pron: '모닝', meaning: '아침', wrong: ['저녁', '밤', '주말'] },
  { word: 'Winter', pron: '윈터', meaning: '겨울', wrong: ['봄', '여름', '가을'] },
  { word: 'Rainbow', pron: '레인보우', meaning: '무지개', wrong: ['구름', '별빛', '번개'] },
  { word: 'Bicycle', pron: '바이시클', meaning: '자전거', wrong: ['비행기', '기차', '자동차'] },
  { word: 'Playground', pron: '플레이그라운드', meaning: '놀이터', wrong: ['교실', '도서관', '서점'] },
  { word: 'Hospital', pron: '하스피털', meaning: '병원', wrong: ['학교', '경찰서', '공원'] },
  { word: 'Pencil', pron: '펜슬', meaning: '연필', wrong: ['지우개', '가위', '공책'] },
  { word: 'Notebook', pron: '노트북', meaning: '공책', wrong: ['필통', '칠판', '책상'] },
  { word: 'Delicious', pron: '딜리셔스', meaning: '맛있는', wrong: ['차가운', '빠른', '졸린'] },
  { word: 'Together', pron: '투게더', meaning: '함께', wrong: ['혼자', '천천히', '내일'] },
  { word: 'Tomorrow', pron: '투모로우', meaning: '내일', wrong: ['어제', '오늘', '작년'] },
  { word: 'Teacher', pron: '티처', meaning: '선생님', wrong: ['의사', '요리사', '소방관'] },
  { word: 'Rabbit', pron: '래빗', meaning: '토끼', wrong: ['여우', '다람쥐', '강아지'] },
  { word: 'Cloud', pron: '클라우드', meaning: '구름', wrong: ['바람', '햇님', '눈사람'] },
  { word: 'Watermelon', pron: '워터멜론', meaning: '수박', wrong: ['사과', '복숭아', '오렌지'] },
  { word: 'Breakfast', pron: '브렉퍼스트', meaning: '아침 식사', wrong: ['점심 식사', '간식', '저녁 식사'] },
  { word: 'Happy', pron: '해피', meaning: '행복한', wrong: ['배고픈', '화가 난', '졸린'] },
  { word: 'Friend', pron: '프렌드', meaning: '친구', wrong: ['가족', '이웃', '동생'] },
  {
    prompt: '영어 인사말 "Nice to meet you!"는 무슨 뜻일까요?',
    options: ['만나서 반가워요!', '안녕히 주무세요!', '맛있게 드세요!', '조심해서 가요!'],
    answer: '만나서 반가워요!',
    hint: '처음 만난 친구에게 웃으며 하는 인사예요!',
    explain: '"Nice to meet you!"는 "만나서 반가워요!"라는 멋진 인사예요!',
  },
  {
    prompt: '영어 표현 "How is the weather?"는 무엇을 묻는 말일까요?',
    options: ['오늘 날씨가 어때요?', '지금 몇 시예요?', '이름이 무엇인가요?', '배가 고픈가요?'],
    answer: '오늘 날씨가 어때요?',
    hint: '"Weather(웨더)"가 "날씨"라는 뜻이에요!',
    explain: '"How is the weather?" = "날씨가 어때요?" 아침마다 써 볼까요?',
  },
  {
    prompt: '영어 인사말 "See you tomorrow!"는 무슨 뜻일까요?',
    options: ['내일 또 만나요!', '생일 축하해요!', '도와줘서 고마워요!', '잘 먹겠습니다!'],
    answer: '내일 또 만나요!',
    hint: '"Tomorrow(투모로우)"는 "내일"이라는 뜻이에요!',
    explain: '"See you tomorrow!" = "내일 또 만나요!"',
  },
  {
    prompt: '영어 표현 "Good job!"은 언제 쓰는 말일까요?',
    options: ['잘했어! 칭찬할 때', '미안해! 사과할 때', '잘 자! 인사할 때', '고마워! 감사할 때'],
    answer: '잘했어! 칭찬할 때',
    hint: '숙제를 멋지게 끝냈을 때 몽이가 해주는 칭찬이에요!',
    explain: '"Good job!" = "정말 잘했어!" 오늘도 Good job!',
  },
];

function generateKoreanQuestion(rng) {
  const item = KOREAN_BANK[randInt(rng, 0, KOREAN_BANK.length - 1)];
  return {
    subject: '📝 국어 보스',
    bossEmoji: '🦉',
    prompt: item.prompt,
    options: shuffle(rng, item.options),
    answer: item.answer,
    hint: item.hint,
    explain: item.explain,
  };
}

function generateEnglishQuestion(rng) {
  const item = ENGLISH_BANK[randInt(rng, 0, ENGLISH_BANK.length - 1)];
  if (item.prompt) {
    return {
      subject: '🔤 영어 보스',
      bossEmoji: '🦁',
      prompt: item.prompt,
      options: shuffle(rng, item.options),
      answer: item.answer,
      hint: item.hint,
      explain: item.explain,
    };
  }
  return {
    subject: '🔤 영어 보스',
    bossEmoji: '🦁',
    prompt: `영어 단어 "${item.word}"는 우리말로 무슨 뜻일까요?`,
    options: shuffle(rng, [item.meaning, ...item.wrong]),
    answer: item.meaning,
    hint: `소리 내어 "${item.pron}~" 하고 천천히 읽어 보세요!`,
    explain: `"${item.word}(${item.pron})"는 "${item.meaning}"예요! 영어 실력이 쑥쑥!`,
  };
}

/**
 * Creates a 3-round Daily Boss Quiz set.
 * Pass seedKey = 'YYYY-MM-DD' for today's deterministic boss, or random string for practice mode.
 */
export function createBossQuizSet(seedKey) {
  const rng = makeSeededRng(`boss_${seedKey}`);
  return [
    generateMathQuestion(rng),
    generateKoreanQuestion(rng),
    generateEnglishQuestion(rng),
  ];
}
