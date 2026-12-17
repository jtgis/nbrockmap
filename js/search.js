/* ==========================================================================
   search.js - Find a mineral occurrence, a claim number or a town
   ========================================================================== */

const RockSearch = (function () {
    'use strict';

    let input, list, clearBtn;
    let items = [];
    let active = -1;
    let seq = 0;
    let onPick = () => {};

    function init(pickHandler) {
        onPick = pickHandler;
        input = document.getElementById('search-input');
        list = document.getElementById('search-results');
        clearBtn = document.getElementById('search-clear');

        input.addEventListener('input', RockUtils.debounce(run, 250));
        input.addEventListener('keydown', onKey);
        input.addEventListener('focus', () => { if (items.length) show(true); });
        clearBtn.addEventListener('click', () => { clear(); input.focus(); });
        list.addEventListener('click', e => {
            const el = e.target.closest('[data-idx]');
            if (el) pick(Number(el.dataset.idx));
        });
        document.addEventListener('click', e => {
            if (!e.target.closest('.search-box')) show(false);
        });
    }

    function clear() {
        seq++;
        input.value = '';
        items = [];
        list.innerHTML = '';
        show(false);
        clearBtn.hidden = true;
    }

    function show(on) { list.classList.toggle('hidden', !on); }

    // Only letters, digits, spaces and a few separators reach the WHERE clause
    function cleanTerm(raw) {
        return raw.toUpperCase().replace(/[^A-Z0-9 .,\-#/]/g, '').trim();
    }

    function fold(s) {
        return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    }

    function query(url, where, fields, limit) {
        return RockIdentify.run(L.esri.query({ url }).where(where).fields(fields).returnGeometry(true).limit(limit))
            .catch(() => null);
    }

    async function run() {
        const raw = input.value;
        const term = cleanTerm(raw);
        clearBtn.hidden = !raw;
        if (term.length < 2) { items = []; list.innerHTML = ''; show(false); return; }
        const mySeq = ++seq;

        const towns = RockMap.getCities()
            .filter(c => fold(c.name).includes(fold(raw.trim())))
            .slice(0, 4)
            .map(c => ({ kind: 'town', label: c.name, sub: 'Town', latlng: L.latLng(c.lat, c.lng) }));

        const jobs = [];
        if (term.length >= 3) {
            jobs.push(query(RockConfig.URLS.OCCURRENCES, `UPPER(NAME) LIKE '%${term}%'`,
                ['OBJECTID', 'URN', 'NAME', 'COMMODITIES'], 10).then(fs => (fs || []).map(f => ({
                    kind: 'occurrence',
                    label: f.properties.NAME || 'Occurrence',
                    sub: RockConfig.splitCommodities(f.properties.COMMODITIES).join(', ') || 'Mineral occurrence',
                    feature: f
                }))));
        }
        if (/^\d{1,10}$/.test(term)) {
            jobs.push(query(RockConfig.URLS.CLAIMS, `TENURE_NUMBER_ID = '${term}'`,
                ['OBJECTID', 'TENURE_NUMBER_ID'], 3).then(fs => (fs || []).map(f => ({
                    kind: 'claim', label: `Claim ${f.properties.TENURE_NUMBER_ID}`, sub: 'Mineral claim', feature: f
                }))));
            jobs.push(query(RockConfig.URLS.OCCURRENCES, `URN = ${Number(term)}`,
                ['OBJECTID', 'URN', 'NAME', 'COMMODITIES'], 1).then(fs => (fs || []).map(f => ({
                    kind: 'occurrence', label: f.properties.NAME || 'Occurrence',
                    sub: `Occurrence no. ${f.properties.URN}`, feature: f
                }))));
        }

        const found = (await Promise.all(jobs)).flat();
        if (mySeq !== seq) return;
        const all = found.filter(it => it.kind === 'claim')
            .concat(towns, found.filter(it => it.kind !== 'claim'));
        render(all.slice(0, 12), 'Nothing found. Try an occurrence name, a claim number or a town.');
    }

    function render(found, emptyText) {
        items = found;
        active = -1;
        const esc = RockUtils.escapeHtml;
        list.innerHTML = found.length
            ? found.map((it, i) => `
                <li class="search-item" data-idx="${i}" role="option">
                    <span class="search-pan">${esc(it.label)}</span>
                    <span class="search-loc">${esc(it.sub || '')}</span>
                </li>`).join('')
            : `<li class="search-empty">${esc(emptyText)}</li>`;
        show(true);
    }

    function onKey(e) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            if (!items.length) return;
            e.preventDefault();
            active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
            list.querySelectorAll('.search-item').forEach((n, i) => n.classList.toggle('active', i === active));
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (items.length) pick(active >= 0 ? active : 0);
        } else if (e.key === 'Escape') {
            show(false);
        }
    }

    function pick(i) {
        const it = items[i];
        if (!it) return;
        input.value = it.label;
        show(false);
        onPick(it);
    }

    return { init, clear };
})();
