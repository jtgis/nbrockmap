/* ==========================================================================
   app.js - Start-up and UI wiring
   ========================================================================== */

(function () {
    'use strict';

    let runId = 0;              // newer look-ups cancel older ones
    let filterKey = 'all';      // commodity filter on mineral occurrences

    document.addEventListener('DOMContentLoaded', () => {
        const map = RockMap.init();
        RockReport.init();
        RockSearch.init(onSearchPick);

        setupSplashScreen();
        setupLeftControls();
        setupLayersPanel();
        setupBottomBar();
        setupModals();
        setupKeyboard();

        // Layers that start on, as ticked in the panel
        document.querySelectorAll('[data-layer]').forEach(chk => {
            if (chk.checked) RockMap.toggleOverlay(chk.dataset.layer, true);
        });

        map.on('click', e => lookUp(e.latlng));
        document.getElementById('report-close').addEventListener('click', clearAll);

        openFromHash();
        window.addEventListener('hashchange', openFromHash);
    });

    // ---- Splash ----

    function setupSplashScreen() {
        const splash = document.getElementById('splash-screen');
        if (!splash) return;
        const enterBtn = document.getElementById('splash-enter');
        enterBtn.focus();
        splash.addEventListener('keydown', e => trapFocus(e, splash));
        enterBtn.addEventListener('click', () => {
            splash.classList.add('hidden');
            setTimeout(() => splash.remove(), 500);
        });
    }

    // ---- Looking up a spot ----

    async function lookUp(latlng) {
        const id = ++runId;
        RockMap.showClick(latlng);
        RockMap.showHighlights([]);
        togglePanel('layers-panel', false);
        RockReport.showLoading(latlng);
        const drillholesOn = RockMap.isOverlayOn('drillholes') && RockMap.getMap().getZoom() >= RockConfig.DRILLHOLES_MIN_ZOOM;
        try {
            const result = await RockIdentify.at(latlng, RockMap.getMap(), {
                filterKey,
                occurrences: RockMap.isOverlayOn('occurrences'),
                drillholes: drillholesOn
            });
            if (id !== runId) return;
            const hl = [];
            if (result.bedrock && RockMap.isOverlayOn('geology')) hl.push(tag(result.bedrock, 'unit'));
            result.claims.forEach(f => hl.push(tag(f, 'claim')));
            RockMap.showHighlights(hl);
            const f = RockConfig.FILTERS.find(x => x.key === filterKey);
            RockReport.render(result, { drillholesOn, occurrencesOn: RockMap.isOverlayOn('occurrences'), filterLabel: f && f.codes ? f.label : '' });
        } catch (err) {
            console.error(err);
            if (id === runId) RockReport.showError('The look-up failed. One of the government services may be down; please try again shortly.');
        }
    }

    function tag(feature, kind) {
        return { type: 'Feature', geometry: feature.geometry, properties: { _kind: kind } };
    }

    function onSearchPick(it) {
        if (it.kind === 'town') {
            RockMap.flyTo(it.latlng, 12);
            return;
        }
        const g = it.feature && it.feature.geometry;
        if (!g) { RockUtils.showToast('Could not load that result.'); return; }
        if (it.kind === 'claim') {
            RockMap.fitGeometry(g);
            let pt;
            try { pt = turf.pointOnFeature(it.feature).geometry.coordinates; } catch (e) { return; }
            lookUp(L.latLng(pt[1], pt[0]));
        } else {
            const ll = L.latLng(g.coordinates[1], g.coordinates[0]);
            RockMap.flyTo(ll, 14);
            RockMap.getMap().once('moveend', () => lookUp(ll));
        }
    }

    // A shared link looks like #46.12345,-66.12345,14
    function openFromHash() {
        const m = /^#(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)(?:,(\d{1,2}))?$/.exec(location.hash);
        if (!m) return;
        const ll = L.latLng(Number(m[1]), Number(m[2]));
        if (ll.lat < 43 || ll.lat > 49.5 || ll.lng < -70 || ll.lng > -62) return;
        const z = Math.min(18, Math.max(8, Number(m[3]) || 14));
        const map = RockMap.getMap();
        map.setView(ll, z);
        lookUp(ll);
    }

    function clearAll() {
        runId++;
        RockMap.clearSelection();
        RockReport.close();
        RockSearch.clear();
        if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    }

    // ---- Left controls ----

    function setupLeftControls() {
        document.getElementById('btn-reset').addEventListener('click', () => RockMap.resetView());
        document.getElementById('btn-zoom-in').addEventListener('click', () => RockMap.zoomIn());
        document.getElementById('btn-zoom-out').addEventListener('click', () => RockMap.zoomOut());
        document.getElementById('btn-layers').addEventListener('click', () => togglePanel('layers-panel'));
        document.getElementById('btn-locate').addEventListener('click', () => {
            if (!('geolocation' in navigator)) return;
            navigator.geolocation.getCurrentPosition(
                pos => RockMap.getMap().flyTo([pos.coords.latitude, pos.coords.longitude], 14, { duration: 0.8 }),
                () => RockUtils.showToast('Location not available', 3000)
            );
        });
    }

    // ---- Layers panel ----

    function setupLayersPanel() {
        document.getElementById('layers-close').addEventListener('click', () => togglePanel('layers-panel', false));
        setupCollapsible('toggle-basemap', 'basemap-section');
        setupCollapsible('toggle-geology', 'geology-section');
        setupCollapsible('toggle-minerals', 'minerals-section');
        setupCollapsible('toggle-other', 'other-section');

        document.querySelectorAll('input[name="basemap"]').forEach(r =>
            r.addEventListener('change', () => RockMap.switchBasemap(r.value)));
        document.querySelectorAll('[data-layer]').forEach(chk =>
            chk.addEventListener('change', () => RockMap.toggleOverlay(chk.dataset.layer, chk.checked)));

        const opacity = document.getElementById('geology-opacity');
        opacity.addEventListener('input', () => RockMap.setGeologyOpacity(Number(opacity.value) / 100));

        const sel = document.getElementById('commodity-filter');
        sel.innerHTML = RockConfig.FILTERS.map(f =>
            `<option value="${RockUtils.escapeHtml(f.key)}">${RockUtils.escapeHtml(f.label)}</option>`).join('');
        sel.addEventListener('change', () => {
            filterKey = sel.value;
            RockMap.setCommodityFilter(filterKey);
            const occ = document.querySelector('[data-layer="occurrences"]');
            if (occ && !occ.checked) { occ.checked = true; RockMap.toggleOverlay('occurrences', true); }
            document.getElementById('bb-filter').classList.toggle('active', filterKey !== 'all');
        });

        document.getElementById('occ-legend').innerHTML = RockConfig.GROUPS.map(g =>
            `<li><span class="occ-dot" style="background:${g.color}"></span>${RockUtils.escapeHtml(g.label)}</li>`).join('');
    }

    function togglePanel(panelId, open) {
        const panel = document.getElementById(panelId);
        if (typeof open === 'boolean') panel.classList.toggle('hidden', !open);
        else panel.classList.toggle('hidden');
    }

    function setupCollapsible(headerId, sectionId) {
        const header = document.getElementById(headerId);
        const section = document.getElementById(sectionId);
        if (!header || !section) return;
        header.addEventListener('click', () => {
            header.classList.toggle('collapsed');
            section.classList.toggle('collapsed-content');
        });
    }

    // ---- Bottom bar ----

    function setupBottomBar() {
        document.getElementById('bb-filter').addEventListener('click', () => {
            togglePanel('layers-panel', true);
            const header = document.getElementById('toggle-minerals');
            const section = document.getElementById('minerals-section');
            header.classList.remove('collapsed');
            section.classList.remove('collapsed-content');
            document.getElementById('commodity-filter').focus();
        });
        document.getElementById('bb-locate').addEventListener('click', () => {
            if (!('geolocation' in navigator)) { RockUtils.showToast('Location not available', 3000); return; }
            navigator.geolocation.getCurrentPosition(
                pos => {
                    const ll = L.latLng(pos.coords.latitude, pos.coords.longitude);
                    RockMap.getMap().setView(ll, Math.max(14, RockMap.getMap().getZoom()));
                    lookUp(ll);
                },
                () => RockUtils.showToast('Location not available', 3000)
            );
        });
        document.getElementById('bb-clear').addEventListener('click', clearAll);
        document.getElementById('bb-help').addEventListener('click', () => openModal('help-modal'));
    }

    // ---- Modals ----

    let lastFocus = null;

    function openModal(id) {
        lastFocus = document.activeElement;
        const m = document.getElementById(id);
        m.classList.remove('hidden');
        const btn = m.querySelector('.modal-close');
        if (btn) btn.focus();
    }

    function closeModal(id) {
        document.getElementById(id).classList.add('hidden');
        if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    function setupModals() {
        document.querySelectorAll('.modal-close').forEach(b =>
            b.addEventListener('click', () => closeModal(b.dataset.close)));
        document.querySelectorAll('.modal-overlay').forEach(o => {
            o.addEventListener('click', e => { if (e.target === o) closeModal(o.id); });
            o.addEventListener('keydown', e => trapFocus(e, o));
        });
    }

    function trapFocus(e, container) {
        if (e.key !== 'Tab') return;
        const f = container.querySelectorAll('a[href], button:not([disabled]), input, select, [tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }

    function setupKeyboard() {
        document.addEventListener('keydown', e => {
            if (e.key !== 'Escape') return;
            const modal = document.querySelector('.modal-overlay:not(.hidden)');
            if (modal) { closeModal(modal.id); return; }
            const layers = document.getElementById('layers-panel');
            if (!layers.classList.contains('hidden')) { layers.classList.add('hidden'); return; }
            clearAll();
        });
    }
})();
