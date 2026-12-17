import type { BentoTheoryCard } from '../types/domain';

export interface PolishLekturaPassport {
  id: string;
  chapterId: 'pol_ch01' | 'pol_ch02' | 'pol_ch03';
  title: string;
  subtitle: string;
  skillTags: string[];
  theory: BentoTheoryCard[];
}

export const POLISH_LEKTURY_PASSPORTS: readonly PolishLekturaPassport[] = [
  // =========================================================================
  // pol_ch01 — Lektury obowiązkowe — część 1
  // =========================================================================
  {
    id: 'pol_lektura_opowiesc_wigilijna',
    chapterId: 'pol_ch01',
    title: 'Paszport: Opowieść wigilijna',
    subtitle: 'Charles Dickens · opowiadanie · przemiana wewnętrzna',
    skillTags: ['opowiesc_wigilijna', 'dickens', 'scrooge'],
    theory: [
      {
        id: 'essence',
        title: 'Streszczenie fabuły w pigułce',
        subtitle: 'Od zgorzkniałego skąpca do hojnego opiekuna rodziny Cratchitów',
        bullets: [
          '**Punkt wyjścia:** Ebenezer Scrooge to samotny, chciwy londyński kupiec, który pogardza świętami Bożego Narodzenia, biednymi oraz własnym siostrzeńcem Fredem.',
          '**Ostrzeżenie Marleya:** W noc wigilijną Scrooge’a odwiedza zjawa zmarłego wspólnika Jakuba Marleya w ciężkich łańcuchach wykutych z chciwości i obojętności.',
          '**Trzy Duchy:** Duch Wigilijnej Przeszłości ukazuje samotne dzieciństwo i utraconą miłość (Bellę); Duch Teraźniejszości — biedny, lecz pełen ciepła dom Boba Cratchita i chorego Małego Tima; Duch Przyszłości — opuszczony grób samego Scrooge’a.',
          '**Finał i przemiana:** Przerażony wizją Scrooge budzi się w dzień Bożego Narodzenia odmieniony: wysyła Cratchitom wielkiego indyka, podnosi Bobowi pensję, godzi się z siostrzeńcem i otacza Małego Tima opieką.',
        ],
      },
      {
        id: 'formulas',
        title: 'Bohaterowie i kluczowe motywy',
        subtitle: 'Najważniejsze postacie i tematy do wykorzystania na E8',
        formulas: [
          {
            name: 'Ebenezer Scrooge — przemiana i odkupienie',
            latex: 'Chciwy, samotny skąpiec → konfrontacja z przeszłością i śmiercią → hojny, empatyczny człowiek',
            whenToUse: 'Do tematów o drugiej szansie, naprawianiu błędów, sile empatii i skutkach egoizmu.',
          },
          {
            name: 'Rodzina Cratchitów i Mały Tim — ubóstwo vs bliskość',
            latex: 'Skromny dom + wzajemna miłość > bogactwo bez życzliwości (Scrooge przed przemianą)',
            whenToUse: 'Gdy temat dotyczy prawdziwych wartości, rodziny, wdzięczności lub pomocy słabszym.',
          },
          {
            name: 'Duch Jakuba Marleya i trzy Zjawy — przestroga moralna',
            latex: 'Łańcuchy Marleya = symbol grzechów egoizmu, które człowiek sam sobie wykuwa za życia',
            whenToUse: 'Przy omawianiu odpowiedzialności za własne czyny i wpływu ostrzeżeń na bohatera.',
          },
        ],
      },
      {
        id: 'example',
        title: 'Argument na E8 krok po kroku',
        subtitle: 'Teza: „Prawdziwa przemiana człowieka jest możliwa dzięki zrozumieniu własnych błędów.”',
        steps: [
          {
            stepNumber: 1,
            title: 'Postaw argument',
            content: 'Człowiek może zmienić swoje postępowanie, jeśli dostrzeże krzywdę, jaką wyrządza innym i samemu sobie.',
            equations: ['Argument: Konfrontacja z konsekwencjami własnego egoizmu skłania do zmiany postawy.'],
          },
          {
            stepNumber: 2,
            title: 'Przywołaj konkret z lektury',
            content: 'Ebenezer Scrooge po wizycie trzech duchów dostrzega swoją samotność, biedę rodziny Boba Cratchita oraz własny zapomniany grób.',
            equations: ['Przykład: Scrooge w poranek Bożego Narodzenia wysyła Cratchitom indyka i podnosi Bobowi pensję.'],
          },
          {
            stepNumber: 3,
            title: 'Sformułuj wniosek częściowy',
            content: 'Połącz przykład z tezą — nawet głęboko zakorzeniona chciwość ustępuje, gdy bohater zrozumie wartość drugiego człowieka.',
            equations: ['Wniosek: Przemiana Scrooge’a dowodzi, że nigdy nie jest za późno na naprawę relacji z ludźmi.'],
          },
        ],
      },
      {
        id: 'trap',
        title: 'Najczęstsza pułapka CKE na tej lekturze',
        subtitle: 'Mylenie kolejności duchów i imienia wspólnika',
        trap: {
          wrongTitle: 'ŹLE (błąd rzeczowy)',
          wrongMath: '„Duch Przyszłości pokazał dzieciństwo Scrooge’a, a jego pracownik nazywał się Marley.”',
          wrongNote: 'Dzieciństwo ukazał Duch Wigilijnej Przeszłości, a Jakub Marley był zmarłym wspólnikiem, nie pracownikiem.',
          rightTitle: 'DOBRZE (precyzyjne fakty)',
          rightMath: 'Przeszłość (dzieciństwo) → Teraźniejszość (dom Boba Cratchita) → Przyszłość (grób Scrooge’a)',
          rightNote: 'Zapamiętaj też różnicę: pracownik Scrooge’a to Bob Cratchit, a siostrzeniec to Fred.',
        },
      },
    ],
  },
  {
    id: 'pol_lektura_kamienie_na_szaniec',
    chapterId: 'pol_ch01',
    title: 'Paszport: Kamienie na szaniec',
    subtitle: 'Aleksander Kamiński · literatura faktu · Szare Szeregi',
    skillTags: ['kamienie_na_szaniec', 'kaminski', 'szare_szeregi', 'arsenal'],
    theory: [
      {
        id: 'essence',
        title: 'Streszczenie fabuły w pigułce',
        subtitle: 'Prawdziwe losy Rudego, Alka i Zośki w okupowanej Warszawie',
        bullets: [
          '**Młodość przed wojną:** Jan Bytnar (Rudy), Maciej Aleksy Dawidowski (Alek) i Tadeusz Zawadzki (Zośka) to maturzyści warszawskiego liceum im. Stefana Batorego, harcerze z drużyny „Buki”.',
          '**Mały Sabotaż („Wawer”):** Po wybuchu II wojny światowej chłopcy malują kotwice Polski Walczącej, zrywają hitlerowskie flagi, rozbijają witryny fotografów i zdejmują niemiecką tablicę z pomnika Kopernika (akcja Alka).',
          '**Akcja pod Arsenałem (26 III 1943):** Po aresztowaniu i brutalnym przesłuchiwaniu Rudego przez Gestapo na Pawiaku, Zośka organizuje zbrojną akcję odbicia przyjaciela podczas przewozu więźniów.',
          '**Cena wolności:** Skatowany Rudy i ciężko ranny w akcji Alek umierają tego samego dnia (30 III 1943); Zośka ginie kilka miesięcy później podczas ataku na strażnicę w Sieczychach.',
        ],
      },
      {
        id: 'formulas',
        title: 'Bohaterowie i kluczowe motywy',
        subtitle: 'Rozróżniaj pseudonimy, charaktery i główne czyny',
        formulas: [
          {
            name: 'Rudy (Jan Bytnar) — intelekt i niezłomność',
            latex: 'Wynalazca Małego Sabotażu (wieczne pióro) + nie wydał nikogo mimo tortur Gestapo',
            whenToUse: 'Do tematów o sile ducha, wierności ideałom i odporności psychicznej.',
          },
          {
            name: 'Alek (Maciej Aleksy Dawidowski) — odwaga i czyn',
            latex: 'Usunięcie niemieckiej tablicy z pomnika Kopernika + śmiertelna rana pod Arsenałem',
            whenToUse: 'Gdy piszesz o brawurowej odwadze, poświęceniu dla przyjaciela i patriotyzmie.',
          },
          {
            name: 'Zośka (Tadeusz Zawadzki) — przywództwo i braterstwo',
            latex: 'Naturalny lider grupy + dowódca przygotowań do akcji odbicia Rudego pod Arsenałem',
            whenToUse: 'Do tematów o odpowiedzialności za innych, przyjaźni i dojrzewaniu w czasie wojny.',
          },
        ],
      },
      {
        id: 'example',
        title: 'Argument na E8 krok po kroku',
        subtitle: 'Teza: „Prawdziwa przyjaźń wymaga gotowości do najwyższego poświęcenia.”',
        steps: [
          {
            stepNumber: 1,
            title: 'Postaw argument',
            content: 'Prawdziwi przyjaciele nie zostawiają bliskiej osoby w śmiertelnym niebezpieczeństwie i potrafią zaryzykować własne życie, by ją ocalić.',
            equations: ['Argument: Wierność w przyjaźni sprawdza się w godzinie największej próby.'],
          },
          {
            stepNumber: 2,
            title: 'Przywołaj konkret z lektury',
            content: 'Gdy Gestapo aresztowało i skatowało Rudego, Zośka i Alek z oddziału Grup Szturmowych przeprowadzili 26 marca 1943 r. akcję pod Arsenałem, by go odbić.',
            equations: ['Przykład: Odbicie Rudego pod Arsenałem mimo przewagi wroga i śmiertelnego ryzyka dla Alka.'],
          },
          {
            stepNumber: 3,
            title: 'Sformułuj wniosek częściowy',
            content: 'Alek oddał życie w walce o wolność druha, co stanowi najpełniejszy dowód braterstwa.',
            equations: ['Wniosek: Postawa bohaterów dowodzi, że przyjaźń bywa cenniejsza niż własne bezpieczeństwo.'],
          },
        ],
      },
      {
        id: 'trap',
        title: 'Najczęstsza pułapka CKE na tej lekturze',
        subtitle: 'Mylenie pseudonimów i przypisywanie czynów złemu bohaterowi',
        trap: {
          wrongTitle: 'ŹLE (pomylone postacie)',
          wrongMath: '„Zośka był torturowany na Pawiaku, a Rudy zdjął tablicę z pomnika Kopernika.”',
          wrongNote: 'Torturowany był Rudy (Jan Bytnar), a tablicę z pomnika Kopernika zdjął Alek (Maciej Aleksy Dawidowski).',
          rightTitle: 'DOBRZE (pewne dopasowanie)',
          rightMath: 'Rudy = tortury i odbicie | Alek = pomnik Kopernika | Zośka = lider i organizator akcji',
          rightNote: 'Pamiętaj też, że utwór to literatura faktu (powieść dokumentalna), nie fikcja literacka.',
        },
      },
    ],
  },
  {
    id: 'pol_lektura_maly_ksiaze',
    chapterId: 'pol_ch01',
    title: 'Paszport: Mały Książę',
    subtitle: 'Antoine de Saint-Exupéry · powiastka filozoficzna · relacje',
    skillTags: ['maly_ksiaze', 'saint_exupery', 'exupery'],
    theory: [
      {
        id: 'essence',
        title: 'Streszczenie fabuły w pigułce',
        subtitle: 'Podróż chłopca z asteroidy B-612 w poszukiwaniu sensu przyjaźni',
        bullets: [
          '**Spotkanie na Saharze:** Pilot, którego samolot rozbił się na pustyni, spotyka tajemniczego chłopca z małej planety B-612 i rysuje mu baranka w skrzynce.',
          '**Róża i opuszczenie planety:** Mały Książę pielęgnował piękną, lecz kapryśną Różę. Zrażony jej próżnością, wyruszył w podróż przez sąsiednie asteroidy.',
          '**Galeria dorosłych:** Chłopiec odwiedza planety Króla, Próżnego, Pijaka, Bankiera, Latarnika i Geografa — poznaje ludzką pogoń za władzą, liczbami i pozorami.',
          '**Nauka Lisa na Ziemi:** Lis wyjaśnia chłopcu, czym jest „oswojenie” (*„Dobrze widzi się tylko sercem”*). Mały Książę rozumie wyjątkowość swojej Róży i wraca na B-612 dzięki ukąszeniu żmii.',
        ],
      },
      {
        id: 'formulas',
        title: 'Bohaterowie i kluczowe motywy',
        subtitle: 'Symbole i prawdy życiowe w powiastce filozoficznej',
        formulas: [
          {
            name: 'Lis i „oswojenie” — istota przyjaźni',
            latex: 'Oswoić = stworzyć więzy i stać się odpowiedzialnym na zawsze za bliską osobę',
            whenToUse: 'Do tematów o przyjaźni, miłości, odpowiedzialności i czasie poświęcanym innym.',
          },
          {
            name: 'Róża — piękno, duma i wyjątkowość',
            latex: 'Miliony identycznych róż w ogrodzie vs jedna Róża na B-612 (wyjątkowa przez troskę)',
            whenToUse: 'Gdy analizujesz, dlaczego relacje i wspólny czas nadają rzeczom prawdziwą wartość.',
          },
          {
            name: 'Dorośli na asteroidach — krytyka powierzchowności',
            latex: 'Świat liczb i pozorów (Bankier, Próżny, Król) vs wrażliwość dziecka (Mały Książę, Pilot)',
            whenToUse: 'Do tematów o dorastaniu, konsumpcjonizmie i utracie dziecięcej wyobraźni.',
          },
        ],
      },
      {
        id: 'example',
        title: 'Argument na E8 krok po kroku',
        subtitle: 'Teza: „O wartości relacji decyduje czas i troska poświęcona drugiemu człowiekowi.”',
        steps: [
          {
            stepNumber: 1,
            title: 'Postaw argument',
            content: 'Bliskość nie rodzi się sama — wymaga codziennego zaangażowania, cierpliwości i wzięcia odpowiedzialności za drugą osobę.',
            equations: ['Argument: Więź międzyludzka nabiera sensu dzięki trosce i wspólnie spędzonemu czasowi.'],
          },
          {
            stepNumber: 2,
            title: 'Przywołaj konkret z lektury',
            content: 'Mały Książę dopiero po rozmowie z Lisem i zobaczeniu ogrodu pełnego róż zrozumiał, że jego Róża jest jedyna na świecie, bo to ją podlewał i osłaniał przed wiatrem.',
            equations: ['Przykład: Nauka Lisa o „oswojeniu” uświadamia chłopcu odpowiedzialność za pozostawioną Różę.'],
          },
          {
            stepNumber: 3,
            title: 'Sformułuj wniosek częściowy',
            content: 'Chłopiec decyduje się wrócić na swoją planetę, ponieważ prawdziwe uczucie zobowiązuje do wierności.',
            equations: ['Wniosek: „Mały Książę” pokazuje, że „dobrze widzi się tylko sercem”, a miłość mierzy się troską.'],
          },
        ],
      },
      {
        id: 'trap',
        title: 'Najczęstsza pułapka CKE na tej lekturze',
        subtitle: 'Gatunek utworu i rola dorosłych na planetach',
        trap: {
          wrongTitle: 'ŹLE (błędny gatunek i interpretacja)',
          wrongMath: '„Mały Książę to baśń dla dzieci o podróżach kosmicznych.”',
          wrongNote: 'To powiastka filozoficzna o sensie życia, przyjaźni i odpowiedzialności, skierowana również do dorosłych.',
          rightTitle: 'DOBRZE (gatunek i sens)',
          rightMath: 'Powiastka filozoficzna — metafory (róża, lis, baobaby, baranek) niosą uniwersalne prawdy',
          rightNote: 'Pamiętaj, że jedynym dorosłym, którego Mały Książę szanował na planetach, był sumienny Latarnik.',
        },
      },
    ],
  },
  {
    id: 'pol_lektura_artysta',
    chapterId: 'pol_ch01',
    title: 'Paszport: Artysta',
    subtitle: 'Sławomir Mrożek · groteskowe opowiadanie · ambicja i autentyczność',
    skillTags: ['artysta', 'mrozek'],
    theory: [
      {
        id: 'essence',
        title: 'Streszczenie fabuły w pigułce',
        subtitle: 'Krótka przypowieść o Kogucie, który chciał zostać lwem',
        bullets: [
          '**Marzenie o sławie:** Kogut czyta ogłoszenie o naborze zwierząt do cyrku i postanawia zostać wielkim artystą.',
          '**Przesadna ambicja:** Podczas rozmowy z Dyrektorem cyrku Kogut wstydzi się swojej natury i przedstawia się jako Lew, licząc na wyższą pozycję i podziw.',
          '**Kompromitacja na próbie:** Dyrektor każe „lwowi” zaryczeć. Kogut potrafi jednak tylko zapiać („kukuryku!”), co natychmiast demaskuje jego kłamstwo.',
          '**Puenta Lisa:** Gdy Kogut odchodzi zawiedziony, trzeźwo myślący Lis zauważa, że Kogut mógł przynajmniej udawać ptaka albo… pozostać sobą, zamiast silić się na kogoś większego.',
        ],
      },
      {
        id: 'formulas',
        title: 'Bohaterowie i kluczowe motywy',
        subtitle: 'Krótkie opowiadanie pełne uniwersalnych sensów na E8',
        formulas: [
          {
            name: 'Kogut — ślepa ambicja i brak samokrytycyzmu',
            latex: 'Pogarda dla własnej natury + udawanie kogoś innego → ośmieszenie i porażka',
            whenToUse: 'Do tematów o autentyczności, kompleksach, marzeniach ponad miarę i samoakceptacji.',
          },
          {
            name: 'Lis — zdrowy rozsądek i ironia',
            latex: 'Chłodny obserwator, który bezlitośnie punktuje fałsz i pozory Koguta',
            whenToUse: 'Gdy analizujesz funkcję kontrastu między marzycielem a realistą.',
          },
          {
            name: 'Groteska i parabola — cechy gatunkowe',
            latex: 'Zwierzęta w ludzkich rolach (cyrk, ambicje) = uniwersalna przestroga dla ludzi',
            whenToUse: 'W zadaniach o środkach komizmu, ironii i przenośnym znaczeniu opowiadania.',
          },
        ],
      },
      {
        id: 'example',
        title: 'Argument na E8 krok po kroku',
        subtitle: 'Teza: „Udawanie kogoś, kim się nie jest, prowadzi do porażki.”',
        steps: [
          {
            stepNumber: 1,
            title: 'Postaw argument',
            content: 'Człowiek, który z powodu wygórowanej ambicji odrzuca własną tożsamość, prędzej czy później traci wiarygodność.',
            equations: ['Argument: Fałszywa autoprezentacja nie zastąpi prawdziwych kompetencji.'],
          },
          {
            stepNumber: 2,
            title: 'Przywołaj konkret z lektury',
            content: 'Kogut w opowiadaniu „Artysta” podał się przed Dyrektorem cyrku za lwa, ale podczas próby głosu wydał z siebie jedynie pianie i stracił pracę.',
            equations: ['Przykład: Próba zaryczenia kończy się „kukuryku” i odrzuceniem Koguta przez Dyrektora.'],
          },
          {
            stepNumber: 3,
            title: 'Sformułuj wniosek częściowy',
            content: 'Zamiast szukać uznania przez pozory, bohater powinien docenić własne naturalne talenty.',
            equations: ['Wniosek: Historia Koguta przestrzega przed ślepą ambicją oderwaną od rzeczywistości.'],
          },
        ],
      },
      {
        id: 'trap',
        title: 'Najczęstsza pułapka CKE na tej lekturze',
        subtitle: 'Odczytanie dosłowne zamiast przenośnego',
        trap: {
          wrongTitle: 'ŹLE (dosłowne streszczenie)',
          wrongMath: '„Utwór opowiada o śmiesznym kogucie, który chciał pracować w cyrku.”',
          wrongNote: 'Opowiadanie Mrożka ma sens alegoryczny i satyryczny — dotyczy ludzkiej pychy i braku akceptacji siebie.',
          rightTitle: 'DOBRZE (odczytanie sensu)',
          rightMath: 'Kogut = człowiek zaślepiony ambicją, który wstydzi się być sobą i przegrywa w zderzeniu z prawdą',
          rightNote: 'Zwróć uwagę na ironię w tytule „Artysta” — Kogut uważa się za wielkiego twórcę, zanim cokolwiek osiągnął.',
        },
      },
    ],
  },

  // =========================================================================
  // pol_ch02 — Lektury obowiązkowe — część 2 i liryka
  // =========================================================================
  {
    id: 'pol_lektura_zemsta',
    chapterId: 'pol_ch02',
    title: 'Paszport: Zemsta',
    subtitle: 'Aleksander Fredro · komedia · sarmackie wady i zgoda',
    skillTags: ['zemsta', 'fredro', 'czesnik', 'rejent', 'papkin'],
    theory: [
      {
        id: 'essence',
        title: 'Streszczenie fabuły w pigułce',
        subtitle: 'Spór o mur graniczny między Cześnikiem a Rejentem',
        bullets: [
          '**Sąsiedzki konflikt:** Porywczy Cześnik Raptusiewicz i pozornie pobożny Rejent Milczek mieszkają w jednym zamku i toczą zażartą wojnę o stary mur graniczny.',
          '**Miłość ponad podziałami:** Podopieczna Cześnika, Klara, i syn Rejenta, Wacław, kochają się w tajemnicy i szukają sposobu na przełamanie uporu opiekunów.',
          '**Intrygi i podstępy:** Rejent zmusza murarzy do naprawy muru, a potem chce ożenić Wacława z bogatą Podstoliną. Cześnik w odwecie (tytułowa zemsta) zmusza Wacława do ślubu z Klarą.',
          '**Zaskakująca zgoda:** Okazuje się, że ślub Wacława i Klary był ich wspólnym marzeniem, a Klara zachowuje majątek. Obaj sąsiedzi podają sobie ręce na zgodę („Zgoda, a Bóg wtedy rękę poda”).',
        ],
      },
      {
        id: 'formulas',
        title: 'Bohaterowie i kluczowe motywy',
        subtitle: 'Kontrast charakterów i trzy rodzaje komizmu',
        formulas: [
          {
            name: 'Cześnik Raptusiewicz vs Rejent Milczek',
            latex: 'Cześnik (porywczy, głośny, „Mocium panie”) vs Rejent (cichy, obłudny, „Niech się dzieje wola nieba”)',
            whenToUse: 'Do tematów o konflikcie, zacietrzewieniu, wadach narodowych i sile kompromisu.',
          },
          {
            name: 'Józef Papkin — komiczny samochwała',
            latex: '„Lew Północy” z gitarą i szpadą Artemizą, w rzeczywistości tchórzliwy i bez grosza',
            whenToUse: 'Gdy omawiasz komizm postaci, kłamstwo lub motyw miłości dworskiej w krzywym zwierciadle.',
          },
          {
            name: 'Trzy rodzaje komizmu w komedii',
            latex: 'Komizm postaci (Papkin) + komizm sytuacyjny (dyktowanie listu) + komizm słowny (powiedzonka)',
            whenToUse: 'W zadaniach testowych o budowie komedii i sposobach wywoływania śmiechu.',
          },
        ],
      },
      {
        id: 'example',
        title: 'Argument na E8 krok po kroku',
        subtitle: 'Teza: „Uparte trwanie w konflikcie szkodzi wszystkim, a zgoda przynosi ulgę.”',
        steps: [
          {
            stepNumber: 1,
            title: 'Postaw argument',
            content: 'Zacietrzewienie i chęć odwetu sprawiają, że ludzie marnują energię na walkę, zamiast szukać porozumienia.',
            equations: ['Argument: Ślepa chęć zemsty zaślepia bohaterów i krzywdzi ich bliskich.'],
          },
          {
            stepNumber: 2,
            title: 'Przywołaj konkret z lektury',
            content: 'W „Zemście” Cześnik i Rejent przez błahy mur graniczny niszczą spokój w zamku i próbują rozdzielić Klarę oraz Wacława, by dopiec sąsiadowi.',
            equations: ['Przykład: Dopiero niespodziewany ślub zakochanych zmusza obu zwaśnionych szlachciców do zgody.'],
          },
          {
            stepNumber: 3,
            title: 'Sformułuj wniosek częściowy',
            content: 'Finałowe pojednanie kończy wieloletni spór i przywraca ład w zamku.',
            equations: ['Wniosek: Komedia Fredry pokazuje, że wybaczenie jest mądrzejsze niż pielęgnowanie urazy.'],
          },
        ],
      },
      {
        id: 'trap',
        title: 'Najczęstsza pułapka CKE na tej lekturze',
        subtitle: 'Mylenie powiedzonek Cześnika i Rejenta',
        trap: {
          wrongTitle: 'ŹLE (pomylone cechy)',
          wrongMath: '„Rejent mówił Mocium panie, a Cześnik był cichy i pokorny.”',
          wrongNote: 'Jest dokładnie odwrotnie! „Mocium panie” to znak rozpoznawczy porywczego Cześnika.',
          rightTitle: 'DOBRZE (pewne dopasowanie)',
          rightMath: 'Cześnik = „Mocium panie” (ogień) | Rejent = „Niech się dzieje wola nieba” (pozorna pokora)',
          rightNote: 'Pamiętaj też o wierszu utworu: „Zemsta” jest napisana ośmiozgłoskowcem i ma podział na 4 akty.',
        },
      },
    ],
  },
  {
    id: 'pol_lektura_balladyna',
    chapterId: 'pol_ch02',
    title: 'Paszport: Balladyna',
    subtitle: 'Juliusz Słowacki · tragedia romantyczna · zbrodnia i kara',
    skillTags: ['balladyna', 'slowacki', 'alina', 'kirkor'],
    theory: [
      {
        id: 'essence',
        title: 'Streszczenie fabuły w pigułce',
        subtitle: 'Droga po koronę znaczona zbrodniami i sprawiedliwy sąd',
        bullets: [
          '**Krwawy konkurs:** Zamożny książę Kirkor szuka żony w chacie ubogiej Wdowy. Dwie córki — dumna Balladyna i dobra Alina — idą zbierać maliny: ta, która uzbiera pełny dzban, zostanie żoną księcia.',
          '**Pierwsza zbrodnia:** Gdy Alina zbiera więcej owoców, Balladyna zabija siostrę nożem. Na jej czole pojawia się nieusuwalna krwawa plama — znak winy.',
          '**Lawina zbrodni:** Aby ukryć prawdę i zdobyć władzę, Balladyna poślubia Kirkora, zdradza go z Kostrynem, morduje Pustelnika i Grabca, wypędza matkę, a potem truje samego Kostryna.',
          '**Sąd i kara:** Zostawszy królową, Balladyna musi wydawać wyroki jako sędzia. Trzykrotnie skazuje nieznanego sprawcę na śmierć — i sama ginie od uderzenia pioruna.',
        ],
      },
      {
        id: 'formulas',
        title: 'Bohaterowie i kluczowe motywy',
        subtitle: 'Moralność ludowa: „nie ma zbrodni bez kary”',
        formulas: [
          {
            name: 'Balladyna — żądza władzy i moralny upadek',
            latex: 'Zazdrość o dzban malin → pierwsza zbrodnia → spirala kłamstw → samowyrok i piorun',
            whenToUse: 'Do tematów o chciwości, żądzy władzy, konsekwencjach złych wyborów i sumieniu.',
          },
          {
            name: 'Alina vs Balladyna — kontrast dobra i zła',
            latex: 'Alina (pracowita, czuła, oddana matce) vs Balladyna (leniwa, okrutna, bezwzględna)',
            whenToUse: 'Gdy analizujesz relacje rodzinne lub rolę kontrastu w budowaniu postaci.',
          },
          {
            name: 'Świat fantastyczny (Goplana, Skierka, Chochlik)',
            latex: 'Nimfa jeziora Gopło miesza ludzkie losy z miłości do Grabca, uruchamiając bieg wydarzeń',
            whenToUse: 'W pytaniach o cechy tragedii romantycznej i obecność elementów fantastycznych.',
          },
        ],
      },
      {
        id: 'example',
        title: 'Argument na E8 krok po kroku',
        subtitle: 'Teza: „Żądza władzy i bogactwa potrafi zniszczyć człowieczeństwo.”',
        steps: [
          {
            stepNumber: 1,
            title: 'Postaw argument',
            content: 'Kiedy pragnienie awansu i panowania nad innymi staje się ważniejsze niż sumienie, człowiek posuwa się do najgorszych czynów.',
            equations: ['Argument: Jedna zbrodnia pociąga za sobą kolejne, niszcząc więzi rodzinne i samego sprawcę.'],
          },
          {
            stepNumber: 2,
            title: 'Przywołaj konkret z lektury',
            content: 'Balladyna zabija własną siostrę Alinę dla korony i ręki Kirkora, a później — by ukryć prawdę — wypiera się matki i truje wspólnika Kostryna.',
            equations: ['Przykład: Krwawa plama na czole i samotność na tronie kończą się wyrokiem śmierci wydanym na samą siebie.'],
          },
          {
            stepNumber: 3,
            title: 'Sformułuj wniosek częściowy',
            content: 'Uderzenie pioruna potwierdza, że nieuczciwie zdobyta władza nie daje szczęścia ani bezkarności.',
            equations: ['Wniosek: Los Balladyny uczy, że za każde zło człowiek ponosi ostateczną odpowiedzialność.'],
          },
        ],
      },
      {
        id: 'trap',
        title: 'Najczęstsza pułapka CKE na tej lekturze',
        subtitle: 'Sposób śmierci Balladyny i rola pioruna',
        trap: {
          wrongTitle: 'ŹLE (błąd rzeczowy)',
          wrongMath: '„Balladynę zabili rycerze Kirkora za zdradę.”',
          wrongNote: 'Kirkor zginął wcześniej w bitwie z wojskami Balladyny i Kostryna; królową ukarała siła wyższa.',
          rightTitle: 'DOBRZE (precyzyjny finał)',
          rightMath: 'Balladyna sama wydała na siebie trzy wyroki śmierci jako sędzia i zginęła od uderzenia pioruna',
          rightNote: 'Zapamiętaj też gatunek: „Balladyna” to dramat (tragedia romantyczna), w którym mieszają się realizm i fantastyka.',
        },
      },
    ],
  },
  {
    id: 'pol_lektura_pan_tadeusz',
    chapterId: 'pol_ch02',
    title: 'Paszport: Pan Tadeusz',
    subtitle: 'Adam Mickiewicz · epopeja narodowa · Soplicowo i pokuta',
    skillTags: ['pan_tadeusz', 'mickiewicz', 'soplica', 'ksiadz_robak'],
    theory: [
      {
        id: 'essence',
        title: 'Streszczenie fabuły w pigułce',
        subtitle: 'Ostatni zajazd na Litwie i przemiana Jacka Soplicy',
        bullets: [
          '**Powrót do Soplicowa:** Młody Tadeusz Soplica wraca ze szkół do rodzinnego dworku Sędziego, gdzie poznaje Zosię oraz zalotną Telimenę.',
          '**Spór o zamek:** Sędzia Soplica i Hrabia (podburzany przez mściwego Gerwazego) walczą o stary zamek Horeszków. Gerwazy organizuje zajazd na Soplicowo.',
          '**Tajemnica księdza Robaka:** Pokorny bernardyn i emisariusz niepodległościowy to w rzeczywistości Jacek Soplica, który przed laty w gniewie zastrzelił Stolnika Horeszkę.',
          '**Odkupienie i finał (1812):** Podczas bitwy z Moskalami ksiądz Robak ratuje Gerwazego i Tadeusza. Przed śmiercią dowiaduje się od Gerwazego, że Stolnik mu przebaczył. Wiosną 1812 r. przybywają wojska polskie. Tadeusz i Zosia świętują zaręczyny, a finałową ucztę wieńczy polonez.',
          '**Zakres obowiązkowy na E8:** księgi I, II, IV, X, XI i XII. W wypracowaniu możesz odwołać się do całego utworu.',
        ],
      },
      {
        id: 'formulas',
        title: 'Bohaterowie i kluczowe motywy',
        subtitle: 'Cechy epopei narodowej i wielka przemiana bohatera',
        formulas: [
          {
            name: 'Jacek Soplica / Ksiądz Robak — wina i pokuta',
            latex: 'Porywczy awanturnik (zbrodnia na Stolniku) → pokorny emisariusz → bohater narodowy',
            whenToUse: 'Do tematów o odkupieniu win, dojrzewaniu, patriotyzmie i przebaczeniu.',
          },
          {
            name: 'Soplicowo — ostoja tradycji i ojczyzny',
            latex: 'Gościnność, grzybobranie, polowanie, serwis, koncert Jankiela, wspólny polonez',
            whenToUse: 'Gdy piszesz o wartości tradycji, domu rodzinnego, przyrody i pamięci o ojczyźnie.',
          },
          {
            name: 'Budowa epopei narodowej',
            latex: '12 ksiąg + trzynastozgłoskowiec (7 + 6) + Inwokacja („Litwo! Ojczyzno moja…”)',
            whenToUse: 'W zadaniach testowych o gatunku, wersyfikacji i roli narratora.',
          },
        ],
      },
      {
        id: 'example',
        title: 'Argument na E8 krok po kroku',
        subtitle: 'Teza: „Człowiek może odkupić nawet ciężką winę przez służbę innym.”',
        steps: [
          {
            stepNumber: 1,
            title: 'Postaw argument',
            content: 'Prawdziwa skrucha nie polega na pustych słowach, lecz na długiej, bezinteresownej pracy na rzecz innych ludzi i ojczyzny.',
            equations: ['Argument: Czyny w imię wyższego dobra pozwalają zmazać dawne błędy.'],
          },
          {
            stepNumber: 2,
            title: 'Przywołaj konkret z lektury',
            content: 'Jacek Soplica po zabójstwie Stolnika przywdział habit bernardyna jako ksiądz Robak, przygotowywał powstanie na Litwie i zasłonił własnym ciałem Gerwazego.',
            equations: ['Przykład: Spowiedź Jacka Soplicy przed Gerwazym i pośmiertne przywrócenie mu czci.'],
          },
          {
            stepNumber: 3,
            title: 'Sformułuj wniosek częściowy',
            content: 'Przebaczenie ze strony zaprzysięgłego wroga potwierdza wartość jego wieloletniej pokuty.',
            equations: ['Wniosek: Historia księdza Robaka ukazuje romantyczny wzorzec przemiany wewnętrznej.'],
          },
        ],
      },
      {
        id: 'trap',
        title: 'Najczęstsza pułapka CKE na tej lekturze',
        subtitle: 'Gatunek „Pana Tadeusza” i losy głównych postaci',
        trap: {
          wrongTitle: 'ŹLE (błąd gatunkowy)',
          wrongMath: '„Pan Tadeusz to powieść historyczna napisana prozą.”',
          wrongNote: 'Utwór Mickiewicza jest pisany wierszem (trzynastozgłoskowcem) i należy do epiki jako epopeja narodowa.',
          rightTitle: 'DOBRZE (precyzyjna wiedza)',
          rightMath: 'Epopeja narodowa (12 ksiąg, trzynastozgłoskowiec) | Ksiądz Robak = ojciec Tadeusza',
          rightNote: 'Nie myl też Jankiela (Żyd-patriota grający na cymbałach) z Gerwazym (klucznik Horeszków, właściciel „Scyzoryka”).',
        },
      },
    ],
  },
  {
    id: 'pol_lektura_dziady_cz_ii',
    chapterId: 'pol_ch02',
    title: 'Paszport: Dziady cz. II',
    subtitle: 'Adam Mickiewicz · dramat romantyczny · moralność ludowa',
    skillTags: ['dziady', 'dziady_cz_ii', 'gusla'],
    theory: [
      {
        id: 'essence',
        title: 'Streszczenie fabuły w pigułce',
        subtitle: 'Obrzęd zaduszny w kaplicy i przestrogi trzech grup duchów',
        bullets: [
          '**Obrzęd Dziadów:** W noc zaduszną gromada wiejska pod przewodnictwem Guślarza zbiera się w zamkniętej kaplicy, by modlitwą i jadłem pomóc duszom czyśćcowym.',
          '**Duchy lekkie (Józio i Rózia):** Dzieci, które zaznały w życiu samej słodyczy i nie doznały żadnego cierpienia, proszą o dwa ziarnka gorczycy (*„kto nie doznał goryczy ni razu…”*).',
          '**Duch ciężki (Widmo Złego Pana):** Okrutny dziedzic, który za życia głodził i bił poddanych (Kruk i Sowa), cierpi wieczny głód i pragnienie — nikt nie może mu pomóc (*„kto nie był ni razu człowiekiem…”*).',
          '**Duch pośredni (Zosia):** Piękna dziewczyna, która odrzucała wszystkie uczucia i żyła ponad ziemią, nie może dotknąć ziemi ani wejść do nieba (*„kto nie dotknął ziemi ni razu…”*).',
        ],
      },
      {
        id: 'formulas',
        title: 'Bohaterowie i kluczowe motywy',
        subtitle: 'Katalog prawd moralnych powtarzanych przez Chór',
        formulas: [
          {
            name: 'Józio i Rózia — prawda o cierpieniu',
            latex: 'Duchy lekkie → „Kto nie doznał goryczy ni razu, ten nie dozna słodyczy w niebie”',
            whenToUse: 'Do tematów o roli trudnych doświadczeń w dorastaniu do pełni człowieczeństwa.',
          },
          {
            name: 'Widmo Złego Pana — prawda o empatii',
            latex: 'Duch ciężki → „Kto nie był ni razu człowiekiem, temu człowiek nic nie pomoże”',
            whenToUse: 'Gdy piszesz o okrucieństwie, odpowiedzialności za słabszych i sprawiedliwej karze.',
          },
          {
            name: 'Zosia — prawda o miłości i wspólnocie',
            latex: 'Duch pośredni → „Kto nie dotknął ziemi ni razu, ten nigdy nie może być w niebie”',
            whenToUse: 'Do tematów o egoizmie uczuciowym, samotności i więzi ze światem ludzi.',
          },
        ],
      },
      {
        id: 'example',
        title: 'Argument na E8 krok po kroku',
        subtitle: 'Teza: „Brak wrażliwości na krzywdę innych ludzi prowadzi do potępienia.”',
        steps: [
          {
            stepNumber: 1,
            title: 'Postaw argument',
            content: 'Człowiek, który za życia wykazuje okrucieństwo i obojętność wobec potrzebujących, sam skazuje się na moralną samotność.',
            equations: ['Argument: Pogarda dla drugiego człowieka odbiera prawo do współczucia i ocalenia.'],
          },
          {
            stepNumber: 2,
            title: 'Przywołaj konkret z lektury',
            content: 'W „Dziadach cz. II” Widmo Złego Pana cierpi głód i pragnienie, bo za życia kazał wychłostać ubogiego za kilka jabłek i wypędził wdowę z dzieckiem na mróz.',
            equations: ['Przykład: Ptaki (Kruk i Sowa) wyrywają Widmu jadło, przypominając jego dawne okrucieństwo.'],
          },
          {
            stepNumber: 3,
            title: 'Sformułuj wniosek częściowy',
            content: 'Nawet ludowy obrzęd i dobre chęci wieśniaków nie mogą zdjąć winy z bezdusznego pana.',
            equations: ['Wniosek: Dramat Mickiewicza uczy, że człowieczeństwo mierzy się dobrocią okazywaną innym.'],
          },
        ],
      },
      {
        id: 'trap',
        title: 'Najczęstsza pułapka CKE na tej lekturze',
        subtitle: 'Przyporządkowanie duchów i zakończenie dramatu',
        trap: {
          wrongTitle: 'ŹLE (pomylone kategorie duchów)',
          wrongMath: '„Zosia była duchem lekkim, a Zły Pan dostał od Guślarza dwa ziarnka gorczycy.”',
          wrongNote: 'Gorczycę dostały dzieci (duchy lekkie), Zły Pan (duch ciężki) nie otrzymał żadnej pomocy, a Zosia była duchem pośrednim.',
          rightTitle: 'DOBRZE (czyste dopasowanie)',
          rightMath: 'Lekkie = Józio i Rózia (gorczyca) | Ciężkie = Zły Pan (brak pomocy) | Pośrednie = Zosia (wiatr)',
          rightNote: 'Na końcu obrzędu pojawia się tajemnicze milczące Widmo (niezależne od zaklęć Guślarza), podążające za Pasterką.',
        },
      },
    ],
  },
  {
    id: 'pol_lektura_kochanowski',
    chapterId: 'pol_ch02',
    title: 'Paszport: Kochanowski — Fraszki i Treny',
    subtitle: 'Jan Kochanowski · liryka renesansowa · mądrość i żałoba',
    skillTags: ['kochanowski', 'fraszki', 'treny', 'piesni', 'urszulka', 'czarnolas'],
    theory: [
      {
        id: 'essence',
        title: 'Streszczenie w pigułce',
        subtitle: 'Od pogodnej filozofii Czarnolasu po ojcowski ból w Trenach',
        bullets: [
          '**Fraszki (m.in. „Na lipę”, „Na dom w Czarnolesie”, „Na zdrowie”):** krótkie, często żartobliwe lub refleksyjne wiersze o wartości zdrowia, spokoju, uczciwego życia i przyrody.',
          '**Pieśni (m.in. „Pieśń IX”, „Pieśń o spustoszeniu Podola”):** pochwała cnoty, umiaru, stoickiego spokoju oraz apel o odpowiedzialność za ojczyznę.',
          '**Treny (I, V, VII, VIII) — kryzys i żałoba:** cykl utworów napisanych po śmierci trzyletniej córki Urszulki; poeta wyraża rozpacz, pustkę w domu („Wielkieś mi uczyniła pustki w domu moim”) i załamanie dawnej wiary w stoicyzm.',
          '**Wartość dla E8:** zestawienie fraszek i trenów pozwala porównać postawę pogodnego mędrca z cierpieniem zrozpaczonego ojca.',
        ],
      },
      {
        id: 'formulas',
        title: 'Kluczowe motywy i gatunki',
        subtitle: 'Rozróżniaj fraszki, pieśni i treny bez wahania',
        formulas: [
          {
            name: 'Fraszka — krótki utwór z puentą',
            latex: '„Szlachetne zdrowie, nikt się nie dowie, jako smakujesz, aż się zepsujesz”',
            whenToUse: 'Do tematów o wdzięczności, zdrowiu, prostym szczęściu i umiarze życiowym.',
          },
          {
            name: 'Tren — utwór żałobny (elegijny)',
            latex: 'Rozpacz ojca po śmierci Urszulki + motyw pustego domu (Tren VIII) + porównanie do oliwki (Tren V)',
            whenToUse: 'Gdy piszesz o miłości rodzicielskiej, stracie bliskiej osoby, bólu i pamięci.',
          },
          {
            name: 'Środki stylistyczne w liryce Kochanowskiego',
            latex: 'Apostrofa („Szlachetne zdrowie...”), zdrobnienia („ubiórki”, „letniczek”), porównanie homeryckie (Tren V)',
            whenToUse: 'W zadaniach testowych analizujących język i funkcję środków poetyckich.',
          },
        ],
      },
      {
        id: 'example',
        title: 'Argument na E8 krok po kroku',
        subtitle: 'Teza: „Strata bliskiej osoby zmienia spojrzenie człowieka na świat.”',
        steps: [
          {
            stepNumber: 1,
            title: 'Postaw argument',
            content: 'Śmierć ukochanego członka rodziny odbiera radość z codzienności i sprawia, że dotychczasowe zasady przestają wystarczać.',
            equations: ['Argument: Głęboka żałoba obnaża bezradność człowieka wobec utraty najbliższych.'],
          },
          {
            stepNumber: 2,
            title: 'Przywołaj konkret z lektury',
            content: 'W „Trenie VIII” Jan Kochanowski opisuje dom w Czarnolesie, który po śmierci małej Urszulki stał się cichy i przerażająco pusty mimo obecności innych domowników.',
            equations: ['Przykład: Kontrast między dawnym śmiechem dziecka a obecną ciszą w każdym kącie domu.'],
          },
          {
            stepNumber: 3,
            title: 'Sformułuj wniosek częściowy',
            content: 'Ból po stracie córki dowodzi niezwykłej głębi rodzicielskiej miłości.',
            equations: ['Wniosek: „Treny” pokazują, że pamięć o ukochanej osobie pozostaje silniejsza niż czas.'],
          },
        ],
      },
      {
        id: 'trap',
        title: 'Najczęstsza pułapka CKE na tej lekturze',
        subtitle: 'Mylenie gatunków oraz podmiotu lirycznego',
        trap: {
          wrongTitle: 'ŹLE (pomylone gatunki)',
          wrongMath: '„Tren VIII to fraszka o domu w Czarnolesie.”',
          wrongNote: '„Na dom w Czarnolesie” to fraszka o wdzięczności, natomiast „Tren VIII” to utwór żałobny o pustce po śmierci córki.',
          rightTitle: 'DOBRZE (rozróżnienie)',
          rightMath: 'Fraszka = krótki wiersz refleksyjny lub żartobliwy | Tren = wiersz żałobny ku czci zmarłej osoby',
          rightNote: 'W „Trenie V” mała oliwka podcięta przez ogrodnika jest metaforą przedwczesnej śmierci Urszulki.',
        },
      },
    ],
  },

  // =========================================================================
  // pol_ch03 — Lektury kl. IV–VI, mity i motywy literackie
  // =========================================================================
  {
    id: 'pol_lektura_chlopcy_z_placu_broni',
    chapterId: 'pol_ch03',
    title: 'Paszport: Chłopcy z Placu Broni',
    subtitle: 'Ferenc Molnár · powieść przygodowo-obyczajowa · honor i odwaga',
    skillTags: ['chlopcy_z_placu_broni', 'molnar', 'nemeczek', 'plac_broni'],
    theory: [
      {
        id: 'essence',
        title: 'Streszczenie fabuły w pigułce',
        subtitle: 'Obrona Placu Broni i ciche bohaterstwo Ernesta Nemeczka',
        bullets: [
          '**Dwie rywalizujące grupy:** Chłopcy z Placu Broni pod dowództwem Jana Boki bronią swojego miejsca zabaw przed silniejszymi Czerwonymi Koszulami Feriego Acza.',
          '**Szpiegostwo i zdrada:** Najmniejszy szeregowiec, chorowity Erno Nemeczek, wyrusza na wyspę w Ogrodzie Botanicznym i wpada do lodowatej wody. Tymczasem Gereb zdradza Placan, ale później naprawia swój błąd.',
          '**Niesprawiedliwe oskarżenie:** Przez intrygę w Związku Kitowców nazwisko Nemeczka zostaje wpisane do czarnej księgi małymi literami jako „zdrajcy”.',
          '**Bitwa i śmierć bohatera:** Mimo wysokiej gorączki Nemeczek przychodzi na Plac i powala samego Feriego Acza, zapewniając zwycięstwo. Otrzymuje stopień kapitana, lecz wkrótce umiera na zapalenie płuc.',
        ],
      },
      {
        id: 'formulas',
        title: 'Bohaterowie i kluczowe motywy',
        subtitle: 'Prawdziwe bohaterstwo niezależne od wzrostu i siły',
        formulas: [
          {
            name: 'Erno Nemeczek — cichy bohater',
            latex: 'Najmłodszy i najsłabszy fizycznie → największa odwaga, lojalność i poświęcenie dla Placu',
            whenToUse: 'Do tematów o prawdziwym bohaterstwie, honorze, poświęceniu i sile ducha.',
          },
          {
            name: 'Janosz Boka vs Feri Acz — honorowi przywódcy',
            latex: 'Mądry, sprawiedliwy dowódca Placan vs szlachetny przeciwnik szanujący odwagę Nemeczka',
            whenToUse: 'Gdy piszesz o zasadach fair play, przywództwie i szacunku nawet wobec rywala.',
          },
          {
            name: 'Gereb — zdrada i skrucha',
            latex: 'Zazdrość o przywództwo → przejście do Czerwonych Koszul → szczera skrucha i powrót',
            whenToUse: 'Do tematów o popełnianiu błędów, zazdrości i umiejętności przyznania się do winy.',
          },
        ],
      },
      {
        id: 'example',
        title: 'Argument na E8 krok po kroku',
        subtitle: 'Teza: „O wielkości człowieka nie decyduje siła fizyczna, lecz charakter i wierność zasadom.”',
        steps: [
          {
            stepNumber: 1,
            title: 'Postaw argument',
            content: 'Nawet osoba niepozorna i lekceważona przez otoczenie może wykazać się odwagą, na jaką nie stać silniejszych.',
            equations: ['Argument: Prawdziwe męstwo rodzi się z poczucia obowiązku i miłości do wspólnoty.'],
          },
          {
            stepNumber: 2,
            title: 'Przywołaj konkret z lektury',
            content: 'Erno Nemeczek był jedynym szeregowcem wśród oficerów, a mimo ciężkiej choroby i niesłusznego oskarżenia stanął do walki o Plac Broni i powalił Feriego Acza.',
            equations: ['Przykład: Czyn Nemeczka przesądził o wygranej bitwie i wzbudził szacunek nawet u wrogów.'],
          },
          {
            stepNumber: 3,
            title: 'Sformułuj wniosek częściowy',
            content: 'Poświęcenie chłopca pokazuje, że moralna siła przewyższa przewagę fizyczną.',
            equations: ['Wniosek: Postać Nemeczka dowodzi, że cichy bohater potrafi dokonać wielkich rzeczy.'],
          },
        ],
      },
      {
        id: 'trap',
        title: 'Najczęstsza pułapka CKE na tej lekturze',
        subtitle: 'Los Placu Broni po zwycięskiej bitwie',
        trap: {
          wrongTitle: 'ŹLE (zbyt optymistyczne zakończenie)',
          wrongMath: '„Po śmierci Nemeczka chłopcy na zawsze zachowali Plac Broni jako miejsce zabaw.”',
          wrongNote: 'Pod koniec powieści okazuje się, że na Placu ma powstać wielka kamienica — chłopcy bronią więc wartości i wspomnień, choć miejsca nie da się zatrzymać.',
          rightTitle: 'DOBRZE (gorzki realizm finału)',
          rightMath: 'Bitwa wygrana dzięki Nemeczkowi, ale Plac Broni zostaje przeznaczony pod budowę kamienicy',
          rightNote: 'Pamiętaj też, że Związek Kitowców przeprosił Nemeczka i wpisał jego nazwisko wielkimi literami.',
        },
      },
    ],
  },
  {
    id: 'pol_lektura_hobbit',
    chapterId: 'pol_ch03',
    title: 'Paszport: Hobbit, czyli tam i z powrotem',
    subtitle: 'J.R.R. Tolkien · powieść fantasy · podróż i przemiana',
    skillTags: ['hobbit', 'tolkien', 'bilbo', 'bilbo_baggins'],
    theory: [
      {
        id: 'essence',
        title: 'Streszczenie fabuły w pigułce',
        subtitle: 'Od wygodnego domatora w Bag End do odważnego włamywacza',
        bullets: [
          '**Nieoczekiwana wyprawa:** Spokojny hobbit Bilbo Baggins za namową czarodzieja Gandalfa dołącza jako „włamywacz” do kompanii trzynastu krasnoludów pod wodzą Thorina Dębowej Tarczy.',
          '**Cel podróży:** Drużyna wyrusza do Samotnej Góry, by odzyskać dawne królestwo i skarb krasnoludów strzeżony przez smoka Smauga.',
          '**Próby po drodze:** Bilbo przechodzi przez trolle, gobliny (gdzie znajduje Jedyny Pierścień w jaskini Golluma), Mroczną Puszczę (ratuje krasnoludy przed pająkami i elfami) oraz rozmowę ze smokiem.',
          '**Powrót odmienionego hobbita:** Po Bitwie Pięciu Armii i śmierci Thorina Bilbo wraca do Shire jako bogatszy wewnętrznie, dojrzały przyjaciel, który potrafi poświęcić własny zysk dla pokoju (Arcyklejnot).',
        ],
      },
      {
        id: 'formulas',
        title: 'Bohaterowie i kluczowe motywy',
        subtitle: 'Motyw wędrówki i dojrzewania w świecie fantasy',
        formulas: [
          {
            name: 'Bilbo Baggins — wyjście ze strefy komfortu',
            latex: 'Wygodny domator (cztery posiłki i fajka) → zaradny, odważny towarzysz ratujący przyjaciół',
            whenToUse: 'Do tematów o podróży, zmianie samego siebie, odwadze i odkrywaniu ukrytych talentów.',
          },
          {
            name: 'Thorin Dębowa Tarcza — pokusa chciwości',
            latex: 'Smocza choroba (obsesja na punkcie złota) → przebaczenie przed śmiercią w Bitwie Pięciu Armii',
            whenToUse: 'Gdy piszesz o zgubnym wpływie bogactwa oraz wartości przyjaźni ponad złoto.',
          },
          {
            name: 'Motyw wędrówki i próby',
            latex: 'Trolle → zagadki z Gollumem → pająki w Mrocznej Puszczy → oddanie Arcyklejnotu dla pokoju',
            whenToUse: 'Do rozprawek o tym, jak trudności kształtują charakter człowieka.',
          },
        ],
      },
      {
        id: 'example',
        title: 'Argument na E8 krok po kroku',
        subtitle: 'Teza: „Podróż i pokonywanie trudności pomagają odkryć w sobie odwagę.”',
        steps: [
          {
            stepNumber: 1,
            title: 'Postaw argument',
            content: 'Opuszczenie bezpiecznego domu i zmierzenie się z nieznanym uwalnia w człowieku siłę, o której wcześniej nie wiedział.',
            equations: ['Argument: Nowe wyzwania zmuszają bohatera do wzięcia odpowiedzialności za siebie i innych.'],
          },
          {
            stepNumber: 2,
            title: 'Przywołaj konkret z lektury',
            content: 'Bilbo Baggins z początku bał się samej myśli o przygodzie, jednak w Mrocznej Puszczy samotnie uratował trzynastu krasnoludów z sieci gigantycznych pająków, a później z więzienia leśnych elfów.',
            equations: ['Przykład: Spryt i odwaga Bilba w Mrocznej Puszczy oraz oddanie Arcyklejnotu, by zapobiec wojnie.'],
          },
          {
            stepNumber: 3,
            title: 'Sformułuj wniosek częściowy',
            content: 'Powrót do Bag End nie jest już powrotem tego samego hobbita — Bilbo stał się bohaterem szanującym pokój i przyjaźń.',
            equations: ['Wniosek: Wędrówka w powieści Tolkiena jest metaforą wewnętrznego dojrzewania.'],
          },
        ],
      },
      {
        id: 'trap',
        title: 'Najczęstsza pułapka CKE na tej lekturze',
        subtitle: 'Rola Pierścienia i kto zabił smoka Smauga',
        trap: {
          wrongTitle: 'ŹLE (błąd rzeczowy z filmu lub innej książki)',
          wrongMath: '„Bilbo zabił smoka Smauga mieczem, a Pierścień wrzucił do wulkanu.”',
          wrongNote: 'Smoka Smauga zabił łucznik Bard z Miasta nad Jeziorem (czarną strzałą), a zniszczenie Pierścienia to fabuła „Władcy Pierścieni”, nie „Hobbita”.',
          rightTitle: 'DOBRZE (fakty z lektury)',
          rightMath: 'Bilbo odkrył słaby punkt Smauga | Bard zastrzelił smoka | Pierścień dawał niewidzialność',
          rightNote: 'Pamiętaj też o imieniu miecza Bilba: Żądełko (świeciło na niebiesko w pobliżu orków/goblinów).',
        },
      },
    ],
  },
  {
    id: 'pol_lektura_kajko_i_kokosz',
    chapterId: 'pol_ch03',
    title: 'Paszport: Kajko i Kokosz. Szkoła latania',
    subtitle: 'Janusz Christa · komiks · przyjaźń, spryt i humor',
    skillTags: ['kajko_i_kokosz', 'szkola_latania', 'christa', 'mirmil'],
    theory: [
      {
        id: 'essence',
        title: 'Streszczenie fabuły w pigułce',
        subtitle: 'Wyprawa na Łysą Górę i obrona Mirmiłowa przed Zbójcerzami',
        bullets: [
          '**Marzenie kasztelana:** Mirmił zazdrości zbójcerzowi Hegemonowi i chce nauczyć się latać na miotle. Wyrusza z Kajkiem i Kokoszem do szkoły czarownic na Łysej Górze.',
          '**Podstęp Zbójcerzy:** Korzystając z nieobecności dzielnych wojów, Hegemon i Kapral przygotowują atak na bezbronne Mirmiłowo (z pomocą latającego kufra).',
          '**Nauka i powrót:** Na Łysej Górze bohaterowie zdobywają magiczną maść do latania i przechodzą zabawne perypetie u czarownic (m.in. Jaga i Łamignat).',
          '**Zwycięstwo sprytu i przyjaźni:** Kajko, Kokosz i Mirmił wracają w porę i wspólnymi siłami odpierają atak Zbójcerzy, udowadniając, że jedność grodu jest silniejsza niż przemoc.',
        ],
      },
      {
        id: 'formulas',
        title: 'Bohaterowie i budowa komiksu',
        subtitle: 'Język obrazu i dymków w zadaniach E8',
        formulas: [
          {
            name: 'Kajko i Kokosz — duet przeciwieństw',
            latex: 'Kajko (mądry, sprytny, rozważny) + Kokosz (silny, łakomy, wierny przyjaciel)',
            whenToUse: 'Do tematów o przyjaźni, współpracy i uzupełnianiu się różnych charakterów.',
          },
          {
            name: 'Elementy komiksu (tekst ikoniczno-werbalny)',
            latex: 'Kadr (rysunek) + dymek (dialog lub myśl) + onomatopeja (wyrazy dźwiękonaśladowcze: ŁUP, BACH)',
            whenToUse: 'W zadaniach pytających o cechy gatunkowe komiksu i funkcję ilustracji.',
          },
          {
            name: 'Hegemon, Kapral i Łamignat',
            latex: 'Zbójcerze (chciwość, głupota, nieudolność) vs Łamignat (dobroduszny zbój z fujarką Jagi)',
            whenToUse: 'Gdy analizujesz humor sytuacyjny i kontrast między dobrem a komicznym złem.',
          },
        ],
      },
      {
        id: 'example',
        title: 'Argument na E8 krok po kroku',
        subtitle: 'Teza: „Współpraca i przyjaźń pozwalają pokonać silniejszego przeciwnika.”',
        steps: [
          {
            stepNumber: 1,
            title: 'Postaw argument',
            content: 'Połączenie sprytu jednej osoby z siłą i lojalnością drugiej daje przewagę nad przeważającym liczebnie wrogiem.',
            equations: ['Argument: Zgrany zespół nadrabia braki jednego członka atutami drugiego.'],
          },
          {
            stepNumber: 2,
            title: 'Przywołaj konkret z lektury',
            content: 'Kajko i Kokosz mimo licznych pułapek na Łysej Górze nie opuszczają Mirmiła, a po powrocie wspólnie pokonują armię Zbójcerzy Hegemona.',
            equations: ['Przykład: Sprytny plan Kajka i siła Kokosza ratują Mirmiłowo przed zdobyciem.'],
          },
          {
            stepNumber: 3,
            title: 'Sformułuj wniosek częściowy',
            content: 'Nawet w lekkiej formie komiksu wyraźnie widać, że wzajemne zaufanie gwarantuje sukces.',
            equations: ['Wniosek: Przygody wojów dowodzą wartości solidarności i prawdziwej przyjaźni.'],
          },
        ],
      },
      {
        id: 'trap',
        title: 'Najczęstsza pułapka CKE na tej lekturze',
        subtitle: 'Kształt dymków i rola onomatopei w komiksie',
        trap: {
          wrongTitle: 'ŹLE (mylenie funkcji dymków)',
          wrongMath: '„Wszystkie dymki w komiksie oznaczają głośną wypowiedź bohatera.”',
          wrongNote: 'Dymek z „chmurką” i kółeczkami oznacza myśli, a postrzępiony/zygzakowaty — krzyk lub dźwięk z zewnątrz.',
          rightTitle: 'DOBRZE (precyzja gatunkowa)',
          rightMath: 'Zwykły dymek = dialog | Chmurka = myśli | Ramka na górze kadru = komentarz narratora',
          rightNote: 'Pamiętaj też, że Zbójcerze to groteskowi rycerze-rozbójnicy, a kasztelan Mirmił jest często lękliwy i próżny.',
        },
      },
    ],
  },
  {
    id: 'pol_lektura_mity_greckie',
    chapterId: 'pol_ch03',
    title: 'Paszport: Mity greckie',
    subtitle: 'Jan Parandowski · mitologia · archetypy i frazeologizmy',
    skillTags: ['mity', 'mity_greckie', 'mitologia', 'prometeusz', 'syzyf', 'ikar', 'dedal', 'demeter', 'achilles'],
    theory: [
      {
        id: 'essence',
        title: 'Streszczenie kluczowych mitów w pigułce',
        subtitle: 'Mity o Prometeuszu, Syzyfie, Dedalu i Ikarze oraz Demeter i Korze',
        bullets: [
          '**Mit o Prometeuszu:** Tytan ulepił człowieka z gliny i łez, a potem wykradł bogom ogień dla ludzi. Zeus ukarał go przykuciem do skał Kaukazu, gdzie orzeł wyjadał mu odrastającą wątrobę.',
          '**Mit o Dedalu i Ikarze:** Wynalazca Dedal skonstruował skrzydła z piór i wosku, by uciec z Krety. Rozważny ojciec leciał nisko, lecz lekkomyślny Ikar wzbił się zbyt blisko słońca, wosk się stopił i chłopak zginął w morzu.',
          '**Mit o Syzyfie:** Przebiegły król Koryntu oszukał bogów (uwięził Tanatosa, wrócił z Hadesu). Za karę musi wiecznie wtaczać pod górę ciężki głaz, który tuż przed szczytem spada w dół.',
          '**Mit o Demeter i Korze:** Hades porwał Korę (Persefonę) do podziemi. Zrozpaczona bogini urodzaju Demeter sprawiła, że ziemia zamarła. Zeus nakazał kompromis: gdy Kora wraca do matki — trwa wiosna i lato; gdy wraca do Hadesu — jesień i zima.',
        ],
      },
      {
        id: 'formulas',
        title: 'Archetypy i frazeologizmy mitologiczne',
        subtitle: 'Najczęstsze motywy w zadaniach testowych i wypracowaniu',
        formulas: [
          {
            name: 'Prometeusz — bunt i poświęcenie dla ludzi',
            latex: 'Postawa prometejska = bezinteresowne cierpienie dla dobra ludzkości (ogień = wiedza i rozwój)',
            whenToUse: 'Do tematów o poświęceniu, buncie w słusznej sprawie i odpowiedzialności za innych.',
          },
          {
            name: 'Dedal (rozwaga) vs Ikar (marzenia i brawura)',
            latex: 'Złoty środek Dedala (doświadczenie) vs lot Ikara ku słońcu (młodzieńczy zapał i brak umiaru)',
            whenToUse: 'Gdy piszesz o relacji rodzic–dziecko, słuchaniu rad starszych lub cenie marzeń.',
          },
          {
            name: 'Frazeologizmy z mitologii na E8',
            latex: 'syzyfowa praca (daremny trud) | pięta Achillesa (słaby punkt) | nić Ariadny (wyjście z kłopotów)',
            whenToUse: 'W zadaniach na wyjaśnianie znaczenia przenośnego związków frazeologicznych.',
          },
        ],
      },
      {
        id: 'example',
        title: 'Argument na E8 krok po kroku',
        subtitle: 'Teza: „Lekceważenie mądrych rad doświadczonych osób może prowadzić do tragedii.”',
        steps: [
          {
            stepNumber: 1,
            title: 'Postaw argument',
            content: 'Brak umiaru i zignorowanie ostrzeżeń starszych sprawia, że młodzieńczy zapał przeradza się w niebezpieczeństwo.',
            equations: ['Argument: Chwilowe zachłyśnięcie się wolnością potrafi przesłonić realne zagrożenie.'],
          },
          {
            stepNumber: 2,
            title: 'Przywołaj konkret z lektury',
            content: 'W micie o Dedalu i Ikarze ojciec wyraźnie przestrzegł syna, by nie leciał zbyt wysoko ani zbyt nisko. Ikar zachwycony lotem zapomniał o radzie, zbliżył się do słońca i spadł do morza.',
            equations: ['Przykład: Stopiony wosk ze skrzydeł Ikara to bezpośredni skutek zlekceważenia ostrzeżeń Dedala.'],
          },
          {
            stepNumber: 3,
            title: 'Sformułuj wniosek częściowy',
            content: 'Tragedia Ikara uczy, że marzenia warto łączyć z rozwagą.',
            equations: ['Wniosek: Mit przestrzega przed brakiem umiaru i lekceważeniem doświadczenia bliskich.'],
          },
        ],
      },
      {
        id: 'trap',
        title: 'Najczęstsza pułapka CKE na tej lekturze',
        subtitle: 'Dosłowne tłumaczenie frazeologizmów mitologicznych',
        trap: {
          wrongTitle: 'ŹLE (opis dosłowny)',
          wrongMath: '„Syzyfowa praca to pchanie kamienia pod górę, a koń trojański to drewniana rzeźba.”',
          wrongNote: 'W pytaniu o frazeologizm egzaminator wymaga znaczenia przenośnego, a nie streszczenia samego mitu.',
          rightTitle: 'DOBRZE (znaczenie przenośne)',
          rightMath: 'Syzyfowa praca = bezowocny, ciągły wysiłek | Koń trojański = podstępny, ukryty prezent-pułapka',
          rightNote: 'Pamiętaj również, że „stajnia Augiasza” oznacza ogromny bałagan i zaniedbanie, a „puszka Pandory” — źródło nieszczęść.',
        },
      },
    ],
  },
];

function normalizeTag(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/[\s-]+/g, '_')
    .trim();
}

export function isPolishLekturyChapter(chapterId: string): boolean {
  return chapterId === 'pol_ch01' || chapterId === 'pol_ch02' || chapterId === 'pol_ch03';
}

export function findMatchingPassportsForTask(
  chapterId: string,
  skillTags: string[]
): PolishLekturaPassport[] {
  const chapterPassports = POLISH_LEKTURY_PASSPORTS.filter((p) => p.chapterId === chapterId);
  if (chapterPassports.length === 0 || skillTags.length === 0) return [];

  const normalizedTaskTags = skillTags.map(normalizeTag).filter(Boolean);
  return chapterPassports.filter((passport) =>
    passport.skillTags.some((pTag) => {
      const normalizedPassportTag = normalizeTag(pTag);
      return normalizedTaskTags.some(
        (taskTag) =>
          taskTag === normalizedPassportTag ||
          (normalizedPassportTag.length >= 4 && taskTag.includes(normalizedPassportTag))
      );
    })
  );
}
