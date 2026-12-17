# Tornado Pumpfake – plan gry i etapy dla agentów

Dec 17, 2026 · @Marcin

## Ocena pomysłu

Pomysł jest dobry i da się go zrobić w kilka godzin: jeden pojedynek 1 na 1, cztery przyciski, bez fizyki i bez backendu. Brakuje mu jednak zasad, które mówią, kiedy dana akcja działa, a kiedy jest błędem. Bez nich gracz nie poczuje, że jego decyzje mają znaczenie.

**Co jest dobre**

- Mały zakres i jasna pętla: akcja, reakcja obrońcy, kosz albo pudło, wszystko w kilka sekund.
- Pump fake jako główny motyw pasuje do nazwy projektu i do pixel artu (skok obrońcy i zachwianie dobrze wyglądają w animacji).
- Telefon od początku: drużyna będzie grać głównie na telefonach.
- Kolejne poziomy prowadzą od nauki rzutu do prawdziwego pojedynku.

**Co poprawić przed startem prac**

1. **Macierz decyzji.** Agent sam nie wymyśli dobrego balansu. Trzeba zapisać, która akcja wygrywa z którym stanem obrońcy (sekcja „Zasady gry”).
2. **Czytelność zamiast losowości.** Obrońca pokazuje swój stan postawą, skokiem albo zachwianiem, a nad graczem pojawia się „OPEN!”. Szanse są albo wyraźnie wysokie, albo wyraźnie niskie, nigdy 50/50.
3. **Zwód nie działa zawsze.** Z każdym kolejnym fake’iem z rzędu maleje szansa, że obrońca się nabierze. Inaczej najlepszą strategią będzie klikanie w kółko jednego przycisku.
4. **Moment rzutu to pasek.** Trzymasz SHOOT i puszczasz w zielonej strefie. Powstaje dylemat: rzucić szybko, ale niecelnie, czy idealnie, ale ryzykując, że obrońca doskoczy.
5. **Czas to zegar akcji, nie zegar gry.** Każde posiadanie ma swój zegar (od 8 s do 4 s), a rundę kończą 3 straty. To gra „na rekord”, której wyniki łatwo porównać w drużynie.
6. **Dwie strony zamiast swobodnego ruchu.** Gracz stoi po lewej albo po prawej, a crossover przerzuca go na drugą stronę. Nie potrzeba żadnej fizyki, a crossover ma jasny sens.

**Decyzje kierunkowe przyjęte w tym planie**

- Phaser 4, Vite i TypeScript. Po każdym pushu do main GitHub Actions testuje i buduje grę, a potem publikuje ją na GitHub Pages.
- Pionowy ekran (telefon trzymany normalnie) i 4 duże przyciski.
- Już w wersji 1 gracz wybiera zawodnika z listy drużyny, a obrońca jest losowany spośród pozostałych.
- Najpierw grywalna wersja na prostokątach (etapy 0–3), potem drużyna, barwy z logo, grafika i dźwięk.
- Rekordy zapisują się lokalnie na urządzeniu, osobno dla każdego zawodnika. Wynik można wysłać przyciskiem „Udostępnij”, bez serwera.

## Zasady gry

Każde posiadanie to krótka zagadka: najpierw stworzyć sobie otwartą pozycję, potem rzucić albo wejść pod kosz. Obrońca ma kilka prostych, widocznych stanów, a gracz uczy się je rozpoznawać i karać.

**Pętla jednego posiadania**

1. Gracz pojawia się z piłką za linią rzutów za 3, po lewej albo po prawej stronie. Obrońca stoi naprzeciw niego.
2. Rusza zegar akcji (na początku 8 s).
3. Gracz używa akcji: Fake, Crossover, Drive, Shoot.
4. Obrońca reaguje zgodnie ze swoim stanem (macierz niżej).
5. Kosz daje punkty i nowe posiadanie. Pudło, blok, strata albo koniec zegara zabierają jedno z 3 żyć i też zaczynają nowe posiadanie.

**Boisko**

- Widok zza pleców gracza: kosz u góry ekranu, gracz na dole, obrońca pomiędzy nimi.
- Gracz ma dwie pozycje: LEWA i PRAWA. Obrońca też ma dwie i stara się stać naprzeciw gracza.
- Wewnętrzna rozdzielczość 180 × 320 px: górne ok. 200 px to boisko, dolne ok. 120 px to przyciski. Skalowanie bez wygładzania, żeby piksele były ostre.

**Cztery akcje**

| Akcja | Co robi | Ryzyko |
| --- | --- | --- |
| Shoot (przytrzymaj i puść) | Pasek napełnia się w ok. 0,6 s. Puszczenie w zielonej strefie to idealny rzut. Celny rzut daje 3 pkt. | Gdy obrońca stoi naprzeciw i jest GOTOWY, rzut jest kontestowany i może zostać zablokowany. |
| Fake | Obrońca może się nabrać i wyskoczyć. | Każdy kolejny fake z rzędu ma mniejszą szansę. Nieudany fake tylko zabiera czas. |
| Crossover | Gracz przechodzi na drugą stronę (animacja ok. 0,3 s). Obrońca rusza za nim z opóźnieniem zależnym od poziomu. | Na wyższych poziomach okno jest bardzo krótkie. Każdy kolejny crossover z rzędu obrońca czyta o 30% szybciej. |
| Drive | Wejście pod kosz. Udany lay-up wpada w 90% przypadków (bez paska) i daje 2 pkt. | Gdy obrońca jest GOTOWY naprzeciw, to strata (faul w ataku). |

**Macierz decyzji: stan obrońcy × akcja gracza**

| Stan obrońcy | Jak to widać | Shoot | Drive | Fake | Crossover |
| --- | --- | --- | --- | --- | --- |
| GOTOWY | Stoi naprzeciw, ugięte nogi, ręce w górze | Kontestowany: blok z szansą wg poziomu, a bez bloku skuteczność × 0,5 | Strata | Nabiera się z szansą wg poziomu i przechodzi w W POWIETRZU. Jeśli nie, nic się nie dzieje | Gracz zmienia stronę, obrońca przechodzi w PRZESUWA SIĘ |
| PRZESUWA SIĘ | Po crossoverze: chwila zawahania (opóźnienie wg poziomu), potem dosuwa się w ok. 0,25 s | OPEN, jeśli puścisz, zanim dojdzie. Potem jak GOTOWY | Udany lay-up, jeśli obrońca jeszcze nie ruszył. Jeśli już się dosuwa, lay-up kontestowany (skuteczność ×0,5) | Bez efektu | Jeśli obrońca jeszcze nie ruszył, gracz wraca prosto na niego i obrońca od razu jest GOTOWY. Jeśli już się przesuwa, reaguje od nowa, ale szybciej |
| W POWIETRZU | Nabrał się na fake i skacze, ok. 0,7 s | OPEN | Udany lay-up | Bez efektu | Kombinacja: obrońca po wylądowaniu przechodzi w ZACHWIANY |
| WYCHYLONY (od poz. 5) | Zgaduje crossover i pochyla się w drugą stronę, ok. 0,6 s | OPEN | Udany lay-up | Jak GOTOWY | Pułapka: obrońca od razu jest na miejscu, stan GOTOWY |
| ZACHWIANY | Po kombinacji fake + crossover traci równowagę i siada, ok. 1,2 s | OPEN + bonus ANKLE BREAKER | Udany lay-up + bonus ANKLE BREAKER | Bez efektu | Gracz zmienia stronę, stan trwa dalej |

*Diagram: Każdy stan poza GOTOWYM to okno na punkty (stany obrońcy · 5 stanów i przejścia między nimi)*

Każda ścieżka wraca do stanu GOTOWY. Gracz ma rzucić albo wejść pod kosz, zanim obrońca tam wróci.

**Jak liczyć skuteczność rzutu**

- Zielona strefa paska: 95%, gdy rzut jest OPEN. Żółta strefa obok zielonej: 70%. Reszta paska albo puszczenie po zapełnieniu: 25%.
- Rzut kontestowany: najpierw losujemy blok (szansa wg poziomu). Jeśli bloku nie ma, skuteczność z paska mnożymy przez 0,5.
- Stan obrońcy sprawdzamy w chwili puszczenia przycisku, nie w chwili jego naciśnięcia. Stąd dylemat: szybki rzut czy idealny.
- Na poziomie 1 nie ma obrońcy, więc każdy rzut jest OPEN.

**Rodzaje rzutów.** Rzut kończy się nie tylko trafieniem albo pudłem. Szanse się nie zmieniają, a rodzaj rzutu dobiera tylko animację, napis i później dźwięk:

| Rodzaj | Kiedy | Co widać |
| --- | --- | --- |
| SWISH | Trafienie z zielonej strefy | Piłka czysto przez siatkę |
| Z obręczy | Trafienie z żółtej albo czerwonej strefy | Odbicie od obręczy i do środka |
| Wykręcony | Pudło z żółtej strefy | Piłka krąży po obręczy i wypada |
| AIRBALL | Pudło po bardzo wczesnym puszczeniu (pierwsze 30% paska) | Piłka nie dolatuje do kosza |
| Odbity | Każde inne pudło | Odbicie od obręczy na zewnątrz |

**Informacja o puszczeniu.** Po każdym rzucie nad paskiem pojawia się ZA WCZEŚNIE, IDEALNIE albo ZA PÓŹNO, więc gracz szybko uczy się timingu. Idealne puszczenie zatrzymuje grę na 60 ms i rozświetla pasek. Rodzaj rzutu (SWISH, AIRBALL itd.) i punkty pojawiają się dopiero wtedy, gdy piłka doleci do kosza, żeby nie zdradzać wyniku w trakcie lotu. Na poziomie 1, do pierwszego trafienia, widać podpowiedź „Przytrzymaj SHOOT i puść w zielonym”.

**Reguła powtórek.** Ta sama akcja powtórzona z rzędu działa coraz słabiej. Każdy kolejny fake obniża szansę nabrania się o 25 punktów procentowych, a każdy kolejny crossover skraca opóźnienie obrońcy o 30%. Licznik zeruje się po innej akcji albo w nowym posiadaniu.

**Akcje w trakcie animacji.** Crossover i inne ruchy trwają ułamek sekundy. Akcja naciśnięta najwyżej 150 ms przed końcem animacji wykona się zaraz po niej, a starsza przepada, więc sterowanie na telefonie nie gubi szybkich kliknięć. Podczas ładowania rzutu pozostałe przyciski nie działają: zaczęty rzut to podjęta decyzja.

**Obrońca uczy się (od poziomu 3).** Jeśli gracz zdobędzie punkty dwa razy z rzędu tym samym sposobem (akcja otwierająca + kończąca), przy kolejnej próbie tego sposobu obrońca reaguje szybciej (×0,5) i trudniej się nabiera (−30 pkt proc.). Przy pierwszym takim razie pojawia się napis PRZEJRZAŁ CIĘ!. Pamięć sposobów obejmuje kolejne posiadania, a zeruje się po zdobyciu punktów innym sposobem. Parametry są w profilu obrońcy, a tryb trenera używa tego samego mechanizmu z mocniejszymi wartościami. Dzięki temu żadna jedna sztuczka nie wystarcza na całą rundę.

**Sygnały dla gracza.** Krótkie napisy w stylu arcade: OPEN!, BLOCKED!, NABRAŁ SIĘ!, ANKLE BREAKER!, SWISH (idealny rzut), FAUL W ATAKU, CZAS! Nad graczem świeci znacznik OPEN zawsze wtedy, gdy rzut nie byłby kontestowany.

## Drużyna i wybór zawodnika

Gracz wybiera, którym zawodnikiem z drużyny gra, a obrońcą jest inny zawodnik, losowany z tej samej listy. Postacie różnią się tylko wyglądem i numerem, więc wybór nie zmienia trudności.

**Lista zawodników**

- Jedna tablica `ROSTER` w pliku src/data/roster.ts, obok `CONFIG`. Nowy zawodnik to jedna linia.
- Pola obowiązkowe: stały identyfikator (id, np. „kuba”), numer i nazwa wyświetlana: imię i pierwsza litera nazwiska, np. JAKUB B. (do 14 znaków, wielkie litery, na karcie może zająć dwie linie). Pełne nazwiska nie trafiają do kodu ani na stronę. Id ustalamy raz i nie zmieniamy, nawet gdy zawodnik zmieni numer. Rekordy zapisują się po id, więc zmiana numeru albo nazwy ich nie gubi, a dwa takie same numery niczego nie psują.
- Pola opcjonalne: kolor skóry (0–3), kolor włosów (0–4), wzrost (niski, sredni, wysoki = sprite 22, 24 albo 26 px). Brak pola oznacza wartość domyślną.

```javascript
const ROSTER = [
  { id: "leon-k7",   nr: 7,  nazwa: "LEON K.",  skora: 1, wlosy: 0, wzrost: "sredni" },
  { id: "jakub-b28", nr: 28, nazwa: "JAKUB B.", skora: 2, wlosy: 3, wzrost: "wysoki" },
  { id: "maksymilian-c99", nr: 99, nazwa: "MAKSYMILIAN C." }
];
```

**Wybór zawodnika**

- Po ekranie tytułowym gracz widzi siatkę kart: 3 kolumny, przewijana, gdy zawodników jest dużo. Na karcie duży numer, nazwa i rekord tego zawodnika na tym urządzeniu.
- Dotknięcie karty zaznacza zawodnika, GRAJ startuje grę, LOSUJ wybiera kogoś losowo.
- Gra pamięta ostatni wybór, więc przy kolejnej grze wystarczy nacisnąć GRAJ.

**Losowanie obrońcy**

- Obrońca jest losowany spośród pozostałych zawodników, osobno na każdy poziom od 2 w górę. Nikt się nie powtarza, dopóki nie zagrają wszyscy.
- Baner poziomu przedstawia rywala: „POZIOM 3 · BRONI #12 MAREK”.
- Gracz gra w koszulce drużyny, obrońca w drugim komplecie, np. jasnym jak na treningu. Obaj mają swoje numery na koszulkach.
- Gdy na liście jest mniej niż 2 zawodników, broni ogólny „RYWAL”.

**Gdzie widać zawodników:** w HUD (numery gracza i obrońcy), na ekranie końca gry (rekord zawodnika i rekord urządzenia) oraz w udostępnianym wyniku: „#7 KUBA: 87 pkt (poziom 6) w Tornado Pumpfake! Pobij mnie: \[adres\]”.

**Rywalizacja w drużynie.** Gra liczy, ile punktów zdobyłeś przeciw każdemu koledze oraz kto cię najczęściej blokował i odbierał piłkę. Karta wyniku pokazuje jedną taką ciekawostkę, np. „Najczęściej blokował cię #12 MAREK” albo „Najwięcej punktów na #7 KUBA”. To gotowy temat do rozmowy w szatni. Na karcie zawodnika w wyborze widać też liczbę rozegranych gier.

**Zgoda drużyny.** Gra będzie pod publicznym adresem, więc przed publikacją zapytajcie zawodników, czy chcą być na liście. Bezpieczniej używać imion albo pseudonimów niż nazwisk. W drużynie juniorskiej warto mieć zgodę rodziców.

## Barwy i logo drużyny

Wszystkie kolory i logo drużyny są w jednym pliku `src/data/team.ts` i w folderze `public/team/`. Zmiana barw albo logo nie wymaga ruszania kodu gry.

**Co przygotować**

- Logo w oryginale (PNG z przezroczystym tłem albo SVG). Posłuży do favicony, ikony aplikacji i podglądu linku.
- Logo w wersji pikselowej, z przezroczystym tłem: 64 × 64 px do menu i 24 × 24 px na boisko. Gra ma rozdzielczość 180 × 320, więc większe logo i tak zostałoby zmniejszone i rozmyte.
- Najprościej zmniejszyć oryginał w edytorze grafiki metodą „najbliższy sąsiad” i ręcznie poprawić kilka pikseli. Agent może zrobić pierwszą wersję, ale zwykle trzeba ją poprawić.
- Kolory drużyny w zapisie HEX (z księgi znaku albo odczytane z logo): główny, drugi i akcent. Do tego kolory dwóch kompletów strojów: domowego dla gracza i drugiego dla obrońcy.

**Plik motywu (przykładowe wartości)**

```typescript
export const TEAM = {
  nazwa: "[NAZWA DRUŻYNY]",
  kolory: {
    glowny: "#1B2A6B",
    drugi:  "#F5C400",
    akcent: "#E63946",
    ciemny: "#0D1333",  // tło menu i HUD
    jasny:  "#F4F1E8"   // napisy
  },
  stroje: {
    domowy: { koszulka: "#1B2A6B", spodenki: "#1B2A6B", wykonczenie: "#F5C400" },
    drugi:  { koszulka: "#F4F1E8", spodenki: "#F4F1E8", wykonczenie: "#1B2A6B" }
  },
  logo: { pelne: "team/logo.png", menu: "team/logo-64.png", male: "team/logo-24.png" }
};
```

**Gdzie jest logo**

| Miejsce | Wersja | Uwagi |
| --- | --- | --- |
| Ekran tytułowy | 64 × 64 px | Nad nazwą gry |
| Środek parkietu | 24 × 24 px | Ok. 40% krycia, żeby nie przeszkadzało w czytaniu akcji |
| Tablica za koszem | 24 × 24 px | Widoczne przy każdym rzucie |
| Ekran końca gry | 64 × 64 px | Obok wyniku, ładnie wygląda na zrzucie ekranu wysyłanym na grupę |
| Favicon, ikona aplikacji, podgląd linku | oryginał | Poza grą, więc w pełnej jakości |

**Gdzie są kolory**

- Przyciski i HUD: tło w kolorze głównym, napisy w jasnym, SHOOT i licznik serii w akcencie.
- Boisko: pole trzech sekund i koło środkowe w przygaszonym kolorze głównym, linie w jasnym.
- Postacie: gracz w stroju domowym, obrońca w drugim komplecie.
- Menu i wybór zawodnika: ciemne tło, karty w kolorze głównym, zaznaczona karta w akcencie.
- Publiczność, cząsteczki przy SWISH i baner poziomu w barwach drużyny.

**Zasady.** Kolory pochodzą wyłącznie z `team.ts` i żaden inny plik nie wpisuje ich na sztywno. Ta zasada obowiązuje od etapu 0, wtedy jeszcze z kolorami zastępczymi. Wyjątkiem są kolory sygnałów gry: strefy paska (zielona, żółta, czerwona) i znacznik OPEN mają stałe kolory, niezależne od barw drużyny, żeby gra była czytelna. Napisy mają kontrast z tłem co najmniej 4,5:1, a gdy barwa drużyny jest zbyt jasna albo ciemna, gra sama przełącza tekst na jasny lub ciemny.

## Progresja i punktacja

Runda trwa, dopóki gracz ma życia (na start 3). Co 3 celne rzuty zaczyna się kolejny poziom, a od poziomu 6 trudność rośnie już powoli i bez końca.

**Życia**

- Życie zabiera: pudło, blok, strata przy Drive albo koniec zegara akcji.
- Na poziomie 1 żadna pomyłka nie zabiera życia, bo to nauka rzutu.
- Seria 6 trafień z rzędu (wejście na mnożnik ×3) oddaje jedno życie, najwyżej do 3. Wartość jest w `CONFIG`, a 0 wyłącza tę zasadę.
- Gdy życia się skończą, gra pokazuje ekran wyniku z rekordem.

**Punkty**

- Rzut z dystansu: 3 pkt. Lay-up po Drive: 2 pkt.
- SWISH (rzut z zielonej strefy): +1 pkt. ANKLE BREAKER: +2 pkt.
- Mnożnik serii działa na całą akcję: 1–2 trafienia z rzędu ×1, 3–5 trafień ×2, od 6 trafień ×3. Seria zeruje się po stracie życia.
- Przykład: 7. trafienie z rzędu, SWISH za 3 daje (3 + 1) × 3 = 12 pkt.

**Bonusy**

- **BUZZER BEATER:** rzut puszczony w ostatniej sekundzie zegara akcji, jeśli wpadnie, daje +1 pkt. Przez ostatnie 3 s zegar pulsuje na czerwono.
- **MONEY BALL:** mniej więcej co piąte posiadanie (losowo, szansa w `CONFIG`) piłka ma inny kolor, docelowo barwy drużyny. Punkty za tę akcję liczą się podwójnie, jak kolorowe piłki w konkursie rzutów za 3.
- Kolejność liczenia: (punkty za rzut + bonusy) × mnożnik serii × 2 za MONEY BALL.

**Poziomy: wartości startowe do strojenia**

| Poziom | Obrońca | Opóźnienie po crossoverze | Szansa na nabranie się | Szansa bloku | Zegar akcji | Zielona strefa paska |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | brak, nauka rzutu | – | – | – | 8 s | 25% paska |
| 2 | wolny | 700 ms | 80% | 35% | 8 s | 20% |
| 3 | szybszy | 550 ms | 65% | 50% | 8 s | 18% |
| 4 | szybszy, mniej czasu | 550 ms | 65% | 65% | 5 s | 18% |
| 5 | mocny, zaczyna się wychylać | 300 ms | 50% | 80% | 5 s | 12% |
| 6 i dalej | z każdym poziomem trochę lepszy | −20 ms na poziom, min. 180 ms | −3 pkt proc. na poziom, min. 30% | +2 pkt proc. na poziom, maks. 90% | 4 s | −1 pkt proc. na poziom, min. 8% |

Od poziomu 5 obrońca mniej więcej co 2–3 s, z szansą 30%, wchodzi w stan WYCHYLONY. Wszystkie liczby z tej sekcji trzymamy w jednym obiekcie `CONFIG` w pliku src/config.ts, żeby balans zmieniać bez grzebania w logice.

**Nowość na banerze poziomu.** Każdy poziom zmienia głównie jedną rzecz i pokazuje ją na banerze jednym zdaniem: poziom 3 szybszego obrońcę, poziom 4 krótszy zegar, poziom 5 wychylanie. Gracz uczy się w trakcie gry, bez osobnego samouczka:

| Poziom | Napis na banerze |
| --- | --- |
| 2 | OBROŃCA! Zwód albo crossover, potem rzut |
| 3 | Obrońca jest szybszy |
| 4 | Mniej czasu na akcję |
| 5 | Obrońca zgaduje: gdy się wychyla, wchodź pod kosz |

**Rekord w trakcie gry.** Gdy wynik przebije dotychczasowy rekord, na chwilę pojawia się REKORD POBITY!, a ekran końca gry pokazuje NOWY REKORD.

**Cel balansu.** Przeciętny gracz kończy rundę na poziomie 4–5 po 2–3 minutach, a dobry dochodzi do poziomu 7 i dalej. Symulacja z etapu 3 sprawdza te liczby na botach, a test z drużyną na ludziach. Wynik symulacji z 17 grudnia 2026: dobry bot dochodzi do poziomu 8, przeciętny do 3, a żadne zagranie powtarzane w kółko nie przekracza 66% skuteczności. Do obserwacji w teście z drużyną: skok trudności na poziomie 5.

## Tryb trenera (easter egg)

W tym ukrytym trybie zawsze broni trener drużyny. Na start jest średnio trudny, żeby gracz poczuł, że da się go pokonać. Rośnie jednak dużo szybciej niż zwykli obrońcy i po kilku poziomach jest najtrudniejszym rywalem w grze.

**Odblokowanie**

- Na ekranie tytułowym trzeba dotknąć logo drużyny 5 razy w ciągu 3 s. Te dotknięcia nie uruchamiają zwykłej gry.
- Po pierwszym odkryciu w menu zostaje na stałe przycisk TRENER.
- Przełącznik `CONFIG.coach.widocznyOdRazu`: wartość true pokazuje przycisk od początku, bez szukania easter egga.

**Przebieg**

- Zawodnika wybierasz jak zwykle, z tej samej listy. Trener broni od pierwszego posiadania, bez poziomu nauki.
- Kolejny poziom co 2 trafienia zamiast co 3.
- Trener czyta grę od początku: stan WYCHYLONY działa od poziomu 1, a reguła powtórek jest mocniejsza (fake −35 pkt proc., crossover −40%).
- **Rozgryzł cię.** Sztuczka, która weszła dwa razy z rzędu, przestaje działać: przy trzeciej próbie tego samego sposobu szansa na nabranie się i opóźnienie trenera spadają o połowę. Sposób to akcja otwierająca (fake, crossover albo ich kombinacja) plus akcja kończąca (shoot albo drive). Napis ROZGRYZŁ CIĘ! podpowiada, że trzeba zmienić zagranie. To ten sam mechanizm co „obrońca uczy się” u zwykłych obrońców, tylko działa od pierwszego posiadania.

**Poziomy trenera: wartości startowe do strojenia**

| Poziom trenera | Opóźnienie po crossoverze | Szansa na nabranie się | Szansa bloku | Zegar akcji | Zielona strefa paska |
| --- | --- | --- | --- | --- | --- |
| 1 (nieco trudniejszy niż poziom 3 zwykłej gry) | 450 ms | 65% | 65% | 6 s | 16% |
| 2 | 330 ms | 50% | 75% | 5 s | 13% |
| 3 | 240 ms | 40% | 85% | 4 s | 10% |
| 4 (maksimum zwykłej gry) | 180 ms | 30% | 90% | 4 s | 8% |
| 5 i dalej | −15 ms na poziom, min. 120 ms | −3 pkt proc. na poziom, min. 15% | +1 pkt proc. na poziom, maks. 95% | 3,5 s | −0,5 pkt proc. na poziom, min. 6% |

**Wynik i nagroda**

- Punkty liczone jak w zwykłej grze, ale z mnożnikiem ×2. Każdy zawodnik ma osobny rekord „z trenerem”.
- Kto dojdzie do poziomu 5 trenera, dostaje na karcie zawodnika gwiazdkę TRENER POKONANY. Udostępniany tekst brzmi wtedy: „#7 KUBA: trener pokonany! 64 pkt w Tornado Pumpfake”.

**Wygląd.** Trener jest wyższy od zawodników, ma dres w ciemnym kolorze drużyny z akcentem i gwizdek. Wchodzi z banerem TRENER WCHODZI DO GRY i dźwiękiem gwizdka. Jego dane są w `src/data/roster.ts` jako osobny obiekt, a zamiast słowa TRENER można wpisać jego ksywkę, jeśli się zgodzi:

```typescript
export const COACH = { nazwa: "TRENER", wzrost: "wysoki", skora: 1, wlosy: 4 };
```

## Sterowanie

Ten sam układ działa na telefonie i na komputerze: cztery duże przyciski pod boiskiem. Klawiatura to tylko skróty do tych samych akcji.

**Telefon (ekran pionowy)**

- Górne ok. 65% ekranu zajmuje boisko, dolne ok. 35% siatka 2 × 2 przycisków.
- Lewa ręka przygotowuje akcję, prawa ją kończy. Lewa kolumna: FAKE (góra), CROSS (dół). Prawa kolumna: DRIVE (góra), SHOOT (dół).
- SHOOT jest największy i leży pod prawym kciukiem. Każdy przycisk ma co najmniej 64 × 64 px, ikonę i podpis.
- SHOOT działa na przytrzymanie: naciśnięcie uruchamia pasek nad graczem, puszczenie oddaje rzut. Przyciski rysuje Phaser, który obsługuje dotyk, mysz i kilka palców naraz.
- Bez zoomu, przewijania i menu kontekstowego: `touch-action: none`, meta viewport bez skalowania, `user-select: none`.
- Krótka wibracja przy koszu i bloku (`navigator.vibrate`). Działa na Androidzie, iPhone ją po prostu pominie.
- Po obróceniu telefonu gra zostaje na środku z pasami po bokach. Nie blokujemy obrotu.

**Komputer**

- Przyciski na ekranie da się klikać myszą.
- Skróty: Spacja = Shoot (przytrzymaj i puść), ← lub → = Crossover, ↑ = Drive, ↓ = Fake. Alternatywnie A/D, W, S.
- Enter albo Spacja zatwierdza na ekranach menu.

**Poza wersją 1:** gesty przesunięcia palcem oraz joystick ze swobodnym ruchem. Gesty można dodać później jako alternatywę dla przycisków, ale trudniej je zrobić niezawodnie i gracz musi je najpierw odkryć.

## Technika i stały brief dla agenta

Grę budujemy w Phaserze 4 z Vite i TypeScriptem. Po każdym pushu do main GitHub Actions uruchamia testy, buduje projekt i publikuje go na GitHub Pages. Framework daje gotowe efekty i przyspiesza pracę, a logika gry zostaje poza nim, w testowalnych modułach.

**Stos technologiczny**

| Element | Wybór | Co daje |
| --- | --- | --- |
| Silnik gry | [Phaser 4](https://github.com/phaserjs/phaser/discussions/7274) | Sceny, sprite’y i animacje, tweeny, cząsteczki, trzęsienie kamery, dźwięk i obsługa wielu palców. Repozytorium Phasera ma folder skills/ z wiedzą dla agentów AI |
| Budowanie | [Vite](https://vite.dev/guide/static-deploy) + TypeScript | Podgląd na żywo podczas pracy. TypeScript wyłapuje błędy agenta, zanim gra się uruchomi |
| Testy | Vitest | Macierz decyzji, punktacja i poziomy sprawdzane automatycznie przy każdym pushu |
| Dźwięk | [ZzFX](https://npmjs.com/package/zzfx) | Efekty generowane z kilku liczb, bez plików audio. Dźwięki projektuje się w przeglądarkowym edytorze ZzFX |
| Publikacja | GitHub Actions + GitHub Pages | Push do main to nowa wersja online po kilku minutach, za darmo |

**Założenia techniczne**

- Rozdzielczość 180 × 320, `pixelArt: true`, skalowanie FIT z wyśrodkowaniem, renderer WebGL.
- Logika gry (obrońca, rzut, punkty, poziomy) w czystych modułach w `src/logic/`, bez importów z Phasera. Losowość trafia tam jako parametr, więc testy są powtarzalne.
- Barwy i logo drużyny w src/data/team.ts, wszystkie liczby balansu w `src/config.ts`, lista zawodników w `src/data/roster.ts`.
- Grafika: sprite’y jako tablice znaków plus paleta, zamieniane na tekstury przy starcie (`textures.generate` w Phaserze). Później można je podmienić na arkusze PNG narysowane ręcznie.
- Czcionka: pikselowa czcionka bitmapowa z polskimi znakami, dołączona do projektu, nie z zewnętrznego serwera.
- Rekordy zawodników i ostatni wybór w `localStorage`.
- Tryb debug po dopisaniu `?debug=1` do adresu: stan obrońcy, aktualne szanse, licznik powtórek, FPS.
- Dozwolone zależności: phaser, zzfx, vite, typescript, vitest. Każda kolejna tylko po uzgodnieniu.

**Fundamenty od etapu 1**

- **Zdarzenia gry.** Logika zwraca wyniki, a scena Game ogłasza je jako zdarzenia: possessionStart, shotStart, shotReleased, shotResolved, possessionEnd, shotClockLow. Cała lista nazw jest w jednym pliku `src/logic/events.ts`. Dźwięk, cząsteczki, wibracja, statystyki i tryb trenera tylko nasłuchują, więc dokładanie ich nie rusza logiki.
- **Losowość z ziarnem.** Wszystkie losowania idą przez jeden generator z ziarnem w `src/logic/rng.ts`: kilka linii, bez biblioteki. Ziarno widać w trybie debug, a `?seed=123` w adresie powtarza dokładnie tę samą grę, co bardzo ułatwia zgłaszanie błędów. Później ten sam mechanizm pozwoli zrobić wyzwanie dnia.
- **Czas rzutu z zegara, nie z klatek.** Napełnienie paska liczymy z różnicy czasu między naciśnięciem a puszczeniem przycisku, a nie z sumy czasów klatek. Wynik rzutu nie zależy wtedy od tego, czy telefon ma 30, 60 czy 120 klatek na sekundę. Na wyższych poziomach zielona strefa trwa ok. 40–70 ms, więc to ma znaczenie.

**Fundamenty od etapu 2**

- **Profil obrońcy.** Logika obrońcy dostaje jeden obiekt z wszystkimi czasami i szansami (reakcja, dosunięcie, nabranie się, blok, czasy stanów, kary za powtórki, wychylanie) i nie czyta konfiguracji sama. Dziś profil wynika z poziomu, później ten sam mechanizm obsłuży trenera i ewentualne statystyki zawodników bez zmian w logice.
- **Losowanie tylko przy decyzjach.** Generator jest używany wyłącznie w chwilach decyzji (fake, rzut, zaplanowanie następnego wychylenia), nigdy co klatkę. Inaczej liczba losowań zależałaby od FPS i to samo ziarno dawałoby różne gry na różnych telefonach, co zepsułoby `?seed=` i wyzwanie dnia. Efekty kosmetyczne (cząsteczki, publiczność) mają osobny generator.
- **Dziennik posiadania.** Każda akcja gracza i zmiana stanu obrońcy zapisuje się z czasem w `src/logic/possessionLog.ts`. Z dziennika liczą się reguła powtórek, kombinacja fake + crossover, a później „rozgryzł cię” trenera i statystyki. Jedno źródło zamiast kilku osobnych liczników.
- **Jedna definicja OPEN.** Ta sama funkcja decyduje, czy rzut jest kontestowany, i czy świeci się znacznik OPEN. Znacznik nigdy nie może obiecać czegoś innego, niż policzy logika. Stan obrońcy liczymy na chwilę puszczenia przycisku.
- **Jeden zegar gry.** Wszystkie czasy logiki pochodzą z własnego zegara w src/logic/gameClock.ts, a nie z zegara sceny Phasera (this.time.now liczy czas rzeczywisty i nie zwalnia ani nie staje razem z grą) ani z `Date.now()` czy `performance.now()`. Zegar rośnie o czas klatki pomnożony przez tempo gry, stoi w pauzie, a między klatkami dolicza czas od ostatniej klatki, żeby moment puszczenia rzutu był dokładny. Dzięki temu pauza i zwolnione tempo działają bez poprawiania logiki.
- **Zapis danych z wersją (od etapu 3).** Wszystkie odczyty i zapisy `localStorage` idą przez jeden moduł z kluczami z wersją (np. `tpf.v1.rekordy`) i wartościami domyślnymi. Gdy później zmieni się struktura rekordów, stare dane nie zepsują gry.

**Fundamenty od etapu 3**

- **Tryb gry jako dane.** Zasady rundy są w jednym obiekcie trybu: tabela poziomów lub profil obrońcy, liczba trafień na poziom, mnożnik punktów, czy jest poziom nauki i warunek końca gry. Zwykła gra to pierwszy tryb. Tryb trenera, wyzwanie dnia czy tryb „60 sekund” będą kolejnymi obiektami, bez rozgałęzień w scenie.
- **Dwa strumienie losowości.** Plan rundy losuje osobny generator, używany tylko na początku posiadania i poziomu: stronę startową każdego posiadania, MONEY BALL, później kolejność obrońców. Wyniki akcji (nabranie się, blok, trafienie) losuje drugi. Dwie osoby z tym samym ziarnem dostają wtedy ten sam układ gry, nawet gdy grają zupełnie inaczej. Na tym opiera się wyzwanie dnia i wyzwanie kolegi.
- **Statystyki rundy.** Czysty moduł zbiera z dziennika i zdarzeń: rzuty, trafienia, skuteczność, SWISH-e, najdłuższą serię, ANKLE BREAKER-y, bloki, osiągnięty poziom, czas gry i sposoby zdobywania punktów. Korzysta z niego ekran końca gry, a później udostępnianie i tryb trenera.
- **Rekordy według trybu i zawodnika.** Rekordy zapisują się w strukturze tryb → zawodnik → wynik. Do etapu 4 jest jeden domyślny zawodnik, więc dodanie listy drużyny nie zmienia formatu danych.

**Struktura repozytorium**

```text
tornado-pumpfake/
├─ .github/workflows/deploy.yml   testy, build i publikacja na GitHub Pages
├─ CLAUDE.md albo AGENTS.md       brief dla agentów (niżej)
├─ PLAN.md                        ten dokument wyeksportowany do Markdown
├─ index.html
├─ vite.config.ts                 base: '/nazwa-repo/'
├─ public/                        favicon, ikony, manifest, czcionka, logo (team/)
└─ src/
   ├─ main.ts                     konfiguracja Phasera
   ├─ config.ts                   wszystkie liczby balansu
   ├─ data/roster.ts              lista zawodników
   ├─ data/team.ts                barwy i logo drużyny
   ├─ logic/                      czysta logika i testy (*.test.ts)
   │  ├─ defender.ts
   │  ├─ shot.ts
   │  └─ scoring.ts
   ├─ scenes/                     Boot, Menu, Select, Game, GameOver
   ├─ ui/                         przyciski, HUD, napisy
   ├─ gfx/                        sprite'y i palety
   └─ audio/sfx.ts                dźwięki ZzFX
```

**Pliki dla agentów.** Brief zapisz w repozytorium jako `CLAUDE.md` (Claude Code) albo `AGENTS.md` (inne agenty), a ten dokument wyeksportuj do Markdown jako `PLAN.md`. Agent przeczyta oba pliki sam.

**Brief do wklejenia**

```text
Budujesz prostą grę przeglądarkową w stylu pixel art: "Tornado Pumpfake", pojedynek 1 na 1 w koszykówce, w którym gracz i obrońca to zawodnicy z prawdziwej drużyny. To hobbystyczny projekt dla lokalnej drużyny.

Stos (obowiązkowy):
- Phaser 4 + Vite + TypeScript, testy w Vitest, dźwięki przez ZzFX. Innych zależności nie dodawaj bez pytania.
- Publikacja: GitHub Actions przy każdym pushu do main uruchamia testy, buduje projekt i publikuje folder dist na GitHub Pages. Bez zielonych testów nic się nie publikuje.
- W vite.config.ts base = '/<nazwa-repo>/'.
- Rozdzielczość 180x320 (pion), pixelArt: true, skalowanie FIT z wyśrodkowaniem.

Architektura:
- Czysta logika gry (obrońca, rzut, punktacja, poziomy) w src/logic/, bez importów z Phasera, z testami *.test.ts. Losowość przekazuj jako parametr.
- Wszystkie liczby balansu tylko w src/config.ts, lista zawodników tylko w src/data/roster.ts, barwy i logo drużyny tylko w src/data/team.ts i public/team/. Nigdzie indziej nie wpisuj kolorów na sztywno.
- Sceny Phasera w src/scenes/, interfejs w src/ui/, grafika w src/gfx/, dźwięk w src/audio/.
- Grafika: sprite'y jako tablice znaków + paleta, zamieniane na tekstury przy starcie. Żadnych zasobów z CDN.
- Sterowanie: 4 przyciski rysowane w Phaserze, obsługa wielu palców i klawiatury. Na telefonie brak zoomu i przewijania.

Zasady pracy:
- Rób tylko zakres opisanego etapu. Nie przebudowuj działającego kodu bez potrzeby i nie dodawaj funkcji spoza etapu.
- Przed zakończeniem uruchom npm test i npm run build. Oba muszą przejść.
- Wszystko, co działało przed zmianą, ma działać po niej.
- Na końcu napisz: co zmieniłeś, jak to przetestować na telefonie i komputerze oraz jakie widzisz ryzyka.

Pełna specyfikacja gry jest w pliku PLAN.md. Trzymaj się jej zasad i wartości.
```

## Etapy pracy

Etapy 0–3 dają grywalną wersję na prostokątach w około 4,5–5 godzin, a etapy 4–10 dokładają drużynę, jej barwy, oprawę i tryb trenera w kolejne 4–5 godzin (czasy orientacyjne). Każdy etap to jedna sesja z agentem: brief, potem polecenie etapu, na końcu test według listy „Gotowe, gdy” i push do main, który sam publikuje nową wersję.

### Etap 0 · Projekt, publikacja i sterowanie (ok. 45 min)

Cel: pusty projekt w Phaserze, który po każdym pushu sam publikuje się na GitHub Pages i reaguje na wszystkie przyciski. Przed etapem załóż repozytorium na GitHubie i w Settings → Pages wybierz GitHub Actions jako źródło publikacji.

```text
ETAP 0: szkielet projektu, automatyczna publikacja i sterowanie.
1. Projekt Vite (szablon vanilla-ts) + Phaser 4 + Vitest. Struktura katalogów jak w PLAN.md.
2. vite.config.ts: base = '/<NAZWA-REPO>/' (GitHub Pages dla repozytorium projektu).
3. .github/workflows/deploy.yml: przy pushu do main uruchamia npm ci, npm test i npm run build, potem publikuje folder dist na GitHub Pages (actions/configure-pages, actions/upload-pages-artifact, actions/deploy-pages). Gdy testy nie przejdą, nic się nie publikuje.
4. Konfiguracja Phasera: rozdzielczość 180x320, pixelArt: true, skalowanie FIT z wyśrodkowaniem, ciemne tło wokół gry.
5. Sceny: Boot, Menu („Dotknij, aby zagrać”), Game, GameOver.
6. Dolne ok. 120 px ekranu: 4 przyciski rysowane w Phaserze w siatce 2x2. Lewa kolumna FAKE (góra) i CROSS (dół), prawa kolumna DRIVE (góra) i SHOOT (dół, największy). Obsługa kilku palców naraz.
7. Moduł src/ui/input.ts zamienia przyciski i klawiaturę na zdarzenia: fake, crossover, drive, shootStart, shootRelease. Klawisze: Spacja = Shoot (przytrzymanie), strzałki lewo/prawo = Crossover, góra = Drive, dół = Fake, a także A/D, W, S. Zsunięcie palca z przycisku SHOOT też oddaje rzut.
8. Tryb ?debug=1: ostatnie zdarzenie wejścia i FPS.
9. Górna część ekranu: placeholdery, czyli prostokąt kosza, obrońcy i gracza po lewej albo prawej stronie.
10. Jeden przykładowy test w Vitest, żeby workflow miał co uruchomić.
11. Plik src/data/team.ts z zastępczymi kolorami (główny, drugi, akcent, ciemny, jasny). Wszystkie kolory w grze biorą się stamtąd, nigdzie indziej nie wpisuj ich na sztywno.
Na telefonie: brak zoomu, przewijania, zaznaczania tekstu i menu kontekstowego przy długim przytrzymaniu.
```

Gotowe, gdy:

- [ ] Push do main publikuje grę pod adresem github.io w kilka minut.
- [ ] Każdy przycisk i skrót pokazuje swoje zdarzenie w trybie debug.
- [ ] Przytrzymanie SHOOT daje dwa zdarzenia: start i puszczenie.
- [ ] Przy szybkim klikaniu na telefonie nic się nie przybliża ani nie przewija.

### Etap 1 · Rzut i poziom 1 (ok. 60 min)

Cel: da się rzucać do kosza bez obrońcy, z paskiem, punktami i zegarem akcji.

```text
ETAP 1: rzut, kosz i poziom 1 bez obrońcy. Trzymaj się sekcji „Zasady gry” i „Progresja i punktacja”.
1. Pasek rzutu nad graczem: od shootStart rośnie przez CONFIG.shotMeterMs (600 ms). Strefy: zielona (szerokość wg poziomu), żółta po obu stronach zielonej, reszta czerwona. Dojście do końca paska = słaby rzut.
2. Rozstrzygnięcie przy shootRelease: zielona 95%, żółta 70%, reszta 25% (wartości w CONFIG).
3. Lot piłki po łuku jako tween Phasera (bez silnika fizyki), z cieniem piłki na parkiecie. Osobna animacja dla każdego rodzaju rzutu: SWISH, z obręczy, wykręcony, AIRBALL, odbity.
4. Zegar akcji 8 s w HUD, przez ostatnie 3 s pulsuje na czerwono. Po koszu, pudle albo końcu zegara zaczyna się nowe posiadanie, gracz na losowej stronie.
5. HUD: punkty, życia (3), poziom, zegar akcji, seria.
6. Poziom 1: bez obrońcy, pomyłki nie zabierają żyć, 3 trafienia = przejście dalej (na razie tylko napis „POZIOM 2”).
7. Drive na poziomie 1: lay-up za 2 pkt z 90% skuteczności.
8. resolveShot() zwraca nie tylko trafiony/pudło, ale też jakość puszczenia (za wcześnie, idealnie, za późno) i rodzaj rzutu według tabeli „Rodzaje rzutów” w PLAN.md.
9. Informacja o puszczeniu: napis ZA WCZEŚNIE / IDEALNIE / ZA PÓŹNO nad paskiem. Idealne puszczenie: 60 ms zatrzymania gry i błysk paska. Na poziomie 1, do pierwszego trafienia, podpowiedź „Przytrzymaj SHOOT i puść w zielonym”.
10. Fundamenty na później: src/logic/events.ts z listą zdarzeń gry (possessionStart, shotStart, shotReleased, shotResolved, possessionEnd, shotClockLow), które ogłasza scena Game, oraz src/logic/rng.ts, czyli generator liczb losowych z ziarnem (np. mulberry32). Wszystkie losowania idą przez niego. Ziarno pokazuj w trybie debug, a parametr ?seed= w adresie ma powtarzać grę.
Logikę rzutu napisz jako czystą funkcję resolveShot() w src/logic/shot.ts, bez importów z Phasera, z testami w Vitest, także dla rodzajów rzutu i generatora z ziarnem. Etap 2 rozszerzy ją o obrońcę.
```

Gotowe, gdy:

- [ ] Da się trafić i spudłować, a puszczenie w zielonej strefie trafia prawie zawsze.
- [ ] Widać wszystkie rodzaje rzutów i napis o jakości puszczenia.
- [ ] Zegar akcji kończy posiadanie po 8 s.
- [ ] Po 3 trafieniach pojawia się napis o kolejnym poziomie.
- [ ] Ten sam ?seed= w adresie daje za każdym razem tę samą grę.

### Etap 2 · Obrońca i cztery akcje (ok. 90 min, najważniejszy)

Cel: pojedynek, w którym liczą się decyzje. Ten etap decyduje, czy gra jest fajna.

```text
ETAP 2: obrońca i cztery akcje. To serce gry: trzymaj się dokładnie macierzy decyzji z sekcji „Zasady gry”.
1. Obrońca jako maszyna stanów: GOTOWY, PRZESUWA_SIE, W_POWIETRZU, ZACHWIANY (stan WYCHYLONY dojdzie w etapie 3). Czasy i szanse z CONFIG, na razie wartości z poziomu 2.
2. Fake: losuje, czy obrońca się nabierze. Sukces = W_POWIETRZU na 0,7 s.
3. Crossover: gracz zmienia stronę (animacja 0,3 s). Obrońca czeka opóźnienie reakcji, potem dosuwa się w 0,25 s.
4. Drive: udany lay-up, gdy obrońca nie jest GOTOWY naprzeciw gracza. W przeciwnym razie strata (FAUL W ATAKU). Krótka animacja wejścia (ok. 0,4 s): gracz wbiega pod kosz i odkłada piłkę, a przy stracie zderza się z obrońcą.
5. Shoot: rozszerz resolveShot(). Stan obrońcy sprawdzaj przy puszczeniu. Rzut kontestowany = najpierw losowanie bloku, potem skuteczność x0,5. Przy kontestowanym rzucie obrońca wyskakuje do bloku.
6. Kombinacja: crossover, gdy obrońca jest W_POWIETRZU, daje ZACHWIANY na 1,2 s i bonus ANKLE BREAKER.
7. Reguła powtórek: każdy kolejny fake z rzędu obniża szansę nabrania się o 25 pkt proc., każdy kolejny crossover skraca opóźnienie o 30%. Zerowanie po innej akcji albo w nowym posiadaniu.
8. Sygnały: znacznik OPEN nad graczem, gdy rzut nie byłby kontestowany, oraz napisy OPEN!, BLOCKED!, NABRAŁ SIĘ!, ANKLE BREAKER!, SWISH, FAUL W ATAKU, CZAS!
9. Tryb debug: stan obrońcy, czas do końca stanu, szansa bloku i nabrania się, liczniki powtórek.
10. Logika obrońcy w src/logic/defender.ts, bez importów z Phasera. Każda komórka macierzy decyzji i reguła powtórek mają test w Vitest.
11. Profil obrońcy: logika dostaje obiekt DefenderProfile ze wszystkimi czasami i szansami (reakcja, dosunięcie, nabranie się, blok, czasy stanów, kary za powtórki, wychylanie) i nie czyta CONFIG sama. Na razie profil liczy funkcja z poziomu.
12. Determinizm: losuj tylko w chwilach decyzji (fake, rzut, zaplanowanie następnego zdarzenia), nigdy co klatkę. Zaplanowane zdarzenia zapisuj jako znaczniki czasu. Efekty kosmetyczne dostają osobny generator. Test: ta sama sekwencja akcji i to samo ziarno dają ten sam wynik przy symulowanych 30 i 120 FPS.
13. Dziennik posiadania w src/logic/possessionLog.ts: każda akcja i zmiana stanu obrońcy z czasem. Reguła powtórek i kombinacja fake + crossover liczą się z dziennika. Funkcja scoringMethod(log) zwraca sposób zdobycia punktów (akcja otwierająca + kończąca), na razie tylko z testem.
14. Jedna funkcja isOpen(stan obrońcy, czas) używana i przez znacznik OPEN, i przez resolveShot. Stan obrońcy przy rzucie liczony na chwilę puszczenia.
15. Bufor wejścia 150 ms: akcja naciśnięta tuż przed końcem animacji wykonuje się po niej, starsza przepada. Podczas ładowania rzutu pozostałe przyciski są ignorowane.
16. Nowe zdarzenia w events.ts: defenderStateChanged, fakeBitten, crossover, blocked, ankleBreaker, turnover.
17. ANKLE BREAKER: 0,5 s zwolnionego tempa (ok. 30% prędkości) przez zegar sceny.
Wszystkie czasy logiki bierz z własnego zegara gry (src/logic/gameClock.ts), nie z this.time.now ani Date.now().
Grafika nadal może być z prostokątów, ale każdy stan obrońcy musi się różnić kolorem albo kształtem.
```

Gotowe, gdy:

- [ ] Punkty da się zdobyć co najmniej na trzy sposoby: crossover + rzut, fake + drive, fake + crossover + rzut.
- [ ] Klikanie w kółko jednego przycisku nie działa.
- [ ] Rzut i drive prosto w GOTOWEGO obrońcę prawie zawsze kończą się źle.
- [ ] Ktoś, kto nie widział kodu, po minucie rozumie, kiedy jest OPEN.

### Etap 3 · Poziomy, punktacja i koniec gry (ok. 90 min)

Cel: pełna runda od poziomu 1 do utraty żyć, z rekordem. Po tym etapie gra nadaje się do pierwszego testu z drużyną.

```text
ETAP 3: poziomy, punktacja i koniec gry według sekcji „Progresja i punktacja”.
1. Tabela poziomów 1–5 w src/config.ts (CONFIG.levels) oraz reguła skalowania od poziomu 6 z limitami. Punktacja i skalowanie mają testy w Vitest.
2. Co 3 trafienia: baner LEVEL_UP na 1,5 s („POZIOM 3”) i nowe parametry obrońcy.
3. Stan WYCHYLONY od poziomu 5: mniej więcej co 2–3 s, z szansą 30%, na 0,6 s. Crossover w tym stanie to pułapka (obrońca od razu GOTOWY), a shoot i drive są OPEN.
4. Punkty: 3 za rzut, 2 za lay-up, +1 za SWISH, +2 za ANKLE BREAKER, mnożnik serii x1/x2/x3 (progi: 3 i 6 trafień z rzędu), seria zeruje się po stracie życia. Bonusy: BUZZER BEATER (+1 pkt za trafienie z rzutu puszczonego w ostatniej sekundzie zegara) i MONEY BALL (losowo ok. co 5. posiadanie, piłka w innym kolorze, punkty x2). Kolejność: (punkty + bonusy) x mnożnik serii x MONEY BALL.
5. Życia: 3. Zabiera je pudło, blok, faul w ataku i koniec zegara, ale nie na poziomie 1.
6. GAME_OVER: wynik, najwyższy poziom, najdłuższa seria, skuteczność rzutów (liczona ze zdarzeń gry), rekord z localStorage i przycisk „Zagraj jeszcze raz”.
7. Zapis danych przez jeden moduł src/storage.ts: klucze z wersją (np. tpf.v1.rekordy), odczyt w try/catch (tryb prywatny Safari), wartości domyślne przy braku albo uszkodzeniu danych.
8. Skrypt npm run balance: symulacja 1000 posiadań na każdy poziom 2–6 dla kilku prostych strategii (od razu rzut, crossover + rzut, podwójny crossover + rzut, fake + drive, fake + crossover + rzut, losowa). Bot puszcza rzut w zielonym w 60% prób, w żółtym w 30%, w czerwonym w 10%. Skrypt wypisuje tabelę skuteczności. Test w Vitest: na każdym poziomie żadna strategia nie przekracza 85%, a co najmniej jedna strategia ze zwodem przekracza 40%.
9. Tryb gry jako dane: obiekt GameMode w src/logic/modes.ts z tabelą poziomów, liczbą trafień na poziom, mnożnikiem punktów, poziomem nauki tak/nie i warunkiem końca gry. Zwykła gra to pierwszy tryb. Scena nie ma rozgałęzień zależnych od trybu.
10. Dwa generatory z tego samego ziarna: planRng (strona startowa i MONEY BALL każdego posiadania, później kolejność obrońców), używany tylko na początku posiadania i poziomu, oraz actionRng do wyników akcji. Test: przy tym samym ziarnie, ale innych akcjach gracza, strony startowe i MONEY BALLe w pierwszych 20 posiadaniach są identyczne.
11. Statystyki rundy w src/logic/runStats.ts, liczone ze zdarzeń i dziennika: rzuty, trafienia, skuteczność, SWISH, najdłuższa seria, ANKLE BREAKER, bloki, poziom, czas gry, sposoby zdobywania punktów.
12. Rekordy w storage.ts w strukturze tryb -> zawodnik -> wynik (do etapu 4 jeden zawodnik „domyślny”). REKORD POBITY! w trakcie gry, NOWY REKORD na ekranie końca.
13. Banery poziomów z napisem o nowości z tabeli w sekcji „Progresja i punktacja”.
14. Seria 6 trafień oddaje jedno życie (maks. 3), wartość w CONFIG.
15. GAME_OVER jako karta wyniku dobra do zrzutu ekranu: duży wynik, poziom, skuteczność, najdłuższa seria, jedna ciekawostka ze statystyk (np. ulubione zagranie), data i mały kod gry (ziarno). „Zagraj jeszcze raz” jednym dotknięciem, nowa runda w mniej niż 1 s.
16. Symulacja pełnych rund w npm run balance: bot „przeciętny” (zielony 40%, żółty 40%, czerwony 20%, prosta strategia) i „dobry” (zielony 70%, dobiera zagranie do stanu obrońcy). Wypisz medianę osiągniętego poziomu i czasu rundy. Cel: przeciętny poziom 4–5 w 2–3 min, dobry poziom 7 i wyżej. Jeśli wyniki odbiegają, zaproponuj zmiany CONFIG, ale ich nie wprowadzaj.
```

Gotowe, gdy:

- [ ] Pełna runda od poziomu 1 do końca żyć działa bez przeładowania strony.
- [ ] Rekord zostaje po zamknięciu i ponownym otwarciu strony.
- [ ] Poziom 2 jest wyraźnie łatwiejszy niż poziom 5.
- [ ] Test z drużyną: 2–3 osoby grają po 5 minut na swoich telefonach. Jeśli nie jest fajnie, najpierw poprawiamy CONFIG, dopiero potem grafikę.

### Etap 4 · Drużyna i wybór zawodnika (ok. 60 min)

Cel: grasz zawodnikiem z drużyny przeciwko kolegom z drużyny. Przed wysłaniem wpisz w polecenie listę zawodników.

```text
ETAP 4: drużyna i wybór zawodnika według sekcji „Drużyna i wybór zawodnika”.
1. Dodaj tablicę ROSTER w pliku src/data/roster.ts i wpisz do niej tych zawodników (id, numer, nazwa):
   id | numer | nazwa
   leon-k7 | 7 | LEON K.
   hubert-r8 | 8 | HUBERT R.
   jan-k11 | 11 | JAN K.
   oskar-s14 | 14 | OSKAR Ś.
   nikodem-l15 | 15 | NIKODEM Ł.
   maciej-m18 | 18 | MACIEJ M.
   oliwier-k23 | 23 | OLIWIER K.
   jakub-b28 | 28 | JAKUB B.
   filip-k29 | 29 | FILIP K.
   jakub-k33 | 33 | JAKUB K.
   kacper-p69 | 69 | KACPER P.
   jakub-k77 | 77 | JAKUB K.
   petro-k87 | 87 | PETRO K.
   maksymilian-c99 | 99 | MAKSYMILIAN C.
   Siatka posortowana po numerze. Dwóch zawodników ma nazwę JAKUB K.: rozróżnia ich numer, który zawsze stoi przy nazwie (karta, baner, HUD, karta wyniku). Nazwa ma do 14 znaków, na karcie może przejść do drugiej linii.
   Pola opcjonalne: skora (0–3), wlosy (0–4), wzrost (niski / sredni / wysoki). Brak pola = wartość domyślna.
2. Scena SELECT po MENU: siatka kart (3 kolumny, przewijana). Na karcie duży numer, nazwa i rekord tego zawodnika. Dotknięcie zaznacza, GRAJ startuje, LOSUJ wybiera losowo. Ostatni wybór zapisany w localStorage.
3. Obrońca: losowany generatorem planu rundy (planRng) z ROSTER bez wybranego zawodnika, osobno na każdy poziom od 2. Bez powtórek, dopóki nie zagrają wszyscy. Przy mniej niż 2 zawodnikach broni ogólny „RYWAL”.
4. Baner LEVEL_UP przedstawia rywala: „POZIOM 3 · BRONI #12 MAREK”. HUD pokazuje numery gracza i obrońcy.
5. Rekord zapisywany osobno dla każdego zawodnika (klucz po id zawodnika, nie po numerze), razem z liczbą rozegranych gier oraz ogólny rekord urządzenia. GAME_OVER pokazuje oba.
6. Bez grafiki postaci: na razie wystarczą numery na prostokątach gracza i obrońcy. Sprite'y w koszulkach z numerami dojdą w etapie 6.
7. Zdarzenia gry niosą id obrońcy (possessionStart, blocked, fakeBitten, ankleBreaker, turnover, shotResolved), żeby statystyki, hasła i tryb trenera wiedziały, z kim gracz gra.
8. Rywalizacja: statystyki rundy i zapis per zawodnik liczą punkty zdobyte przeciw każdemu obrońcy oraz bloki i straty od każdego. Karta wyniku pokazuje jedną ciekawostkę, np. „Najczęściej blokował cię #12 MAREK” albo „Najwięcej punktów na #7 KUBA”.
9. Zmiany listy: jeśli zapamiętany zawodnik zniknął z ROSTER, wybór wraca do pierwszego na liście. Rekordy usuniętych zawodników zostają w zapisie.
10. Narzędzie do testów: w trybie ?debug=1 karta wyniku ma przycisk „Kopiuj raport” (kod gry, poziom, statystyki, dziennik akcji z czasami jako JSON do schowka).
Postacie różnią się tylko wyglądem. Nie zmieniaj balansu gry.
```

Gotowe, gdy:

- [ ] Wybrany zawodnik i obrońca to zawsze dwie różne osoby.
- [ ] Na kolejnych poziomach bronią różni zawodnicy.
- [ ] Ostatni wybór i rekordy zawodników zostają po odświeżeniu strony.
- [ ] Nowego zawodnika dodajesz, dopisując jedną linię do ROSTER.

### Etap 5 · Barwy i logo drużyny (ok. 30 min)

Cel: gra w barwach drużyny, z logo w menu i na boisku. Przed wysłaniem wpisz w polecenie kolory HEX i wgraj logo do folderu public/team/.

```text
ETAP 5: barwy i logo drużyny według sekcji „Barwy i logo drużyny”.
1. Uzupełnij src/data/team.ts. Nazwa: [WPISZ]. Kolory główny, drugi i akcent: [WPISZ HEX]. Strój domowy i drugi komplet: [WPISZ HEX]. Kolory ciemny i jasny dobierz sam do barw drużyny.
2. Logo: pliki w public/team/ (logo.png, logo-64.png, logo-24.png). Jeśli jest tylko oryginał, przygotuj wersje 64x64 i 24x24 przez skalowanie metodą najbliższego sąsiada i pokaż mi je do akceptacji.
3. Logo 64x64 na ekranie tytułowym nad nazwą gry i na ekranie końca gry. Logo 24x24 na środku parkietu (ok. 40% krycia) i na tablicy za koszem.
4. Kolory z team.ts w przyciskach, HUD, menu, ekranie wyboru zawodnika, banerze poziomu i na boisku (pole trzech sekund, koło środkowe). Przejrzyj cały kod: żadnych kolorów wpisanych na sztywno poza team.ts. Kolory sygnałów gry (strefy paska, znacznik OPEN) zostają stałe.
5. Funkcja dobierająca kolor tekstu (jasny albo ciemny) tak, żeby kontrast z tłem wynosił co najmniej 4,5:1. Test w Vitest.
6. Favicon i ikona aplikacji z oryginalnego logo.
Prostokąty postaci przemaluj na kolory strojów. Właściwe sprite'y dojdą w etapie 6.
```

Gotowe, gdy:

- [ ] Logo widać w menu i na boisku, a na telefonie jest ostre.
- [ ] Zmiana jednego koloru w team.ts zmienia go w całej grze.
- [ ] Napisy na przyciskach i w HUD są czytelne także w słońcu.
- [ ] Gracza i obrońcę od razu rozróżnisz po kolorach strojów.

### Etap 6 · Pixel art i animacje (ok. 60 min)

Cel: gra wygląda jak gra. Logika się nie zmienia. Kolory i logo biorą się z etapu 5.

```text
ETAP 6: pixel art. Zastąp prostokąty sprite'ami: tablice znaków + paleta w src/gfx/, zamieniane na tekstury przy starcie (textures.generate), animacje przez system animacji Phasera. Nie zmieniaj logiki gry.
1. Paleta: maksymalnie 16 kolorów, zbudowana z barw w src/data/team.ts. Gracz w stroju domowym, obrońca w drugim komplecie. Obie postacie biorą z ROSTER numer na koszulkę, kolor skóry, kolor włosów i wzrost (22, 24 albo 26 px).
2. Gracz ok. 16x24 px: kozłowanie (2 klatki), crossover (2), fake (1), rzut (2), lay-up (2).
3. Obrońca ok. 16x24 px: GOTOWY (2 klatki), przesuwanie (2), skok i blok (2), WYCHYLONY (1), ZACHWIANY i upadek (2).
4. Piłka 4x4 z cieniem, kosz z tablicą i siatką (siatka drga po trafieniu), parkiet z linią za 3, polem trzech sekund i logo z etapu 5, prosta publiczność w tle (2 klatki).
5. Ikony na przyciskach i małe portrety na kartach wyboru zawodnika w tym samym stylu.
6. Pikselowa czcionka bitmapowa (BitmapText) 5x7 z polskimi znakami dla HUD i napisów.
7. Efekty: lekkie trzęsienie kamery przy bloku, pikselowe cząsteczki przy SWISH (wbudowane w Phasera).
Każdy stan obrońcy ma być czytelny na pierwszy rzut oka, bez napisów.
```

Gotowe, gdy:

- [ ] Na telefonie wszystko jest ostre, bez rozmycia, także po obróceniu ekranu.
- [ ] Każdy stan obrońcy rozpoznasz po samej sylwetce.
- [ ] Gracza i obrońcę łatwo odróżnić po koszulkach, a numery da się przeczytać.
- [ ] Gra działa płynnie na starszym telefonie.

### Etap 7 · Dźwięk i reakcje (ok. 30 min)

Cel: każda akcja ma swój dźwięk i krótką reakcję na ekranie.

```text
ETAP 7: dźwięk i reakcje. Bez plików audio: efekty generowane przez ZzFX, parametry wszystkich dźwięków w src/audio/sfx.ts.
1. Efekty: kozłowanie, crossover (pisk butów), rzut, swish, obręcz, blok, buzzer końca zegara, nowy poziom, koniec gry, „uuu” publiczności przy ANKLE BREAKER.
2. AudioContext startuje po pierwszym dotknięciu na ekranie MENU.
3. Przycisk wyciszenia w rogu, stan zapisany w localStorage.
4. Wibracja (navigator.vibrate) przy koszu i bloku, jeśli przeglądarka ją obsługuje.
5. Napisy akcji z krótką animacją (podskok i zanik). Licznik serii pulsuje przy x2 i x3.
```

Gotowe, gdy:

- [ ] Dźwięk działa na iPhonie po pierwszym dotknięciu.
- [ ] Wyciszenie działa i zostaje po odświeżeniu strony.

### Etap 8 · Menu, samouczek i udostępnianie (ok. 30 min)

Cel: nowa osoba wie, co robić, a dobry wynik łatwo wysłać na grupę drużyny.

```text
ETAP 8: menu, samouczek i udostępnianie.
1. Ekran tytułowy: logo drużyny z etapu 5 i napis „TORNADO PUMPFAKE” w pixel arcie, przycisk GRAJ prowadzący do wyboru zawodnika i rekord urządzenia.
2. Dopracuj ekran wyboru zawodnika z etapu 4: podświetlona zaznaczona karta, większy portret wybranego zawodnika i krótka prezentacja (portret, numer, nazwa) przed startem gry.
3. Samouczek „Jak grać”: 4 ikony akcji, każda z jednym zdaniem, oraz zasada „najpierw stwórz OPEN, potem rzucaj”. Pokazuje się przy pierwszym uruchomieniu, potem jest dostępny z menu.
4. Na ekranie GAME_OVER przycisk UDOSTĘPNIJ: Web Share API z tekstem „#7 KUBA: 87 pkt (poziom 6) w Tornado Pumpfake! Pobij mnie: [adres strony]”. Adres zawiera ?seed= z tej gry, więc kolega gra z tym samym układem obrońców i MONEY BALLi. Bez Web Share tekst kopiuje się do schowka.
5. Pauza, gdy karta przestaje być widoczna (visibilitychange), oraz przycisk pauzy w HUD.
```

Gotowe, gdy:

- [ ] Osoba, która nie słyszała o grze, po samouczku gra bez dopytywania.
- [ ] UDOSTĘPNIJ otwiera systemowe menu na telefonie, a na komputerze kopiuje tekst.

### Etap 9 · Tryb trenera (ok. 45 min)

Cel: ukryty tryb, w którym broni trener i szybko staje się najtrudniejszym rywalem w grze. Robimy go na końcu, gdy cała reszta działa, więc niczego w zwykłej grze nie zepsuje.

```text
ETAP 9: tryb trenera (easter egg) według sekcji „Tryb trenera”.
1. Tryb trenera jako kolejny obiekt GameMode, bez rozgałęzień „jeśli trener” w scenie. Obiekt COACH w src/data/roster.ts i tabela poziomów trenera w src/config.ts (CONFIG.coach.levels), ze skalowaniem od poziomu 5 i limitami.
2. Odblokowanie: 5 dotknięć logo na ekranie tytułowym w ciągu 3 s (bez uruchamiania zwykłej gry). Potem przycisk TRENER zostaje w menu, zapis w localStorage. CONFIG.coach.widocznyOdRazu = true pokazuje przycisk od początku.
3. Przebieg: wybór zawodnika jak zwykle, potem gra od razu z trenerem, bez poziomu 1. Kolejny poziom co 2 trafienia. WYCHYLONY od poziomu 1. Mocniejsza reguła powtórek: fake -35 pkt proc., crossover -40%.
4. „Rozgryzł cię”: zapamiętuj sposób zdobycia punktów (akcja otwierająca: fake, crossover albo ich kombinacja, plus akcja kończąca: shoot albo drive). Po dwóch trafieniach z rzędu tym samym sposobem przy kolejnej próbie tego sposobu szansa na nabranie się i opóźnienie trenera spadają o połowę. Napis ROZGRYZŁ CIĘ!
5. Logika w src/logic/, bez importów z Phasera. Testy w Vitest dla krzywej trudności trenera i reguły „rozgryzł cię”.
6. Wynik: mnożnik x2, osobny rekord „z trenerem” dla każdego zawodnika. Poziom 5 trenera = gwiazdka TRENER POKONANY na karcie zawodnika i tekst udostępniania „#7 KUBA: trener pokonany! 64 pkt w Tornado Pumpfake”.
7. Sprite trenera w istniejącym systemie sprite'ów: wyższy, dres w ciemnym kolorze z team.ts z akcentem, gwizdek. Wejście z banerem TRENER WCHODZI DO GRY i gwizdkiem z ZzFX.
Nie zmieniaj balansu zwykłej gry.
```

Gotowe, gdy:

- [ ] Kto nie zna sekretu, nie trafi na ten tryb przypadkiem, a 5 dotknięć logo go uruchamia.
- [ ] Pierwsze 2–3 posiadania z trenerem da się wygrać, a od poziomu 3 trenera trzeba zmieniać zagrania.
- [ ] Powtarzanie tego samego sposobu kończy się napisem ROZGRYZŁ CIĘ! i wyraźnie trudniejszą akcją.
- [ ] Rekord z trenerem i gwiazdka zostają po odświeżeniu strony.

### Etap 10 · Przegląd, balans i publikacja (ok. 30–60 min)

Cel: gra działa pod publicznym adresem na telefonach całej drużyny.

```text
ETAP 10: przegląd przed publikacją.
1. Przejrzyj cały kod pod kątem błędów, nasłuchiwaczy dodawanych wielokrotnie i niezgodności z PLAN.md. Popraw je.
2. Sprawdź iOS Safari i Chrome na Androidzie: bezpieczne marginesy (env(safe-area-inset-*)), pasek adresu, obrót ekranu, bardzo szybkie klikanie.
3. Dodaj tytuł strony, opis, og:title, og:description i og:image (zrzut ekranu gry) do podglądu linku oraz manifest aplikacji, żeby grę dało się dodać do ekranu głównego telefonu i uruchamiać na pełnym ekranie.
4. Nie zmieniaj balansu bez mojej zgody. Propozycje zmian w CONFIG wypisz jako listę.
```

Gotowe, gdy:

- [ ] Gra działa pod publicznym adresem na kilku telefonach drużyny.
- [ ] Zmiany balansu po testach są wpisane w CONFIG i w PLAN.md.

## Praca z agentami, ryzyka i publikacja

Najwięcej czasu oszczędza dyscyplina: jeden etap na sesję, kopia przed każdym etapem i test na prawdziwym telefonie po każdym.

**Jak pracować z agentami**

- Jeden etap to jedna nowa sesja. Gdy w jednej rozmowie jest kilka etapów, kod szybko robi się bałaganem.
- Każdy etap kończ commitem, najlepiej na osobnej gałęzi z pull requestem. Gdy agent coś zepsuje, wróć do poprzedniego commita zamiast łatać w nieskończoność.
- Po każdym etapie zagraj na telefonie pod adresem z GitHub Pages, nie tylko na komputerze.
- Balans zmieniaj sam w `src/config.ts`. To kilka liczb, a agent poproszony o strojenie lubi przy okazji przepisać pół logiki.
- Gdy zmieniasz zasady, popraw najpierw ten dokument, a potem `PLAN.md`. Agent ma mieć jedno źródło prawdy.

**Ryzyka**

| Ryzyko | Jak mu zapobiec |
| --- | --- |
| Gra wydaje się losowa | Wyraźne stany obrońcy, znacznik OPEN, szanse daleko od 50%, test z drużyną po etapie 3 |
| Jedna akcja wygrywa zawsze | Reguła powtórek. W etapie 2 sprawdź każdą akcję klikaną w kółko |
| Kłopoty na iPhonie (dźwięk, zoom, pasek adresu) | Dźwięk startuje po dotknięciu, `touch-action: none`, testy na iPhonie od etapu 0 |
| Agent dokłada kolejne biblioteki albo przebudowuje kod | Lista dozwolonych zależności w briefie, jeden etap na sesję, commit po każdym etapie |
| Pixel art od AI wygląda słabo | Małe sprite’y (16 × 24 px), mało klatek, ograniczona paleta. Można też narysować sprite’y w darmowym edytorze w przeglądarce (np. Piskel) i dać je agentowi do wklejenia |
| Pusta strona po publikacji na GitHub Pages | Ustawienie base w vite.config.ts musi pasować do nazwy repozytorium, np. /tornado-pumpfake/ |

**Publikacja bez serwera i bez kosztów**

- GitHub Pages przez GitHub Actions: każdy push do main uruchamia testy, buduje grę i publikuje ją pod adresem https://nazwa-uzytkownika.github.io/nazwa-repo/. Gotowy przykład workflow jest w [dokumentacji Vite](https://vite.dev/guide/static-deploy). W Settings → Pages źródłem publikacji ma być GitHub Actions.
- Własna domena drużyny może wskazywać na GitHub Pages. Wtedy base w vite.config.ts zmienia się na ‘/’.
- Zapasowo: zbudowany folder dist spakowany do ZIP można wgrać na [itch.io](https://itch.io/docs/creators/html5) jako grę HTML5.
- Link najlepiej rozesłać na grupie drużyny i powiesić jako kod QR w szatni.

**Poza wersją 1:** multiplayer, ranking online, konta, gesty, swobodny ruch, fizyka piłki, więcej niż dwie pozycje na boisku, gra w obronie.

**Pomysły na później**

- Wyzwanie dnia: cała drużyna gra danego dnia z tym samym ziarnem losowości, czyli z tą samą kolejnością obrońców i MONEY BALLi. Wyniki da się wtedy uczciwie porównać bez serwera.
- Hasła zawodników w dymkach: obrońca po bloku albo zawodnik po ANKLE BREAKER rzuca swoje hasło z szatni (opcjonalne pole w ROSTER). Wystarczy nasłuchiwać zdarzeń blocked i ankleBreaker.
- Tablica drużyny bez backendu: wyniki spływają na grupę przyciskiem UDOSTĘPNIJ, a raz w tygodniu ktoś wpisuje top 10 do kodu i wgrywa nową wersję.
- Statystyki zawodników, np. lepszy rzut za 3 dla strzelca. W wersji 1 postacie różnią się tylko wyglądem.
- Tryb „60 sekund” jako alternatywa dla trybu na życia.
