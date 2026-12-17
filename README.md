<h1 align="center">SienickiWeb</h1>

<p align="center">
  Strona firmowa z własnym panelem administracyjnym, webmailem, kampaniami e-mail i CRM.<br>
  Czysty PHP i JavaScript, bez frameworków i bez bazy MySQL.
</p>

<p align="center">
  <a href="https://sienickiweb.pl"><b>sienickiweb.pl</b></a>
</p>

<p align="center">
  <img src="https://skillicons.dev/icons?i=php,js,html,css,threejs,sqlite,nginx,cloudflare,linux" alt="Technologie">
</p>

<p align="center">
  <img src="img/panel.webp" width="85%" alt="Panel administracyjny">
</p>

## Co to jest

Kod mojej strony firmowej i wszystkich narzędzi, na których prowadzę działalność. Zamiast składać to z gotowych usług (WordPress, Mailchimp, Calendly, Google Analytics), zbudowałem wszystko od zera:

| Moduł | Adres | Co robi |
|---|---|---|
| Strona | `/` | strona firmowa w 9 językach, jasny i ciemny motyw, formularz wyceny, rezerwacja rozmów |
| Panel administracyjny | `/admin` | edycja całej strony, statystyki, wiadomości, mini-CRM klientów, wyceny, finanse, zadania, rezerwacje rozmów |
| Poczta | `/poczta` | webmail na prawdziwej skrzynce (IMAP + SMTP), edytor, kontakty, przypomnienia o braku odpowiedzi |
| Kampanie i CRM | `/poczta/kampanie` | sekwencje maili handlowych z follow-upami, testami A/B i automatycznym wykrywaniem odpowiedzi |

## Najciekawsze funkcje

**Panel administracyjny**
- edycja wszystkich tekstów strony we wszystkich językach, z podglądem przed publikacją
- historia 30 ostatnich wersji strony z przywracaniem jednym kliknięciem
- mini-CRM: klienci z etapami, wyceny z cennikiem, ewidencja sprzedaży, zadania z terminami
- rezerwacje 15-minutowych rozmów: kalendarz, potwierdzanie gotowym mailem, eksport do Google Calendar i `.ics`, przypomnienie 15 minut przed rozmową
- wykresy rysowane własnym modułem SVG, bez bibliotek

**Statystyki bez ciasteczek**
- własny licznik odwiedzin zgodny z RODO: unikalny odwiedzający to skrót SHA-256 z dobową, losową solą, a adres IP nigdy nie jest zapisywany
- odrzucanie botów, źródła wejść, urządzenia, czas na stronie, kliknięcia w przyciski

**Kampanie e-mail**
- sekwencje kroków (maile i zadania) z opóźnieniami w dniach roboczych, z uwzględnieniem polskich świąt
- warianty A/B, spintax, personalizacja, warunki (otwarcie, kliknięcie, wartość pola)
- dbałość o dostarczalność: rozgrzewanie skrzynek, dzienne limity, okno wysyłki w strefie czasowej odbiorcy, bezpiecznik przy błędach, wypis jednym kliknięciem (RFC 8058)
- synchronizacja IMAP co ok. 2 minuty: odpowiedź, autoodpowiedź albo odbicie automatycznie zatrzymuje sekwencję
- import kontaktów z CSV i Excela, hasła skrzynek szyfrowane w bazie (libsodium)

**Formularz kontaktowy**
- ochrona przed spamem bez uciążliwej CAPTCHA: honeypot, minimalny czas wypełnienia, limit na IP, opcjonalnie Cloudflare Turnstile

## Technologie

| Warstwa | Rozwiązanie |
|---|---|
| Front | czysty JavaScript (ES2020+), bez frameworka i bundlera, własny CSS ze zmiennymi |
| Backend | PHP 8 bez frameworka |
| Dane | pliki JSON z blokadą `flock` (panel, CRM) i SQLite przez PDO (poczta, przypomnienia) |
| Poczta | PHPMailer (SMTP), rozszerzenie PHP `imap` |
| Bezpieczeństwo | `password_hash`, sesje z CSRF, blokada po nieudanych logowaniach, libsodium |
| Serwer | nginx + PHP-FPM, systemd timer do zadań w tle, Cloudflare |
| Produkcja | zaciemnianie JS (javascript-obfuscator), minifikacja CSS (csso) i PHP |

## Struktura

```
index.html, js/, css/          strona główna
admin/                         panel administracyjny (front)
poczta/                        webmail, kampanie i CRM (front)
api/admin.php                  API panelu
api/track.php                  zbieranie statystyk
api/mail.php, mail-lib.php     API poczty (SMTP, IMAP, SQLite)
api/mail-worker.php            zadania w tle (cron co minutę)
api/seq-*.php, mt.php, st.php  sekwencje, śledzenie otwarć i kliknięć, wypisy
api/lib/crm/                   silnik CRM kampanii
contact.php                    formularz kontaktowy i rezerwacja rozmów
```

## Uruchomienie lokalne

Wymagania: PHP 8.1+ z rozszerzeniami `pdo_sqlite`, `mbstring`, `openssl`, `sodium`, `curl` oraz `imap` (tylko do poczty).

```bash
php -S 127.0.0.1:8080
```

- strona: `http://127.0.0.1:8080/`
- panel: `http://127.0.0.1:8080/admin/`. Login ustawiasz w `api/config.php`, a hasło przy pierwszym logowaniu.
- poczta: uzupełnij `api/mail-config.php` danymi skrzynki i wejdź na `/poczta/`
- zadania w tle: `* * * * * php api/mail-worker.php`

Pełny opis architektury, wszystkich funkcji i procesu budowania: **[docs/OPIS-TECHNICZNY.md](docs/OPIS-TECHNICZNY.md)**.

## Uwagi

- Na [sienickiweb.pl](https://sienickiweb.pl) strona główna działa jako interaktywny laptop 3D (Three.js + CSS3DRenderer). Ten moduł nie jest częścią repozytorium; tutaj jest klasyczna wersja strony.
- Front poczty w repozytorium jest w wersji z 01.12.2026. Szczegóły w opisie technicznym.
- Dane z serwera (wiadomości, statystyki, kontakty, bazy) i wszystkie hasła zostały usunięte.

## Autor

**Patryk Sienicki** · [sienickiweb.pl](https://sienickiweb.pl) · kontakt@sienickiweb.pl

Kod publiczny w celach poglądowych (portfolio). Wszelkie prawa zastrzeżone. PHPMailer na licencji LGPL 2.1, czcionki Manrope i Onest na licencji SIL OFL.
