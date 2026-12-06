import { createServer } from 'node:http';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { sendWorkbook } from './report-xlsx.mjs';
import { languageCode, translate } from './public/languages.mjs';
import { DAY_MS, TEHRAN_OFFSET_MINUTES, exportTimestamp, tehranLocalIso, tehranTimestamp, tehranWallTime } from './public/calendar.mjs';
import { DEFAULT_CURRENCY, currencies, majorAmount } from './public/currency.mjs';

const minute = 60_000;
const deviceTypes = { ps5: 11, ps4: 4, pc: 10 };
const deviceNames = { ps5: 'PS5', ps4: 'PS4', pc: 'PC' };
const playModes = ['online', 'offline'];
const maxPlayers = type => type === 'pc' ? 1 : 4;
const rateSlotCount = Object.keys(deviceTypes).reduce((count, type) => count + maxPlayers(type) * playModes.length, 0);
const payments = { cash: 'نقدی', terminal: 'کارت‌خوان', transfer: 'کارت‌به‌کارت' };
const storage = resolve(process.env.DATA_DIR || 'data');
mkdirSync(storage, { recursive: true });
const dbPath = resolve(storage, 'game-net.sqlite');
const db = new DatabaseSync(dbPath);
const ratesTable = `CREATE TABLE IF NOT EXISTS rates (
  type TEXT NOT NULL, mode TEXT NOT NULL, players INTEGER NOT NULL,
  price INTEGER NOT NULL CHECK(price >= 0), currency TEXT NOT NULL,
  PRIMARY KEY(type, mode, players, currency)
);`;
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
    password TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('owner','staff')),
    enabled INTEGER NOT NULL DEFAULT 1
  );
  CREATE UNIQUE INDEX IF NOT EXISTS users_username_nocase ON users(username COLLATE NOCASE);
  CREATE UNIQUE INDEX IF NOT EXISTS one_owner ON users(role) WHERE role = 'owner';
  CREATE TRIGGER IF NOT EXISTS protect_account_role
  BEFORE UPDATE OF role, enabled ON users
  WHEN NEW.role <> OLD.role OR (OLD.role = 'owner' AND NEW.enabled <> 1)
  BEGIN
    SELECT RAISE(ABORT, 'Account roles cannot change and the owner must stay enabled');
  END;
  CREATE TABLE IF NOT EXISTS auth_sessions (
    token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS devices (
    id INTEGER PRIMARY KEY, type TEXT NOT NULL, number INTEGER NOT NULL,
    removed INTEGER NOT NULL DEFAULT 0 CHECK(removed IN (0, 1)), UNIQUE(type, number)
  );
  ${ratesTable}
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, price INTEGER NOT NULL CHECK(price >= 0),
    enabled INTEGER NOT NULL DEFAULT 1, currency TEXT NOT NULL DEFAULT '${DEFAULT_CURRENCY}'
  );
  CREATE TABLE IF NOT EXISTS plays (
    id INTEGER PRIMARY KEY, device_id INTEGER NOT NULL REFERENCES devices(id), mode TEXT NOT NULL,
    players INTEGER NOT NULL, hourly_rate INTEGER NOT NULL, started_at INTEGER NOT NULL,
    ended_at INTEGER, minutes INTEGER, game_total INTEGER, buffet_total INTEGER,
    payment TEXT, started_by INTEGER NOT NULL REFERENCES users(id), settled_by INTEGER REFERENCES users(id),
    status TEXT NOT NULL CHECK(status IN ('active', 'paid', 'cancelled')),
    source TEXT NOT NULL CHECK(source IN ('timer', 'manual')), revision INTEGER NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT '${DEFAULT_CURRENCY}'
  );
  CREATE UNIQUE INDEX IF NOT EXISTS one_active_play ON plays(device_id) WHERE status = 'active';
  CREATE INDEX IF NOT EXISTS paid_plays_by_end ON plays(ended_at, device_id) WHERE status = 'paid';
  CREATE TABLE IF NOT EXISTS play_items (
    play_id INTEGER NOT NULL REFERENCES plays(id), product_id INTEGER NOT NULL REFERENCES products(id),
    name TEXT NOT NULL, unit_price INTEGER NOT NULL, quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 999),
    PRIMARY KEY(play_id, product_id)
  );
  CREATE TABLE IF NOT EXISTS play_phases (
    id INTEGER PRIMARY KEY, play_id INTEGER NOT NULL REFERENCES plays(id),
    mode TEXT NOT NULL, players INTEGER NOT NULL, hourly_rate INTEGER NOT NULL,
    started_at INTEGER NOT NULL, ended_at INTEGER NOT NULL, minutes INTEGER NOT NULL, game_total INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS phases_by_play ON play_phases(play_id, id);
  CREATE TABLE IF NOT EXISTS play_payments (
    id INTEGER PRIMARY KEY, play_id INTEGER NOT NULL REFERENCES plays(id),
    method TEXT NOT NULL CHECK(method IN ('cash', 'terminal', 'transfer')),
    kind TEXT NOT NULL CHECK(kind IN ('partial', 'final')), amount INTEGER NOT NULL CHECK(amount >= 0),
    paid_at INTEGER NOT NULL, recorded_by INTEGER NOT NULL REFERENCES users(id), request_key TEXT,
    UNIQUE(play_id, request_key)
  );
  CREATE INDEX IF NOT EXISTS payments_by_time ON play_payments(paid_at, id);
  CREATE TABLE IF NOT EXISTS waiting_list (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL,
    device_type TEXT NOT NULL CHECK(device_type IN ('ps5','ps4','pc')), arrived_at INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'waiting' CHECK(status IN ('waiting','served','cancelled'))
  );
  CREATE INDEX IF NOT EXISTS waiting_by_order ON waiting_list(id) WHERE status = 'waiting';
  CREATE TABLE IF NOT EXISTS reservations (
    id INTEGER PRIMARY KEY, device_id INTEGER NOT NULL REFERENCES devices(id),
    name TEXT NOT NULL, phone TEXT NOT NULL, starts_at INTEGER NOT NULL, ends_at INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'booked' CHECK(status IN ('booked','started','finished','cancelled')),
    play_id INTEGER UNIQUE REFERENCES plays(id), CHECK(ends_at > starts_at)
  );
  CREATE INDEX IF NOT EXISTS reservations_by_device ON reservations(device_id,starts_at,ends_at);
  CREATE INDEX IF NOT EXISTS reservations_by_time ON reservations(starts_at,ends_at);
`);

const get = (sql, ...args) => db.prepare(sql).get(...args);
const all = (sql, ...args) => db.prepare(sql).all(...args);
const run = (sql, ...args) => db.prepare(sql).run(...args);
const publicUser = ({ id, username, name, role }) => ({ id, username, name, role });
const shopName = () => get("SELECT value FROM settings WHERE key='shop' ")?.value || 'گیم‌نت';
const shopCurrency = () => get("SELECT value FROM settings WHERE key='currency'")?.value ?? DEFAULT_CURRENCY;
const hasColumn = (table, name) => all(`PRAGMA table_info(${table})`).some(column => column.name === name);

function transaction(work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

transaction(() => {
  if (!hasColumn('rates', 'currency')) {
    db.exec(`ALTER TABLE rates RENAME TO rates_legacy;
      ${ratesTable}
      INSERT INTO rates(type,mode,players,price,currency)
        SELECT type,mode,players,price,'${DEFAULT_CURRENCY}' FROM rates_legacy;
      DROP TABLE rates_legacy;`);
  }
  for (const table of ['products', 'plays']) {
    if (!hasColumn(table, 'currency')) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN currency TEXT NOT NULL DEFAULT '${DEFAULT_CURRENCY}'`);
    }
  }
  if (!hasColumn('devices', 'removed')) {
    db.exec('ALTER TABLE devices ADD COLUMN removed INTEGER NOT NULL DEFAULT 0 CHECK(removed IN (0, 1))');
  }
  for (const [type, count] of Object.entries(deviceTypes)) {
    for (let number = 1; number <= count; number++) {
      run('INSERT OR IGNORE INTO devices(type, number) VALUES (?, ?)', type, number);
    }
  }
  run(`INSERT INTO play_payments(play_id, method, kind, amount, paid_at, recorded_by)
    SELECT p.id, p.payment, 'final', p.game_total + p.buffet_total, p.ended_at, p.settled_by
    FROM plays p WHERE p.status='paid' AND p.payment IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM play_payments pay WHERE pay.play_id=p.id)`);
});

function reject(status, message) {
  throw Object.assign(new Error(message), { status });
}

function validateCurrency(value) {
  if (typeof value !== 'string' || !Object.hasOwn(currencies, value)) reject(400, 'واحد پول معتبر نیست.');
  return value;
}

function saveCurrency(currency) {
  run("INSERT INTO settings(key,value) VALUES ('currency',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
    validateCurrency(currency));
}

function requireCurrentCurrency(body) {
  const currency = shopCurrency();
  if ((body.currency ?? DEFAULT_CURRENCY) !== currency) reject(409, 'واحد پول تغییر کرده است. صفحه را دوباره باز کنید.');
  return currency;
}

function cleanText(value, label) {
  const result = typeof value === 'string' ? value.trim() : '';
  if (!result || result.length > 80) reject(400, `${label} باید ۱ تا ۸۰ نویسه باشد.`);
  return result;
}

function integer(value, min, max, message) {
  if (!Number.isSafeInteger(value) || value < min || value > max) reject(400, message);
  return value;
}

function username(value) {
  const name = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!/^[a-z0-9._-]{3,30}$/.test(name)) reject(400, 'نام کاربری باید ۳ تا ۳۰ حرف انگلیسی، عدد، نقطه، خط تیره یا زیرخط باشد.');
  return name;
}

function passwordHash(password) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    reject(400, 'رمز ورود باید ۸ تا ۱۲۸ نویسه باشد.');
  }
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

function verifyPassword(password, hash) {
  if (typeof password !== 'string' || password.length > 128) return false;
  const [salt, key] = hash.split(':');
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(key, 'hex'));
}

const dummyHash = passwordHash(randomBytes(24).toString('hex'));
const tokenHash = token => createHash('sha256').update(token).digest('hex');
const authToken = req => /(?:^|;\s*)gamenet_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1];

function signIn(res, user) {
  const token = randomBytes(32).toString('hex');
  const expires = Date.now() + 7 * DAY_MS;
  run('DELETE FROM auth_sessions WHERE expires <= ?', Date.now());
  run('INSERT INTO auth_sessions VALUES (?, ?, ?)', tokenHash(token), user.id, expires);
  res.setHeader('Set-Cookie', `gamenet_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800`);
  return { user: publicUser(user), shop: shopName(), currency: shopCurrency() };
}

function currentUser(req) {
  const token = authToken(req);
  if (!token) return null;
  return get(`SELECT users.* FROM auth_sessions JOIN users ON users.id = auth_sessions.user_id
    WHERE token = ? AND expires > ? AND users.enabled = 1`, tokenHash(token), Date.now()) || null;
}

let loginFailures = 0;
let loginWindowEnds = 0;

function login(res, body) {
  const now = Date.now();
  if (now >= loginWindowEnds) {
    loginFailures = 0;
    loginWindowEnds = now + minute;
  }
  if (loginFailures >= 12) reject(429, 'تعداد تلاش‌ها زیاد است. یک دقیقه دیگر دوباره امتحان کنید.');
  const name = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
  const user = get('SELECT * FROM users WHERE username = ? COLLATE NOCASE', name);
  const matches = verifyPassword(body.password, user?.password || dummyHash);
  if (!matches || !user?.enabled) {
    loginFailures++;
    reject(401, 'نام کاربری یا رمز ورود درست نیست.');
  }
  return signIn(res, user);
}

function createUser(body, role) {
  const account = username(body.username);
  const name = cleanText(body.name, 'نام');
  if (role === 'staff') {
    const owner = get("SELECT username, name FROM users WHERE role='owner'");
    const normalizeName = value => value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
    const reservedNames = new Set([owner.username, owner.name].map(normalizeName));
    if ([account, name].some(value => reservedNames.has(normalizeName(value)))) {
      reject(409, 'نام و نام کاربری مالک برای حساب کارمند قابل استفاده نیست.');
    }
  }
  if (get('SELECT id FROM users WHERE username = ? COLLATE NOCASE', account)) reject(409, 'این نام کاربری قبلاً ثبت شده است.');
  const { lastInsertRowid: id } = run('INSERT INTO users(username, name, password, role) VALUES (?, ?, ?, ?)',
    account, name, passwordHash(body.password), role);
  return { id, username: account, name, role };
}

function validatePlay(body, currency) {
  const device = get('SELECT id,type,number FROM devices WHERE id=? AND removed=0',
    integer(body.deviceId, 1, Number.MAX_SAFE_INTEGER, 'دستگاه را انتخاب کنید.'));
  if (!device) reject(404, 'دستگاه پیدا نشد.');
  if (!playModes.includes(body.mode)) reject(400, 'نوع بازی را انتخاب کنید.');
  const players = device.type === 'pc'
    ? integer(body.players === undefined ? 1 : body.players, 1, 1, 'هر کامپیوتر برای یک نفر ثبت می‌شود.')
    : integer(body.players, 1, maxPlayers(device.type), 'تعداد دسته را از ۱ تا ۴ انتخاب کنید.');
  const rate = get('SELECT price FROM rates WHERE type=? AND mode=? AND players=? AND currency=?', device.type, body.mode, players, currency);
  if (!rate) reject(409, 'تعرفهٔ این ترکیب هنوز ثبت نشده است.');
  return { device, mode: body.mode, players, rate: rate.price };
}

function validatePayment(payment) {
  if (!Object.hasOwn(payments, payment)) reject(400, 'روش پرداخت را انتخاب کنید.');
}

function charge(rate, minutes) {
  return Math.round(rate * minutes / 60);
}

const playItems = id => all('SELECT product_id, name, unit_price, quantity FROM play_items WHERE play_id = ? ORDER BY product_id', id);
const buffetTotal = items => items.reduce((total, item) => total + item.unit_price * item.quantity, 0);
const playPhases = id => all(`SELECT mode,players,hourly_rate,started_at,ended_at,minutes,game_total
  FROM play_phases WHERE play_id=? ORDER BY id`, id);
const playPayments = id => all(`SELECT pay.id,pay.method,pay.kind,pay.amount,pay.paid_at,u.name AS staff_name
  FROM play_payments pay JOIN users u ON u.id=pay.recorded_by WHERE pay.play_id=? ORDER BY pay.id`, id);

function insertPayment(playId, method, kind, amount, time, userId, requestKey = null) {
  const result = run(`INSERT INTO play_payments(play_id,method,kind,amount,paid_at,recorded_by,request_key)
    VALUES (?,?,?,?,?,?,?)`, playId, method, kind, amount, time, userId, requestKey);
  return result.lastInsertRowid;
}

function openPhase(play, endedAt, startedAt) {
  const minutes = Math.max(1, Math.ceil((endedAt - startedAt) / minute));
  const { mode, players, hourly_rate } = play;
  return { mode, players, hourly_rate, started_at: startedAt, ended_at: endedAt, minutes, game_total: charge(hourly_rate, minutes) };
}

function calculate(play, endedAt) {
  const phases = playPhases(play.id);
  const startedAt = phases.at(-1)?.ended_at ?? play.started_at;
  phases.push(openPhase(play, endedAt, startedAt));
  const minutes = phases.reduce((total, phase) => total + phase.minutes, 0);
  const game = phases.reduce((total, phase) => total + phase.game_total, 0);
  const items = playItems(play.id);
  const buffet = buffetTotal(items);
  const payments = playPayments(play.id);
  const paid = payments.reduce((total, payment) => total + payment.amount, 0);
  const total = game + buffet;
  return { endedAt, revision: play.revision, currency: play.currency, minutes, game, buffet, total, paid, balance: total - paid, phases, items, payments };
}

function getPlay(id) {
  const row = get(`SELECT p.*, d.type, d.number, staff.name AS staff_name FROM plays p
    JOIN devices d ON d.id=p.device_id LEFT JOIN users staff ON staff.id=p.settled_by WHERE p.id=?`, id);
  if (!row) reject(404, 'بازی پیدا نشد.');
  return row;
}

function activePlay(id) {
  const play = getPlay(id);
  if (play.status !== 'active') reject(409, 'این بازی دیگر فعال نیست.');
  return play;
}

function receipt(id) {
  const play = getPlay(id);
  if (play.status !== 'paid') reject(404, 'رسید پرداخت پیدا نشد.');
  return { ...play, ...calculate(play, play.ended_at), total: play.game_total + play.buffet_total };
}

const availableRates = currency => all("SELECT type,mode,players,price FROM rates WHERE currency=? AND (type<>'pc' OR players=1)", currency);
const availableProducts = currency => all('SELECT id,name,price FROM products WHERE currency=? AND enabled=1 ORDER BY id', currency);
const deviceOrder = "CASE d.type WHEN 'ps5' THEN 0 WHEN 'ps4' THEN 1 ELSE 2 END, d.number";

function dashboard() {
  const now = Date.now();
  const currency = shopCurrency();
  return {
    now, shop: shopName(), currency,
    devices: all(`SELECT d.id,d.type,d.number, p.id AS play_id, p.started_at, p.mode, p.players, p.hourly_rate,
      r.id AS reservation_id,r.name AS reservation_name,r.starts_at AS reserved_start,r.ends_at AS reserved_end,
      CASE WHEN r.starts_at<=? THEN 1 ELSE 0 END AS reserved_now
      FROM devices d LEFT JOIN plays p ON p.device_id=d.id AND p.status='active'
      LEFT JOIN reservations r ON r.id=(
        SELECT next.id FROM reservations next
        WHERE next.device_id=d.id AND next.status='booked' AND next.ends_at>? ORDER BY next.starts_at,next.id LIMIT 1
      ) WHERE d.removed=0 ORDER BY ${deviceOrder}`, now, now),
    rates: availableRates(currency),
    products: availableProducts(currency)
  };
}

function contact(body) {
  const name = cleanText(body.name, 'نام مشتری');
  const phone = typeof body.phone === 'string'
    ? body.phone.replace(/[۰-۹٠-٩]/g, digit => String('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(digit) % 10)).replace(/[\s()-]/g, '')
    : '';
  if (!/^\+?[0-9]{3,20}$/.test(phone)) reject(400, 'شماره تماس باید معتبر باشد.');
  return { name, phone };
}

function visits(date) {
  const now = Date.now();
  const from = dateStart(date || tehranDate(now));
  const to = from + DAY_MS;
  const queue = all(`SELECT id,name,phone,device_type,arrived_at FROM waiting_list WHERE status='waiting' ORDER BY id`);
  const reservations = all(`SELECT r.id,r.name,r.phone,r.device_id,r.starts_at,r.ends_at,r.status,r.play_id,d.type,d.number,
    CASE WHEN r.status='booked' AND r.ends_at<=? THEN 'expired'
      WHEN r.status='booked' AND r.starts_at<=? THEN 'ready' ELSE r.status END AS display_status,
    EXISTS(SELECT 1 FROM plays p WHERE p.device_id=r.device_id AND p.status='active') AS device_busy
    FROM reservations r JOIN devices d ON d.id=r.device_id WHERE r.starts_at<? AND r.ends_at>?
    ORDER BY r.starts_at,${deviceOrder},r.id`, now, now, to, from);
  return { now, queue, reservations };
}

function addToQueue(body) {
  const { name, phone } = contact(body);
  const type = body.type;
  if (typeof type !== 'string' || !Object.hasOwn(deviceTypes, type)) reject(400, 'نوع دستگاه را انتخاب کنید.');
  const result = run('INSERT INTO waiting_list(name,phone,device_type,arrived_at) VALUES (?,?,?,?)', name, phone, type, Date.now());
  return { id: result.lastInsertRowid };
}

function resolveQueue(id, status) {
  const result = run("UPDATE waiting_list SET status=? WHERE id=? AND status='waiting'", status, id);
  if (!result.changes) reject(409, 'این نوبت دیگر در صف انتظار نیست.');
  return { ok: true };
}

function reserveDevice(body) {
  const { name, phone } = contact(body);
  const deviceId = integer(body.deviceId, 1, Number.MAX_SAFE_INTEGER, 'دستگاه را انتخاب کنید.');
  if (!get('SELECT id FROM devices WHERE id=? AND removed=0', deviceId)) reject(404, 'دستگاه پیدا نشد.');
  const now = Date.now();
  const startsAt = integer(body.startsAt, now, Date.UTC(9999, 0, 1), 'زمان شروع رزرو باید در آینده باشد.');
  const duration = integer(body.minutes, 1, 1440, 'مدت رزرو باید بین ۱ تا ۱۴۴۰ دقیقه باشد.');
  const endsAt = startsAt + duration * minute;
  if (get(`SELECT id FROM reservations WHERE device_id=? AND status IN ('booked','started') AND starts_at<? AND ends_at>?`,
    deviceId, endsAt, startsAt)) reject(409, 'این دستگاه در بازهٔ انتخابی رزرو دارد.');
  const result = run(`INSERT INTO reservations(device_id,name,phone,starts_at,ends_at) VALUES (?,?,?,?,?)`,
    deviceId, name, phone, startsAt, endsAt);
  return { id: result.lastInsertRowid, date: tehranDate(startsAt) };
}

function cancelReservation(id) {
  const result = run("UPDATE reservations SET status='cancelled' WHERE id=? AND status='booked'", id);
  if (!result.changes) reject(409, 'این رزرو قابل لغو نیست.');
  return { ok: true };
}

function addDevice(body) {
  const type = body.type;
  if (!Object.hasOwn(deviceTypes, type)) reject(400, 'نوع دستگاه را انتخاب کنید.');
  const number = integer(body.number, 1, 9999, 'شمارهٔ دستگاه باید عددی از ۱ تا ۹۹۹۹ باشد.');
  const device = get(`INSERT INTO devices(type,number) VALUES (?,?)
    ON CONFLICT(type,number) DO UPDATE SET removed=0 WHERE devices.removed=1
    RETURNING id,type,number`, type, number);
  if (!device) reject(409, 'این شماره برای همین نوع دستگاه قبلاً ثبت شده است.');
  return device;
}

function removeDevice(id) {
  const device = get('SELECT removed FROM devices WHERE id=?', id);
  if (!device) reject(404, 'دستگاه پیدا نشد.');
  if (device.removed) return { ok: true };
  if (get("SELECT id FROM plays WHERE device_id=? AND status='active'", id)) {
    reject(409, 'برای حذف دستگاه، ابتدا بازی فعال آن را ببندید.');
  }
  if (get("SELECT id FROM reservations WHERE device_id=? AND status='booked' AND ends_at>?", id, Date.now())) {
    reject(409, 'برای حذف دستگاه، ابتدا رزروهای فعال و آیندهٔ آن را لغو کنید.');
  }
  run('UPDATE devices SET removed=1 WHERE id=?', id);
  return { ok: true };
}

function changePassword(res, body, owner) {
  if (!verifyPassword(body.currentPassword, owner.password)) reject(400, 'رمز فعلی درست نیست.');
  if (body.password === body.currentPassword) reject(400, 'رمز جدید باید با رمز فعلی فرق داشته باشد.');
  const hash = passwordHash(body.password);
  return transaction(() => {
    run('UPDATE users SET password=? WHERE id=?', hash, owner.id);
    run('DELETE FROM auth_sessions WHERE user_id=?', owner.id);
    return signIn(res, owner);
  });
}

function startPlay(body, user) {
  const currency = requireCurrentCurrency(body);
  const { device, mode, players, rate } = validatePlay(body, currency);
  if (body.hourlyRate !== rate) reject(409, 'تعرفه تغییر کرده است. فرم را دوباره باز کنید.');
  if (get("SELECT id FROM plays WHERE device_id = ? AND status = 'active'", device.id)) {
    reject(409, 'روی این دستگاه بازی دیگری فعال است.');
  }
  const now = Date.now();
  const reservation = get(`SELECT id FROM reservations
    WHERE device_id=? AND status='booked' AND starts_at<=? AND ends_at>?`, device.id, now, now);
  if (reservation && reservation.id !== body.reservationId) reject(409, 'این دستگاه اکنون رزرو است. بازی را از طریق همان رزرو شروع کنید.');
  if (body.reservationId != null && !reservation) reject(409, 'این رزرو برای این دستگاه در حال حاضر آمادهٔ شروع نیست.');
  const { lastInsertRowid: id } = run(`INSERT INTO plays(device_id,mode,players,hourly_rate,started_at,started_by,status,source,currency)
    VALUES (?,?,?,?,?,?,'active','timer',?)`, device.id, mode, players, rate, now, user.id, currency);
  if (reservation) run("UPDATE reservations SET status='started',play_id=? WHERE id=?", id, reservation.id);
  return { id };
}

function updateItem(id, body) {
  const play = activePlay(id);
  const productId = integer(body.productId, 1, Number.MAX_SAFE_INTEGER, 'قلم بوفه معتبر نیست.');
  if (body.change !== 1 && body.change !== -1) reject(400, 'تغییر تعداد معتبر نیست.');
  const existing = get('SELECT quantity FROM play_items WHERE play_id = ? AND product_id = ?', id, productId);
  const quantity = (existing?.quantity || 0) + body.change;
  if (quantity > 999) reject(400, 'حداکثر تعداد هر قلم ۹۹۹ است.');
  if (quantity <= 0) {
    run('DELETE FROM play_items WHERE play_id=? AND product_id=?', id, productId);
  } else if (existing) {
    run('UPDATE play_items SET quantity=? WHERE play_id=? AND product_id=?', quantity, id, productId);
  } else {
    const product = get('SELECT * FROM products WHERE id=? AND currency=? AND enabled=1', productId, play.currency);
    if (!product) reject(409, 'این قلم بوفه غیرفعال است.');
    run('INSERT INTO play_items VALUES (?, ?, ?, ?, ?)', id, productId, product.name, product.price, 1);
  }
  if (body.change < 0 && calculate(play, Date.now()).balance < 0) {
    reject(409, 'با حذف این قلم، مبلغ فاکتور از مبلغ پرداخت‌شده کمتر می‌شود.');
  }
  run('UPDATE plays SET revision=revision+1 WHERE id=?', id);
  return calculate({ ...play, revision: play.revision + 1 }, Date.now());
}

function checkRevision(play, body) {
  if (body.revision !== play.revision) reject(409, 'جزئیات بازی تغییر کرده است. فرم را دوباره باز کنید.');
}

function switchPlay(id, body) {
  const play = activePlay(id);
  checkRevision(play, body);
  const { mode, players, rate } = validatePlay({ ...body, deviceId: play.device_id }, play.currency);
  if (mode === play.mode && players === play.players) reject(400, 'حالت بازی یا تعداد دسته را تغییر دهید.');
  if (body.hourlyRate !== rate) reject(409, 'تعرفه تغییر کرده است. فرم را دوباره باز کنید.');
  const now = Date.now();
  const start = playPhases(id).at(-1)?.ended_at ?? play.started_at;
  const previous = openPhase(play, now, start);
  run(`INSERT INTO play_phases(play_id,mode,players,hourly_rate,started_at,ended_at,minutes,game_total)
    VALUES (?,?,?,?,?,?,?,?)`, id, previous.mode, previous.players, previous.hourly_rate,
    previous.started_at, previous.ended_at, previous.minutes, previous.game_total);
  run('UPDATE plays SET mode=?,players=?,hourly_rate=?,revision=revision+1 WHERE id=?', mode, players, rate, id);
  return { id };
}

function recordPartial(id, body, user) {
  const amount = integer(body.amount, 1, Number.MAX_SAFE_INTEGER, 'مبلغ پرداخت باید عددی بزرگ‌تر از صفر باشد.');
  validatePayment(body.payment);
  if (typeof body.key !== 'string' || !/^[a-f0-9-]{36}$/.test(body.key)) reject(400, 'شناسهٔ پرداخت معتبر نیست.');
  const previous = get('SELECT id,method,amount FROM play_payments WHERE play_id=? AND request_key=?', id, body.key);
  if (previous) {
    if (previous.amount !== amount || previous.method !== body.payment) reject(409, 'این شناسه قبلاً برای پرداخت دیگری ثبت شده است.');
    return { id: previous.id };
  }
  const play = activePlay(id);
  checkRevision(play, body);
  const now = Date.now();
  if (amount > calculate(play, now).balance) reject(400, 'مبلغ پرداخت بیشتر از ماندهٔ حساب است.');
  const paymentId = insertPayment(id, body.payment, 'partial', amount, now, user.id, body.key);
  run('UPDATE plays SET revision=revision+1 WHERE id=?', id);
  return { id: paymentId };
}

function settle(id, body, user) {
  const play = getPlay(id);
  if (play.status === 'paid' && (user.role === 'owner' || user.id === play.settled_by)) return receipt(id);
  if (play.status !== 'active') reject(409, 'این بازی دیگر فعال نیست.');
  checkRevision(play, body);
  const now = Date.now();
  const lastChange = playPhases(id).at(-1)?.ended_at ?? play.started_at;
  const lastPayment = get('SELECT MAX(paid_at) AS time FROM play_payments WHERE play_id=?', id).time ?? play.started_at;
  const endedAt = integer(body.endedAt, Math.max(lastChange, lastPayment, now - 5 * minute), now,
    'مهلت پیش‌فاکتور تمام شده است. آن را دوباره باز کنید.');
  const quote = calculate(play, endedAt);
  if (quote.balance < 0) reject(409, 'مبلغ پرداخت بیشتر از ماندهٔ حساب است.');
  const method = quote.balance > 0 ? body.payment : null;
  if (quote.balance > 0) {
    validatePayment(method);
    insertPayment(id, method, 'final', quote.balance, now, user.id);
  }
  run(`UPDATE plays SET status='paid', ended_at=?, minutes=?, game_total=?, buffet_total=?, payment=?, settled_by=? WHERE id=?`,
    endedAt, quote.minutes, quote.game, quote.buffet, method, user.id, id);
  run("UPDATE reservations SET status='finished' WHERE play_id=? AND status='started'", id);
  return receipt(id);
}

function manualItems(input, currency) {
  if (!Array.isArray(input) || input.length > 100) reject(400, 'فهرست اقلام بوفه معتبر نیست.');
  const seen = new Set();
  return input.map(item => {
    const productId = integer(item?.productId, 1, Number.MAX_SAFE_INTEGER, 'قلم بوفه معتبر نیست.');
    const quantity = integer(item?.quantity, 1, 999, 'تعداد قلم بوفه معتبر نیست.');
    if (seen.has(productId)) reject(400, 'هر قلم بوفه را یک بار وارد کنید.');
    seen.add(productId);
    const product = get('SELECT * FROM products WHERE id=? AND currency=? AND enabled=1', productId, currency);
    if (!product) reject(409, 'یکی از اقلام بوفه غیرفعال است.');
    return { product_id: product.id, name: product.name, unit_price: product.price, quantity };
  });
}

function recordManual(body, user) {
  const currency = requireCurrentCurrency(body);
  const { device, mode, players, rate } = validatePlay(body, currency);
  validatePayment(body.payment);
  const now = Date.now();
  const endedAt = integer(body.endedAt, Date.UTC(2000, 0, 1), now, 'زمان پایان باید در گذشته یا همین لحظه باشد.');
  const minutes = integer(body.minutes, 1, 1440, 'مدت بازی باید ۱ تا ۱۴۴۰ دقیقه باشد.');
  const startedAt = endedAt - minutes * minute;
  if (get(`SELECT id FROM plays WHERE device_id=? AND started_at<?
    AND (status='active' OR (status='paid' AND ended_at>?)) LIMIT 1`, device.id, endedAt, startedAt)) {
    reject(409, 'بازهٔ واردشده با بازی دیگری روی همین دستگاه هم‌پوشانی دارد.');
  }
  const items = manualItems(body.items, currency);
  const game = charge(rate, minutes);
  const buffet = buffetTotal(items);
  if (body.expectedTotal !== game + buffet) reject(409, 'مبلغ بازی یا بوفه تغییر کرده است. فرم را دوباره باز کنید.');
  const { lastInsertRowid: id } = run(`INSERT INTO plays(device_id,mode,players,hourly_rate,started_at,ended_at,
    minutes,game_total,buffet_total,payment,started_by,settled_by,status,source,currency)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,'paid','manual',?)`, device.id, mode, players, rate, startedAt, endedAt,
    minutes, game, buffet, body.payment, user.id, user.id, currency);
  for (const item of items) run('INSERT INTO play_items VALUES (?, ?, ?, ?, ?)', id, item.product_id, item.name, item.unit_price, item.quantity);
  insertPayment(id, body.payment, 'final', game + buffet, endedAt, user.id);
  return receipt(id);
}

function storeRates(body) {
  const currency = requireCurrentCurrency(body);
  if (!Array.isArray(body.rates) || body.rates.length !== rateSlotCount) reject(400, 'جدول تعرفه کامل نیست.');
  const seen = new Set();
  for (const row of body.rates) {
    if (!row || !Object.hasOwn(deviceTypes, row.type) || !playModes.includes(row.mode)) reject(400, 'ردیف تعرفه معتبر نیست.');
    const players = integer(row.players, 1, maxPlayers(row.type), 'تعداد دسته یا نفر برای این دستگاه معتبر نیست.');
    const key = `${row.type}:${row.mode}:${players}`;
    if (seen.has(key)) reject(400, 'ردیف تعرفه تکراری است.');
    seen.add(key);
    if (row.price === null) {
      run('DELETE FROM rates WHERE type=? AND mode=? AND players=? AND currency=?', row.type, row.mode, players, currency);
    } else {
      const price = integer(row.price, 0, 1_000_000_000, 'مبلغ تعرفه معتبر نیست.');
      run(`INSERT INTO rates(type,mode,players,price,currency) VALUES (?,?,?,?,?)
        ON CONFLICT(type,mode,players,currency) DO UPDATE SET price=excluded.price`, row.type, row.mode, players, price, currency);
    }
  }
  return { rates: availableRates(currency) };
}

const tehranDate = epoch => tehranLocalIso(epoch).slice(0, 10);

function dateStart(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) reject(400, 'تاریخ باید معتبر باشد.');
  const result = tehranTimestamp(date);
  if (!Number.isFinite(result) || tehranDate(result) !== date || date < '2000-01-01') reject(400, 'تاریخ باید معتبر باشد.');
  return result;
}

function reportFilter(params) {
  const from = dateStart(params.get('from') || tehranDate(Date.now()));
  const until = dateStart(params.get('to') || tehranDate(Date.now())) + DAY_MS;
  if (until <= from || until - from > 366 * DAY_MS) reject(400, 'بازه باید بین یک روز تا ۳۶۶ روز باشد.');
  const currency = validateCurrency(params.get('currency') ?? shopCurrency());
  let filter = ' AND p.currency=?';
  const values = [from, until, currency];
  const type = params.get('type');
  if (type) {
    if (!Object.hasOwn(deviceTypes, type)) reject(400, 'نوع دستگاه معتبر نیست.');
    filter += ' AND d.type=?';
    values.push(type);
  }
  const device = params.get('device');
  if (device) {
    filter += ' AND p.device_id=?';
    values.push(integer(Number(device), 1, Number.MAX_SAFE_INTEGER, 'شماره دستگاه معتبر نیست.'));
  }
  return {
    from, until, currency, values,
    where: `p.status='paid' AND p.ended_at>=? AND p.ended_at<?${filter}`,
    paymentWhere: `pay.paid_at>=? AND pay.paid_at<?${filter}`
  };
}

const playReportFrom = where => `FROM plays p JOIN devices d ON d.id=p.device_id WHERE ${where}`;
const paymentReportFrom = where => `FROM play_payments pay JOIN plays p ON p.id=pay.play_id
  JOIN devices d ON d.id=p.device_id JOIN users u ON u.id=pay.recorded_by WHERE ${where}`;
const paymentReportFields = 'pay.id,pay.play_id,pay.method,pay.kind,pay.amount,pay.paid_at,d.type,d.number,u.name AS staff_name';
const playReportFields = `
  EXISTS (SELECT 1 FROM play_phases phase WHERE phase.play_id=p.id) AS multi_phase,
  (SELECT json_group_array(DISTINCT pay.method) FROM play_payments pay WHERE pay.play_id=p.id) AS payment_methods`;

function report(params) {
  const { from, until, currency, where, paymentWhere, values } = reportFilter(params);
  const joins = playReportFrom(where);
  const paymentJoins = paymentReportFrom(paymentWhere);
  const stats = 'COUNT(*) AS count, COALESCE(SUM(p.minutes),0) AS minutes, COALESCE(SUM(p.game_total),0) AS game, COALESCE(SUM(p.buffet_total),0) AS buffet';
  const totals = get(`SELECT ${stats} ${joins}`, ...values);
  const devices = all(`SELECT d.id,d.type,d.number,${stats} ${joins} GROUP BY d.id ORDER BY ${deviceOrder}`, ...values);
  const methods = all(`SELECT pay.method AS payment, COUNT(*) AS count, SUM(pay.amount) AS total
    ${paymentJoins} GROUP BY pay.method`, ...values);
  const payments = all(`SELECT ${paymentReportFields} ${paymentJoins} ORDER BY pay.paid_at DESC,pay.id DESC LIMIT 200`, ...values);
  const buckets = all(`SELECT strftime('%Y-%m-%d', ended_at / 1000, 'unixepoch', '+${TEHRAN_OFFSET_MINUTES} minutes') AS date,
    SUM(game_total) AS game, SUM(buffet_total) AS buffet, COUNT(*) AS count ${joins} GROUP BY date`, ...values);
  const byDate = new Map(buckets.map(bucket => [bucket.date, bucket]));
  const trend = [];
  for (let time = from; time < until; time += DAY_MS) {
    const date = tehranDate(time);
    trend.push(byDate.get(date) || { date, game: 0, buffet: 0, count: 0 });
  }
  const rows = all(`SELECT p.id,d.type,d.number,p.mode,p.players,p.ended_at,p.minutes,p.game_total,p.buffet_total,
    p.payment,p.source,${playReportFields} ${joins} ORDER BY p.ended_at DESC,p.id DESC LIMIT 200`, ...values)
    .map(row => ({ ...row, payment_methods: JSON.parse(row.payment_methods) }));
  return { currency, totals, devices, methods, payments, trend, rows };
}

const deviceExportLabel = row => `${deviceNames[row.type]} ${row.number}`;
const paymentKindLabel = kind => kind === 'partial' ? 'پرداخت بخشی' : 'تسویه نهایی';
const exportColumns = [
  { title: 'رسید', width: 10, value: row => row.id },
  { title: 'دستگاه', width: 15, value: deviceExportLabel },
  { title: 'حالت بازی', width: 17, value: row => row.multi_phase ? 'چند بخش' : row.mode === 'online' ? 'آنلاین' : 'آفلاین' },
  { title: 'تعداد دسته یا نفر', width: 23, value: row => row.multi_phase ? '' : row.players },
  { title: 'شروع به وقت تهران', width: 28, format: 'date', value: row => tehranWallTime(row.started_at) },
  { title: 'پایان به وقت تهران', width: 28, format: 'date', value: row => tehranWallTime(row.ended_at) },
  { title: 'مدت بازی (دقیقه)', width: 21, value: row => row.minutes },
  { title: 'بازی', width: 17, format: 'amount', value: row => row.game_total },
  { title: 'بوفه', width: 17, format: 'amount', value: row => row.buffet_total },
  { title: 'جمع', width: 18, format: 'amount', value: row => row.game_total + row.buffet_total },
  { title: 'روش پرداخت', width: 26, value: row => {
    const methods = JSON.parse(row.payment_methods);
    return methods.length > 1 ? 'چند روش پرداخت' : payments[methods[0]] ?? 'بدون پرداخت';
  } },
  { title: 'نوع ثبت', width: 15, value: row => row.source === 'timer' ? 'زمان‌سنج' : 'دستی' }
];
const paymentColumns = [
  { title: 'شماره بازی', width: 14, value: row => row.play_id },
  { title: 'دستگاه', width: 15, value: deviceExportLabel },
  { title: 'زمان پرداخت به وقت تهران', width: 32, format: 'date', value: row => tehranWallTime(row.paid_at) },
  { title: 'نوع پرداخت', width: 22, value: row => paymentKindLabel(row.kind) },
  { title: 'روش پرداخت', width: 21, value: row => payments[row.method] },
  { title: 'مبلغ', width: 20, format: 'amount', value: row => row.amount }
];

const exportRows = (connection, where, values) => connection.prepare(`SELECT p.*,d.type,d.number,${playReportFields} ${playReportFrom(where)}
  ORDER BY p.ended_at DESC,p.id DESC`).iterate(...values);

function localizedColumns(columns, language, currency) {
  const unit = currency === DEFAULT_CURRENCY ? translate(language, currencies[currency].label) : currency;
  return columns.map(({ title, value, format, width }) => {
    const label = translate(language, title);
    if (format === 'amount') return {
      width, title: `${label} (${unit})`, format: currencies[currency].digits ? 'decimalAmount' : 'amount',
      value: row => majorAmount(value(row), currency)
    };
    return { width, title: label, format, value: row => {
      const result = value(row);
      return typeof result === 'string' ? translate(language, result) : result;
    } };
  });
}

function csv(res, params, language) {
  const { currency, where, values } = reportFilter(params);
  const columns = localizedColumns(exportColumns, language, currency);
  const encode = columns => columns.map(value => `"${String(value).replaceAll('"', '""')}"`).join(',');
  res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="game-net-report.csv"' });
  res.write(`\uFEFF${encode(columns.map(column => column.title))}\r\n`);
  for (const row of exportRows(db, where, values)) {
    const cells = columns.map(column => column.format === 'date' ? exportTimestamp(column.value(row), language) : column.value(row));
    res.write(`${encode(cells)}\r\n`);
  }
  res.end();
}

async function xlsx(res, params, language) {
  const { currency, where, paymentWhere, values } = reportFilter(params);
  const snapshot = new DatabaseSync(dbPath, { readOnly: true });
  try {
    snapshot.exec('BEGIN');
    const { count } = snapshot.prepare(`SELECT COUNT(*) AS count ${playReportFrom(where)}`).get(...values);
    const cashflow = paymentReportFrom(paymentWhere);
    const { count: paymentCount } = snapshot.prepare(`SELECT COUNT(*) AS count ${cashflow}`).get(...values);
    if (Math.max(count, paymentCount) >= 1_048_576) reject(400, 'تعداد ردیف‌ها بیشتر از ظرفیت Excel است. بازهٔ گزارش را کوتاه‌تر کنید.');
    await sendWorkbook(res, [
      { name: 'گزارش بازی‌ها', columns: localizedColumns(exportColumns, language, currency), count,
        rows: exportRows(snapshot, where, values) },
      { name: 'دریافت‌ها', columns: localizedColumns(paymentColumns, language, currency), count: paymentCount,
        rows: snapshot.prepare(`SELECT ${paymentReportFields} ${cashflow} ORDER BY pay.paid_at DESC,pay.id DESC`).iterate(...values) }
    ], language);
  } finally {
    snapshot.close();
  }
}

function json(res, value, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(value));
}

async function readJson(req) {
  const origin = req.headers.origin;
  if ((origin && origin !== `http://${req.headers.host}`) || req.headers['sec-fetch-site'] === 'cross-site') {
    reject(403, 'مبدأ درخواست معتبر نیست.');
  }
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') reject(415, 'قالب درخواست معتبر نیست.');
  let bytes = 0;
  const chunks = [];
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > 64 * 1024) reject(413, 'درخواست بیش از حد بزرگ است.');
    chunks.push(chunk);
  }
  try {
    const result = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!result || Array.isArray(result) || typeof result !== 'object') throw new Error('Expected object');
    return result;
  } catch {
    reject(400, 'محتوای درخواست معتبر نیست.');
  }
}

async function handleApi(req, res, url, language) {
  const { pathname, searchParams } = url;
  const method = req.method;
  const body = ['POST', 'PUT', 'DELETE'].includes(method) ? await readJson(req) : null;
  const current = currentUser(req);
  const route = `${method} ${pathname}`;
  if (route === 'GET /api/me') return {
    user: current && publicUser(current), setup: !get('SELECT id FROM users LIMIT 1'), shop: shopName(), currency: shopCurrency()
  };
  if (route === 'POST /api/setup') {
    const owner = transaction(() => {
      if (get('SELECT id FROM users LIMIT 1')) reject(409, 'حساب مالک قبلاً ساخته شده است.');
      const user = createUser(body, 'owner');
      run("INSERT INTO settings VALUES ('shop', ?)", cleanText(body.shop, 'نام گیم‌نت'));
      saveCurrency(body.currency ?? DEFAULT_CURRENCY);
      return user;
    });
    return signIn(res, owner);
  }
  if (route === 'POST /api/login') return login(res, body);
  if (route === 'POST /api/logout') {
    const token = authToken(req);
    if (token) run('DELETE FROM auth_sessions WHERE token=?', tokenHash(token));
    res.setHeader('Set-Cookie', 'gamenet_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
    return { ok: true };
  }
  if (!current) reject(401, 'برای ادامه وارد حساب کاربری شوید.');
  if (route === 'GET /api/dashboard') return dashboard();
  if (route === 'GET /api/visits') return visits(searchParams.get('date'));
  if (route === 'POST /api/queue') return addToQueue(body);
  if (route === 'POST /api/reservations') return transaction(() => reserveDevice(body));
  const visitAction = /^\/api\/(queue|reservations)\/(\d+)\/(serve|cancel)$/.exec(pathname);
  if (method === 'POST' && visitAction) {
    const [, resource, entry, action] = visitAction;
    const id = integer(Number(entry), 1, Number.MAX_SAFE_INTEGER, 'شمارهٔ نوبت یا رزرو معتبر نیست.');
    if (resource === 'queue') return resolveQueue(id, action === 'serve' ? 'served' : 'cancelled');
    if (action === 'cancel') return cancelReservation(id);
  }
  if (route === 'POST /api/plays') return transaction(() => startPlay(body, current));
  if (route === 'POST /api/manual') return transaction(() => recordManual(body, current));

  const match = /^\/api\/plays\/(\d+)(?:\/(items|quote|checkout|cancel|receipt|switch|payments))?$/.exec(pathname);
  if (match) {
    const id = integer(Number(match[1]), 1, Number.MAX_SAFE_INTEGER, 'شماره بازی معتبر نیست.');
    const action = match[2];
    if (method === 'GET' && !action) {
      const play = activePlay(id);
      return { ...play, billing: calculate(play, Date.now()), items: playItems(id),
        products: availableProducts(play.currency), rates: availableRates(play.currency) };
    }
    if (method === 'GET' && action === 'quote') return calculate(activePlay(id), Date.now());
    if (method === 'POST' && action === 'items') return transaction(() => updateItem(id, body));
    if (method === 'POST' && action === 'switch') return transaction(() => switchPlay(id, body));
    if (method === 'POST' && action === 'payments') return transaction(() => recordPartial(id, body, current));
    if (method === 'POST' && action === 'checkout') return transaction(() => settle(id, body, current));
    if (method === 'GET' && action === 'receipt') {
      const result = receipt(id);
      if (current.role !== 'owner' && current.id !== result.settled_by) reject(403, 'دسترسی به این رسید مجاز نیست.');
      return result;
    }
    if (method === 'POST' && action === 'cancel') {
      return transaction(() => {
        activePlay(id);
        if (playPayments(id).length) reject(409, 'این بازی پرداخت ثبت‌شده دارد و قابل لغو نیست.');
        if (playItems(id).length) reject(409, 'برای لغو، ابتدا اقلام بوفه را از سفارش بردارید.');
        run("UPDATE plays SET status='cancelled' WHERE id=?", id);
        run("UPDATE reservations SET status='booked',play_id=NULL WHERE play_id=? AND status='started'", id);
        return { ok: true };
      });
    }
  }

  if (current.role !== 'owner') reject(403, 'این بخش در دسترس مالک گیم‌نت است.');
  if (route === 'GET /api/reports') return report(searchParams);
  if (route === 'GET /api/reports/stations') return {
    now: Date.now(), currency: shopCurrency(),
    devices: all(`SELECT d.id,d.type,d.number,d.removed FROM devices d ORDER BY ${deviceOrder}`)
  };
  if (route === 'GET /api/reports.xlsx') return xlsx(res, searchParams, language);
  if (route === 'GET /api/reports.csv') return csv(res, searchParams, language);
  if (route === 'GET /api/settings') {
    const currency = shopCurrency();
    return {
      shop: shopName(), currency, rates: availableRates(currency),
      products: all('SELECT id,name,price,enabled FROM products WHERE currency=? ORDER BY id', currency),
      devices: all(`SELECT d.id,d.type,d.number FROM devices d WHERE d.removed=0 ORDER BY ${deviceOrder}`),
      staff: all("SELECT id,username,name,enabled FROM users WHERE role='staff' ORDER BY id")
    };
  }
  if (route === 'PUT /api/settings/currency') return transaction(() => {
    requireCurrentCurrency({ currency: body.previous });
    saveCurrency(body.currency);
    return { currency: shopCurrency() };
  });
  if (route === 'POST /api/settings/devices') return addDevice(body);
  const removal = method === 'DELETE' && /^\/api\/settings\/devices\/(\d+)$/.exec(pathname);
  if (removal) {
    const id = integer(Number(removal[1]), 1, Number.MAX_SAFE_INTEGER, 'شماره دستگاه معتبر نیست.');
    return transaction(() => removeDevice(id));
  }
  if (route === 'PUT /api/settings/password') return changePassword(res, body, current);
  if (route === 'PUT /api/settings/shop') {
    const value = cleanText(body.shop, 'نام گیم‌نت');
    run("UPDATE settings SET value=? WHERE key='shop'", value);
    return { shop: value };
  }
  if (route === 'PUT /api/settings/rates') return transaction(() => storeRates(body));
  if (route === 'POST /api/settings/products' || (method === 'PUT' && /^\/api\/settings\/products\/\d+$/.test(pathname))) {
    return transaction(() => {
      const currency = requireCurrentCurrency(body);
      const name = cleanText(body.name, 'نام کالا');
      const price = integer(body.price, 0, 1_000_000_000, 'مبلغ کالا معتبر نیست.');
      if (method === 'POST') return { id: run('INSERT INTO products(name,price,currency) VALUES (?,?,?)', name, price, currency).lastInsertRowid };
      if (typeof body.enabled !== 'boolean') reject(400, 'وضعیت کالا معتبر نیست.');
      if (!run('UPDATE products SET name=?,price=?,enabled=? WHERE id=? AND currency=?',
        name, price, Number(body.enabled), Number(pathname.split('/').at(-1)), currency).changes) reject(404, 'قلم بوفه پیدا نشد.');
      return { ok: true };
    });
  }
  if (route === 'POST /api/settings/staff') return transaction(() => createUser(body, 'staff'));
  if (method === 'PUT' && /^\/api\/settings\/staff\/\d+$/.test(pathname)) {
    const id = Number(pathname.split('/').at(-1));
    if (typeof body.enabled !== 'boolean' && !body.password) reject(400, 'تغییری برای ذخیره وجود ندارد.');
    return transaction(() => {
      const staff = get("SELECT id,enabled,password FROM users WHERE id=? AND role='staff'", id);
      if (!staff) reject(404, 'کارمند پیدا نشد.');
      const enabled = typeof body.enabled === 'boolean' ? Number(body.enabled) : staff.enabled;
      run('UPDATE users SET enabled=?,password=? WHERE id=?', enabled, body.password ? passwordHash(body.password) : staff.password, id);
      if (!enabled || body.password) run('DELETE FROM auth_sessions WHERE user_id=?', id);
      return { ok: true };
    });
  }
  reject(404, 'مسیر پیدا نشد.');
}

const staticFiles = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/languages.mjs', ['languages.mjs', 'text/javascript; charset=utf-8']],
  ['/calendar.mjs', ['calendar.mjs', 'text/javascript; charset=utf-8']],
  ['/currency.mjs', ['currency.mjs', 'text/javascript; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']]
]);

const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  let language = languageCode(req.headers['x-game-net-language']);
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/health' && req.method === 'GET') return json(res, { status: 'ok' });
    if (url.pathname.startsWith('/api/')) {
      if (url.searchParams.has('lang')) language = languageCode(url.searchParams.get('lang'));
      res.setHeader('Content-Language', language);
      const result = await handleApi(req, res, url, language);
      if (!res.headersSent) json(res, result);
      return;
    }
    const file = staticFiles.get(url.pathname);
    if (!file || !['GET', 'HEAD'].includes(req.method)) reject(404, 'صفحه پیدا نشد.');
    let bytes;
    try { bytes = readFileSync(new URL(`./public/${file[0]}`, import.meta.url)); }
    catch (error) { if (error.code === 'ENOENT') reject(404, 'فایل پیدا نشد.'); throw error; }
    res.writeHead(200, { 'Content-Type': file[1] });
    res.end(req.method === 'HEAD' ? undefined : bytes);
  } catch (error) {
    if (!error.status) console.error(error);
    if (res.headersSent) res.end();
    else json(res, { error: translate(language, error.status ? error.message : 'خطایی رخ داد. دوباره تلاش کنید.') }, error.status || 500);
  }
});

const port = Number(process.env.PORT ?? 3080);
const host = process.env.HOST || '127.0.0.1';
server.listen(port, host, () => console.log(`Game Net is listening on http://${host}:${server.address().port}`));
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => db.close()));
}
