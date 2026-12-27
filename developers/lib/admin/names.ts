/**
 * The Sunni name check the mosque loaders use (web/scripts/mosques-common.mjs, nameVerdict), for mosques
 * sent in on the website. A flagged request can't be accepted by a manager; a super admin decides.
 * Keep the patterns the same as the loaders'.
 */
const NAME_RULES: [string, RegExp][] = [
  ['ahmadiyya', /\bahmadi(yya|yyah|ya|yat|ia)?\b|\bqadian|\bbait-?ul-?futuh\b|أحمدية|احمدیہ|احمدی|قادیانی|قادياني/i],
  [
    'shia',
    new RegExp(
      [
        /\bshi'?a\b|\bshia\b|\bimam\s?-?bar(gah|ga|gha|a|ah)\b|\bhus+[ae]i?ni(ya|yah|yya|a|at|ah)?\b|\bhus+[ae]in(ia|iya|iyah|iyya|iat)\b/.source,
        /\bzainabi(ya|yah|a)\b|\bzainab (center|centre)\b|\bja'?f+ar(i|ia|iya|iyah|iyya)\b|\bithna[ -]?ash(a|e)ri|\bkhoja\b|\bmomin\b|\bsbia\b/.source,
        /\bahl[ -]?(ul|u|e|al)?[ -]?(e[ -])?(bayt|bait|beyt)\b|\bimam[ -](ali|hus+[ae]i?n|has+an|me?hdi|reza|rida|ja'?far|sadiq|baqir|kazim|zain)\b|\bmahdi(eh|ya|yya)?\b|\brou?zatul me?hdi\b/.source,
        /\bimam\s?-?ba(r|d)a\b|\bimambar|\bimambad|\bash(u|oo)r\s?-?khana|\baza\s?-?khana|\bmuharram committee\b/.source,
        /\b(al|az|el|dar)?[ -]?zahraa?\b|\bzehra\b|\bfat[ie]mi?y+(a|ah|eh)|\bghad[ei]e?r\b|\bnajaf\b|\bk[ae]rbala|\bdar[ -]e[ -]abbas\b|\bal[ -]?mustafa\b|\bhaid[ae]r(y|i)\b|\bhyderi\b|\bpanjtan\b/.source,
        /حسينية|حسینیه|حسينيه|امام\s?بارگاه|امامبارگاه|شيعة|شيعي|شیعه|جعفرية|جعفری|أهل البيت|اهل البيت|اهل‌بیت|مهدیه|الزهراء|زهرا/.source,
      ].join('|'),
      'i',
    ),
  ],
  ['ismaili', /\bismaili|\bjama'?a?t\s?-?khana|\bbohra\b|\bdawoodi\b|إسماعيلي|اسماعیلی/i],
  ['alevi', /\bcem ?evi\b|\balevi\b|\bbektaşi/i],
  ['nation_of_islam', /\bnation of islam\b|\bmuhammad'?s? (mosque|temple) (no\.?|number|#)\s?\d+|\btemple of islam\b|\belijah muhammad\b/i],
];
const SUNNI = /\bimam ali k\.? muslim\b/i;
const SHRINE =
  /darg(a|ah|ha)\b|\bmaza+r\b|\bmazaar|maqbara|ziyarat\b|shrine|\btomb\b|mausoleum|\brau?u?za\b|\brouza\b|\bastana\b|\btakiya\b|\bchilla\b|தர்கா|தர்ஹா|ദർഗ|درگاہ|درگاه|مزار|مقبرہ|ضريح/i;
const NOT_A_MOSQUE =
  /church|chapel|cemetery|funeral|reiki|construction|consult|holding|\bexpress\b|business plaza|banquet|mentoring|(?<!of )\bmd\b|\bllc\b|quarters|istanbul|\bhwy\b|\blodge\b/i;
const MOSQUE_WORD =
  /masjid|prayer|masjed|mesjid|musjid|mosque|mousque|mosquee|moschee|moskee|moske|mezquita|moschea|meczet|džamija|islam|muslim|jami|cami|mescid|xhamia|dzamija|musall?a|surau|mus(h)?oll?a|quran|مسجد|جامع|مصلى/i;
const MOSQUE_IN_SHRINE = /masjid|masjed|musjid|maszid|mosque|mosquee|moschee|moskee|mezquita|cami|jami|jume?a|juma|palli|مسجد|جامع|மசூதி|பள்ளி/i;

export const VERDICT_LABEL: Record<string, string> = {
  ahmadiyya: 'name looks Ahmadi',
  shia: 'name looks Shia',
  ismaili: 'name looks Ismaili or Bohra',
  alevi: 'name looks Alevi',
  nation_of_islam: 'name looks Nation of Islam',
  not_a_mosque: 'name looks like it isn’t a mosque',
  shrine: 'name looks like a shrine or tomb',
};

/** Why these names show a place isn't a Sunni mosque (or isn't a mosque), or null. */
export function nameVerdict(...names: (string | null | undefined)[]): string | null {
  const text = names.filter(Boolean).join(' | ');
  if (!SUNNI.test(text)) for (const [reason, re] of NAME_RULES) if (re.test(text)) return reason;
  if (NOT_A_MOSQUE.test(text) && !MOSQUE_WORD.test(text)) return 'not_a_mosque';
  if (SHRINE.test(text) && !MOSQUE_IN_SHRINE.test(text)) return 'shrine';
  return null;
}
