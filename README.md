# Onofficiële Meesman-fondstracker

Een kleine, tweetalige (NL/EN) website die de koersen van de Meesman-fondsen schat tussen de wekelijkse handelskoersen door, met een 90%-onzekerheidsband. Draait volledig op Cloudflare (Worker + statische assets + KV + cron), zonder aparte hosting.

Live: **[tracker.hugopfister.nl](https://tracker.hugopfister.nl)**

> Onofficieel open source project, geen band met Meesman Indexbeleggen. Geen advies; aan de site zijn geen rechten te ontlenen.

## Open source

Deze code valt onder de [0BSD-licentie](LICENSE): je mag alles gebruiken, aanpassen en verspreiden, ook commercieel, zonder naamsvermelding. Verbeteringen aan het model, nieuwe databronnen en vertalingen zijn welkom. Lees eerst [CONTRIBUTING.md](CONTRIBUTING.md); zie ook de [gedragscode](CODE_OF_CONDUCT.md), [beveiliging](SECURITY.md) en [projectbeheer](GOVERNANCE.md).

Let op: de licentie geldt voor de code, niet voor de data. Meesman-koersen en marktdata vallen onder de voorwaarden van hun bron (zie hieronder).

## Wat de site toont

- **Focus:** Aandelen Wereldwijd Totaal (A en B) en Aandelen Verantwoorde Toekomst.
- **Compact onderaan:** Obligaties Wereldwijd en Rentefonds.
- **Niet getoond:** de gesloten fondsen (Ontwikkelde Landen, Opkomende Landen, Kleine Bedrijven).
- Per fonds: geschatte waarde nu, band, verschil met de laatste handelskoers, grafiek (1D t/m 5J), modelgewichten, nauwkeurigheid (backtest zonder vooruitkijken) en een tabel met handelskoers vs. schatting vooraf.

## Hoe het werkt

1. **Officiële koersen**: de Worker haalt de xlsx "Historische handelskoersen" van meesman.nl (link wordt van de fondspagina gelezen, met vaste URL als terugval) en leest die met een eigen mini-xlsx-parser (`src/xlsx.js`). Dividend- en herbeleggingskoersen worden als extra ankerpunt gebruikt.
2. **Factoren** (in EUR): Wereld (MSCI World, US-notering × EUR/USD; voor de Amerikaanse opening overbrugd met de Xetra-notering), Opkomende markten, Wereld small caps, Obligaties (EUR-hedged). Zie `src/config.js`.
3. **Model** (`src/model.js`): per fonds een ridge-regressie van weekrendementen op factorrendementen (laatste 104 weken, gekrompen naar priors). De Meesman-koers blijkt de slotkoersen van dezelfde dag te gebruiken, inclusief de Amerikaanse slot. Rentefonds: rente-opbouw uit de laatste 13 weken.
4. **Band**: σ uit de walk-forward fouten van de laatste 52 weken, geschaald met √(handelsdagen sinds laatste handelskoers / 5), ±1,645σ.
5. **Browser** (`public/estimate.js`) rekent de schatting uit uit factorreeksen + modelgewichten; de Worker levert één JSON (`/api/data.json`).

Getoetst op echte data (dec 2026), buiten de steekproef, laatste 52 weken:

| Fonds | Mediane weekafwijking | Binnen 90%-band |
|---|---|---|
| Wereldwijd Totaal A | 0,23% | 90% |
| Wereldwijd Totaal B | 0,22% | 90% |
| Verantwoorde Toekomst | 0,32% | 90% |
| Obligaties Wereldwijd | 0,08% | 87% |
| Rentefonds | 0,002% | 89% |

## Databronnen en datavoorwaarden (open punt)

`DATA_MODE` in `wrangler.jsonc`:

- `intraday`: 5-minuten-, uur- en dagkoersen.
- `daily`: alleen dagkoersen; de site toont dan een TradingView-widget (alleen weergave) voor het verloop binnen de dag.

De huidige koersbron (`src/sources.js`) is Yahoo Finance. **Let op:** de voorwaarden van Yahoo staan alleen persoonlijk gebruik toe. Voor een publieke site is een bron nodig die publieke weergave (ook van afgeleide cijfers) toestaat. De bron is één module; vervangen door een betaalde of anderszins toegestane bron raakt de rest van de code niet.

## Lokaal

```bash
npm install
npm test                      # tests met nagebootste data, geen netwerk nodig
npx wrangler dev --test-scheduled
curl "http://localhost:8787/__scheduled?cron=*/5+7-21+*+*+1-5"   # eerste refresh
```

UI bekijken zonder Worker: `npm test` schrijft `public/dev-data.json`; serveer `public/` en open `/?src=/dev-data.json`.

## Deploy (Cloudflare)

```bash
npx wrangler login
npx wrangler kv namespace create DATA        # id invullen in wrangler.jsonc
npx wrangler secret put REFRESH_KEY          # voor handmatige refresh
npx wrangler deploy
curl -X POST -H "Authorization: Bearer <REFRESH_KEY>" https://<worker>.workers.dev/api/refresh?force
```

Eigen domein: de site draait op `tracker.hugopfister.nl` (de `routes`-regel in `wrangler.jsonc`, `custom_domain: true`). Dat werkt als `hugopfister.nl` als zone in hetzelfde Cloudflare-account staat; bij de eerste deploy maakt Cloudflare dan zelf het DNS-record en certificaat aan. Draai je een eigen kopie, verwijder of wijzig dan die regel.

Gratis plan: ~180 cron-runs per werkdag, < 600 KV-writes per dag (limiet 1000).

## Automatisch bijhouden

- **Data**: de Cloudflare-cron ververst marktkoersen (elke 5 minuten op werkdagen, met cache) en het Meesman-koersbestand (elke 6 uur). Er is geen handwerk nodig.
- **Deploy**: `.github/workflows/deploy.yml` deployt na elke push naar `main`, als de tests slagen. Zet daarvoor in de repo de secrets `CLOUDFLARE_API_TOKEN` (rechten: *Workers Scripts: Edit*, *Workers KV Storage: Edit*, *Workers Routes: Edit* en, voor het eigen domein, *Zone: DNS: Edit*) en `CLOUDFLARE_ACCOUNT_ID`.
- **Bewaking**: `/api/health` geeft 200 als alles actueel is en 503 met een lijst problemen als marktkoersen ouder zijn dan 5 dagen, de laatste Meesman-koers ouder dan 11 dagen, het ophalen langer dan 18 uur mislukt of een koersbron ontbreekt. `.github/workflows/monitor.yml` controleert dit dagelijks om 09:00, opent dan één issue met het label `monitor` en sluit het weer zodra alles in orde is. GitHub schakelt geplande workflows uit na 60 dagen zonder activiteit in de repo; je krijgt daar vooraf een mail over.

## Aannames

- Meesman prijst normaal op vrijdag tegen slotkoersen van die dag (bevestigd door de regressie: zelfde dag past veel beter dan een dag eerder).
- Gewichten bewegen langzaam; de regressie wordt elke run opnieuw geschat.
- Lopende kosten (≤ 0,5%/jaar) zitten impliciet in de regressie; per week verwaarloosbaar t.o.v. de band.
- "Volgende handelskoers" = eerstvolgende vrijdag; feestdagen kunnen dit verschuiven.
