# Furvana
All in one pet app

## Waitlist database

The waitlist endpoint uses the Cloudflare D1 database bound as `DB`. Apply the files in `migrations/` in number order, before deploying code that depends on them:

- `0000` creates the `waitlist` table. It does nothing if the table already exists.
- `0001` adds the `interest` column. **Signups fail without it.** Run it once only.
- `0002` creates the table used to limit repeated submissions. Signups still work without it, but are not rate limited.

## Tests

`node --test tests/*.mjs` (Node 22.13 or later, no install needed)
