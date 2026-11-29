# mObywatel Challenge

Prototyp usługi mObywatela. Pokazuje opublikowany wynik głosowania plenarnego Sejmu oraz głosy posłów z wybranego okręgu.

## Uruchomienie

Otwórz `index.html` w przeglądarce lub urzyj załączonego do opisu repo linku do zahostowanej instancji GitHub Pages. Dane są dołączone do aplikacji, więc uruchomienie nie wymaga kluczy API.

## Perspektywa projektowa

Prototyp przedstawia, jak możnaby przedstawić usługę mObywatela, polegającą na prezentacji wyników głosowań Sejmu, z szczególnym uwzględnieniem okręgu wyborczego danego użytkownika.

Możliwe dodatkowe rozbudowania tej propozycji:

- dodanie wyników głosowań Senatu,
- wizualizacja siedzień parlamentu, z pokolorowanymi siedzeniami zgodnie z oddanymi głosami,
- odniesienia do dokumentów danego procesu głosowania, np. jeśli jest głosowanie o wniosek, to dodać do strony szczegółów link do PDFa danego wniosku,

Wygląd samego prototypu nie ma przy ewaluacji tej funkcji znaczenia, prototyp ma tylko przedstawić możliwość implementacji.

## Dane demonstracyjne

W panelu **Ustawienia demonstracji** można przełączyć profil między okręgami 13 (Kraków), 19 (Warszawa) i profilem bez okręgu. Panel pozwala też zasymulować awarię listy, szczegółów lub samych głosów posłów oraz brak pojedynczych wpisów. Dane pobrane przed awarią mają zapisaną kopię. Głosowanie otwarte po raz pierwszy podczas awarii pokazuje stan niedostępności w sekcji objętej awarią.

Na 3. posiedzeniu w głosowaniu nr 2 profil krakowski z opcją **Niepełne dane posłów** pokazuje jednocześnie **Nie głosowało** i **Brak danych**.

- Przy nazwiskach posłów w szczegółach głosowania wyświetlana jest przynależność do klubu lub koła według stanu zapisanego w migawce wykazu posłów. [Wykaz posłów w API Sejmu](https://api.sejm.gov.pl/sejm/term10/MP)
- Migawka z 29 listopada 2026 r. zawiera 14 głosowań plenarnych z posiedzeń 1, 2, 3 i 69 oraz wykaz posłów z datami ślubowania i wygaśnięcia mandatu. Na pierwszym posiedzeniu głosowanie nr 2 pokazuje porównanie, a głosowanie nr 1 pokazuje stan wyboru z listy. [API Sejmu](https://api.sejm.gov.pl/sejm.html) · [Zapis pierwszego dnia obrad](https://api.sejm.gov.pl/sejm/term10/proceedings/1/2023-11-13/transcripts/0) · [Zapis trzeciego dnia 69. posiedzenia](https://api.sejm.gov.pl/sejm/term10/proceedings/69/2026-11-19/transcripts/0)
- Okręgi odpowiadają granicom wyborów do Sejmu z 2023 r. Wyszukiwarka dopasowuje siedmiocyfrowe kody TERYT gmin do okręgów przez kod powiatu, w tym miast na prawach powiatu. [Obwieszczenie PKW](https://sejmsenat2023.pkw.gov.pl/sejmsenat2023/statics/PKW_OBWIESZCZENIA/uploaded_files/1692234911_obwieszczenie-o-okregach-wyborczych.pdf) · [Pełne pliki rejestru TERYT](https://eteryt.stat.gov.pl/eTeryt/rejestr_teryt/udostepnianie_danych/baza_teryt/uzytkownicy_indywidualni/pobieranie/pliki_pelne.aspx)
- Interfejsy danych Sejmu, katalogu gmin i rejestru wyborców są symulowane w `data.js`. Profil, wybrany okręg i zapisane wyniki są przechowywane w sesji przeglądarki. [Wybory w mObywatelu](https://www.gov.pl/web/cyfryzacja/wybory-z-aplikacja-mobywatel)

## Licensing

This project is licensed under MIT/X11 license.

## Contact

If you have any suggestions or you want to ask me something, go to official [Strayker Software Discord Server!](https://discord.gg/ytdkCVD)
