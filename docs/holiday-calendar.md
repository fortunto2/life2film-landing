# Holiday pages: the calendar and the rules

Rustam, 2026-12-17: plan holiday tools and pages a year ahead, so that the site catches seasonal
search without looking like spam to Google. This file is the plan; the pages themselves follow it.

## Rules (why Google will not read this as spam)

1. **A tool is a job, not a holiday.** One greeting-video tool serves every holiday: its title text,
   default greeting and example change with the date and the language. No "valentine video maker",
   "mothers day video maker", "eid video maker" as separate tools doing the same thing. A new tool
   only when the job differs (snow on a video, a countdown).
2. **An occasion page exists only when the product does something for that occasion.** The app's
   `Holiday` table (video-analyzer `DirectorOS/Sources/DirectorOS/Models/Holiday.swift`: today
   Christmas and New Year, each a greeting row before the day and a recap row after) is the list of
   occasions the app serves. A guide is written for an occasion when the app or a tool behaves
   differently for it, and says exactly how. The founder's plan is to serve that table from the site
   later; when that lands, this calendar and the app's table become one file.
3. **Evergreen URLs, updated every year.** No year in the slug (`/guides/mothers-day-video/`, not
   `.../2027/`). Each season the page is refreshed (`updated:` in the front matter, new example film)
   and keeps the links and history it earned the year before.
4. **Each page carries something nobody else has:** a film made in the app for that occasion from
   our own footage, the app's exact rows and lengths, a tool that runs on the page. No page made of
   generic tips alone.
5. **Localize only where the holiday lives.** Eid for id, ar, tr; 8 March and Russian Mother's Day
   for ru; Thanksgiving for en. No blanket translation of a holiday into seven languages.
6. **Pace: at most two new occasion pages a month**, published ~6 weeks before the day (Google needs
   weeks to index and rank a new page; the 17 Dec 2026 Christmas pages went live 8 days before the
   day and mostly earn next year).
7. **Every page is a prediction** in video-analyzer `docs/feedback/predictions.jsonl` (GSC impressions,
   tool runs, store opens by placement, read +14 d after the day). An occasion that misses twice is
   not repeated the next year.

## Calendar 2027

Dates of Islamic holidays depend on the moon: ±1 day. "Publish by" is ~6 weeks ahead.

| Day | Occasion | Locales | Page | Publish by | App / tool hook |
|---|---|---|---|---|---|
| 14 Feb | Valentine's Day | en, es, pt, tr | guide: a year of the two of you as a film | 3 Jan | year film filtered to one person; greeting tool |
| ~8 Feb – ~9 Mar | Ramadan, then Eid al-Fitr (~10 Mar) | id, ar, tr | guide: Eid greeting video for the family | 25 Jan | greeting tool (Eid text); app row once in `Holiday` |
| 8 Mar | International Women's Day | ru (tr) | guide: видео-поздравление на 8 марта из роликов в телефоне | 25 Jan | greeting tool |
| 28 Mar / 2 May | Easter (Western / Orthodox) | en, es, pt / ru | fold into the greeting tool's text, no separate page unless the app gets a row | — | greeting tool |
| 2–10 May | Mother's Day (ES 2 May, US/BR/TR 9 May, MX 10 May) | en, es, pt, tr | guide: Mother's Day video from your phone | 28 Mar | year film with one person; greeting tool |
| ~16 May | Eid al-Adha | id, ar, tr | update the Eid guide, not a second page | — | greeting tool |
| Jun | Graduation; Father's Day (US 20 Jun) | en | guide: graduation video from school-year clips | 9 May | period film (school year) |
| Jul – Aug | Summer trip | all | refresh `/blog/travel-recap-video-app/` | 1 Jun | trip film |
| 31 Oct | Halloween | en | only if a tool hook exists (e.g. an effect); otherwise skip | 19 Sep | — |
| 25 Nov | Thanksgiving | en | guide: Thanksgiving family video | 14 Oct | greeting tool; family profile |
| 28 Nov | Russian Mother's Day | ru | ru twin of the Mother's Day guide | 17 Oct | greeting tool |
| 1–24 Dec | Christmas | en, es, pt | refresh the 2026 pages (`/guides/christmas-greeting-video/`, four blog posts) | 1 Nov | app Merry Christmas row |
| 1–31 Dec | New Year | ru, tr | refresh `/ru/guides/new-year-video/`, `/tr/...` | 1 Nov | app New Year row |
| Dec | Year in review | all | refresh the year posts and guides | 1 Nov | year film (leads 1 Dec – 15 Jan) |

## Tools for the year (one each, every holiday through it)

- **Holiday greeting video** (being built 17 Dec 2026): photos and clips, a song, a greeting title.
  The greeting and the example change with the date and language: New Year, Christmas, Valentine's,
  Eid, 8 March, Mother's Day, Thanksgiving.
- **Add Christmas music to video** (being built 17 Dec 2026): a seasonal sibling of add-music; next
  year the same picker can carry other public-domain seasonal music only where it exists.
- **Snow on video** (being built 17 Dec 2026): winter only; stays live all year.
- Candidate, decide by the 2027 read: a **countdown** (New Year), only if the greeting tool's
  New Year runs show people asking for it.
