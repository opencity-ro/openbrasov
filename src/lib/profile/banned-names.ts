import {
  DataSet,
  englishDataset,
  englishRecommendedTransformers,
  parseRawPattern,
  RegExpMatcher,
} from "obscenity";

/**
 * Cuvintele care nu pot apărea în numele afișat: vulgarități, jigniri și
 * cuvinte de ură, în română și în engleză.
 *
 * Engleza vine întreagă din `obscenity` (lista lui e întreținută și prinde
 * variantele ascunse: „f u c k", „fvck", „sh1t"). Pentru română nu există o
 * listă publică curată: cea din LDNOOBW V2 (CC0) are traduceri automate ca
 * „covor" sau „curaj", deci de acolo am păstrat doar cuvintele reale, plus cele
 * care lipseau. Toate trec prin aceleași transformări ca engleza.
 *
 * Sintaxa: `|` înseamnă margine de cuvânt. „|pula" prinde „pula" și „pulamea",
 * dar nu „populară"; un cuvânt scurt stă între două `|` ca să nu prindă nume
 * obișnuite („|cur|" nu atinge „Curcan" sau „Mercur").
 */
const ROMANIAN: { patterns: string[]; allowed?: string[] }[] = [
  // Vulgarități
  { patterns: ["|pula", "|pule|", "|puli|", "|pulii", "|pulos"] },
  { patterns: ["pizd"] },
  { patterns: ["|muie|", "|muist", "|muiste", "|muisti"] },
  { patterns: ["|coaie", "|coi|", "|coiu|", "|coios", "|coaiel"] },
  {
    patterns: [
      "|fut|",
      "|futu|",
      "|futa|",
      "|fute|",
      "|futi|",
      "|futai",
      "|futut",
      "|futui",
      "|futand",
      "|futangi",
      "|futacios",
    ],
  },
  { patterns: ["|cur|", "|curu|", "|curul|", "|curv"], allowed: ["curvatur", "curvilini"] },
  { patterns: ["|tarf"] },
  { patterns: ["|laba|", "|labe|", "|labagi", "|labar"] },
  { patterns: ["|sloboz"], allowed: ["slobozia", "slobozian", "slobozeni", "slobozire"] },
  { patterns: ["|sperm"] },
  { patterns: ["|caca|", "|cacat", "|cacacio", "|cacanar", "|cacamas"] },
  { patterns: ["|rahat|", "|rahatul"] },
  { patterns: ["|pisat", "|pishat", "|pisatoare"] },
  { patterns: ["tzatz", "|tzitz"] },
  { patterns: ["|gaoz", "|gaoaz"] },
  { patterns: ["|porn"] },
  { patterns: ["|orgasm", "|orgie|", "|orgii|", "|masturb", "|ejacul"] },
  { patterns: ["|viol|", "|violat|", "|violatoare", "|violator"] },
  { patterns: ["|pedofil", "|zoofil", "|necrofil", "|incest"] },
  { patterns: ["|zdreant", "|panaram", "|parasuta|", "|pitipoanc"] },
  { patterns: ["|mortiimatii", "|mamatii", "|matii|", "|dracu|", "|dracului"] },
  // Jigniri
  { patterns: ["|prost|", "|proasta|", "|prostu|", "|prostul|", "|prostan", "|prostovan"] },
  { patterns: ["|idiot", "|imbecil", "|cretin", "|debil|", "|retardat", "|handicapat"] },
  { patterns: ["|tampit", "|dobitoc", "|bou|", "|boule|", "|vaca|", "|porc|", "|porcule"] },
  { patterns: ["|jeg|", "|jegos", "|nesimtit", "|nenorocit", "|ratat|", "|ratatul"] },
  { patterns: ["|fraier", "|cocalar", "|mizerabil", "|scarbos", "|scarba|", "|labagiu"] },
  // Ură
  { patterns: ["|cioroi", "|bozgor", "|jidan", "|jidov", "|tigan|", "|tiganu", "|tiganc"] },
  { patterns: ["|tiganie", "|poponar", "|bulangi", "|homalau", "|gaozar"] },
  { patterns: ["|nazi", "|nazist", "|hitler", "|siegheil", "|kkk|", "|legionar"] },
  // Nume care s-ar da drept platformă sau autoritate
  { patterns: ["|admin", "|moderator", "|openbrasov", "|open brasov", "|primaria", "|politia"] },
];

// „cum" e cuvânt de bază în română („cumva", „cumnat", „cumpănă").
const dataset = new DataSet<{ originalWord?: string }>()
  .addAll(englishDataset)
  .removePhrasesIf((phrase) => phrase.metadata?.originalWord === "cum");
for (const word of ROMANIAN) {
  dataset.addPhrase((phrase) => {
    for (const source of word.patterns) phrase.addPattern(parseRawPattern(source));
    for (const term of word.allowed ?? []) phrase.addWhitelistedTerm(term);
    return phrase;
  });
}

// „cum shot" rămâne interzis, iar cuvintele românești care încep ca „anal" sunt permise.
dataset.addPhrase((phrase) =>
  phrase
    .addPattern(parseRawPattern("|cumshot"))
    .addPattern(parseRawPattern("|cum shot"))
    .addWhitelistedTerm("analia")
    .addWhitelistedTerm("analiz")
    .addWhitelistedTerm("analist"),
);

const matcher = new RegExpMatcher({ ...dataset.build(), ...englishRecommendedTransformers });

/**
 * Forma în care se caută cuvintele:
 * - fără diacritice și majuscule: „Pulă", „PULA" și „pula" sunt același cuvânt;
 * - „_" și „-" despart cuvinte, ca spațiul („muie_x" = „muie x");
 * - literele răzlețe se lipesc la loc: „p u l a" și „p-u-l-a" devin „pula".
 */
function plain(value: string): string {
  const words = value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[\s_-]+/)
    .filter(Boolean);

  const joined: string[] = [];
  words.forEach((word, index) => {
    if (word.length === 1 && words[index - 1]?.length === 1) joined[joined.length - 1] += word;
    else joined.push(word);
  });
  return joined.join(" ");
}

export function isBannedName(name: string): boolean {
  return matcher.hasMatch(plain(name));
}
