# Uruchomienie waitlisty

Kroki ręczne. Nie wpuszczaj ruchu, dopóki próba z kroku 8 nie przejdzie w całości.

## 1. Domena i dane
- [ ] Kup domenę. Adres `@gmail.com` zostaje kontaktem, ale nie nadawcą: nie ustawisz dla niego SPF, DKIM ani DMARC.
- [ ] Uzupełnij administratora danych w `app/waitlista/page.tsx` i w sekcji „Waitlista” w `app/prywatnosc/page.tsx`.
- [ ] Prawnik sprawdza politykę prywatności, treść zgody oraz zapis uczniów 16+: czy wystarczy zaznaczenie wieku i czy osoba 16–17 lat może sama zgodzić się na maile marketingowe (art. 398 PKE). Po zmianie treści zgody podnieś `WAITLIST_CONSENT_VERSION` w `src/lib/waitlist.ts`.
- [ ] Zamknij publiczny dostęp do aplikacji do premiery, inaczej „dostęp 48 h wcześniej” nie jest prawdą. Zostaw otwarte: `/waitlista`, `/prywatnosc`, `/api/waitlista`.

## 2. MailerLite: konto
- [ ] Załóż konto i przejdź weryfikację. Darmowy plan (sprawdzone 2026-11-30): 250 osób, 2500 maili miesięcznie, 3 automatyzacje. Przed większym ruchem zmień plan.
- [ ] Zaakceptuj umowę powierzenia danych.
- [ ] Utwórz grupę `Waitlista` i zapisz jej ID.
- [ ] Utwórz pola typu **text** o dokładnie takich kluczach:
  - `waitlist_role`
  - `waitlist_age_group`
  - `waitlist_consent_version`
  - `waitlist_consent_at`
  - `waitlist_utm_source`
  - `waitlist_utm_campaign`

  MailerLite po cichu pomija nieznane pola. Bez nich strona pokaże błąd (w logu `fields_missing`).

## 3. MailerLite: double opt-in
- [ ] **Account settings → Subscribe settings → Double opt-in for API and integrations: ON.** Bez tego mail z potwierdzeniem nie wyjdzie, a kod nie ma jak tego wykryć.
- [ ] Ustaw polską treść maila z potwierdzeniem i strony po potwierdzeniu. W tym mailu nie może być PDF-a.

## 4. DNS: SPF, DKIM, DMARC
- [ ] W MailerLite dodaj domenę i skopiuj podane rekordy do DNS: CNAME (DKIM), TXT (SPF) i TXT (weryfikacja).
- [ ] Domena może mieć tylko jeden rekord SPF. Jeśli już istnieje, dopisz do niego wpis z MailerLite.
- [ ] Dodaj DMARC: TXT `_dmarc`, na start `v=DMARC1; p=none; rua=mailto:[TODO: skrzynka na raporty]`. Po sprawdzeniu raportów zmień `p` na `quarantine`.
- [ ] Wyślij test do Gmaila i w „Pokaż oryginał” sprawdź: SPF, DKIM i DMARC = PASS.

## 5. Automatyzacja i maile
Treści są w `waitlista-maile.md`.
- [ ] Automatyzacja: wyzwalacz „dołącza do grupy Waitlista” → mail 1 (PDF) → przerwa → mail 2.
- [ ] Dokumentacja nie mówi, czy ten wyzwalacz czeka na potwierdzenie. Sprawdź to w kroku 8. **Jeśli PDF przychodzi przed kliknięciem, wyłącz automatyzację** i zmień wyzwalacz.
- [ ] Maile 3 i 4 to zwykłe kampanie do grupy. Przygotuj je jako szkice.
- [ ] W każdym mailu działa link wypisania.

## 6. Zmienne środowiskowe na hostingu
- [ ] `MAILERLITE_API_KEY`: klucz z panelu, tylko na serwerze, nigdy z prefiksem `NEXT_PUBLIC_`.
- [ ] `MAILERLITE_GROUP_ID`: ID grupy.
- [ ] `NEXT_PUBLIC_SITE_URL`: np. `https://przyklad.pl`. Po zmianie trzeba zrobić nowy build.

## 7. Limit zapytań
Limit w kodzie (20 na IP i 3 na adres e-mail w 10 minut) działa w pamięci jednej instancji. Właściwy limit ustaw na hostingu.
- [ ] **Vercel:** Firewall → nowa reguła: Path = `/api/waitlista`, Method = POST, Rate Limit, klucz IP, okno 600 s, 20 żądań, akcja 429. Na Hobby jest jedna taka reguła na projekt.
- [ ] Plan Vercel Hobby jest tylko do użytku niekomercyjnego. Produkt komercyjny wymaga płatnego planu.
- [ ] **Inny hosting:** ustaw odpowiednik i upewnij się, że proxy nadpisuje nagłówek `x-real-ip`. Inaczej limit IP da się ominąć.
- [ ] Wyłącz zapisywanie ścieżek żądań wychodzących w narzędziach hostingu: sprawdzenie kontaktu w MailerLite ma adres e-mail w ścieżce.

## 8. Próba na własnym adresie
- [ ] Zapis na nowy adres: przychodzi mail z potwierdzeniem, a **PDF jeszcze nie**.
- [ ] W MailerLite kontakt ma status „unconfirmed”, grupę i pola (rola, wersja zgody, czas zgody, źródło).
- [ ] Po kliknięciu linku: status „active”, przychodzi mail 1 z PDF-em, link działa.
- [ ] Drugi zapis tego samego adresu: ten sam komunikat, pola bez zmian.
- [ ] Zapis niepotwierdzonego adresu jeszcze raz: mail z potwierdzeniem przychodzi ponownie.
- [ ] Wypisanie linkiem, potem zapis od nowa. Dokumentacja jest tu sprzeczna; strona może pokazać błąd. Wtedy taka osoba pisze na adres kontaktowy.
- [ ] 21 szybkich prób: strona pokazuje komunikat o limicie.
- [ ] Zły klucz API na środowisku testowym: strona pokazuje błąd, nie sukces, a dane zostają w formularzu.
- [ ] Wejście z Instagrama na iPhonie i Androidzie: formularz i „Wyślij rodzicowi” działają w przeglądarce Instagrama.
- [ ] Podgląd linku w wiadomości pokazuje obraz Open Graph.

## Link do bio na Instagramie
`[TODO: DOMENA]/waitlista?utm_source=instagram&utm_campaign=bio`

Kampanie: tylko litery bez polskich znaków, cyfry, `_`, `-` i `.`. Inne wartości są pomijane.

## Diagnostyka
W logach serwera szukaj `[waitlista]`. Kody: `config`, `lookup_<status>`, `save_<status>`, `not_unconfirmed`, `fields_missing`, `network_or_timeout`. Adresów e-mail w logach aplikacji nie ma.
