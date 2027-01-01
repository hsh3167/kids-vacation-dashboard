/**
 * Morning Weather & Kid Clothing/Gear Briefing Client.
 * Uses Cloud Run's cached /api/weather endpoint first, with direct Open-Meteo fallback
 * so it also works seamlessly on static GitHub Pages!
 */

export const WEATHER_CITIES = [
  { key: 'seoul', name: '서울', lat: 37.5665, lon: 126.978 },
  { key: 'seongnam', name: '성남·분당', lat: 37.4201, lon: 127.1262 },
  { key: 'suwon', name: '수원', lat: 37.2636, lon: 127.0286 },
  { key: 'yongin', name: '용인', lat: 37.2411, lon: 127.1776 },
  { key: 'incheon', name: '인천', lat: 37.4563, lon: 126.7052 },
  { key: 'goyang', name: '고양·일산', lat: 37.6584, lon: 126.832 },
  { key: 'bucheon', name: '부천', lat: 37.5034, lon: 126.766 },
  { key: 'busan', name: '부산', lat: 35.1796, lon: 129.0756 },
  { key: 'daegu', name: '대구', lat: 35.8714, lon: 128.6014 },
  { key: 'daejeon', name: '대전', lat: 36.3504, lon: 127.3845 },
  { key: 'gwangju', name: '광주', lat: 35.1595, lon: 126.8526 },
  { key: 'ulsan', name: '울산', lat: 35.5384, lon: 129.3114 },
  { key: 'sejong', name: '세종', lat: 36.48, lon: 127.289 },
  { key: 'jeju', name: '제주', lat: 33.4996, lon: 126.5312 },
  { key: 'chuncheon', name: '춘천', lat: 37.8813, lon: 127.7298 },
  { key: 'cheongju', name: '청주', lat: 36.6424, lon: 127.489 },
  { key: 'jeonju', name: '전주', lat: 35.8242, lon: 127.148 },
  { key: 'changwon', name: '창원', lat: 35.2281, lon: 128.6811 },
];

function describeCode(code) {
  if (code === 0) return { emoji: '☀️', text: '맑음', rainy: false, snowy: false };
  if (code === 1 || code === 2) return { emoji: '⛅', text: '구름 조금', rainy: false, snowy: false };
  if (code === 3) return { emoji: '☁️', text: '흐림', rainy: false, snowy: false };
  if (code === 45 || code === 48) return { emoji: '🌫️', text: '안개', rainy: false, snowy: false };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return { emoji: '🌧️', text: '비', rainy: true, snowy: false };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { emoji: '❄️', text: '눈', rainy: false, snowy: true };
  if (code >= 95) return { emoji: '⛈️', text: '소나기', rainy: true, snowy: false };
  return { emoji: '🌤️', text: '보통', rainy: false, snowy: false };
}

async function fetchDirectOpenMeteo(cityKey) {
  const city = WEATHER_CITIES.find((c) => c.key === cityKey) || WEATHER_CITIES[0];
  const fUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}` +
    `&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
    `&timezone=Asia%2FSeoul&forecast_days=1`;
  const aUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${city.lat}&longitude=${city.lon}` +
    `&current=pm10,pm2_5&timezone=Asia%2FSeoul`;

  const [fRes, aRes] = await Promise.all([
    fetch(fUrl),
    fetch(aUrl).catch(() => null),
  ]);
  if (!fRes.ok) throw new Error('Open-Meteo unavailable');
  const fData = await fRes.json();
  const aData = aRes && aRes.ok ? await aRes.json() : null;

  const temp = Math.round(fData.current?.temperature_2m ?? 0);
  const minTemp = Math.round(fData.daily?.temperature_2m_min?.[0] ?? temp - 3);
  const maxTemp = Math.round(fData.daily?.temperature_2m_max?.[0] ?? temp + 4);
  const rainProb = Math.round(fData.daily?.precipitation_probability_max?.[0] ?? 0);
  const wInfo = describeCode(Number(fData.current?.weather_code ?? 0));
  const pm10 = Math.round(aData?.current?.pm10 ?? 20);
  const pm25 = Math.round(aData?.current?.pm2_5 ?? 10);

  const items = [];
  if (temp <= 2 || minTemp <= 0) items.push('🧥 패딩', '🧤 장갑');
  else if (temp <= 10) items.push('🧥 따뜻한 외투');
  else if (temp <= 18) items.push('🧶 가벼운 겉옷');
  else if (temp >= 27) items.push('🧢 모자·물병');
  else items.push('👕 편한 옷차림');

  if (wInfo.rainy || wInfo.snowy || rainProb >= 45) items.push('☂️ 우산');
  let airGrade = '좋음';
  let airBad = false;
  if (pm25 > 75 || pm10 > 150) { airGrade = '매우 나쁨'; airBad = true; }
  else if (pm25 > 35 || pm10 > 80) { airGrade = '나쁨'; airBad = true; }
  else if (pm25 > 15 || pm10 > 30) { airGrade = '보통'; }
  if (airBad) items.push('😷 마스크');

  let tip = '오늘도 힘차게 공부하고 신나게 다녀와! ✨';
  if (wInfo.snowy) tip = '눈이 와요! 따뜻하게 입고 미끄러지지 않게 조심해 ❄️';
  else if (wInfo.rainy || rainProb >= 50) tip = '비 소식이 있어! 학원 갈 때 우산 꼭 챙겨 ☂️';
  else if (airBad) tip = '오늘 공기가 나쁘대! 밖에서는 마스크 꼭 쓰자 😷';
  else if (temp <= 0) tip = '오늘은 영하로 추워! 패딩이랑 장갑 꼭 챙겨 🧤';

  return {
    cityKey: city.key,
    cityName: city.name,
    temp,
    minTemp,
    maxTemp,
    rainProb,
    emoji: wInfo.emoji,
    condition: wInfo.text,
    airGrade,
    airBad,
    items: items.slice(0, 3),
    tip,
  };
}

export async function fetchMorningWeather(cityKey = 'seoul') {
  try {
    const res = await fetch(`./api/weather?city=${encodeURIComponent(cityKey)}`);
    if (res.ok) {
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        return await res.json();
      }
    }
  } catch {
    // Fall through to direct Open-Meteo fetch
  }
  return fetchDirectOpenMeteo(cityKey);
}
