/* ==========================================================================
   report.js - The "what's here" panel
   ========================================================================== */

const RockReport = (function () {
    'use strict';

    const U = RockUtils;
    const C = RockConfig;
    const esc = U.escapeHtml;

    let panel, body, titleEl, subEl, shareBtn;
    let currentLatLng = null;
    let legend = null;          // KEY -> data URI of the map swatch

    function init() {
        panel = document.getElementById('report-panel');
        body = document.getElementById('report-body');
        titleEl = document.getElementById('report-title');
        subEl = document.getElementById('report-subtitle');
        shareBtn = document.getElementById('report-share');
        shareBtn.addEventListener('click', share);
        loadLegend();
    }

    // Swatches for geological units, from the service's own legend
    async function loadLegend() {
        try {
            const data = await (await fetch(C.URLS.GEOLOGY_LEGEND)).json();
            const map = {};
            (data.layers || []).filter(l => l.layerId === 2).forEach(l => {
                (l.legend || []).forEach(item => {
                    const key = item.label || (item.values && item.values[0]);
                    if (key && item.imageData && /^image\/(png|jpeg)$/.test(item.contentType || 'image/png')) {
                        map[key] = `data:${item.contentType || 'image/png'};base64,${item.imageData}`;
                    }
                });
            });
            legend = map;
        } catch (e) {
            console.warn('Geology legend not loaded:', e);
        }
    }

    function open() { panel.classList.remove('hidden'); panel.setAttribute('aria-hidden', 'false'); }
    function close() { panel.classList.add('hidden'); panel.setAttribute('aria-hidden', 'true'); currentLatLng = null; }

    function setHeader(title, subtitle) {
        titleEl.textContent = title;
        subEl.textContent = subtitle || '';
        subEl.hidden = !subtitle;
    }

    function coordText(ll) {
        return `${U.fmt(ll.lat, 5)}, ${U.fmt(ll.lng, 5)}`;
    }

    function showLoading(latlng) {
        currentLatLng = latlng;
        shareBtn.disabled = true;
        setHeader('Looking up this spot…', coordText(latlng));
        body.innerHTML = '<div class="report-loading"><div class="spinner-ring"></div><p>Asking the geology, claims and mineral services…</p></div>';
        open();
    }

    function kv(label, value) {
        if (value == null || value === '') return '';
        return `<tr><th>${esc(label)}</th><td>${esc(value)}</td></tr>`;
    }

    function commodityChips(text) {
        const codes = C.splitCommodities(text);
        if (!codes.length) return '<span class="muted">No commodity listed</span>';
        return codes.map(c => `<span class="chip" title="${esc(C.commodityName(c))}">${esc(c)} <small>${esc(C.commodityName(c))}</small></span>`).join(' ');
    }

    function distText(m) {
        if (!isFinite(m)) return '';
        return m < 1000 ? `${U.fmt(m, 0)} m away` : `${U.fmt(m / 1000, 1)} km away`;
    }

    function bedrockSection(f) {
        if (!f) {
            return `<section class="report-section"><h4>Bedrock</h4><p class="muted-p">No mapped bedrock unit here (offshore, or outside the map).</p></section>`;
        }
        const p = f.properties || {};
        const sw = legend && p.KEY && legend[p.KEY]
            ? `<img class="unit-swatch" src="${esc(legend[p.KEY])}" alt="">` : '';
        return `<section class="report-section">
            <h4>Bedrock</h4>
            <div class="unit-head">${sw}<div><b>${esc(p.LITHOLOGY || 'Unnamed unit')}</b>${p.KEY ? `<span class="muted"> · ${esc(p.KEY)}</span>` : ''}</div></div>
            <table class="report-table kv">
                ${kv('Age', p.AGE)}
                ${kv('Group', p.GROUP_)}
                ${kv('Formation', p.FORMATION)}
            </table>
        </section>`;
    }

    function claimSection(feats) {
        if (!feats.length) {
            return `<section class="report-section"><h4>Mineral claim</h4><p class="muted-p">No mineral claim recorded on this spot in the current data. Land here can still be private, a park or otherwise off-limits.</p></section>`;
        }
        const rows = feats.map(f => {
            const p = f.properties || {};
            const ha = Number(p['SHAPE.AREA']) / 10000;
            return `<table class="report-table kv claim-table">
                ${kv('Claim number', p.TENURE_NUMBER_ID)}
                ${kv('Area', isFinite(ha) && ha > 0 ? `${U.fmt(ha, 1)} ha (${U.fmt(ha * C.HA_TO_ACRES, 0)} ac)` : '')}
                ${kv('Recorded', U.fmtDate(p.ENTRY_TIMESTAMP))}
                ${kv('Last changed', U.fmtDate(p.UPDATE_TIMESTAMP))}
            </table>`;
        }).join('');
        return `<section class="report-section">
            <h4>Mineral claim</h4>
            <div class="claim-notice">
                <b>This ground is under an active mineral claim.</b> The claim holder has the right to explore for minerals here. Don't collect or dig without permission from the claim holder, and from the landowner if the land is private.
            </div>
            ${rows}
            <p class="small-p">Look the claim up by its number in <a href="${esc(C.URLS.NB_ECLAIMS)}" target="_blank" rel="noopener">NB e-CLAIMS</a>, the province's claims system.</p>
        </section>`;
    }

    function occurrenceSection(feats, filterLabel) {
        const title = 'Mineral occurrences nearby';
        if (!feats.length) {
            return `<section class="report-section"><h4>${title}</h4><p class="muted-p">None at this spot${filterLabel ? ` for ${esc(filterLabel)}` : ''}. Tap right on a coloured dot to see one.</p></section>`;
        }
        return `<section class="report-section"><h4>${title}</h4>${feats.map(f => {
            const p = f.properties || {};
            const link = C.occurrenceLink(p);
            const g = C.groupFor(p.COMMODITIES);
            return `<div class="occ-item">
                <div class="occ-head"><span class="occ-dot" style="background:${g.color}"></span><b>${esc(p.NAME || 'Unnamed occurrence')}</b><span class="muted occ-dist">${esc(distText(f._dist))}</span></div>
                <div class="occ-chips">${commodityChips(p.COMMODITIES)}</div>
                <div class="small-p">Occurrence no. ${esc(p.URN != null ? p.URN : '—')}${link ? ` · <a href="${esc(link)}" target="_blank" rel="noopener">NBGS record</a>` : ''}</div>
            </div>`;
        }).join('')}</section>`;
    }

    function drillholeSection(feats) {
        if (!feats.length) return '';
        return `<section class="report-section"><h4>Exploration drillholes nearby</h4>${feats.map(f => {
            const p = f.properties || {};
            const yr = Number(p.YEARDRILLED);
            const az = Number(p.AZIMUTHTRUE), dip = Number(p.DIP), len = Number(p.LENGTH_M), ob = Number(p.OVERBURDEN_M);
            return `<div class="occ-item">
                <div class="occ-head"><span class="occ-dot drill"></span><b>${esc(p.LABEL || 'Drillhole')}</b><span class="muted occ-dist">${esc(distText(f._dist))}</span></div>
                <table class="report-table kv">
                    ${kv('Year drilled', isFinite(yr) && yr > 0 ? String(yr) : '')}
                    ${kv('Length', isFinite(len) && len > 0 ? `${U.fmt(len, 1)} m` : '')}
                    ${kv('Azimuth / dip', isFinite(az) && isFinite(dip) ? `${U.fmt(az, 0)}° / ${U.fmt(dip, 0)}°` : '')}
                    ${kv('Overburden', isFinite(ob) && ob > 0 ? `${U.fmt(ob, 1)} m` : '')}
                    ${kv('Rock at surface', p.SURFACEROCK)}
                    ${kv('Core size', p.CORESIZE)}
                    ${kv('Grid', [p.GRIDNAME, p.GRIDLINE, p.GRIDSTATION].filter(Boolean).join(' · '))}
                    ${kv('Assessment report', p.REPT_NO)}
                    ${kv('Logs reported', p.LOGSREPORTED)}
                    ${kv('Notes', p.COMMENTS)}
                </table>
            </div>`;
        }).join('')}</section>`;
    }

    function render(result, opts) {
        const o = opts || {};
        if (!currentLatLng || !result.latlng.equals(currentLatLng)) return;
        const b = result.bedrock && result.bedrock.properties;
        setHeader(b && b.LITHOLOGY ? b.LITHOLOGY : 'This spot', coordText(result.latlng));

        let html = '';
        if (result.claims.length) html += claimSection(result.claims);
        html += bedrockSection(result.bedrock);
        if (o.occurrencesOn !== false) html += occurrenceSection(result.occurrences, o.filterLabel);
        if (o.drillholesOn) html += drillholeSection(result.drillholes);
        if (!result.claims.length) html += claimSection(result.claims);

        if (result.errors.length) {
            const names = { bedrock: 'bedrock geology', claims: 'mineral claims', occurrences: 'mineral occurrences', drillholes: 'drillholes' };
            html += `<section class="report-section"><ul class="report-notes"><li class="warn">These services did not answer, so this spot may be missing them: ${esc(result.errors.map(e => names[e] || e).join(', '))}. Please try again shortly.</li></ul></section>`;
        }

        html += `<p class="report-method">Bedrock is the provincial compilation map, drawn at a regional scale, so contacts can be off by hundreds of metres. Claims change daily; check NB e-CLAIMS before you go. Most minerals in New Brunswick belong to the Crown, and owning or visiting the land doesn't give a right to them. <a href="${esc(C.URLS.MINERAL_RULES)}" target="_blank" rel="noopener">Rules on mineral rights and access</a>.</p>`;

        body.innerHTML = html;
        shareBtn.disabled = false;
        open();
    }

    function showError(message) {
        body.innerHTML = `<p class="report-error">${esc(message)}</p>`;
    }

    async function share() {
        if (!currentLatLng) return;
        const url = location.href.split('#')[0] + `#${currentLatLng.lat.toFixed(5)},${currentLatLng.lng.toFixed(5)},${RockMap.getMap().getZoom()}`;
        try {
            if (navigator.share) { await navigator.share({ title: 'nbrockmap', url }); return; }
            await navigator.clipboard.writeText(url);
            U.showToast('Link copied', 2500);
        } catch (e) {
            if (e && e.name === 'AbortError') return;
            window.prompt('Copy this link:', url);
        }
    }

    return { init, showLoading, render, showError, close };
})();
