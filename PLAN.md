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
- Perspektywa „trzy czwarte”: podłogę widać z góry, a kosz, tablicę i zawodników od przodu. Parkiet to jedna płaska powierzchnia od linii końcowej do dołu ekranu. Ściana, bandy i trybuny zaczynają się dopiero nad linią końcową.
- Gracz rzuca zza łuku za 3 punkty, bo rzut z gry daje 3 punkty. Obrońca stoi przed łukiem, między graczem a koszem.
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
  { id: "maksymilian-c99", nr: 99, nazwa: "MAKS C." }
];
```

**Wybór zawodnika**

- Po ekranie tytułowym gracz widzi siatkę kart: 3 kolumny, przewijana, gdy zawodników jest dużo. Na karcie duży numer, nazwa i rekord tego zawodnika na tym urządzeniu.
- Dotknięcie karty zaznacza zawodnika, GRAJ startuje grę, LOSUJ wybiera kogoś losowo.
- Gra pamięta ostatni wybór, więc przy kolejnej grze wystarczy nacisnąć GRAJ.

**Losowanie obrońcy**

- Obrońca jest losowany spośród pozostałych zawodników, osobno na każdy poziom od 2 w górę. Nikt się nie powtarza, dopóki nie zagrają wszyscy.
- Karta VS przy awansie przedstawia rywala (od etapu 8d).
- Gracz gra w koszulce drużyny, obrońca w drugim komplecie, np. jasnym jak na treningu. Obaj mają swoje numery na koszulkach.
- Gdy na liście jest mniej niż 2 zawodników, broni ogólny „RYWAL”.

**Gdzie widać zawodników:** na karcie VS przy każdym nowym obrońcy, na planszy pauzy (obecny obrońca), na ekranie końca gry (rekord zawodnika i rekord urządzenia) oraz w udostępnianym wyniku: „#7 KUBA: 87 pkt (poziom 6) w Tornado Pumpfake! Pobij mnie: \[adres\]”.

**Rywalizacja w drużynie.** Gra liczy, ile punktów zdobyłeś przeciw każdemu koledze oraz kto cię najczęściej blokował i odbierał piłkę. Karta wyniku pokazuje jedną taką ciekawostkę, np. „Najczęściej blokował cię #12 MAREK” albo „Najwięcej punktów na #7 KUBA”. To gotowy temat do rozmowy w szatni. Na karcie zawodnika w wyborze widać też liczbę rozegranych gier.

**Zgoda drużyny.** Gra będzie pod publicznym adresem, więc przed publikacją zapytajcie zawodników, czy chcą być na liście. Bezpieczniej używać imion albo pseudonimów niż nazwisk. W drużynie juniorskiej warto mieć zgodę rodziców.

## Barwy i logo drużyny

Wszystkie kolory i logo drużyny są w jednym pliku `src/data/team.ts` i w folderze `public/team/`. Zmiana barw albo logo nie wymaga ruszania kodu gry. Barwy Tornado Rzeszów to czarny, czerwony i biały, a paleta poniżej powstała z kolorów logo.

**Logo i jego wersje**

- Oryginał: [tornado\_logo.png](https://tornadorzeszow.pl/tornado_logo.png), PNG 1743 × 1620 px z przezroczystym tłem. Kolory logo: czarny #111214, biały #FFFFFF, czerwony #DA251D, pomarańcz piłki #E87C18 i #E46613, cień piłki #C84F1B, szare odłamki #C2C1C1.
- Logo 64 × 64 px jest czytelne: widać napis TORNADO, piłkę i „Rzeszów”. Powstaje z oryginału wykadrowanego do kwadratu, potem trzeba ręcznie poprawić kilka pikseli.
- W 24 × 24 px pełne logo zamienia się w tarczę w paski, a napisy znikają. Na parkiet, tablicę i do favicony idzie uproszczony znak: pomarańczowa piłka z czarnymi szwami w czerwono-białym wirze, rysowany ręcznie piksel po pikselu.
- Kolory logo zostają bez zmian, bo to znak klubu. Jego czerwień ma być najmocniejszym kolorem na ekranie.
- Przed publikacją potrzebna jest zgoda klubu na logo na publicznej stronie, razem ze zgodą na imiona zawodników.

**Plik motywu (przykładowe wartości)**

```typescript
export const TEAM = {
  nazwa: "Tornado Rzeszów",
  skrot: "TOR",
  // Pełna paleta. Etap 6 rysuje tylko tymi kolorami.
  paleta: {
    czerwony: { cien: "#7E1A1C", baza: "#C42420", swiatlo: "#E8503A" }, // czerwień z logo #DA251D zostaje tylko w logo
    czarny:   { obrys: "#0B0B0D", baza: "#1C1D22", swiatlo: "#3A3C45" },
    bialy:    { cien: "#C9C6BF", baza: "#F2F0EB", swiatlo: "#FFFFFF" },
    parkiet:  { cien: "#9A6A3C", baza: "#B9844F", swiatlo: "#D3A06A" },
    pole:     "#8E2A25",          // pole trzech sekund
    pilka:    { baza: "#E87C18", cien: "#C84F1B", szwy: "#1F1A17" },
    obrecz:   "#E46613",
    srebrny:  "#C2C1C1",
    skora:    ["#F3D2B5", "#E0AC85", "#B97A55", "#7A4A32"],            // ROSTER: skora 0–3
    wlosy:    ["#1A1714", "#3B2618", "#6B4426", "#D9B05C", "#A9502C"]  // ROSTER: wlosy 0–4
  },
  // Role kolorów w interfejsie
  kolory: {
    ciemny:      "#141519", // tło menu, HUD i strefy przycisków
    glowny:      "#24262D", // przyciski i karty
    linia:       "#3A3D47", // obramowania
    jasny:       "#F2F0EB", // napisy
    przygaszony: "#9A9BA3", // napisy drugiego planu
    akcent:      "#C42420", // SHOOT, GRAJ, zaznaczenie, serca
    drugi:       "#F2F0EB"  // drugi przycisk (LOSUJ, ZMIEŃ), napis na nim ciemny
  },
  stroje: {
    domowy: { koszulka: "#1C1D22", paski: "#C42420", spodenki: "#1C1D22", swiatlo: "#3A3C45" }, // atakujący, pionowe paski po 2 px
    drugi:  { koszulka: "#F2F0EB", paski: "#C42420", spodenki: "#F2F0EB", cien: "#C9C6BF" },    // obrońca
    trener: { dres: "#1C1D22", lampasy: "#C42420", gwizdek: "#C2C1C1" }
  },
  // Sygnały gry, niezależne od barw drużyny
  gra: {
    strefaZielona: "#3DDC6E", krawedzZielonej: "#FFFFFF",
    strefaZolta:   "#F4C430",
    strefaSlaba:   "#7A2E2A",
    open:          "#3DDC6E"
  },
  logo: { pelne: "team/logo.png", menu: "team/logo-64.png", znak: "team/znak-24.png" }
};
```

**Gdzie jest logo**

| Miejsce | Wersja | Uwagi |
| --- | --- | --- |
| Ekran tytułowy | logo 64 × 64 px | Nad nazwą gry |
| Środek parkietu | znak 24 × 24 px | Ok. 40% krycia, spłaszczony w pionie do ok. 24 × 14 px, żeby leżał na podłodze |
| Tablica za koszem | znak 24 × 24 px | Widoczny przy każdym rzucie |
| Karta wyniku | logo 64 × 64 px | Obok wyniku, ładnie wygląda na zrzucie ekranu wysyłanym na grupę |
| Favicon | znak w 16 i 32 px | Pełne logo w tym rozmiarze jest nieczytelne |
| Ikona aplikacji, podgląd linku | oryginał | Poza grą, więc w pełnej jakości |

**Gdzie są kolory**

- Tło menu, HUD i strefy przycisków: prawie czarne #141519. FAKE, CROSS i DRIVE mają tło #24262D i jasne napisy, SHOOT jest czerwony #C42420.
- Boisko: u góry ciemna hala z publicznością w czerni i czerwieni, niżej drewniany parkiet w jednym tonie od linii końcowej do dołu ekranu. Trzy odcienie parkietu służą tylko do klepek i ich łączeń, nigdy do poziomych pasów. Pole trzech sekund jest ciemnoczerwone #8E2A25, linie w złamanej bieli, w polu trzech sekund znak spłaszczony do ok. 24 × 14 px.
- Postacie: atakujący ma czarne spodenki i koszulkę w czarno-czerwone pionowe paski, obrońca białe spodenki i koszulkę w biało-czerwone paski. Paski mają po 2 px.
- Trener: czarny dres z czerwonymi lampasami i srebrny gwizdek.
- Menu i wybór zawodnika: ciemne tło, karty #24262D, zaznaczona karta z czerwoną ramką. GRAJ jest czerwony, LOSUJ jasny z ciemnym napisem.
- Baner poziomu: czarny pas z czerwonymi liniami u góry i u dołu, biały napis, a pod nim mrugające DOTKNIJ, ABY GRAĆ w kolorze #9A9BA3.
- Publiczność i cząsteczki przy SWISH w czerni, czerwieni i bieli.

**Zasady**

- Kolory pochodzą wyłącznie z `team.ts` i żaden inny plik nie wpisuje ich na sztywno.
- Czerwień z logo (#DA251D) zostaje tylko w logo. Duże powierzchnie mają ciemniejszą #C42420: biały napis ma na niej kontrast 5,1:1, a na czerwieni z logo tylko 4,3:1.
- Napisy mają kontrast z tłem co najmniej 4,5:1. Gdy tło jest jasne, gra sama przełącza tekst na ciemny.
- Kolory sygnałów gry są niezależne od barw drużyny. Zieleni nie ma w barwach, więc zawsze znaczy „dobrze” albo OPEN.
- Zielona i żółta strefa paska mają prawie tę samą jasność (1,1:1), więc daltonista ich nie odróżni. Dlatego zielona strefa ma białe krawędzie, a słaba strefa jest przygaszona (#7A2E2A) i nie myli się z czerwienią drużyny.
- Atakujący i obrońca różnią się jasnością stroju (czarny i biały), nie tylko barwą.
- Postacie i piłka zawsze mają ciemny obrys 1 px. Piłka na parkiecie ma kontrast tylko 1,1:1 i bez obrysu znika, biały obrońca 2,9:1.

*Diagram: Ekran gry w barwach Tornado Rzeszów (makieta ekranu gry · paleta Tornado Rzeszów)*

Makieta pokazuje paletę i układ boiska z etapu 6: jeden ton parkietu z pionowymi klepkami, linia końcowa z bandami jako granica ściany, cienie pod obręczą i postaciami, gracz za łukiem za 3 punkty.

## Progresja i punktacja

Runda trwa, dopóki gracz ma życia (na start 4). Co 3 celne rzuty zaczyna się kolejny poziom. Każdy poziom do 6 wprowadza jedną nowość, a od poziomu 6 trudność rośnie stopniowo z każdym poziomem, aż do limitów z tabeli.

**Życia**

- Życie zabiera: pudło, blok, strata przy Drive albo koniec zegara akcji.
- Na poziomie 1 żadna pomyłka nie zabiera życia, bo to nauka rzutu.
- Seria 6 trafień z rzędu (wejście na mnożnik ×3) oddaje jedno życie, najwyżej do 4. Wartość jest w `CONFIG`, a 0 wyłącza tę zasadę.
- Gdy życia się skończą, gra pokazuje ekran wyniku z rekordem.

**Punkty**

- Rzut z dystansu: 3 pkt. Lay-up po Drive: 2 pkt.
- SWISH (rzut z zielonej strefy): +1 pkt. ANKLE BREAKER: +2 pkt.
- Mnożnik serii działa na całą akcję: 1–2 trafienia z rzędu ×1, 3–5 trafień ×2, od 6 trafień ×3. Seria zeruje się po stracie życia.
- Przykład: 7. trafienie z rzędu, SWISH za 3 daje (3 + 1) × 3 = 12 pkt.

**Bonusy**

- **BUZZER BEATER:** rzut puszczony w ostatniej sekundzie zegara akcji, jeśli wpadnie, daje +1 pkt. Przez ostatnie 3 s zegar pulsuje na czerwono.
- **MONEY BALL:** mniej więcej co piąte posiadanie (losowo, szansa w `CONFIG`) piłka ma inny kolor, docelowo barwy drużyny. Punkty za tę akcję liczą się podwójnie, jak kolorowe piłki w konkursie rzutów za 3. Na starcie takiego posiadania dzwoni dzwonek kasy, przy pierwszym w grze pojawia się też napis „MONEY BALL · punkty x2”, a trafienie brzmi „cha-ching”.
- Kolejność liczenia: (punkty za rzut + bonusy) × mnożnik serii × 2 za MONEY BALL.

**Poziomy: wartości startowe do strojenia**

| Poziom | Obrońca | Opóźnienie po crossoverze | Szansa na nabranie się | Szansa bloku | Zegar akcji | Zielona strefa paska |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | brak, nauka rzutu | – | – | – | 8 s | 25% paska |
| 2 | wolny | 700 ms | 80% | 35% | 8 s | 20% |
| 3 | pamięta powtórki | 600 ms | 72% | 42% | 8 s | 19% |
| 4 | mniej czasu | 550 ms | 68% | 48% | 6,5 s | 18% |
| 5 | zaczyna się wychylać | 500 ms | 64% | 52% | 6,5 s | 17% |
| 6 i dalej | z każdym poziomem lepszy | −40 ms na poziom, min. 220 ms | −3 pkt proc. na poziom, min. 35% | +6 pkt proc. na poziom, maks. 88% | 5,5 s | −1,3 pkt proc. na poziom, min. 8% |

Poziom 6 to więc 460 ms, 61%, 58% i 15,7%, a poziom 8 to 380 ms, 55%, 70% i 13,1%. Trudność dawnego poziomu 5 (reakcja 300 ms, blok 80%, zielona strefa 12%) pojawia się dopiero ok. poziomu 10. Od poziomu 5 obrońca mniej więcej co 2–3 s, z szansą 30%, wchodzi w stan WYCHYLONY. Wszystkie liczby z tej sekcji trzymamy w jednym obiekcie `CONFIG` w pliku src/config.ts, żeby balans zmieniać bez grzebania w logice.

**Nowość na banerze poziomu.** Każdy poziom do 6 zmienia głównie jedną rzecz i pokazuje ją na banerze jednym zdaniem: poziom 3 obrońcę, który pamięta powtórki, poziom 4 krótszy zegar, poziom 5 wychylanie, poziom 6 szybszego obrońcę. Gracz uczy się w trakcie gry, bez osobnego samouczka:

| Poziom | Napis na banerze |
| --- | --- |
| 2 | Zwód albo crossover, potem rzut |
| 3 | Obrońca pamięta. Zmieniaj zagrania. |
| 4 | Mniej czasu na akcję |
| 5 | Obrońca się wychyla? Wchodź pod kosz. |
| 6 | Obrońca jest szybszy |

**Baner czeka na gracza.** Baner poziomu zostaje na ekranie, aż gracz dotknie ekranu albo naciśnie spację, więc każdy czyta go we własnym tempie. Do tego czasu zegar akcji stoi, a obrońca się nie rusza. Baner zamyka tylko tapnięcie zaczęte po jego pojawieniu się, najwcześniej 400 ms po nim, żeby drugie tapnięcie w trakcie animacji kosza go nie zamknęło. Po tych 400 ms pod banerem mruga napis DOTKNIJ, ABY GRAĆ. Tapnięcie zamykające baner nie uruchamia żadnej akcji. Z tego samego stanu zatrzymania korzystają plansze samouczka, pauza i wejście trenera.

**Rekord w trakcie gry.** Gdy wynik przebije dotychczasowy rekord, na chwilę pojawia się REKORD POBITY!, a ekran końca gry pokazuje NOWY REKORD.

**Cel balansu.** Przeciętny gracz kończy rundę na poziomie 4–5 po 2–3 minutach, a dobry dochodzi do poziomu 7 i dalej. Symulacja sprawdza to na trzech profilach graczy: okazjonalnym, średnim i dobrym, a test z drużyną na ludziach. Symulacja z 18 grudnia 2026: przy poprzedniej tabeli i 3 życiach gracze kończyli najczęściej na poziomach 4, 5 i 6, a poziom 5 był ścianą (crossover + rzut spadał z 74% do 10% skuteczności). Przy obecnej tabeli i 4 życiach kończą na poziomach 4, 6 i 8.

## Tryb trenera (easter egg)

W tym ukrytym trybie zawsze broni trener drużyny. Na start jest średnio trudny, żeby gracz poczuł, że da się go pokonać. Rośnie jednak dużo szybciej niż zwykli obrońcy i po kilku poziomach jest najtrudniejszym rywalem w grze.

**Odblokowanie**

- Na ekranie tytułowym trzeba dotknąć logo drużyny 5 razy w ciągu 3 s. Te dotknięcia nie uruchamiają zwykłej gry. Każde dotknięcie daje znak, że pod logo coś jest: logo drga o 1 px, a od drugiego dotknięcia słychać cichy gwizdek, coraz głośniejszy. Piąte dotknięcie to pełny gwizdek, plansza TRENER CIĘ WIDZI! i przycisk TRENER, który wjeżdża do menu.
- Po pierwszym odkryciu w menu zostaje na stałe przycisk TRENER.
- Podpowiedź: kto choć raz dojdzie w zwykłej grze do poziomu 6, zobaczy na tablicy LED w menu „PSST! TRENER CZEKA: STUKNIJ 5 RAZY W LOGO”, dopóki nie odblokuje trybu.
- Przełącznik `CONFIG.coach.widocznyOdRazu`: wartość true pokazuje przycisk od początku, bez szukania easter egga.

**Przebieg**

- Zawodnika wybierasz jak zwykle, z tej samej listy. Trener broni od pierwszego posiadania, bez poziomu nauki.
- Zasady gry są te same co w zwykłej grze: serca, zegar akcji, Money Ball i +1 życie za serię działają bez zmian. Inny jest tylko obrońca i jego tabela poziomów.
- Przed pierwszym posiadaniem karta VS z napisem TRENER WCHODZI DO GRY. Przy każdym awansie ta sama karta, a pod trenerem podpis POZIOM TRENERA N zamiast NOWY OBROŃCA. Tablica LED w grze: „TORNADO RZESZÓW · BRONI #00 CEZARY P.”.
- Kolejny poziom co 2 trafienia zamiast co 3.
- Trener czyta grę od początku: stan WYCHYLONY działa od poziomu 1, a reguła powtórek jest mocniejsza (fake −35 pkt proc., crossover −40%).
- **Rozgryzł cię.** Sztuczka, która weszła dwa razy z rzędu, przestaje działać: przy trzeciej próbie tego samego sposobu szansa na nabranie się i opóźnienie trenera spadają o połowę. Sposób to akcja otwierająca (fake, crossover albo ich kombinacja) plus akcja kończąca (shoot albo drive). Napis ROZGRYZŁ CIĘ! podpowiada, że trzeba zmienić zagranie. To ten sam mechanizm co „obrońca uczy się” u zwykłych obrońców, tylko działa od pierwszego posiadania. Napis celowo różni się od PRZEJRZAŁ CIĘ! u zwykłych obrońców.

**Okrzyki trenera.** Trener komentuje grę krótkimi okrzykami na tablicy LED, tak jak hasło SWISH: słowo stoi na środku obu pasów tablicy przez 1,5 s. Okrzyk losuje się z listy danego zdarzenia, a listy w `CONFIG.coach.okrzyki` można dowolnie zmieniać. Hasła SWISH, ANKLE BREAKER!, MONEY BALL X2 i REKORD POBITY! mają pierwszeństwo, a okrzyk pojawia się najwyżej co 3 s.

- start gry: DO ROBOTY! · SKUPIENIE!
- blok trenera: ZA WOLNO! · NIE TĘDY! · WYŻEJ!
- trener się nabrał: DOBRY ZWÓD! · MASZ MNIE!
- ROZGRYZŁ CIĘ!: ZNAM TO! · ZMIEŃ COŚ!
- celny rzut bez SWISH: NIEŹLE! · DOBRZE! · ŁADNIE!
- pudło: NOGI! · ŁOKIEĆ! · PATRZ NA KOSZ!
- faul w ataku: NIE PCHAJ!
- koniec zegara akcji: SZYBCIEJ!
- utrata życia: GŁOWA DO GÓRY! · DO KOŃCA!

**Poziomy trenera: wartości startowe do strojenia**

| Poziom trenera | Opóźnienie po crossoverze | Szansa na nabranie się | Szansa bloku | Zegar akcji | Zielona strefa paska |
| --- | --- | --- | --- | --- | --- |
| 1 (nieco trudniejszy niż poziom 3 zwykłej gry) | 450 ms | 65% | 65% | 6 s | 16% |
| 2 | 330 ms | 50% | 75% | 5 s | 13% |
| 3 | 240 ms | 40% | 85% | 4 s | 10% |
| 4 (maksimum zwykłej gry) | 180 ms | 30% | 90% | 4 s | 8% |
| 5 i dalej | −15 ms na poziom, min. 120 ms | −3 pkt proc. na poziom, min. 15% | +1 pkt proc. na poziom, maks. 95% | 3,5 s | −0,5 pkt proc. na poziom, min. 6% |

**Wynik i nagroda**

- Punkty liczone jak w zwykłej grze, ale z mnożnikiem ×2. Każdy zawodnik ma osobny rekord „z trenerem”. Kto wchodzi przez TRENER, widzi go pod tabliczką w wyborze zawodnika: „TRENER: 64 PKT · POZ 4”, a bez gier „TRENER: BRAK GIER”.
- Kto dojdzie do poziomu 5 trenera, dostaje gwiazdkę TRENER POKONANY: małą złotą gwiazdkę na swoim kafelku i przy nazwie na tabliczce w wyborze zawodnika, w obu trybach. Udostępniany tekst brzmi wtedy: „#7 LEON K.: trener pokonany! 64 pkt w Tornado Pumpfake”, a bez gwiazdki w tej grze: „#7 LEON K.: 40 pkt z trenerem w Tornado Pumpfake”.
- Przycisk ponownej gry na karcie wyniku ma w trybie trenera napis JESZCZE RAZ i od razu startuje tryb trenera z tym samym zawodnikiem.

**Werdykt trenera.** Na karcie wyniku w trybie trenera, zamiast ciekawostki o rywalu, stoi mały portret trenera i jego zdanie na ciemnej tabliczce (najwyżej 2 linie). Zdanie zależy od najwyższego poziomu trenera w tej grze, a listę można zmieniać w `CONFIG.coach.werdykty`:

- poziom 1: JUTRO TRENING O 18:30. BEZ SPÓŹNIEŃ!
- poziom 2: NOGI I ŁOKIEĆ. JUTRO O 18:30 POPRAWIAMY.
- poziom 3: JEST LEPIEJ. JUTRO O 18:30 DOKOŃCZYMY.
- poziom 4: DOBRA ROBOTA! TAK TRZYMAJ.
- poziom 5–6: BRAWO! TYM RAZEM MNIE POKONAŁEŚ.
- poziom 7 i wyżej: NIE MAM PYTAŃ. WIDZĘ CIĘ W PIERWSZEJ PIĄTCE!

**Wygląd.** Trener jest wyraźnie wyższy od zawodników: 30 px wzrostu przy 22–26 px u zawodników (głowa taka sama, dłuższy tułów i nogi). Ma czarne włosy, jasną skórę i numer 00. Nosi czarny dres z czerwonymi lampasami: bluzę z długimi rękawami (dłonie w kolorze skóry) i długie spodnie z lampasami po bokach aż do butów. Numer 00 jest na piersi, w tym samym polu co u zawodników, a srebrny gwizdek wisi na sznurku pod kołnierzem. Ma wszystkie klatki obrońcy oraz dwie własne: gwizdek przy ustach (wejście na karcie VS i faul w ataku) i „palec: nie-nie” po bloku. Na tabliczkach i tablicy LED występuje jako #00 CEZARY P., a na banerach jako TRENER. Jego dane są w `src/data/roster.ts` jako osobny obiekt:

```typescript
export const COACH = { id: "trener", nr: "00", nazwa: "CEZARY P.", wzrost: 30, skora: 1, wlosy: 0 }; // nr jako tekst, bo 00 to nie 0
```

## Sterowanie

Ten sam układ działa na telefonie i na komputerze: cztery duże przyciski pod boiskiem. Klawiatura to tylko skróty do tych samych akcji.

**Telefon (ekran pionowy)**

- Górne ok. 65% ekranu zajmuje boisko, dolne ok. 35% siatka 2 × 2 przycisków.
- Lewa ręka przygotowuje akcję, prawa ją kończy, a górny rząd to ruch, dolny rzut. Lewa kolumna: CROSS (góra), FAKE (dół). Prawa kolumna: DRIVE (góra), SHOOT (dół).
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

**Fundamenty od etapu 4**

- **Faza baneru w silniku posiadania.** Silnik ma fazę „banner”, w której zegar stoi, a akcje gracza są ignorowane. Kończy ją jedno wywołanie (dismissBanner). Samouczek, karta VS przy nowym obrońcy i wejście trenera używają tej fazy zamiast własnych zatrzymań gry. Pauza (etap 8c) wstrzymuje całą scenę, bo może przyjść w środku animacji.
- **Kolejność obrońców zależy od zawodnika.** Generator planu rundy losuje kolejność obrońców bez wybranego zawodnika, więc do odtworzenia gry potrzebne są kod gry i id zawodnika. Oba są w raporcie z trybu debug.
- **Rekordy i rywalizacja po id zawodnika.** Zapis per zawodnik trzyma rekord, liczbę gier i statystyki przeciw każdemu obrońcy. Z tych danych skorzystają hasła, udostępnianie i tryb trenera.

**Fundamenty od etapu 6: czytelny ekran**

- **Jedna piłka na boisku.** W każdej chwili widać najwyżej jedną piłkę. Atakujący dostaje nową piłkę dopiero przy zmianie akcji, w tej samej chwili, w której znika stara.
- **Przyciemnienie tylko przy zmianie pozycji.** Po końcu akcji zawodnicy zostają tam, gdzie skończyli, a piłka kończy lot i ląduje na parkiecie. Dopiero na końcu restartu boisko (bez HUD-u) ściemnia się na ok. 150 ms i pod przyciemnieniem zawodnicy wracają na pozycje. W chwili trafienia nie ma przyciemnienia.
- **Napisy nie zasłaniają gry.** Napisy na boisku trzymają co najmniej 2 px odstępu od zawodników, piłki, znacznika OPEN, paska rzutu i HUD-u. Miejsce wybiera jedna funkcja w `src/logic/labelLayout.ts` spośród trzech pasów: nad koszem, środek i dół. Napis ma najwyżej 2 linie, a wynik akcji jest widoczny 1,1–1,5 s.
- **Postacie wracają na ziemię.** Po każdej akcji (rzut, lay-up, blok, faul) zawodnik ląduje w ciągu 150 ms i opuszcza ręce. Każdy skok idzie po łuku, nikt nie wisi w powietrzu na stałej wysokości, a cień zawsze leży na parkiecie pod postacią.
- **Komunikat mówi, dlaczego.** Akcja, która kosztuje życie, ma napis z przyczyną (np. „BLOCKED! / rzut bez OPEN”, „FAUL W ATAKU / obrońca stał przed tobą”), a tracone serce miga. Dwa sprzeczne napisy naraz (np. „IDEALNIE” przy bloku) nie pojawiają się.
- **Efekty mają być widoczne.** Element czekający na animację wejścia jest niewidoczny, dopóki ona się nie zacznie. Błysk i podświetlenie różnią się od podświetlanego elementu o co najmniej 50 na każdym kanale koloru. Nic, co gracz ma przeczytać, nie stoi za tablicą kosza. Litery małych czcionek sprawdza się w docelowej wielkości: N nie może wyglądać jak M, a znak # jak H.
- **Napisy zawsze w skali całkowitej.** Każdy napis pikselową czcionką rysuje się w skali 1, 2 albo 3, także w trakcie animacji, bo przy skali ułamkowej część kolumn i wierszy glifu się podwaja (N wygląda jak H, O i B są krzywe). Wejście i podskok napisu robi się ruchem, przezroczystością albo kolorem, a nie skalą. Miejsce na napis liczy się z całym zakresem jego ruchu, więc w żadnej klatce nie wchodzi pod HUD. W trybie debug gra co klatkę sprawdza skalę widocznych napisów i ostrzega w konsoli.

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
2. Co 3 trafienia: baner LEVEL_UP („POZIOM 3”) widoczny do dotknięcia ekranu (zegar stoi) i nowe parametry obrońcy.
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
   maksymilian-c99 | 99 | MAKS C.
   Siatka posortowana po numerze. Dwóch zawodników ma nazwę JAKUB K.: rozróżnia ich numer, który zawsze stoi przy nazwie (karta, baner, HUD, karta wyniku). Nazwa ma do 14 znaków, na karcie może przejść do drugiej linii.
   Pola opcjonalne: skora (0–3), wlosy (0–4), wzrost (niski / sredni / wysoki). Brak pola = wartość domyślna.
2. Scena SELECT po MENU: siatka kart (3 kolumny, przewijana). Na karcie duży numer, nazwa i rekord tego zawodnika. Dotknięcie zaznacza, GRAJ startuje, LOSUJ wybiera losowo. Ostatni wybór zapisany w localStorage.
3. Obrońca: losowany generatorem planu rundy (planRng) z ROSTER bez wybranego zawodnika, osobno na każdy poziom od 2. Bez powtórek, dopóki nie zagrają wszyscy. Przy mniej niż 2 zawodnikach broni ogólny „RYWAL”.
4. Baner LEVEL_UP przedstawia rywala: „POZIOM 3 · BRONI #12 MAREK”. HUD pokazuje numery gracza i obrońcy.
5. Rekord zapisywany osobno dla każdego zawodnika (klucz po id zawodnika, nie po numerze), razem z liczbą rozegranych gier oraz ogólny rekord urządzenia. GAME_OVER pokazuje oba.
6. Bez grafiki postaci: na razie wystarczą numery na prostokątach gracza i obrońcy. Sprite'y w koszulkach z numerami dojdą w etapie 6.
7. Zdarzenia gry niosą id obrońcy (possessionStart, blocked, fakeBitten, ankleBreaker, turnover, shotResolved), żeby statystyki, hasła i tryb trenera wiedziały, z kim gracz gra.
8. Rywalizacja: statystyki rundy i zapis per zawodnik liczą punkty zdobyte przeciw każdemu obrońcy oraz bloki i straty od każdego. Karta wyniku pokazuje jedną ciekawostkę, np. „Najczęściej blokował cię #12 MAREK” albo „Najwięcej punktów na #7 KUBA”.
9. Zmiany listy: jeśli zapamiętany zawodnik zniknął z ROSTER, wybór wraca do pierwszego na liście. Rekordy usuniętych zawodników zostają w zapisie. Po publikacji gry id zawodnika się nie zmienia, bo jest kluczem rekordów. Zmiana wyświetlanej nazwy jest bezpieczna.
10. Narzędzie do testów: w trybie ?debug=1 karta wyniku ma przycisk „Kopiuj raport” (kod gry, poziom, statystyki, dziennik akcji z czasami jako JSON do schowka).
Postacie różnią się tylko wyglądem. Nie zmieniaj balansu gry.
```

Gotowe, gdy:

- [ ] Wybrany zawodnik i obrońca to zawsze dwie różne osoby.
- [ ] Na kolejnych poziomach bronią różni zawodnicy.
- [ ] Ostatni wybór i rekordy zawodników zostają po odświeżeniu strony.
- [ ] Nowego zawodnika dodajesz, dopisując jedną linię do ROSTER.

### Etap 5 · Barwy i logo drużyny (ok. 30 min)

Cel: gra w barwach drużyny, z logo w menu i na boisku. Kolory są już w poleceniu i w sekcji „Barwy i logo drużyny”. Przed wysłaniem wgraj oryginał logo jako public/team/logo.png.

```text
ETAP 5: barwy i logo drużyny według sekcji „Barwy i logo drużyny”.
1. Przepisz src/data/team.ts na obiekt TEAM z tej sekcji: nazwa Tornado Rzeszów, skrót TOR, paleta, role kolorów, stroje i sygnały gry. Zaktualizuj miejsca, które używają starych kluczy.
2. Logo: oryginał w public/team/logo.png (PNG 1743x1620 z przezroczystym tłem). Przygotuj logo-64.png: wykadruj do kwadratu, zmniejsz z wygładzaniem, potem ogranicz do kolorów logo. Pokaż mi je do akceptacji.
3. Znak 24x24 (public/team/znak-24.png): pełne logo w tym rozmiarze jest nieczytelne. Narysuj uproszczony znak: pomarańczowa piłka z czarnymi szwami w czerwono-białym wirze, tylko kolory z palety. Pokaż mi go do akceptacji.
4. Logo 64x64 na ekranie tytułowym nad nazwą gry i na karcie wyniku. Znak 24x24 na środku parkietu (ok. 40% krycia) i na tablicy za koszem.
5. Kolory z team.ts w przyciskach, HUD, menu, ekranie wyboru zawodnika, karcie wyniku, banerze poziomu i na boisku, według listy „Gdzie są kolory”. Przejrzyj cały kod: żadnych kolorów wpisanych na sztywno poza team.ts.
6. Sygnały gry z TEAM.gra: zielona strefa paska z białymi krawędziami 1 px, słaba strefa przygaszona (#7A2E2A), napis OPEN zielony z ciemnym obrysem.
7. Funkcja dobierająca kolor tekstu (jasny albo ciemny) tak, żeby kontrast z tłem wynosił co najmniej 4,5:1. Test w Vitest dla wszystkich par tło i napis używanych w grze. Drugi test: stroje atakującego i obrońcy różnią się jasnością co najmniej 3:1.
8. Podgląd palety w trybie ?debug=1&paleta=1: wszystkie kolory z nazwami, napisy na każdym tle z wartością kontrastu, atakujący obok obrońcy, pasek rzutu i piłka na parkiecie.
9. Favicon 16 i 32 px ze znaku, ikona aplikacji i podgląd linku z oryginału. Kolor paska przeglądarki (meta theme-color) i kolory manifestu z team.ts.
Prostokąty postaci przemaluj: atakujący czarny z czerwonymi pionowymi paskami, obrońca biały z czerwonymi paskami, paski po 2 px. Właściwe sprite'y dojdą w etapie 6.
```

Gotowe, gdy:

- [ ] Logo 64 px w menu i na karcie wyniku jest ostre, a znak 24 px na parkiecie da się rozpoznać.
- [ ] Zmiana jednego koloru w team.ts zmienia go w całej grze.
- [ ] Napisy na przyciskach i w HUD są czytelne także w słońcu.
- [ ] Atakującego i obrońcę rozróżnisz od razu, nawet na zrzucie ekranu w odcieniach szarości.
- [ ] Podgląd ?debug=1&paleta=1 pokazuje wszystkie kolory i kontrasty.

### Etap 6 · Pixel art i animacje (ok. 60 min)

Cel: gra wygląda jak gra. Logika się nie zmienia. Kolory i logo biorą się z etapu 5.

```text
ETAP 6: pixel art. Zastąp prostokąty sprite'ami: tablice znaków + paleta w src/gfx/, zamieniane na tekstury przy starcie (textures.generate), animacje przez system animacji Phasera. Nie zmieniaj logiki gry.
1. Paleta: tylko kolory z TEAM.paleta i TEAM.stroje w src/data/team.ts (ok. 32 kolory razem ze skórą i włosami). Atakujący w czarnych spodenkach i koszulce w czarno-czerwone pionowe paski, obrońca w białych spodenkach i biało-czerwonych paskach, paski po 2 px. Postacie i piłka mają ciemny obrys 1 px, bo piłka na parkiecie bez obrysu znika. Obie postacie biorą z ROSTER numer na koszulkę, kolor skóry, kolor włosów i wzrost (22, 24 albo 26 px).
2. Gracz ok. 16x24 px: kozłowanie (2 klatki), crossover (2), fake (1), rzut (2), lay-up (2).
3. Obrońca ok. 16x24 px: GOTOWY (2 klatki), przesuwanie (2), skok i blok (2), WYCHYLONY (1), ZACHWIANY i upadek (2).
4. Boisko w perspektywie „trzy czwarte” (podłoga z góry, kosz i postacie od przodu) według zasad z punktu 8: parkiet, linie, pole trzech sekund, znak klubu, kosz z tablicą i siatką (siatka drga po trafieniu), bandy i prosta publiczność w tle (2 klatki).
5. Ikony na przyciskach i małe portrety na kartach wyboru zawodnika w tym samym stylu.
6. Pikselowa czcionka bitmapowa (BitmapText) 5x7 z polskimi znakami dla HUD i napisów.
7. Efekty: lekkie trzęsienie kamery przy bloku, pikselowe cząsteczki przy SWISH (wbudowane w Phasera).
8. Zasady boiska, żeby parkiet był podłogą pod koszem, a nie ścianą:
   a) Parkiet ma jeden ton od linii końcowej do dołu ekranu. Żadnych poziomych pasów jaśniejszego ani ciemniejszego drewna. Trzy odcienie parkietu służą tylko do klepek: pionowe szczeliny co ok. 8 px (biegną w stronę kosza) i krótkie poziome łączenia rozrzucone na przemian.
   b) Granica podłogi i ściany to biała linia końcowa tuż pod tablicą. Nad nią czerwony pas band reklamowych i ciemne trybuny. Wszystko, co pionowe, stoi nad linią końcową.
   c) Kosz stoi nad podłogą: obręcz nad górną częścią pola trzech sekund, kilka pikseli poniżej linii końcowej. Na parkiecie pod obręczą mały ciemny cień (elipsa ok. 16x5 px), kilkanaście pikseli niżej niż obręcz.
   d) Linie leżą na podłodze: wszystkie białe (TEAM.paleta.bialy.baza), grubości 1 px. Pole trzech sekund lekko zwęża się ku koszowi (np. 52 px przy linii końcowej i 60 px przy linii rzutów wolnych). Półkole rzutów wolnych i łuk za 3 punkty to spłaszczone elipsy. Poza linią końcową żadna linia nie biegnie przez całą szerokość ekranu.
   e) Gracz stoi za łukiem za 3 punkty, obrońca przed łukiem, między graczem a koszem.
   f) Znak klubu na parkiecie spłaszczony w pionie do ok. 24x14 px (ok. 40% krycia), żeby wyglądał na namalowany na podłodze.
   g) Każda postać i piłka rzuca na parkiet mały ciemny cień (elipsa). W locie piłki cień zostaje na podłodze i pokazuje wysokość rzutu.
   h) Jaśniej może być tylko pod koszem (światło lamp), jako delikatny owal, nigdy jako pas na całą szerokość.
Wzór układu: makieta w sekcji „Barwy i logo drużyny”. Każdy stan obrońcy ma być czytelny na pierwszy rzut oka, bez napisów.
```

Gotowe, gdy:

- [ ] Na telefonie wszystko jest ostre, bez rozmycia, także po obróceniu ekranu.
- [ ] Każdy stan obrońcy rozpoznasz po samej sylwetce.
- [ ] Gracza i obrońcę łatwo odróżnić po koszulkach, a numery da się przeczytać.
- [ ] Parkiet wygląda jak podłoga pod koszem: kosz rzuca cień na parkiet, a ściana zaczyna się dopiero nad linią końcową.
- [ ] Gra działa płynnie na starszym telefonie.

### Etap 7 · Dźwięk i reakcje (ok. 60 min)

Cel: każda akcja ma swój dźwięk i krótką reakcję na ekranie.

```text
ETAP 7: dźwięk i reakcje. Bez plików audio: efekty generuje ZzFX (dodaj paczkę zzfx albo własną kopię, ok. 1 KB, licencja MIT). Parametry wszystkich dźwięków są w src/audio/sfx.ts, każdy z komentarzem, co to za dźwięk. W src/logic nie ma kodu audio: dźwięk tylko nasłuchuje zdarzeń gry i sygnałów z animacji. Zasady z „Fundamenty od etapu 6” obowiązują dalej.
1. Dźwięki (moment → dźwięk → skąd sygnał):
   - kozioł i bieg pod kosz → cichy „tup” przy każdym kontakcie piłki z parkietem → animacja
   - crossover → pisk butów → zdarzenie crossover
   - obrońca się nabiera (NABRAŁ SIĘ!) → pisk butów obrońcy i krótkie „ooo” trybun → fakeBitten
   - PRZEJRZAŁ CIĘ! → krótki niski „bzzt” → methodRead
   - wypuszczenie rzutu → „fiuu”, przy IDEALNIE dodatkowo jasne „ding” → shotReleased
   - piłka o obręcz → metaliczny „klang”, o tablicę → głuche „łup” → animacja lotu, w klatce kontaktu
   - SWISH → szum siatki → animacja, gdy piłka przechodzi przez siatkę
   - piłka o parkiet → „tup”, każde kolejne odbicie ciszej → animacja
   - blok → „plask” i „ooo” trybun → w chwili kontaktu ręki obrońcy z piłką
   - faul w ataku → gwizdek sędziego (ten sam dźwięk dostanie trener w etapie 9) → turnover
   - ANKLE BREAKER → „uuu” trybun → ankleBreaker
   - ostatnie 3 s zegara → tyknięcie co pełną sekundę; zegar dobiega zera → buzzer; trafienie z BUZZER! → buzzer i okrzyk trybun
   - pojawienie się MONEY BALL → „ching” dzwonka starej kasy; trafienie za MONEY BALL → „cha-ching” (szczegóły w etapie 7d)
   - utrata życia → niskie „bum”; +1 ŻYCIE → krótkie arpeggio w górę
   - rekord pobity → krótka fanfara
   - nowy poziom → fanfara, gdy pojawia się baner; zamknięcie baneru → cichy klik. Dopóki baner wisi, zegar stoi, więc nie ma tykania ani buzzera.
   - koniec gry → krótka melodia w dół
   - przyciski w menu, karty zawodników, ZAGRAJ i ZMIEŃ → cichy klik
   Ładowanie rzutu nie ma dźwięku: pasek zostaje jedyną wskazówką czasu, żeby gra z wyciszonym telefonem nie była trudniejsza.
2. Dźwięk kontaktu gra w klatce, w której widać kontakt. Lot piłki i animacje postaci wysyłają do tego własne sygnały (obręcz, tablica, siatka, parkiet, kozioł, ręka przy bloku). Zdarzenia gry wystarczą dla reszty.
3. Miks: jedna głośność główna, kozioł najcichszy, najwyżej 6 dźwięków naraz, ten sam dźwięk nie częściej niż co 60 ms. W zwolnionym tempie (ANKLE BREAKER) dźwięki grają niżej (wysokość ×0,7). W restarcie, w banerze i po końcu gry kozioł milknie.
4. Wszystkie dźwięki generuj raz, zaraz po odblokowaniu dźwięku, a potem odtwarzaj gotowe bufory.
5. AudioContext startuje przy pierwszym dotknięciu (pointerup) na ekranie MENU. Gdy przeglądarka wstrzyma dźwięk (aplikacja w tle, połączenie telefoniczne), wznów go przy następnym dotknięciu. Gdy karta jest ukryta, nie kolejkuj dźwięków.
6. Wyciszenie: ikona głośnika w prawym górnym rogu menu, wyboru zawodnika i ekranu końca gry oraz klawisz M. Na ekranie gry nie ma na nią miejsca; od etapu 8c dochodzi pauza. Stan w tpf.v1.dzwiek przez moduł storage, domyślnie dźwięk włączony. Jeden przełącznik wycisza dźwięk i wibracje.
7. Wibracje (navigator.vibrate, tylko gdy przeglądarka je obsługuje; Safari na iPhonie nie obsługuje): 15 ms przy koszu, 30 ms przy bloku i utracie życia.
8. Plansza dźwięków: adres z ?sfx otwiera ekran z listą wszystkich dźwięków i przyciskiem „graj” przy każdym, do strojenia na ucho. Parametry można wkleić z projektanta ZzFX.
9. Reakcje na ekranie: licznik PKT nabija nową wartość w ok. 300 ms, seria pulsuje przy x2 i x3, trybuny podskakują przez ok. 1 s po SWISH, ANKLE BREAKER i rekordzie (szybsza animacja 2 klatek trybun). Przy systemowym ustawieniu „ogranicz ruch” (prefers-reduced-motion) bez trzęsienia boiska i pulsowania.
10. Testy: każde zdarzenie z src/logic/events.ts ma przypisany dźwięk albo jawnie „cisza”; żaden plik w src/logic nie importuje z src/audio; stan wyciszenia zapisuje moduł storage.
```

Gotowe, gdy:

- [ ] Dźwięk działa na iPhonie po pierwszym dotknięciu.
- [ ] Wyciszenie działa i zostaje po odświeżeniu strony.
- [ ] Dźwięki obręczy, tablicy, parkietu i bloku grają w klatce, w której widać kontakt.
- [ ] Po powrocie z tła dźwięk wraca przy następnym dotknięciu i nie gra nic zaległego.
- [ ] Plansza ?sfx odtwarza każdy dźwięk z listy.
- [ ] Przy włączonym przełączniku wyciszenia iPhone milczy, a gra działa normalnie (tak ma być).

### Etap 7b · Muzyka w tle (ok. 45 min)

Cel: w tle gra prosta pętla w stylu retro hip-hopu, która nie zagłusza efektów i nie przycina gry. Brzmienie jest ustalone: prototyp `muzyka-prototyp-90bpm.wav` z 18 grudnia, odtwarzany skryptem `tools/muzyka-prototyp.mjs`.

```text
ETAP 7b: muzyka w tle. Bez plików audio: pętla składana z jednorazowych dźwięków ZzFX, w src/audio/music.ts. Wzór taktów i instrumenty są czytelnymi danymi (kroki 16-tkowe, parametry ZzFX jak w sfx.ts). Wzorzec brzmienia: tools/muzyka-prototyp.mjs (renderuje tę samą pętlę do WAV). Zasady z etapu 7 i z „Fundamenty od etapu 6” obowiązują dalej.
1. Tempo 90 BPM, siatka 16-tek, swing 60% (co druga 16-tka później o 0,2 kroku). Pętla 8 taktów, ok. 21,3 s. Łączy się bez szwu: ogony dźwięków z końca pętli dopisz na jej początek.
2. Instrumenty (parametry ZzFX):
   - stopa: [0.9, 0, 120, 0.002, 0.03, 0.17, 0, 1, -1.2] i klik [0.35, 0, 3000, 0.001, 0, 0.006, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1500]
   - werbel: ciało [0.5, 0, 190, 0.001, 0.01, 0.08, 1, 1, -0.5] i szum [0.5, 0, 1000, 0.001, 0.01, 0.16, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 600]
   - hi-hat zamknięty [0.22, 0, 3000, 0.001, 0, 0.035, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 3500], otwarty [0.18, 0, 3000, 0.002, 0.02, 0.18, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 3500]
   - bas (piła z filtrem, o oktawę wyżej niż nuty niżej): [0.2, 0, f, 0.005, długość − 0.06, 0.05, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -450]
   - klawisze lo-fi, każda nuta akordu osobno: [0.09, 0, f, 0.012, długość, 0.45, 0, 1, 0, 0, 0, 0, 0.21, 0, 0, 0.03, 0, 1, 0, 0.12]
3. Wzór taktu (kroki 0–15; takty 5–8 powtarzają 1–4):
   - stopa: 0, 7, 10; w taktach 2, 4, 6, 8: 0, 7, 10 i 11 (70%)
   - werbel: 4 i 12; w taktach 1, 3, 5, 7 cichy duch na 9 (sam szum, 18%); w takcie 8 przejście na 13, 14, 15 (25%, 37%, 49%)
   - hi-hat: ósemki, akcent na 0, 4, 8, 12 (100%), reszta 60%; w taktach parzystych dodatkowa 16-tka na 15 (35%); w taktach 4 i 8 na kroku 14 otwarty zamiast zamkniętego
   - akordy: Am7 (A3 C4 E4 G4) – Fmaj7 (F3 A3 C4 E4) – Dm7 (F3 A3 C4 D4) – E7 (E3 G#3 B3 D4), po jednym na takt; uderzenie na kroku 0 (5 kroków) i ponownie na 10 (2 kroki, 70%)
   - bas (nuta/krok/długość w krokach): Am7: A1 0/6, E2 7/2, G1 10/3, A1 14/2; Fmaj7: F1 0/6, C2 7/2, E1 10/3, F1 14/2; Dm7: D2 0/6, A1 7/2, C2 10/3, D2 14/2; E7: E1 0/6, B1 7/2, D2 10/3, E1 14/2
   - trzaski winylu: ok. 7 krótkich trzasków na sekundę, amplituda 1,5–4,5%, z osobnego generatora losowości (nie tego z gry)
4. Miks: pętla znormalizowana, w grze muzyka ok. 30–40% głośności efektów. Głośnik telefonu nie odda basu poniżej ok. 150 Hz: dodaj trochę średnich (np. stopa startuje ze 150 Hz, mocniejszy klik) i porównaj na telefonie i na słuchawkach.
5. Generowanie: bufor pętli renderuj raz, po odblokowaniu dźwięku, w kawałkach (np. jeden takt na klatkę) albo w Web Workerze, żeby nic się nie przycięło. Odtwarzanie: jedno AudioBufferSourceNode z loop = true przez osobny węzeł głośności muzyki.
6. Kiedy gra: start w menu po pierwszym dotknięciu, potem bez przerwy przez wybór zawodnika, grę i koniec gry, bez restartu przy zmianie sceny. W banerze poziomu i w pauzie (etap 8c) ściszona do ok. 50%. Na planszy ?sfx cicho. Ukryta karta: muzyka stoi i wraca po powrocie, bez drugiej kopii.
7. Przełączniki: ikona nuty obok ikony głośnika (menu, wybór zawodnika, koniec gry) i klawisz N. Nuta wycisza tylko muzykę, głośnik wycisza wszystko. Stan nuty w tpf.v1.muzyka przez moduł storage, domyślnie muzyka włączona.
8. Opcjonalnie: od poziomu 5 gęstszy hi-hat (wszystkie 16-tki, nieakcentowane 40%). Druga wersja pętli generowana z góry i przełączana na granicy taktu, bez przerwy.
9. Testy: dane wzoru mają 8 taktów po 16 kroków; długość bufora odpowiada 8 taktom przy 90 BPM; muzyka nie startuje przed odblokowaniem dźwięku; stan nuty zapisuje moduł storage; żaden plik w src/logic nie importuje z src/audio.
```

Gotowe, gdy:

- [ ] Pętla brzmi jak prototyp i nie ma słyszalnego szwu przy powtórzeniu.
- [ ] Muzyka nie przycina gry przy starcie ani przy zmianie ekranu.
- [ ] Swish, buzzer i gwizdek są wyraźnie słyszalne na tle muzyki.
- [ ] Nuta wycisza tylko muzykę, głośnik wszystko; oba stany zostają po odświeżeniu.
- [ ] Po powrocie z tła gra jedna kopia muzyki, nigdy dwie.

### Etap 7c · Balans poziomów i 4 życia (ok. 30 min)

Cel: trudność rośnie równo, bez ściany na poziomie 5, a gracz ma 4 życia. Zrobić przed scaleniem etapu 7. Powód: poziom 5 zmieniał naraz reakcję obrońcy, szansę bloku, zieloną strefę i wychylanie, więc nawet doświadczony gracz rzadko dochodził dalej niż do poziomu 5. Przy okazji napisy po lay-upie z dosuwającym się obrońcą mówią, co się stało, bo samo „KONTEST” było niejasne.

```text
ETAP 7c: balans poziomów i 4 życia. Zmieniasz dane w src/config.ts, HUD, tryb debug i symulację balansu oraz dwa komunikaty po lay-upie. Zasady gry zostają bez zmian.
1. Tabela poziomów (CONFIG.levels):
   - 1: bez obrońcy, zielona strefa 0.25, zegar 8000 ms (bez zmian)
   - 2: reactionMs 700, biteChance 0.8, blockChance 0.35, greenWidth 0.2, zegar 8000 ms, bez pamięci powtórek i bez wychylania (bez zmian)
   - 3: reactionMs 600, biteChance 0.72, blockChance 0.42, greenWidth 0.19, zegar 8000 ms, pamięć powtórek włączona
   - 4: reactionMs 550, biteChance 0.68, blockChance 0.48, greenWidth 0.18, zegar 6500 ms
   - 5: reactionMs 500, biteChance 0.64, blockChance 0.52, greenWidth 0.17, zegar 6500 ms, wychylanie włączone
   - levelScale od poziomu 6: reactionMsDelta −40 (min. 220), biteChanceDelta −0.03 (min. 0.35), blockChanceDelta +0.06 (maks. 0.88), greenWidthDelta −0.013 (min. 0.08), actionClockMs 5500
2. Banery: poziom 3 „Obrońca pamięta. Zmieniaj zagrania.”, poziom 6 „Obrońca jest szybszy”. Banery poziomów 2, 4 i 5 zostają bez zmian, a od poziomu 7 nie ma napisu.
3. Życia: CONFIG.lives 3 → 4. Seria 6 trafień oddaje życie najwyżej do 4. HUD: 4 serca, a „POZ” przesuń w prawo tak, żeby od ostatniego serca dzielił go co najmniej 2 px. Dodaj test układu HUD: żaden napis ani serce nie nachodzi na inny element.
4. Tryb debug: adres z ?debug=1&poziom=N zaczyna grę od poziomu N, z pełnymi życiami i banerem poziomu N. Bez debug=1 parametr nic nie robi, a gra zaczęta od poziomu N nie zapisuje rekordów.
5. Symulacja balansu (balanceSim): dodaj bota średniego obok przeciętnego i dobrego. Decyzje podejmuje jak dobry bot, ale reaguje po 400–650 ms i puszcza rzut z rozrzutem ok. 35 ms wokół środka zielonej strefy, więc szansa na zieloną zależy od jej szerokości na danym poziomie. W 15% posiadań na starcie, zanim pomyśli, rzuca pod kryjącego obrońcę albo w niego wbiega. Raport pokazuje dla każdego bota medianę poziomu i odsetek gier, które dochodzą do poziomu 6.
6. Cele w teście balansu: mediana średniego bota 5–7, mediana dobrego co najmniej 7; żadna sztywna strategia przy włączonej pamięci powtórek nie przekracza 85% skuteczności (jak dziś).
7. Komunikaty po lay-upie, gdy obrońca już się dosuwał (lay-up ze skutecznością ×0,5): pudło pokazuje „PUDŁO” z drugą linią „obrońca już dobiegał” zamiast „KONTEST”, a trafienie „LAYUP MIMO OBROŃCY” z punktami zamiast „LAYUP*”. Zasady, czasy i znacznik OPEN zostają bez zmian (OPEN dotyczy rzutu: rzut w trakcie dosuwania nie może zostać zablokowany). Test: oba napisy mają najwyżej 2 linie, a pierwsza mieści się w RESULT_LINE1_MAX_PX, także z BUZZER!.
```

Gotowe, gdy:

- [ ] Adres z ?debug=1&poziom=5 startuje od poziomu 5, z 4 życiami.
- [ ] Na poziomie 5 da się trafić po crossoverze, a przejście z poziomu 4 nie jest ścianą.
- [ ] HUD mieści 4 serca i nic w nim na siebie nie nachodzi.
- [ ] Raport balansu pokazuje trzy boty i spełnia cele z punktu 6.
- [ ] Pudło lay-upu przy dosuwającym się obrońcy pokazuje „PUDŁO / obrońca już dobiegał”, a trafienie „LAYUP MIMO OBROŃCY / +2”.
- [ ] Po kilku grach Marcin dochodzi zwykle do poziomu 6.

### Etap 7d · Money Ball widoczny i słyszalny (ok. 30 min)

Cel: gracz wie, że trwa Money Ball, zanim odda rzut, a trafienie brzmi jak stara kasa. Zrobić razem z poprawkami etapu 7, przed scaleniem. Powód: plakietka w HUD jest mała, a Money Ball pojawiał się bez dźwięku, więc łatwo go przeoczyć.

```text
ETAP 7d: Money Ball widoczny i słyszalny. Zasady i szansa Money Ballu (20% na posiadanie, losowane na starcie posiadania) zostają bez zmian.
1. Napis przy pierwszym Money Ballu w każdej grze: „MONEY BALL · punkty x2” (litera x, bo czcionka nie ma znaku ×) przez ok. 1,3 s od chwili, gdy piłka Money Ball pojawia się u gracza. Pozycję wybiera labelLayout według zasad z etapu 6 (co najmniej 2 px od postaci, piłki, OPEN, paska i HUD). Kolejne Money Balle w tej samej grze nie mają napisu, tylko plakietkę i dźwięk.
2. Dźwięk „ching” przy każdym pojawieniu się Money Ballu: sam dzwonek starej kasy. Gra, gdy piłka pojawia się u gracza (po przyciemnieniu przy zmianie pozycji). Jeśli posiadanie zaczyna się banerem poziomu, „ching” gra po jego zamknięciu.
3. Dźwięk „cha-ching” przy trafieniu Money Ballem zamiast obecnego MoneyBall: mechanizm kasy („cha”), a po 85 ms ten sam dzwonek, dłużej wybrzmiewający. Pudło Money Ballem nie ma osobnego dźwięku.
4. Silnik: dźwięk może się składać z kilku warstw ZzFX z przesunięciem w czasie. Warstwy miksują się raz, po odblokowaniu dźwięku, do jednego bufora (jak reszta dźwięków), więc taki dźwięk zajmuje jeden z 6 głosów. Parametry (losowość 0):
   ching, wszystkie warstwy od 0 ms:
   - klik [0.22,0,6000,0,0,0.012,4,1,0,0,0,0,0,0,0,0,0,1,0,0,3000]
   - ton 1 [0.41,0,2200,0.001,0,0.55,0,1,0,0,0,0,0,0,0,0,0,0.45,0.07,0,0]
   - ton 2 [0.34,0,2206,0.001,0,0.6,0,1,0,0,0,0,0,0,0,0,0,0.45,0.07,0,0]
   - alikwot [0.22,0,6072,0.001,0,0.25,0,1,0,0,0,0,0,0,0,0,0,0.4,0.04,0,0]
   - połysk [0.09,0,11880,0.001,0,0.08,0,1,0,0,0,0,0,0,0,0,0,0.4,0.02,0,0]
   cha-ching:
   - 0 ms grzechotka [0.55,0,900,0.002,0.03,0.05,4,1,0,0,0,0,0.011,0,0,0,0,1,0,0.85,1400]
   - 0 ms stuk [0.6,0,130,0.001,0.01,0.07,0,1,-2,0,0,0,0,0,0,0,0,1,0,0,0]
   - 85 ms klik [0.3,0,6000,0,0,0.012,4,1,0,0,0,0,0,0,0,0,0,1,0,0,3000]
   - 85 ms ton 1 [0.6,0,2200,0.001,0,0.7,0,1,0,0,0,0,0,0,0,0,0,0.45,0.08,0,0]
   - 85 ms ton 2 [0.5,0,2206,0.001,0,0.75,0,1,0,0,0,0,0,0,0,0,0,0.45,0.08,0,0]
   - 85 ms alikwot [0.32,0,6072,0.001,0,0.3,0,1,0,0,0,0,0,0,0,0,0,0.4,0.04,0,0]
   - 85 ms połysk [0.12,0,11880,0.001,0,0.1,0,1,0,0,0,0,0,0,0,0,0,0.4,0.02,0,0]
5. Napis wyniku w górnym pasie ma co najmniej 2 px odstępu od plakietki MONEY BALL. Dziś dwulinijkowy wynik (np. „ANKLE BREAKER! SWISH”) zaczyna się tuż pod plakietką, bez odstępu. labelLayout traktuje widoczną plakietkę jak przeszkodę.
6. Tablica ?sfx: dodaj „ching” i „cha-ching”. Testy: napis tylko przy pierwszym Money Ballu w grze; „ching” przy każdym Money Ballu, „cha-ching” tylko przy trafieniu; bufor z warstw ma długość najdłuższej warstwy razem z jej przesunięciem.
```

Gotowe, gdy:

- [ ] Przy pierwszym Money Ballu w grze widać napis „MONEY BALL · punkty x2” i słychać „ching”, a przy kolejnych tylko plakietkę i „ching”.
- [ ] Trafienie Money Ballem brzmi „cha-ching”, a pudło nie ma osobnego dźwięku.
- [ ] Napis Money Ball i napisy wyników nie dotykają plakietki ani innych napisów (co najmniej 2 px).
- [ ] Oba dźwięki są na tablicy ?sfx.

### Etap 8 · Ekran tytułowy z pokazem gry (ok. 60 min)

Cel: menu przyciąga jak automat w salonie gier. Za logo toczy się prawdziwa akcja, logo żyje, GRAJ pulsuje w rytm muzyki, a bandy świecą jak tablica LED. Etap 8b przerabia wybór zawodnika, a samouczek, udostępnianie i pauza przechodzą do etapu 8c.

```text
ETAP 8: ekran tytułowy z pokazem gry. Zasady z „Fundamenty od etapu 6” obowiązują dalej: tylko całkowite pozycje i całkowita skala, kolory z TEAM.paleta, odstępy co najmniej 2 px, przy postaciach tylko numer, imię i inicjał. Balans i logika zwykłej gry bez zmian.
1. Pokaz gry w tle, jak automat w salonie gier. Za logo toczy się prawdziwa gra: to samo boisko, postacie, lot piłki, drgająca siatka i trybuny co w grze.
   - Grają dwaj losowi zawodnicy z ROSTER, na poziomie 4–6 (obrońca, crossovery, ANKLE BREAKER, SWISH, bloki, wychylanie).
   - Decyzje podejmuje drzewo decyzji dobrego bota z balanceSim. Wydziel je do wspólnej funkcji, z której korzystają i symulacja, i pokaz. Przed każdą akcją pauza 300–600 ms, żeby dało się śledzić grę.
   - Pokaz nie kończy się: bez utraty żyć, banerów poziomów, zegara akcji i Money Balla. Bez HUD, przycisków akcji, napisów na boisku i trzęsienia ekranu. Boisko przyciemnione do ok. 45% jasności, żeby logo i GRAJ były czytelne.
   - Słychać tylko muzykę: bez dźwięków efektów i wibracji. Pokaz nie zapisuje rekordów ani statystyk.
   - Najprościej: GameScene w trybie pokazu (opcja sceny). Wejście daje bot, a HUD, przyciski, napisy, dźwięki efektów, wibracje i zapis wyłącza jedno miejsce w kodzie, bez rozsianych if-ów.
   - Pokaz startuje po wejściu do menu z nowym losowym ziarnem i znika bez śladu po wyjściu (scena zamknięta, nasłuchiwacze i timery usunięte). Ukryta karta = pauza pokazu.
   - Jeśli przez 2 s gra działa poniżej 45 klatek na sekundę, pokaz zatrzymuje się w miejscu (stop-klatka), a reszta menu działa dalej.
2. Żywe logo. U góry logo drużyny 64 × 64 px, pod nim napis TORNADO PUMPFAKE w pixel arcie.
   - Wejście: przy pierwszym wejściu do menu po uruchomieniu gry litery napisu spadają z góry po kolei co 50 ms i odbijają się raz (cała sekwencja najwyżej 1,2 s). Przy powrocie do menu z gry napis stoi od razu.
   - Błysk: co ok. 5 s po napisie przejeżdża ukośny jasny pasek (3 px), widoczny tylko na literach.
   - Smugi wiatru: 3–4 krótkie pikselowe łuki (biały i czerwony z palety, ok. 60% krycia) krążą po elipsie wokół logo, jeden obieg ok. 1,5 s, jak tornado. Nie zasłaniają środka logo.
   - Logo jest osobnym polem dotyku i jego dotknięcie nie uruchamia gry (etap 9 odblokowuje trenera 5 dotknięciami logo).
3. GRAJ w rytm muzyki. Pod napisem duży przycisk GRAJ, pod nim rekord urządzenia: „REKORD: #7 LEON K. · 87 PKT”, a bez zapisanych gier „ZAGRAJ PIERWSZY MECZ”.
   - Przycisk pulsuje na każde uderzenie (90 BPM): rozjaśnienie ramki i 1 px w górę na ok. 120 ms, bez skalowania, bo skalowanie psuje piksele.
   - Gdy muzyka gra, faza pulsu pochodzi z pozycji pętli muzyki (eksport z music.ts), więc puls trafia w stopę i werbel. Bez muzyki (wyciszona albo dźwięk jeszcze nie odblokowany) ten sam rytm idzie z własnego zegara.
   - Pierwsze dotknięcie w dowolnym miejscu odblokowuje dźwięk i włącza muzykę, ale nie wychodzi z menu. GRAJ albo Enter i spacja przechodzą do wyboru zawodnika.
   - Pod GRAJ zostaw miejsce na dwa mniejsze przyciski: JAK GRAĆ (etap 8c) i TRENER (etap 9).
4. Tablica LED na bandach. Czerwone bandy za linią końcową (y 30–40) wyglądają jak tablica świetlna: napis z kropek w osobnej czcionce 3 × 5 z polskimi literami (kropka = 1 px, jasny kolor z palety na ciemnoczerwonym tle) przesuwa się w lewo o ok. 20 px/s, co 1 px.
   - W menu, w pokazie: „TORNADO RZESZÓW · REKORD: #7 LEON K. 87 PKT · NAJWYŻSZY POZIOM: 9 · ROZEGRANE MECZE: 42”, z danych z zapisu. Bez zapisanych gier: sama nazwa drużyny.
   - W grze: „TORNADO RZESZÓW · BRONI #87 PETRO K.” z aktualnym obrońcą. Po SWISH, ANKLE BREAKER!, starcie Money Balla („MONEY BALL X2”) i REKORD POBITY! to słowo stoi na środku tablicy przez 1,5 s, potem przewijanie wraca.
   - Tablica kosza stoi przed tablicą LED, więc napis przesuwa się za nią. Tablica LED jest tłem: ciemniejsza od napisów na boisku i nie miga częściej niż 3 razy na sekundę.
   - Rysowanie: RenderTexture przerysowana tylko po przesunięciu o 1 px, bez nowych obiektów co klatkę.
5. Ograniczony ruch i bezpieczeństwo: przy prefers-reduced-motion litery stoją od razu, bez błysku i smug, a GRAJ pulsuje samym kolorem. Pokaz gra dalej, ale bez błysków. Żaden błysk na całym ekranie nie powtarza się częściej niż 3 razy na sekundę.
6. Testy: pokaz nie zapisuje rekordów ani statystyk i nie wysyła zdarzeń do dźwięków efektów; bot pokazu przy tym samym ziarnie gra tak samo; 10 wejść i wyjść z menu nie zwiększa liczby nasłuchiwaczy ani timerów; faza pulsu jako czysta funkcja z pozycji muzyki i tempa; tekst tablicy LED składa czysta funkcja z zapisu, a każdy znak tego tekstu ma glif w czcionce 3 × 5.
```

Gotowe, gdy:

- [ ] Za logo toczy się prawdziwa gra (crossovery, ANKLE BREAKER, SWISH, bloki), bez napisów i dźwięków efektów, a rekordy się nie zmieniają.
- [ ] Litery wpadają przy pierwszym wejściu, po napisie przejeżdża błysk, a wokół logo krążą smugi wiatru.
- [ ] GRAJ pulsuje dokładnie w rytm muzyki.
- [ ] Bandy pokazują przewijany napis: w menu z rekordem, w grze z obrońcą, a tablica kosza stoi przed nim.
- [ ] Menu działa płynnie na telefonie Marcina, a po wyjściu z menu pokaz znika bez śladu.

### Etap 8b · Wybór zawodnika jak w grach arcade (ok. 60 min)

Cel: wybór zawodnika wygląda jak ekran wyboru w bijatykach i NBA Jam: duży zawodnik na scenie, losowanie jak w automacie i ekran VS z prawdziwym pierwszym rywalem.

```text
ETAP 8b: wybór zawodnika jak w grach arcade. Zastępuje dawny punkt „dopracuj ekran wyboru zawodnika”. Zasady z „Fundamenty od etapu 6” obowiązują dalej: tylko całkowite pozycje i całkowita skala, kolory z TEAM.paleta, odstępy co najmniej 2 px, przy postaciach tylko numer, imię i inicjał. Balans bez zmian.
1. Układ ekranu 180 × 320 px, bez przewijania: u góry WYBIERZ ZAWODNIKA i ikony dźwięku, pod nimi scena zawodnika (ok. 110 px wysokości), niżej siatka kafelków z numerami (14 zawodników, np. 5 kolumn × 3 rzędy, kafelek co najmniej 32 × 22 px), na dole LOSUJ i GRAJ jak dziś.
2. Scena zawodnika: zaznaczony zawodnik w pełnej postaci w skali ×2, z cieniem, na kawałku parkietu w świetle reflektora (jaśniejszy owal). Kozłuje w pętli na istniejących klatkach kozłowania.
   - Tabliczka: numer i nazwa dużą czcionką („#7 LEON K.”), pod nią z zapisu „REKORD 87 PKT · POZ 6 · MECZE 12”, a bez gier „JESZCZE NIE GRAŁ”.
   - Zmiana zawodnika: stary wyjeżdża, nowy wjeżdża z boku, zgodnie z kierunkiem ruchu kursora, w ok. 160 ms (pozycje zaokrąglone do pikseli), z cichym klikiem.
3. Kafelki: na kafelku numer (i mały portret, jeśli się zmieści). Zaznaczony kafelek ma ramkę, która zmienia kolor między czerwienią a bielą w rytm muzyki, jak GRAJ w menu (te same funkcje fazy z src/logic/pulsePhase.ts). Ostatni wybór zostaje zapamiętany jak dziś. Klawiatura: strzałki przesuwają kursor, Enter to GRAJ.
4. LOSUJ jak jednoręki bandyta. Wynik losuje się od razu osobnym generatorem kosmetycznym (nie planRng ani actionRng). Podświetlenie skacze po kafelkach w przypadkowej kolejności, bez tego samego kafelka dwa razy pod rząd, coraz wolniej: od 50 ms do ok. 300 ms między skokami, razem ok. 1,8 s, każdy skok z cichym tyknięciem. Na końcu staje na wylosowanym, kafelek krótko błyska, a scena pokazuje zawodnika. Dotknięcie w trakcie kończy losowanie od razu.
5. Potwierdzenie po GRAJ: zawodnik na scenie robi pump fake (unosi piłkę jak do rzutu i opuszcza, ok. 600 ms, na istniejących klatkach zwodu i rzutu). Scena błyska raz na biało (60 ms), tabliczka pokazuje „#7 LEON K.!” i słychać ciszej okrzyk trybun (ankleCrowd). Potem ekran VS.
6. Ekran VS, ok. 2,2 s, dotknięcie po 0,5 s pomija resztę.
   - Tło przecięte ukośnie na dwie połowy w barwach strojów: atak w czerni z czerwonymi paskami, obrona w bieli z czerwonymi paskami.
   - Twój zawodnik w skali ×2 wjeżdża z lewej, pierwszy obrońca z prawej, pod nimi numery i nazwy.
   - „VS” spada na środek z trzęsieniem ekranu (2 px, 150 ms), jednym błyskiem i dźwiękiem bloku.
   - Pod obrońcą mały podpis „PIERWSZY OBROŃCA”, a jeśli zapis rywalizacji ma dane, bilans: „TWOJE PKT NA NIM: 42 · BLOKI: 3”.
   - Etap 9 pokaże na tym ekranie trenera, więc zrób go tak, żeby rywalem mogła być dowolna postać.
7. Pierwszy obrońca z ekranu VS to ten sam, który wychodzi na poziomie 2. Ziarno gry losuje się przed ekranem VS (albo pochodzi z ?seed= lub ?kod=) i przechodzi do sceny gry, a GameScene nie losuje go drugi raz (od etapu 8 GameScene przyjmuje seed w danych startu).
8. Ograniczony ruch: przy prefers-reduced-motion zawodnicy stoją od razu, bez wjazdów, trzęsienia i błysków, LOSUJ wybiera od razu, a ramka nie zmienia koloru. Każdą animację na tym ekranie można przerwać dotknięciem.
9. Testy: LOSUJ kończy na wylosowanym zawodniku i nie zużywa planRng; obrońca z ekranu VS jest obrońcą poziomu 2 w grze przy tym samym ziarnie, także dla ?seed=; układ ekranu mieści się w 180 × 320 px z odstępami co najmniej 2 px (test układu jak dla HUD).
10. Tablica LED (poprawka z etapu 8): znak # ma 5 px szerokości (.#.#. / ##### / .#.#. / ##### / .#.#.), bo w 3 px wygląda jak H i „BRONI #28 JAKUB B.” czyta się jak „BRONI H28”. Test: # różni się od H, a hasła z LED_FLASH dalej mieszczą się po obu stronach kosza.
```

Gotowe, gdy:

- [ ] Duży zawodnik kozłuje na scenie, a przy zmianie nowy wjeżdża z boku razem z rekordem i najlepszym poziomem.
- [ ] LOSUJ zwalnia jak automat i staje na wylosowanym zawodniku.
- [ ] Po GRAJ zawodnik robi pump fake, potem pojawia się ekran VS z tym obrońcą, który naprawdę wychodzi na poziomie 2.
- [ ] Ekran VS da się pominąć dotknięciem, a cały ekran wyboru mieści się bez przewijania i bez nakładania się.
- [ ] Na tablicy LED w grze „BRONI #28” czyta się ze znakiem #, a nie jak „H28”.

### Etap 8c · Samouczek, udostępnianie i pauza (ok. 45 min)

Cel: nowa osoba wie, co robić, a dobry wynik łatwo wysłać na grupę drużyny.

```text
ETAP 8c: samouczek, udostępnianie, pauza i powrót do menu. Zasady z „Fundamenty od etapu 6” obowiązują dalej. Opis odpowiada wersji po dwóch rundach dopracowania.
1. Samouczek „Jak grać”, 3 plansze w jednym stylu: nieprzezroczysta karta na cały ekran, ramka 1 px w czerwieni, POMIŃ w lewym górnym rogu, u dołu kropki stron i podpowiedź („DOTKNIJ, ABY PRZEJŚĆ DALEJ”, na ostatniej planszy „DOTKNIJ, ABY ZAGRAĆ” w grze albo „DOTKNIJ, ABY ZAMKNĄĆ” z menu).
   - „CEL GRY”: „Ogrywaj obrońcę i trafiaj do kosza.”, „Co 3 kosze nowy poziom i lepszy obrońca.”, „Pudło, blok, strata albo koniec czasu zabierają serce. Masz 4.” z 4 sercami jak w HUD, „Poziom 1 to rozgrzewka bez obrońcy.”
   - „PRZYCISKI”: miniatury przycisków jak w grze i polecenia: CROSS „Zmień stronę. Obrońca musi gonić.”, DRIVE „Wejdź pod kosz, gdy droga wolna.”, FAKE „Udaj rzut. Obrońca może wyskoczyć.”, SHOOT „Trzymaj i puść w zielonym.” Pod spodem „Najpierw ogrywasz, potem rzucasz.”
   - „KIEDY RZUCAĆ”: prawdziwe elementy gry obok tekstu: znacznik OPEN „Świeci OPEN? Obrońca nie zablokuje.”, mały pasek rzutu „Puść SHOOT, gdy pasek jest w zielonym polu.”, piłka Money Ball „Biało-czerwona piłka to MONEY BALL: punkty x2.”, obrońca w ruchu „Obrońca biegnie? Rzucaj, nie wchodź.” (w biegu obrońcy rzut jest otwarty, a wejście trafia rzadziej)
   - Pierwsza gra (brak tpf.v1.samouczek) zaczyna się od plansz, z zatrzymanym zegarem. Potem otwiera je JAK GRAĆ w menu i w pauzie.
   - Każdy punkt najwyżej 2 linie: podział na granicy zdań albo na możliwie równe połowy, nigdy jedno słowo w linii, tylko znaki z czcionki gry.
2. Na ekranie GAME_OVER przycisk UDOSTĘPNIJ: Web Share API z tekstem „#7 LEON K.: 87 pkt (poziom 6) w Tornado Pumpfake! Pobij mnie: [adres strony]”. Adres zawiera ?seed= z tej gry, więc kolega gra z tym samym układem obrońców i MONEY BALLi. Bez Web Share tekst kopiuje się do schowka.
3. Pauza:
   - Ikona pauzy w pierwszym wierszu HUD, między POZ a zegarem, oraz klawisze P i Escape. Pauza włącza się też sama, gdy karta przestaje być widoczna. W pokazie w menu pauzy nie ma.
   - Pauza wstrzymuje całą scenę gry (logika, zegar akcji, animacje, także lot piłki), a po wznowieniu wszystko rusza z tego samego miejsca.
   - Przyciemnienie ok. 75% na całym ekranie, napisy z boiska schowane. Na planszy: PAUZA, linia stanu „POZIOM 3 · 42 PKT”, czerwony GRAJ DALEJ, JAK GRAĆ i ikony dźwięku. Na dole, poniżej boiska, ZAKOŃCZ GRĘ: pierwsze dotknięcie zmienia go na „NA PEWNO? DOTKNIJ PONOWNIE”, a przycisk ma co najmniej 10 px odstępu od krawędzi ekranu, drugie prowadzi do ekranu końca gry z zapisem wyniku. Muzyka ściszona do ok. 50%.
4. Ekran końca gry: tabelka w dwóch kolumnach (POZIOM, SKUTECZNOŚĆ, NAJDŁUŻSZA SERIA, REKORD ZAWODNIKA, REKORD URZĄDZENIA), pod nią data po polsku i kod gry. Przyciski: UDOSTĘPNIJ na całą szerokość, rząd ZAWODNIK · MENU, na dole duży czerwony ZAGRAJ JESZCZE RAZ. MENU wraca do ekranu tytułowego z pokazem gry, a napis TORNADO PUMPFAKE stoi od razu.
5. Testy: pierwsza gra zaczyna się od samouczka, druga nie; każda linia plansz w całości (nie tylko pojedyncze słowa, także zdanie pod przyciskami) mieści się w marginesie 8 px, a złożone linie dają dokładnie tekst źródłowy, więc zawijanie nigdy nie gubi słów; nie ma pojedynczych słów w linii; każdy znak tekstów samouczka, pauzy i ekranu końca gry ma glif; napisy przycisków nakładek mieszczą się w ramkach z marginesem co najmniej 4 px; zegar akcji nie biegnie w pauzie.
```

Gotowe, gdy:

- [ ] Osoba, która nie słyszała o grze, po samouczku gra bez dopytywania.
- [ ] UDOSTĘPNIJ otwiera systemowe menu na telefonie, a na komputerze kopiuje tekst.
- [ ] Pauza z ikony, klawisza P albo Escape i po schowaniu karty zatrzymuje grę w miejscu, a GRAJ DALEJ wznawia ją bez zmian.
- [ ] Przycisk MENU na ekranie końca gry wraca do ekranu tytułowego z pokazem.
- [ ] JAK GRAĆ w menu pokazuje obie plansze samouczka nad pokazem gry.

### Etap 8d · Karta VS przy każdym nowym obrońcy (ok. 40 min)

Cel: VS pojawia się wtedy, gdy obrońca naprawdę wchodzi do gry, i przy każdej jego zmianie. Ekran VS przed meczem mylił: zapowiadał rywala, a poziom 1 gra się bez obrońcy.

```text
ETAP 8d: karta VS przy każdym nowym obrońcy. Zastępuje ekran VS przed meczem z etapu 8b. Zasady z „Fundamenty od etapu 6” obowiązują dalej.
1. Po potwierdzeniu wyboru (pump fake i tabliczka) gra startuje od razu, bez ekranu VS. Ziarno dalej losuje się w wyborze zawodnika i przechodzi do gry.
2. Baner awansu na poziom 2 i wyżej staje się kartą VS w fazie baneru (zegar stoi, dalej po tapnięciu, jak dziś).
   - Karta zajmuje pole boiska (y 20–200), HUD zostaje widoczny, a przyciski akcji pod kartą są nieaktywne.
   - U góry POZIOM N. Po lewej twój zawodnik, po prawej obrońca tego poziomu, obaj w skali ×2 i z wjazdem z boków (ok. 280 ms). „VS” spada na środek z trzęsieniem 2 px i dźwiękiem bloku, ok. 0,3 s po fanfarze poziomu.
   - Nazwy na ciemnych tabliczkach, jak na dzisiejszym ekranie VS. Pod spodem napis o nowości poziomu z tabeli banerów, jeśli jest, na własnej ciemnej tabliczce (najwyżej 2 linie, łamane jak w samouczku: bez pojedynczego słowa w linii). Każdy tekst na karcie stoi na tabliczce, bo na paskach tła goły tekst jest nieczytelny.
   - Układ od góry: POZIOM N, zawodnicy z VS między nimi, tabliczki nazw, podpis pod obrońcą, bilans rywalizacji wyśrodkowany, nowość poziomu. Elementy nie nachodzą na siebie przy żadnym połączeniu (z nowością albo bez, z bilansem albo bez) i trzymają się pola y 20–200.
   - Podpowiedź „DOTKNIJ, ABY GRAĆ” pulsuje na ciemnej tabliczce na środku pasa przycisków (tabliczka przykrywa szczelinę między rzędami, więc napis nie wchodzi na krawędzie przycisków), a pas na czas karty jest przyciemniony, bo przyciski są wtedy nieaktywne.
   - VS spada spod tytułu POZIOM N: przez całą animację nie chowa się za tytułem i nigdy nie zasłania HUD.
3. Podpis pod obrońcą: na poziomie 2 PIERWSZY OBROŃCA, od poziomu 3 NOWY OBROŃCA. Do tego bilans z zapisu rywalizacji, jeśli są dane („TWOJE PKT NA NIM: 42 · BLOKI: 3”).
4. Tapnięcie w trakcie animacji (ok. 0,5 s) tylko ją kończy. Dopiero kolejne zamyka kartę, z cichym klikiem i restartem posiadania jak dziś.
5. Kartę rysuje jeden komponent (np. src/ui/vsCard.ts) w środku GameScene, bez osobnej sceny. Ten sam komponent pokaże w etapie 9 wejście trenera. VsScene usuń, jeśli nic już z niej nie korzysta.
6. Ograniczony ruch: karta bez wjazdów, trzęsienia i błysku, stoi, aż gracz dotknie ekranu.
7. Pokaz w menu nie pokazuje kart VS (jak dziś nie pokazuje banerów). Start od poziomu N w trybie debug pokazuje kartę z obrońcą poziomu N.
8. Testy: karta pokazuje obrońcę z snapshot().opponent po awansie; poziom 1 nie ma karty; podpis PIERWSZY albo NOWY OBROŃCA zależnie od poziomu; układ karty liczony z prawdziwą wysokością zawiniętej nowości mieści się w polu boiska, a każde dwa elementy mają odstęp co najmniej 2 px, dla poziomów 2–12, z bilansem i bez, z najdłuższymi nazwami zawodników.
```

Gotowe, gdy:

- [ ] Po wyborze zawodnika gra startuje od razu na poziomie 1, bez ekranu VS.
- [ ] Każdy awans od poziomu 2 pokazuje kartę VS z obrońcą, który naprawdę wychodzi na boisko, z podpisem PIERWSZY albo NOWY OBROŃCA.
- [ ] Karta pokazuje nowość poziomu i zamyka się tapnięciem jak dawny baner. Przy ograniczonym ruchu stoi bez animacji, aż gracz dotknie ekranu.

### Etap 8e · Górny pasek: czytelny i efektowny (ok. 45 min)

Cel: górny pasek wygląda jak tablica wyników. Liczby od razu rzucają się w oczy, serca stoją na środku i reagują na utratę i odzyskanie życia, a ikony dźwięku są czytelne i każda steruje jedną rzeczą. Powód: wszystkie napisy miały tę samą grubość i kolor, serca były małe i przyklejone do POZ, a ikona głośnika z okręgów wyglądała jak tarcza.

```text
ETAP 8e: górny pasek w grze i w menu. Zasady z „Fundamenty od etapu 6” obowiązują dalej. Współrzędne w pikselach gry.
1. Pogrubiona czcionka: druga wersja czcionki generowana z tych samych glifów (każdy piksel glifu plus piksel na prawo, więc glif jest szerszy o 1 px), np. pixelText(..., { bold: true }). Używają jej liczby w HUD i w pasku menu.
2. Hierarchia: etykiety PKT, SERIA, POZ i REKORD w kolorze przygaszonym (TEXT_PAIRS.hudMuted), wartości białe i pogrubione, 2 px za etykietą. Zegar akcji pogrubiony, przez ostatnie 3 s czerwony jak dziś.
3. Układ HUD (pas y 0–19):
   - wiersz 1 (glify y 3–9): PKT i punkty od x 2, serca na środku (x 90), ikona pauzy (ok. x 141), zegar dosunięty do x 178;
   - wiersz 2 (glify y 12–18): SERIA i liczba od x 2; gdy działa mnożnik, 2 px za liczbą złote „x2” albo „x3” zwykłej grubości (TEAM.gra.strefaZolta); plakietka MONEY BALL na środku jak dziś; POZ i poziom dosunięte do x 178;
   - pod paskiem linia 1 px w czerwieni drużyny (y 20, cała szerokość);
   - numery „#7 · #28” znikają z HUD. Na planszy pauzy pod linią stanu dochodzi „OBROŃCA: #28 JAKUB B.”, a na poziomie 1 „BEZ OBROŃCY”;
   - pole dotyku pauzy zostaje co najmniej 24 × 20 px.
4. Serca:
   - rysunek 7 × 6 px: piksel błysku (biały, lewa góra), ciemniejsza czerwień (TEAM.paleta.czerwony.cien) na dole po prawej, cień 1 px w kolorze obrysu przesunięty o 1 px w prawo i w dół;
   - krok 9 px, więc 4 serca zajmują 34 px wyśrodkowane na x 90, na y 1–6;
   - stoją w ciemnej kapsule (TEAM.kolory.glowny, ścięte rogi, 3 px marginesu z boków, y 0–8), więc nad plakietką MONEY BALL zostają 2 px odstępu;
   - stracone serce zostaje jako ciemne gniazdo w kształcie serca (TEAM.paleta.czarny.swiatlo) zamiast obrysu.
5. Animacje. Przy ograniczonym ruchu wszystkie są wyłączone, a zmiana jest natychmiastowa:
   - utrata życia: serce miga jak dziś, potem pęka na dwie połówki, które w ok. 300 ms rozsuwają się o 2 px, opadają o 3 px i znikają; zostaje gniazdo;
   - odzyskane życie (+1 ŻYCIE): serce wskakuje do gniazda ze skalą 1,3 → 1 w ok. 200 ms i białym błyskiem;
   - przy 1 życiu ostatnie serce bije: co ok. 0,9 s dwa krótkie uderzenia (skala 1 → 1,2 → 1);
   - punkty przy wzroście świecą na złoto przez ok. 150 ms, potem wracają do bieli; licznik nabija jak dziś.
   Żadna animacja nie wychodzi poza pas y 0–19 ani nie przesuwa innych elementów HUD.
6. Ikony dźwięku (menu, wybór zawodnika, koniec gry, plansza pauzy):
   - rysowane piksel po pikselu jak serca, z arkusza pikseli zamiast kształtów Graphics: głośnik 11 × 9 z dwiema falami w kształcie pionowych łuków „)”, nie rombów, nuta 8 × 10 w obecnym kształcie (laska, chorągiewka, główka);
   - wyłączona ikona jest szara, a w miejscu fal (przy nucie w prawym dolnym rogu, z co najmniej 1 px odstępu od główki) stoi czerwone „x” 3 × 3 (TEAM.paleta.czerwony.swiatlo);
   - przełączniki są niezależne: głośnik wycisza efekty i wibracje, nuta tylko muzykę. To zastępuje zasadę z etapów 7 i 7b, w których głośnik wyciszał wszystko. Klawisze M (efekty) i N (muzyka) bez zmian, stany dalej w tpf.v1.dzwiek i tpf.v1.muzyka;
   - jednorazowa migracja: kto miał wyłączony głośnik, ma po aktualizacji wyłączoną także muzykę;
   - na planszy pauzy ikony stoją jedna pod drugą w prawym górnym rogu, każda z podpisem MUZYKA albo EFEKTY po lewej stronie, na nieprzezroczystym ciemnym tle, żeby przyciemniony HUD nie prześwitywał.
7. Pasek menu: po lewej „REKORD” i najlepszy wynik na tym urządzeniu (pogrubiony), tylko gdy jakikolwiek wynik jest zapisany. Ikony po prawej jak dziś.
8. Testy:
   - układ HUD: żadne dwa elementy nie mają mniej niż 2 px odstępu przy 1–4 sercach, z MONEY BALL i bez, z najdłuższymi wartościami (PKT 9999, SERIA 99 x3, POZ 99, zegar 8.0);
   - serca wyśrodkowane na x 90 (±1 px), a w szczycie każdej animacji wszystko zostaje w pasie y 0–19;
   - pogrubiony glif jest o 1 px szerszy i zawiera wszystkie piksele zwykłego, a pogrubiony napis rysuje się w skali 1 (dane pogrubionej czcionki mają ten sam rozmiar bazowy co zwykłej);
   - głośnik nie wycisza muzyki, nuta nie wycisza efektów, a migracja wyłącza muzykę, gdy głośnik był wyłączony;
   - przy ograniczonym ruchu serca zmieniają się bez animacji.
```

Gotowe, gdy:

- [ ] Liczby w HUD są pogrubione i odcinają się od szarych etykiet, a serca stoją na środku w kapsule.
- [ ] Utrata i odzyskanie życia są animowane, a ostatnie serce bije.
- [ ] Ikony efektów i muzyki są czytelne, działają niezależnie i zapamiętują stan po odświeżeniu.
- [ ] W HUD nie ma numerów zawodników, a plansza pauzy pokazuje obrońcę.

### Etap 8f · Tytuł, kafelki i przyciski z głębią (ok. 45 min)

Cel: trzy najczęściej oglądane elementy wyglądają jak z automatu arcade, a przyciski akcji reagują na każde dotknięcie. Powód: tytuł był cienki, a jego błysk ledwo widoczny, kafelki i przyciski były płaskie, a przyciski akcji w ogóle nie pokazywały wciśnięcia i miały ułamkowe wymiary (77,28 × 49,68 px), przez co ramki mogły rysować się nierówno.

```text
ETAP 8f: tytuł w menu, kafelki wyboru zawodnika i przyciski akcji. Zasady z „Fundamenty od etapu 6” obowiązują dalej, w tym „Napisy zawsze w skali całkowitej”. Współrzędne w pikselach gry, kolory tylko z team.ts.
1. Tytuł TORNADO PUMPFAKE w menu:
   - litery z pogrubionej czcionki w skali 2, przygotowane przy starcie gry jako obrazki (np. generowany arkusz, jak czcionka) i wyświetlane w skali 1;
   - lico w trzech odcieniach według wierszy glifu przed skalowaniem: wiersze 0–4 TEAM.paleta.bialy.swiatlo, 5–6 bialy.baza, 7–8 bialy.cien;
   - czerwone wytłoczenie 2 px w dół (TEAM.paleta.czerwony.cien) i obrys 1 px wokół lica i wytłoczenia (TEAM.paleta.czarny.obrys);
   - odstęp między liniami większy o 3 px; tytuł mieści się w szerokości ekranu z marginesem co najmniej 4 px i nie nachodzi na GRAJ; spadanie liter jak dziś;
   - błysk co 3,5 s zamiast 5 s: litery po kolei od lewej, ok. 70 ms na literę, druga linia z opóźnieniem jak dziś; bieżąca litera ma złote lico (TEAM.gra.strefaZolta), jej sąsiadki czysto białe (bialy.swiatlo); po przejściu przy prawym górnym rogu ostatniej litery drugiej linii mruga gwiazdka 5 × 5 (krzyżyk z jaśniejszym środkiem, 2 klatki, ok. 250 ms);
   - ograniczony ruch: bez błysku i gwiazdki.
2. Kafelki numerów w wyborze zawodnika:
   - kafelek: obrys 1 px (czarny.obrys), lico TEAM.kolory.glowny, jasna linia 1 px u góry (czarny.swiatlo), 2 px ciemniejszego dołu (TEAM.kolory.ciemny), cień 1 px w prawo i w dół;
   - numer z cieniem 1 px w prawo i w dół (czarny.obrys), wyśrodkowany na licu bez dolnej głębokości;
   - wybrany kafelek: lico czerwony.cien, ramka 2 px w czerwieni drużyny, jasna linia 1 px w czerwony.swiatlo u góry, uniesiony o 1 px z cieniem 2 px, numer bialy.swiatlo;
   - co ok. 2,5 s po licu wybranego kafelka przebiega ukośny błysk szerokości 2 px (bialy.swiatlo, przezroczystość ok. 60%), przycięty do lica, ok. 300 ms; nie przy ograniczonym ruchu i nie w trakcie LOSUJ;
   - zmiana wyboru (strzałki, dotyk, LOSUJ) przenosi uniesienie, bez skalowania.
3. Przyciski akcji:
   - wymiary i pozycje w całych pikselach: FAKE, DRIVE i CROSS 77 × 50, SHOOT 84 × 57, środki jak dziś, zaokrąglone;
   - wygląd klawisza: obrys 1 px (czarny.obrys), lico jak dziś (TEAM.kolory.glowny, przy SHOOT czerwień drużyny), jasna linia 1 px u góry (czarny.swiatlo, przy SHOOT czerwony.swiatlo), 3 px głębokości u dołu (TEAM.kolory.ciemny, przy SHOOT czerwony.cien); ikona i napis z cieniem 1 px w prawo i w dół, wyśrodkowane na licu bez głębokości;
   - stan wciśnięcia: lico z ikoną i napisem zjeżdża 2 px w dół, głębokość zostaje 1 px, jasna linia znika, a lico ciemnieje o ok. 18%; FAKE, CROSS i DRIVE wracają po ok. 100 ms od dotknięcia, SHOOT zostaje wciśnięty, dopóki trwa ładowanie rzutu; to samo przy klawiszach; obszar dotyku się nie zmienia; ograniczony ruch nie wyłącza wciśnięcia, bo to informacja, a nie ozdoba;
   - gdy na boisku świeci znacznik OPEN, ramka SHOOT pulsuje: 1 px w bialy.swiatlo, przezroczystość 0,3 ↔ 1 co ok. 600 ms, gaśnie razem z OPEN; przy ograniczonym ruchu ramka świeci bez pulsowania.
4. Testy:
   - wymiary i pozycje przycisków są całkowite, a przyciski mieszczą się w pasie y 200–320 z odstępami co najmniej 2 px;
   - tytuł z obrysem i wytłoczeniem mieści się w szerokości 180 − 2 × 4 px, a linie nie nachodzą na siebie ani na GRAJ;
   - kafelki z cieniem i uniesieniem nie nachodzą na siebie (odstęp co najmniej 1 px) ani na przyciski LOSUJ i GRAJ;
   - po dotknięciu FAKE przycisk jest wciśnięty i wraca po ok. 100 ms; SHOOT jest wciśnięty przez całe ładowanie;
   - ramka SHOOT świeci wtedy i tylko wtedy, gdy świeci OPEN.
```

Gotowe, gdy:

- [ ] Tytuł jest pogrubiony, ma czerwone wytłoczenie i wyraźny złoty błysk co 3,5 s.
- [ ] Kafelki i przyciski wyglądają na wypukłe, a wybrany kafelek wyraźnie się wyróżnia.
- [ ] Każde dotknięcie przycisku akcji widać jako wciśnięcie, a ramka SHOOT świeci, gdy na boisku jest OPEN.

### Etap 8g · Wygląd postaci (ok. 45 min)

Cel: zawodnicy wyglądają jak koszykarze z detalem, a nie jak płaskie figurki, w grze i na ekranie wyboru. Rozmiar, pozy, animacje i piłka w dłoni zostają bez zmian. Powód: każdy materiał miał jeden kolor bez cienia, głowa stała wprost na koszulce, buty zlewały się z obrysem, spodenki miały 2 px, czerwone pasy koszulki były niesymetryczne (2 px z lewej, 1 px z prawej), a wszyscy mieli tę samą fryzurę.

```text
ETAP 8g: wygląd postaci (src/gfx/actors.ts, src/gfx/palette.ts, src/data/team.ts, src/data/roster.ts). Zasady z „Fundamenty od etapu 6” obowiązują dalej. Szerokość 16 px, wysokości 22/24/26, pozy, klatki, czasy animacji i ballInHand bez zmian. Kolory tylko z team.ts. Współrzędne jak w drawPose: hy = góra głowy, ty = góra koszulki, sy = góra spodenek, tx = lewa krawędź koszulki.
1. Paleta w team.ts:
   - TEAM.paleta.skoraCien = ['#E0AC85', '#B97A55', '#7A4A32', '#5A3524'] (cień dla każdego odcienia skóry, czyli sąsiedni ciemniejszy ton);
   - TEAM.paleta.wlosyPolysk = ['#2E2A27', '#5A3A22', '#8A5A34', '#F0D08A', '#C8703F'] (połysk dla każdego koloru włosów);
   - nowe znaczniki w actorPalette: cień skóry, połysk włosów, lamówka, lampas spodenek, pasek w talii, skarpetki, podeszwa, akcent buta, opaska. Pasek w talii: przy stroju domowym stroje.domowy.swiatlo, przy drugim stroje.drugi.cien. Skarpetki, podeszwa i opaska: bialy.baza. Lamówka, lampas i akcent buta: czerwony.baza. Wierzch buta: czarny.baza.
2. Światło z lewej: prawa strona twarzy (kolumna x 10, wiersze hy+2…hy+4), prawa ręka, prawe kolumny nóg i prawy bark w cieniu skóry; lewe w zwykłym kolorze skóry. U leworęcznych odbicie lustrzane może przenieść cień na lewą stronę, to dopuszczalne. Numer jest zawsze nanoszony po odbiciu, więc czyta się normalnie (dotyczy leworęcznych i drugiej ręki na ekranie wyboru).
3. Głowa: uszy po 1 px w wierszu oczu (x 4 skóra, x 11 cień skóry); szyja 2 px (x 7–8) w wierszu hy+5 w cieniu skóry; oczy jak dziś.
4. Fryzury: nowe pole wyglądu w składzie, fryzura: 'krotkie' | 'jez' | 'krecone' | 'opaska', domyślnie 'krotkie' (appearanceOf). Wygląd konkretnych zawodników (skóra, włosy, wzrost, fryzura) ustawia właściciel w roster.ts, a nie agent:
   - krotkie: jak dziś (2 wiersze włosów i piksele przy skroniach), połysk w (6, hy) i (7, hy);
   - jez: 1 wiersz włosów, piksele włosów w (5, hy+1) i (10, hy+1), połysk w (7, hy);
   - krecone: zaokrąglona masa włosów, wiersz hy−1 od x 6 do 9, wiersze hy i hy+1 od x 4 do 11, połysk rozrzucony w (6, hy−1), (5, hy), (9, hy), (7, hy+1) i (11, hy+1); bez przerw w górnym wierszu, żeby nie wyglądało jak korona;
   - opaska: 1 wiersz włosów z połyskiem w (6, hy), w wierszu hy+1 biała opaska od x 4 do 11 z czerwonym środkiem (x 7–8).
   Każda klatka ma nad najwyższym pikselem głowy co najmniej 1 pusty wiersz, więc obrys nad włosami nigdy nie jest ucięty (np. jeden dodatkowy pusty wiersz na górze siatki; stopy zostają w tym samym miejscu).
5. Koszulka (bez rękawów):
   - górne rogi koszulki to odsłonięte barki (lewy skóra, prawy cień skóry);
   - czerwona lamówka dekoltu w wierszu ty od tx+3 do tx+6, a w niej wycięcie na szyję tx+4…tx+5 w cieniu skóry;
   - symetryczne czerwone pasy po bokach, po 2 px (tx, tx+1 i tx+8, tx+9), przez całą wysokość koszulki; zastępują dzisiejsze paski co 4 px i boczne lampasy; pole numeru ma pierwszeństwo, gdy szeroki numer zasłania wewnętrzną kolumnę pasa;
   - biały strój: cień (stroje.drugi.cien) w kolumnie tx+7 od wiersza ty+1 i w dolnym wierszu koszulki od tx+2 do tx+7, także na tle pola numeru (cyfry bez zmian), żeby cień był widoczny przy każdym numerze.
6. Spodenki: 3 wiersze zamiast 2. Górny wiersz to pasek w talii, czerwony lampas w x 4 i x 11 przez wszystkie wiersze, w dolnym wierszu przerwa 2 px między nogawkami (x 7–8 przezroczyste). Nogi są przez to o 1 px krótsze.
7. Nogi i buty: lewa kolumna nogi w skórze, prawa w cieniu skóry. Nad butem 1 wiersz białej skarpetki. But: wiersz wierzchu (czarny.baza) z czerwonym akcentem na zewnętrznym pikselu, pod nim biała podeszwa. W pozach w powietrzu skarpetka i wierzch buta z akcentem, bez podeszwy.
8. Ręce: lewa ręka w skórze, prawa w cieniu skóry. Atakujący ma 1 px białej opaski na nadgarstku ręki rzucającej, w każdej klatce w tym samym miejscu ręki (np. kozioł: x 13, wiersz ty+4; rzut: x 12, wiersz ty−5).
9. Funkcje pomocnicze, które szukają skóry (maxSkinRunAboveHead, handColumnsAboveHead i podobne), traktują cień skóry jak skórę.
10. Testy:
   - każda klatka ma 16 px szerokości i tę samą wysokość co dziś, a ballInHand i istniejące testy dłoni przy piłce przechodzą bez zmian;
   - pasy boczne są symetryczne, gdy pole numeru ich nie zasłania;
   - każdy kolor z actorPalette jest w team.ts (worldColors uzupełnione o nowe odcienie);
   - w każdej stojącej klatce dolny wiersz butów to podeszwa, a nad wierzchem buta jest skarpetka;
   - każda fryzura mieści się w siatce przy wysokościach 22, 24 i 26;
   - appearanceOf zwraca 'krotkie', gdy zawodnik nie ma ustawionej fryzury.
```

Gotowe, gdy:

- [ ] Postacie mają cień z lewej, szyję, koszulkę bez rękawów z lamówką i symetrycznymi pasami, wyższe spodenki, skarpetki i buty z białą podeszwą.
- [ ] Zawodnicy różnią się fryzurą, a nowe pole „fryzura” w składzie działa jak kolor włosów i wzrost.
- [ ] Animacje, piłka w dłoni i ekran wyboru działają jak przed zmianą.

### Etap 8h · Animacje postaci (ok. 60 min)

Cel: postacie żyją. Na ekranie wyboru zawodnik naprawdę kozłuje, a w grze piłka odbija się od parkietu, zawodnicy mrugają, spod butów leci kurz, nad przewróconym obrońcą krążą gwiazdki, a wejście pod kosz zostawia smugę. Powód: na ekranie wyboru piłka była przyklejona do dłoni, a postać tylko uginała kolana, w grze piłka skakała między dwiema pozycjami przy dłoni i nie dotykała parkietu, a jedyny kurz (po upadku obrońcy) był ciemny na ciemnym parkiecie.

```text
ETAP 8h: animacje postaci. Zasady z „Fundamenty od etapu 6” obowiązują dalej, w tym „Napisy zawsze w skali całkowitej”. Wszystko w całych pikselach, bez skalowania sprite'ów. Kolory tylko z team.ts. Ograniczony ruch wyłącza efekty z punktów 2–7, chyba że punkt mówi inaczej.
1. Wspólny ruch kozłowania jako czysta funkcja (np. src/logic/dribbleMotion.ts): dla czasu i długości cyklu zwraca pozycję piłki względem stóp, klatkę zawodnika i znacznik kontaktu z parkietem:
   - na górze piłka przy dłoni (x ±6, y −13), na dole środek piłki 3 px nad parkietem (x ±6, y −3);
   - spadanie przez 45% cyklu z przyspieszeniem, odbicie przez 55% ze zwalnianiem;
   - klatka dribbleB, gdy piłka jest wyżej niż y −9, w przeciwnym razie dribbleA;
   - kontakt z parkietem raz na cykl; pozycje zaokrąglone do pikseli.
2. Ekran wyboru zawodnika:
   - zawodnik w skali 3 zamiast 2 (stopy na y 102, najwyższy mieści się w scenie y 20–104) kozłuje tą funkcją, cykl ok. 500 ms: piłka od dłoni do parkietu i z powrotem, pod piłką cień na parkiecie, ciemniejszy, gdy piłka jest nisko (przezroczystością, bez skalowania);
   - co 4 kozłowania crossover: piłka przechodzi przez parkiet między stopami do drugiej ręki (klatki crossA i crossB), 2 kozłowania drugą ręką (klatki dribbleA/B odbite lustrzanie z numerem naniesionym po odbiciu, nie przez setFlipX), crossover z powrotem; leworęczni zaczynają lewą ręką;
   - uginanie kolan zostaje tylko jako zmiana klatek A/B w rytmie kozła, bez osobnego bujania;
   - bez dźwięku; przy przesuwaniu do innego zawodnika kozłowanie trwa; potwierdzenie wyboru (pompka) jak dziś;
   - ograniczony ruch: piłka w dłoni bez kozłowania, jak dziś.
3. W grze i w pokazie w menu: kozłowanie w miejscu tą samą funkcją, w obecnym tempie (cykl ok. 333 ms); stuknięcie piłki gra w chwili kontaktu z parkietem; gdy zaczyna się akcja (zwód, crossover, wejście, rzut), piłka przechodzi do pozycji tej akcji jak dziś. Ograniczony ruch: kozłowanie zostaje, bo to informacja o stanie gry.
4. Mrugnięcie: atakujący i obrońca w grze, w pokazie i na ekranie wyboru mrugają co 2,5–5 s (losowo, kosmetycznym RNG, każdy osobno); oczy zamknięte przez ok. 120 ms. Zamknięte oczy to piksele oczu w kolorze cienia skóry, w dodatkowych klatkach tylko dla dribbleA/B i readyA/B, dopisanych na końcu arkusza. Mruga tylko w tych pozach.
5. Kurz spod butów: chmurka 4–6 jasnych pikseli 1 px (TEAM.paleta.parkiet.swiatlo i bialy.cien), które rozjeżdżają się na boki o 3–5 px i znikają w ok. 250 ms:
   - przy crossoverze pod obiema stopami atakującego;
   - na starcie wejścia za stopami, przeciwnie do kierunku biegu;
   - przy lądowaniu po rzucie i po lay-upie;
   - przy lądowaniu obrońcy po wyskoku i bloku;
   - przy upadku po ankle breakerze większa: 8 pikseli, dalej; zastępuje dzisiejszy ciemny kurz z ułamkowymi pozycjami;
   - najwyżej 2 chmurki naraz.
6. Gwiazdki po ankle breakerze: 3 gwiazdki 5 × 5 w kształcie gwiazdki z tytułu (TEAM.gra.strefaZolta i bialy.swiatlo) krążą nad głową leżącego obrońcy po elipsie ok. 8 × 3 px przez ok. 1,2 s, mrugając (2 klatki), potem znikają. Ograniczony ruch: gwiazdki stoją nieruchomo przez ok. 1 s.
7. Smuga przy wejściu: w fazie biegu co ok. 60 ms przy bokach sylwetki pojawia się linia 1 px długości 4–6 px (bialy.swiatlo, przezroczystość ok. 0,6), równoległa do kierunku biegu, za zawodnikiem, i znika w ok. 150 ms; najwyżej 4 naraz; bez smugi w fazie lay-upu.
8. Efekty stoją pod tabliczkami napisów i nie zasłaniają HUD. Przy zamknięciu sceny wszystkie efekty i ich pola są sprzątane (pola ustawione na undefined, jak w etapie 8c).
9. Testy:
   - funkcja kozłowania: jeden kontakt z parkietem na cykl, pozycje całkowite, na górze piłka przy dłoni i klatka dribbleB, na dole klatka dribbleA;
   - harmonogram mrugnięć: odstępy 2,5–5 s, zamknięcie ok. 120 ms, tylko w pozach z klatkami mrugnięcia;
   - kurz: liczba pikseli, czas życia, najwyżej 2 chmurki naraz;
   - gwiazdki: pozycje całkowite w każdej klatce, czas ok. 1,2 s;
   - smuga: tylko w fazie biegu, najwyżej 4 linie;
   - ograniczony ruch wyłącza efekty z punktów 2 i 4–7, a kozłowanie w grze zostaje.
```

Gotowe, gdy:

- [ ] Na ekranie wyboru zawodnik kozłuje piłką o parkiet, a co kilka kozłowań robi crossover.
- [ ] W grze piłka odbija się od parkietu w rytmie stuknięć, a zawodnicy mrugają.
- [ ] Kurz, gwiazdki po ankle breakerze i smuga przy wejściu są widoczne i nie zasłaniają napisów.

### Etap 9 · Tryb trenera (ok. 1,5 h)

Cel: ukryty tryb, w którym broni trener i szybko staje się najtrudniejszym rywalem w grze. Robimy go na końcu, gdy cała reszta działa, więc niczego w zwykłej grze nie zepsuje.

```text
ETAP 9: tryb trenera (easter egg) według sekcji „Tryb trenera”. Zasady z „Fundamenty od etapu 6” obowiązują dalej: tylko całkowite pozycje i skala, kolory z TEAM.paleta, odstępy co najmniej 2 px, napisy w skali całkowitej, przy postaciach tylko numer, imię i inicjał. Balans i logika zwykłej gry bez zmian.
1. Tryb jako dane: kolejny obiekt GameMode, bez rozgałęzień „jeśli trener” w scenie. Zasady gry jak w zwykłej grze (serca, zegar akcji, Money Ball, +1 życie za serię). Różnice: zawsze broni trener, od pierwszego posiadania (bez poziomu nauki); kolejny poziom co 2 trafienia; tabela poziomów w CONFIG.coach.levels (wartości z planu, od poziomu 5 skalowanie z limitami); WYCHYLONY od poziomu 1; mocniejsza reguła powtórek (fake −35 pkt proc., crossover −40%); punkty ×2.
2. „Rozgryzł cię”: ten sam mechanizm co „obrońca uczy się”, ale od pierwszego posiadania. Po dwóch trafieniach z rzędu tym samym sposobem (akcja otwierająca: fake, crossover albo ich kombinacja, plus kończąca: shoot albo drive) przy kolejnej próbie tego sposobu szansa na nabranie się i opóźnienie trenera spadają o połowę. Napis ROZGRYZŁ CIĘ! (u zwykłych obrońców zostaje PRZEJRZAŁ CIĘ!).
3. Odblokowanie: 5 dotknięć logo w menu w ciągu 3 s, bez uruchamiania gry. Dotknięcia 1–4 dają znak: logo drga 1 px w dół na ok. 80 ms, a od drugiego dotknięcia słychać cichy gwizdek, coraz głośniejszy (ok. 25, 50 i 75% głośności; przy wyciszeniu zostaje samo drgnięcie). Piąte: pełny gwizdek, plansza TRENER CIĘ WIDZI! na ciemnej tabliczce (ok. 1,5 s albo do dotknięcia) i przycisk TRENER wjeżdża w miejsce zostawione pod GRAJ, obok JAK GRAĆ. Zapis przez moduł storage. CONFIG.coach.widocznyOdRazu = true pokazuje przycisk od początku.
4. Podpowiedź: gdy najwyższy poziom zwykłej gry z zapisu wynosi co najmniej CONFIG.coach.podpowiedzOdPoziomu (6), tablica LED w menu dokłada do tekstu „PSST! TRENER CZEKA: STUKNIJ 5 RAZY W LOGO”, aż tryb zostanie odblokowany.
5. Przebieg: TRENER w menu, potem wybór zawodnika jak zwykle (pod tabliczką rekord z trenerem: „TRENER: 64 PKT · POZ 4”, bez gier „TRENER: BRAK GIER”), potem gra. Przed pierwszym posiadaniem karta VS (komponent z etapu 8d) z trenerem, napisem TRENER WCHODZI DO GRY i gwizdkiem; czeka na tapnięcie jak baner poziomu. Przy każdym awansie ta sama karta, pod trenerem podpis POZIOM TRENERA N zamiast NOWY OBROŃCA. Tablica LED w grze: „TORNADO RZESZÓW · BRONI #00 CEZARY P.”.
6. Postać: obiekt COACH w src/data/roster.ts (id "trener", nr "00" jako tekst, nazwa "CEZARY P.", wzrost 30 px, skóra 1, włosy 0, fryzura domyślna). Wyraźnie wyższy od zawodników: głowa taka sama, dłuższy tułów i nogi. Czarny dres z TEAM.stroje.trener: bluza z długimi rękawami (dłonie w kolorze skóry), długie spodnie z czerwonymi lampasami po bokach aż do butów, numer 00 na piersi w tym samym polu co u zawodników, srebrny gwizdek (1–2 px) na sznurku pod kołnierzem. Wszystkie klatki obrońcy (z mruganiem) plus dwie własne: gwizdek przy ustach (wejście na karcie VS, faul w ataku) i „palec: nie-nie” (2 klatki na zmianę przez ok. 600 ms po bloku). Zapas nad głową i obrys uniesionych dłoni jak u zawodników (w wierszu 0 najwyżej obrys). Sprawdź układ karty VS i boiska przy wzroście 30.
7. Okrzyki na tablicy LED (CONFIG.coach.okrzyki, listy do edycji, losowane generatorem kosmetycznym, nie planRng ani actionRng), wyświetlane jak hasło SWISH: słowo na środku obu pasów tablicy przez 1,5 s.
   - start gry: DO ROBOTY! · SKUPIENIE!
   - blok trenera: ZA WOLNO! · NIE TĘDY! · WYŻEJ!
   - trener się nabrał: DOBRY ZWÓD! · MASZ MNIE!
   - ROZGRYZŁ CIĘ!: ZNAM TO! · ZMIEŃ COŚ!
   - celny rzut bez SWISH: NIEŹLE! · DOBRZE! · ŁADNIE!
   - pudło: NOGI! · ŁOKIEĆ! · PATRZ NA KOSZ!
   - faul w ataku: NIE PCHAJ!
   - koniec zegara akcji: SZYBCIEJ!
   - utrata życia: GŁOWA DO GÓRY! · DO KOŃCA!
   Hasła SWISH, ANKLE BREAKER!, MONEY BALL X2 i REKORD POBITY! mają pierwszeństwo. Okrzyk najwyżej co 3 s.
8. Werdykt trenera na karcie wyniku: zamiast ciekawostki o rywalu mały portret trenera i jego zdanie na ciemnej tabliczce (najwyżej 2 linie, łamane jak w samouczku), zależnie od najwyższego poziomu trenera w tej grze (CONFIG.coach.werdykty):
   - 1: JUTRO TRENING O 18:30. BEZ SPÓŹNIEŃ!
   - 2: NOGI I ŁOKIEĆ. JUTRO O 18:30 POPRAWIAMY.
   - 3: JEST LEPIEJ. JUTRO O 18:30 DOKOŃCZYMY.
   - 4: DOBRA ROBOTA! TAK TRZYMAJ.
   - 5–6: BRAWO! TYM RAZEM MNIE POKONAŁEŚ.
   - 7 i wyżej: NIE MAM PYTAŃ. WIDZĘ CIĘ W PIERWSZEJ PIĄTCE!
9. Wynik i nagroda: osobny rekord „z trenerem” dla każdego zawodnika (zapis po id zawodnika i id trybu; rekordy zwykłej gry bez zmian). Poziom 5 trenera = gwiazdka TRENER POKONANY: mała złota gwiazdka na kafelku zawodnika i przy nazwie na tabliczce (w obu trybach), zostaje po odświeżeniu. Udostępnianie: z gwiazdką zdobytą w tej grze „#7 LEON K.: trener pokonany! 64 pkt w Tornado Pumpfake”, bez niej „#7 LEON K.: 40 pkt z trenerem w Tornado Pumpfake”. Przycisk ponownej gry w trybie trenera ma napis JESZCZE RAZ i od razu startuje tryb trenera z tym samym zawodnikiem.
10. Ograniczony ruch: bez drgania logo, wjazdu przycisku i animacji palca; gwizdki, plansza i napisy zostają.
11. Logika w src/logic/, bez importów z Phasera. Testy: krzywa trudności trenera (wartości z tabeli i limity); reguła „rozgryzł cię”; liczenie dotknięć logo (okno 3 s, reset po przerwie); podpowiedź tylko od poziomu 6 i tylko przed odblokowaniem; każdy okrzyk mieści się w pasie tablicy (ledFlashFits) i ma glify; każdy werdykt mieści się w 2 liniach; układ karty VS i karty wyniku z trenerem (wzrost 30) mieści się w polu z odstępami co najmniej 2 px; gwiazdka i rekord z trenerem zostają po ponownym wczytaniu zapisu; zwykła gra bez zmian (ta sama symulacja daje te same wyniki przy tym samym ziarnie).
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
2. Sprawdź iOS Safari i Chrome na Androidzie: bezpieczne marginesy (env(safe-area-inset-*)), pasek adresu, obrót ekranu, bardzo szybkie klikanie, płynność menu z pokazem gry i tablicą LED na słabszym telefonie (jeśli przycina: tablica z gotowej tekstury napisu przesuwanej o 1 px zamiast rysowania kropka po kropce).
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
