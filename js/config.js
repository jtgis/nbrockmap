/* ==========================================================================
   config.js - Data source addresses, commodity names and colours
   ========================================================================== */

const RockConfig = (function () {
    'use strict';

    // GNB Natural Resources and Energy Development open data (New Brunswick
    // Geological Surveys), as listed in the GeoNB data catalogue.
    const OPEN_DATA = 'https://gis-erd-der.gnb.ca/server/rest/services/OpenData';
    const GEONB_IMG = 'https://geonb.snb.ca/image/rest/services/Elevation';

    const URLS = {
        // Bedrock geology: 0 contacts, 1 faults, 2 geological units (polygons)
        GEOLOGY_SERVICE: OPEN_DATA + '/Bedrock_Geology/MapServer',
        GEOLOGY_UNITS:   OPEN_DATA + '/Bedrock_Geology/MapServer/2',
        GEOLOGY_LEGEND:  OPEN_DATA + '/Bedrock_Geology/MapServer/legend?f=json',

        // Mineral occurrences (points, ~1,100 sites)
        OCCURRENCES: OPEN_DATA + '/NBGS_Mineral_Occurrences_Venues_minerales/MapServer/0',

        // Mineral claims (active tenure, updated continuously)
        CLAIMS_SERVICE: OPEN_DATA + '/Mineral_Claims/MapServer',
        CLAIMS:         OPEN_DATA + '/Mineral_Claims/MapServer/0',

        // Exploration drillholes (points)
        DRILLHOLES_SERVICE: OPEN_DATA + '/NBGS_Exploration_Drillholes/MapServer',
        DRILLHOLES:         OPEN_DATA + '/NBGS_Exploration_Drillholes/MapServer/0',

        // Property parcels (Service New Brunswick, via GeoNB)
        PAN_SERVICE: 'https://geonb.snb.ca/arcgis/rest/services/GeoNB_SNB_Pan/MapServer',

        // LiDAR hillshade (GeoNB)
        HILLSHADE: GEONB_IMG + '/DEM_Hillshade_Multi_MNE_Ombrage_Multiple/ImageServer',

        NB_OUTLINE: 'https://services6.arcgis.com/MgHatnn8VBHh0mIt/ArcGIS/rest/services/Canada_Province_Boundary/FeatureServer/2/query'
            + '?where=PRENAME%3D%27New%20Brunswick%27&outFields=PRENAME&outSR=4326&returnGeometry=true&f=geojson'
            + '&maxAllowableOffset=0.005&geometryPrecision=4',

        // Where people look up a claim's holder and status, and the rules
        NB_ECLAIMS: 'https://nbeclaims.gnb.ca/nbeclaims/',
        MINERAL_RULES: 'https://www.gnb.ca/en/topic/environment-resources/energy-mineral/mineral-ownership-access-use.html'
    };

    // Old links in the occurrence data point to this host; anything else is ignored
    const OCCURRENCE_LINK_PREFIX = /^https?:\/\/dnr-mrn\.gnb\.ca\/MineralOccurrence\//i;
    const OCCURRENCE_LINK_BASE = 'http://dnr-mrn.gnb.ca/MineralOccurrence/default.aspx?componentID=5&urn=';

    // Layers hidden below these zooms (they are dense or slow)
    const DRILLHOLES_MIN_ZOOM = 10;
    const CONTACTS_MIN_ZOOM = 10;
    const PARCELS_MIN_ZOOM = 12;

    // Click tolerance for points, in screen pixels
    const CLICK_TOLERANCE_PX = 14;

    const HA_TO_ACRES = 2.4710538;

    // ---- Commodities (codes used in the occurrence data) ----
    const COMMODITY_NAMES = {
        Ag: 'Silver', As: 'Arsenic', Au: 'Gold', Ba: 'Barium (barite)', Be: 'Beryllium',
        Bi: 'Bismuth', Co: 'Cobalt', Cu: 'Copper', F: 'Fluorine (fluorite)', Fe: 'Iron',
        In: 'Indium', Li: 'Lithium', Mg: 'Magnesium', Mn: 'Manganese', Mo: 'Molybdenum',
        MoS2: 'Molybdenite', Ni: 'Nickel', P: 'Phosphorus', Pb: 'Lead',
        PGE: 'Platinum group elements', REE: 'Rare earth elements', Sb: 'Antimony',
        Sn: 'Tin', Sr: 'Strontium', Th: 'Thorium', Ti: 'Titanium', U: 'Uranium',
        V: 'Vanadium', W: 'Tungsten', WO3: 'Tungsten (WO₃)', Y: 'Yttrium', Zn: 'Zinc'
    };

    // Map colour groups, checked in this order: the first group with a code
    // in the occurrence's list sets its colour.
    const GROUPS = [
        { key: 'gold',   label: 'Gold',                    color: '#facc15', codes: ['Au'] },
        { key: 'silver', label: 'Silver',                  color: '#e2e8f0', codes: ['Ag'] },
        { key: 'copper', label: 'Copper',                  color: '#f97316', codes: ['Cu'] },
        { key: 'base',   label: 'Lead and zinc',           color: '#60a5fa', codes: ['Pb', 'Zn'] },
        { key: 'rare',   label: 'Tungsten, moly, tin, antimony', color: '#a78bfa', codes: ['W', 'WO3', 'Mo', 'MoS2', 'Sn', 'Sb', 'Bi'] },
        { key: 'iron',   label: 'Iron and manganese',      color: '#dc2626', codes: ['Fe', 'Mn'] },
        { key: 'nickel', label: 'Nickel and cobalt',       color: '#22c55e', codes: ['Ni', 'Co'] },
        { key: 'other',  label: 'Other commodities',       color: '#f472b6', codes: null },
        { key: 'none',   label: 'No commodity listed',     color: '#94a3b8', codes: [] }
    ];

    // Choices for the commodity filter. Each lists the codes it matches.
    const FILTERS = [
        { key: 'all', label: 'All commodities', codes: null },
        { key: 'Au', label: 'Gold (Au)', codes: ['Au'] },
        { key: 'Ag', label: 'Silver (Ag)', codes: ['Ag'] },
        { key: 'Cu', label: 'Copper (Cu)', codes: ['Cu'] },
        { key: 'Pb', label: 'Lead (Pb)', codes: ['Pb'] },
        { key: 'Zn', label: 'Zinc (Zn)', codes: ['Zn'] },
        { key: 'Mo', label: 'Molybdenum (Mo)', codes: ['Mo', 'MoS2'] },
        { key: 'W',  label: 'Tungsten (W)', codes: ['W', 'WO3'] },
        { key: 'Sn', label: 'Tin (Sn)', codes: ['Sn'] },
        { key: 'Sb', label: 'Antimony (Sb)', codes: ['Sb'] },
        { key: 'Mn', label: 'Manganese (Mn)', codes: ['Mn'] },
        { key: 'Fe', label: 'Iron (Fe)', codes: ['Fe'] },
        { key: 'Ni', label: 'Nickel (Ni)', codes: ['Ni'] },
        { key: 'Co', label: 'Cobalt (Co)', codes: ['Co'] },
        { key: 'U',  label: 'Uranium (U)', codes: ['U'] },
        { key: 'F',  label: 'Fluorite (F)', codes: ['F'] },
        { key: 'Ba', label: 'Barite (Ba)', codes: ['Ba'] },
        { key: 'crit', label: 'Lithium, REE, PGE and other rare metals', codes: ['Li', 'Be', 'REE', 'Y', 'PGE', 'In', 'Ti', 'V', 'Th', 'Sr'] }
    ];

    function splitCommodities(text) {
        if (!text) return [];
        return [...new Set(String(text).split(',').map(s => s.trim()).filter(Boolean))];
    }

    function commodityName(code) {
        return COMMODITY_NAMES[code] || code;
    }

    function groupFor(text) {
        const codes = splitCommodities(text);
        if (!codes.length) return GROUPS[GROUPS.length - 1];
        for (const g of GROUPS) {
            if (g.codes && g.codes.some(c => codes.includes(c))) return g;
        }
        return GROUPS.find(g => g.key === 'other');
    }

    // SQL for one filter. Codes come only from the fixed list above, so they
    // are safe to put in the clause. COMMODITIES looks like "Ag, Cu, Zn".
    function filterWhere(key) {
        const f = FILTERS.find(x => x.key === key);
        if (!f || !f.codes) return '1=1';
        const parts = [];
        f.codes.forEach(c => {
            if (!/^[A-Za-z0-9]+$/.test(c)) return;
            parts.push(`COMMODITIES = '${c}'`, `COMMODITIES LIKE '${c},%'`,
                `COMMODITIES LIKE '%, ${c}'`, `COMMODITIES LIKE '%, ${c},%'`);
        });
        return parts.length ? parts.join(' OR ') : '1=1';
    }

    function occurrenceLink(p) {
        const url = p && p.MIN_OCCR_URL ? String(p.MIN_OCCR_URL).trim() : '';
        if (OCCURRENCE_LINK_PREFIX.test(url)) return url;
        const urn = Number(p && p.URN);
        return Number.isInteger(urn) && urn > 0 ? OCCURRENCE_LINK_BASE + urn : '';
    }

    return {
        URLS, DRILLHOLES_MIN_ZOOM, CONTACTS_MIN_ZOOM, PARCELS_MIN_ZOOM, CLICK_TOLERANCE_PX,
        HA_TO_ACRES, COMMODITY_NAMES, GROUPS, FILTERS,
        splitCommodities, commodityName, groupFor, filterWhere, occurrenceLink
    };
})();
