# Ramadan

`guide.yaml` holds the Ramadan module's words: a hadith for each day, the du'as for breaking the
fast and for Laylat al-Qadr, the Sunnah of iftar, the verses on fasting, and the order of
"Seerah in 30 nights". `npm run build:seerah` checks every excerpt against the hadith's Arabic
(as for the Seerah) and every verse against the Quran database, and writes
assets/data/ramadan.json.

Rules: Bukhari and Muslim first; other collections only where the data's own grading (al-Albani's)
is sahih or hasan, and the build refuses anything else. `meaning` is a faithful paraphrase in our
own words, with ﷺ after every mention of the Prophet. No rulings: where the schools differ (who is
excused, how to make up a fast, the money value of Zakat al-Fitr) the app points to a scholar.
Days and du'as stay `review: draft` (shown in development builds only) until a reviewer approves
them. Transliterations aren't machine-checked: the reviewer reads them.
