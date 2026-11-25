# Remix of HuntBoard: Job Command Center

Build a full-stack Job Application Tracker web app called "HuntBoard" — a personal command center for job seekers. This is a productivity-first, data-driven tool with a clean dark dashboard aesthetic using deep navy (#0F172A) as base, teal (#10B981) as primary accent, and warm white (#F8FAFC) for text. Use Geist or DM Sans as the font.

---

## CORE FEATURES

### 1. Add Job — Two Ways

**Manual Entry Form:**

Fields:

- Job Role / Title (text input)

- Company Name (text input)

- Job Location (text, optional)

- Job Type (dropdown: Full-time / Part-time / Contract / Internship)

- Job URL (optional link)

- Status (dropdown): Applied → Screening → Interview → Offer → Rejected → Ghosted

- Applied Date (date picker, defaults to today)

- Resume Version Used (text input or dropdown from saved resume list)

- Notes / Cover Letter snippet (textarea, optional)

- Source (dropdown: LinkedIn / Naukri / Indeed / Company Site / Referral / Other)

**Extract from Link (AI-powered):**

- Input field: "Paste job URL"

- On submit, call an AI/scraping function to auto-fill: Job Role, Company Name, Location, Job Type, Source

- Show a loading state ("Extracting job details...") then populate the form

- User can review and edit before saving

---

### 2. Job Board / Dashboard View

Main table/card view showing all added jobs with columns:

- Company | Role | Status | Applied Date | Sourc

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://huntbro.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/16bccef4-2014-4df5-b2bf-e72afc554dc2).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
