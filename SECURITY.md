# Beveiliging

## Een kwetsbaarheid melden

Meld beveiligingsproblemen **niet** in een openbaar issue. Gebruik in plaats daarvan [GitHub Private Vulnerability Reporting](https://github.com/hepfister/meesman-tracker/security/advisories/new) ("Report a vulnerability" onder het tabblad *Security*).

Vermeld wat je gevonden hebt, hoe je het kunt reproduceren en wat de mogelijke impact is. Je krijgt binnen 7 dagen een reactie. Na een oplossing vermelden we je graag in de release notes, als je dat wilt.

## Wat binnen de scope valt

- De site op [tracker.hugopfister.nl](https://tracker.hugopfister.nl), inclusief de toegangsbeveiliging.

- De Cloudflare Worker (`src/`), bijvoorbeeld misbruik van de endpoints `/api/refresh` en `/api/health`, of het ophalen van data uit KV.
- De GitHub Actions-workflows (`.github/workflows/`) en de secrets die ze gebruiken.
- De frontend (`public/`), bijvoorbeeld XSS via data die de site toont.
- Lekken van secrets (zoals `REFRESH_KEY`) via de code of de repo.

## Wat buiten de scope valt

- Fouten in de koersschattingen zelf. Die zijn geen beveiligingsprobleem: open daarvoor een gewoon issue.
- Problemen bij de databronnen (Meesman, Yahoo Finance, TradingView) of bij Cloudflare zelf.

## Ondersteunde versies

Alleen de laatste versie op `main`, die ook live draait, krijgt beveiligingsupdates.
