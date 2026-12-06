import { languages } from './languages.mjs';

export const DAY_MS = 86_400_000;
export const TEHRAN_OFFSET_MINUTES = 210;
const tehranOffsetMs = TEHRAN_OFFSET_MINUTES * 60_000;
export const tehranWallTime = timestamp => timestamp + tehranOffsetMs;
export const tehranLocalIso = timestamp => new Date(tehranWallTime(timestamp)).toISOString();
export const tehranTimestamp = (date, time = '00:00') => Date.parse(`${date}T${time}:00Z`) - tehranOffsetMs;

const pad = number => String(number).padStart(2, '0');
const partsFormat = Object.fromEntries(Object.entries(languages).map(([code, language]) =>
  [code, new Intl.DateTimeFormat(language.locale, {
    calendar: language.calendar, numberingSystem: 'latn', timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric'
  })]));

export function calendarParts(date, language) {
  const values = {};
  for (const { type, value } of partsFormat[language].formatToParts(date)) {
    if (type !== 'literal') values[type] = Number(value);
  }
  return values;
}

const dateKey = ({ year, month, day }) => year * 10_000 + month * 100 + day;

export function calendarToIso(parts, language) {
  const { year, month, day } = parts;
  const target = dateKey(parts);
  if (language !== 'fa') {
    const time = Date.UTC(year, month - 1, day);
    return dateKey(calendarParts(time, language)) === target ? new Date(time).toISOString().slice(0, 10) : null;
  }
  // A Solar Hijri year spans parts of two Gregorian years. Search UTC days with the same ICU calendar used to display them.
  let low = Date.UTC(year + 621, 0, 1) / DAY_MS;
  let high = Date.UTC(year + 623, 0, 1) / DAY_MS - 1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const key = dateKey(calendarParts(middle * DAY_MS, language));
    if (key === target) return new Date(middle * DAY_MS).toISOString().slice(0, 10);
    if (key < target) low = middle + 1;
    else high = middle - 1;
  }
  return null;
}

export function calendarMonthDays(year, month, language) {
  if (language !== 'fa') return new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (month <= 6) return 31;
  if (month <= 11) return 30;
  return calendarToIso({ year, month, day: 30 }, language) ? 30 : 29;
}

const monthFormat = Object.fromEntries(Object.entries(languages).map(([code, language]) => [
  code, new Intl.DateTimeFormat(language.locale, { calendar: language.calendar, timeZone: 'UTC', month: 'long' })
]));
export const monthNames = Object.fromEntries(Object.keys(languages).map(code => [
  code, Array.from({ length: 12 }, (_, index) => {
    const iso = calendarToIso({ year: code === 'fa' ? 1405 : 2026, month: index + 1, day: 1 }, code);
    return monthFormat[code].format(Date.parse(iso));
  })
]));

// Export timestamps reach this function already shifted to Tehran wall time.
export function exportTimestamp(time, language) {
  const { year, month, day } = calendarParts(time, language);
  const hhmmss = new Date(time).toISOString().slice(11, 19);
  const date = language === 'fa' ? `${year}/${pad(month)}/${pad(day)}`
    : language === 'ru' ? `${pad(day)}.${pad(month)}.${year}`
    : `${pad(month)}/${pad(day)}/${year}`;
  return `${date} ${hhmmss}`;
}
