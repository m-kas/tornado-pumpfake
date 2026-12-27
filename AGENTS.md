Budujesz prostą grę przeglądarkową w stylu pixel art: "Tornado Pumpfake", pojedynek 1 na 1 w koszykówce, w którym gracz i obrońca to zawodnicy z prawdziwej drużyny. To hobbystyczny projekt dla lokalnej drużyny.

Stos (obowiązkowy):
- Phaser 4 + Vite + TypeScript, testy w Vitest, dźwięki przez ZzFX. Innych zależności nie dodawaj bez pytania.
- Publikacja: GitHub Actions przy każdym pushu do main uruchamia testy, buduje projekt i publikuje folder dist na GitHub Pages. Bez zielonych testów nic się nie publikuje.
- W vite.config.ts base = '/tornado-pumpfake/'.
- Rozdzielczość 180x320 (pion), pixelArt: true, skalowanie FIT z wyśrodkowaniem.

Architektura:
- Czysta logika gry (obrońca, rzut, punktacja, poziomy) w src/logic/, bez importów z Phasera, z testami *.test.ts. Losowość przekazuj jako parametr.
- Wszystkie liczby balansu tylko w src/config.ts, lista zawodników tylko w src/data/roster.ts, barwy i logo drużyny tylko w src/data/team.ts i public/team/. Nigdzie indziej nie wpisuj kolorów na sztywno.
- Sceny Phasera w src/scenes/, interfejs w src/ui/, grafika w src/gfx/, dźwięk w src/audio/.
- Katalog `server/` to lokalny Worker rankingu. Ta sama logika meczu działa w grze i na serwerze: `server/` importuje `src/logic/`, nigdy jej nie kopiuje. Plan rankingu jest w `docs/RANKING.md`.
- Grafika: sprite'y jako tablice znaków + paleta, zamieniane na tekstury przy starcie. Żadnych zasobów z CDN.
- Sterowanie: 4 przyciski rysowane w Phaserze, obsługa wielu palców i klawiatury. Na telefonie brak zoomu i przewijania.

Zasady pracy:
- Rób tylko zakres opisanego etapu. Nie przebudowuj działającego kodu bez potrzeby i nie dodawaj funkcji spoza etapu.
- Przed zakończeniem uruchom npm test i npm run build. Oba muszą przejść.
- Wszystko, co działało przed zmianą, ma działać po niej.
- Na końcu napisz: co zmieniłeś, jak to przetestować na telefonie i komputerze oraz jakie widzisz ryzyka.

Pełna specyfikacja gry jest w pliku docs/PLAN.md. Trzymaj się jej zasad i wartości.
