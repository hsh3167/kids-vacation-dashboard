import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8080;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const BLOCKED_FILES = new Set(['server.mjs', 'package.json', '.firebaserc', 'firestore.rules', '.gcloudignore']);

// Korean cities supported for morning weather briefing (zero API key, Open-Meteo)
const KOREAN_CITIES = {
  seoul: { name: '서울', lat: 37.5665, lon: 126.978 },
  seongnam: { name: '성남·분당', lat: 37.4201, lon: 127.1262 },
  suwon: { name: '수원', lat: 37.2636, lon: 127.0286 },
  yongin: { name: '용인', lat: 37.2411, lon: 127.1776 },
  incheon: { name: '인천', lat: 37.4563, lon: 126.7052 },
  goyang: { name: '고양·일산', lat: 37.6584, lon: 126.832 },
  bucheon: { name: '부천', lat: 37.5034, lon: 126.766 },
  busan: { name: '부산', lat: 35.1796, lon: 129.0756 },
  daegu: { name: '대구', lat: 35.8714, lon: 128.6014 },
  daejeon: { name: '대전', lat: 36.3504, lon: 127.3845 },
  gwangju: { name: '광주', lat: 35.1595, lon: 126.8526 },
  ulsan: { name: '울산', lat: 35.5384, lon: 129.3114 },
  sejong: { name: '세종', lat: 36.48, lon: 127.289 },
  jeju: { name: '제주', lat: 33.4996, lon: 126.5312 },
  chuncheon: { name: '춘천', lat: 37.8813, lon: 127.7298 },
  cheongju: { name: '청주', lat: 36.6424, lon: 127.489 },
  jeonju: { name: '전주', lat: 35.8242, lon: 127.148 },
  changwon: { name: '창원', lat: 35.2281, lon: 128.6811 },
};

const WEATHER_CACHE = new Map();
const WEATHER_TTL_MS = 30 * 60 * 1000; // 30 minutes

function describeWeatherCode(code) {
  if (code === 0) return { emoji: '☀️', text: '맑음', rainy: false, snowy: false };
  if (code === 1 || code === 2) return { emoji: '⛅', text: '구름 조금', rainy: false, snowy: false };
  if (code === 3) return { emoji: '☁️', text: '흐림', rainy: false, snowy: false };
  if (code === 45 || code === 48) return { emoji: '🌫️', text: '안개', rainy: false, snowy: false };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { emoji: '🌧️', text: '비', rainy: true, snowy: false };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { emoji: '❄️', text: '눈', rainy: false, snowy: true };
  }
  if (code >= 95) return { emoji: '⛈️', text: '천둥·소나기', rainy: true, snowy: false };
  return { emoji: '🌤️', text: '보통', rainy: false, snowy: false };
}

function buildKidWeatherAdvice({ temp, minTemp, maxTemp, rainProb, wInfo, pm25, pm10 }) {
  const items = [];
  if (temp <= 2 || minTemp <= 0) {
    items.push('🧥 두꺼운 패딩');
    items.push('🧤 장갑·목도리');
  } else if (temp <= 10) {
    items.push('🧥 따뜻한 외투');
  } else if (temp <= 18) {
    items.push('🧶 가벼운 겉옷');
  } else if (temp >= 27) {
    items.push('🧢 모자·물병');
  } else {
    items.push('👕 편한 옷차림');
  }

  if (wInfo.rainy || wInfo.snowy || rainProb >= 45) {
    items.push('☂️ 우산 챙기기');
  }

  let airGrade = '좋음';
  let airBad = false;
  if (pm25 > 75 || pm10 > 150) {
    airGrade = '매우 나쁨';
    airBad = true;
  } else if (pm25 > 35 || pm10 > 80) {
    airGrade = '나쁨';
    airBad = true;
  } else if (pm25 > 15 || pm10 > 30) {
    airGrade = '보통';
  }

  if (airBad) {
    items.push('😷 마스크 필수');
  }

  let tip = '오늘도 힘차게 공부하고 신나게 다녀와! ✨';
  if (wInfo.snowy) {
    tip = '눈이 와요! 미끄러지지 않게 조심하고 따뜻하게 입자 ❄️';
  } else if (wInfo.rainy || rainProb >= 50) {
    tip = '비 소식이 있어! 학원 갈 때 우산 꼭 챙겨 ☂️';
  } else if (airBad) {
    tip = '오늘 공기가 나쁘대! 밖에서는 마스크 꼭 쓰자 😷';
  } else if (temp <= 0) {
    tip = '오늘은 영하로 아주 추워! 패딩이랑 장갑 꼭 챙겨 🧤';
  } else if (temp >= 27) {
    tip = '오늘 날씨가 더워! 물 자주 마시며 시원하게 보내자 💧';
  } else if (maxTemp - minTemp >= 10) {
    tip = '아침저녁 일교차가 커! 겉옷 하나 챙겨 나가자 🧥';
  }

  return { items: items.slice(0, 3), airGrade, airBad, tip };
}

async function handleWeatherApi(reqUrl, res) {
  const cityKey = (reqUrl.searchParams.get('city') || 'seoul').toLowerCase();
  const city = KOREAN_CITIES[cityKey] || KOREAN_CITIES.seoul;

  const cached = WEATHER_CACHE.get(cityKey);
  if (cached && Date.now() - cached.ts < WEATHER_TTL_MS) {
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
    });
    res.end(JSON.stringify(cached.payload));
    return;
  }

  try {
    const forecastUrl =
      `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}` +
      `&current=temperature_2m,apparent_temperature,weather_code` +
      `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
      `&timezone=Asia%2FSeoul&forecast_days=1`;

    const airUrl =
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${city.lat}&longitude=${city.lon}` +
      `&current=pm10,pm2_5&timezone=Asia%2FSeoul`;

    const [fRes, aRes] = await Promise.all([
      fetch(forecastUrl, { signal: AbortSignal.timeout(5000) }),
      fetch(airUrl, { signal: AbortSignal.timeout(5000) }).catch(() => null),
    ]);

    if (!fRes.ok) throw new Error(`Forecast HTTP ${fRes.status}`);
    const fData = await fRes.json();
    const aData = aRes && aRes.ok ? await aRes.json() : null;

    const temp = Math.round(fData.current?.temperature_2m ?? 0);
    const minTemp = Math.round(fData.daily?.temperature_2m_min?.[0] ?? temp - 3);
    const maxTemp = Math.round(fData.daily?.temperature_2m_max?.[0] ?? temp + 4);
    const rainProb = Math.round(fData.daily?.precipitation_probability_max?.[0] ?? 0);
    const code = Number(fData.current?.weather_code ?? 0);
    const pm10 = Math.round(aData?.current?.pm10 ?? 20);
    const pm25 = Math.round(aData?.current?.pm2_5 ?? 10);

    const wInfo = describeWeatherCode(code);
    const advice = buildKidWeatherAdvice({ temp, minTemp, maxTemp, rainProb, wInfo, pm25, pm10 });

    const payload = {
      cityKey,
      cityName: city.name,
      temp,
      minTemp,
      maxTemp,
      rainProb,
      emoji: wInfo.emoji,
      condition: wInfo.text,
      airGrade: advice.airGrade,
      airBad: advice.airBad,
      items: advice.items,
      tip: advice.tip,
      updatedAt: new Date().toISOString(),
    };

    WEATHER_CACHE.set(cityKey, { ts: Date.now(), payload });
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
    });
    res.end(JSON.stringify(payload));
  } catch (err) {
    res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: '날씨 정보를 잠시 불러오지 못했어요.', detail: String(err.message || err) }));
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    let pathname = decodeURIComponent(reqUrl.pathname);

    if (pathname === '/api/weather') {
      await handleWeatherApi(reqUrl, res);
      return;
    }

    if (pathname === '/' || pathname === '') pathname = '/index.html';

    const relPath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '').replace(/^[/\\]+/, '');
    if (!relPath || relPath.startsWith('.') || BLOCKED_FILES.has(relPath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const fullPath = path.join(__dirname, relPath);
    if (!fullPath.startsWith(__dirname + path.sep)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    const data = await fs.readFile(fullPath);
    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const isAsset = ext === '.png' || ext === '.webp' || ext === '.jpg';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': isAsset ? 'public, max-age=86400' : 'no-cache',
    });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Starlight Vacation Dashboard listening on port ${PORT}`);
});
