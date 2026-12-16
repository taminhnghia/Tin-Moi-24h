// Vietnamese Solar -> Lunar Calendar converter (UTC+7, accurate for 1900–2100)
// Standard astronomical lunisolar calculation (Ho Ngoc Duc algorithm)

const PI = Math.PI;

function jdFromDate(dd: number, mm: number, yy: number): number {
  const a = Math.floor((14 - mm) / 12);
  const y = yy + 4800 - a;
  const m = mm + 12 * a - 3;
  let jd =
    dd +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045;
  if (jd < 2299161) {
    jd = dd + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - 32083;
  }
  return jd;
}

function newMoon(k: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const dr = PI / 180;
  let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  Jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
  C1 -= 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
  C1 -= 0.0004 * Math.sin(dr * 3 * Mpr);
  C1 += 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
  C1 -= 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
  C1 -= 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
  C1 += 0.001 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
  const deltat =
    T < -11
      ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3
      : -0.000278 + 0.000265 * T + 0.000262 * T2;
  return Jd1 + C1 - deltat;
}

function sunLongitude(jdn: number): number {
  const T = (jdn - 2451545.0) / 36525;
  const T2 = T * T;
  const dr = PI / 180;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
  DL += (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
  let L = (L0 + DL) * dr;
  L -= PI * 2 * Math.floor(L / (PI * 2));
  return L;
}

function getLunarMonth11(yy: number, timeZone: number): number {
  const off = jdFromDate(31, 12, yy) - 2415021;
  const k = Math.floor(off / 29.530588853);
  let nm = Math.floor(newMoon(k) + 0.5 + timeZone / 24);
  const sunLong = Math.floor((sunLongitude(nm - 0.5 - timeZone / 24) / PI) * 6);
  if (sunLong >= 9) {
    nm = Math.floor(newMoon(k - 1) + 0.5 + timeZone / 24);
  }
  return nm;
}

function getLeapMonthOffset(a11: number, timeZone: number): number {
  const k = Math.floor((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let last = 0;
  let i = 1;
  let arc = Math.floor((sunLongitude(Math.floor(newMoon(k + i) + 0.5 + timeZone / 24) - 0.5 - timeZone / 24) / PI) * 6);
  do {
    last = arc;
    i++;
    arc = Math.floor((sunLongitude(Math.floor(newMoon(k + i) + 0.5 + timeZone / 24) - 0.5 - timeZone / 24) / PI) * 6);
  } while (arc !== last && i < 14);
  return i - 1;
}

export interface VietnameseLunarDate {
  day: number;
  month: number;
  year: number;
  isLeap: boolean;
  canChiYear: string;
}

const CAN = ['Canh', 'Tân', 'Nhâm', 'Quý', 'Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ'];
const CHI = ['Thân', 'Dậu', 'Tuất', 'Hợi', 'Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi'];

export function getVietnameseLunarDate(date: Date = new Date()): VietnameseLunarDate {
  // Convert to Vietnam time (UTC+7)
  const vnTime = new Date(date.getTime() + (7 * 60 + date.getTimezoneOffset()) * 60 * 1000);
  const dd = vnTime.getDate();
  const mm = vnTime.getMonth() + 1;
  const yy = vnTime.getFullYear();
  const timeZone = 7;

  const dayNumber = jdFromDate(dd, mm, yy);
  const k = Math.floor((dayNumber - 2415021.076998695) / 29.530588853);
  let monthStart = Math.floor(newMoon(k + 1) + 0.5 + timeZone / 24);
  if (monthStart > dayNumber) {
    monthStart = Math.floor(newMoon(k) + 0.5 + timeZone / 24);
  }

  let a11 = getLunarMonth11(yy, timeZone);
  let b11 = a11;
  let lunarYear: number;
  if (a11 >= monthStart) {
    lunarYear = yy;
    a11 = getLunarMonth11(yy - 1, timeZone);
  } else {
    lunarYear = yy + 1;
    b11 = getLunarMonth11(yy + 1, timeZone);
  }

  const lunarDay = dayNumber - monthStart + 1;
  const diff = Math.floor((monthStart - a11) / 29);
  let isLeap = false;
  let lunarMonth = diff + 11;
  if (b11 - a11 > 365) {
    const leapMonthDiff = getLeapMonthOffset(a11, timeZone);
    if (diff >= leapMonthDiff) {
      lunarMonth = diff + 10;
      if (diff === leapMonthDiff) {
        isLeap = true;
      }
    }
  }
  if (lunarMonth > 12) lunarMonth -= 12;
  if (lunarMonth >= 11 && diff < 4) lunarYear -= 1;

  const canChiYear = `${CAN[lunarYear % 10]} ${CHI[lunarYear % 12]}`;
  return { day: lunarDay, month: lunarMonth, year: lunarYear, isLeap, canChiYear };
}

export function formatVietnamSolarAndLunar(date: Date = new Date(), lang: 'vi' | 'en' = 'vi'): {
  solarLabel: string;
  lunarLabel: string;
} {
  const vnTime = new Date(date.getTime() + (7 * 60 + date.getTimezoneOffset()) * 60 * 1000);
  const weekdaysVi = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const weekdaysEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const d = vnTime.getDate();
  const m = vnTime.getMonth() + 1;
  const y = vnTime.getFullYear();

  const lunar = getVietnameseLunarDate(date);
  const solarLabel =
    lang === 'vi'
      ? `${weekdaysVi[vnTime.getDay()]}, ${d}/${m}/${y}`
      : `${weekdaysEn[vnTime.getDay()]}, ${m}/${d}/${y}`;

  const lunarDayStr = lunar.day <= 10 ? `mùng ${lunar.day}` : String(lunar.day);
  const lunarLabel =
    lang === 'vi'
      ? `Âm lịch ${lunarDayStr}/${lunar.month}${lunar.isLeap ? ' (nhuận)' : ''} ${lunar.canChiYear}`
      : `Lunar ${lunar.day}/${lunar.month}${lunar.isLeap ? 'L' : ''} (${lunar.canChiYear})`;

  return { solarLabel, lunarLabel };
}
