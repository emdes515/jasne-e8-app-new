// src/data/mathFormulas.ts

export interface FormulaItem {
  title: string;
  latex: string;
  whenToUse: string;
  example: string;
  keywords?: string[];
}

export interface FormulaCategory {
  id: string;
  label: string;
  keywords: string[];
  items: FormulaItem[];
}

export const MATH_FORMULAS_CATALOG: FormulaCategory[] = [
  {
    id: 'powers_roots',
    label: 'Potęgi i pierwiastki',
    keywords: ['potęg', 'poteg', 'pierwiast', 'notacj', 'wykładnik', '1.1', 'math_1_1', 'math_ch02'],
    items: [
      {
        title: 'Mnożenie i dzielenie potęg o tej samej podstawie',
        latex: 'a^m \\cdot a^n = a^{m+n} \\quad \\text{oraz} \\quad \\frac{a^m}{a^n} = a^{m-n}',
        whenToUse: 'Gdy podstawy potęg są identyczne.',
        example: '$3^5 \\cdot 3^2 = 3^7$, a $\\frac{5^8}{5^6} = 5^2 = 25$',
        keywords: ['potęgi', 'potegi', 'wykładniki', 'podstawa'],
      },
      {
        title: 'Potęgowanie potęgi i iloczynu',
        latex: '(a^m)^n = a^{m \\cdot n} \\quad \\text{oraz} \\quad (a \\cdot b)^n = a^n \\cdot b^n',
        whenToUse: 'Gdy potęga jest w nawiasie lub rozbijasz podstawę na czynniki.',
        example: '$(2^3)^4 = 2^{12}$, a $6^3 = 2^3 \\cdot 3^3$',
        keywords: ['potęgi', 'potegi', 'nawias', 'iloczyn'],
      },
      {
        title: 'Mnożenie i dzielenie pierwiastków',
        latex: '\\sqrt{a \\cdot b} = \\sqrt{a} \\cdot \\sqrt{b} \\quad \\text{oraz} \\quad \\sqrt{\\frac{a}{b}} = \\frac{\\sqrt{a}}{\\sqrt{b}}',
        whenToUse: 'Przy wyłączaniu czynnika przed pierwiastek (uwaga: NIE działa dla dodawania!).',
        example: '$\\sqrt{75} = \\sqrt{25 \\cdot 3} = 5\\sqrt{3}$',
        keywords: ['pierwiastki', 'pierwiastek', 'wyłączanie czynnika'],
      },
    ],
  },
  {
    id: 'fractions_numbers',
    label: 'Ułamki i liczby',
    keywords: ['ułamk', 'ulamk', 'liczb', 'dziesięt', 'podzieln', 'nwd', 'nww', '1.2', 'math_1_2', 'math_ch01'],
    items: [
      {
        title: 'Dodawanie i odejmowanie ułamków',
        latex: '\\frac{a}{c} \\pm \\frac{b}{c} = \\frac{a \\pm b}{c}, \\qquad \\frac{a}{b} \\pm \\frac{c}{d} = \\frac{a \\cdot d \\pm c \\cdot b}{b \\cdot d}',
        whenToUse: 'Zawsze sprowadzaj ułamki do wspólnego mianownika przed dodaniem lub odjęciem.',
        example: '$\\frac{2}{3} + \\frac{1}{4} = \\frac{8}{12} + \\frac{3}{12} = \\frac{11}{12}$',
        keywords: ['ułamki', 'ulamki', 'wspólny mianownik'],
      },
      {
        title: 'Mnożenie i dzielenie ułamków',
        latex: '\\frac{a}{b} \\cdot \\frac{c}{d} = \\frac{a \\cdot c}{b \\cdot d}, \\qquad \\frac{a}{b} : \\frac{c}{d} = \\frac{a}{b} \\cdot \\frac{d}{c}',
        whenToUse: 'Przy dzieleniu ułamków mnożymy przez odwrotność drugiego ułamka.',
        example: '$\\frac{3}{5} : \\frac{2}{7} = \\frac{3}{5} \\cdot \\frac{7}{2} = \\frac{21}{10} = 2{,}1$',
        keywords: ['ułamki', 'ulamki', 'odwrotność'],
      },
      {
        title: 'Ułamek z liczby i skracanie',
        latex: '\\frac{a}{b} \\text{ z } x = \\frac{a}{b} \\cdot x',
        whenToUse: 'Gdy szukasz części całości (np. $\\frac{3}{4}$ kwoty lub długości).',
        example: '$\\frac{3}{4} \\text{ z } 80 = \\frac{3}{4} \\cdot 80 = 60$',
        keywords: ['ułamek', 'ulamek', 'część całości', 'skracanie'],
      },
    ],
  },
  {
    id: 'percentages',
    label: 'Procenty i proporcje',
    keywords: ['procent', 'rabat', 'obniżk', 'podwyżk', 'proporcj', 'prędkoś', 'predkosc', 'drog', '1.3', 'math_1_3', 'math_ch03'],
    items: [
      {
        title: 'Ułamek z liczby i zamiana procentu',
        latex: 'p\\% = \\frac{p}{100}',
        whenToUse: 'Gdy liczysz rabat, podatek lub udział procentowy.',
        example: '$20\\% \\text{ z } 150\\text{ zł} = 0{,}2 \\cdot 150 = 30\\text{ zł}$',
        keywords: ['procenty', 'procent', 'rabat', 'podatek'],
      },
      {
        title: 'Cena po podwyżce i obniżce',
        latex: 'C_{\\text{nowa}} = C_0 \\cdot \\left(1 \\pm \\frac{p}{100}\\right)',
        whenToUse: 'W zadaniach na wyprzedaże i kolejne zmiany ceny.',
        example: 'Obniżka o $15\\%$: mnożymy cenę przez $0{,}85$.',
        keywords: ['procenty', 'procent', 'podwyżka', 'obniżka', 'rabat', 'wyprzedaż'],
      },
      {
        title: 'Droga, prędkość i czas',
        latex: 's = v \\cdot t \\quad \\Rightarrow \\quad v = \\frac{s}{t}, \\quad t = \\frac{s}{v}',
        whenToUse: 'W zadaniach tekstowych o ruchu (pamiętaj o ujednoliceniu jednostek!).',
        example: '$15\\text{ min} = \\frac{1}{4}\\text{ h} = 0{,}25\\text{ h}$',
        keywords: ['prędkość', 'predkosc', 'droga', 'czas', 'ruch', 'jednostki'],
      },
    ],
  },
  {
    id: 'geometry_2d',
    label: 'Geometria i Pitagoras',
    keywords: ['geometr', 'pitagoras', 'trójkąt', 'trojkat', 'kwadrat', 'trapez', 'romb', 'kąt', 'kat', 'pole', 'obwód', 'math_ch04', 'math_ch05'],
    items: [
      {
        title: 'Twierdzenie Pitagorasa',
        latex: 'a^2 + b^2 = c^2',
        whenToUse: 'W każdym trójkącie prostokątnym ($c$ leży naprzeciwko kąta prostego).',
        example: 'Dla $a=6, b=8$: $6^2 + 8^2 = 36 + 64 = 100 \\Rightarrow c = 10$.',
        keywords: ['pitagoras', 'trójkąt prostokątny', 'przeciwprostokątna', 'przyprostokątne'],
      },
      {
        title: 'Przekątna kwadratu i wysokość trójkąta równobocznego',
        latex: 'd = a\\sqrt{2}, \\qquad h = \\frac{a\\sqrt{3}}{2}, \\qquad P_{\\triangle} = \\frac{a^2\\sqrt{3}}{4}',
        whenToUse: 'W zadaniach z kwadratem, trójkątem równobocznym i kątami $45^\\circ, 60^\\circ$.',
        example: 'Kwadrat o boku $5$ ma przekątną $5\\sqrt{2}$.',
        keywords: ['kwadrat', 'przekątna', 'trójkąt równoboczny', 'wysokość', 'pole trójkąta równobocznego'],
      },
      {
        title: 'Pola figur płaskich',
        latex: 'P_{\\triangle} = \\frac{1}{2}a \\cdot h, \\qquad P_{\\text{trapezu}} = \\frac{(a+b) \\cdot h}{2}, \\qquad P_{\\text{rombu}} = \\frac{e \\cdot f}{2}',
        whenToUse: 'Przy obliczaniu pól wielokątów.',
        example: 'Trójkąt o podstawie $8$ i wysokości $6$ ma pole $24$.',
        keywords: ['pole trójkąta', 'pole trapezu', 'trapez', 'pole rombu', 'romb', 'pola figur', 'wielokąty'],
      },
    ],
  },
  {
    id: 'solids_3d',
    label: 'Pola i objętości brył',
    keywords: ['brył', 'bryl', 'sześcian', 'szescian', 'graniastosłup', 'ostrosłup', 'objętoś', 'objetosc', 'prostopadłościan', 'math_ch06'],
    items: [
      {
        title: 'Sześcian o krawędzi a',
        latex: 'V = a^3, \\qquad P_c = 6a^2, \\qquad D = a\\sqrt{3}',
        whenToUse: 'Gdy w zadaniu pojawia się sześcian (np. $V = 27 \\Rightarrow a = 3$).',
        example: 'Sześcian o krawędzi $3\\text{ cm}$ ma objętość $27\\text{ cm}^3$.',
        keywords: ['sześcian', 'szescian', 'objętość', 'pole całkowite', 'przekątna sześcianu'],
      },
      {
        title: 'Graniastosłup prosty',
        latex: 'V = P_p \\cdot H, \\qquad P_c = 2P_p + P_b',
        whenToUse: 'Dla prostopadłościanów i graniastosłupów trójkątnych/czworokątnych.',
        example: 'Dla $P_p = 12\\text{ cm}^2$ i $H = 5\\text{ cm}$ mamy $V = 60\\text{ cm}^3$.',
        keywords: ['graniastosłup', 'prostopadłościan', 'objętość', 'pole powierzchni'],
      },
      {
        title: 'Ostrosłup',
        latex: 'V = \\frac{1}{3} P_p \\cdot H, \\qquad P_c = P_p + P_b',
        whenToUse: 'Gdy bryła ma jeden wierzchołek górny, nigdy nie zapomnij o $\\frac{1}{3}$!',
        example: 'Dla $P_p = 9\\text{ cm}^2$ i $H = 4\\text{ cm}$ mamy $V = 12\\text{ cm}^3$.',
        keywords: ['ostrosłup', 'ostroslup', 'objętość', 'pole powierzchni'],
      },
    ],
  },
];

export function normalizeFormulaSearchText(text: string): string {
  return text
    .replace(/[łŁ]/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function buildFormulaItemSearchText(item: FormulaItem): string {
  const latexText = item.latex
    .replace(/\\text\{([^}]*)\}/g, ' $1 ')
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/[{}^_$]/g, ' ');

  return normalizeFormulaSearchText(
    [item.title, item.whenToUse, item.example, latexText, ...(item.keywords ?? [])].join(' ')
  );
}

export function filterFormulaCatalog(
  catalog: readonly FormulaCategory[],
  options: { categoryId?: string; query?: string } = {}
): FormulaCategory[] {
  const { categoryId = 'all', query = '' } = options;
  const scopedGroups =
    categoryId === 'all' ? catalog : catalog.filter((category) => category.id === categoryId);

  const normalizedQuery = normalizeFormulaSearchText(query);
  if (!normalizedQuery) {
    return [...scopedGroups];
  }

  const tokens = normalizedQuery.split(' ').filter(Boolean);

  return scopedGroups
    .map((category) => {
      const matchedItems = category.items.filter((item) => {
        const haystack = buildFormulaItemSearchText(item);
        return tokens.every((token) => haystack.includes(token));
      });

      if (matchedItems.length > 0) {
        return { ...category, items: matchedItems };
      }

      const categoryLabelText = normalizeFormulaSearchText(category.label);
      if (tokens.every((token) => categoryLabelText.includes(token))) {
        return category;
      }

      return null;
    })
    .filter((category): category is FormulaCategory => category !== null);
}

export function formatPolishFormulaCount(count: number): string {
  if (count === 1) return '1 wzór';
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} wzory`;
  }
  return `${count} wzorów`;
}

export function resolveFormulaCategoryForContext(contextText?: string | null): string | null {
  if (!contextText) return null;
  const normalized = contextText.toLowerCase();
  for (const cat of MATH_FORMULAS_CATALOG) {
    if (cat.keywords.some((kw) => normalized.includes(kw))) {
      return cat.id;
    }
  }
  return null;
}
