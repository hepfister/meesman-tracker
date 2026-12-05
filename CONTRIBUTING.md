# Bijdragen aan de Meesman-fondstracker

Leuk dat je wilt helpen! Dit is een onofficieel open source project zonder band met Meesman Indexbeleggen. Bijdragen in het Nederlands of Engels zijn allebei welkom (*contributions in English are welcome too*).

Door mee te doen ga je akkoord met de [gedragscode](CODE_OF_CONDUCT.md).

## Waar we hulp bij kunnen gebruiken

- **Het model**: betere proxies, een nauwkeuriger onzekerheidsband, het meenemen van dividenden en kosten.
- **Databronnen**: bronnen die publieke weergave toestaan (zie "Databronnen" in de README).
- **De site**: toegankelijkheid, vertalingen, mobiele weergave.
- **Fouten melden**: een schatting die duidelijk afwijkt van de officiële koers is waardevolle informatie.

## Een issue openen

Kijk eerst of er al een issue over bestaat. Kies daarna het passende sjabloon: een bug, een idee of een afwijking in de data. Vermeld bij een afwijkende schatting het fonds, de datum, de officiële koers en wat de site toonde.

Een beveiligingsprobleem meld je **niet** in een openbaar issue. Zie [SECURITY.md](SECURITY.md).

## Lokaal ontwikkelen

Je hebt Node.js 20 of nieuwer nodig.

```bash
npm install
npm test          # model- en pipelinetests met synthetische data, geen netwerk nodig
npm run dev       # lokale Worker via wrangler
```

`npm test` schrijft ook `public/dev-data.json`. Om de site zonder Worker te bekijken, serveer je `public/` met een eenvoudige webserver (bijvoorbeeld `npx serve public`) en open je `/?src=/dev-data.json`.

## Een pull request maken

1. Fork de repo en maak een branch vanaf `main`, bijvoorbeeld `fix/rentefonds-band`.
2. Houd de wijziging klein en gericht. Eén onderwerp per PR.
3. Draai `npm test`; alle tests moeten slagen. Voeg een test toe voor nieuw gedrag van het model of de pipeline.
4. Verander je iets aan het model? Zet de backtest-cijfers van vóór en na de wijziging in de PR-beschrijving (mediane fout en het percentage weken binnen de 90%-band).
5. Pas de NL- én EN-tekst aan als je iets in de interface verandert.
6. Vul het PR-sjabloon in.

Een maintainer beoordeelt de PR. Kleine verbeteringen worden meestal snel samengevoegd. Grotere wijzigingen aan het model bespreken we eerst in een issue.

## Stijl

- Gewoon modern JavaScript (ES-modules), geen build-stap en geen frameworks in de frontend.
- Geen nieuwe dependencies zonder goede reden. De Worker moet licht blijven.
- Commitberichten: kort en in de gebiedende wijs, bijvoorbeeld "Verbreed band na feestdagen".

## Licentie

Bijdragen vallen onder dezelfde [0BSD-licentie](LICENSE) als de rest van het project. Met het indienen van een bijdrage bevestig je dat je het recht hebt om die onder deze licentie te delen.
