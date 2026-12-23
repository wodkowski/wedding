# Sprawdzenie formularza i nawigacji

## Wynik

113 testów automatycznych: zaliczone. Dodatkowo wykonano opisane poniżej scenariusze w przeglądarce, na komputerze i w widoku telefonu (390 × 844).

Testy używają rzeczywistego kodu `google-apps-script/Code.gs` z zastąpionymi usługami Google. Testy przeglądarkowe korzystają z lokalnego serwera na porcie 4180 i arkusza w pamięci. Nie wysyłano danych do prawdziwego arkusza.

## Scenariusze automatyczne

- Wszystkie 4 menu, każde z noclegiem i bez noclegu.
- Kontakt: sam e-mail, sam telefon, oba, adres z `+`, telefon ze spacjami i nawiasami, granice 7 i 15 cyfr.
- Odrzucanie niepoprawnego e-maila, zbyt krótkiego/długiego telefonu, niedozwolonych znaków oraz błędnego kontaktu również wtedy, gdy drugi kontakt jest prawidłowy.
- Puste imiona/nazwiska, same spacje, niepoprawne typy i wartości obecności/menu/noclegu.
- Wiele osób: 1, 3, 10, 25, 50, 100, 101; wspólne ID zgłoszenia i zachowanie kolejności.
- Obecność wszystkich, brak obecności wszystkich i mieszane odpowiedzi; opcjonalne alergie i uwagi, polskie litery, nazwiska z łącznikami, tekst wielowierszowy.
- Powtórzone osoby i ponowne wysyłki dopisują nowe wiersze, historia pozostaje zachowana.
- Puste/uszkodzone żądania, stary protokół, brak konfiguracji arkusza, awaria zapisu, zajęta blokada, awaria panelu stanu.
- Dane tekstowe pozostają tekstem w arkuszu, także przy prefiksach interpretowanych jako formuły.
- Przekierowanie nagłego ruchu do „Do sprawdzenia”, zatwierdzanie grup i zachowanie danych przy migracji nagłówków.
- Kopie zapasowe: instalacja, harmonogram, kolejne kopie i obsługa błędu tworzenia kopii.

## Scenariusze w przeglądarce

- Domyślne menu klasyczne i zapewniony nocleg; brak wyboru pokoju.
- Pusta wysyłka zaznacza wszystkie brakujące pola i pokazuje komunikaty.
- Odrzucanie imienia ze spacjami, błędnego e-maila oraz błędnego telefonu mimo poprawnego e-maila.
- Sam e-mail lub sam telefon wystarczają do zgłoszenia.
- Rezygnacja z noclegu: otwarcie popupu, anulowanie przyciskiem, anulowanie Escape i potwierdzenie.
- Podsumowanie pokazuje właściwe dane; powrót do edycji oraz Escape zachowują formularz i niczego nie wysyłają.
- Udany zapis zachowuje dane i zielone oznaczenia; zmiana uwag usuwa wszystkie oznaczenia zapisu.
- Ponowna wysyłka działa. Przy braku obecności wszystkich osób popup nie zawiera „Do zobaczenia”.
- Dodanie 10 gości, usunięcie ze środka i z końca, poprawna numeracja. Wysłanie 8 osób z mieszanym menu i obecnością: w podsumowaniu 8 osób, 5 przybywających, zapis 8 wierszy.
- HTTP 503, przerwane połączenie, błędny JSON, stara wersja skryptu, brak konfiguracji, błąd pól, błąd zapisu i niezgodna liczba potwierdzonych osób: komunikat błędu, zachowane dane, odblokowany formularz.
- Oznaczenia pól zgłoszonych przez serwer pozostają do edycji; poprawienie e-maila usuwa błąd tylko tego pola.
- Opóźniona odpowiedź: pola i przyciski pozostają zablokowane podczas wysyłania, a po zakończeniu wracają do właściwego stanu.
- Zapis w widoku telefonu działa; popup mieści się na ekranie.
- Wszystkie odnośniki menu mają istniejące cele. Brak „Planu dnia” w menu; link „Lokalizacja” prowadzi do pałacu.
- Mobilne menu otwiera się przyciskiem, zamyka po wyborze sekcji oraz Escape; brak przewijania poziomego. Na komputerze linki są widoczne w górnym pasku.

## Znalezione i poprawione problemy

1. Skrypt Google przyjmował nieużywaną już odpowiedź noclegu `unsure`. Teraz dopuszcza tylko `yes` i `no`.
2. Oznaczenie e-maila jako błędnego przez serwer znikało po ponownym włączeniu pól po wysyłce. Błędy serwera są teraz nakładane po odblokowaniu formularza i pozostają do edycji danego pola. Kolejna wysyłka usuwa nieaktualne komunikaty.

Pierwsza poprawka wymaga wklejenia aktualnego `Code.gs` i aktualizacji istniejącego wdrożenia w Google. Numer protokołu pozostaje 8.

## Powtórzenie

```powershell
node --test tests/*.test.mjs
node tests/mock-preview.mjs
```

Adres podglądu testowego: `http://127.0.0.1:4180/`.

Tryby awarii są dostępne wyłącznie w lokalnym serwerze testowym przez `?scenario=http`, `json`, `network`, `version`, `setup`, `fields`, `save`, `count` i `slow`.

## Granice weryfikacji

Testy lokalne sprawdzają logikę zapisu i reakcje interfejsu. Nie zastępują kontroli uprawnień, dostępności ani limitów działającego wdrożenia Google. W tej serii nie wykonano nowego zgłoszenia na produkcji.

## Kontrola zawijania i odstępów w tekstach

Sprawdzono wszystkie bloki tekstowe strony, rozwinięte FAQ, formularz, menu i kontakty przy szerokościach 320, 390, 650, 651, 768, 1100, 1101, 1280 oraz 1920 px. Brak sklejonych słów przy ukrywaniu podziałów linii i brak poziomego przepełnienia tekstu. Poprawiono odstępy po ręcznych podziałach linii i naturalne zawijanie akapitu przy formularzu. Ikony FAQ mają własne miejsce, również po rozwinięciu pytania.

Popup noclegu, podsumowanie z bardzo długim nazwiskiem i wielowierszowymi uwagami, potwierdzenie zapisu, odmowę obecności oraz komunikat awarii sprawdzono przy 320, 650 i 1280 px. Teksty mieszczą się w oknach i zawijają się prawidłowo. Wysyłki podczas tej kontroli trafiły wyłącznie do lokalnego arkusza testowego.
