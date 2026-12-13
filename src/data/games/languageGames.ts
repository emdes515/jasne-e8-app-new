// src/data/games/languageGames.ts
// Memory i Błyskawica dla języka polskiego i angielskiego (te same silniki co w matematyce)
// oraz Lumi Surfer z własną pulą pytań. Pule są płaskie: w językach nie ma działów E8.

import type {
  MathGameDefinition,
  MemoryMatchConfig,
  SpeedSwipeConfig,
} from '../../types/games';
import type { SubjectId } from '../../types/domain';
import { LUMI_MATH_SURFER_GAME, SURFER_POOL_VERSION } from './surferGame';
import { shuffleItems } from './shuffle';

export type LanguageSubject = Exclude<SubjectId, 'math'>;

type MemoryPair = MemoryMatchConfig['pairs'][number];
type BlitzCard = SpeedSwipeConfig['cards'][number];
type MemoryGame = Extract<MathGameDefinition, { engineType: 'memory_match' }>;
type BlitzGame = Extract<MathGameDefinition, { engineType: 'speed_swipe' }>;
type SurferGame = Extract<MathGameDefinition, { engineType: 'lumi_math_surfer' }>;

const t = (value: string) => ({ kind: 'text' as const, value });
const pair = (id: string, left: string, right: string, hint: string): MemoryPair => ({
  id,
  left: t(left),
  right: t(right),
  hint,
});
const tf = (
  id: string,
  prompt: string,
  leftChoice: string,
  rightChoice: string,
  correctSide: 'left' | 'right',
  trapNote: string
): BlitzCard => ({ id, prompt, leftChoice, rightChoice, correctSide, trapNote });

export const LANGUAGE_MEMORY_PAIRS: Record<LanguageSubject, MemoryPair[]> = {
  polish: [
    pair('pl_p1', 'książka', 'rzeczownik', 'Odpowiada na pytanie „co to jest?”.'),
    pair('pl_p2', 'biegać', 'czasownik', 'Nazywa czynność: co robi?'),
    pair('pl_p3', 'szybki', 'przymiotnik', 'Opisuje cechę: jaki?'),
    pair('pl_p4', 'stół', 'stoły', 'Wymiana ó : o — dlatego piszemy „ó”.'),
    pair('pl_p5', 'morze', 'morski', 'Wymiana rz : r — dlatego piszemy „rz”.'),
    pair('pl_p6', 'Pan Tadeusz', 'Adam Mickiewicz', 'Epopeja narodowa Mickiewicza.'),
    pair('pl_p7', 'Lalka', 'Bolesław Prus', 'Powieść o Stanisławie Wokulskim.'),
    pair('pl_p8', 'Zemsta', 'Aleksander Fredro', 'Komedia o sporze Cześnika z Rejentem.'),
    pair('pl_p9', 'Kamienie na szaniec', 'Aleksander Kamiński', 'Książka o harcerzach z Szarych Szeregów.'),
    pair('pl_p10', 'mieć węża w kieszeni', 'być skąpym', 'Związek frazeologiczny: ktoś nie chce wydawać pieniędzy.'),
    pair('pl_p11', 'rzucać słowa na wiatr', 'mówić bez pokrycia', 'Obiecywać coś i nie dotrzymywać słowa.'),
    pair('pl_p12', 'łapać byka za rogi', 'działać odważnie', 'Podejmować się trudnej sprawy bez wahania.'),
  ],
  english: [
    pair('en_p1', 'library', 'biblioteka', 'Uwaga: to nie jest „librarian” ani „księgarnia”.'),
    pair('en_p2', 'borrow', 'pożyczyć od kogoś', 'I borrow a pen from you.'),
    pair('en_p3', 'lend', 'pożyczyć komuś', 'I lend a pen to you.'),
    pair('en_p4', 'actually', 'w rzeczywistości', 'Fałszywy przyjaciel: nie znaczy „aktualnie”.'),
    pair('en_p5', 'eventually', 'w końcu', 'Fałszywy przyjaciel: nie znaczy „ewentualnie”.'),
    pair('en_p6', 'sensible', 'rozsądny', 'Fałszywy przyjaciel: nie znaczy „wrażliwy” (to „sensitive”).'),
    pair('en_p7', 'go', 'went', 'Czasownik nieregularny: go – went – gone.'),
    pair('en_p8', 'buy', 'bought', 'Czasownik nieregularny: buy – bought – bought.'),
    pair('en_p9', 'write', 'wrote', 'Czasownik nieregularny: write – wrote – written.'),
    pair('en_p10', 'cheap', 'expensive', 'Antonimy: tani – drogi.'),
    pair('en_p11', 'interested', 'in', 'I am interested in music.'),
    pair('en_p12', 'look for', 'szukać', 'Look at = patrzeć na, look for = szukać.'),
  ],
};

export const LANGUAGE_BLITZ_CARDS: Record<LanguageSubject, BlitzCard[]> = {
  polish: [
    tf('pl_b1', 'Czy „pół godziny” piszemy rozdzielnie?', 'Tak', 'Nie', 'left', 'Pół + rzeczownik w dopełniaczu piszemy rozdzielnie: pół godziny.'),
    tf('pl_b2', 'Jak piszemy „nie” z czasownikami?', 'Łącznie', 'Osobno', 'right', 'Z czasownikami „nie” piszemy osobno: nie biegnę.'),
    tf('pl_b3', 'Wyraz „ładny” odpowiada na pytanie:', 'jaki?', 'co robi?', 'left', 'Przymiotniki pytają o cechę: jaki?'),
    tf('pl_b4', 'Czy w wyrazie „morze” piszemy „rz”?', 'Tak', 'Nie', 'left', 'Morze – morski: rz wymienia się na r.'),
    tf('pl_b5', 'Czy w wyrazie „bóg” piszemy „ó”?', 'Tak', 'Nie', 'left', 'Bóg – bogowie: ó wymienia się na o.'),
    tf('pl_b6', 'Czy „ogórek” piszemy przez „ó”?', 'Tak', 'Nie', 'left', 'To ó niewymienne — trzeba je zapamiętać.'),
    tf('pl_b7', 'Autorem „Zemsty” jest Adam Mickiewicz.', 'Prawda', 'Fałsz', 'right', 'Autorem „Zemsty” jest Aleksander Fredro.'),
    tf('pl_b8', 'Zdanie „Ala ma kota.” jest:', 'oznajmujące', 'pytające', 'left', 'Kończy się kropką i nic nie pyta.'),
    tf('pl_b9', 'Wyraz „szybko” to przysłówek.', 'Prawda', 'Fałsz', 'left', 'Przysłówek pyta: jak? — szybko biegnie.'),
    tf('pl_b10', 'Wyraz „pies” ma dwie sylaby.', 'Prawda', 'Fałsz', 'right', 'Pies ma jedną sylabę — jedną samogłoskę.'),
    tf('pl_b11', 'Przed „że” w zdaniu „Powiedział że przyjdzie” stawiamy przecinek.', 'Tak', 'Nie', 'left', 'Zdanie podrzędne oddzielamy przecinkiem: Powiedział, że przyjdzie.'),
    tf('pl_b12', '„Pan Tadeusz” to epopeja narodowa.', 'Prawda', 'Fałsz', 'left', 'Mickiewicz opisał szlachecką Polskę w formie epopei.'),
    tf('pl_b13', '„Mieć węża w kieszeni” znaczy być hojnym.', 'Prawda', 'Fałsz', 'right', 'To być skąpym — nie chcieć wydawać pieniędzy.'),
  ],
  english: [
    tf('en_b1', 'She … to school every day.', 'go', 'goes', 'right', 'Trzecia osoba liczby pojedynczej dostaje -s: she goes.'),
    tf('en_b2', 'Czy zdanie jest poprawne? „There are three apple on the table.”', 'Tak', 'Nie', 'right', 'Po liczbie większej niż jeden: three apples.'),
    tf('en_b3', 'Past simple od „read” to:', 'readed', 'read', 'right', 'Czasownik nieregularny: read – read – read (inna wymowa).'),
    tf('en_b4', 'Czy można powiedzieć „much apples”?', 'Tak', 'Nie', 'right', 'Z policzalnymi używamy „many”: many apples.'),
    tf('en_b5', 'He is … than me.', 'taller', 'more tall', 'left', 'Krótkie przymiotniki: tall – taller.'),
    tf('en_b6', 'Czy mówimy „a hour”?', 'Tak', 'Nie', 'right', 'H jest niema, więc: an hour.'),
    tf('en_b7', 'Past simple od „buy” to:', 'buyed', 'bought', 'right', 'buy – bought – bought.'),
    tf('en_b8', '„Borrow” znaczy „pożyczyć komuś”.', 'Prawda', 'Fałsz', 'right', 'Borrow = pożyczyć od kogoś; pożyczyć komuś to lend.'),
    tf('en_b9', 'They … playing football now.', 'is', 'are', 'right', 'They + are.'),
    tf('en_b10', '„Actually” znaczy „aktualnie”.', 'Prawda', 'Fałsz', 'right', 'To fałszywy przyjaciel: actually = w rzeczywistości.'),
    tf('en_b11', 'There … some milk in the fridge.', 'is', 'are', 'left', 'Milk jest niepoliczalne, więc: there is.'),
    tf('en_b12', 'I … to the cinema yesterday.', 'went', 'goed', 'left', 'go – went – gone.'),
  ],
};

export function buildLanguageMemoryConfig(
  subject: LanguageSubject,
  rng: () => number = Math.random
): MemoryMatchConfig {
  return {
    gridPreset: '3x4',
    showTimer: true,
    pairs: shuffleItems(LANGUAGE_MEMORY_PAIRS[subject], rng).slice(0, 6),
  };
}

export function buildLanguageBlitzConfig(
  subject: LanguageSubject,
  rng: () => number = Math.random
): SpeedSwipeConfig {
  return {
    secondsLimit: 60,
    cards: shuffleItems(LANGUAGE_BLITZ_CARDS[subject], rng).slice(0, 10),
  };
}

const LABEL: Record<LanguageSubject, string> = {
  polish: 'z polskiego',
  english: 'z angielskiego',
};

const SURFER_DESCRIPTION: Record<LanguageSubject, string> = {
  polish:
    'Biegnij po książkach i piórach, a w bramkach wybieraj poprawną pisownię, część mowy albo lekturę.',
  english:
    'Biegnij po walizkach i flagach Londynu, a w bramkach wybieraj poprawne słowo lub formę gramatyczną.',
};

export interface LanguageGames {
  surfer: SurferGame;
  memory: MemoryGame;
  blitz: BlitzGame;
}

export function getLanguageGames(subject: LanguageSubject): LanguageGames {
  return {
    surfer: {
      ...LUMI_MATH_SURFER_GAME,
      subjectId: subject,
      shortDescription: SURFER_DESCRIPTION[subject],
      chapterIds: [],
      config: {
        ...LUMI_MATH_SURFER_GAME.config,
        poolVersion: `${SURFER_POOL_VERSION}:${subject}`,
      },
    },
    memory: {
      id: `game_memory_${subject}`,
      subjectId: subject,
      name: subject === 'polish' ? 'Memory polonisty' : 'English Memory',
      shortDescription: `Odsłaniaj pary kart i łącz pojęcia, słówka oraz formy ${LABEL[subject]}.`,
      chapterIds: [],
      engineType: 'memory_match',
      config: buildLanguageMemoryConfig(subject),
    },
    blitz: {
      id: `game_blitz_${subject}`,
      subjectId: subject,
      name: subject === 'polish' ? 'Błyskawica polska' : 'English Blitz',
      shortDescription: `Szybkie decyzje ${LABEL[subject]} na czas — 10 pytań w 60 sekund.`,
      chapterIds: [],
      engineType: 'speed_swipe',
      config: buildLanguageBlitzConfig(subject),
    },
  };
}
