# Rally SS

Ett webbrally med tidtagning för en förare och en fyrhjulsdriven bil. Kör en specialsträcka, tjäna pengar och utveckla bilen i verkstaden. Rekord, pengar, monterade däck och uppgraderingar sparas i webbläsaren.

## Spela

Använd Node 22.12+ eller 24 och pnpm 10.28. Kör `pnpm install --frozen-lockfile` och `pnpm dev`. Öppna adressen som Vite skriver ut i en webbläsare med WebGL 2.

- Varje laddning utan bankod ger ett nytt slumpfrö. **Slumpa** skapar en ny sträcka på valt underlag. Välj ett annat underlag för att jämföra samma väg i olika förhållanden.
- **Ladda** läser bankoden och lägger den i länken. Exempelvis ger `#2-TEST` en två kilometer lång snösträcka. Första siffran anger grus (1), snö (2), sand (3) eller asfalt (4). Resten styr svängar, höjdprofil och omgivning.
- Noterna visar nästa sväng och avståndet till den. Ett är snävast och sex är snabbast. Bromsa före svängen för att lämna grepp åt styrningen.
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

- `src/stage/model.ts` samplar vägen varje meter. En tvåhjulsmodell med 120 fysiksteg per sekund beräknar fram- och bakaxelns sidkrafter, lastförskjutning, rullmotstånd, lutning, luftmotstånd och drivkraft genom sex växlar. Parametrarna är uppskattningar. Bärgning sker automatiskt vid stor avåkning eller rotation. Dekor har inga individuella kollisionskroppar. Modellen saknar backväxel och skador.
- `src/stage/world.ts` bygger vägbana, terräng, reflexstolpar, vegetation, stenar och mål. `src/stage/car.ts` bygger bilen. Three.js sköter rendering, material, miljöreflektioner och skuggor. Programvarurendering använder lägre upplösning utan skuggkarta.
- Kör `pnpm typecheck`, `pnpm test` och `pnpm build`. För enbart specialsträckornas tester används `pnpm exec vitest run src/stage`. Testföraren kör samma bankod på fyra underlag.

## Förebilder och bildkällor

[DiRT Rally 2.0](https://store.steampowered.com/app/690790/) inspirerade tidtagning och personliga rekord, [WRC 7](https://store.steampowered.com/app/621830/) variationen mellan underlag och [EA Sports WRC](https://store.steampowered.com/app/1849250/) verkstadens fokus på en egen bil.

Fotomaterialet i `public/stage` kommer från [Poly Haven, CC0](https://polyhaven.com/license). Panoramorna har skalats om för bakgrund och reflektioner.

- [Alps Field](https://polyhaven.com/a/alps_field), [Snowy Hillside](https://polyhaven.com/a/snowy_hillside), [Rocky Ridge](https://polyhaven.com/a/rocky_ridge)
- [Gravel Road](https://polyhaven.com/a/gravel_road), [Asphalt 02](https://polyhaven.com/a/asphalt_02), [Snow 02](https://polyhaven.com/a/snow_02), [Sand 01](https://polyhaven.com/a/sand_01), [Rocky Terrain 02](https://polyhaven.com/a/rocky_terrain_02), [Grass Path 2](https://polyhaven.com/a/grass_path_2)
