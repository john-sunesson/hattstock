# Hattstock

Statisk sida (Vite + TypeScript + three.js) som visar parametriska hattstockar och genererar STL/3MF i webbläsaren för Bambu Lab P1S/X2D. Gränssnittet är på svenska.

- `npm run dev` – utvecklingsserver, `npm test` – alla tester, `npm run build` – typkontroll + bygge till `dist/`.
- `src/geometry/` är ren geometri utan three.js. Förhandsvisning och export använder samma nät från `ModelDef.build`, så filen blir alltid det som visas.
- Huvudomkretsen ska stämma med den exporterade månghörningens omkrets, inte med en ellipsformel (`solveAxes`).

## Klart betyder

En regel (storlek, utskrivbarhet, byggvolym, ny modell) är klar först när den har ett scenario i `features/*.feature` som går igenom i `npm test`. Stegen i `features/steps.ts` ska anropa den riktiga koden och mäta i den nedladdade filen, utan mockar. Enhetstester (`src/**/*.test.ts`) är för formler och kantfall.
