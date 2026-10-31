# Offer comparison

- [x] Add a two-to-three-offer comparison modal without new paid services; calculation tests and desktop/mobile sample-input checks passed.
- [ ] Verify selection of an existing application in a real signed-in account; external account session is unavailable to automated checks.

# Account-based sync

- [ ] Restore real signup/sign-in and account profiles; blocked by paused hosted database/auth and zero-dollar operating-budget requirement.
- [ ] Store and retrieve applications, resumes/files, saved jobs, outreach, activities, and preferences per authenticated account across devices; same blocker.
- [ ] Preserve device-local data with an explicit, retry-safe import into the signed-in account; requires working destination storage.
- [ ] Recover older hosted data without overwriting local data; requires access to the paused hosted database.
- [ ] Verify signup, sign-in, cross-device readback, sign-out isolation, and recovery using a real account; requires working auth/storage.

Do not replace the working local experience with a nonfunctional login wall or describe signup alone as data sync.