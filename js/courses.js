/**
 * FE Mechanical Video Courses Page
 * Uses the exact folder hierarchy from `Long Videos/` via `window.LONG_VIDEOS_COURSES`.
 */
(function() {
    'use strict';

    const WATCHED_STORAGE_KEY = 'enggtv_courses_watched_v1';
    const LAST_PLAYED_KEY = 'enggtv_courses_last_v1';

    const SUBJECT_META_BY_TITLE = {
        'math': { icon: 'functions', accent: 'from-rose-500/20 to-pink-500/10 text-[#be0055] dark:text-pink-400', tile: 'bg-rose-100 dark:bg-rose-950/60', group: 'math-science', desc: 'Foundational engineering mathematics: complex numbers, logarithms, analytic geometry, calculus, differential equations, linear algebra, and numerical methods.' },
        'mathematics': { icon: 'functions', accent: 'from-rose-500/20 to-pink-500/10 text-[#be0055] dark:text-pink-400', tile: 'bg-rose-100 dark:bg-rose-950/60', group: 'math-science', desc: 'Foundational engineering mathematics: complex numbers, logarithms, analytic geometry, calculus, differential equations, linear algebra, and numerical methods.' },
        'probability and statistics': { icon: 'query_stats', accent: 'from-amber-500/20 to-orange-500/10 text-amber-600 dark:text-amber-400', tile: 'bg-amber-100 dark:bg-amber-950/60', group: 'math-science', desc: 'Probability distributions, central tendency, dispersion, expected value, regression, and goodness-of-fit analysis for FE exam problems.' },
        'ethics and professional practice': { icon: 'gavel', accent: 'from-emerald-500/20 to-teal-500/10 text-emerald-600 dark:text-emerald-400', tile: 'bg-emerald-100 dark:bg-emerald-950/60', group: 'math-science', desc: 'Codes of ethics, public health and safety, intellectual property, and societal responsibilities of professional engineers.' },
        'chemistry': { icon: 'science', accent: 'from-emerald-500/20 to-teal-500/10 text-emerald-600 dark:text-emerald-400', tile: 'bg-emerald-100 dark:bg-emerald-950/60', group: 'math-science', desc: 'Periodic table, chemical reactions, stoichiometry, equilibrium, acids and bases, and foundational chemistry.' },
        'chemistry and biology': { icon: 'science', accent: 'from-emerald-500/20 to-teal-500/10 text-emerald-600 dark:text-emerald-400', tile: 'bg-emerald-100 dark:bg-emerald-950/60', group: 'math-science', desc: 'Periodic table, chemical reactions, stoichiometry, equilibrium, acids and bases, and foundational biological systems.' },
        'safety, health, and environment': { icon: 'health_and_safety', accent: 'from-teal-500/20 to-emerald-500/10 text-teal-600 dark:text-teal-400', tile: 'bg-teal-100 dark:bg-teal-950/60', group: 'math-science', desc: 'Industrial hygiene, hazard identification, safety regulations, risk assessment, and environmental protection.' },
        'engineering economics': { icon: 'payments', accent: 'from-blue-500/20 to-indigo-500/10 text-blue-600 dark:text-blue-400', tile: 'bg-blue-100 dark:bg-blue-950/60', group: 'math-science', desc: 'Time value of money, cash flow types, cost breakdowns, depreciation, and economic project evaluation.' },
        'electricity and magnetism': { icon: 'bolt', accent: 'from-yellow-500/20 to-amber-500/10 text-yellow-600 dark:text-yellow-400', tile: 'bg-yellow-100 dark:bg-yellow-950/60', group: 'math-science', desc: 'Electrical fundamentals, DC & AC circuit analysis, impedance, transformers, motors, and generators.' },
        'statics': { icon: 'architecture', accent: 'from-purple-500/20 to-fuchsia-500/10 text-purple-600 dark:text-purple-400', tile: 'bg-purple-100 dark:bg-purple-950/60', group: 'mechanics', desc: 'Resultants of force systems, equilibrium of rigid bodies, frames and trusses, centroids, moments of inertia, and static friction.' },
        'dynamics, kinematics and vibrations': { icon: 'motion_photos_on', accent: 'from-pink-500/20 to-rose-500/10 text-[#be0055] dark:text-pink-400', tile: 'bg-pink-100 dark:bg-pink-950/60', group: 'mechanics', desc: 'Particle & rigid body kinematics, Newton’s second law, work-energy, impulse-momentum, mechanisms, and vibrations.' },
        'mechanics of materials': { icon: 'compress', accent: 'from-orange-500/20 to-red-500/10 text-orange-600 dark:text-orange-400', tile: 'bg-orange-100 dark:bg-orange-950/60', group: 'mechanics', desc: 'Shear & moment diagrams, Mohr’s circle, axial/bending/torsional/shear stress, combined loading, deflection, and column buckling.' },
        'material properties and processing': { icon: 'layers', accent: 'from-teal-500/20 to-cyan-500/10 text-teal-600 dark:text-teal-400', tile: 'bg-teal-100 dark:bg-teal-950/60', group: 'mechanics', desc: 'Material properties, stress-strain behavior, ferrous & non-ferrous metals, phase diagrams, heat treating, and failure mechanisms.' },
        'fluid mechanics': { icon: 'water_drop', accent: 'from-cyan-500/20 to-sky-500/10 text-cyan-600 dark:text-cyan-400', tile: 'bg-cyan-100 dark:bg-cyan-950/60', group: 'thermo-fluids', desc: 'Fluid properties, fluid statics, energy & momentum, internal & external flow, compressible flow, and turbomachinery.' },
        'thermodynamics': { icon: 'local_fire_department', accent: 'from-red-500/20 to-orange-500/10 text-red-600 dark:text-red-400', tile: 'bg-red-100 dark:bg-red-950/60', group: 'thermo-fluids', desc: 'Ideal gases, pure substances, laws of thermodynamics, thermodynamic processes, power & refrigeration cycles, and psychrometrics.' },
        'thermodynamics and heat transfer': { icon: 'local_fire_department', accent: 'from-red-500/20 to-orange-500/10 text-red-600 dark:text-red-400', tile: 'bg-red-100 dark:bg-red-950/60', group: 'thermo-fluids', desc: 'Ideal gases, pure substances, laws of thermodynamics, thermodynamic cycles, psychrometrics, plus conduction, convection, and radiation heat transfer.' },
        'heat transfer': { icon: 'thermostat', accent: 'from-amber-500/20 to-rose-500/10 text-amber-600 dark:text-amber-400', tile: 'bg-amber-100 dark:bg-amber-950/60', group: 'thermo-fluids', desc: 'Conduction, convection, radiation heat transfer, transient processes, and heat exchanger analysis.' },
        'measurement, instrumentation and controls': { icon: 'tune', accent: 'from-indigo-500/20 to-violet-500/10 text-indigo-600 dark:text-indigo-400', tile: 'bg-indigo-100 dark:bg-indigo-950/60', group: 'design-controls', desc: 'Sensors and transducers, control systems, dynamic system response, and measurement uncertainty.' },
        'measurements, instrumentation and controls': { icon: 'tune', accent: 'from-indigo-500/20 to-violet-500/10 text-indigo-600 dark:text-indigo-400', tile: 'bg-indigo-100 dark:bg-indigo-950/60', group: 'design-controls', desc: 'Sensors and transducers, control systems, dynamic system response, and measurement uncertainty.' },
        'mechanical design and analysis': { icon: 'precision_manufacturing', accent: 'from-slate-500/20 to-zinc-500/10 text-slate-700 dark:text-slate-300', tile: 'bg-slate-200 dark:bg-slate-800', group: 'design-controls', desc: 'Stress analysis of machine elements, failure theories, springs, pressure vessels, bearings, power transmission, and GD&T.' },
        'surveying': { icon: 'explore', accent: 'from-emerald-500/20 to-teal-500/10 text-emerald-600 dark:text-emerald-400', tile: 'bg-emerald-100 dark:bg-emerald-950/60', group: 'mechanics', desc: 'Angles, distances, leveling, traversing, area and volume computations, and construction surveying.' },
        'construction engineering': { icon: 'engineering', accent: 'from-amber-500/20 to-orange-500/10 text-amber-600 dark:text-amber-400', tile: 'bg-amber-100 dark:bg-amber-950/60', group: 'design-controls', desc: 'Project scheduling, network analysis, resource management, construction operations, and quality control.' }
    };

    function getSubjectMeta(course) {
        const key = String((course && (course.cleanTitle || course.title)) || '')
            .replace(/^\d+\.\s*/, '')
            .trim()
            .toLowerCase();
        return SUBJECT_META_BY_TITLE[key] || {
            icon: 'menu_book',
            accent: 'from-rose-500/20 to-pink-500/10 text-[#be0055]',
            tile: 'bg-rose-100 dark:bg-rose-950/60',
            group: 'math-science',
            desc: 'FE video course module.'
        };
    }

    const LECTURE_TILE_COLORS = [
        'bg-rose-500/90 text-white',
        'bg-amber-500/90 text-white',
        'bg-indigo-500/90 text-white',
        'bg-emerald-500/90 text-white',
        'bg-cyan-500/90 text-white',
        'bg-purple-500/90 text-white'
    ];

    const CATEGORY_CHIPS = [
        { id: 'all',             label: 'All Subjects',     icon: 'apps' },
        { id: 'with-videos',     label: 'Available Now',    icon: 'play_circle' },
        { id: 'math-science',    label: 'Math & Core',      icon: 'functions' },
        { id: 'mechanics',       label: 'Mechanics',        icon: 'architecture' },
        { id: 'thermo-fluids',   label: 'Thermo & Fluids',  icon: 'local_fire_department' },
        { id: 'design-controls', label: 'Design & Controls',icon: 'precision_manufacturing' }
    ];

    let state = {
        statusFilter: 'all',     // 'all' | 'active' | 'completed'
        categoryFilter: 'all',
        searchQuery: '',
        searchOpen: false,
        selectedCourseId: null,
        selectedVideoId: null,
        expandedChapters: new Set(),
        watchedMap: {},
        initialized: false
    };

    function loadWatchedMap() {
        try {
            const raw = localStorage.getItem(WATCHED_STORAGE_KEY);
            state.watchedMap = raw ? JSON.parse(raw) : {};
        } catch (e) {
            state.watchedMap = {};
        }
    }

    const TV_ACTIVITY_STORAGE_KEY = 'enggtv_tv_activity_v1';
    let _tvSyncTimer = null;

    function scheduleTvCloudSync() {
        if (_tvSyncTimer) clearTimeout(_tvSyncTimer);
        _tvSyncTimer = setTimeout(() => {
            _tvSyncTimer = null;
            if (typeof window.syncToFirebase === 'function' && window.state && window.state.user && window.state.user.username && window.state.user.username !== 'guest') {
                window.syncToFirebase();
            }
        }, 3000);
    }

    function logTvActivity(course, video, action) {
        if (!video || !video.id) return;
        try {
            const raw = localStorage.getItem(TV_ACTIVITY_STORAGE_KEY);
            const list = raw ? JSON.parse(raw) : [];
            const now = Date.now();
            // Deduplicate repeated 'play' events for the same video within 5 minutes
            if (action === 'play' && list.length > 0) {
                const recentPlay = list.find(item => item && item.videoId === video.id && item.action === 'play' && (now - (item.timestamp || 0)) < 5 * 60 * 1000);
                if (recentPlay) return;
            }
            const entry = {
                id: String(now),
                action: action || 'play',
                videoId: video.id,
                title: video.title || video.id,
                courseId: course ? course.id : '',
                subject: course ? (course.cleanTitle || course.title || '') : (video.subjectName || ''),
                chapter: video.chapterName || '',
                source: video.type === 'youtube' ? 'youtube' : 'local',
                timestamp: now
            };
            list.unshift(entry);
            localStorage.setItem(TV_ACTIVITY_STORAGE_KEY, JSON.stringify(list.slice(0, 100)));
            scheduleTvCloudSync();
        } catch (e) {}
    }

    function saveWatchedMap() {
        try {
            localStorage.setItem(WATCHED_STORAGE_KEY, JSON.stringify(state.watchedMap));
        } catch (e) {}
        scheduleTvCloudSync();
    }

    function loadLastPlayed() {
        try {
            const raw = localStorage.getItem(LAST_PLAYED_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (e) {
            return null;
        }
    }

    function saveLastPlayed(courseId, videoId) {
        try {
            localStorage.setItem(LAST_PLAYED_KEY, JSON.stringify({ courseId, videoId }));
        } catch (e) {}
    }

    const SUPPORTED_DISCIPLINES = new Set([
        'Mechanical',
        'Other',
        'Civil',
        'Chemical',
        'Environmental',
        'Industrial',
        'Electrical and Computer'
    ]);

    function normalizeDiscipline(raw) {
        const d = String(raw || '').trim().toLowerCase();
        if (d.includes('mech')) return 'Mechanical';
        if (d.includes('other')) return 'Other';
        if (d.includes('civil')) return 'Civil';
        if (d.includes('chem')) return 'Chemical';
        if (d.includes('env')) return 'Environmental';
        if (d.includes('ind')) return 'Industrial';
        if (d.includes('elec') || d.includes('ece')) return 'Electrical and Computer';
        return String(raw || '').trim();
    }

    function getActiveDiscipline() {
        const raw = localStorage.getItem('enggtv_discipline') ||
                    (window.state && window.state.user && window.state.user.discipline) ||
                    'Mechanical';
        return normalizeDiscipline(raw);
    }

    function isCoursesEnabledForDiscipline(disc) {
        const normalized = normalizeDiscipline(disc || getActiveDiscipline());
        return SUPPORTED_DISCIPLINES.has(normalized) &&
            (!window.LONG_VIDEOS_COURSES || Boolean(window.LONG_VIDEOS_COURSES[normalized]));
    }
    window.isCoursesEnabledForDiscipline = isCoursesEnabledForDiscipline;

    function updateCourseLabels(disc) {
        const normalized = normalizeDiscipline(disc || getActiveDiscipline());
        const displayDisc = normalized === 'Other' ? 'Other Disciplines' : (normalized || 'Mechanical');
        const label = `FE ${displayDisc} Video Library`;
        const navTitle = `FE ${displayDisc} Video Courses`;
        const facultySeries = `FE ${displayDisc} Video Course Series`;
        const subtitleEl = document.getElementById('courses-library-subtitle');
        if (subtitleEl) subtitleEl.textContent = label;
        const facultySubtitleEl = document.getElementById('courses-faculty-subtitle');
        if (facultySubtitleEl) facultySubtitleEl.textContent = facultySeries;
        const navItem = document.getElementById('bottom-nav-courses');
        if (navItem) navItem.setAttribute('title', navTitle);
    }

    window.updateCoursesNavVisibility = function(disc) {
        const navItem = document.getElementById('bottom-nav-courses');
        const enabled = isCoursesEnabledForDiscipline(disc);
        if (navItem) {
            if (enabled) {
                navItem.classList.remove('hidden');
            } else {
                navItem.classList.add('hidden');
            }
        }
        updateCourseLabels(disc);
        if (!enabled && window.state && window.state.currentPage === 'courses') {
            window.pauseCourseVideo();
            if (typeof window.navigateTo === 'function') {
                window.navigateTo('dashboard');
            }
        } else if (enabled && window.state && window.state.currentPage === 'courses' && state.initialized) {
            window.pauseCourseVideo();
            state.selectedCourseId = null;
            state.selectedVideoId = null;
            state.categoryFilter = 'all';
            window.initCoursesPage();
        }
    };

    function extractYouTubeId(video) {
        if (!video) return '';
        if (video.videoId) return video.videoId;
        const src = String(video.src || '');
        const match = src.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([A-Za-z0-9_-]{11})/);
        return match ? match[1] : '';
    }

    function isYouTubeVideo(video) {
        return Boolean(video && (video.type === 'youtube' || extractYouTubeId(video)));
    }

    function isInstructorVideo(video) {
        return Boolean(video && (video.source === 'instructor' || isYouTubeVideo(video)));
    }

    function getYouTubeEmbedUrl(video, autoPlay) {
        const ytId = extractYouTubeId(video);
        if (!ytId) return '';
        const originParam = (typeof window !== 'undefined' && window.location && /^https?:/.test(window.location.origin))
            ? `&origin=${encodeURIComponent(window.location.origin)}`
            : '';
        return `https://www.youtube.com/embed/${ytId}?rel=0&modestbranding=1&enablejsapi=1&cc_load_policy=1${originParam}${autoPlay ? '&autoplay=1' : ''}`;
    }

    window.pauseCourseVideo = function() {
        const videoEl = document.getElementById('course-video-player');
        if (videoEl && !videoEl.paused) {
            videoEl.pause();
        }
        const ytEl = document.getElementById('course-youtube-player');
        if (ytEl && ytEl.src && ytEl.contentWindow) {
            ytEl.contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":""}', '*');
        }
    };

    function getAllCourses() {
        const disc = getActiveDiscipline();
        const pool = (window.LONG_VIDEOS_COURSES && window.LONG_VIDEOS_COURSES[disc]) || [];
        return pool;
    }

    function getCourseProgress(course) {
        let watched = 0;
        const total = course.videoCount || 0;
        course.chapters.forEach(ch => {
            ch.videos.forEach(v => {
                if (state.watchedMap[v.id]) watched++;
            });
        });
        const pct = total > 0 ? Math.round((watched / total) * 100) : 0;
        const isCompleted = total > 0 && watched === total;
        const isActive = total > 0 && !isCompleted;
        return { watched, total, pct, isCompleted, isActive };
    }

    function getFilteredCourses() {
        const all = getAllCourses();
        const q = state.searchQuery.trim().toLowerCase();

        return all.filter(course => {
            const prog = getCourseProgress(course);
            const meta = getSubjectMeta(course);

            if (state.statusFilter === 'active' && !prog.isActive) return false;
            if (state.statusFilter === 'completed' && !prog.isCompleted) return false;

            if (state.categoryFilter === 'with-videos' && course.videoCount === 0) return false;
            if (state.categoryFilter !== 'all' && state.categoryFilter !== 'with-videos') {
                if (meta.group !== state.categoryFilter) return false;
            }

            if (q) {
                const matchCourse = course.title.toLowerCase().includes(q);
                const matchChapter = course.chapters.some(ch =>
                    ch.title.toLowerCase().includes(q) ||
                    ch.videos.some(v => v.title.toLowerCase().includes(q))
                );
                if (!matchCourse && !matchChapter) return false;
            }

            return true;
        });
    }

    function findVideoById(course, videoId) {
        if (!course || !videoId) return null;
        for (const ch of course.chapters) {
            for (const v of ch.videos) {
                if (v.id === videoId) return { chapter: ch, video: v };
            }
        }
        return null;
    }

    function getFirstVideoOfCourse(course) {
        if (!course) return null;
        for (const ch of course.chapters) {
            if (ch.videos.length > 0) {
                return { chapter: ch, video: ch.videos[0] };
            }
        }
        return null;
    }

    function getFlatCourseVideos(course) {
        const list = [];
        if (!course) return list;
        course.chapters.forEach(ch => {
            ch.videos.forEach(v => list.push({ chapter: ch, video: v }));
        });
        return list;
    }

    function expandRelevantChapters(course) {
        state.expandedChapters.clear();
        if (!course) return;
        course.chapters.forEach(ch => {
            if (ch.videos.length > 0) {
                state.expandedChapters.add(ch.id);
            }
        });
        // If no chapter has videos, expand the first 2 so structure is visible
        if (state.expandedChapters.size === 0) {
            course.chapters.slice(0, 2).forEach(ch => state.expandedChapters.add(ch.id));
        }
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function renderCategoryChips() {
        const container = document.getElementById('courses-category-chips');
        if (!container) return;
        const activeGroups = new Set(getAllCourses().map(c => getSubjectMeta(c).group));
        const visibleChips = CATEGORY_CHIPS.filter(
            chip => chip.id === 'all' || chip.id === 'with-videos' || activeGroups.has(chip.id)
        );
        container.innerHTML = visibleChips.map(chip => {
            const active = state.categoryFilter === chip.id;
            return `
                <button type="button" data-chip="${chip.id}"
                    class="courses-chip-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap border ${
                        active
                            ? 'bg-primary text-white border-primary shadow-sm'
                            : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-primary/40 hover:text-primary'
                    }">
                    <span class="material-symbols-outlined text-[15px]">${chip.icon}</span>
                    <span>${chip.label}</span>
                </button>
            `;
        }).join('');

        container.querySelectorAll('.courses-chip-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                state.categoryFilter = btn.getAttribute('data-chip');
                renderCategoryChips();
                renderCourseList();
            });
        });
    }

    function renderStatusTabs() {
        document.querySelectorAll('.courses-status-tab').forEach(tab => {
            const val = tab.getAttribute('data-status');
            const active = state.statusFilter === val;
            if (active) {
                tab.classList.add('text-slate-900', 'dark:text-white', 'border-primary');
                tab.classList.remove('text-slate-400', 'dark:text-slate-500', 'border-transparent');
            } else {
                tab.classList.remove('text-slate-900', 'dark:text-white', 'border-primary');
                tab.classList.add('text-slate-400', 'dark:text-slate-500', 'border-transparent');
            }
        });
    }

    function renderCourseList() {
        const listEl = document.getElementById('courses-list-container');
        if (!listEl) return;

        const courses = getFilteredCourses();

        if (courses.length === 0) {
            listEl.innerHTML = `
                <div class="p-8 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-900/40">
                    <span class="material-symbols-outlined text-4xl text-slate-400 mb-2">video_library</span>
                    <p class="text-sm font-bold text-slate-700 dark:text-slate-200">No matching courses</p>
                    <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-3">Try clearing your search or status filter.</p>
                    <button type="button" id="courses-reset-filters-btn" class="px-4 py-1.5 rounded-xl bg-primary text-white text-xs font-bold cursor-pointer hover:opacity-90">
                        Reset Filters
                    </button>
                </div>
            `;
            const resetBtn = document.getElementById('courses-reset-filters-btn');
            if (resetBtn) {
                resetBtn.addEventListener('click', () => {
                    state.statusFilter = 'all';
                    state.categoryFilter = 'all';
                    state.searchQuery = '';
                    const searchInput = document.getElementById('courses-search-input');
                    if (searchInput) searchInput.value = '';
                    renderStatusTabs();
                    renderCategoryChips();
                    renderCourseList();
                });
            }
            return;
        }

        listEl.innerHTML = courses.map(course => {
            const isSelected = course.id === state.selectedCourseId;
            const prog = getCourseProgress(course);

            const statusBadge = prog.total === 0
                ? `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-[11px] font-semibold">Coming Soon</span>`
                : prog.isCompleted
                    ? `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[11px] font-semibold"><span class="material-symbols-outlined text-[13px]">check_circle</span>Completed</span>`
                    : `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold">${course.chapterCount} chapters</span>`;

            const pct = prog.total > 0 ? Math.round((prog.watched / prog.total) * 100) : 0;

            return `
                <div data-course-id="${course.id}"
                    class="course-card-item group relative flex flex-col gap-2 px-3.5 py-3 rounded-xl border transition-all cursor-pointer overflow-hidden ${
                        isSelected
                            ? 'bg-primary/[0.06] dark:bg-primary/[0.14] border-primary/50 shadow-sm ring-1 ring-primary/20'
                            : 'bg-white/75 dark:bg-slate-900/50 border-slate-200/70 dark:border-slate-800/80 hover:border-primary/35 hover:bg-white dark:hover:bg-slate-800/75'
                    }">
                    <div class="flex items-start justify-between gap-2">
                        <h3 class="text-[13px] font-bold leading-snug transition-colors ${
                            isSelected
                                ? 'text-primary dark:text-pink-300'
                                : 'text-slate-900 dark:text-white group-hover:text-primary'
                        }">
                            ${escapeHtml(course.title)}
                        </h3>
                        ${isSelected ? '<span class="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 shrink-0"></span>' : ''}
                    </div>

                    <div class="flex items-center justify-between gap-2">
                        <div class="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            <span class="material-symbols-outlined text-[14px] text-amber-500" style="font-variation-settings:'FILL' 1;">play_circle</span>
                            <span>${prog.total > 0 ? `${prog.watched}/${prog.total} videos` : '0 videos'}</span>
                        </div>
                        ${statusBadge}
                    </div>
                    ${prog.total > 0 ? `
                        <div class="w-full h-1 rounded-full bg-slate-200/70 dark:bg-slate-800 overflow-hidden mt-0.5">
                            <div class="h-full rounded-full bg-gradient-to-r from-primary to-amber-500 transition-all duration-300" style="width: ${pct}%"></div>
                        </div>
                    ` : ''}
                </div>
            `;
        }).join('');

        const desktopHoverMq = window.matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)');
        let hoverPreviewTimer = null;

        listEl.querySelectorAll('.course-card-item').forEach(card => {
            card.addEventListener('click', () => {
                clearTimeout(hoverPreviewTimer);
                const cid = card.getAttribute('data-course-id');
                selectCourse(cid);
            });
        });

        // Desktop Horizontal Subject Tabs (Mega-Menu Top Bar)
        const topbarTabsEl = document.getElementById('courses-topbar-tabs');
        if (topbarTabsEl) {
            const allCourses = getAllCourses();
            const activePreviewId = state.previewCourseId || state.selectedCourseId;

            topbarTabsEl.innerHTML = allCourses.map(course => {
                const isSelected = course.id === state.selectedCourseId;
                const isPreviewed = course.id === activePreviewId && !isSelected;
                const prog = getCourseProgress(course);

                const btnClasses = isSelected
                    ? 'bg-primary text-white shadow-sm'
                    : isPreviewed
                        ? 'bg-primary/10 text-primary dark:text-pink-300'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/90 dark:hover:bg-slate-800/90 hover:text-slate-900 dark:hover:text-white';

                return `
                    <button type="button" data-course-id="${course.id}"
                        class="courses-topbar-tab shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${btnClasses}">
                        <span>${escapeHtml(course.title)}</span>
                        ${prog.total > 0 ? `<span class="text-[10px] font-semibold opacity-75">(${prog.watched}/${prog.total})</span>` : ''}
                    </button>
                `;
            }).join('');

            const drawerPanel = document.getElementById('courses-drawer-panel');
            const coursesSection = document.getElementById('courses');
            topbarTabsEl.querySelectorAll('.courses-topbar-tab').forEach(tab => {
                tab.addEventListener('click', (e) => {
                    e.stopPropagation();
                    clearTimeout(hoverPreviewTimer);
                    const cid = tab.getAttribute('data-course-id');
                    const isPinned = coursesSection && coursesSection.classList.contains('is-drawer-pinned');
                    const isAlreadyOpen = drawerPanel && drawerPanel.classList.contains('is-open');

                    if (!desktopHoverMq.matches) {
                        // Touch devices at >= 1024px (e.g. iPad): tap opens & previews subject, tapping same tab again closes
                        if (isAlreadyOpen && !isPinned && (state.previewCourseId || state.selectedCourseId) === cid) {
                            drawerPanel.classList.remove('is-open');
                            tab.blur();
                        } else {
                            if (drawerPanel) drawerPanel.classList.add('is-open');
                            previewCourseContent(cid);
                        }
                        return;
                    }

                    if (drawerPanel) drawerPanel.classList.add('is-open');
                    selectCourse(cid);
                });

                tab.addEventListener('mouseenter', () => {
                    if (!desktopHoverMq.matches) return;
                    const cid = tab.getAttribute('data-course-id');
                    if (drawerPanel) drawerPanel.classList.add('is-open');
                    if (!cid || cid === state.previewCourseId) return;
                    clearTimeout(hoverPreviewTimer);
                    hoverPreviewTimer = setTimeout(() => {
                        previewCourseContent(cid);
                    }, 50);
                });
            });

            if (typeof window.__updateCoursesTopbarArrows === 'function') {
                requestAnimationFrame(window.__updateCoursesTopbarArrows);
            }
        }
    }

    function updateTopbarTabHighlight() {
        const topbarTabsEl = document.getElementById('courses-topbar-tabs');
        if (!topbarTabsEl) return;
        const activePreviewId = state.previewCourseId || state.selectedCourseId;

        topbarTabsEl.querySelectorAll('.courses-topbar-tab').forEach(tab => {
            const cid = tab.getAttribute('data-course-id');
            const isSelected = cid === state.selectedCourseId;
            const isPreviewed = cid === activePreviewId && !isSelected;

            tab.classList.remove(
                'bg-primary', 'text-white', 'shadow-sm',
                'bg-primary/10', 'text-primary', 'dark:text-pink-300',
                'text-slate-600', 'dark:text-slate-300', 'hover:bg-slate-100/90',
                'dark:hover:bg-slate-800/90', 'hover:text-slate-900', 'dark:hover:text-white'
            );

            if (isSelected) {
                tab.classList.add('bg-primary', 'text-white', 'shadow-sm');
            } else if (isPreviewed) {
                tab.classList.add('bg-primary/10', 'text-primary', 'dark:text-pink-300');
            } else {
                tab.classList.add('text-slate-600', 'dark:text-slate-300', 'hover:bg-slate-100/90', 'dark:hover:bg-slate-800/90', 'hover:text-slate-900', 'dark:hover:text-white');
            }
        });
    }

    function previewCourseContent(courseId) {
        const courses = getAllCourses();
        const course = courses.find(c => c.id === courseId);
        if (!course) return;

        state.previewCourseId = course.id;
        updateTopbarTabHighlight();
        const contentTitleEl = document.getElementById('course-content-title');
        const contentSummaryEl = document.getElementById('course-content-summary');
        if (contentTitleEl) contentTitleEl.textContent = course.title;
        if (contentSummaryEl) contentSummaryEl.textContent = `${course.chapterCount} ch • ${course.videoCount} videos`;
        renderCourseContent(course);
    }

    function selectCourse(courseId, preferredVideoId) {
        const courses = getAllCourses();
        const course = courses.find(c => c.id === courseId) || courses[0];
        if (!course) return;

        state.selectedCourseId = course.id;
        state.previewCourseId = course.id;
        expandRelevantChapters(course);

        let targetVideo = preferredVideoId ? findVideoById(course, preferredVideoId) : null;
        if (!targetVideo) {
            targetVideo = getFirstVideoOfCourse(course);
        }
        state.selectedVideoId = targetVideo ? targetVideo.video.id : null;

        if (state.selectedVideoId) {
            saveLastPlayed(course.id, state.selectedVideoId);
        }

        renderCourseList();
        renderCourseDetail(false);
    }

    function selectVideo(videoId, autoPlay = true) {
        const courses = getAllCourses();
        const targetCourseId = state.previewCourseId || state.selectedCourseId;
        let course = courses.find(c => c.id === targetCourseId);
        let found = course ? findVideoById(course, videoId) : null;

        if (!found) {
            for (const c of courses) {
                const match = findVideoById(c, videoId);
                if (match) {
                    course = c;
                    found = match;
                    break;
                }
            }
        }
        if (!course || !found) return;

        if (autoPlay && window.EnggQuota && !window.EnggQuota.canWatchVideo(found.video.id)) {
            return;
        }

        const courseChanged = state.selectedCourseId !== course.id;
        state.selectedCourseId = course.id;
        state.previewCourseId = course.id;
        state.selectedVideoId = found.video.id;
        state.expandedChapters.add(found.chapter.id);
        saveLastPlayed(course.id, found.video.id);
        if (autoPlay) {
            if (window.EnggQuota) window.EnggQuota.recordVideoWatch(found.video.id);
            logTvActivity(course, found.video, 'play');
        }

        if (courseChanged) renderCourseList();
        renderCourseDetail(autoPlay);
    }

    // ── Dynamic Pre-Roll Intro Animation (Engg.tv) ─────────────────────
    const INTRO_VIDEO_SRC = 'engg%20tv%20intro%20animation.mp4';
    let _activeIntroCleanup = null;

    function cancelIntroPreRoll() {
        if (typeof _activeIntroCleanup === 'function') {
            const fn = _activeIntroCleanup;
            _activeIntroCleanup = null;
            fn();
        }
    }

    function playIntroPreRoll(containerEl, onDone) {
        cancelIntroPreRoll();
        if (!containerEl) {
            onDone();
            return;
        }

        // Ensure container can position the absolute overlay
        if (getComputedStyle(containerEl).position === 'static') {
            containerEl.style.position = 'relative';
        }

        let overlay = document.getElementById('course-intro-overlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'course-intro-overlay';
            overlay.style.cssText = 'position:absolute;inset:0;z-index:40;background:#000;display:flex;align-items:center;justify-content:center;';
            overlay.innerHTML = `
                <video id="course-intro-video" src="${INTRO_VIDEO_SRC}" muted playsinline preload="auto" style="width:100%;height:100%;object-fit:contain;background:#000;"></video>
                <button type="button" id="course-intro-skip-btn" style="position:absolute;bottom:16px;right:16px;z-index:41;padding:8px 16px;border-radius:9999px;background:rgba(15,23,42,0.82);color:#fff;border:1px solid rgba(255,255,255,0.28);font-size:12px;font-weight:700;cursor:pointer;backdrop-filter:blur(6px);letter-spacing:0.02em;transition:background 0.2s;">
                    Skip Intro →
                </button>
            `;
            containerEl.appendChild(overlay);
        }

        const introVid = overlay.querySelector('#course-intro-video');
        const skipBtn = overlay.querySelector('#course-intro-skip-btn');
        overlay.style.display = 'flex';

        let finished = false;
        let safetyTimer = null;

        const finish = (shouldInvoke) => {
            if (finished) return;
            finished = true;
            if (safetyTimer) clearTimeout(safetyTimer);
            introVid.removeEventListener('ended', handleEnd);
            introVid.removeEventListener('error', handleError);
            if (skipBtn) skipBtn.removeEventListener('click', handleSkip);
            try { introVid.pause(); } catch (e) {}
            overlay.style.display = 'none';
            if (_activeIntroCleanup === cancelOnly) _activeIntroCleanup = null;
            if (shouldInvoke && typeof onDone === 'function') onDone();
        };

        const cancelOnly = () => finish(false);
        const handleEnd = () => finish(true);
        const handleError = () => finish(true);
        const handleSkip = (e) => {
            if (e) e.stopPropagation();
            finish(true);
        };

        _activeIntroCleanup = cancelOnly;
        introVid.addEventListener('ended', handleEnd);
        introVid.addEventListener('error', handleError);
        if (skipBtn) skipBtn.addEventListener('click', handleSkip);

        // Safety timeout so users are never stuck if playback stalls
        safetyTimer = setTimeout(() => finish(true), 7500);

        try {
            introVid.currentTime = 0;
            introVid.defaultPlaybackRate = 2.0;
            introVid.playbackRate = 2.0;
            const p = introVid.play();
            if (p && typeof p.catch === 'function') {
                p.catch(() => finish(true));
            }
        } catch (e) {
            finish(true);
        }
    }

    function renderCourseDetail(autoPlay = false) {
        const courses = getAllCourses();
        const course = courses.find(c => c.id === state.selectedCourseId);
        if (!course) return;

        const meta = getSubjectMeta(course);
        const prog = getCourseProgress(course);
        const found = findVideoById(course, state.selectedVideoId);
        const activeVideo = found ? found.video : null;
        const activeChapter = found ? found.chapter : null;

        // 1. Video Player Area
        const playerEl = document.getElementById('course-video-player');
        let ytEl = document.getElementById('course-youtube-player');
        if (!ytEl && playerEl && playerEl.parentElement) {
            ytEl = document.createElement('iframe');
            ytEl.id = 'course-youtube-player';
            ytEl.title = 'Course Instructor Video';
            ytEl.className = 'hidden w-full h-full border-0 bg-black';
            ytEl.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
            ytEl.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
            ytEl.allowFullscreen = true;
            playerEl.parentElement.insertBefore(ytEl, playerEl.nextSibling);
        }
        const emptyPlayerEl = document.getElementById('course-player-empty');
        if (playerEl && emptyPlayerEl) {
            if (activeVideo && isYouTubeVideo(activeVideo) && ytEl) {
                if (typeof window.__loadKaraokeForVideo === 'function') window.__loadKaraokeForVideo(null);
                emptyPlayerEl.classList.add('hidden');
                playerEl.pause();
                playerEl.removeAttribute('src');
                playerEl.removeAttribute('data-video-id');
                playerEl.classList.add('hidden');
                ytEl.classList.remove('hidden');
                if (ytEl.getAttribute('data-video-id') !== activeVideo.id) {
                    ytEl.setAttribute('data-video-id', activeVideo.id);
                    const startYt = () => {
                        ytEl.src = getYouTubeEmbedUrl(activeVideo, autoPlay);
                    };
                    if (autoPlay) {
                        ytEl.removeAttribute('src');
                        playIntroPreRoll(playerEl.parentElement, startYt);
                    } else {
                        cancelIntroPreRoll();
                        startYt();
                    }
                } else if (!autoPlay) {
                    cancelIntroPreRoll();
                }
            } else if (activeVideo) {
                emptyPlayerEl.classList.add('hidden');
                if (ytEl) {
                    ytEl.removeAttribute('src');
                    ytEl.removeAttribute('data-video-id');
                    ytEl.classList.add('hidden');
                }
                playerEl.classList.remove('hidden');
                const videoChanged = playerEl.getAttribute('data-video-id') !== activeVideo.id;
                if (videoChanged) {
                    if (typeof window.__loadKaraokeForVideo === 'function') window.__loadKaraokeForVideo(null);
                    playerEl.setAttribute('data-video-id', activeVideo.id);
                    playerEl.preload = 'auto';
                    playerEl.src = activeVideo.src || '';
                    playerEl.load();
                    if (typeof window.__loadKaraokeForVideo === 'function') window.__loadKaraokeForVideo(activeVideo);
                } else if (typeof window.__loadKaraokeForVideo === 'function') {
                    window.__loadKaraokeForVideo(activeVideo);
                }
                if (autoPlay) {
                    // Preload happens above while the 5s intro animation plays
                    playerEl.pause();
                    playIntroPreRoll(playerEl.parentElement, () => {
                        const playPromise = playerEl.play();
                        if (playPromise && typeof playPromise.catch === 'function') {
                            playPromise.catch(() => {});
                        }
                    });
                } else {
                    cancelIntroPreRoll();
                }
            } else {
                cancelIntroPreRoll();
                if (typeof window.__loadKaraokeForVideo === 'function') window.__loadKaraokeForVideo(null);
                playerEl.pause();
                playerEl.removeAttribute('src');
                playerEl.removeAttribute('data-video-id');
                playerEl.classList.add('hidden');
                if (ytEl) {
                    ytEl.removeAttribute('src');
                    ytEl.removeAttribute('data-video-id');
                    ytEl.classList.add('hidden');
                }
                emptyPlayerEl.classList.remove('hidden');
            }
        }

        // 2. Details Header & Meta
        const breadcrumbEl = document.getElementById('course-detail-breadcrumb');
        const titleEl = document.getElementById('course-detail-title');
        const descEl = document.getElementById('course-detail-desc');
        const statsEl = document.getElementById('course-detail-stats');
        const watchBtn = document.getElementById('course-mark-watched-btn');
        const nextBtn = document.getElementById('course-next-video-btn');
        const contentSummaryEl = document.getElementById('course-content-summary');

        if (breadcrumbEl) {
            breadcrumbEl.textContent = activeChapter
                ? `${course.title}  ›  ${activeChapter.title}`
                : course.title;
        }
        if (titleEl) {
            titleEl.textContent = activeVideo ? activeVideo.title : course.title;
        }
        if (descEl) {
            descEl.textContent = meta.desc;
        }
        if (statsEl) {
            statsEl.innerHTML = `
                <span class="inline-flex items-center gap-1 text-amber-500 font-bold text-xs">
                    <span class="material-symbols-outlined text-[15px]" style="font-variation-settings:'FILL' 1;">star</span>
                    <span>${prog.watched}/${prog.total} Watched</span>
                </span>
                <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold">
                    <span class="material-symbols-outlined text-[14px]">folder_open</span>
                    ${course.chapterCount} Chapters
                </span>
                <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-bold">
                    Mechanical
                </span>
            `;
        }

        if (watchBtn) {
            if (activeVideo) {
                watchBtn.classList.remove('hidden');
                const isWatched = !!state.watchedMap[activeVideo.id];
                watchBtn.innerHTML = isWatched
                    ? `<span class="material-symbols-outlined text-[16px]">check_circle</span><span>Watched</span>`
                    : `<span class="material-symbols-outlined text-[16px]">radio_button_unchecked</span><span>Mark Watched</span>`;
                watchBtn.className = isWatched
                    ? 'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 cursor-pointer transition-all active:scale-95'
                    : 'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-primary/40 cursor-pointer transition-all active:scale-95';
            } else {
                watchBtn.classList.add('hidden');
            }
        }

        const flatVideos = getFlatCourseVideos(course);
        const currentIdx = activeVideo ? flatVideos.findIndex(item => item.video.id === activeVideo.id) : -1;
        if (nextBtn) {
            if (currentIdx >= 0 && currentIdx < flatVideos.length - 1) {
                nextBtn.classList.remove('hidden');
                nextBtn.disabled = false;
            } else {
                nextBtn.classList.add('hidden');
            }
        }

        const contentTitleEl = document.getElementById('course-content-title');
        if (contentTitleEl) {
            contentTitleEl.textContent = course.title;
        }
        if (contentSummaryEl) {
            contentSummaryEl.textContent = `${course.chapterCount} ch • ${course.videoCount} videos`;
        }

        // 3. Course Content (Folder Structure Preserved)
        renderCourseContent(course);
    }

    function renderCourseContent(course) {
        const container = document.getElementById('course-content-chapters');
        if (!container) return;

        container.innerHTML = course.chapters.map((chapter) => {
            const hasVideos = chapter.videos.length > 0;
            const watchedInChapter = chapter.videos.filter(v => state.watchedMap[v.id]).length;

            const videosHtml = hasVideos
                ? chapter.videos.map((video, vIdx) => {
                    const isPlaying = video.id === state.selectedVideoId;
                    const isWatched = !!state.watchedMap[video.id];
                    const isInstructor = isInstructorVideo(video);
                    const cardClasses = isPlaying
                        ? `bg-primary/[0.08] dark:bg-primary/[0.16] border-primary/50 shadow-sm${isInstructor ? ' border-l-[3px] border-l-amber-500' : ''}`
                        : isInstructor
                            ? 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-300/70 dark:border-amber-700/60 border-l-[3px] border-l-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                            : 'bg-white/70 dark:bg-slate-900/45 border-slate-200/70 dark:border-slate-800/80 hover:border-primary/35 hover:bg-white dark:hover:bg-slate-800/70';

                    const instructorAvatar = isInstructor
                        ? `<img src="${escapeHtml(video.avatar || 'assets/avatars/instructor.jpg')}" alt="Instructor" class="w-7 h-7 rounded-full object-cover object-center ring-2 ring-amber-400/70 shrink-0 shadow-sm">`
                        : '';

                    const watchedTick = isWatched
                        ? `<span class="material-symbols-outlined text-[16px] text-emerald-500 shrink-0" style="font-variation-settings:'FILL' 1;" title="Watched">check_circle</span>`
                        : '';

                    return `
                        <div data-video-id="${video.id}"
                            class="course-lecture-item group flex items-center gap-2.5 px-3 py-2.5 rounded-xl border transition-all cursor-pointer ${cardClasses}">
                            ${instructorAvatar}
                            <!-- Numbered Lecture Title -->
                            <div class="min-w-0 flex-1">
                                <h4 class="text-xs font-bold leading-snug transition-colors ${
                                    isPlaying
                                        ? 'text-primary dark:text-pink-300'
                                        : isWatched
                                            ? 'text-emerald-700 dark:text-emerald-400 group-hover:text-primary'
                                            : 'text-slate-800 dark:text-slate-100 group-hover:text-primary'
                                }">
                                    <span class="${isWatched && !isPlaying ? 'text-emerald-500/80 dark:text-emerald-400/80' : 'text-slate-400 dark:text-slate-500'} font-semibold mr-1">${vIdx + 1}.</span>${escapeHtml(video.title)}
                                </h4>
                            </div>

                            ${watchedTick}
                            <!-- Minimal Play/Pause Indicator -->
                            <button type="button" aria-label="Play ${escapeHtml(video.title)}"
                                class="w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-all ${
                                    isPlaying
                                        ? 'bg-primary text-white shadow-sm'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 group-hover:bg-primary group-hover:text-white'
                                }">
                                <span class="material-symbols-outlined text-[16px]" style="font-variation-settings:'FILL' 1;">
                                    ${isPlaying ? 'pause' : 'play_arrow'}
                                </span>
                            </button>
                        </div>
                    `;
                }).join('')
                : `
                    <div class="px-3 py-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-800/30 border border-dashed border-slate-200 dark:border-slate-700/60 text-[11px] text-slate-400 dark:text-slate-500">
                        No videos added yet.
                    </div>
                `;

            return `
                <div class="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white/75 dark:bg-slate-900/55 shadow-sm hover:shadow-md transition-all flex flex-col overflow-hidden">
                    <div class="p-3 pb-2.5 flex items-center justify-between gap-2 border-b border-slate-100/90 dark:border-slate-800/70 bg-slate-50/70 dark:bg-slate-800/40">
                        <span class="text-xs font-extrabold text-slate-900 dark:text-white leading-snug">
                            ${escapeHtml(chapter.title)}
                        </span>
                        <span class="px-2 py-0.5 rounded-lg text-[10px] font-black shrink-0 ${
                            hasVideos
                                ? 'bg-pink-500/10 text-[#be0055] dark:text-pink-300 border border-pink-500/20'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                        }">
                            ${hasVideos ? `${watchedInChapter}/${chapter.videos.length} videos` : '0 videos'}
                        </span>
                    </div>
                    <div class="p-2.5 pt-2 flex flex-col gap-1.5 flex-1">
                        ${videosHtml}
                    </div>
                </div>
            `;
        }).join('');

        container.querySelectorAll('.course-lecture-item').forEach(item => {
            item.addEventListener('click', () => {
                const vidId = item.getAttribute('data-video-id');
                if (vidId === state.selectedVideoId) {
                    const playerEl = document.getElementById('course-video-player');
                    if (playerEl && !playerEl.classList.contains('hidden')) {
                        if (playerEl.paused) playerEl.play().catch(() => {});
                        else playerEl.pause();
                    }
                } else {
                    selectVideo(vidId, true);
                }

                // Automatically retreat the top mega-menu on desktop unless pinned
                const coursesSection = document.getElementById('courses');
                const drawerPanel = document.getElementById('courses-drawer-panel');
                const drawerHandle = document.getElementById('courses-drawer-handle');
                if (drawerPanel && window.matchMedia('(min-width: 1024px)').matches) {
                    if (!coursesSection || !coursesSection.classList.contains('is-drawer-pinned')) {
                        drawerPanel.classList.remove('is-open');
                        if (drawerHandle) drawerHandle.setAttribute('aria-expanded', 'false');
                        if (drawerPanel.contains(document.activeElement)) {
                            document.activeElement.blur();
                        }
                    }
                }
            });
        });
    }

    function wireControls() {
        // Status tabs
        document.querySelectorAll('.courses-status-tab').forEach(tab => {
            if (tab.dataset.wired) return;
            tab.dataset.wired = 'true';
            tab.addEventListener('click', () => {
                state.statusFilter = tab.getAttribute('data-status');
                renderStatusTabs();
                renderCourseList();
            });
        });

        // Search toggle & input
        const searchToggle = document.getElementById('courses-search-toggle');
        const searchBar = document.getElementById('courses-search-bar');
        const searchInput = document.getElementById('courses-search-input');
        const searchClear = document.getElementById('courses-search-clear');

        if (searchToggle && !searchToggle.dataset.wired) {
            searchToggle.dataset.wired = 'true';
            searchToggle.addEventListener('click', () => {
                state.searchOpen = !state.searchOpen;
                const drawerPanel = document.getElementById('courses-drawer-panel');
                if (state.searchOpen && drawerPanel && window.matchMedia('(min-width: 1024px)').matches) {
                    drawerPanel.classList.add('is-open');
                }
                if (searchBar) {
                    searchBar.classList.toggle('hidden', !state.searchOpen);
                    if (state.searchOpen && searchInput) searchInput.focus();
                }
            });
        }

        if (searchInput && !searchInput.dataset.wired) {
            searchInput.dataset.wired = 'true';
            searchInput.addEventListener('input', (e) => {
                state.searchQuery = e.target.value || '';
                renderCourseList();
                const previewCourse = getAllCourses().find(c => c.id === (state.previewCourseId || state.selectedCourseId));
                if (previewCourse) renderCourseContent(previewCourse);
            });
        }

        if (searchClear && !searchClear.dataset.wired) {
            searchClear.dataset.wired = 'true';
            searchClear.addEventListener('click', () => {
                state.searchQuery = '';
                if (searchInput) searchInput.value = '';
                renderCourseList();
            });
        }

        // Karaoke subtitles engine
        const KARAOKE_CC_KEY = 'enggtv_karaoke_cc';
        const karaokeState = {
            enabled: (() => { try { return localStorage.getItem(KARAOKE_CC_KEY) !== '0'; } catch (e) { return true; } })(),
            cache: {},
            segments: null,
            activeVideoId: null,
            lastSegIdx: -1,
            lastWordIdx: -1,
            rafId: null
        };

        function updateCcButtonUi() {
            const ccBtn = document.getElementById('course-cc-toggle-btn');
            if (!ccBtn) return;
            const hasSubs = Array.isArray(karaokeState.segments) && karaokeState.segments.length > 0;
            ccBtn.classList.toggle('hidden', !hasSubs);
            ccBtn.setAttribute('aria-pressed', karaokeState.enabled ? 'true' : 'false');
            ccBtn.classList.toggle('bg-primary', karaokeState.enabled);
            ccBtn.classList.toggle('text-white', karaokeState.enabled);
            ccBtn.classList.toggle('bg-primary/15', !karaokeState.enabled);
            ccBtn.classList.toggle('text-primary', !karaokeState.enabled);
        }

        function clearKaraokeOverlay() {
            const overlay = document.getElementById('course-karaoke-overlay');
            if (overlay) {
                overlay.classList.add('hidden');
                overlay.innerHTML = '';
            }
            karaokeState.lastSegIdx = -1;
            karaokeState.lastWordIdx = -1;
        }

        function renderKaraokeAtTime(t) {
            const overlay = document.getElementById('course-karaoke-overlay');
            if (!overlay) return;
            const playerEl = document.getElementById('course-video-player');
            const currentPlayerVideoId = playerEl ? playerEl.getAttribute('data-video-id') : null;
            if (
                !karaokeState.enabled ||
                !karaokeState.segments ||
                karaokeState.segments.length === 0 ||
                !karaokeState.activeVideoId ||
                (currentPlayerVideoId && currentPlayerVideoId !== karaokeState.activeVideoId)
            ) {
                clearKaraokeOverlay();
                return;
            }

            const segIdx = karaokeState.segments.findIndex(s => t >= s.start && t <= s.end);
            if (segIdx === -1) {
                clearKaraokeOverlay();
                return;
            }

            const seg = karaokeState.segments[segIdx];
            let wordIdx = -1;
            for (let i = 0; i < seg.words.length; i++) {
                const w = seg.words[i];
                if (t >= w.t && t < w.t + w.d) {
                    wordIdx = i;
                    break;
                }
                if (t >= w.t) wordIdx = i;
            }

            overlay.classList.remove('hidden');
            if (segIdx === karaokeState.lastSegIdx && wordIdx === karaokeState.lastWordIdx) return;

            if (segIdx !== karaokeState.lastSegIdx) {
                karaokeState.lastSegIdx = segIdx;
                karaokeState.lastWordIdx = wordIdx;
                overlay.innerHTML = seg.words.map((w, idx) => {
                    let cls = 'text-slate-300/75';
                    if (idx < wordIdx) cls = 'text-white';
                    else if (idx === wordIdx) cls = 'text-amber-300 font-extrabold bg-primary/45 px-1 rounded-md';
                    return `<span data-seek="${w.t}" class="inline-block text-xs sm:text-sm md:text-base leading-relaxed cursor-pointer hover:text-amber-200 ${cls}">${escapeHtml(w.w)}</span>`;
                }).join(' ');
                return;
            }

            // Only update classes on existing spans when the word changes within the same segment
            karaokeState.lastWordIdx = wordIdx;
            const spans = overlay.children;
            for (let idx = 0; idx < spans.length; idx++) {
                const sp = spans[idx];
                sp.classList.remove('text-slate-300/75', 'text-white', 'text-amber-300', 'font-extrabold', 'bg-primary/45', 'px-1', 'rounded-md');
                if (idx < wordIdx) {
                    sp.classList.add('text-white');
                } else if (idx === wordIdx) {
                    sp.classList.add('text-amber-300', 'font-extrabold', 'bg-primary/45', 'px-1', 'rounded-md');
                } else {
                    sp.classList.add('text-slate-300/75');
                }
            }
        }

        function startKaraokeLoop() {
            stopKaraokeLoop();
            const playerEl = document.getElementById('course-video-player');
            if (!playerEl) return;
            renderKaraokeAtTime(playerEl.currentTime || 0);
            karaokeState.rafId = setInterval(() => {
                if (playerEl.paused || playerEl.ended) {
                    stopKaraokeLoop();
                    return;
                }
                renderKaraokeAtTime(playerEl.currentTime || 0);
            }, 90);
        }

        function stopKaraokeLoop() {
            if (karaokeState.rafId) {
                clearInterval(karaokeState.rafId);
                karaokeState.rafId = null;
            }
        }

        window.__loadKaraokeForVideo = function(video) {
            stopKaraokeLoop();
            if (!video || video.isYouTube || !video.src || !video.hasKaraoke || !/\.mp4(\?|$)/i.test(video.src)) {
                karaokeState.segments = null;
                karaokeState.activeVideoId = null;
                clearKaraokeOverlay();
                updateCcButtonUi();
                return;
            }

            const targetId = video.id;
            const jsonUrl = video.src.replace(/\.mp4(\?.*)?$/i, '.karaoke.json');
            const playerEl = document.getElementById('course-video-player');
            const safeTime = (playerEl && playerEl.readyState >= 1) ? (playerEl.currentTime || 0) : 0;

            // Avoid wiping/flickering if the exact same video's captions are already loaded
            if (karaokeState.activeVideoId === targetId && karaokeState.segments) {
                updateCcButtonUi();
                renderKaraokeAtTime(safeTime);
                if (playerEl && !playerEl.paused && !playerEl.ended) startKaraokeLoop();
                return;
            }

            clearKaraokeOverlay();
            karaokeState.activeVideoId = targetId;

            if (Object.prototype.hasOwnProperty.call(karaokeState.cache, jsonUrl)) {
                karaokeState.segments = karaokeState.cache[jsonUrl];
                updateCcButtonUi();
                renderKaraokeAtTime(safeTime);
                if (playerEl && !playerEl.paused && !playerEl.ended) startKaraokeLoop();
                return;
            }

            karaokeState.segments = null;
            updateCcButtonUi();

            fetch(jsonUrl)
                .then(res => (res.ok ? res.json() : null))
                .catch(() => null)
                .then(data => {
                    karaokeState.cache[jsonUrl] = Array.isArray(data) ? data : null;
                    if (karaokeState.activeVideoId !== targetId) return;
                    karaokeState.segments = karaokeState.cache[jsonUrl];
                    updateCcButtonUi();
                    const pEl = document.getElementById('course-video-player');
                    const t = (pEl && pEl.readyState >= 1) ? (pEl.currentTime || 0) : 0;
                    renderKaraokeAtTime(t);
                    if (pEl && !pEl.paused && !pEl.ended) startKaraokeLoop();
                });
        };

        function loadKaraokeForVideo(video) {
            if (typeof window.__loadKaraokeForVideo === 'function') {
                window.__loadKaraokeForVideo(video);
            }
        }

        // Video player events
        const playerEl = document.getElementById('course-video-player');
        if (playerEl && !playerEl.dataset.wired) {
            playerEl.dataset.wired = 'true';
            playerEl.addEventListener('timeupdate', () => {
                renderKaraokeAtTime(playerEl.currentTime || 0);
                if (!playerEl.duration || !state.selectedVideoId) return;
                if ((playerEl.currentTime / playerEl.duration) >= 0.85 && !state.watchedMap[state.selectedVideoId]) {
                    state.watchedMap[state.selectedVideoId] = true;
                    const activeCourse = getAllCourses().find(c => c.id === state.selectedCourseId);
                    const activeFound = activeCourse ? findVideoById(activeCourse, state.selectedVideoId) : null;
                    if (activeFound) logTvActivity(activeCourse, activeFound.video, 'complete');
                    saveWatchedMap();
                    renderCourseList();
                    renderCourseDetail(false);
                }
            });
            playerEl.addEventListener('seeked', () => renderKaraokeAtTime(playerEl.currentTime || 0));
            playerEl.addEventListener('ended', () => {
                stopKaraokeLoop();
                renderKaraokeAtTime(playerEl.currentTime || 0);
                if (state.selectedVideoId && !state.watchedMap[state.selectedVideoId]) {
                    state.watchedMap[state.selectedVideoId] = true;
                    const activeCourse = getAllCourses().find(c => c.id === state.selectedCourseId);
                    const activeFound = activeCourse ? findVideoById(activeCourse, state.selectedVideoId) : null;
                    if (activeFound) logTvActivity(activeCourse, activeFound.video, 'complete');
                    saveWatchedMap();
                    renderCourseList();
                    renderCourseDetail(false);
                }
            });
            let userPaused = false;
            playerEl.addEventListener('pause', () => {
                stopKaraokeLoop();
                if (!playerEl.ended && playerEl.readyState >= 3) userPaused = true;
            });
            playerEl.addEventListener('play', () => {
                userPaused = false;
                startKaraokeLoop();
            });
            playerEl.addEventListener('stalled', () => {
                if (!userPaused && !playerEl.ended && playerEl.paused) {
                    playerEl.play().catch(() => {});
                }
            });
        }

        const karaokeOverlay = document.getElementById('course-karaoke-overlay');
        if (karaokeOverlay && !karaokeOverlay.dataset.wired) {
            karaokeOverlay.dataset.wired = 'true';
            karaokeOverlay.addEventListener('click', (e) => {
                const wordEl = e.target.closest('[data-seek]');
                if (!wordEl || !playerEl) return;
                const seekTo = parseFloat(wordEl.getAttribute('data-seek'));
                if (!Number.isNaN(seekTo)) {
                    playerEl.currentTime = seekTo;
                    renderKaraokeAtTime(seekTo);
                }
            });
        }

        const ccToggleBtn = document.getElementById('course-cc-toggle-btn');
        if (ccToggleBtn && !ccToggleBtn.dataset.wired) {
            ccToggleBtn.dataset.wired = 'true';
            ccToggleBtn.addEventListener('click', () => {
                karaokeState.enabled = !karaokeState.enabled;
                try { localStorage.setItem(KARAOKE_CC_KEY, karaokeState.enabled ? '1' : '0'); } catch (e) {}
                updateCcButtonUi();
                renderKaraokeAtTime(playerEl ? playerEl.currentTime : 0);
            });
        }

        // Mark watched button
        const watchBtn = document.getElementById('course-mark-watched-btn');
        if (watchBtn && !watchBtn.dataset.wired) {
            watchBtn.dataset.wired = 'true';
            watchBtn.addEventListener('click', () => {
                if (!state.selectedVideoId) return;
                if (state.watchedMap[state.selectedVideoId]) {
                    delete state.watchedMap[state.selectedVideoId];
                } else {
                    state.watchedMap[state.selectedVideoId] = true;
                }
                saveWatchedMap();
                renderCourseList();
                renderCourseDetail(false);
            });
        }

        // Next video button
        const nextBtn = document.getElementById('course-next-video-btn');
        if (nextBtn && !nextBtn.dataset.wired) {
            nextBtn.dataset.wired = 'true';
            nextBtn.addEventListener('click', () => {
                const course = getAllCourses().find(c => c.id === state.selectedCourseId);
                const flat = getFlatCourseVideos(course);
                const idx = flat.findIndex(item => item.video.id === state.selectedVideoId);
                if (idx >= 0 && idx < flat.length - 1) {
                    selectVideo(flat[idx + 1].video.id, true);
                }
            });
        }

        // Desktop topbar horizontal scroll arrows
        const topbarTabsEl = document.getElementById('courses-topbar-tabs');
        const prevArrowBtn = document.getElementById('courses-topbar-prev');
        const nextArrowBtn = document.getElementById('courses-topbar-next');

        if (topbarTabsEl && prevArrowBtn && nextArrowBtn && !topbarTabsEl.dataset.arrowsWired) {
            topbarTabsEl.dataset.arrowsWired = 'true';

            const updateArrows = () => {
                const maxScroll = Math.max(0, topbarTabsEl.scrollWidth - topbarTabsEl.clientWidth);
                const atStart = topbarTabsEl.scrollLeft <= 2;
                const atEnd = topbarTabsEl.scrollLeft >= maxScroll - 2;

                prevArrowBtn.disabled = atStart;
                prevArrowBtn.classList.toggle('opacity-30', atStart);
                prevArrowBtn.classList.toggle('pointer-events-none', atStart);

                nextArrowBtn.disabled = atEnd;
                nextArrowBtn.classList.toggle('opacity-30', atEnd);
                nextArrowBtn.classList.toggle('pointer-events-none', atEnd);
            };

            window.__updateCoursesTopbarArrows = updateArrows;

            prevArrowBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                topbarTabsEl.scrollBy({ left: -260, behavior: 'smooth' });
            });

            nextArrowBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                topbarTabsEl.scrollBy({ left: 260, behavior: 'smooth' });
            });

            topbarTabsEl.addEventListener('scroll', updateArrows, { passive: true });
            window.addEventListener('resize', updateArrows);
            requestAnimationFrame(updateArrows);
        }

        // Desktop-only hover drawer & pin toggle
        const coursesSection = document.getElementById('courses');
        const drawerPanel = document.getElementById('courses-drawer-panel');
        const drawerHandle = document.getElementById('courses-drawer-handle');
        const drawerPin = document.getElementById('courses-drawer-pin');

        if (coursesSection && drawerPanel && !drawerPanel.dataset.drawerWired) {
            drawerPanel.dataset.drawerWired = 'true';

            const PIN_KEY = 'enggtv_courses_drawer_pinned';
            const desktopHoverMq = window.matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)');
            const desktopMq = window.matchMedia('(min-width: 1024px)');
            let openTimer = null;
            let closeTimer = null;

            const setDrawerOpen = (open) => {
                drawerPanel.classList.toggle('is-open', open);
                if (drawerHandle) {
                    drawerHandle.setAttribute('aria-expanded', open ? 'true' : 'false');
                }
            };

            const setPinned = (pinned) => {
                coursesSection.classList.toggle('is-drawer-pinned', pinned);
                if (drawerPin) {
                    drawerPin.setAttribute('aria-pressed', pinned ? 'true' : 'false');
                    drawerPin.title = pinned ? 'Unpin mega menu' : 'Pin mega menu open';
                    const iconEl = drawerPin.querySelector('.material-symbols-outlined');
                    if (iconEl) {
                        iconEl.style.fontVariationSettings = pinned ? "'FILL' 1" : "'FILL' 0";
                    }
                }
                if (pinned) {
                    clearTimeout(closeTimer);
                    setDrawerOpen(true);
                }
                try {
                    localStorage.setItem(PIN_KEY, pinned ? '1' : '0');
                } catch (e) {}
            };

            try {
                if (localStorage.getItem(PIN_KEY) === '1') {
                    setPinned(true);
                }
            } catch (e) {}

            drawerPanel.addEventListener('mouseenter', () => {
                if (!desktopHoverMq.matches || coursesSection.classList.contains('is-drawer-pinned')) return;
                clearTimeout(closeTimer);
                openTimer = setTimeout(() => setDrawerOpen(true), 100);
            });

            drawerPanel.addEventListener('mouseleave', () => {
                if (!desktopHoverMq.matches || coursesSection.classList.contains('is-drawer-pinned')) return;
                clearTimeout(openTimer);
                closeTimer = setTimeout(() => {
                    setDrawerOpen(false);
                    if (state.selectedCourseId && state.previewCourseId !== state.selectedCourseId) {
                        previewCourseContent(state.selectedCourseId);
                    }
                }, 220);
            });

            if (drawerHandle) {
                drawerHandle.addEventListener('click', (e) => {
                    if (!desktopMq.matches) return;
                    e.stopPropagation();
                    const isOpen = drawerPanel.classList.contains('is-open');
                    if (isOpen && coursesSection.classList.contains('is-drawer-pinned')) {
                        setPinned(false);
                    }
                    setDrawerOpen(!isOpen);
                    if (isOpen && drawerPanel.contains(document.activeElement)) {
                        document.activeElement.blur();
                    }
                });
            }

            if (drawerPin) {
                drawerPin.addEventListener('click', (e) => {
                    if (!desktopMq.matches) return;
                    e.stopPropagation();
                    const nextPinned = !coursesSection.classList.contains('is-drawer-pinned');
                    setPinned(nextPinned);
                    if (!nextPinned) {
                        clearTimeout(openTimer);
                        setDrawerOpen(false);
                        drawerPin.blur();
                    }
                });
            }

            document.addEventListener('click', (e) => {
                if (!desktopMq.matches || coursesSection.classList.contains('is-drawer-pinned')) return;
                if (drawerPanel.classList.contains('is-open') && !drawerPanel.contains(e.target)) {
                    setDrawerOpen(false);
                    if (drawerPanel.contains(document.activeElement)) {
                        document.activeElement.blur();
                    }
                }
            });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && desktopMq.matches && !coursesSection.classList.contains('is-drawer-pinned')) {
                    setDrawerOpen(false);
                    if (drawerPanel.contains(document.activeElement)) {
                        document.activeElement.blur();
                    }
                }
            });
        }
    }

    window.initCoursesPage = function() {
        if (!isCoursesEnabledForDiscipline()) {
            window.updateCoursesNavVisibility();
            return;
        }

        loadWatchedMap();
        wireControls();
        updateCourseLabels();

        const courses = getAllCourses();
        if (!state.selectedCourseId || !courses.some(c => c.id === state.selectedCourseId)) {
            const last = loadLastPlayed();
            const lastCourse = last && courses.find(c => c.id === last.courseId);
            const firstWithVideo = courses.find(c => c.videoCount > 0) || courses[0];
            const initialCourse = lastCourse || firstWithVideo;
            if (initialCourse) {
                state.selectedCourseId = initialCourse.id;
                expandRelevantChapters(initialCourse);
                const validLastVid = last && findVideoById(initialCourse, last.videoId);
                const firstVid = getFirstVideoOfCourse(initialCourse);
                state.selectedVideoId = validLastVid ? validLastVid.video.id : (firstVid ? firstVid.video.id : null);
            }
        }

        renderStatusTabs();
        renderCategoryChips();
        renderCourseList();
        renderCourseDetail(false);
        state.initialized = true;
    };

    document.addEventListener('DOMContentLoaded', () => {
        window.updateCoursesNavVisibility();
    });
})();
