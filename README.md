# Furvana
All in one pet app

## Waitlist D1 migration

Before deploying the updated waitlist endpoint, apply `migrations/0001_add_waitlist_interest.sql` to the Cloudflare D1 database bound as `DB`. The migration adds a nullable interest field and leaves existing entries unchanged.
