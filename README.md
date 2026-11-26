# Event Map Editor

Web app per creare mappe di eventi: zone evidenziate, percorsi con frecce (anche lungo le strade), post-it collegati, export in immagine/PDF. Nessun login né database: il progetto è salvato nel browser (localStorage) e si condivide esportando il file `.eventmap.json`.

Il piano di progetto originale è in [piano-event-map-editor.md](piano-event-map-editor.md).

## Avvio

```bash
pnpm install
cp .env.example .env.local   # opzionale: i default funzionano senza chiavi
pnpm dev                     # http://localhost:3000
```

Requisiti: Node 24, pnpm 12.

## Script

| Comando                                  | Cosa fa                                                  |
| ---------------------------------------- | -------------------------------------------------------- |
| `pnpm dev` / `pnpm build` / `pnpm start` | Sviluppo, build e server di produzione                   |
| `pnpm typecheck`                         | Genera i tipi delle route Next e lancia `tsc`            |
| `pnpm lint` / `pnpm format`              | ESLint (con regole di architettura) e Prettier           |
| `pnpm test`                              | Test unitari (Vitest + Testing Library + MSW)            |
| `pnpm test:e2e`                          | Test end-to-end (Playwright: fa build e avvia il server) |

`predev`/`prebuild` copiano il web worker di MapLibre in `public/vendor/` (MapLibre 6 lo distribuisce come modulo separato).

## Configurazione (variabili d'ambiente)

| Variabile                                                       | Default                                       | Note                                                                                                                                                  |
| --------------------------------------------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ROUTING_PROVIDER`                                              | `osrm`                                        | `osrm` = FOSSGIS (senza chiave), `ors` = OpenRouteService                                                                                             |
| `ORS_API_KEY`                                                   | —                                             | Obbligatoria se `ROUTING_PROVIDER=ors`. Resta solo sul server                                                                                         |
| `OSRM_BASE_URL`                                                 | `https://routing.openstreetmap.de`            | Istanza OSRM con `routed-{foot,bike,car}`                                                                                                             |
| `PHOTON_URL` / `NOMINATIM_URL`                                  | servizi pubblici                              | Ricerca luoghi (Photon, con fallback Nominatim)                                                                                                       |
| `UPSTREAM_USER_AGENT`                                           | `EventMapEditor/0.1`                          | Identifica l'app verso i servizi OSM: mettete un URL o contatto del vostro deploy                                                                     |
| `NEXT_PUBLIC_SATELLITE`                                         | `on`                                          | `off` nasconde la mappa satellitare                                                                                                                   |
| `NEXT_PUBLIC_SATELLITE_TILES_URL` / `_ATTRIBUTION` / `_MAXZOOM` | Esri World Imagery                            | Tile raster `{z}/{x}/{y}` e crediti. Esri senza chiave va bene per uso personale; per un uso pubblico verificate i termini o usate un altro fornitore |
| `NEXT_PUBLIC_BASEMAP_STYLE_URL`                                 | `https://tiles.openfreemap.org/styles/{name}` | Stili `liberty`, `positron`, `bright`                                                                                                                 |

Le variabili sono validate con Zod (`src/config/env.server.ts`, `src/config/env.client.ts`).

## Architettura

Struttura in stile [bulletproof-react](https://github.com/alan2207/bulletproof-react) adattata all'App Router:

```
src/
  app/[locale]/        routing, layout, composizione dell'editor (_editor/)
  app/api/             proxy server-side: geocode, overpass, route/[provider]/[profile](/nearest)
  components/ hooks/ lib/ utils/ types/ config/   codice condiviso
  stores/project/      schema Zod del progetto, migrazioni, store Zustand (undo/redo + autosave)
  stores/editor-ui.ts  strumento attivo, selezione (stato non persistito)
  features/            map, poi, search, drawing, zones, routes, notes, layers-panel, project, export
  messages/            it.json (default), en.json
```

Regole (imposte da ESLint):

- le feature non si importano tra loro; si compongono in `src/app`;
- il codice condiviso non dipende da feature o app;
- ogni feature si importa solo dal suo `index.ts`.

Scelte principali:

- **Lo store è l'unica fonte di verità.** Terra Draw serve solo durante creazione e modifica; gli elementi sono disegnati da layer MapLibre generati dallo store, uno per elemento, impilati secondo l'ordine dell'array (z-order).
- **Undo/redo** (zundo) traccia solo il documento, non la camera; le modifiche ravvicinate (slider, trascinamenti) diventano un solo passo.
- **Percorsi su strada**: ogni tratta tra due tappe è calcolata separatamente e salvata nel JSON; si ricalcolano solo le tratte toccate. Se il routing fallisce la tratta resta una linea retta tratteggiata con "Riprova".
- **Edifici e aree**: lo strumento "Evidenzia edificio o area" usa solo le tile vettoriali della mappa (nessun servizio esterno); i pezzi di un edificio tagliati ai bordi delle tile vengono uniti.
- **POI**: oltre alle categorie, ogni punto può essere nascosto singolarmente (elenco "Punti in quest'area"); gli id nascosti sono salvati nel progetto.
- **Export immagine**: il canvas WebGL è copiato nel frame di render a 1×/2×/3×; post-it, legenda, titolo e attribuzione sono ridisegnati in Canvas 2D. PDF con jsPDF (caricato su richiesta).

## Deploy (Vercel)

Il progetto funziona su Vercel senza configurazione: impostate le variabili d'ambiente desiderate (in particolare `UPSTREAM_USER_AGENT`). I route handler usano cache HTTP (`s-maxage`) e un rate limit "morbido" in memoria.

## Servizi esterni e attribuzione

Dati © OpenStreetMap contributors (ODbL), mappe OpenFreeMap / OpenMapTiles, routing FOSSGIS OSRM, ricerca Photon/Nominatim, immagini satellitari Esri World Imagery. I servizi pubblici non hanno SLA: in caso di errore l'app mostra un messaggio e, dove possibile, un'alternativa (tratta in linea retta).
