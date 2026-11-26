# Piano – Event Map Editor (nome provvisorio)

Web app per creare mappe di eventi e indicazioni: zone evidenziate, percorsi con frecce, POI attivabili, post-it collegati. Nessun login né backend dati: il salvataggio avviene in localStorage e la condivisione tramite export/import JSON.

**Decisioni già prese con te**

- Routing con adapter intercambiabile. Default: FOSSGIS OSRM (senza key). OpenRouteService si attiva con una variabile d'ambiente.
- Profilo di routing selezionabile per ogni percorso: a piedi / bici / auto.
- Interfaccia IT + EN con i18n, italiano di default.
- Deploy su Vercel o simile: si possono usare i route handler server-side di Next (proxy, cache, key nascoste).

---

## 1. Stack tecnologico

| Ambito               | Scelta                                                                                                                                   | Motivo                                                                                                                                                    |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework            | **Next.js** (ultima stabile, App Router) + **React** + **TypeScript strict**                                                             | Richiesta                                                                                                                                                 |
| UI                   | **MUI** (+ `@mui/material-nextjs` per l'App Router, `@mui/icons-material`)                                                               | Richiesta                                                                                                                                                 |
| Motore mappa         | **MapLibre GL JS** tramite **`@vis.gl/react-maplibre`** (react-map-gl v8)                                                                | Open source, WebGL, vettoriale, export del canvas. Il wrapper React offre `<Source>`/`<Layer>` dichiarativi e accesso all'istanza per le parti imperative |
| Basemap              | **OpenFreeMap** (stili `liberty`, `positron`, `bright`)                                                                                  | Gratis, senza key né limiti. Tile OpenMapTiles con edifici, POI, nomi. Lo stile si può sostituire da config (es. MapTiler o self-hosting)                 |
| Disegno / editing    | **Terra Draw** + adapter MapLibre                                                                                                        | Modalità poligono, linea, mano libera, rettangolo, cerchio, select con drag dei vertici e midpoint. MIT, mantenuto                                        |
| Routing              | Adapter `RoutingProvider`: **FOSSGIS OSRM** (default), **OpenRouteService** (opzionale)                                                  | Percorsi che seguono la strada                                                                                                                            |
| Zone OSM da click    | **Overpass API** (proxy server-side) + `osmtogeojson`                                                                                    | Poligoni completi di piazze, edifici, parchi. Le tile vettoriali tagliano gli edifici ai bordi delle tile e non hanno le piazze come poligoni             |
| Ricerca luoghi       | **Photon** (komoot), con fallback **Nominatim**, via proxy                                                                               | Serve per centrare la mappa sull'evento. Photon supporta l'autocomplete                                                                                   |
| Geometria            | **Turf.js** (moduli singoli)                                                                                                             | nearest point on line, length, simplify, centroid/polylabel, ecc.                                                                                         |
| Stato                | **Zustand** + `zundo` (undo/redo) + middleware `persist`                                                                                 | Semplice, fuori dall'albero React (utile per gli handler della mappa), selettori granulari                                                                |
| Fetch / cache client | **TanStack Query**                                                                                                                       | Come da bulletproof-react: retry, dedup, cache delle risposte di routing e Overpass                                                                       |
| Validazione          | **Zod**                                                                                                                                  | Schema del progetto (import JSON), env, risposte delle API esterne                                                                                        |
| i18n                 | **next-intl**                                                                                                                            | Routing `/[locale]`, messaggi tipizzati                                                                                                                   |
| Export               | Canvas MapLibre + Canvas 2D (post-it/legenda) → PNG/JPEG/WebP; **jsPDF** per il PDF                                                      | Nessuna dipendenza server                                                                                                                                 |
| Qualità              | ESLint (flat config, `import/no-restricted-paths`), Prettier, **Vitest** + Testing Library, **MSW**, **Playwright**, Husky + lint-staged | Best practice di bulletproof-react                                                                                                                        |

---

## 2. Architettura (bulletproof-react adattato a Next App Router)

```
src/
  app/                        # solo routing Next + composizione
    [locale]/
      layout.tsx              # provider (MUI theme, QueryClient, next-intl)
      page.tsx                # editor (mappa caricata con dynamic(..., { ssr:false }))
    api/
      route/[provider]/[profile]/route.ts   # proxy routing (OSRM/ORS), cache, rate-limit soft
      overpass/route.ts                     # proxy Overpass "is_in" sul punto cliccato
      geocode/route.ts                      # proxy Photon/Nominatim
  components/                 # UI condivisa e agnostica (ColorPicker, ConfirmDialog, Panel, Hotkey…)
  config/                     # env (Zod), costanti, definizione basemap, categorie POI
  features/
    map/          # MapCanvas, MapProvider (istanza), basemap switcher, controlli zoom/bussola
    poi/          # toggle categorie POI (filtri sui layer dello stile)
    search/       # barra di ricerca luoghi
    project/      # store, schema Zod, persistenza, migrazioni, import/export JSON
    drawing/      # integrazione Terra Draw, toolbar strumenti, gestione modalità
    zones/        # zone: rendering, stile, etichette, selezione OSM da click
    routes/       # percorsi: freehand/polilinea/snapped, waypoint, frecce, routing adapter
    notes/        # post-it: marker HTML trascinabili + linea di collegamento
    layers-panel/ # lista elementi, visibilità, lock, ordine, rinomina
    export/       # immagine, PDF
  hooks/  lib/  stores/  types/  utils/  testing/
  messages/ it.json  en.json
```

**Regole**

- Ogni feature espone un `index.ts` pubblico. Le feature non si importano tra loro: la composizione avviene in `app/` o in componenti di pagina. Il vincolo è imposto da ESLint.
- **Lo store è l'unica fonte di verità.** Terra Draw si usa solo durante la creazione o modifica dell'elemento attivo. Gli elementi completati sono renderizzati da layer MapLibre nostri, generati dallo store. Così stile, ordine, visibilità ed export sono sotto il nostro controllo e non dipendono dal rendering interno di Terra Draw.
- Componenti piccoli e presentazionali. La logica sta in hook (`useRouteEditor`, `useZonePicker`…) e funzioni pure testabili (`insertWaypoint`, `reverseRoute`…).
- Import assoluti `@/…`, nessun barrel profondo, `"use client"` solo dove serve (tutta la parte mappa è client).

---

## 3. Modello dati (JSON esportabile, versionato)

```ts
Project {
  schemaVersion: 1
  id, name, description?, author?, eventDate?, createdAt, updatedAt
  view: { center: [lng,lat], zoom, bearing, pitch }
  basemap: 'liberty' | 'positron' | 'bright'
  poi: Record<PoiCategory, boolean>
  elements: Element[]          // l'ordine dell'array è lo z-order
}

Element = Zone | Route | Note   // campi comuni: id, name?, visible, locked

Zone {
  type: 'zone'
  geometry: Polygon | MultiPolygon
  origin: 'polygon' | 'freehand' | 'rectangle' | 'circle' | 'osm'
  osmRef?: { type: 'way'|'relation', id, tags }   // per le zone da click
  style: { fillColor, fillOpacity, strokeColor, strokeWidth, strokeDash? }
  label: { show: boolean, color, size }
}

Route {
  type: 'route'
  mode: 'freehand' | 'polyline' | 'snapped'
  profile?: 'foot' | 'bike' | 'car'                // solo per 'snapped'
  waypoints?: [lng,lat][]                          // solo per 'snapped', ordinati = direzione
  legs?: LineString[]                              // cache delle tratte calcolate (n-1)
  geometry: LineString                             // geometria finale (concatenazione delle legs)
  style: { color, width, opacity, dash?, casing?: boolean,
           arrows: { enabled, spacing, size } }
}

Note {
  type: 'note'
  title, body
  position: [lng,lat]                              // posizione del post-it (si muove con la mappa)
  target?: { elementId } | { lngLat }              // zona/percorso o punto (es. un POI)
  style: { background, textColor, connectorColor, width }
}
```

- La geometria calcolata viene **salvata nel JSON**: all'import la mappa si ricostruisce identica senza richiamare il routing. Il ricalcolo avviene solo quando si modificano i waypoint.
- **Migrazioni**: `migrate(raw) → Project` in base a `schemaVersion`, poi `ProjectSchema.parse`. Gli errori di import si mostrano in modo leggibile.

---

## 4. Funzionalità e come le realizzo

### 4.1 Mappa, ricerca, POI

- Mappa a pieno schermo con toolbar strumenti (sinistra), pannello proprietà/livelli (destra, drawer MUI), barra superiore con nome del progetto, ricerca, export e lingua.
- Ricerca luoghi con autocomplete (Photon) → `flyTo`.
- **Toggle POI** per categoria: musei, monumenti/attrazioni, ristoranti/bar, negozi, trasporti, servizi (WC, farmacie, parcheggi), nomi di piazze/strade, nomi di quartieri, numeri civici. Si applicano `setLayoutProperty('visibility')` e `setFilter` sulle `class`/`subclass` OpenMapTiles dei layer POI e label dello stile. La mappatura categoria → filtri sta in `config/poi-categories.ts`.
- Switch basemap (chiara / colorata) e opzione "attenua basemap" (riduce saturazione e opacità) per far risaltare i disegni.

### 4.2 Zone

| Modalità                       | Implementazione                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Poligono                       | Terra Draw `polygon`                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Mano libera                    | Terra Draw `freehand` (poligono), seguito da `turf.simplify` per alleggerire                                                                                                                                                                                                                                                                                                                                                           |
| Rettangolo / cerchio           | Terra Draw `rectangle`, `circle` (bonus a costo zero)                                                                                                                                                                                                                                                                                                                                                                                  |
| **Click su piazza o edificio** | Click → `/api/overpass` con query `is_in(lat,lon)` + `way(around:0)` filtrata su `place=square`, `highway=pedestrian` + `area=yes`, `building`, `leisure`, `amenity`, `landuse`… → conversione GeoJSON. Se ci sono più candidati (es. edificio dentro un parco) compare un menu con anteprima al passaggio del mouse, ordinato dal più piccolo. Durante l'attesa si mostra un'evidenziazione istantanea dell'edificio presa dalle tile |

- Ogni zona ha nome opzionale (etichetta al centro con `polylabel`), colore di riempimento e bordo, opacità, spessore e tratteggio.
- Modifica successiva: selezione → Terra Draw `select` (drag dei vertici, midpoint per aggiungerne). Una zona OSM modificata diventa `origin: 'polygon'`.

### 4.3 Percorsi

| Modalità                | Implementazione                                                                                                                                                                                     |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mano libera             | Terra Draw freehand-linestring (se non è disponibile nella versione corrente, modalità custom che campiona `pointermove`), poi simplify                                                             |
| Polilinea               | Terra Draw `linestring`                                                                                                                                                                             |
| **Su strada (snapped)** | Strumento custom (non Terra Draw): ogni click aggiunge un waypoint, lo aggancia alla strada (`/nearest`) e calcola la tratta dal waypoint precedente (`/route`, `geometries=geojson&overview=full`) |

**Editing dei percorsi su strada**

- **Direzione** = ordine dei waypoint. **Inverti** inverte waypoint e geometria. Con il profilo auto le tratte vengono ricalcolate (sensi unici); a piedi basta invertire.
- **Inserire un punto tra due esistenti**: click o drag sulla linea → `nearestPointOnLine` individua la tratta _i_ → nuovo waypoint in posizione _i+1_ → si ricalcolano **solo** le due tratte adiacenti.
- **Trascinare un waypoint**: ricalcolo delle due tratte adiacenti, con debounce e anteprima tratteggiata durante il drag.
- **Eliminare un waypoint**: le due tratte vengono fuse in una e ricalcolate.
- Waypoint visibili solo quando il percorso è selezionato. Inizio e fine hanno marker distinti.
- Profilo cambiabile in qualsiasi momento: tutte le tratte vengono ricalcolate.
- Se il routing fallisce o non risponde, la tratta diventa una linea retta tratteggiata, con avviso e pulsante "riprova".

**Frecce**: layer `symbol` con `symbol-placement: line`, icona freccia SDF generata e colorabile come il percorso, `symbol-spacing` e dimensione configurabili. Opzioni aggiuntive: freccia finale più grande, "casing" (bordo bianco) per la leggibilità, tratteggio.

**Info percorso**: lunghezza (`turf.length`) e tempo stimato per profilo, mostrati nel pannello e riportati nel PDF.

### 4.4 Post-it

- Marker HTML di MapLibre (componente React portato nel marker), **trascinabile liberamente**, con posizione geografica (resta al suo posto quando si fa pan o zoom).
- **Collegamento**: linea con punta di freccia dal bordo del post-it al punto più vicino della zona o del percorso target (o a un POI cliccato). È un layer GeoJSON che si aggiorna durante il drag.
- Creazione: strumento "Post-it" → click su una zona, un percorso o un punto → il post-it appare spostato di qualche decina di pixel e si apre in modifica.
- Titolo e testo multilinea, colore di sfondo, testo e collegamento, larghezza. Opzione "scala con lo zoom" o dimensione fissa.

### 4.5 Gestione elementi

- **Pannello livelli**: lista con icona del tipo, nome modificabile inline, occhio (visibilità), lucchetto, drag & drop per l'ordine, duplica, elimina.
- **Pannello proprietà** contestuale all'elemento selezionato, con color picker (MUI + palette predefinita accessibile + hex libero).
- **Undo/redo** (Ctrl+Z / Ctrl+Shift+Z) su tutte le modifiche allo store.
- Scorciatoie: `V` seleziona, `Z` zona, `R` percorso, `N` post-it, `Esc` annulla lo strumento, `Del` elimina.

### 4.6 Persistenza locale

- Autosalvataggio (debounce 500 ms) del progetto corrente in **localStorage**.
- **Nota**: localStorage _sopravvive_ alla chiusura del browser, ma è legato a quel browser e dispositivo e si perde cancellando i dati del sito o usando la navigazione privata. L'avviso sarà quindi: "Il lavoro è salvato solo in questo browser. Esporta il JSON per non perderlo o per condividerlo." Compare come banner chiudibile e nel dialog "Nuovo progetto". Se preferisci che il contenuto sparisca davvero alla chiusura, si usa `sessionStorage`: è una riga di config.
- Controllo della quota (~5 MB) con messaggio se si supera (i percorsi lunghi pesano). Se serve in futuro: IndexedDB.
- Avviso `beforeunload` se ci sono modifiche non ancora esportate.

### 4.7 Export / import

- **Immagine PNG / JPEG / WebP**: dialog con formato, risoluzione (1×/2×/3× via `pixelRatio` temporaneo), area (vista corrente) e opzioni "includi titolo", "includi legenda". Dopo l'evento `idle`, il canvas MapLibre viene composto su un canvas 2D in cui post-it, legenda e attribuzione sono **ridisegnati in Canvas 2D** (niente screenshot del DOM, quindi risultato nitido e deterministico).
- **PDF** (jsPDF): A4/A3, verticale/orizzontale. Intestazione con nome del progetto, data dell'evento e descrizione, poi la mappa, la **legenda** (campione colore + nome di zone e percorsi), le info dei percorsi (lunghezza e tempo), i testi dei post-it e piè di pagina con attribuzione © OpenStreetMap / OpenFreeMap e data di generazione.
- **JSON**: download `nome-progetto.eventmap.json`. **Import** da pulsante o drag & drop sulla mappa, con validazione Zod, migrazione e conferma prima di sovrascrivere il progetto corrente.
- Bonus a basso costo: **export GeoJSON** degli elementi (per aprirli in altri GIS).

---

## 5. Route handler server-side (Vercel)

| Endpoint                                       | Upstream                                                                                                                                                                                               | Note                                                                                                                                         |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/route/[provider]/[profile]?coords=…` | FOSSGIS: `routing.openstreetmap.de/routed-{foot,bike,car}/route/v1/driving/…` (URL da verificare in fase 0) · ORS: `api.openrouteservice.org/v2/directions/{foot-walking,cycling-regular,driving-car}` | Key ORS solo in `ORS_API_KEY`. Provider di default da `ROUTING_PROVIDER`. Risposta normalizzata `{ legs: LineString[], distance, duration }` |
| `GET /api/route/.../nearest`                   | OSRM `/nearest` (ORS: snap endpoint)                                                                                                                                                                   | Aggancio del waypoint alla strada                                                                                                            |
| `GET /api/overpass?lat&lon`                    | `overpass-api.de` (fallback su un'altra istanza)                                                                                                                                                       | Query `is_in` filtrata, timeout 10 s, User-Agent identificativo                                                                              |
| `GET /api/geocode?q`                           | Photon, fallback Nominatim                                                                                                                                                                             | Rispetta la policy Nominatim (1 req/s, User-Agent)                                                                                           |

Su tutti: validazione Zod di input e output, `Cache-Control` / `revalidate` (Overpass e geocode sono cacheabili a lungo), errori normalizzati, rate limit soft in memoria. Lato client: TanStack Query con dedup e cache, debounce sugli input.

---

## 6. Fasi di sviluppo

| #   | Fase                   | Contenuto                                                                                                                                                                                                     | Esito verificabile                                                           |
| --- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| 0   | **Setup**              | Next + TS strict, MUI + tema, next-intl IT/EN, ESLint/Prettier/Husky, Vitest + MSW, Playwright, struttura cartelle, env Zod. Spike tecnico: URL FOSSGIS, freehand-linestring di Terra Draw, export del canvas | App vuota con lingua switchabile, CI verde                                   |
| 1   | **Mappa base**         | MapCanvas, basemap, ricerca, toggle POI, store progetto + autosave + banner avviso                                                                                                                            | Navigo, cerco un luogo, accendo e spengo i POI, ricaricando ritrovo la vista |
| 2   | **Zone manuali**       | Poligono, mano libera, rettangolo, cerchio, selezione, modifica, stile, etichette                                                                                                                             | Disegno e personalizzo zone                                                  |
| 3   | **Zone da click**      | Proxy Overpass, picker con candidati multipli                                                                                                                                                                 | Click su una piazza → zona evidenziata                                       |
| 4   | **Percorsi liberi**    | Polilinea, mano libera, frecce, inverti, stile                                                                                                                                                                | Percorso con frecce invertibili                                              |
| 5   | **Percorsi su strada** | Routing adapter (FOSSGIS + ORS), waypoint add/insert/drag/delete, profilo, fallback                                                                                                                           | Percorso che segue le vie, rifinibile                                        |
| 6   | **Post-it**            | Marker trascinabili, collegamento con freccia, stile                                                                                                                                                          | Post-it collegato che segue la zona                                          |
| 7   | **Gestione**           | Pannello livelli, proprietà, undo/redo, scorciatoie                                                                                                                                                           | Editing fluido di progetti complessi                                         |
| 8   | **Export / import**    | PNG/JPEG/WebP, PDF con legenda, JSON + import + migrazioni, GeoJSON                                                                                                                                           | Esporto, reimporto e ottengo una mappa identica                              |
| 9   | **Rifinitura**         | Completamento traduzioni, accessibilità (focus, ARIA, contrasto palette), responsive tablet, test E2E dei flussi principali, deploy Vercel                                                                    | Versione 1.0 online                                                          |

Ogni fase termina con test unitari della logica pura (geometria, waypoint, schema/migrazioni, mapper delle API) e almeno uno scenario E2E.

---

## 7. Rischi e mitigazioni

- **Servizi pubblici gratuiti (FOSSGIS, Overpass, Photon) senza SLA** → proxy con cache, retry con backoff, messaggi chiari, fallback a linea retta per il routing, provider configurabili (ORS o self-hosting) senza toccare il codice delle feature.
- **Desktop-first**: il disegno a mano libera su mobile è scomodo. La v1 è ottimizzata per desktop e tablet, mentre su mobile la visualizzazione è garantita e l'editing è base.
- **Export WebGL**: serve `preserveDrawingBuffer` o la cattura nel frame di render. Lo verifico nella fase 0. Le tile OpenFreeMap hanno CORS aperto, quindi il canvas non è "tainted".
- **Attribuzione ODbL**: © OpenStreetMap va mostrato sempre in mappa e negli export (già previsto).
- **Dimensione del JSON** con molti percorsi lunghi → simplify configurabile sulle geometrie salvate.

---

## 8. Fuori scope v1 (possibili evoluzioni)

Link di condivisione (richiederebbe storage), collaborazione in tempo reale, icone e marker personalizzati, stampa multipagina, modalità "presentazione" in sola lettura, mappe offline.
