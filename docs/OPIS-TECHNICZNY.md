# SienickiWeb - strona, panel admina, poczta i CRM

Kod strony [sienickiweb.pl](https://sienickiweb.pl): strona firmowa z własnym panelem administracyjnym, webmailem z kampaniami e-mail, CRM sprzedaży i statystykami odwiedzin. Wszystko w czystym PHP i JavaScript, bez frameworków i bez bazy MySQL.

## Wersja kodu w repozytorium

Produkcyjnie pliki JS są zaciemnione (javascript-obfuscator), a część PHP jest ściśnięta (`php -w`). W repozytorium są wyłącznie **prawdziwe, czytelne źródła**. Nic nie jest przepisane z wersji zaciemnionej.

| Część | Źródło w repozytorium | Zgodność z produkcją |
|---|---|---|
| Strona klasyczna (`index.html`, `js/main.js`, `content.js`, `data.js`, `track.js`, `i18n*.js`) | oryginały z 01.12.2026 + zmiana adresów na bez `.html` | 1:1 z wersją produkcyjną strony klasycznej (sprawdzone porównaniem po zaciemnieniu) |
| Panel `/admin` (`admin.js`, `site.js`, `stats.js`, `biz.js`, `charts.js`) | oryginały z 01.12.2026 + zmiany adresów + haki modułu Rozmowy | 1:1 z obecną produkcją |
| Panel `/admin` - moduł Rozmowy (`rozmowy.js`, `rozmowy.css`) | oryginał | 1:1 z obecną produkcją |
| Poczta `/poczta` (`poczta.js`, `kampanie.js`, `editor.js`) | oryginały z 01.12.2026 | **starsza wersja**, patrz „Czego nie ma w repozytorium” |
| Kampanie i CRM (`poczta/kampanie/crm.js`, `api/lib/crm/*`) | oryginał | 1:1 z obecną produkcją |
| Przypomnienia i sekwencje (`poczta/sekwencje.js`, `api/seq-*.php`, `api/st.php`) | oryginał | 1:1 z obecną produkcją |
| API PHP (`api/*.php`, `contact.php`) | oryginał | obecna produkcja |
| Podstrony usług (`/strona-z-panelem-admina/`, `/crm-dla-firmy/`, `/strony-dla-firm-rolniczych/`) | statyczny HTML | obecna produkcja |

### Czego nie ma w repozytorium

- **Laptop 3D SienickiOS (`js/app.js`)** - obecna strona główna. Ten moduł nie jest częścią repozytorium. Zamiast niego jest tu **strona klasyczna** (`index.html` + `js/main.js`), która działała przed laptopem 3D. Podstrony usług linkują do `/?otworz=kontakt` i `/?otworz=rozmowa`, czyli do funkcji laptopa 3D. Na stronie klasycznej otworzy się po prostu strona główna.
- **Zmiany w Poczcie z 09.12.2026** (ok. 380 linii w `poczta.js`, `kampanie.js`, `editor.js`, m.in. pola własne w kampaniach i rozbudowa edytora) istnieją tylko w wersji zaciemnionej. Front Poczty jest więc w wersji z 01.12. API (`api/mail.php`, `mail-lib.php`) jest aktualne i zgodne wstecz.
- **Treść z panelu (`data/content.json`)** - plik tworzy się sam po pierwszym „Opublikuj” w panelu. Bez niego strona używa domyślnych tekstów z `js/content.js` i `js/i18n.js`.

### Co zostało wycięte ze względów bezpieczeństwa

- `api/mail-config.php` - same nazwy pól, puste wartości.
- `api/config.php` - login zamieniony na `XXX`. Hasło panelu i tak nie jest w kodzie: ustawia się je przy pierwszym logowaniu, a w `api/storage/auth.php` zapisuje się tylko hash.
- `admin/biz.js` - adres e-mail w przykładowym kliencie zamieniony na `kontakt@example.com`.
- Brak `api/storage/` (wiadomości, statystyki, baza Poczty, klucz szyfrowania, kopie), baz `.sqlite`, logów, list kontaktów i odbiorców kampanii.
- Brak plików weryfikacyjnych (`.well-known`, `BingSiteAuth.xml`, klucz IndexNow).

## Z czego składa się strona

```
index.html, regulamin.html, polityka-prywatnosci.html   strona klasyczna
strona-z-panelem-admina/, crm-dla-firmy/,
strony-dla-firm-rolniczych/                             podstrony usług (SEO)
css/  js/  img/                                         wygląd, skrypty, obrazy
admin/                                                  panel administracyjny
poczta/                                                 webmail + newsletter (stary moduł)
poczta/kampanie/                                        CRM kampanii (osadzony w Poczcie)
contact.php                                             formularz kontaktowy i rezerwacja rozmów
api/admin.php                                           API panelu
api/track.php                                           zbieranie statystyk
api/mail.php, mail-lib.php                              API Poczty (SMTP, IMAP, SQLite)
api/mail-worker.php                                     zadania w tle (cron co minutę)
api/mt.php, api/st.php                                  śledzenie otwarć, kliknięć i wypisy
api/seq-lib.php, seq-api.php                            przypomnienia i sekwencje
api/lib/crm/                                            silnik CRM kampanii
api/lib/PHPMailer/                                      PHPMailer (biblioteka zewnętrzna, LGPL)
```

## Co potrafi każda część

### Strona główna (klasyczna)
- Animowana strona firmowa: oferta, portfolio z podglądami, sekcja panelu admina, proces współpracy, FAQ, formularz wyceny.
- 9 wersji językowych (`i18n.js`, `i18n-more.js`), język wykrywany z przeglądarki, przełącznik języka.
- Jasny i ciemny motyw.
- Wszystkie treści sterowane z panelu (`data/content.json`), z podglądem niepublikowanych zmian widocznym tylko w przeglądarce administratora.
- Tryb „przerwa techniczna” włączany z panelu.
- Formularz kontaktowy z ochroną przed botami (honeypot, minimalny czas wypełnienia, limit na IP, opcjonalnie Cloudflare Turnstile).

### Laptop 3D SienickiOS (tylko na sienickiweb.pl, poza repozytorium)
- Scena Three.js z modelem laptopa, na którego ekranie działa „system operacyjny” w HTML (CSS3DRenderer).
- Okna aplikacji: portfolio, CRM, panel, oferta, kontakt, terminal, FAQ, „Umów rozmowę” z kalendarzem, WhatsApp.
- Na telefonach automatyczne przejście w płaski widok.

### Panel `/admin`
- **Przegląd:** pulpit z podsumowaniem, statystyki odwiedzin, wiadomości z formularza, Rozmowy.
- **Biznes:** mini-CRM klientów z etapami, wyceny z cennikiem usług, finanse (ewidencja sprzedaży), zadania z terminami.
- **Strona:** portfolio (wgrywanie zrzutów), edycja tekstów we wszystkich językach, wygląd i widoczność sekcji, SEO, ustawienia (dane kontaktowe, dostępność, Turnstile).
- **System:** dziennik aktywności, historia wersji (30 ostatnich publikacji z przywracaniem).
- Publikacja z wersjonowaniem, paleta poleceń (szybkie akcje), dzwonek powiadomień, odświeżanie wiadomości co 30 s.
- **Rozmowy:** rezerwacje 15-minutowych rozmów ze strony (dzień, godzina, forma: telefon, WhatsApp, Google Meet, Teams). Lista z kalendarzem miesiąca, potwierdzanie z gotową treścią maila, zmiana terminu, notatki, eksport do Google Calendar i `.ics`, powiadomienia przeglądarki z dźwiękiem, przypomnienie 15 minut przed rozmową.
- Logowanie: hash `password_hash`, sesja z CSRF, blokada po nieudanych próbach.

### Statystyki
- Własny licznik bez ciasteczek i bez zewnętrznych narzędzi: identyfikator odwiedzającego to skrót SHA-256 z IP i przeglądarki, z dobową, losową solą. IP nie jest zapisywane.
- Odrzucanie botów, limit zdarzeń na IP, podział urządzeń, źródła wejść, odsłony, czas na stronie, kliknięcia w CTA.
- Wykresy w panelu rysowane własnym modułem SVG (`admin/charts.js`), bez bibliotek.

### Poczta `/poczta`
- Webmail na prawdziwej skrzynce: odbieranie przez IMAP, wysyłanie przez SMTP (PHPMailer), foldery, czytnik, odpowiedzi w wątku, załączniki.
- Edytor wiadomości z formatowaniem (`editor.js`), podpisy, szablony.
- Kontakty z tagami i importem.
- Stary moduł newslettera (`kampanie.js`: kampanie, raporty, szablony). Obecnie zastąpiony przez CRM kampanii, `sekwencje.js` ukrywa go w menu.
- **Przypomnienia:** przy zwykłym mailu opcja „Przypomnij, jeśli nie odpisze” - po X dniach roboczych wysyła się przypomnienie jako odpowiedź w tym samym wątku, w godzinach 8-17. Odpowiedź klienta (sprawdzana przez IMAP) anuluje przypomnienie.

### Kampanie i CRM (`/poczta/#k/...`)
- Kampanie handlowe i niehandlowe z sekwencją kroków: e-maile i zadania, opóźnienia w dniach roboczych (z polskimi świętami).
- Ten sam wątek albo nowy, cytat poprzedniej wiadomości, warianty A/B, spintax `{{warianty|…|…}}`, pola personalizacji.
- Warunki po kroku (otwarcie, kliknięcie, wartość pola) i przepływy do innej kampanii.
- Okno wysyłki w strefie czasowej odbiorcy, limit nowych kontaktów dziennie.
- Wiele skrzynek nadawczych z limitami, rozgrzewaniem (20/35/50/70/100 dziennie) i bezpiecznikiem przy błędach.
- IMAP co ok. 2 minuty: odpowiedź zatrzymuje sekwencję (opcjonalnie dla całej firmy), wykrywanie autoodpowiedzi i odbić.
- Odpowiedzi z oznaczaniem zainteresowania, kolejka „Do sprawdzenia” (brakujące pola), kontakty z importem CSV i Excel (.xlsx), wykluczenia, wypisy jednym kliknięciem (`List-Unsubscribe-Post`).
- Pulpit ze statystykami: wysłane, otwarcia, kliknięcia, odpowiedzi.
- Hasła skrzynek szyfrowane w bazie (libsodium).

## Technologie

- **Front:** czysty JavaScript (ES2020+), bez frameworka i bez bundlera. Każdy moduł panelu i Poczty rozszerza wspólny obiekt (`window.SWA`, `window.SW`).
- **CSS:** własny, zmienne CSS, jasny i ciemny motyw.
- **Grafika 3D (produkcja):** Three.js + CSS3DRenderer.
- **Backend:** PHP 8 bez frameworka.
- **Dane:** pliki JSON z blokadą `flock` (panel, CRM) i SQLite przez PDO (Poczta, przypomnienia).
- **Poczta:** PHPMailer (SMTP), rozszerzenie PHP `imap`.
- **Szyfrowanie:** libsodium (`sodium`) dla haseł skrzynek w CRM, `password_hash` dla panelu.
- **Kalendarz:** pliki iCalendar (`.ics`) generowane w PHP i w przeglądarce.
- **Serwer produkcyjny:** nginx + PHP-FPM, systemd timer dla zadań w tle, Cloudflare.

## Jak uruchomić lokalnie

### Wymagania
- PHP 8.1 lub nowszy z rozszerzeniami: `pdo_sqlite`, `mbstring`, `openssl`, `sodium`, `curl`, `imap` (Poczta i przypomnienia; bez niego działa strona i panel).
- Skrzynka pocztowa z dostępem SMTP i IMAP (tylko do Poczty i kampanii).

### Kroki
1. Uruchom serwer w katalogu projektu:
   ```
   php -S 127.0.0.1:8080
   ```
2. Strona: `http://127.0.0.1:8080/`
3. Panel: `http://127.0.0.1:8080/admin/`. W `api/config.php` ustaw `user` (login). Przy pierwszym wejściu ustawisz hasło (min. 10 znaków). Katalogi `api/storage/` i `data/` tworzą się same, PHP musi mieć prawo zapisu.
4. Poczta: uzupełnij `api/mail-config.php` (adres, hasło, serwery IMAP i SMTP, `base_url`, `secret`), potem wejdź na `/poczta/`.
5. Zadania w tle (kampanie, przypomnienia, synchronizacja IMAP) - co minutę:
   ```
   * * * * * php /sciezka/do/projektu/api/mail-worker.php
   ```

### Uwagi do serwera produkcyjnego
- Na nginx trzeba zablokować `api/storage/`, `api/lib/` i `api/config.php` oraz wykonywać PHP tylko dla `contact.php` i `api/(admin|track|mail|mt).php`. Pliki z danymi i tak mają na początku strażnika zwracającego 404.
- Dla Apache jest gotowy `.htaccess`.

## Ciekawsze rozwiązania

- **CRM kampanii osadzony w webmailu.** Moduł działa w ramce w trybie osadzonym, a tytuł, adres i liczniki przekazuje do Poczty przez `postMessage`. Dla użytkownika to jedna aplikacja z jednym menu i wspólnym logowaniem.
- **Statystyki zgodne z prywatnością.** Bez ciasteczek i bez zapisywania IP: dobowa sól + SHA-256 daje unikalnych odwiedzających w danym dniu bez możliwości śledzenia ich między dniami.
- **Dostarczalność maili.** Rozgrzewanie skrzynek, dzienne limity, okno wysyłki w strefie odbiorcy, bezpiecznik zatrzymujący skrzynkę po błędach, wypis jednym kliknięciem (RFC 8058), przypomnienia jako odpowiedź w oryginalnym wątku (`In-Reply-To`, `References`).
- **Wykrywanie odpowiedzi przez IMAP.** Odpowiedź, autoodpowiedź i odbicie rozpoznawane automatycznie i zatrzymujące sekwencję.
- **Własne wykresy SVG** w panelu, zamiast ciężkiej biblioteki.
- **Panel bez bazy danych.** Treść strony to jeden plik JSON z historią 30 wersji i podglądem przed publikacją, więc kopia zapasowa to skopiowanie dwóch katalogów.
- **Formularz z ochroną bez CAPTCHA:** honeypot, minimalny czas wypełnienia, limit na IP, opcjonalnie Turnstile.
- **Rezerwacja rozmów bez zewnętrznego kalendarza:** własny kalendarz w przeglądarce, plik `.ics` w mailu do właściciela, powiadomienia i przypomnienia w panelu.
- **Strona w 9 językach** z wykrywaniem języka i edycją wszystkich wersji z panelu.

## Proces budowania (produkcja)

Na serwer trafia wersja zbudowana z tych źródeł:

- **JS:** [javascript-obfuscator](https://github.com/javascript-obfuscator/javascript-obfuscator)
  ```
  javascript-obfuscator plik.js --output dist/plik.js --compact true --string-array true \
    --string-array-encoding base64 --string-array-threshold 0.75 \
    --identifier-names-generator hexadecimal --rename-globals false --self-defending false
  ```
- **CSS:** `csso plik.css -o dist/plik.css`
- **PHP biblioteki CRM:** `php -w plik.php > dist/plik.php` (usunięcie komentarzy i białych znaków)
- Podstrony usług są generowane skryptem w Pythonie z jednego szablonu.

## Licencje

- PHPMailer - LGPL 2.1 (`api/lib/PHPMailer/LICENSE`).
- Czcionki Manrope i Onest - SIL Open Font License.
- Reszta kodu - autor: Patryk Sienicki, SienickiWeb.
