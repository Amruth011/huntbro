## What you'll get

1. **"Connect Gmail" button** in Settings/Dashboard. Read-only access to your Gmail.
2. **"Sync inbox" button** (and on app open) fetches new messages since last sync.
3. Each matched email produces a **suggestion**:
   - Timeline entry (email logged, one-tap confirm)
   - Kanban stage move (badge on card: "Move to Interview?" → Accept/Dismiss)
   - Follow-up draft (pre-filled from your templates, ready to copy/send)
4. Nothing changes without your click. Suggest-only, as requested.

## What you need to provide (one-time)

Per-user Gmail OAuth requires your own Google Cloud OAuth client — the platform can't share one across every user's inbox. I'll walk you through:
1. Create project at console.cloud.google.com
2. Enable Gmail API
3. OAuth consent screen (External, add `gmail.readonly` scope)
4. Credentials → OAuth Client ID → Web application
5. Add redirect URI: `https://huntbro.lovable.app/api/public/gmail/callback` (and preview URL)
6. Paste Client ID + Secret → I store them as secrets

Until you paste these, the "Connect Gmail" button will show a setup notice.

## Technical build

**DB (one migration):**
- `gmail_connections` — `user_id`, `email`, `access_token`, `refresh_token`, `expires_at`, `history_id`, `last_sync_at`. RLS: owner-only. Tokens encrypted-at-rest by Postgres; only server fns read them.
- `email_suggestions` — `user_id`, `job_id` (nullable), `gmail_msg_id` (unique), `sender`, `subject`, `snippet`, `received_at`, `detected_kind` (`applied`|`interview`|`rejection`|`offer`|`followup_reply`), `suggested_status`, `suggested_event` (jsonb: kind/title/body), `status` (`pending`|`accepted`|`dismissed`), timestamps.

**Server routes / functions:**
- `GET /api/public/gmail/callback` — exchanges OAuth code, stores tokens (verifies `state` = signed user id).
- `startGmailOAuth` server fn — returns Google consent URL with signed state.
- `syncGmail` server fn (`requireSupabaseAuth`) — refreshes token if needed, calls `users.messages.list` with query `newer_than:30d category:primary -in:sent`, fetches metadata for new IDs, parses, matches, upserts suggestions.
- `resolveSuggestion` server fn — Accept: writes `job_events` row and/or updates `jobs.status`; Dismiss: marks dismissed.
- `draftFollowup` server fn — picks matching template, renders with `{company}/{role}/{name}`, returns text + `mailto:` link.

**Matching rules (deterministic, no AI):**
- Sender domain matches `jobs.company` normalized (strip Inc/Ltd, lowercase, contains match) OR domain in `jobs.url`.
- Subject/body keywords → kind:
  - `applied`: "application received", "thanks for applying", "we received your application"
  - `interview`: "interview", "schedule a call", "chat with", "next steps", "phone screen"
  - `rejection`: "unfortunately", "not moving forward", "other candidates", "decided not to"
  - `offer`: "offer letter", "pleased to offer", "excited to offer"
- Suggested status derived from kind + current status (e.g. Applied + interview keyword → Interview R1).

**UI:**
- `_app.dashboard.tsx`: "Sync Gmail" button in header, badge count of pending suggestions; opens a `SuggestionsSheet` (list with Accept / Dismiss / View email).
- Kanban card: yellow dot + tooltip when a suggestion targets that job; clicking opens the suggestion.
- Job detail (`_app.jobs.$id.tsx`): "Suggested from inbox" section above manual Timeline form.
- Reminders/follow-ups: existing follow-up cards get a "Draft email" button → opens dialog with pre-filled body + Copy + "Open in Gmail" (`mailto:`).

**Secrets I'll add:** `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GMAIL_OAUTH_STATE_SECRET` (generated).

**Out of scope for this pass:** background cron polling, Gmail push notifications, sending mail on your behalf (draft only, you send), AI classification. All addable later.

## Order of implementation
1. Migration + types
2. OAuth flow (setup notice if secrets missing)
3. Sync + parse + match + suggestion writes
4. Suggestions UI (sheet + card badges + job-detail section)
5. Follow-up draft dialog wired to existing reminders

Reply "go" to build, or tweak any part first.
