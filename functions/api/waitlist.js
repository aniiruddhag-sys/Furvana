import { checkNameAndEmail, isRateLimited, json, normalize, readJson, tooManyAttempts } from '../_lib/form.js';

const PET_TYPES = new Set(['', 'Dog', 'Cat', 'Both', 'Other']);
const INTERESTS = new Set(['', 'profiles', 'shopping', 'services', 'insurance', 'all']);

export async function onRequestPost({ request, env }) {
  if (!env?.DB) {
    return json({ message: 'Waitlist service is not configured.' }, 500);
  }

  const { body, error: requestError } = await readJson(request);
  if (requestError) return requestError;

  const full_name = normalize(body?.full_name, 100);
  const email = normalize(body?.email, 254).toLowerCase();
  const phone = normalize(body?.phone, 30);
  const city = normalize(body?.city, 100);
  const pet_type = normalize(body?.pet_type, 20);
  const interest = normalize(body?.interest, 20);

  // Honeypot: genuine users should never fill this hidden field.
  if (normalize(body?.website, 200)) {
    return json({ success: true }, 200);
  }

  const fieldErrors = {};
  checkNameAndEmail(fieldErrors, full_name, email);
  if (!PET_TYPES.has(pet_type)) {
    fieldErrors.pet_type = 'Please select a valid pet type.';
  }
  if (!INTERESTS.has(interest)) {
    fieldErrors.interest = 'Please select a valid area of interest.';
  }
  if (Object.keys(fieldErrors).length > 0) {
    return json({ message: 'Please check your details.', fieldErrors }, 400);
  }

  if (await isRateLimited(env.DB, request, 'waitlist')) return tooManyAttempts();

  try {
    const existing = await env.DB
      .prepare('SELECT id FROM waitlist WHERE email = ? LIMIT 1')
      .bind(email)
      .first();

    if (existing) {
      return json({ success: true, alreadyJoined: true }, 409);
    }

    await env.DB
      .prepare(`
        INSERT INTO waitlist (full_name, email, phone, city, pet_type, interest)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .bind(full_name, email, phone || null, city || null, pet_type || null, interest || null)
      .run();

    return json({ success: true }, 201);
  } catch (error) {
    // The UNIQUE constraint protects against duplicate emails even if two requests race.
    const message = error instanceof Error ? error.message : '';
    if (/UNIQUE constraint failed: waitlist\.email/i.test(message)) {
      return json({ success: true, alreadyJoined: true }, 409);
    }

    console.error('Waitlist signup failed:', message);
    return json({ message: 'Something went wrong. Please try again.' }, 500);
  }
}
