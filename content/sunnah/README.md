# "His way" ﷺ: Sunnah cards

One YAML file per topic (`daily.yaml`, `character.yaml`, `people.yaml`, `worship.yaml`, `appearance.yaml`),
each a list of cards. Built into assets/data/seerah.json (key `sunnah`) by `npm run build:seerah`,
which checks every hadith excerpt against the Arabic text exactly as it does for the Seerah.

```yaml
- id: sleeping-right-side          # unique across all files
  title: Sleeping on his right side
  hadith:
    - ref: "bukhari:247"           # standard number, as on sunnah.com
      excerpt: "Arabic copied exactly from the hadith text"
      meaning: "Faithful paraphrase in our own English"
  tryToday: "Tonight, lie down on your right side and say the du'a before sleep."
  review: draft
```

Rules: Bukhari and Muslim only (another collection needs `grade:` checked on dorar.net). One to three
hadith per card, short excerpts (the line that shows what he did ﷺ). `tryToday` is one practical
sentence drawn only from the hadith itself — no added rulings. ﷺ after every mention of the Prophet.
