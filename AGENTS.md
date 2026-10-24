# Architecture rules
- Keep persisted appearance preferences and the pre-paint initialization script in `src/lib/theme.ts` so reloads and interactive controls agree.
- Apply optional screen warmth through a pointer-inert global CSS overlay so portals receive the same tint without changing base theme tokens.- App data lives on the user device via `src/lib/local-db.ts` (a Supabase-compatible shim over localStorage + IndexedDB) so the app runs with no paid database; pages import `supabase` from there, not from the generated client.
