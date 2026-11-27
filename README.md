# Double Dummy — niezależny analizator rozdań

Polski interfejs statyczny; DDS działa lokalnie w jednowątkowym Web Workerze. Nie ma serwera obliczeniowego. Do uruchomienia lokalnego użyj serwera HTTP, np. `python3 -m http.server 8080`, i otwórz `http://localhost:8080/`.

## Dane wejściowe

- Wpisz cztery ręce (kropki oddzielają piki, kiery, kara i trefle) lub wybierz karty dotykowo.
- Wczytaj PBN albo JSON z portalu wyników. Przy wielu zapisach wybierz rozdanie i stół. Kontrakt i rozgrywającego można zmienić.
- Przygotowany adres do przyszłej integracji: `#turniej=22&rozdanie=7&runda=2&stol=1`. Analizator sam odczyta publiczny katalog i JSON turnieju. Portal nie został zmieniony.

Ocena przy karcie pokazuje końcowy wynik względem kontraktu przy optymalnej dalszej grze, zawsze z perspektywy deklaranta. Nie jest to odtworzenie historycznej rozgrywki. Założenia są informacją o rozdaniu i nie zmieniają liczby lew.

## Silnik

- DDS 2.9.0, commit `8d75755c8df81999557758c9757514edb94017bc`; Emscripten 3.1.74; bez SIMD i pamięci współdzielonej.
- Budowanie: `bash build-dds.sh /ścieżka/do/dds` po aktywowaniu Emscripten. Licencja jest w `engine/LICENSE`.
- Test: `node test.mjs`. Do wdrożenia statycznego publikuj katalog repozytorium, w tym `engine/dds.js` i `engine/dds.wasm`.
- Android 10 i iOS 15 wymagają jeszcze prób wydajności na urządzeniach; wersja nie uzależnia silnika od nowych rozszerzeń WASM.
