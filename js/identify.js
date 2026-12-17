/* ==========================================================================
   identify.js - What is at a spot: bedrock, claim, occurrences, drillholes
   ========================================================================== */

const RockIdentify = (function () {
    'use strict';

    const U = () => RockConfig.URLS;

    // Wrap an Esri Leaflet query in a promise
    function run(q) {
        return new Promise((resolve, reject) => {
            q.run((err, fc) => (err ? reject(err) : resolve((fc && fc.features) || [])));
        });
    }

    function distanceM(a, f) {
        const c = f.geometry && f.geometry.coordinates;
        if (!c) return Infinity;
        return a.distanceTo(L.latLng(c[1], c[0]));
    }

    async function bedrockAt(latlng, map) {
        const feats = await run(L.esri.query({ url: U().GEOLOGY_UNITS })
            .intersects(latlng)
            .fields(['OBJECTID', 'GROUP_', 'AGE', 'LITHOLOGY', 'FORMATION', 'KEY'])
            .simplify(map, 0.5)
            .precision(5)
            .limit(3));
        return feats[0] || null;
    }

    async function claimsAt(latlng) {
        const feats = await run(L.esri.query({ url: U().CLAIMS })
            .intersects(latlng)
            .fields(['OBJECTID', 'TENURE_NUMBER_ID', 'TENURE_TYPE_CODE', 'ENTRY_TIMESTAMP', 'UPDATE_TIMESTAMP', 'SHAPE.AREA'])
            .precision(6)
            .limit(5));
        return feats;
    }

    async function pointsNear(url, fields, latlng, meters, limit) {
        const feats = await run(L.esri.query({ url })
            .nearby(latlng, meters)
            .fields(fields)
            .limit(50));
        feats.forEach(f => { f._dist = distanceM(latlng, f); });
        feats.sort((a, b) => a._dist - b._dist);
        return feats.slice(0, limit);
    }

    /**
     * Look up everything at a spot. Each part is asked for on its own, so
     * one service being down still leaves the others in the result.
     * occurrenceWhere: the commodity filter in use, so hidden sites are skipped.
     */
    async function at(latlng, map, opts) {
        const o = opts || {};
        const tol = RockMap.toleranceMeters(latlng);
        const jobs = {
            bedrock: bedrockAt(latlng, map),
            claims: claimsAt(latlng),
            occurrences: o.occurrences === false ? Promise.resolve([])
                : pointsNear(U().OCCURRENCES, ['OBJECTID', 'URN', 'NAME', 'COMMODITIES', 'MIN_OCCR_URL'], latlng, tol, 6)
                    .then(fs => fs.filter(f => matchesFilter(f, o.filterKey))),
            drillholes: o.drillholes === false ? Promise.resolve([])
                : pointsNear(U().DRILLHOLES, ['*'], latlng, tol, 5)
        };
        const keys = Object.keys(jobs);
        const settled = await Promise.allSettled(keys.map(k => jobs[k]));
        const out = { latlng, errors: [] };
        settled.forEach((r, i) => {
            const k = keys[i];
            if (r.status === 'fulfilled') out[k] = r.value;
            else { out[k] = k === 'bedrock' ? null : []; out.errors.push(k); console.warn(k, r.reason); }
        });
        return out;
    }

    function matchesFilter(feature, key) {
        const f = RockConfig.FILTERS.find(x => x.key === key);
        if (!f || !f.codes) return true;
        const codes = RockConfig.splitCommodities(feature.properties && feature.properties.COMMODITIES);
        return f.codes.some(c => codes.includes(c));
    }

    return { at, run };
})();
