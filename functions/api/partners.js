import { checkNameAndEmail, isRateLimited, json, normalize, readJson, tooManyAttempts } from '../_lib/form.js';

const SERVICES = new Set(['walking', 'training', 'vet', 'grooming', 'boarding', 'other']);

export async function onRequestPost({ request, env }) {
  if (!env?.DB) {
    return json({ message: 'Partner sign-up is not configured.' }, 500);
  }

  const { body, error: requestError } = await readJson(request);
  if (requestError) return requestError;

  const full_name = normalize(body?.full_name, 100);
  const business_name = normalize(body?.business_name, 150);
  const email = normalize(body?.email, 254).toLowerCase();
  const phone = normalize(body?.phone, 30);
  const city = normalize(body?.city, 100);
  const service = normalize(body?.service, 20);

  // Honeypot: genuine users should never fill this hidden field.
  if (normalize(body?.website, 200)) {
    return json({ success: true }, 200);
  }

  const fieldErrors = {};
  checkNameAndEmail(fieldErrors, full_name, email);
  if (!city) {
    fieldErrors.city = 'Please enter the city you work in.';
  }
  if (!SERVICES.has(service)) {
    fieldErrors.service = 'Please choose the service you offer.';
  }
  if (Object.keys(fieldErrors).length > 0) {
    return json({ message: 'Please check your details.', fieldErrors }, 400);
  }

  if (await isRateLimited(env.DB, request, 'partners')) return tooManyAttempts();

  try {
    await env.DB
      .prepare(`
        INSERT INTO partner_applications (full_name, business_name, email, phone, city, service)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .bind(full_name, business_name || null, email, phone || null, city, service)
      .run();

    return json({ success: true }, 201);
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (/UNIQUE constraint failed: partner_applications\.email/i.test(message)) {
      return json({ success: true, alreadyApplied: true }, 409);
    }

    console.error('Partner application failed:', message);
    return json({ message: 'Something went wrong. Please try again.' }, 500);
  }
}
