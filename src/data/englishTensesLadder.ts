/**
 * Drabinka czasów angielskich E8 (MASTER_DECISIONS_100 D61-D80).
 * 7 kolejnych kroków do podpięcia w ścieżce nauki języka angielskiego.
 */

export interface EnglishTensesStep {
  id: string;
  order: number;
  title: string;
  formula: string;
  /** Maksymalnie jedno krótkie zdanie po polsku. */
  whenToUse: string;
  /** Dwa krótkie zdania po angielsku. */
  examples: [string, string];
  /** Jedna krótka pułapka egzaminacyjna. */
  ckeTrap: string;
  chapterId: string;
}

export const ENGLISH_TENSES_LADDER: readonly EnglishTensesStep[] = [
  {
    id: 'tenses_present_simple',
    order: 1,
    title: 'Present Simple',
    formula: 'I/you/we/they + V, he/she/it + V-s',
    whenToUse: 'Nawyki, rozkłady i fakty, które są stale prawdziwe.',
    examples: ['She plays tennis on Fridays.', 'Water boils at 100 degrees.'],
    ckeTrap: 'W pytaniach i przeczeniach znika -s: Does she play, nie Does she plays.',
    chapterId: 'eng_ch01',
  },
  {
    id: 'tenses_present_continuous',
    order: 2,
    title: 'Present Continuous',
    formula: 'am/is/are + V-ing',
    whenToUse: 'Czynność trwa teraz albo jest już zaplanowana na bliską przyszłość.',
    examples: ['I am doing my homework now.', 'We are meeting Tom tomorrow.'],
    ckeTrap: 'Czasowniki stanu (know, like, want) nie przyjmują -ing: I know, nie I am knowing.',
    chapterId: 'eng_ch01',
  },
  {
    id: 'tenses_past_simple',
    order: 3,
    title: 'Past Simple',
    formula: 'V-ed lub 2. forma, did + V w pytaniu i przeczeniu',
    whenToUse: 'Zakończona czynność w przeszłości, zwykle ze wskazanym czasem.',
    examples: ['We visited Kraków last summer.', 'He did not see the film.'],
    ckeTrap: 'Po did czasownik wraca do formy podstawowej: Did you go, nie Did you went.',
    chapterId: 'eng_ch01',
  },
  {
    id: 'tenses_past_continuous',
    order: 4,
    title: 'Past Continuous',
    formula: 'was/were + V-ing',
    whenToUse: 'Czynność trwała w przeszłości, gdy coś ją przerwało.',
    examples: ['I was reading when you called.', 'They were playing outside.'],
    ckeTrap: 'Przerwanie wyraża Past Simple (when you called), a tło Past Continuous.',
    chapterId: 'eng_ch01',
  },
  {
    id: 'tenses_present_perfect',
    order: 5,
    title: 'Present Perfect',
    formula: 'have/has + 3. forma czasownika',
    whenToUse: 'Doświadczenie lub skutek w teraźniejszości, bez podanej daty.',
    examples: ['I have never seen snow.', 'She has lost her keys.'],
    ckeTrap: 'Z yesterday, ago i last week wybieramy Past Simple, nie Present Perfect.',
    chapterId: 'eng_ch01',
  },
  {
    id: 'tenses_future_will_going_to',
    order: 6,
    title: 'Future: will i going to',
    formula: 'will + V, am/is/are going to + V',
    whenToUse: 'Will to szybka decyzja lub prognoza, going to to plan i oczywisty znak.',
    examples: ['I will help you with that.', 'Look at the clouds, it is going to rain.'],
    ckeTrap: 'Po will nie dodajemy to ani -s: He will go, nie He will goes.',
    chapterId: 'eng_ch01',
  },
  {
    id: 'tenses_modals_first_conditional',
    order: 7,
    title: 'Modals i First Conditional',
    formula: 'modal + V, If + Present Simple, will + V',
    whenToUse: 'Obowiązek, rada i możliwość oraz realne warunki w przyszłości.',
    examples: ['You should drink more water.', 'If it rains, we will stay home.'],
    ckeTrap: 'Po if nie używamy will: If it rains, nie If it will rain.',
    chapterId: 'eng_ch02',
  },
];
