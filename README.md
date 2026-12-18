# Onofficiële Meesman-fondstracker

Een kleine, tweetalige (NL/EN) website die de koersen van de Meesman-fondsen schat tussen de wekelijkse handelskoersen door, met een 90%-onzekerheidsband. Geen aparte hosting nodig: een GitHub Action haalt elk uur de koersen op en rekent de schattingen uit, Cloudflare serveert het resultaat (Worker + statische assets + KV).

Site: [tracker.hugopfister.nl](https://tracker.hugopfister.nl) (privé, achter een login)

> Onofficieel open source project, geen band met Meesman Indexbeleggen. Geen advies; aan de site zijn geen rechten te ontlenen.

## Open source

Deze code valt onder de [0BSD-licentie](LICENSE): je mag alles gebruiken, aanpassen en verspreiden, ook commercieel, zonder naamsvermelding. Verbeteringen aan het model, nieuwe databronnen en vertalingen zijn welkom. Lees eerst [CONTRIBUTING.md](CONTRIBUTING.md); zie ook de [gedragscode](CODE_OF_CONDUCT.md), [beveiliging](SECURITY.md) en [projectbeheer](GOVERNANCE.md).

Let op: de licentie geldt voor de code, niet voor de data. Meesman-koersen en marktdata vallen onder de voorwaarden van hun bron (zie hieronder).

## Voorbeelden

Overzicht van de fondsen, met de geschatte waarde, het verschil met de laatste handelskoers en de 90%-band:

![Overzicht van de fondsen](docs/img/overzicht.png)

Grafiek per fonds: de schatting (blauw), de 90%-onzekerheidsband en de wekelijkse handelskoersen van Meesman (oranje):

![Grafiek van Aandelen Wereldwijd Totaal (A) over 3 maanden](docs/img/grafiek.png)

## Wat de site toont

- **Focus:** Aandelen Wereldwijd Totaal (A en B) en Aandelen Verantwoorde Toekomst.
- **Compact onderaan:** Obligaties Wereldwijd en Rentefonds.
- **Niet getoond:** de gesloten fondsen (Ontwikkelde Landen, Opkomende Landen, Kleine Bedrijven).
- Per fonds: geschatte waarde nu, band, verschil met de laatste handelskoers, grafiek (1D t/m 5J), modelgewichten, nauwkeurigheid (backtest zonder vooruitkijken) en een tabel met handelskoers vs. schatting vooraf.

## Hoe het werkt

Alle stappen 1 t/m 4 draaien standaard in een GitHub Action, niet in de Cloudflare Worker (zie stap 5).

1. **Officiële koersen**: het script haalt de xlsx "Historische handelskoersen" van meesman.nl (link wordt van de fondspagina gelezen, met vaste URL als terugval) en leest die met een eigen mini-xlsx-parser (`src/xlsx.js`). Dividend- en herbeleggingskoersen worden als extra ankerpunt gebruikt.
2. **Factoren** (in EUR): Wereld (MSCI World, US-notering × EUR/USD; voor de Amerikaanse opening overbrugd met de Xetra-notering), Opkomende markten, Wereld small caps, Obligaties (EUR-hedged). Zie `src/config.js`.
3. **Model** (`src/model.js`): per fonds een ridge-regressie van weekrendementen op factorrendementen (laatste 104 weken, gekrompen naar priors). De Meesman-koers blijkt de slotkoersen van dezelfde dag te gebruiken, inclusief de Amerikaanse slot. Rentefonds: rente-opbouw uit de laatste 13 weken.
4. **Band**: σ uit de walk-forward fouten van de laatste 52 weken, geschaald met √(handelsdagen sinds laatste handelskoers / 5), ±1,645σ.
5. **Rekenen en serveren**: het ophalen en rekenen gebeurt in een GitHub Action (`.github/workflows/refresh.yml`, elk uur, via `scripts/build-data.mjs`), die het resultaat in Cloudflare KV zet. De Worker heeft standaard geen cron. De Worker serveert alleen: `/api/data.json` (circa 14 maanden dagdata) en `/api/history.json` (volledige geschiedenis, pas geladen bij de 5-jaarsgrafiek), via de edge-cache van Cloudflare. Zo blijft de Worker binnen de 10 ms rekentijd van het gratis plan.
6. **Browser** (`public/estimate.js`) rekent de schatting uit uit factorreeksen + modelgewichten. Feestdagen van Euronext en Xetra (`public/calendar.js`) tellen niet mee voor de bandbreedte.

Getoetst op echte data (dec 2026), buiten de steekproef, laatste 52 weken:

| Fonds | Mediane weekafwijking | Binnen 90%-band |
|---|---|---|
| Wereldwijd Totaal A | 0,23% | 90% |
| Wereldwijd Totaal B | 0,22% | 90% |
| Verantwoorde Toekomst | 0,32% | 90% |
| Obligaties Wereldwijd | 0,08% | 87% |
| Rentefonds | 0,002% | 89% |

## Databronnen en datavoorwaarden

`DATA_MODE` staat in `.github/workflows/refresh.yml` (daar wordt gerekend) en in `wrangler.jsonc` (voor de Worker); houd ze gelijk:

- `intraday`: 5-minuten-, uur- en dagkoersen.
- `daily`: alleen dagkoersen; de site toont dan een TradingView-widget (alleen weergave) voor het verloop binnen de dag.

De huidige koersbron (`src/sources.js`) is Yahoo Finance. **Let op:** de voorwaarden van Yahoo staan alleen persoonlijk gebruik toe. Daarom staat de site achter een login (zie "Privé houden"). Draai je zelf een kopie, gebruik die dan ook alleen voor jezelf.

Voor een publieke site is een bron nodig die publieke weergave (ook van afgeleide cijfers) toestaat. Stand van zaken (december 2026):

- ECB-wisselkoersen: vrij te hergebruiken met bronvermelding ("Source: ECB statistics").
- iShares/BlackRock, Amundi en de NAV's van Northern Trust (via SIX): niet zonder voorafgaande toestemming.
- Gratis API's (Yahoo, Alpha Vantage, Twelve Data, EODHD, Finnhub): geen publieke weergave.
- Betaalde licenties met publieke weergave: vanaf circa $500 per maand.

Alle ETF's in het model zijn van iShares; toestemming van BlackRock plus de ECB-koersen zou dus volstaan. De bron is één module; vervangen raakt de rest van de code niet.

## Lokaal

```bash
npm install
npm test                                   # tests met nagebootste data, geen netwerk nodig
node scripts/build-data.mjs                # echte data ophalen en berekenen -> out/kv.json
npx wrangler kv bulk put out/kv.json --binding DATA --local
npx wrangler dev
```

UI bekijken zonder Worker: `npm test` schrijft `public/dev-data.json`; serveer `public/` en open `/?src=/dev-data.json`.

## Deploy (Cloudflare)

Eenmalig, op je eigen computer (nadat Cloudflare Access is ingesteld, zie hieronder):

```bash
npm ci
./scripts/setup-cloudflare.sh     # login, KV-namespace, eerste data, deploy
```

Of sla dit over: met de secrets hieronder doet de workflow *Deploy* (handmatig te starten) hetzelfde; de KV-namespace wordt dan automatisch gevonden of aangemaakt.

Zet daarna in GitHub de secrets `CLOUDFLARE_API_TOKEN` en `CLOUDFLARE_ACCOUNT_ID` (zie "Automatisch bijhouden"). Vanaf dan ververst de data elk uur en deployt elke push naar `main` vanzelf.

Eigen domein: de site draait op `tracker.hugopfister.nl` (de `routes`-regel in `wrangler.jsonc`, `custom_domain: true`). Dat werkt als `hugopfister.nl` als zone in hetzelfde Cloudflare-account staat; bij de eerste deploy maakt Cloudflare dan zelf het DNS-record en certificaat aan. Draai je een eigen kopie, verwijder of wijzig dan die regel.

Gratis plan: de Worker rekent niet zelf, dus de CPU-limiet is geen probleem. KV-writes: 1 à 3 per uur. Met Workers Paid kun je de Worker ook zelf laten verversen (zet de crons in `wrangler.jsonc` aan en `REFRESH_KEY` via `wrangler secret put`); dat is nodig voor 5-minutendata.

## Privé houden (Cloudflare Access)

De site staat achter een login, omdat de gebruikte koersbronnen alleen persoonlijk gebruik toestaan (zie "Databronnen"). Instellen, eenmalig en zonder code:

1. Cloudflare-dashboard → **Zero Trust** → **Access** → **Applications** → **Add an application** → **Self-hosted**.
2. Domein: `tracker.hugopfister.nl`. Policy: **Allow**, selector **Emails**, je eigen e-mailadres. Inloggen gaat met een eenmalige code per mail (*One-time PIN*).
3. Tweede application voor alleen het pad `tracker.hugopfister.nl/api/health`, met een **Bypass**-policy (*Everyone*). Zo kan de dagelijkse check in GitHub de status blijven lezen; dit pad toont geen koersen.

Gratis tot 50 gebruikers. Geef je anderen toegang, dan is dat publieke weergave en heb je een bron nodig die dat toestaat.

## Automatisch bijhouden

- **Data**: `.github/workflows/refresh.yml` haalt elk uur markt- en Meesman-koersen op, rekent de schattingen opnieuw uit en zet ze in Cloudflare KV. Mislukt een bron, dan blijft de laatste goede data staan. Er is geen handwerk nodig.
- **Deploy**: `.github/workflows/deploy.yml` deployt na elke push naar `main`, als de tests slagen. Zet daarvoor in de repo de secrets `CLOUDFLARE_API_TOKEN` (rechten: *Workers Scripts: Edit*, *Workers KV Storage: Edit*, *Workers Routes: Edit* en, voor het eigen domein, *Zone: DNS: Edit*) en `CLOUDFLARE_ACCOUNT_ID`.
- **Bewaking**: `/api/health` geeft 200 als alles actueel is en 503 met een lijst problemen als marktkoersen ouder zijn dan 5 dagen, de laatste Meesman-koers ouder dan 11 dagen, het ophalen langer dan 18 uur mislukt of een koersbron ontbreekt. `.github/workflows/monitor.yml` controleert dit dagelijks om 09:00, opent dan één issue met het label `monitor` en sluit het weer zodra alles in orde is. **Let op:** GitHub schakelt geplande workflows (ook *Refresh data*) uit na 60 dagen zonder commits in de repo. Je krijgt vooraf een mail; één klik op *Enable workflow* of een commit is genoeg.

## Aannames

- Meesman prijst normaal op vrijdag tegen slotkoersen van die dag (bevestigd door de regressie: zelfde dag past veel beter dan een dag eerder).
- Gewichten bewegen langzaam; de regressie wordt elke run opnieuw geschat.
- Lopende kosten (≤ 0,5%/jaar) zitten impliciet in de regressie; per week verwaarloosbaar t.o.v. de band.
- "Volgende handelskoers" = eerstvolgende vrijdag; feestdagen kunnen dit verschuiven.
