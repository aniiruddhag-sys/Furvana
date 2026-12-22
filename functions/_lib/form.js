// Shared by the public form endpoints in functions/api.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
// Generous because many mobile users in India can share one IP address.
const RATE_LIMIT_MAX = 20;

export function normalize(value, maxLength) {
  return String(value ?? '').trim().slice(0, maxLength);
}

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=UTF-8',
      'Cache-Control': 'no-store',
    },
  });
}

// Returns { body } or, when the request cannot be used, { error } to send back.
export async function readJson(request) {
  try {
    const contentType = request.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('application/json')) {
      return { error: json({ message: 'Request must be sent as JSON.' }, 415) };
    }
    return { body: await request.json() };
  } catch {
    return { error: json({ message: 'Invalid request body.' }, 400) };
  }
}

export function checkNameAndEmail(fieldErrors, fullName, email) {
  if (!fullName) {
    fieldErrors.full_name = 'Please enter your name.';
  } else if (fullName.length < 2) {
    fieldErrors.full_name = 'Please enter your full name.';
  }

  if (!email) {
    fieldErrors.email = 'Please enter your email address.';
  } else if (!EMAIL_PATTERN.test(email)) {
    fieldErrors.email = 'Please enter a valid email address.';
  }
}

// Each form has its own count, kept in the waitlist_rate_limit table.
export async function isRateLimited(db, request, formName) {
  const ip = request.headers.get('cf-connecting-ip');
  if (!ip) return false;

  try {
    const windowStart = Math.floor(Date.now() / RATE_LIMIT_WINDOW_MS) * RATE_LIMIT_WINDOW_MS;
    const ipHash = await sha256(`${formName}:${windowStart}:${ip}`);

    await db
      .prepare('DELETE FROM waitlist_rate_limit WHERE window_start < ?')
      .bind(windowStart)
      .run();

    const row = await db
      .prepare(`
        INSERT INTO waitlist_rate_limit (ip_hash, window_start) VALUES (?, ?)
        ON CONFLICT (ip_hash, window_start) DO UPDATE SET attempts = attempts + 1
        RETURNING attempts
      `)
      .bind(ipHash, windowStart)
      .first();

    return row.attempts > RATE_LIMIT_MAX;
  } catch (error) {
    // A limiter problem should never block a genuine submission.
    console.error('Form rate limit unavailable:', error instanceof Error ? error.message : error);
    return false;
  }
}

export function tooManyAttempts() {
  return json({ message: 'Too many attempts. Please try again in a few minutes.' }, 429);
}

async function sha256(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
