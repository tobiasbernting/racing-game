# Rally SS

Ett webbrally med tidtagning och fyrbilslopp. Kör en specialsträcka, tjäna pengar och utveckla bilen i verkstaden. Rekord, pengar, monterade däck och uppgraderingar sparas i webbläsaren.

## Spela

Använd Node 22.12+ eller 24 och pnpm 10.28. Kör `pnpm install --frozen-lockfile` och `pnpm dev`. Öppna adressen som Vite skriver ut i en webbläsare med WebGL 2.

- Varje laddning utan bankod ger ett nytt slumpfrö. **Slumpa** och **Ny sträcka** byter mellan race och tidtagning på valt underlag. Du kan också växla läge manuellt.
- **Race · 4 bilar** har tre datorförare. Kör om dem för att få placeringsbonus på 650, 350 eller 150 kr för de tre första platserna. **Tidtagning** körs utan motståndare. Båda lägena har medaljer och separata rekord.
- Kollisioner knuffar bilarna ur kurs, bucklar plåten och repar lacken på båda bilarna. Frontskador minskar accelerationen, bakskador försämrar bromsarna och sidoskador påverkar styrningen. Effekten är högst 8 procent per system. Pausa eller gå i mål för att välja bil och trycka på **Vrid** för att inspektera varje sida. Dina skador sparas även vid omstart, bärgning och omladdning.
- I **Verkstad** kan du vrida bilen och välja **Laga**. Priset beror på hur mycket de fyra sidorna skadats och är högst 400 kr. Du kan köra vidare med skador tills du vill laga bilen.
- I fyrbilslopp visar backspegeln vägen och bilarna bakom dig. Förarna fortsätter förbi mållinjen efter att tiden registrerats.
- Välj ett annat underlag för att jämföra samma väg i olika förhållanden.
- **Ladda** läser bankoden och lägger den i länken. Exempelvis ger `#2-TEST` en två kilometer lång snösträcka. Skriv `#R2-TEST` i länken för ett race på samma väg. Första siffran anger grus (1), snö (2), sand (3) eller asfalt (4). Resten styr svängar, höjdprofil och omgivning.
- Noterna visar nästa sväng och avståndet till den. Ett är snävast och sex är snabbast. Bromsa före snäva svängar för att kunna svänga mer.
- Håll handbromsen medan du styr in i en kurva i minst 26 km/h. När **SLÄPP HB!** visas släpper du handbromsen och gasar. Då får du en kort fartboost och 50 kr vid målgång. Kör du ut på vägrenen försvinner laddningen.
- Tiderna för guld, silver och brons beror på vägens längd, kurvor och underlag. Medaljerna ger 600, 350 respektive 150 kr.
- Startkapitalet är 1 500 kr. Varje målgång ger 500 kr plus en bonus för medelhastighet. Motor, bromsar och fjädring har tre nivåer var. Däckbyte är gratis.

| Funktion | Tangentbord | Handkontroll |
| --- | --- | --- |
| Gas och broms | W/S eller upp/ned | RT/LT |
| Styra | A/D eller vänster/höger | Vänster spak |
| Handbroms | Mellanslag | A |
| Växla ned/upp i manuellt läge | Q/E | LB/RB |
| Växla mellan följekamera och motorhuv | C | Y |
| Bärgning med fem sekunders tillägg | R | X |
| Paus | Esc | Start |

Pekknappar visas på pekskärmar. Använd mus eller pekskärm i menyerna.

## Teknik och avgränsningar

`src/main.ts` startar specialsträckorna. Den tidigare roguelite-versionens källkod och tester ligger kvar för referens utanför spelpaketet. [Äldre dokumentation](docs/legacy-rally.md).

- `src/stage/model.ts` samplar vägen varje meter. Arkadstyrningen körs i 120 steg per sekund. Karossens riktning och rörelseriktningen kan skilja sig under en sladd. Styrutslag och motstyrningshjälp bygger på den tidigare versionen i `src/rally/car.ts`. Sladden avtar gradvis efter att du släppt handbromsen. Motstyr för att få grepp tidigare. Vid en avåkning tappar du fart och styr tillbaka utan automatisk bärgning. Däck, underlag och uppgraderingar påverkar styrning, acceleration och bromssträcka. Dekor har inga individuella kollisionskroppar. Modellen saknar backväxel. `src/stage/race.ts` hanterar datorförare och kollisioner. `src/stage/damage.ts` ändrar karossens form och lack vid smällar.
- `src/stage/world.ts` bygger vägbana, terräng, reflexstolpar, vegetation, stenar och mål. `src/stage/car.ts` bygger bilen. Three.js sköter rendering, material, miljöreflektioner och skuggor. `src/stage/atmosphere.ts` styr solljus, dis och vind i partiklar, träd och flaggor. `src/stage/tracks.ts` lämnar hjulspår och `src/stage/mirror.ts` ritar backspegeln. Programvarurendering använder lägre upplösning utan skuggkarta.
- Kör `pnpm typecheck`, `pnpm test` och `pnpm build`. För enbart specialsträckornas tester används `pnpm exec vitest run src/stage`. Testföraren kör samma bankod på fyra underlag.

## Förebilder och bildkällor

[DiRT Rally 2.0](https://store.steampowered.com/app/690790/) inspirerade tidtagning och personliga rekord, [WRC 7](https://store.steampowered.com/app/621830/) variationen mellan underlag och [EA Sports WRC](https://store.steampowered.com/app/1849250/) verkstadens fokus på en egen bil.

Fotomaterialet i `public/stage` kommer från [Poly Haven, CC0](https://polyhaven.com/license). Panoramorna har skalats om för bakgrund och reflektioner.

- [Alps Field](https://polyhaven.com/a/alps_field), [Snowy Hillside](https://polyhaven.com/a/snowy_hillside), [Rocky Ridge](https://polyhaven.com/a/rocky_ridge)
- [Gravel Road](https://polyhaven.com/a/gravel_road), [Asphalt 02](https://polyhaven.com/a/asphalt_02), [Snow 02](https://polyhaven.com/a/snow_02), [Sand 01](https://polyhaven.com/a/sand_01), [Rocky Terrain 02](https://polyhaven.com/a/rocky_terrain_02), [Grass Path 2](https://polyhaven.com/a/grass_path_2)
