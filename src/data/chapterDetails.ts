// Szczegóły działów Polskiego i Angielskiego pokazywane na kartach w zakładce Nauka.
// Treści wymagają przeglądu polonisty / anglisty (opisy ogólne, bez wiążących dat i liczb).

export interface ChapterDetails {
  about: string;
  topics: string[];
  onExam: string;
}

export const CHAPTER_DETAILS: Record<string, ChapterDetails> = {
  pol_ch01: {
    about:
      'Pierwsza porcja lektur obowiązkowych: bohaterowie, wydarzenia, problematyka i przesłanie każdej z nich. Uczysz się streszczać, charakteryzować postacie i rozpoznawać motywy.',
    topics: ['Bohaterowie i ich cechy', 'Miejsce i czas akcji', 'Problematyka i przesłanie', 'Cytaty i fakty z treści'],
    onExam: 'Pytania zamknięte o treść lektury oraz wypowiedź pisemna odwołująca się do lektury.',
  },
  pol_ch02: {
    about:
      'Dramat, epika i poezja: komedia, ballada, epopeja i liryka renesansowa. Poznajesz cechy gatunków oraz sposób, w jaki autorzy przedstawiają bohaterów i wartości.',
    topics: ['Cechy komedii i ballady', 'Bohaterowie dramatu i epopei', 'Liryka – podmiot, adresat, obrazy', 'Epoki i konteksty historyczne'],
    onExam: 'Rozpoznawanie gatunku, funkcji środków wyrazu i argumentowanie na podstawie lektury.',
  },
  pol_ch03: {
    about:
      'Lektury z klas IV–VI, mity i najczęstsze motywy literackie (przyjaźń, wędrówka, bohater, walka dobra ze złem). Uczysz się porównywać utwory i rozpoznawać motywy.',
    topics: ['Motyw przyjaźni i wędrówki', 'Mity i ich znaczenie', 'Frazeologizmy z mitów', 'Porównywanie bohaterów'],
    onExam: 'Odwołania do lektur i motywów w rozprawce oraz pytania o związki frazeologiczne.',
  },
  pol_ch04: {
    about:
      'Praca z tekstem literackim i nieliterackim: główna myśl, wnioskowanie, funkcja środków stylistycznych, rozróżnianie faktów i opinii.',
    topics: ['Główna myśl i temat tekstu', 'Fakt a opinia', 'Środki stylistyczne i ich funkcje', 'Rodzaje i gatunki literackie'],
    onExam: 'Zadania zamknięte i krótkie odpowiedzi do fragmentów tekstu.',
  },
  pol_ch05: {
    about:
      'Części mowy, ich odmiana i budowa wyrazów. Uczysz się rozpoznawać formy, tworzyć wyrazy pokrewne oraz dobierać synonimy i antonimy.',
    topics: ['Odmiana rzeczownika, czasownika, przymiotnika', 'Imiesłowy', 'Rdzeń, przedrostek, przyrostek', 'Synonimy, antonimy, rodziny wyrazów'],
    onExam: 'Zadania na rozpoznanie formy gramatycznej, budowy wyrazu i poprawności językowej.',
  },
  pol_ch06: {
    about:
      'Budowa zdania pojedynczego i złożonego, analiza części zdania i zasady stawiania przecinków.',
    topics: ['Podmiot i orzeczenie', 'Okolicznik, dopełnienie, przydawka', 'Zdania współrzędne i podrzędne', 'Przecinek w zdaniu złożonym'],
    onExam: 'Rozpoznawanie typu zdania, wykresy zdań i poprawność interpunkcyjna.',
  },
  pol_ch07: {
    about:
      'Pisanie krótkich i dłuższych form: zaproszenie, ogłoszenie, opowiadanie i rozprawka. Uczysz się planu wypowiedzi, tezy, argumentów oraz poprawnego zapisu.',
    topics: ['Zaproszenie i ogłoszenie', 'Teza, argument, przykład', 'Kompozycja opowiadania', 'Poprawność językowa i zapis'],
    onExam: 'Dłuższa wypowiedź pisemna oceniana za treść, kompozycję, język i zapis.',
  },
  eng_ch01: {
    about:
      'Podstawowe czasy: kiedy użyć Present Simple i Continuous, Past Simple i Continuous oraz jak tworzyć zdania, pytania i przeczenia. Osobno ćwiczysz czasowniki nieregularne.',
    topics: ['Present Simple i Continuous', 'Past Simple i Continuous', 'Pytania i przeczenia', 'Czasowniki nieregularne'],
    onExam: 'Uzupełnianie luk właściwą formą czasownika i wybór poprawnego czasu w zdaniu.',
  },
  eng_ch02: {
    about:
      'Porównywanie osób i rzeczy oraz wyrażanie obowiązku, zakazu, rady i możliwości za pomocą czasowników modalnych.',
    topics: ['Stopień wyższy i najwyższy', 'as … as, too, enough', 'must, have to, should', 'can, could, may'],
    onExam: 'Zadania wyboru i transformacje zdań z użyciem stopniowania i czasowników modalnych.',
  },
  eng_ch03: {
    about:
      'Słownictwo tematyczne z podstawy programowej oraz najczęstsze kolokacje i czasowniki frazowe, razem z przykładami użycia.',
    topics: ['Dom i szkoła', 'Praca i zakupy', 'Życie codzienne', 'Phrasal verbs i kolokacje'],
    onExam: 'Dobieranie słów do luk i rozpoznawanie znaczenia wyrażeń w kontekście.',
  },
  eng_ch04: {
    about:
      'Poprawne uzupełnianie luk, przekształcanie zdań bez zmiany znaczenia oraz szyk wyrazów w zdaniu.',
    topics: ['Uzupełnianie luk', 'Transformacje zdań', 'Formy czasowników', 'Szyk zdania'],
    onExam: 'Transformacje i zadania z lukami sprawdzające znajomość struktur.',
  },
  eng_ch05: {
    about:
      'Czytanie krótkich tekstów: wyszukiwanie informacji, dobieranie zdań do luk, rozpoznawanie spójności i parafraz.',
    topics: ['Główna myśl tekstu', 'Szukanie konkretnych informacji', 'Zdania do luk', 'Parafrazy'],
    onExam: 'Zadania na rozumienie tekstów pisanych: prawda/fałsz, dobieranie i wybór wielokrotny.',
  },
  eng_ch06: {
    about:
      'Typowe reakcje w rozmowie: pytanie o informacje, prośby, propozycje, zgoda, odmowa i uprzejme odpowiedzi.',
    topics: ['Pytanie o informacje', 'Prośby i propozycje', 'Zgoda i odmowa', 'Uprzejme reakcje'],
    onExam: 'Dobór właściwej reakcji w krótkich dialogach.',
  },
};
