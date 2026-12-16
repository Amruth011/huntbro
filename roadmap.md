# Spreadsheet import
## Outreach application bridge
- [x] Load an editable draft from a contact or cold-message ID; keep private details out of URLs.
- [x] Add direct actions to contact cards and cold-message rows.
- [x] Verify save, retry after failure, duplicate warning, missing/account-isolated entries and desktop/phone handoffs; 8 isolated browser checks and 153 rule tests pass. Live account storage was not tested.
## Resume application intelligence
- [x] Finish existing saved-job browser verification (7 isolated browser checks).
- [x] Test exact resume links and safe legacy version fallback (150 library tests pass).
- [x] Show expandable application links and recorded stages on resume cards.
- [x] Load recorded application descriptions into keyword matching; 5 desktop/phone browser checks pass with isolated fixtures, not live account storage.

## Saved-job quick actions
- [x] Add a direct Apply now button using the existing application dialog.
- [x] Connect saved-job quick-search actions to apply, open post, filtered view and reminders.
- [x] Verify desktop/mobile handoffs and reminder persistence using isolated fixtures.

- [x] Import past applications from CSV/TSV with column matching, preview, duplicate skipping and Undo.
- [x] Pipeline hygiene: review 30+ day silent applications and mark them Ghosted in one go.
- [x] Bulk select applications on the job list to change status or delete, with Undo.

# Cohesion pass
- [x] Merge Today, Daily Routine and Follow-up Radar into one dashboard Action Center; move stats below the job list.
- [x] Make Outreach one hub (shared tabs with counts, sidebar and quick-search grouping).
- [x] Read PDF/TXT resume text on upload and when picked in keyword matching.
- [x] Remove unused Hunt Agent code, template example and rotating quote.
- [x] Verify dashboard, outreach and resume flows in the browser (test account, desktop + phone).

# Offer comparison

# Four practical upgrades
- [ ] Connect application shortcuts to editable outreach drafts and account-saved contacts.
- [ ] Upgrade interview sharing with question selection, company opt-in, privacy review, and anonymous drafts.
- [ ] Improve demo data and add one-click keyword-match and offer samples without saving demo data.
- [ ] Enhance the existing weekly goal with accurate streaks and clearly labeled historical insights.
- [ ] Test rules and verify saved-account flows plus mobile/desktop demo layouts.

# Interview flashcards
- [x] Upgrade existing practice with untimed flashcards, notes, STAR cues, and company/category filters.
- [x] Share explicit mastery ratings with vault and cheat sheet; retain notes and handle failed saves.
- [x] Verify real-account practice, second-browser readback, reload persistence, completion, keyboard access, phone/desktop light/dark layouts, and sample privacy; 79 tests pass.

# Connected job workflow
- [ ] Add job-card shortcuts for resume matching, interview preparation, and offer negotiation.
- [ ] Prefill only recorded job/resume details; retain linked interview notes and existing comparison drafts.
- [ ] Verify the connected flow, missing-data states, keyboard access, and phone/desktop layouts.

# Walkthrough video
- [x] Add shared video player and modal with landing-page, desktop, phone, and quick-search access.
- [ ] Render the four-chapter sample-data video and captions.
- [ ] Verify playback, chapter seeking, closing, and phone/desktop layout.

# Interview question categories and PDF cheat sheet
- [x] Add per-question categories without changing existing saved questions or mastery.
- [x] Group unmastered questions on a clean print/PDF sheet without app navigation.
- [x] Run question tests: all 53 library tests pass and preview build is OK.
- [ ] Verify category saves and PDF output in a real account; blocked by unavailable external-account session. Signed-out phone page has no overflow or runtime errors.

# Calendar exports and Hunter badges
- [x] Add .ics and Google Calendar export for interview timeline events and dated vault entries.
- [x] Add optional anonymous tracker-milestone snapshots on posts, clearly marked self-reported rather than employment verified.
- [x] Test calendar dates and badge rules; 49 library tests pass and preview build is OK.
- [ ] Verify calendar downloads and badge posting in a real signed-in account; blocked by unavailable external-account session. Public phone sign-in has no overflow or runtime errors.

# Reddit-style feed controls
- [x] Replace the emoji-only action row with an upvote count, comments, a reaction picker and sharing, preserving existing account reactions.
- [ ] Verify signed-in upvotes, comments, sharing and phone layout; blocked by unavailable external-account session. Signed-out phone check has no overflow or page errors but displays loading placeholders.

- [x] Add a two-to-three-offer comparison modal without new paid services; calculation tests and desktop/mobile sample-input checks passed.
- [ ] Verify selection of an existing application in a real signed-in account; external account session is unavailable to automated checks.

# Account-based sync

- [ ] Restore real signup/sign-in and account profiles; blocked by paused hosted database/auth and zero-dollar operating-budget requirement.
- [ ] Store and retrieve applications, resumes/files, saved jobs, outreach, activities, and preferences per authenticated account across devices; same blocker.
- [ ] Preserve device-local data with an explicit, retry-safe import into the signed-in account; requires working destination storage.
- [ ] Recover older hosted data without overwriting local data; requires access to the paused hosted database.
- [ ] Verify signup, sign-in, cross-device readback, sign-out isolation, and recovery using a real account; requires working auth/storage.

Do not replace the working local experience with a nonfunctional login wall or describe signup alone as data sync.
# Cross-device feed bookmarks
- [x] Sync saved feed posts through account settings with device fallback; merge tests pass.
- [ ] Verify on two signed-in devices; blocked by unavailable external-account session.

## Declutter pass
- [x] One dashboard funnel
- [x] Feed shows posts first (no private widgets)
- [x] Local resume reading never crashes
- [x] Resumes under Job Tracker; Wins & Vents marked Private
- [x] Browser check of dashboard, feed, nav (desktop + mobile)

## Follow-up and interview loop
- [x] Open the same follow-up writer from job menus and application details; retain separate new-contact outreach.
- [x] Add interview thank-you tone and preserve the shared 7-day reminder snooze.
- [x] Save debrief questions and takeaways to linked vault notes and log interview timeline entries without duplicating questions or losing mastery.
- [x] Verify final copy/open labels, desktop/mobile dialogs, saved readback and failure handling; 135 rule tests pass and preview build is OK.

## Interview loop completion
- [x] Debrief reachable from job menus, job page, Action Center interviews and the `d` shortcut.
- [x] Briefing shows the resume sent and a calendar button for the next interview.
- [x] Activity logger can move the stage in the same save; default keeps the stage.
- [x] 140 rule tests pass; desktop and phone checks passed with a throwaway account, then cleaned up.

## Saved jobs due loop
- [x] Search plus All / Due now / High priority / Expired views on Saved jobs; dashboard due link opens Due now.
- [x] Due saved jobs clear in one click (remind in 3 days, mark expired); 147 rule tests pass; desktop and phone checks passed with a throwaway account, then cleaned up.

## Quick-search workflow completion
- [x] Connect existing follow-up, briefing, debrief and activity tools to the selected application in quick search.
- [x] Verify dialog handoffs, saved readback, reopening search and phone layout with isolated service fixtures (`scripts/test-command-workflows.py`); 147 rule tests pass. Live account storage was not tested.

## Timeline rounds and resume attribution
- [x] Existing timeline rounds open an editable, prefilled debrief and update that event rather than duplicating it; upcoming rounds link to the briefing.
- [x] Analytics resolves saved resume IDs with safe legacy fallback and keeps unknown resumes out of the ranked list.
- [x] 158 rule tests and isolated desktop/phone browser verification pass; real account storage was not tested.

## Company contacts and actionable routine
- [x] Show recorded company contacts on applications and printable briefings; save new contacts without leaving the application.
- [x] Routine steps open the relevant workflow; successful follow-ups, practice ratings and application saves mark progress idempotently.
- [x] 163 rule tests and five isolated desktop/phone browser checks pass (`scripts/test-contacts-routine.py`); live account storage was not tested.

## Offer negotiation completion
- [x] Connect offer-specific email drafts to the selected application's saved contacts without inventing market evidence or competing offers.
- [x] Add an explicit confirmed-base shortcut for an unambiguous recorded package; never automatically equate CTC to base pay.
- [x] Verify calculation rules, recipient isolation, copy/mail links and desktop/phone layout with isolated fixtures (`scripts/test-offer-negotiation.py`); 175 tests and five browser checks pass. Live account storage and external mail-app launching were not tested.
