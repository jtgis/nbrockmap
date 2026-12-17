# nbrockmap

Bedrock geology, mineral occurrences, exploration drillholes and active mineral claims across New Brunswick, for rockhounds and prospectors, on one interactive map.

**Live:** [rocks.nbapps.ca](https://rocks.nbapps.ca) · **Source:** [github.com/jtgis/nbrockmap](https://github.com/jtgis/nbrockmap) · Part of [nbapps.ca](https://nbapps.ca)

> **Disclaimer:** This is an unofficial community project. Mineral claims are active tenure: collecting on claimed ground needs the claim holder's permission, and private land needs the landowner's permission too. Claims change daily, so check NB e-CLAIMS before you go. The bedrock map is a regional compilation and can be off by hundreds of metres.

---

## Features

- **What's here**: tap anywhere to see the bedrock unit (rock type, age, group and formation), any mineral claim on that spot, and nearby mineral occurrences.
- **Claim warning**: a spot on an active claim shows the claim number, area and dates, with a reminder that collecting there needs the holder's permission.
- **Mineral occurrences**: the province's recorded occurrence sites, each dot coloured by its main commodity, with a link to its New Brunswick Geological Surveys record.
- **Commodity filter**: show only gold, copper, tungsten, uranium or another commodity.
- **Exploration drillholes**: year, length, azimuth and dip, overburden, rock at surface and assessment report number.
- **Search**: by occurrence name or number, claim number, or town.
- **Here**: look up the spot you are standing on.
- **Share this spot**: a link that opens the same look-up.
- **Layers**: bedrock geology with an opacity slider, faults, unit contacts, LiDAR hillshade, mineral claims, drillholes and property parcels.
- **Place names and basemaps**: the NB boundary, city and town labels, Esri World Imagery (default) or OpenStreetMap.

## Data sources

| Source | Provider | What it provides |
|--------|----------|------------------|
| [Bedrock geology](https://gis-erd-der.gnb.ca/server/rest/services/OpenData/Bedrock_Geology/MapServer) | GNB Natural Resources and Energy Development (New Brunswick Geological Surveys) | Geological units, faults and contacts |
| [Mineral occurrences](https://gis-erd-der.gnb.ca/server/rest/services/OpenData/NBGS_Mineral_Occurrences_Venues_minerales/MapServer) | New Brunswick Geological Surveys | Mineral occurrence sites and commodities |
| [Mineral claims](https://gis-erd-der.gnb.ca/server/rest/services/OpenData/Mineral_Claims/MapServer) | GNB Natural Resources and Energy Development | Active mineral claims |
| [Exploration drillholes](https://gis-erd-der.gnb.ca/server/rest/services/OpenData/NBGS_Exploration_Drillholes/MapServer) | New Brunswick Geological Surveys | Drillhole locations and details |
| [GeoNB PAN parcels](https://geonb.snb.ca/arcgis/rest/services/GeoNB_SNB_Pan/MapServer) | Service New Brunswick | Property parcels |
| [GeoNB elevation](https://geonb.snb.ca/image/rest/services/Elevation) | GeoNB | LiDAR hillshade |
| [Canada Province Boundary](https://services6.arcgis.com/MgHatnn8VBHh0mIt/ArcGIS/rest/services/Canada_Province_Boundary/FeatureServer) | ArcGIS Online | New Brunswick boundary |
| [Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer) | Esri | Satellite basemap |
| [OpenStreetMap](https://www.openstreetmap.org/) | OpenStreetMap contributors | Street basemap |

The four geology and mineral services are the ones listed in the [GeoNB data catalogue](https://www.gnb.ca/en/campaign/geonb/data-catalogue.html). All data stays the property of its providers and is used under their terms.

## How it works

A static page on GitHub Pages with no server and no build step. The browser asks each government service directly:

1. **Map layers.** Bedrock geology, faults, contacts, claims, drillholes and parcels are drawn by the ArcGIS servers themselves (`export` images), so they keep the official colours. Mineral occurrences are fetched as points and drawn in the browser, so they can be coloured by commodity and filtered.
2. **What's here.** A tap sends four queries at once: the bedrock unit and any claim that contain the point, and the occurrences and drillholes within about 14 screen pixels of it. Each one stands alone, so if one service is down the others still show.
3. **Commodity filter.** `COMMODITIES` holds codes like `Ag, Cu, Zn`. The filter matches whole codes only, so `U` (uranium) doesn't pick up `Au` or `Cu`.
4. **Unit colours.** The swatch next to a bedrock unit comes from the geology service's own legend.

Built with:

- **[Leaflet 1.9.4](https://leafletjs.com/)**: the map.
- **[Esri Leaflet 3.0](https://esri.github.io/esri-leaflet/)**: ArcGIS queries and layers.
- **[Turf 6.5](https://turfjs.org/)**: a point inside a searched claim.
- **Vanilla JavaScript**: each file is a plain script that exposes one global (`RockMap`, `RockIdentify`, ...), so the page also works when opened straight from disk.

## Project structure

```
├── index.html          # page markup
├── favicon.svg         # tab icon
├── css/style.css       # the whole theme (shared nbapps.ca look)
└── js/
    ├── config.js       # service addresses, commodity names, colours and filters
    ├── utils.js        # shared helpers
    ├── map.js          # Leaflet map, overlays, place labels, highlights
    ├── identify.js     # what's at a tapped spot
    ├── search.js       # occurrence, claim and town search
    ├── report.js       # the "what's here" panel
    └── app.js          # start-up and UI wiring
```

## Running locally

Open `index.html` in a current browser, or serve the folder:

```bash
python3 -m http.server 8000    # then open http://localhost:8000
```

All data is fetched from public APIs at runtime, so you need an internet connection. Works in current Chrome, Firefox, Edge and Safari.

## Acknowledgements

- **New Brunswick Geological Surveys** and **GNB Natural Resources and Energy Development**, for publishing the geology, mineral occurrence, drillhole and claims data.
- **Service New Brunswick** and **GeoNB**, for the parcel and LiDAR data.
- **[NB Fire Map](https://fire.nbapps.ca)**, **[nbfloodmap](https://flood.nbapps.ca)** and **[nbtimbermap](https://timber.nbapps.ca)**, for the interface design and the place-name data.
- **Leaflet, Esri and Turf**, for the open-source libraries.
- **OpenStreetMap contributors**, for the street map.

## License

[MIT](LICENSE). The data belongs to its providers and is subject to their terms.
