const email = /[\p{L}\p{N}._%+'-]+[@＠](?:[\p{L}\p{N}-]+[.．])+[\p{L}]{2,}/gu;
const internationalPhone = /(?:[+＋]|\b00)\p{Nd}(?:[\s.()-]*\p{Nd}){7,14}(?![\s.()-]*\p{Nd})/gu;
const pesel = /(?<!\p{Nd})\p{Nd}(?:[ \t\p{Zs}.-]?\p{Nd}){10}(?![ \t\p{Zs}.-]?\p{Nd})/gu;
const phone = /(?<!\p{Nd})(?:\(\p{Nd}{2,3}\)(?:[\s.-]*\p{Nd}){6,7}|\p{Nd}(?:[\s.-]*\p{Nd}){8})(?!\p{Nd})/gu;

/** Redaguje adresy e-mail i typowe zapisy numerów telefonów oraz PESEL. */
export function scrubAiPii(text: string): string {
  return text
    .replace(email, '[e-mail]')
    .replace(internationalPhone, '[telefon]')
    .replace(pesel, '[PESEL]')
    .replace(phone, '[telefon]');
}
