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
    keyCharacters: ['Rudy', 'Alek', 'Zośka', 'Maciej'],
    motifs: ['przyjaźń', 'bohaterstwo', 'wolność', 'poświęcenie'],
    ckeHook:
      'Na egzaminie zwróć uwagę na motyw poświęcenia dla ojczyzny. Przywołaj konkretne wydarzenie z życia bohaterów.',
    chapterId: 'pol_ch01',
  },
  {
    id: 'maly_ksiaze',
    title: 'Mały Książę',
    author: 'Antoine de Saint-Exupéry',
    epochOrGenre: 'Bajka filozoficzna, literatura dla dzieci',
    summary:
      'Mały chłopiec podróżuje po różnych planetach i spotyka dziwne postacie. Uczy się, że najważniejsze są relacje i odpowiedzialność za innych.',
    keyCharacters: ['Mały Książę', 'Lis', 'Róża', 'Pilota'],
    motifs: ['odpowiedzialność', 'przyjaźń', 'miłość', 'samotność'],
    ckeHook:
      'Na E8 często pojawia się pytanie o morał bajki. Pomyśl o tym, co Mały Książę zrozumiał dzięki Lisowi.',
    chapterId: 'pol_ch01',
  },
  {
    id: 'zemsta',
    title: 'Zemsta',
    author: 'Aleksander Fredro',
    epochOrGenre: 'Komedia, dramat',
    summary:
      'Dwie skłócone rodziny walczą o mur graniczny między swoimi posiadłościami. Kłótnia kończy się ślubem młodych bohaterów.',
    keyCharacters: ['Cześnik', 'Rejent', 'Klara', 'Wacław'],
    motifs: ['konflikt', 'przebaczenie', 'miłość', 'humor'],
    ckeHook:
      'W komedii szukaj komizmu sytuacji i charakterów. Zastanów się, dlaczego bohaterowie się kłócą.',
    chapterId: 'pol_ch02',
  },
  {
    id: 'balladyna',
    title: 'Balladyna',
    author: 'Juliusz Słowacki',
    epochOrGenre: 'Dramat romantyczny, ballada',
    summary:
      'Balladyna, chcąc zdobyć władzę, popełnia zbrodnię i traci wszystko. Jej siostra Alina ginie z ręki siostry.',
    keyCharacters: ['Balladyna', 'Alina', 'Fon Kostryn', 'Goplana'],
    motifs: ['zbrodnia', 'kara', 'władza', 'zazdrość'],
    ckeHook:
      'W dramacie romantycznym zwróć uwagę na konflikt dobra i zła. Przywołaj scenę, w której Balladyna popełnia zbrodnię.',
    chapterId: 'pol_ch02',
  },
  {
    id: 'dziady_cz_ii',
    title: 'Dziady cz. II',
    author: 'Adam Mickiewicz',
    epochOrGenre: 'Dramat romantyczny, misterium',
    summary:
      'Uczniowie odprawiają obrzęd dziadów, aby uwolnić dusze zmarłych. Widzą duchy i słyszą ich historie.',
    keyCharacters: ['Gustaw', 'Ksiądz', 'Duchy', 'Uczniowie'],
    motifs: ['śmierć', 'duchy', 'wiara', 'samotność'],
    ckeHook:
      'W balladzie i misterium szukaj elementów ludowych i romantycznych. Zastanów się, dlaczego bohaterowie odprawiają obrzęd.',
    chapterId: 'pol_ch02',
  },
  {
    id: 'pan_tadeusz',
    title: 'Pan Tadeusz',
    author: 'Adam Mickiewicz',
    epochOrGenre: 'Epopeja narodowa, poemat',
    summary:
      'Epopeja opisuje życie szlachty polskiej na Litwie przed i podczas napoleońskich wojen. Opowiada o tęsknocie za ojczyzną i przywiązaniu do tradycji.',
    keyCharacters: ['Tadeusz', 'Zosia', 'Hrabia', 'Sędzia'],
    motifs: ['ojczyzna', 'tradycja', 'miłość', 'gościnność'],
    ckeHook:
      'W epopei narodowej szukaj opisów przyrody i obyczajów szlacheckich. Zastanów się, co bohaterowie robią dla ojczyzny.',
    chapterId: 'pol_ch02',
  },
  {
    id: 'opowiesc_wigilijna',
    title: 'Opowieść wigilijna',
    author: 'Charles Dickens',
    epochOrGenre: 'Nowela, literatura bożonarodzeniowa',
    summary:
      'Skąpy kupiec Ebenezer Scrooge spotyka trzy duchy, które pokazują mu jego życie. Zmienia się i staje się dobrym człowiekiem.',
    keyCharacters: ['Ebenezer Scrooge', 'Duch Marleya', 'Bob Cratchit', 'Mały Tim'],
    motifs: ['przemiana', 'miłosierdzie', 'rodzina', 'święta'],
    ckeHook:
      'W noweli szukaj przemiany bohatera. Przywołaj moment, w którym Scrooge zrozumiał swoje błędy.',
    chapterId: 'pol_ch01',
  },
  {
    id: 'latarnik',
    title: 'Latarnik',
    author: 'Henryk Sienkiewicz',
    epochOrGenre: 'Nowela, literatura realizmu',
    summary:
      'Latarnik Skawiński pełni służbę na latarni morskiej i czeka na powrót ukochanej. Jego życie toczy się w samotności i tęsknocie.',
    keyCharacters: ['Skawiński', 'Jankiel', 'Kuzynka', 'Mareczek'],
    motifs: ['samotność', 'tęsknota', 'obowiązek', 'miłość'],
    ckeHook:
      'W noweli zwróć uwagę na psychologię bohatera. Zastanów się, dlaczego Skawiński nie opuszcza latarni.',
    chapterId: 'pol_ch02',
  },
  {
    id: 'quo_vadis',
    title: 'Quo vadis',
    author: 'Henryk Sienkiewicz',
    epochOrGenre: 'Powieść historyczna',
    summary:
      'Akim, chrześcijanin, zakochuje się w Ligii, pięknej dziewczynie z możnych rodów. Akcja toczy się w czasach cesarza Nerona.',
    keyCharacters: ['Winicjusz', 'Ligii', 'Piotr', 'Neron'],
    motifs: ['miłość', 'wiara', 'władza', 'poświęcenie'],
    ckeHook:
      'W powieści historycznej szukaj tła historycznego. Zastanów się, jak wiara bohaterów wpływa na ich decyzje.',
    chapterId: 'pol_ch03',
  },
  {
    id: 'artysta',
    title: 'Artysta',
    author: 'Sławomir Mrożek',
    epochOrGenre: 'Opowiadanie absurdalne, teatr absurdu',
    summary:
      'Kogut marzy o występie w cyrku, ale jego marzenia nie spełniają się. Opowiadanie pokazuje bezsens ludzkich ambicji.',
    keyCharacters: ['Kogut', 'Kury', 'Właściciel cyrku'],
    motifs: ['absurd', 'marzenia', 'wolność', 'komizm'],
    ckeHook:
      'W opowiadaniu absurdalnym szukaj elementów groteski i absurdalnych sytuacji. Zastanów się, co autor chce przez to powiedzieć.',
    chapterId: 'pol_ch01',
  },
];
