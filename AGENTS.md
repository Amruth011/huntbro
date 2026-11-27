# Architecture rules
- The product walkthrough uses a shared dialog provider, CDN asset pointers for its static sample-data MP4/poster, and native playback with chapter seeking; validate the complete MP4 before uploading to prevent truncated releases without adding database or auth dependencies.
- Interview question tags and mastery share the existing vault JSON; reconcile them by question text on edits, use explicit idempotent ratings across vault/flashcard/timed practice, keep sample ratings session-only, and isolate cheat sheets with print-only CSS without new services.
- Calendar exports use browser-safe RFC 5545 helpers and Google Calendar template links; existing timeline timestamps are timed events and date-only vault entries stay all-day.
- Optional Hunter badges are self-reported posting-time snapshots encoded in a versioned community content envelope; decode legacy plain text and never expose private job rows or claim employment verification.
- Feed upvotes reuse the existing relatable reaction so existing engagement is preserved without schema changes; other reactions remain in a picker.
- Offer comparisons use shared browser-safe modals and calculation helpers; job-specific drafts are isolated from general drafts, and recorded CTC is never treated as confirmed base pay.
- Keep persisted appearance preferences and the pre-paint initialization script in `src/lib/theme.ts` so reloads and interactive controls agree.
- Apply optional screen warmth through a pointer-inert global CSS overlay so portals receive the same tint without changing base theme tokens.- App data lives on the user device via `src/lib/local-db.ts` (a Supabase-compatible shim over localStorage + IndexedDB) so the app runs with no paid database; pages import `supabase` from there, not from the generated client.

- Feed bookmarks sync via auth user metadata (`saved_feed_posts`) merged with localStorage, avoiding new tables on the free backend.
- Job workflow shortcuts pass only application IDs in route search; read private job/resume context through the existing authenticated client and keep interview links in vault JSON so notes reopen without a new schema or service.
- Job outreach reads only the authenticated application's ID and saves editable, unsent contact drafts with application links in existing notes; no new schema or sending service is required.
- Interview sharing uses an explicit selection and privacy-review dialog before the existing anonymous composer handoff; exclude private notes and links, and never claim contact redaction guarantees anonymity.
- Public playground samples are browser-safe literals and never read or overwrite account data or offer draft storage, keeping visitor experiments separate from real work.
- Enhance the existing weekly goal rather than duplicating it; label UTC boundaries and recorded-stage insights, and preserve a streak during an unfinished current week.
- The dashboard has one Action Center (follow-ups, interviews, open offers, daily routine) above the job list; routine steps are marked only by real actions, and stats cards sit below the pipeline so applications stay near the top.
- Outreach is one hub across /outreach, /cold and /templates with a shared tab header and a sidebar entry active on all three, keeping existing URLs working.
- Resume text is read from PDF/TXT files in the browser with on-demand pdf.js and saved to `content_text`, so keyword matching needs no paste and no server work.
