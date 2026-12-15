const TOKEN_TTL_MS = 90 * 24 * 60 * 60 * 1000; // 90 days

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function toBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function hashPassword(password, saltHex) {
  const enc = new TextEncoder();
  const keyMat = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: enc.encode(saltHex),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMat,
    256
  );
  return toBase64Url(new Uint8Array(bits));
}

function generateRandomHex(byteLength = 16) {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function signToken(payloadObj, secret) {
  const enc = new TextEncoder();
  const payload = toBase64Url(enc.encode(JSON.stringify(payloadObj)));
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return `${payload}.${toBase64Url(new Uint8Array(sig))}`;
}

async function verifyToken(token, secret) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify']
  );
  const valid = await crypto.subtle.verify('HMAC', key, fromBase64Url(sig), enc.encode(payload));
  if (!valid) return null;
  try {
    const parsed = JSON.parse(new TextDecoder().decode(fromBase64Url(payload)));
    if (!parsed.uid || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Smartly merges local and cloud progress so practicing on PC or phone never loses XP, stars, or badges.
 */
function mergeProgress(a, b) {
  if (!a) return b;
  if (!b) return a;

  const mergedLessons = { ...(a.completedLessons || {}) };
  for (const [id, stats] of Object.entries(b.completedLessons || {})) {
    const prev = mergedLessons[id];
    if (!prev) {
      mergedLessons[id] = stats;
    } else {
      mergedLessons[id] = {
        stars: Math.max(prev.stars || 0, stats.stars || 0),
        bestAccuracy: Math.max(prev.bestAccuracy || 0, stats.bestAccuracy || 0),
        bestCombo: Math.max(prev.bestCombo || 0, stats.bestCombo || 0),
        maxSpeedPct: Math.max(prev.maxSpeedPct || 0, stats.maxSpeedPct || 0),
        playCount: Math.max(prev.playCount || 0, stats.playCount || 0),
      };
    }
  }

  const badges = Array.from(new Set([...(a.unlockedBadges || []), ...(b.unlockedBadges || [])]));

  // Keep the most recent daily missions (or merge progress if same date)
  let dailyDate = a.dailyDate || b.dailyDate;
  let dailyMissions = a.dailyMissions || b.dailyMissions || [];
  if (a.dailyDate && b.dailyDate) {
    if (b.dailyDate > a.dailyDate) {
      dailyDate = b.dailyDate;
      dailyMissions = b.dailyMissions;
    } else if (a.dailyDate === b.dailyDate && Array.isArray(a.dailyMissions) && Array.isArray(b.dailyMissions)) {
      const mapB = new Map(b.dailyMissions.map((m) => [m.id, m]));
      dailyMissions = a.dailyMissions.map((ma) => {
        const mb = mapB.get(ma.id);
        if (!mb) return ma;
        const progress = Math.max(ma.progress || 0, mb.progress || 0);
        return { ...ma, progress, completed: ma.completed || mb.completed || progress >= ma.target };
      });
    }
  }

  const lastPracticeDate =
    (a.lastPracticeDate || '') >= (b.lastPracticeDate || '')
      ? a.lastPracticeDate
      : b.lastPracticeDate;

  return {
    xp: Math.max(a.xp || 0, b.xp || 0),
    streakDays: Math.max(a.streakDays || 1, b.streakDays || 1),
    lastPracticeDate,
    totalNotesHit: Math.max(a.totalNotesHit || 0, b.totalNotesHit || 0),
    totalPracticeSeconds: Math.max(a.totalPracticeSeconds || 0, b.totalPracticeSeconds || 0),
    completedLessons: mergedLessons,
    unlockedBadges: badges,
    dailyMissions,
    dailyDate,
  };
}

function normalizeUsername(raw) {
  return String(raw || '').trim().toLowerCase();
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      const secret = env.AUTH_SECRET || 'fretglow-edge-sync-key-v1';

      try {
        if (url.pathname === '/api/health') {
          return jsonResponse({ ok: true, service: 'fretglow-sync' });
        }

        // POST /api/auth/register
        if (url.pathname === '/api/auth/register' && request.method === 'POST') {
          const body = await request.json();
          const username = normalizeUsername(body.username);
          const password = String(body.password || '');

          if (!username || username.length < 3 || username.length > 32) {
            return jsonResponse({ error: 'ユーザーIDは3〜32文字で入力してください。' }, 400);
          }
          if (password.length < 4 || password.length > 64) {
            return jsonResponse({ error: 'パスワードは4文字以上で入力してください。' }, 400);
          }

          const existing = await env.DB.prepare('SELECT id FROM users WHERE username = ?')
            .bind(username)
            .first();
          if (existing) {
            return jsonResponse({ error: 'このユーザーIDはすでに使われています。ログインをお試しください。' }, 409);
          }

          const uid = crypto.randomUUID();
          const salt = generateRandomHex(16);
          const passwordHash = await hashPassword(password, salt);
          const now = new Date().toISOString();

          await env.DB.prepare(
            'INSERT INTO users (id, username, password_hash, salt, created_at) VALUES (?, ?, ?, ?, ?)'
          )
            .bind(uid, username, passwordHash, salt, now)
            .run();

          const initialProgress = body.localProgress || null;
          if (initialProgress) {
            await env.DB.prepare(
              'INSERT INTO user_progress (user_id, progress_json, updated_at) VALUES (?, ?, ?)'
            )
              .bind(uid, JSON.stringify(initialProgress), now)
              .run();
          }

          const token = await signToken({ uid, username, exp: Date.now() + TOKEN_TTL_MS }, secret);
          return jsonResponse({ token, username, progress: initialProgress, updatedAt: now }, 201);
        }

        // POST /api/auth/login
        if (url.pathname === '/api/auth/login' && request.method === 'POST') {
          const body = await request.json();
          const username = normalizeUsername(body.username);
          const password = String(body.password || '');

          const user = await env.DB.prepare(
            'SELECT id, username, password_hash, salt FROM users WHERE username = ?'
          )
            .bind(username)
            .first();

          if (!user) {
            return jsonResponse({ error: 'ユーザーIDまたはパスワードが正しくありません。' }, 401);
          }

          const checkHash = await hashPassword(password, user.salt);
          if (checkHash !== user.password_hash) {
            return jsonResponse({ error: 'ユーザーIDまたはパスワードが正しくありません。' }, 401);
          }

          const row = await env.DB.prepare(
            'SELECT progress_json, updated_at FROM user_progress WHERE user_id = ?'
          )
            .bind(user.id)
            .first();

          const cloudProgress = row ? JSON.parse(row.progress_json) : null;
          const merged = mergeProgress(cloudProgress, body.localProgress || null);
          const now = new Date().toISOString();

          if (merged) {
            await env.DB.prepare(
              `INSERT INTO user_progress (user_id, progress_json, updated_at)
               VALUES (?, ?, ?)
               ON CONFLICT(user_id) DO UPDATE SET progress_json = excluded.progress_json, updated_at = excluded.updated_at`
            )
              .bind(user.id, JSON.stringify(merged), now)
              .run();
          }

          const token = await signToken(
            { uid: user.id, username: user.username, exp: Date.now() + TOKEN_TTL_MS },
            secret
          );
          return jsonResponse({ token, username: user.username, progress: merged, updatedAt: now });
        }

        // Authenticated progress endpoints
        if (url.pathname === '/api/progress') {
          const authHeader = request.headers.get('Authorization') || '';
          const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
          const session = await verifyToken(token, secret);
          if (!session) {
            return jsonResponse({ error: 'ログインの有効期限が切れました。再度ログインしてください。' }, 401);
          }

          if (request.method === 'GET') {
            const row = await env.DB.prepare(
              'SELECT progress_json, updated_at FROM user_progress WHERE user_id = ?'
            )
              .bind(session.uid)
              .first();
            return jsonResponse({
              username: session.username,
              progress: row ? JSON.parse(row.progress_json) : null,
              updatedAt: row?.updated_at || null,
            });
          }

          if (request.method === 'PUT') {
            const body = await request.json();
            const incoming = body.progress;
            if (!incoming || typeof incoming !== 'object') {
              return jsonResponse({ error: 'Invalid progress payload' }, 400);
            }

            const row = await env.DB.prepare(
              'SELECT progress_json FROM user_progress WHERE user_id = ?'
            )
              .bind(session.uid)
              .first();
            const existing = row ? JSON.parse(row.progress_json) : null;
            const merged = mergeProgress(existing, incoming);
            const now = new Date().toISOString();

            await env.DB.prepare(
              `INSERT INTO user_progress (user_id, progress_json, updated_at)
               VALUES (?, ?, ?)
               ON CONFLICT(user_id) DO UPDATE SET progress_json = excluded.progress_json, updated_at = excluded.updated_at`
            )
              .bind(session.uid, JSON.stringify(merged), now)
              .run();

            return jsonResponse({ progress: merged, updatedAt: now });
          }
        }

        return jsonResponse({ error: 'Not found' }, 404);
      } catch (err) {
        return jsonResponse({ error: 'サーバーエラーが発生しました。', detail: String(err?.message || err) }, 500);
      }
    }

    // Serve static SPA assets
    return env.ASSETS.fetch(request);
  },
};
