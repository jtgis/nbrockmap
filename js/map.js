/* ==========================================================================
   map.js - Leaflet map, basemaps, overlays, place labels and highlights
   ========================================================================== */

const RockMap = (function () {
    'use strict';

    const C = () => RockConfig;
    const U = () => RockConfig.URLS;

    let map = null;
    const baseLayers = {};
    let currentBase = 'imagery';
    const overlays = {};
    let highlightLayer = null;
    let clickMarker = null;
    let geologyOpacity = 0.6;

    const NB_CENTER = [46.7, -66.2];
    const NB_BOUNDS = [[44.0, -69.5], [48.5, -62.0]];

    // ---- Init ----

    function init() {
        map = L.map('map', {
            center: NB_CENTER,
            zoom: 7,
            minZoom: 5,
            maxZoom: 19,
            zoomControl: false
        });
        map.fitBounds(NB_BOUNDS);

        // Draw order, bottom to top
        [['hillshadePane', 330], ['geologyPane', 340], ['linesPane', 350], ['claimsPane', 360],
         ['parcelsPane', 370], ['drillPane', 380], ['nbBoundaryPane', 405],
         ['highlightPane', 440], ['pointsPane', 460], ['cityLabelsPane', 650]]
            .forEach(([name, z]) => { map.createPane(name).style.zIndex = z; });

        baseLayers.street = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>',
            maxZoom: 19, maxNativeZoom: 19, crossOrigin: true
        });
        baseLayers.imagery = L.tileLayer(
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
            attribution: '&copy; Esri', maxZoom: 19, maxNativeZoom: 18, crossOrigin: true
        });
        baseLayers.imagery.addTo(map);

        fetchNBBoundary();
        addCityLabels();
        buildOverlays();

        highlightLayer = L.geoJSON(null, {
            pane: 'highlightPane',
            style: f => ({
                color: f.properties && f.properties._kind === 'claim' ? '#f97316' : '#fbbf24',
                weight: 3,
                dashArray: f.properties && f.properties._kind === 'claim' ? '6 5' : null,
                fill: false
            }),
            interactive: false
        }).addTo(map);

        return map;
    }

    // ---- Overlays ----

    function hillshadeRule() {
        return {
            rasterFunction: 'Colormap',
            rasterFunctionArguments: {
                ColorRamp: { type: 'algorithmic', algorithm: 'esriHSVAlgorithm', fromColor: [0, 0, 0, 255], toColor: [255, 255, 255, 255] },
                Raster: {
                    rasterFunction: 'Stretch',
                    rasterFunctionArguments: { StretchType: 5, DRA: true, UseGamma: false },
                    outputPixelType: 'U8',
                    variableName: 'Raster'
                }
            }
        };
    }

    function buildOverlays() {
        const u = U();

        overlays.hillshade = L.esri.imageMapLayer({
            url: u.HILLSHADE, opacity: 0.55, pane: 'hillshadePane', renderingRule: hillshadeRule()
        });

        overlays.geology = L.esri.dynamicMapLayer({
            url: u.GEOLOGY_SERVICE, layers: [2], opacity: geologyOpacity, pane: 'geologyPane'
        });
        overlays.faults = L.esri.dynamicMapLayer({
            url: u.GEOLOGY_SERVICE, layers: [1], opacity: 0.9, pane: 'linesPane'
        });
        overlays.contacts = L.esri.dynamicMapLayer({
            url: u.GEOLOGY_SERVICE, layers: [0], opacity: 0.7, pane: 'linesPane',
            minZoom: C().CONTACTS_MIN_ZOOM
        });

        overlays.claims = L.esri.dynamicMapLayer({
            url: u.CLAIMS_SERVICE, layers: [0], opacity: 0.55, pane: 'claimsPane'
        });

        overlays.drillholes = L.esri.dynamicMapLayer({
            url: u.DRILLHOLES_SERVICE, layers: [0], opacity: 1, pane: 'drillPane',
            minZoom: C().DRILLHOLES_MIN_ZOOM
        });

        overlays.parcels = L.esri.dynamicMapLayer({
            url: u.PAN_SERVICE, layers: [0], opacity: 0.8, pane: 'parcelsPane',
            minZoom: C().PARCELS_MIN_ZOOM
        });

        // Mineral occurrences are drawn in the browser so each one can be
        // coloured by what it holds and filtered by commodity.
        overlays.occurrences = L.esri.featureLayer({
            url: u.OCCURRENCES,
            fields: ['OBJECTID', 'URN', 'NAME', 'COMMODITIES'],
            pane: 'pointsPane',
            pointToLayer: (feature, latlng) => {
                const g = C().groupFor(feature.properties && feature.properties.COMMODITIES);
                return L.circleMarker(latlng, {
                    pane: 'pointsPane',
                    radius: 5.5,
                    color: '#0f172a',
                    weight: 1.2,
                    fillColor: g.color,
                    fillOpacity: 0.95,
                    bubblingMouseEvents: true
                });
            },
            onEachFeature: (feature, layer) => {
                const p = feature.properties || {};
                const esc = RockUtils.escapeHtml;
                const what = C().splitCommodities(p.COMMODITIES).join(', ');
                layer.bindTooltip(`<b>${esc(p.NAME || 'Mineral occurrence')}</b>${what ? `<br>${esc(what)}` : ''}`,
                    { direction: 'top', offset: [0, -4], className: 'occ-tooltip' });
            }
        });
    }

    function toggleOverlay(key, visible) {
        const layer = overlays[key];
        if (!layer) return;
        if (visible) layer.addTo(map); else map.removeLayer(layer);
    }

    function isOverlayOn(key) {
        return !!overlays[key] && map.hasLayer(overlays[key]);
    }

    function setGeologyOpacity(v) {
        geologyOpacity = v;
        if (overlays.geology) overlays.geology.setOpacity(v);
    }

    function setCommodityFilter(key) {
        if (overlays.occurrences) overlays.occurrences.setWhere(C().filterWhere(key));
    }

    // ---- NB outline ----

    async function fetchNBBoundary() {
        try {
            const geojson = await (await fetch(U().NB_OUTLINE)).json();
            L.geoJSON(geojson, {
                pane: 'nbBoundaryPane',
                style: { color: '#0b0f19', weight: 3, fill: false, opacity: 0.8 },
                interactive: false
            }).addTo(map);
        } catch (err) {
            console.warn('NB boundary fetch failed:', err);
        }
    }

    // ---- City / town labels (same list as the other nbapps.ca maps) ----

    const CITY_DATA = [
        ['Moncton', 46.0878, -64.7782, 79000], ['Saint John', 45.2733, -66.0633, 69000],
        ['Fredericton', 45.9636, -66.6431, 63000], ['Dieppe', 46.0842, -64.6877, 28500],
        ['Riverview', 46.0617, -64.8052, 20500], ['Miramichi', 47.0281, -65.5019, 17500],
        ['Quispamsis', 45.4319, -65.9469, 19500], ['Edmundston', 47.3730, -68.3251, 16000],
        ['Rothesay', 45.3830, -65.9965, 12000], ['Bathurst', 47.6186, -65.6517, 12000],
        ['Oromocto', 45.8491, -66.4828, 9500], ['Shediac', 46.2197, -64.5403, 7000],
        ['Campbellton', 48.0075, -66.6731, 6700], ['Sackville', 45.8960, -64.3688, 5500],
        ['Grand Bay-Westfield', 45.3629, -66.2306, 5200], ['Woodstock', 46.1527, -67.6016, 5200],
        ['Grand Falls', 47.0469, -67.7394, 5200], ['Memramcook', 46.0020, -64.5480, 5000],
        ['Tracadie', 47.5081, -64.9117, 4800], ['St. Stephen', 45.1942, -67.2756, 4500],
        ['Hampton', 45.5322, -65.8332, 4400], ['Sussex', 45.7221, -65.5060, 4300],
        ['Caraquet', 47.7943, -64.9386, 4200], ['Dalhousie', 48.0658, -66.3737, 2900],
        ['Shippagan', 47.7400, -64.7078, 2700], ['Bouctouche', 46.4711, -64.7400, 2400],
        ['Minto', 46.1480, -66.0840, 2400], ['Cap-Pelé', 46.2260, -64.2750, 2400],
        ['Saint-Quentin', 47.5120, -67.3920, 2100], ['St. Andrews', 45.0730, -67.0530, 2100],
        ['Perth-Andover', 46.7372, -67.7089, 1600], ['Florenceville-Bristol', 46.4448, -67.6170, 1600],
        ['Neguac', 47.2420, -65.0580, 1500], ['St. George', 45.1290, -66.8270, 1500],
        ['Petit-Rocher', 47.7900, -65.7130, 1400], ['Bas-Caraquet', 47.7860, -64.9730, 1400],
        ['Richibucto', 46.6770, -64.8710, 1300], ['Saint-Léonard', 47.1640, -67.9250, 1300],
        ['Hillsborough', 45.9190, -64.7630, 1300], ['Rogersville', 46.7370, -65.4380, 1200],
        ['Chipman', 46.1680, -65.8820, 1200], ['McAdam', 45.5940, -67.3250, 1100],
        ['Plaster Rock', 46.9108, -67.3949, 1100], ['Nackawic', 45.9960, -67.2510, 950],
        ['Hartland', 46.2990, -67.5150, 950], ['Kedgwick', 47.6450, -67.3430, 950],
        ['Blacks Harbour', 45.0520, -66.7880, 900], ['Rexton', 46.6490, -64.8750, 830],
        ['Doaktown', 46.5550, -66.1180, 800]
    ];

    function getCityZoomThreshold(pop) {
        if (pop >= 50000) return 6;
        if (pop >= 15000) return 7;
        if (pop >= 5000) return 8;
        if (pop >= 2000) return 9;
        return 10;
    }

    const cityMarkers = [];

    function addCityLabels() {
        CITY_DATA.forEach(([name, lat, lng, pop]) => {
            const marker = L.marker([lat, lng], {
                icon: L.divIcon({ className: 'city-marker-icon', iconSize: [0, 0] }),
                pane: 'cityLabelsPane',
                interactive: false,
                keyboard: false
            });
            marker.bindTooltip(`<span class="city-label">${name}</span>`,
                { permanent: true, direction: 'top', className: 'city-label-tooltip', offset: [0, 2] });
            marker._cityPop = pop;
            marker._cityThreshold = getCityZoomThreshold(pop);
            cityMarkers.push(marker);
        });
        map.on('moveend', updateCityVisibility);
        updateCityVisibility();
    }

    function updateCityVisibility() {
        const zoom = map.getZoom();
        const visible = cityMarkers.filter(m => {
            if (zoom >= m._cityThreshold && zoom < 14) return true;
            if (map.hasLayer(m)) map.removeLayer(m);
            return false;
        });
        visible.sort((a, b) => b._cityPop - a._cityPop);
        const placed = [];
        visible.forEach(m => {
            const pt = map.latLngToContainerPoint(m.getLatLng());
            if (placed.some(o => pt.distanceTo(o) < 80)) {
                if (map.hasLayer(m)) map.removeLayer(m);
            } else {
                if (!map.hasLayer(m)) m.addTo(map);
                placed.push(pt);
            }
        });
    }

    function getCities() {
        return CITY_DATA.map(([name, lat, lng, pop]) => ({ name, lat, lng, pop }));
    }

    // ---- Click marker and highlights ----

    function showClick(latlng) {
        if (clickMarker) map.removeLayer(clickMarker);
        clickMarker = L.marker(latlng, {
            icon: L.divIcon({ className: 'click-pin-icon', html: '<div class="click-pin"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }),
            interactive: false,
            keyboard: false,
            pane: 'cityLabelsPane'
        }).addTo(map);
    }

    function showHighlights(features) {
        highlightLayer.clearLayers();
        (features || []).forEach(f => { if (f && f.geometry) highlightLayer.addData(f); });
    }

    function clearSelection() {
        if (highlightLayer) highlightLayer.clearLayers();
        if (clickMarker) { map.removeLayer(clickMarker); clickMarker = null; }
    }

    // Leave room on the right for the report panel on wide screens
    function panelPadding() {
        return window.innerWidth > 900 ? [400, 0] : [0, 0];
    }

    function flyTo(latlng, zoom) {
        map.flyTo(latlng, Math.max(zoom || 14, map.getZoom()), { duration: 0.7 });
    }

    function fitGeometry(geojson) {
        const b = L.geoJSON(geojson).getBounds();
        if (b.isValid()) map.flyToBounds(b.pad(0.2), { duration: 0.6, maxZoom: 15, paddingBottomRight: panelPadding() });
    }

    // Ground distance of a few screen pixels at a point, for point queries
    function toleranceMeters(latlng) {
        const z = map.getZoom();
        const mpp = 40075016.686 * Math.cos(latlng.lat * Math.PI / 180) / Math.pow(2, z + 8);
        return Math.max(25, C().CLICK_TOLERANCE_PX * mpp);
    }

    // ---- Basic controls ----

    function switchBasemap(key) {
        if (!baseLayers[key] || key === currentBase) return;
        map.removeLayer(baseLayers[currentBase]);
        baseLayers[key].addTo(map);
        currentBase = key;
    }

    function resetView() { if (map) map.flyToBounds(NB_BOUNDS, { duration: 0.6 }); }
    function zoomIn() { if (map) map.zoomIn(); }
    function zoomOut() { if (map) map.zoomOut(); }

    return {
        init, toggleOverlay, isOverlayOn, setGeologyOpacity, setCommodityFilter,
        switchBasemap, resetView, zoomIn, zoomOut, getCities,
        showClick, showHighlights, clearSelection, flyTo, fitGeometry, toleranceMeters,
        getMap: () => map
    };
})();
