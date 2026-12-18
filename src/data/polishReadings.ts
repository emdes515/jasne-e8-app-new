/**
 * Strukturalne notatki do nauki dla 10 obowiązkowych lektur CKE E8.
 * Każdy wpis zawiera zwięzłe streszczenie, bohaterów, motywy i wskazówkę egzaminacyjną.
 * Dane przeznaczone dla uczniów 12-13 lat (klasy 7-8 szkoły podstawowej).
 */

export interface PolishReading {
  id: string;
  title: string;
  author: string;
  epochOrGenre: string;
  summary: string;
  keyCharacters: string[];
  motifs: string[];
  ckeHook: string;
  chapterId: string;
}

export const POLISH_READINGS: readonly PolishReading[] = [
  {
    id: 'kamienie_na_szaniec',
    title: 'Kamienie na szaniec',
    author: 'Aleksander Kamiński',
    epochOrGenre: 'Literatura wojenna, reportaż',
    summary:
      'Powieść o losach harcerzy Szarych Szeregów podczas II wojny światowej. Opowiada o bohaterstwie, przyjaźni i walce o wolność Polski.',
    keyCharacters: ['Jan „Rudy” Bytnar', 'Maciej „Alek” Dawidowski', 'Tadeusz „Zośka” Zawadzki'],
    motifs: ['przyjaźń', 'bohaterstwo', 'wolność', 'poświęcenie'],
    ckeHook:
      'Na egzaminie zwróć uwagę na braterstwo i Akcję pod Arsenałem. Przywołaj konkretny czyn Rudego, Alka lub Zośki.',
    chapterId: 'pol_ch01',
  },
  {
    id: 'maly_ksiaze',
    title: 'Mały Książę',
    author: 'Antoine de Saint-Exupéry',
    epochOrGenre: 'Powiastka filozoficzna',
    summary:
      'Chłopiec z asteroidy B-612 odwiedza kolejne planety i poznaje dorosłych z różnymi wadami. Dzięki Lisowi rozumie, że najważniejsze jest oswojenie i odpowiedzialność za Różę.',
    keyCharacters: ['Mały Książę', 'Pilot', 'Lis', 'Róża'],
    motifs: ['odpowiedzialność', 'przyjaźń', 'miłość', 'dorosłość'],
    ckeHook:
      'Na E8 często pojawia się pytanie o morał spotkania z Lisem. Pamiętaj zdanie: „Stajesz się odpowiedzialny na zawsze za to, co oswoiłeś”.',
    chapterId: 'pol_ch01',
  },
  {
    id: 'zemsta',
    title: 'Zemsta',
    author: 'Aleksander Fredro',
    epochOrGenre: 'Komedia',
    summary:
      'Dwaj zwaśnieni sąsiedzi w jednym zamku spierają się o naprawę muru granicznego. Konflikt kończy się niespodziewanym ślubem Wacława i Klary oraz zgodą.',
    keyCharacters: ['Cześnik Raptusiewicz', 'Rejent Milczek', 'Papkin', 'Klara', 'Wacław'],
    motifs: ['konflikt', 'przebaczenie', 'miłość', 'komizm'],
    ckeHook:
      'W „Zemście” szukaj kontrastu charakterów (gwałtowny Cześnik i cichy Rejent) oraz komizmu postaci Papkina.',
    chapterId: 'pol_ch02',
  },
  {
    id: 'balladyna',
    title: 'Balladyna',
    author: 'Juliusz Słowacki',
    epochOrGenre: 'Dramat romantyczny',
    summary:
      'Żądna władzy Balladyna zabija siostrę Alinę przy zbieraniu malin i brnie w kolejne zbrodnie. Na końcu jako królowa wydaje wyrok na samą siebie i ginie od pioruna.',
    keyCharacters: ['Balladyna', 'Alina', 'Kirkor', 'Goplana', 'Fon Kostryn'],
    motifs: ['zbrodnia', 'kara', 'władza', 'wyrzuty sumienia'],
    ckeHook:
      'Na E8 ważny jest motyw nieuchronnej kary za zbrodnię i symbolika krwawej plamy na czole Balladyny.',
    chapterId: 'pol_ch02',
  },
  {
    id: 'dziady_cz_ii',
    title: 'Dziady cz. II',
    author: 'Adam Mickiewicz',
    epochOrGenre: 'Dramat romantyczny',
    summary:
      'Wieśniacy pod przewodnictwem Guślarza odprawiają w kaplicy ludowy obrzęd dziadów. Przywołane duchy lekkie, ciężkie i pośrednie przekazują żywym przestrogi moralne.',
    keyCharacters: ['Guślarz', 'Józio i Rózia', 'Widmo Złego Pana', 'Zosia'],
    motifs: ['wina i kara', 'człowieczeństwo', 'obrzęd ludowy', 'przestroga'],
    ckeHook:
      'Pamiętaj trzy kategorie duchów i ich nauki: kto nie zaznał goryczy, nie dozna słodyczy, a kto nie był człowiekiem, temu nikt nie pomoże.',
    chapterId: 'pol_ch02',
  },
  {
    id: 'pan_tadeusz',
    title: 'Pan Tadeusz',
    author: 'Adam Mickiewicz',
    epochOrGenre: 'Epopeja narodowa',
    summary:
      'Historia sporu o zamek w Soplicowie i przemiany Jacka Soplicy w księdza Robaka na tle roku 1811 i 1812. Utwór ukazuje polską tradycję i nadzieję na odzyskanie niepodległości.',
    keyCharacters: ['Tadeusz Soplica', 'Ksiądz Robak', 'Sędzia', 'Zosia', 'Hrabia'],
    motifs: ['ojczyzna', 'tradycja', 'przemiana', 'zgoda narodowa'],
    ckeHook:
      'Zwróć uwagę na przemianę Jacka Soplicy z hulaki w cichego emisariusza księdza Robaka oraz rolę Inwokacji.',
    chapterId: 'pol_ch02',
  },
  {
    id: 'opowiesc_wigilijna',
    title: 'Opowieść wigilijna',
    author: 'Charles Dickens',
    epochOrGenre: 'Opowiadanie wigilijne',
    summary:
      'Skąpy kupiec Ebenezer Scrooge w noc wigilijną spotyka ducha wspólnika i trzy duchy świąt. Widok dawnych błędów i przyszłości przemienia go w hojnego człowieka.',
    keyCharacters: ['Ebenezer Scrooge', 'Jakub Marley', 'Bob Cratchit', 'Mały Tim'],
    motifs: ['przemiana', 'miłosierdzie', 'rodzina', 'samotność'],
    ckeHook:
      'Na egzaminie zestaw przemianę Scrooge’a przed i po wizycie duchów, podając konkretny gest pomocy rodzinie Cratchitów.',
    chapterId: 'pol_ch01',
  },
  {
    id: 'latarnik',
    title: 'Latarnik',
    author: 'Henryk Sienkiewicz',
    epochOrGenre: 'Nowela',
    summary:
      'Stary polski emigrant i tułacz Józef Skawiński znajduje upragniony spokój jako latarnik w Aspinwall. Zaczytany w „Panu Tadeuszu” zapomina zapalić latarnię i znów rusza w drogę.',
    keyCharacters: ['Józef Skawiński', 'Konsul Falconbridge', 'Izaak'],
    motifs: ['tęsknota za ojczyzną', 'tułaczka', 'obowiązek', 'siła książki'],
    ckeHook:
      'Kluczowy na E8 jest moment lektury „Pana Tadeusza”: książka budzi w Skawińskim miłość do ojczyzny silniejszą niż zmęczenie życiem.',
    chapterId: 'pol_ch02',
  },
  {
    id: 'quo_vadis',
    title: 'Quo vadis',
    author: 'Henryk Sienkiewicz',
    epochOrGenre: 'Powieść historyczna',
    summary:
      'Rzymski patrycjusz Marek Winicjusz zakochuje się w chrześcijance Ligii w czasach prześladowań za Nerona. Dzięki miłości i naukom świętego Piotra przechodzi głęboką przemianę.',
    keyCharacters: ['Marek Winicjusz', 'Ligia', 'Petroniusz', 'Neron', 'Święty Piotr'],
    motifs: ['miłość', 'wiara', 'przemiana', 'dobro i zło'],
    ckeHook:
      'Zwróć uwagę na kontrast między zepsutym dworem Nerona a wspólnotą chrześcijan oraz przemianę dumnego Winicjusza.',
    chapterId: 'pol_ch03',
  },
  {
    id: 'artysta',
    title: 'Artysta',
    author: 'Sławomir Mrożek',
    epochOrGenre: 'Opowiadanie satyryczne',
    summary:
      'Ambitny Kogut zgłasza się do cyrku, udając przed dyrektorem, że potrafi ryczeć jak lew. Gdy ma zademonstrować talent, jego duma i udawanie prowadzą do kompromitacji.',
    keyCharacters: ['Kogut', 'Dyrektor cyrku', 'Lis'],
    motifs: ['ambicja', 'pozory', 'groteska', 'fałsz'],
    ckeHook:
      'Na E8 opisz Koguta jako symbol wygórowanych ambicji i pogoni za pozorami zamiast bycia sobą.',
    chapterId: 'pol_ch01',
  },
];
