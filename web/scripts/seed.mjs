// Seeds the first articles, written by the Rattil team, as published posts.
// Safe to run more than once: existing slugs are left alone.
// Run: node --env-file=.env.local scripts/seed.mjs
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

import { createClient } from '@libsql/client';

const db = createClient({ url: process.env.DATABASE_URL ?? 'file:local.db', authToken: process.env.DATABASE_AUTH_TOKEN });
const verse = (s, a) => JSON.parse(readFileSync(new URL(`../data/surah/${s}.json`, import.meta.url), 'utf8')).verses[a - 1];

const TEAM_ID = 'rattil-team';
await db.execute({
  sql: `INSERT OR IGNORE INTO user (id, name, email, email_verified, role) VALUES (?, ?, ?, 1, 'author')`,
  args: [TEAM_ID, 'The Rattil Quran team', 'team@rattil.invalid'],
});

const v734 = verse(73, 4);
const v2532 = verse(25, 32);

const POSTS = [
  {
    slug: 'what-does-tartil-mean',
    title: 'What does tartil mean?',
    summary: 'The word our app is named after appears twice in the Quran. Here is where, and what it asks of a reader.',
    body: `The name Rattil comes from a command in the Quran: **رَتِّلْ**, *rattil*. It shares its root with *tartil*, the word Muslims use for reading the Quran slowly, clearly and with care.

## Where the word appears

It comes twice. The first is in Surah Al-Muzzammil, among the first instructions given to the Prophet ﷺ about the night prayer:

> ${v734.ar}
>
> “${v734.en}” (Al-Muzzammil 73:4, Pickthall)

The second describes how the Quran itself was sent down, in parts over time rather than all at once:

> ${v2532.ar}
>
> “${v2532.en}” (Al-Furqan 25:32, Pickthall)

## What it asks of a reader

In both places the word carries the sense of something set out in order, one part after another, without haste. Reading with tartil means giving each word its due: pronouncing the letters clearly, pausing where the meaning pauses, and leaving room to think about what is being read.

You do not need to be a qari to begin. A few practical habits help:

- **Read less, more slowly.** A single page read with attention is worth more to the heart than many pages rushed.
- **Listen first.** Follow a reciter verse by verse with the page in front of you, then read the same verses yourself.
- **Read with the meaning nearby.** Glancing at a translation after each verse keeps you connected to what you are reciting.
- **Learn the rules of tajweed from a teacher.** Books and apps help, but correct recitation is learned by listening and being corrected.

That is what we hoped the app would make easier, and why we named it after this word.`,
  },
  {
    slug: 'finish-the-quran-in-ramadan',
    title: 'Finishing the Quran in Ramadan: a plan that fits a busy day',
    summary: 'The Madinah mushaf has 604 pages. Spread across the month, that is about twenty a day, or four after each prayer.',
    body: `Many people hope to read the whole Quran in Ramadan, and many lose the thread by the second week. A plan you can keep matters more than an ambitious one.

## The arithmetic

The Madinah mushaf has **604 pages** and is divided into **30 juz** of roughly equal length. Over a month of 30 days:

- one juz a day is about **20 pages**,
- which is **4 pages after each of the five prayers**,
- and each page takes most readers 2 to 3 minutes.

That is around ten minutes after each prayer, or under an hour across the day.

## Making it hold

- **Attach it to the prayers.** Reading straight after each prayer turns the plan into five small habits instead of one large one.
- **Know where you stopped.** Bookmark the page, or let the app remember it for you.
- **Catch up gently.** If you miss a day, add a page or two to the following days instead of trying to read a whole juz at once.
- **Choose your own length.** If thirty days is too much, a khatmah over sixty days is still a khatmah.

## Plan it

Our [khatmah planner](/tools/khatmah) splits the pages over the number of days you choose and shows where each day begins. In the app, the Ramadan companion keeps the plan beside your fasts and the night prayers.`,
  },
  {
    slug: 'add-rattil-widgets-home-screen',
    title: 'Keep the next prayer and a daily verse on your Home Screen',
    summary: 'How to add the Next prayer and Verse of the day widgets on iPhone and Android.',
    body: `Rattil Quran has two Home Screen widgets: **Next prayer**, which shows the coming prayer and today’s times, and **Verse of the day**, which shows a verse with its meaning and opens it in the mushaf when you tap it.

## On iPhone

1. Touch and hold an empty spot on your Home Screen until the apps jiggle.
2. Tap **Edit**, then **Add Widget**.
3. Search for **Rattil** and choose a widget and size.
4. Tap **Add Widget**, then **Done**.

On iPhone you can also turn on a countdown to the next prayer on the Lock Screen, in the app’s settings.

## On Android

1. Touch and hold an empty spot on your Home Screen.
2. Tap **Widgets**.
3. Find **Rattil Quran**, then drag Next prayer or Verse of the day to where you want it.

You can also add them straight from the app’s welcome tour.

## Good to know

- The prayer widget uses the city or location you set in the app, and the same calculation method.
- On Android, widgets refresh about every 30 minutes and whenever you open the app.
- Neither widget sends anything anywhere. Everything is worked out on your phone.`,
  },
];

for (const p of POSTS) {
  const res = await db.execute({
    sql: `INSERT OR IGNORE INTO post (id, slug, title, summary, body, status, author_id, published_at) VALUES (?, ?, ?, ?, ?, 'published', ?, ?)`,
    args: [randomUUID(), p.slug, p.title, p.summary, p.body, TEAM_ID, Date.now()],
  });
  console.log(res.rowsAffected ? `added ${p.slug}` : `kept ${p.slug}`);
}
