# Changelog

Alle merkbare wijzigingen aan dit project staan in dit bestand. Het formaat volgt [Keep a Changelog](https://keepachangelog.com/nl/1.1.0/).

## [Unreleased]

### Toegevoegd

- Eerste versie: geschatte koersen met een 90%-onzekerheidsband voor Aandelen Wereldwijd Totaal (A en B), Aandelen Verantwoorde Toekomst, Obligaties Wereldwijd en het Rentefonds.
- Tweetalige site (NL/EN) met grafiek, tabelweergave en donkere modus.
- Cloudflare Worker met cron, KV-cache en het ophalen van de handelskoersen van Meesman.
- Open source onder de 0BSD-licentie, met governance-bestanden.
- Draait op tracker.hugopfister.nl (privé, achter een login).
- Rekenwerk in een GitHub Action (elk uur); de Worker serveert alleen, via de edge-cache. De 5-jaarsgeschiedenis wordt pas geladen als je die opent.
- Feestdagenkalender (Euronext/Xetra) voor de bandbreedte en de verwachte volgende handelskoers.
- TradingView-grafiek pas na een klik; privacyverklaring; deelplaatje.
- Site privé achter Cloudflare Access; niet geïndexeerd door zoekmachines.
- Gezondheidscheck `/api/health`, dagelijkse bewaking met een GitHub-issue bij problemen, en automatisch deployen na elke push naar `main`.

### Opgelost

- De dagelijkse bewaking mislukte elke dag omdat Cloudflare het verzoek van GitHub tegenhield. Ze leest de status nu rechtstreeks uit KV.
