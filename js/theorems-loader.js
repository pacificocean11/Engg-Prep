// Lazy & Discipline-Split Loader for FE Theorems Data (replaces synchronous 8.4MB bundle)
(function() {
    window.THEOREMS_BY_DISCIPLINE = window.THEOREMS_BY_DISCIPLINE || {};
    const pending = {};

    const DISC_KEY_MAP = {
        'Mechanical': 'mechanical',
        'Civil': 'civil',
        'Electrical and Computer': 'electrical',
        'Chemical': 'chemical',
        'Industrial': 'industrial',
        'Environmental': 'environmental',
        'Other': 'other'
    };

    function normalizeDiscipline(raw) {
        if (!raw) return 'Mechanical';
        const d = String(raw).trim().toLowerCase();
        if (d.includes('mech')) return 'Mechanical';
        if (d.includes('civil')) return 'Civil';
        if (d.includes('elect') || d.includes('comp')) return 'Electrical and Computer';
        if (d.includes('chem')) return 'Chemical';
        if (d.includes('indus')) return 'Industrial';
        if (d.includes('env')) return 'Environmental';
        if (d.includes('other')) return 'Other';
        return 'Mechanical';
    }

    function loadSingle(discName) {
        const canonical = normalizeDiscipline(discName);
        if (Array.isArray(window.THEOREMS_BY_DISCIPLINE[canonical])) {
            return Promise.resolve(window.THEOREMS_BY_DISCIPLINE[canonical]);
        }
        if (pending[canonical]) return pending[canonical];

        const key = DISC_KEY_MAP[canonical] || 'mechanical';
        const p = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = `js/theorems_data/theorems_${key}.js?v=6`;
            script.async = true;
            script.onload = () => {
                delete pending[canonical];
                window.dispatchEvent(new CustomEvent('theorems-loaded', { detail: { discipline: canonical } }));
                resolve(window.THEOREMS_BY_DISCIPLINE[canonical] || []);
            };
            script.onerror = () => {
                delete pending[canonical];
                // Fallback to legacy monolithic file if split file is unavailable
                const fb = document.createElement('script');
                fb.src = 'js/fe-theorems-data.js?v=6';
                fb.async = true;
                fb.onload = () => resolve(window.THEOREMS_BY_DISCIPLINE[canonical] || []);
                fb.onerror = (err) => reject(err);
                document.head.appendChild(fb);
            };
            document.head.appendChild(script);
        });

        pending[canonical] = p;
        return p;
    }

    window.loadDisciplineTheorems = function(discipline) {
        if (discipline === 'all') {
            return Promise.all(Object.keys(DISC_KEY_MAP).map(loadSingle)).then(() => window.THEOREMS_BY_DISCIPLINE);
        }
        const target = (!discipline || discipline === 'current')
            ? (localStorage.getItem('enggtv_discipline') || 'Mechanical')
            : discipline;
        return loadSingle(target);
    };

    // Preload active discipline during browser idle time after initial page load
    const scheduleIdlePreload = () => {
        const run = () => {
            try {
                const activeDisc = localStorage.getItem('enggtv_discipline') || 'Mechanical';
                window.loadDisciplineTheorems(activeDisc);
            } catch (e) {}
        };
        if ('requestIdleCallback' in window) {
            window.requestIdleCallback(run, { timeout: 4000 });
        } else {
            setTimeout(run, 2500);
        }
    };

    if (document.readyState === 'complete') {
        scheduleIdlePreload();
    } else {
        window.addEventListener('load', scheduleIdlePreload, { once: true });
    }
})();
