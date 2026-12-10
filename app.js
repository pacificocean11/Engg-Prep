function startApp() {
    let questionStats = JSON.parse(localStorage.getItem('enggtv_question_stats') || '{}');
    [typeof QUESTIONS !== 'undefined' ? QUESTIONS : {}, typeof ADVANCED_QUESTIONS !== 'undefined' ? ADVANCED_QUESTIONS : {}].forEach(source => {
        for (let subject in source) {
            if (Array.isArray(source[subject])) {
                source[subject].forEach((q, index) => {
                    if (!q.id) q.id = subject + '_' + index;
                    q.times_presented = questionStats[q.id] || 0;
                });
            }
        }
    });

    function incrementQuestionStats(questionsArray) {
        questionsArray.forEach(q => {
            if (q.id) {
                questionStats[q.id] = (questionStats[q.id] || 0) + 1;
                q.times_presented = questionStats[q.id];
            }
        });
        localStorage.setItem('enggtv_question_stats', JSON.stringify(questionStats));
    }
    
// Extracted to js/particles.js

    // ==========================================================
    // ANNOUNCEMENT CONFIGURATION
    // Update this block for every new upcoming lecture/event
    // ==========================================================
    const ANNOUNCEMENT_CONFIG = {
        expiryDate: '2026-06-07T00:00:00', // Set to the day AFTER the event
        dateLabel: 'Saturday, 6th June 2026',
        title: 'FE Exam Revision Series: Fluid Mechanics',
        posterUrl: 'https://drive.google.com/file/d/1EJYL07_m1vetRmmnz96TVA5P4tTs7AKC/preview',
        registrationMessage: 'Registration link will be sent to your email 24 hours before the lecture.'
    };

// Determine the logged-in user first to use for specific storage keys
    const loggedInUser = (() => {
        try {
            const user = JSON.parse(localStorage.getItem('enggtv_user')) || { tier: 'premium', username: 'guest' };
            // Ensure the user is always premium
            user.tier = 'premium';
            
            // Sync user's discipline with localStorage or default to user.discipline / Mechanical
            const storedDiscipline = localStorage.getItem('enggtv_discipline') || user.discipline || 'Mechanical';
            user.discipline = storedDiscipline;
            
            localStorage.setItem('enggtv_user', JSON.stringify(user));
            localStorage.setItem('enggtv_discipline', storedDiscipline);
            
            return user;
        } catch (e) {
            return { tier: 'premium', username: 'guest', discipline: 'Mechanical' };
        }
    })();

    // Helper to get questions source
    function getQuestionsSource() {
        return QUESTIONS;
    }

    // Helper to get subject progress key
    function getSubjectProgressKey(subjectId) {
        return subjectId;
    }

    // State Management
    const state = {
        currentPage: 'dashboard',
        currentSubject: null,
        currentQuestionIndex: 0,
        quizQuestions: [],
        answers: [],
        submitted: [],
        flagged: [],
        confidence: [],
        questionTimes: [],
        questionEnteredAt: null,
        score: 0,
        timer: null,
        secondsElapsed: 0,
        secondsRemaining: 0,
        user: loggedInUser,
        userProgress: (() => {
            try {
                const key = `enggtv_progress_${loggedInUser.username}`;
                return JSON.parse(localStorage.getItem(key)) || {};
            } catch (e) {
                console.error("Failed to parse user progress", e);
                return {};
            }
        })(),
        userPoints: (() => {
            const key = `enggtv_points_${loggedInUser.username}`;
            const stored = parseInt(localStorage.getItem(key));
            if (!isNaN(stored)) return stored;
            if (loggedInUser.userPoints !== undefined && !isNaN(parseInt(loggedInUser.userPoints))) {
                const pts = parseInt(loggedInUser.userPoints);
                try { localStorage.setItem(key, pts.toString()); } catch(e) {}
                return pts;
            }
            return 0;
        })(),
        isFinished: false,
        isMockExam: false,
        recentActivity: (() => {
            try {
                const key = `enggtv_recent_activity_${loggedInUser.username}`;
                return JSON.parse(localStorage.getItem(key)) || [];
            } catch (e) {
                return [];
            }
        })(),
        subjects: (() => {
            const discipline = localStorage.getItem('enggtv_discipline') || loggedInUser.discipline;
            if (discipline === 'Mechanical') return MECHANICAL_SUBJECTS;
            if (discipline === 'Civil' || discipline === 'Civil Engineering') return CIVIL_SUBJECTS;
            if (discipline === 'Chemical') return CHEMICAL_SUBJECTS;
            if (discipline === 'Environmental') return ENVIRONMENTAL_SUBJECTS;
            if (discipline === 'Industrial') return INDUSTRIAL_SUBJECTS;
            if (discipline === 'Electrical and Computer') return ELECTRICAL_COMPUTER_SUBJECTS;
            return OTHER_SUBJECTS;
        })(),
        charts: {
            radar: null,
            line: null
        }
    };

// We must expose state globally for the extracted modules to use it.
window.state = state;
window.loggedInUser = loggedInUser;
window.getQuestionsSource = getQuestionsSource;
window.getSubjectProgressKey = getSubjectProgressKey;

// Safely export functions so they remain available in the local closure
if (typeof loadQuestion === 'function') window.loadQuestion = loadQuestion;
if (typeof updateQuestionMap === 'function') window.updateQuestionMap = updateQuestionMap;
if (typeof startTimer === 'function') window.startTimer = startTimer;
if (typeof stopTimer === 'function') window.stopTimer = stopTimer;
if (typeof prepareQuestions === 'function') window.prepareQuestions = prepareQuestions;
if (typeof toDriveImgUrl === 'function') window.toDriveImgUrl = toDriveImgUrl;


// --- CONTEXTUAL FORMULA POPUPS (A-5) ---
    const FORMULA_DATA = {
        'Discriminant': {
            title: 'Discriminant (Conics)',
            formula: '$$\\Delta = B^2 - 4AC$$',
            context: 'Used to classify conic sections: $\\Delta < 0$ (Ellipse), $\\Delta = 0$ (Parabola), $\\Delta > 0$ (Hyperbola).'
        },
        'Point-Slope Form': {
            title: 'Point-Slope Form',
            formula: '$$y - y_1 = m(x - x_1)$$',
            context: 'Equation of a line passing through $(x_1, y_1)$ with slope $m$.'
        },
        'Perpendicular': {
            title: 'Perpendicular Lines',
            formula: '$$m_1 \\cdot m_2 = -1$$',
            context: 'The product of the slopes of two perpendicular lines is $-1$.'
        },
        'Bernoulli': {
            title: "Bernoulli's Equation",
            formula: '$$P_1 + \\frac{1}{2}\\rho v_1^2 + \\rho gh_1 = P_2 + \\frac{1}{2}\\rho v_2^2 + \\rho gh_2$$',
            context: 'Energy conservation for an incompressible, non-viscous fluid in steady flow.'
        },
        'Ideal Gas Law': {
            title: 'Ideal Gas Law',
            formula: '$$PV = nRT$$',
            context: 'Relates pressure, volume, temperature, and amount of an ideal gas.'
        },
        'Newton\'s Second Law': {
            title: 'Newton\'s Second Law',
            formula: '$$F = ma$$',
            context: 'The force acting on an object is equal to the mass of that object times its acceleration.'
        },
        'Shear Stress': {
            title: 'Shear Stress (Average)',
            formula: '$$\\tau = \\frac{V}{A}$$',
            context: 'The internal force per unit area acting tangent to a cross-section.'
        },
        'Hooke\'s Law': {
            title: 'Hooke\'s Law',
            formula: '$$\\sigma = E \\epsilon$$',
            context: 'The stress in a material is proportional to the strain within its elastic limit.'
        },
        'Reynolds Number': {
            title: 'Reynolds Number',
            formula: '$$Re = \\frac{\\rho v D}{\\mu}$$',
            context: 'A dimensionless quantity used to predict fluid flow patterns (laminar vs turbulent).'
        },
        'Moment of Inertia': {
            title: 'Moment of Inertia (Rectangular)',
            formula: '$$I_x = \\frac{bh^3}{12}$$',
            context: 'A measure of an object\'s resistance to changes in its rotation or bending.'
        },
        'Manning\'s Equation': {
            title: 'Manning\'s Equation',
            formula: '$$v = \\frac{1.486}{n} R^{2/3} S^{1/2}$$',
            context: 'Used to calculate flow velocity in open channels (US units).'
        }
    };

    function sanitizeMathDelimiters(text) {
        if (!text || typeof text !== 'string') return text;
        
        // 1. Convert escaped dollar followed by currency digits: \$100 or \$14,693 -> &#36;100
        let res = text.replace(/\\\$\s*(\d)/g, '&#36;$1');

        // 2. Identify false inline math pairs: $...$ where content is sentence prose between two currency values
        // Real math formulas do not span 3+ English words without LaTeX commands (\)
        res = res.replace(/\$([^$\n]+)\$/g, (match, inner) => {
            if (inner.includes('\\')) return match;
            const hasWords = /\b(and|or|the|is|for|with|of|to|in|after|which|they|will|sell|value|cost|price|company|buys|plan|salvage|charge|annual|years)\b/i.test(inner);
            const hasPunctuation = /[.!?]\s+[A-Z]/.test(inner);
            if (hasWords || hasPunctuation) {
                return '&#36;' + inner + '&#36;';
            }
            return match;
        });

        // 3. Isolated currency dollars: $ followed immediately by digits where there is NO matching $ in remainder of text
        res = res.replace(/\$(\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+)(?=[\s.,!?;:)]|$)/g, (match, num, offset, fullStr) => {
            const after = fullStr.slice(offset + match.length);
            if (!after.includes('$')) {
                return '&#36;' + num;
            }
            return match;
        });

        return res;
    }

    function injectFormulaTriggers(text) {
        if (!text || typeof text !== 'string') return text;
        let res = text;

        // 1. Fix math equations that got corrupted with \n + variable, e.g. $$\nm or $$\nx
        res = res.replace(/\$\$\s*\\([a-zA-Z])(?=\s*[=+\-])/g, '$$\n$1');
        res = res.replace(/\$\$\\n([a-zA-Z])/g, '$$\n$1');
        res = res.replace(/\$\$\\n\s*/g, '$$\n');
        res = res.replace(/\\n\s*\\\$\$/g, '\n$$');
        res = res.replace(/\\\$\$/g, '$$');

        // 2. Convert \textbf{...} in text to <b>...</b>
        res = res.replace(/\\textbf\{([^}]+)\}/g, '<b>$1</b>');

        // 3. Convert literal \n in prose (outside math)
        res = res.replace(/\\n\s*•/g, '<br>&bull; ');
        res = res.replace(/\\n(?![a-zA-Z])/g, '<br>');

        // 4. Sanitize currency dollar signs
        res = sanitizeMathDelimiters(res);

        return res;
    }

    /**
     * Safely typesets LaTeX math inside the provided DOM elements using MathJax 3.
     * Prevents concurrency collisions ('MathJax is already processing'), queues calls
     * if MathJax is still loading, clears stale math references, and catches errors.
     */
    let mathJaxProcessingPromise = Promise.resolve();
    window.safeTypesetMath = function(elements) {
        if (!elements) elements = [document.body];
        if (!Array.isArray(elements)) elements = [elements];
        elements = elements.filter(el => el && el.nodeType === 1);
        if (elements.length === 0) return Promise.resolve();

        const doTypeset = () => {
            if (!window.MathJax || !window.MathJax.typesetPromise) {
                return Promise.resolve();
            }
            try {
                if (typeof window.MathJax.typesetClear === 'function') {
                    window.MathJax.typesetClear(elements);
                }
                return window.MathJax.typesetPromise(elements).catch(err => {
                    console.warn('MathJax typeset notice:', err);
                });
            } catch (err) {
                console.warn('MathJax typeset execution notice:', err);
                return Promise.resolve();
            }
        };

        if (window.__mathJaxReady || (window.MathJax && window.MathJax.typesetPromise)) {
            mathJaxProcessingPromise = mathJaxProcessingPromise
                .catch(() => {})
                .then(doTypeset);
            return mathJaxProcessingPromise;
        } else {
            if (!window.__pendingTypesetQueue) window.__pendingTypesetQueue = [];
            window.__pendingTypesetQueue.push(() => {
                mathJaxProcessingPromise = mathJaxProcessingPromise
                    .catch(() => {})
                    .then(doTypeset);
            });
            return Promise.resolve();
        }
    };

    /**
     * Converts any Google Drive URL (share link, /preview, /view, uc?export)
     * into a direct embeddable image URL using lh3.googleusercontent.com.
     * Falls back to the original URL if no Drive file ID is detected.
     */
    function toDriveImgUrl(url) {
        if (!url) return url;
        // Match /file/d/FILE_ID/ pattern
        const m = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
        if (m) return `https://lh3.googleusercontent.com/d/${m[1]}`;
        // Match id=FILE_ID query param (uc?export=view&id=...)
        const m2 = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
        if (m2) return `https://lh3.googleusercontent.com/d/${m2[1]}`;
        return url;
    }

    const formulaPopup = document.getElementById('formula-popup');
    const formulaTitle = document.getElementById('formula-title');
    const formulaLatex = document.getElementById('formula-latex');
    const formulaContext = document.getElementById('formula-context');

    function showFormulaPopup(keyword, x, y) {
        const data = FORMULA_DATA[keyword];
        if (!data) return;

        formulaTitle.textContent = data.title;
        formulaLatex.innerHTML = data.formula;
        formulaContext.textContent = data.context;

        formulaPopup.style.left = `${x}px`;
        formulaPopup.style.top = `${y - 10}px`;
        formulaPopup.classList.add('visible');

        window.safeTypesetMath([formulaLatex]);
    }

    function hideFormulaPopup() {
        if (formulaPopup) formulaPopup.classList.remove('visible');
    }

    document.addEventListener('mouseover', (e) => {
        if (e.target.classList.contains('formula-trigger')) {
            const keyword = e.target.getAttribute('data-keyword');
            const rect = e.target.getBoundingClientRect();
            // Offset to show above
            const px = rect.left + window.scrollX;
            const py = rect.top + window.scrollY - 220; // Estimated height
            showFormulaPopup(keyword, px, py);
        }
    });

    document.addEventListener('mouseout', (e) => {
        if (e.target.classList.contains('formula-trigger')) {
            hideFormulaPopup();
        }
    });


    // For backward compatibility with existing code that uses global SUBJECTS
    const SUBJECTS = state.subjects;


    // DOM Elements
    const pages = document.querySelectorAll('.page');
    const pageTitle = document.getElementById('page-title');
    const subjectList = document.getElementById('subject-list');
    
    // Quiz View Elements
    const quizView = document.getElementById('quiz-view');
    const questionText = document.getElementById('question-text');
    const optionsContainer = document.getElementById('options-container');
    const questionMeta = document.getElementById('question-meta');
    const quizProgressInner = document.getElementById('quiz-progress-inner');
    const quizTimer = document.getElementById('quiz-timer');
    const explanationContainer = document.getElementById('explanation-container');
    const explanationText = document.getElementById('explanation-text');
    const questionMap = document.getElementById('question-map');
    const prevBtn = document.getElementById('prev-btn');
    const nextBtn = document.getElementById('next-btn');
    const submitBtn = document.getElementById('submit-btn');
    const flagBtn = document.getElementById('flag-btn');
    const finishBtn = document.getElementById('finish-btn');
    const closeResultsBtn = document.getElementById('close-results');
    const reviewResultsBtn = document.getElementById('review-results');
    const resultsQuestionMap = document.getElementById('results-question-map');
    const resultsDetailedList = document.getElementById('results-detailed-list');
    const resetDataBtn = document.getElementById('reset-data-btn');
    const exitQuizBtn = document.getElementById('exit-quiz');
    const quizLegendActive = document.getElementById('quiz-legend-active');
    const quizLegendReview = document.getElementById('quiz-legend-review');
    // const startMockExamBtn = document.getElementById('start-mock-exam');

    // Result Elements
    const resTotal = document.getElementById('res-total');
    const resAttempted = document.getElementById('res-attempted');
    const resCorrect = document.getElementById('res-correct');
    const resAccuracy = document.getElementById('res-accuracy');
    const resultsSubjectName = document.getElementById('results-subject-name');

    // Mobile Elements
    const menuToggle = document.getElementById('menu-toggle');
    const sidebar = document.querySelector('.sidebar');
    const sidebarOverlay = document.getElementById('sidebar-overlay');
    
    // Dashboard Specific Elements
    const circleBg = document.getElementById('overall-progress-circle');
    const textDisplay = document.getElementById('overall-progress-text');
    const circleDisplay = document.getElementById('overall-progress-circle-text');

    // --- UI UTILITIES ---
    window.showToast = function(title, message, icon = 'stars', duration = 4000) {
        const container = document.getElementById('toast-container');
        if (!container) {
            console.error("Toast container not found!");
            return;
        }

        const toast = document.createElement('div');
        // Removed translate-x to avoid conflicts with centered container
        toast.className = 'glass-card p-4 rounded-2xl flex items-center gap-4 shadow-2xl border-l-4 border-l-secondary opacity-0 transition-all duration-500 pointer-events-auto min-w-[300px] mb-4 transform translate-y-[-20px]';
        toast.style.zIndex = "10002";
        toast.innerHTML = `
            <div class="w-12 h-12 rounded-full bg-secondary/10 flex items-center justify-center text-secondary shrink-0">
                <span class="material-symbols-outlined text-2xl">${icon}</span>
            </div>
            <div class="flex-1">
                <h4 class="text-sm font-bold text-slate-800 dark:text-slate-100">${title}</h4>
                <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">${message}</p>
            </div>
        `;

        container.appendChild(toast);
        
        // Force reflow
        toast.offsetHeight;

        setTimeout(() => {
            toast.classList.remove('opacity-0', 'translate-y-[-20px]');
            toast.classList.add('translate-y-0');
        }, 10);

        setTimeout(() => {
            toast.classList.add('opacity-0', 'translate-y-[-20px]');
            setTimeout(() => toast.remove(), 600);
        }, duration);
    };

    function addPoints(points, reason = "Correct Answer!") {
        state.userPoints += points;
        localStorage.setItem(`enggtv_points_${state.user.username}`, state.userPoints.toString());
        updateGamificationUI();
        
        
        window.showToast(`+${points} ${points === 1 ? 'point' : 'points'}`, reason, 'military_tech');
        
        if (points >= 1) {
            confetti({
                particleCount: 100,
                spread: 70,
                origin: { y: 0.6 },
                colors: ['#FF006E', '#FDA60A', '#720026']
            });
        }
        
        if (window.syncToFirebase) window.syncToFirebase();
    }
    window.addPoints = addPoints;

    // Initialization
    function init() {
        if (typeof updateSyncStatus === 'function') {
            updateSyncStatus(navigator.onLine ? 'local' : 'offline');
        }
        // Immediately connect Firestore sync listener if user is logged in
        if (state.user && state.user.username && state.user.username !== 'guest') {
            if (typeof window.setupFirestoreSyncListener === 'function') {
                window.setupFirestoreSyncListener(state.user.uid || state.user.username);
            }
        }
        setupQuizListeners();
        setupDashboardListeners();
        
        // Robust Offline Mode Listeners
        window.addEventListener('online', () => {
            window.showToast("Back Online", "Your progress will now sync with the cloud.", "wifi");
            if (state.user) {
                
                
            }
        });
        window.addEventListener('offline', () => {
            window.showToast("Offline Mode Active", "You are offline. Progress is saved locally and will sync when reconnected.", "wifi_off");
            updateSyncStatus('offline');
        });

        renderSubjects();
        renderNotes();
        setupNavigation();
        setupMobileMenu();
        updateUIForTier();
        // startFreeTrialTimer();
        updateDashboardStats();
        updateGamificationUI();
        
        
        // Listen for Firebase Auth state changes to restore missing UIDs or update active session info
        
        if (window.firebase) {
            // Safety timeout: if onAuthStateChanged never fires (e.g. Firebase SDK hangs), force local mode
            const authTimeout = setTimeout(() => {
                if (typeof updateSyncStatus === 'function') updateSyncStatus('local');
            }, 3000);
            
            firebase.auth().onAuthStateChanged(async (user) => {
                clearTimeout(authTimeout);
                if (user) {
                    console.log("🔥 Firebase Auth state restored:", user.email, user.uid);
                    if (state.user) {
                        let updated = false;
                        if (!state.user.uid || state.user.uid !== user.uid) {
                            state.user.uid = user.uid;
                            updated = true;
                        }
                        // Do NOT force email-derived expectedUsername. The user's actual username
                        // is saved in their Firestore document (which loadFromFirebase will restore if there's a mismatch).
                        if (state.user.username === 'guest') {
                            const email = user.email || '';
                            state.user.username = email === 'admin@engg.tv' ? 'admin' : (email === 'demo@engg.tv' ? 'demo' : (email ? email.split('@')[0] : 'FE Candidate'));
                            updated = true;
                            
                            // Reload local state for the restored username so we don't carry over guest state
                            state.userPoints = parseInt(localStorage.getItem(`enggtv_points_${state.user.username}`)) || 0;
                            try {
                                state.userProgress = JSON.parse(localStorage.getItem(`enggtv_progress_${state.user.username}`)) || {};
                            } catch(e) { state.userProgress = {}; }
                            try {
                                state.recentActivity = JSON.parse(localStorage.getItem(`enggtv_recent_activity_${state.user.username}`)) || [];
                            } catch(e) { state.recentActivity = []; }
                        }
                        if (updated) {
                            localStorage.setItem('enggtv_user', JSON.stringify(state.user));
                            console.log("🔄 Updated local user state with restored Firebase UID:", user.uid);
                        }
                        
                        
                        try {
                            if (typeof window.loadFromFirebase === 'function') await window.loadFromFirebase();
                        } catch (loadErr) {
                            console.error("⚠️ loadFromFirebase failed (likely localhost restriction):", loadErr);
                            if (typeof updateSyncStatus === 'function') updateSyncStatus('local');
                        }
                        try {
                            if (typeof window.setupFirestoreSyncListener === 'function') window.setupFirestoreSyncListener(state.user.uid || state.user.username);
                        } catch (e) {
                            console.error("⚠️ setupFirestoreSyncListener failed:", e);
                            if (typeof updateSyncStatus === 'function') updateSyncStatus('local');
                        }
                        if (state.currentPage === 'dashboard') {
                            updateDashboardStats();
                            updateGamificationUI();
                        } else if (state.currentPage === 'leaderboard') {
                            renderLeaderboard();
                        }
                    } else {
                        // Initialize state.user if it was somehow empty/guest
                        const email = user.email || '';
                        state.user = {
                            uid: user.uid,
                            username: email === 'admin@engg.tv' ? 'admin' : (email === 'demo@engg.tv' ? 'demo' : (email ? email.split('@')[0] : 'FE Candidate')),
                            tier: 'premium',
                            discipline: 'Mechanical'
                        };
                        localStorage.setItem('enggtv_user', JSON.stringify(state.user));
                        
                        try {
                            if (typeof window.loadFromFirebase === 'function') await window.loadFromFirebase();
                        } catch (loadErr) {
                            console.error("⚠️ loadFromFirebase failed (likely localhost restriction):", loadErr);
                            if (typeof updateSyncStatus === 'function') updateSyncStatus('local');
                        }
                        try {
                            if (typeof window.setupFirestoreSyncListener === 'function') window.setupFirestoreSyncListener(state.user.uid || state.user.username);
                        } catch (e) {
                            console.error("⚠️ setupFirestoreSyncListener failed:", e);
                            if (typeof updateSyncStatus === 'function') updateSyncStatus('local');
                        }
                    }
                } else {
                    updateSyncStatus('local');
                }
            });
        } else {
            updateSyncStatus('local');
        }

        initTilt();
        initMagneticButtons();
        setupHeaderScroll();
    }

    function setupHeaderScroll() {
        const header = document.getElementById('main-header');
        if (!header) return;
        
        window.addEventListener('scroll', () => {
            if (window.scrollY > 20) {
                header.classList.add('scrolled');
            } else {
                header.classList.remove('scrolled');
            }
        });
    }

    function initTilt() {
        // Disabled: 3D tilt removed for minimalistic experience
    }

    function initMagneticButtons() {
        // Disabled globally to ensure buttons are reliable and easy to click
    }

    function setupDashboardListeners() {
        document.addEventListener('click', (e) => {
            if (e.target.id === 'btn-intensity-7d') {
                initCharts(0, '7d');
            } else if (e.target.id === 'btn-intensity-30d') {
                initCharts(0, '30d');
            } else if (e.target.closest('#btn-clear-activity')) {
                if (confirm('Are you sure you want to clear all recent activity?')) {
                    state.recentActivity = [];
                    const activityKey = `enggtv_recent_activity_${state.user.username}`;
                    localStorage.removeItem(activityKey);
                    
                    renderRecentActivity();
                }
            }
        });
    }


    // ── Admin Messaging System ─────────────────────────────────────────────

    /** Show a premium toast notification */
    function showToast(message, type = 'info', durationMs = 6000) {
        const existing = document.getElementById('admin-toast');
        if (existing) existing.remove();

        const colors = {
            info:    'bg-secondary text-white',
            success: 'bg-green-500 text-white',
            warning: 'bg-amber-500 text-white',
            admin:   'bg-gradient-to-r from-secondary to-primary text-white'
        };
        const icons = { info: 'info', success: 'check_circle', warning: 'warning', admin: 'admin_panel_settings' };

        const toast = document.createElement('div');
        toast.id = 'admin-toast';
        toast.className = `fixed top-5 left-1/2 -translate-x-1/2 z-[9999] flex items-start gap-3 px-5 py-4 rounded-2xl shadow-2xl max-w-sm w-full ${colors[type] || colors.info} transition-all duration-300 opacity-0 -translate-y-4`;
        toast.innerHTML = `
            <span class="material-symbols-outlined text-xl shrink-0 mt-0.5" style="font-variation-settings:'FILL' 1;">${icons[type] || 'info'}</span>
            <div class="flex-1">
                <p class="font-bold text-[11px] uppercase tracking-widest opacity-75 mb-0.5">Message from Admin</p>
                <p class="text-sm font-medium leading-snug">${message}</p>
            </div>
            <button onclick="this.closest('#admin-toast').remove()" class="shrink-0 opacity-60 hover:opacity-100 mt-0.5">
                <span class="material-symbols-outlined text-sm">close</span>
            </button>`;
        document.body.appendChild(toast);
        requestAnimationFrame(() => {
            toast.style.opacity = '1';
            toast.style.transform = 'translateX(-50%) translateY(0)';
        });
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(-50%) translateY(-16px)';
            setTimeout(() => toast.remove(), 400);
        }, durationMs);
    }

    function updateUIForTier() {
        // Tier badges removed as per user request (all users are premium)

        // Update Subscription Plan labels
        const subStatuses = [
            document.getElementById('subscription-status'),
            document.getElementById('subscription-status-settings')
        ];
        subStatuses.forEach(st => {
            if (st) {
                st.textContent = state.user.tier === 'premium' ? 'Premium Member' : 'Free Tier';
                st.className = state.user.tier === 'premium' ? 
                    'text-[12px] font-bold text-accent-pink' : 
                    'text-[12px] font-medium text-secondary';
            }
        });
        
        // Update name display
        const nameDisplays = document.querySelectorAll('h3.text-xl.font-bold, h2.font-display-lg');
        nameDisplays.forEach(d => {
            if ((d.textContent === 'Alex Riviera' || d.textContent === 'John Smith') && state.user.username !== 'demo') {
                d.textContent = state.user.username;
            }
        });

        // Update discipline display
        const discipline = localStorage.getItem('enggtv_discipline') || 'FE_Other Discipline';
        const disciplineBadge = document.getElementById('discipline-badge-display');
        const disciplineProfile = document.getElementById('discipline-profile-display');
        const disciplineInfo = document.getElementById('user-discipline-display');

        if (disciplineBadge) disciplineBadge.textContent = discipline;
        if (disciplineProfile) disciplineProfile.textContent = discipline;
        if (disciplineInfo) disciplineInfo.textContent = discipline;

        // Update Exam Headline
        const examHeadline = document.getElementById('exam-headline');
        if (examHeadline) {
            if (discipline === 'Mechanical') {
                examHeadline.textContent = 'FE Mechanical Mock Exam';
            } else if (discipline === 'Civil' || discipline === 'Civil Engineering') {
                examHeadline.textContent = 'FE Civil Mock Exam';
            } else if (discipline === 'Chemical') {
                examHeadline.textContent = 'FE Chemical Mock Exam';
            } else if (discipline === 'Environmental') {
                examHeadline.textContent = 'FE Environmental Mock Exam';
            } else if (discipline === 'Industrial') {
                examHeadline.textContent = 'FE Industrial Mock Exam';
            } else if (discipline === 'Electrical and Computer') {
                examHeadline.textContent = 'FE Electrical and Computer Mock Exam';
            } else {
                examHeadline.textContent = 'FE Other discipline Mock Exam';
            }
        }
        
        // Update Premium Expiration
        const expiryRow = document.getElementById('premium-expiry-row');
        const expiryDisplay = document.getElementById('premium-expiry-display');
        const joinedDisplay = document.getElementById('date-joined-display');

        if (expiryRow) {
            if (state.user.tier === 'premium') {
                expiryRow.classList.remove('hidden');
                
                // If we have a joined date in the UI, calculate 1 month after
                // Default in HTML is "April 26, 2026", so "May 26, 2026"
                if (joinedDisplay && joinedDisplay.textContent.includes('April 26')) {
                    expiryDisplay.textContent = 'May 26, 2026';
                }
            } else {
                expiryRow.classList.add('hidden');
            }
        }

        // Hide Subscription Plan button for premium users
        const subPlanBtn = document.getElementById('btn-subscription');
        if (subPlanBtn) {
            if (state.user.tier === 'premium') {
                subPlanBtn.classList.add('hidden');
            } else {
                subPlanBtn.classList.remove('hidden');
            }
        }
    }





    // Mobile Menu Toggle
    function setupMobileMenu() {
        if (!menuToggle) return;

        menuToggle.addEventListener('click', () => {
            sidebar.classList.toggle('active');
            sidebarOverlay.classList.toggle('active');
        });

        sidebarOverlay.addEventListener('click', () => {
                sidebar.classList.remove('active');
            sidebarOverlay.classList.remove('active');
        });
    }


    function prepareQuestions(questions) {
        return questions.map(q => {
            // Deep clone to avoid modifying original data
            const newQ = JSON.parse(JSON.stringify(q));
            
            // Option shuffling removed to ensure cross-device consistency
            
            // Re-assign labels and update final_answer if it exists
            const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
            newQ.options.forEach((opt, idx) => {
                opt.originalIndex = idx; // Keep for internal mapping consistency
                const newLabel = labels[idx] || String.fromCharCode(65 + idx);
                opt.label = newLabel;
                // If this is the correct option, update the final_answer reference in the solution
                if (opt.is_correct && newQ.solution) {
                    newQ.solution.final_answer = newLabel;
                }
            });
            
            return newQ;
        });
    }

    // Navigation Logic
    function setupNavigation() {
        const allNavItems = document.querySelectorAll('.nav-links li, #bottom-nav li');
        allNavItems.forEach(item => {
            item.addEventListener('click', (e) => {
                if (item.id === 'bottom-nav-revise') {
                    e.preventDefault();
                    if (typeof window.openFlashcardStudio === 'function') {
                        window.openFlashcardStudio();
                    }
                    return;
                }
                const pageId = item.getAttribute('data-page');
                if (pageId) {
                    navigateTo(pageId);
                }
            });
        });
    }

    window.navigateTo = function(pageId) {
        if (pageId === 'settings') pageId = 'dashboard';
        if (state.currentPage === 'quiz-view' && pageId !== 'quiz-view') {
            stopTimer();
        }
        state.currentPage = pageId;
        
        // Reset theme to default when navigating between main pages
        if (pageId !== 'quiz-view' && pageId !== 'results-view') {
            if (window.updateBackgroundTheme) window.updateBackgroundTheme('default');
        }
        
        // Auto-hide navigation and header for focused sessions (Quiz/Exam)
        // Persistent Study Notes Header Bar Toggle
        const bdropEl = document.getElementById('notes-megamenu-backdrop');
        const mdropEl = document.getElementById('notes-megamenu-dropdown');
        if (pageId !== 'notes') {
            if (bdropEl) bdropEl.classList.add('hidden', 'opacity-0');
            if (mdropEl) mdropEl.classList.add('hidden', 'opacity-0');
        }
        const notesSubbar = document.getElementById('notes-header-subbar');
        if (notesSubbar) {
            if (pageId === 'notes-content-view') {
                notesSubbar.classList.remove('hidden');
                notesSubbar.classList.add('flex');
                document.body.classList.add('notes-view-active');
            } else {
                notesSubbar.classList.add('hidden');
                notesSubbar.classList.remove('flex');
                document.body.classList.remove('notes-view-active');
            }
        }

        if (pageId === 'quiz-view') {
            document.body.classList.add('nav-hidden');
        } else {
            document.body.classList.remove('nav-hidden');
        }

        // Update Title
        const titles = {
            'dashboard': 'Settings',
            'study': 'Assessment Center',
            'exam': 'Mock Exam',
            'formulas': 'Formula Reference',
            'settings': 'Settings',
            'quiz-view': 'Practice Session',

            'achievements-view': 'Achievements',
            'leaderboard': 'Leaderboard',
            'feedback': 'Feedback & Diagnostics',
            'tv': 'ENGG.tv Clips',
            'courses': 'ENGG.tv'
        };


        if (pageTitle) {
            pageTitle.textContent = titles[pageId] || 'ENGG.tv';
        }

        const performNav = () => {
            // Toggle Pages
            pages.forEach(page => {
                page.classList.remove('active');
                if (page.id === pageId) {
                    page.classList.add('active');
                }
            });

            if (typeof window.updateHeaderContextualTabs === 'function') {
                window.updateHeaderContextualTabs(pageId);
            }

            // Specific Page Logic
            if (pageId === 'dashboard') {
                updateDashboardStats();
                updateGamificationUI();
                if (typeof initAccountInfo === 'function') initAccountInfo();
                const selectDisc = document.getElementById('select-discipline');
                if (selectDisc) selectDisc.value = localStorage.getItem('enggtv_discipline') || 'Mechanical';
                if (typeof renderRecentActivity === 'function') renderRecentActivity();
            }
            if (pageId === 'settings') {
                updateGamificationUI();
            }
            if (pageId === 'feedback') {
                if (typeof updateDashboardCharts === 'function') updateDashboardCharts();
                if (typeof updateDashboardStats === 'function') updateDashboardStats();
                if (typeof renderDiagnosticReport === 'function') renderDiagnosticReport();
                if (typeof updateGamificationUI === 'function') updateGamificationUI();
                if (typeof renderRecentActivity === 'function') renderRecentActivity();
            }
            if (pageId === 'achievements-view') {
                renderAchievements();
            }
            if (pageId === 'leaderboard') {
                renderLeaderboard();
            }
            if (pageId === 'study') {
                renderSubjects();
            }
            if (pageId === 'tv') {
                if (typeof window.initTvHub === 'function') {
                    window.initTvHub();
                } else if (typeof window.showTvGrid === 'function') {
                    window.showTvGrid();
                }
            }
            if (pageId === 'courses') {
                const coursesEl = document.getElementById('courses');
                const headerEl = document.getElementById('main-header');
                const mainEl = document.querySelector('main');
                if (coursesEl && headerEl && mainEl) {
                    const mainPt = parseFloat(getComputedStyle(mainEl).paddingTop) || 80;
                    coursesEl.style.marginTop = `${headerEl.offsetHeight - mainPt}px`;
                    const leftCard = coursesEl.querySelector('.lg\\:sticky');
                    if (leftCard) leftCard.style.top = `${headerEl.offsetHeight}px`;
                }
                const activeDisc = localStorage.getItem('enggtv_discipline') || (state.user && state.user.discipline) || 'Mechanical';
                const coursesAllowed = typeof window.isCoursesEnabledForDiscipline === 'function'
                    ? window.isCoursesEnabledForDiscipline(activeDisc)
                    : true;
                if (!coursesAllowed) {
                    navigateTo('dashboard');
                    return;
                }
                if (typeof window.initCoursesPage === 'function') {
                    window.initCoursesPage();
                }
            }
            if (pageId !== 'courses') {
                if (typeof window.pauseCourseVideo === 'function') {
                    window.pauseCourseVideo();
                }
            }
            if (pageId === 'notes') {
                if (typeof window.switchStudyMode === 'function') window.switchStudyMode('notes');
                if (typeof renderNotes === 'function') renderNotes();
                if (typeof window.openNotesMegamenu === 'function') {
                    window.openNotesMegamenu();
                }
            }
            if (pageId !== 'notes' && pageId !== 'tv') {
                if (typeof window.closeFlashcardStudio === 'function') window.closeFlashcardStudio(false);
            }
            if (pageId === 'flashcards' || pageId === 'revise') {
                navigateTo('tv'); return;
                if (typeof window.switchStudyMode === 'function') {
                    window.switchStudyMode('flashcards');
                }
                return;
            }
            // Update nav active state (Sidebar and Bottom Nav)
            const allNavLinks = document.querySelectorAll('.nav-links li, #bottom-nav li');
            allNavLinks.forEach(link => {
                const targetPage = link.getAttribute('data-page');
                if (targetPage === pageId || (pageId === 'notes-content-view' && targetPage === 'notes')) {
                    link.classList.add('active');
                } else {
                    link.classList.remove('active');
                }
            });

            // Close sidebar on mobile if it exists
            if (typeof sidebar !== 'undefined' && sidebar) sidebar.classList.remove('active');
            if (typeof sidebarOverlay !== 'undefined' && sidebarOverlay) sidebarOverlay.classList.remove('active');

            if (!window.__skipScrollToTop) {
                window.scrollTo(0, 0);
            }
            window.__skipScrollToTop = false;
        };

        if (document.startViewTransition) {
            try {
                document.startViewTransition(performNav);
            } catch (e) {
                console.warn("View transition aborted:", e);
                performNav();
            }
        } else {
            performNav();
        }
    };

    
    function renderSubjects() {
        if (typeof window.ensureSolvedProblemsIngested === 'function') {
            window.ensureSolvedProblemsIngested();
        }
        if (!subjectList) return;
        subjectList.innerHTML = '';
        
        const colors = [
            {bg: 'bg-primary-fixed', text: 'text-primary', icon: 'thermostat'},
            {bg: 'bg-tertiary-fixed', text: 'text-tertiary', icon: 'water_drop'},
            {bg: 'bg-orange-100', text: 'text-primary', icon: 'architecture'},
            {bg: 'bg-primary-fixed-dim/30', text: 'text-primary', icon: 'waves'},
            {bg: 'bg-green-100', text: 'text-green-700', icon: 'payments'}
        ];
        
        state.subjects.forEach((subject, idx) => {
            const color = colors[idx % colors.length];
            
            // Calculate progress
            const questionsInSubject = (getQuestionsSource()[subject.id] || []).length;
            const completedKey = getSubjectProgressKey(subject.id);
            const completed = (state.userProgress[completedKey] && state.userProgress[completedKey].completed) || 0;
            const percentage = questionsInSubject > 0 ? Math.round((completed / questionsInSubject) * 100) : 0;
            
            const subjectCard = document.createElement('div');
            subjectCard.className = 'stagger-item glass-card p-6 flex flex-col gap-4 active:scale-[0.98] transition-transform duration-150 cursor-pointer';
            subjectCard.style.animationDelay = `${idx * 100}ms`;
            
            subjectCard.onclick = () => startQuiz(subject.id);
            
            subjectCard.innerHTML = `
                <div class="flex justify-between items-start">
                    <div class="flex items-center gap-4">
                        <div class="w-12 h-12 rounded-xl ${color.bg} flex items-center justify-center">
                            <span class="material-symbols-outlined ${color.text} text-2xl" data-icon="${color.icon}">${color.icon}</span>
                        </div>
                        <div>
                            <h3 class="font-title-sm text-title-sm text-on-surface dark:text-slate-100">${subject.name}</h3>
                            <p class="text-xs text-slate-400 dark:text-slate-500 font-medium">${questionsInSubject} questions available</p>
                        </div>
                    </div>
                    <span class="font-label-caps text-label-caps text-secondary dark:text-pink-400">${percentage}%</span>
                </div>
                <div class="w-full bg-surface-container-high h-2.5 rounded-full overflow-hidden">
                    <div class="bg-secondary h-full rounded-full" style="width: ${percentage}%"></div>
                </div>
            `;
            
            subjectCard.classList.add('subject-card-tilt');
            subjectList.appendChild(subjectCard);
        });
        updateDashboardStats();
        initTilt();
    }
    window.renderSubjects = renderSubjects;

    
    // =========================================================================
    // FE Study Notes Megamenu & Chapter Navigation
    // =========================================================================
    let currentNotesSubjectFilter = 'all';
    let currentNotesChapterFilter = 'all';
    let cachedNotesHierarchy = null;
    let notesMegamenuActiveSubject = null;

    function getDisciplineSubjectOrder(discipline) {
        const disc = (discipline || '').toLowerCase();
        if (disc.includes('mech')) {
            return [
                "Mathematics", "Probability and Statistics", "Ethics and Professional Practice", 
                "Engineering Economics", "Electricity and Magnetism", "Statics", 
                "Dynamics, Kinematics and Vibrations", "Mechanics of Materials", 
                "Material Properties and Processing", "Fluid Mechanics", "Thermodynamics", 
                "Heat Transfer", "Measurements, Instrumentation and Controls", 
                "Mechanical Design and Analysis"
            ];
        }
        if (disc.includes('civil')) {
            return [
                "Mathematics and Statistics", "Ethics and Professional Practice", "Engineering Economics", 
                "Statics", "Dynamics", "Mechanics of Materials", "Materials", "Fluid Mechanics", 
                "Surveying", "Water Resources and Environmental Engineering", "Structural Engineering", 
                "Geotechnical Engineering", "Transportation Engineering", "Construction Engineering"
            ];
        }
        if (disc.includes('elect')) {
            return [
                "Mathematics", "Probability and Statistics", "Ethics and Professional Practice", 
                "Engineering Economics", "Properties of Electrical Materials", "Circuit Analysis", 
                "Linear Systems", "Signal Processing", "Electronics", "Power Systems", 
                "Electromagnetics", "Control Systems", "Communications", "Computer Networks", 
                "Digital Systems", "Computer Systems", "Software Engineering"
            ];
        }
        if (disc.includes('chem')) {
            return [
                "Mathematics", "Probability and Statistics", "Engineering Sciences", "Computational Tools", 
                "Materials", "Chemistry", "Fluid Mechanics", "Thermodynamics", "Material and Energy Balances", 
                "Heat Transfer", "Mass Transfer and Separation", "Chemical Reaction Engineering", 
                "Process Design and Economics", "Process Control", "Safety, Health, and Environment", 
                "Ethics and Professional Practice"
            ];
        }
        if (disc.includes('indust')) {
            return [
                "Mathematics", "Engineering Sciences", "Ethics and Professional Practice", 
                "Engineering Economics", "Probability and Statistics", "Modeling and Quantitative Analysis", 
                "Engineering Management", "Manufacturing, Service, and Other Production Systems", 
                "Facilities and Supply Chain", "Human Factors, Ergonomics, and Safety", "Work Design", 
                "Quality", "Systems Engineering, Analysis, and Design"
            ];
        }
        if (disc.includes('env')) {
            return [
                "Mathematics", "Probability and Statistics", "Ethics and Professional Practice", 
                "Engineering Economics", "Fundamental Principles", "Environmental Chemistry", 
                "Health Hazards and Risk Assessment", "Fluid Mechanics and Hydraulics", "Thermodynamics", 
                "Surface Water Resources and Hydrology", "Groundwater, Soils, and Sediments", 
                "Water and Wastewater", "Air Quality and Control", "Solid and Hazardous Waste", 
                "Energy and Environment"
            ];
        }
        return [
            "Mathematics", "Probability and Statistics", "Chemistry and Biology", "Chemistry", 
            "Measurements, Instrumentation and Controls", "Engineering Ethics and Societal Impacts", 
            "Safety, Health, and Environment", "Engineering Economics", "Statics", "Dynamics", 
            "Strength of Materials", "Mechanics of Materials", "Material Properties and Processing", 
            "Materials", "Fluid Mechanics", "Electricity and Magnetism", "Thermodynamics", 
            "Thermodynamics and Heat Transfer"
        ];
    }

    // Global Chapter Orders for Study Notes and Flashcards
    const momChaptersOrder = [
            "Shear and Moment Diagrams",
            "Mohr's Circle",
            "Uniaxial Stress- Strain",
            "Stress and Strain Caused by Axial Loads",
            "Stress and Strain Caused by Bending Loads",
            "Stress and Strain Caused by Torsional Loads",
            "Thermal Deformations",
            "Pressure Vessels",
            "Two-Dimensional Stress/Strain",
            "Hooke's Law",
            "Torsion",
            "Beams",
            "Elastic Strain Energy",
            "Combined Loading",
            "Deformations",
            "Columns",
            "Static Indeterminacy"
        ];

        const staticsChaptersOrder = [
            "Resultants of Force Systems",
            "Resolution of Forces",
            "Moments and Couple",
            "Systems of Forces",
            "Equilibrium of Rigid Bodies",
            "Concurrent Forces",
            "Concurrent Force Systems",
            "Centroids",
            "Moment of Inertia",
            "Static Friction",
            "Screw Thread",
            "Belt Friction",
            "Statically Determinate Truss"
        ];

        const ethicsChaptersOrder = [
            "Codes of ethics",
            "Public health, safety, and welfare",
            "Intellectual property",
            "Societal considerations"
        ];

        const mathChaptersOrder = [
            "Math Basics",
            "Analytic Geometry",
            "Calculus",
            "Differential Equations",
            "Linear Algebra",
            "Numerical Methods",
            "Algorithm and Logic Development"
        ];

        window.getChapterIndex = getChapterIndex;
        function getChapterIndex(subName, chapName, fallbackIdx) {
            const cleanSub = (subName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            if (cleanSub.includes('material') && cleanSub.includes('mechanic')) {
                const cleanChap = (chapName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
                let mIdx = momChaptersOrder.findIndex(o => o.toLowerCase().replace(/[^a-z0-9]/g, '') === cleanChap);
                if (mIdx !== -1) return mIdx;
                mIdx = momChaptersOrder.findIndex(o => {
                    const cleanO = o.toLowerCase().replace(/[^a-z0-9]/g, '');
                    return cleanChap.includes(cleanO) || cleanO.includes(cleanChap);
                });
                if (mIdx !== -1) return mIdx;
            }

            if (cleanSub.includes('static')) {
                const cleanChap = (chapName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
                let sIdx = staticsChaptersOrder.findIndex(o => o.toLowerCase().replace(/[^a-z0-9]/g, '') === cleanChap);
                if (sIdx !== -1) return sIdx;
                sIdx = staticsChaptersOrder.findIndex(o => {
                    const cleanO = o.toLowerCase().replace(/[^a-z0-9]/g, '');
                    return cleanChap.includes(cleanO) || cleanO.includes(cleanChap);
                });
                if (sIdx !== -1) return sIdx;
            }

            if (cleanSub.includes('ethic')) {
                const cleanChap = (chapName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
                let eIdx = ethicsChaptersOrder.findIndex(o => o.toLowerCase().replace(/[^a-z0-9]/g, '') === cleanChap);
                if (eIdx !== -1) return eIdx;
                eIdx = ethicsChaptersOrder.findIndex(o => {
                    const cleanO = o.toLowerCase().replace(/[^a-z0-9]/g, '');
                    return cleanChap.includes(cleanO) || cleanO.includes(cleanChap);
                });
                if (eIdx !== -1) return eIdx;
            }
            if (cleanSub.includes('math')) {
                const cleanChap = (chapName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
                let mIdx = mathChaptersOrder.findIndex(o => o.toLowerCase().replace(/[^a-z0-9]/g, '') === cleanChap);
                if (mIdx !== -1) return mIdx;
                mIdx = mathChaptersOrder.findIndex(o => {
                    const cleanO = o.toLowerCase().replace(/[^a-z0-9]/g, '');
                    return cleanChap.includes(cleanO) || cleanO.includes(cleanChap);
                });
                if (mIdx !== -1) return mIdx;
            }
            return fallbackIdx != null ? fallbackIdx : 999;
        }

    function buildNotesHierarchy(filteredNotes, currentDiscipline) {
        const subjectsMap = {};
        filteredNotes.forEach((item, idx) => {
            const sub = item.subject || 'General';
            const chap = item.chapter || 'General';
            const topic = (item.topic || '').trim();

            if (!subjectsMap[sub]) {
                subjectsMap[sub] = {
                    name: sub,
                    totalNotes: 0,
                    chapters: {}
                };
            }
            subjectsMap[sub].totalNotes++;

            if (!subjectsMap[sub].chapters[chap]) {
                subjectsMap[sub].chapters[chap] = {
                    count: 0,
                    firstIdx: idx,
                    topicsMap: {},
                    topics: []
                };
            }
            subjectsMap[sub].chapters[chap].count++;
            if (topic && !subjectsMap[sub].chapters[chap].topicsMap[topic]) {
                subjectsMap[sub].chapters[chap].topicsMap[topic] = true;
                subjectsMap[sub].chapters[chap].topics.push(topic);
            }
        });


        // Chapter order defined at module scope

        const subjectList = Object.keys(subjectsMap).map(subName => {
            const subData = subjectsMap[subName];
            const chList = Object.keys(subData.chapters).map(chName => ({
                name: chName,
                count: subData.chapters[chName].count,
                firstIdx: subData.chapters[chName].firstIdx,
                topics: subData.chapters[chName].topics
            }));
            chList.sort((a, b) => getChapterIndex(subName, a.name, a.firstIdx) - getChapterIndex(subName, b.name, b.firstIdx));
            return {
                name: subName,
                totalNotes: subData.totalNotes,
                chapterCount: chList.length,
                chapters: chList
            };
        });

        const orderList = getDisciplineSubjectOrder(currentDiscipline);
        function getSubjectIndex(subName) {
            const cleanSub = (subName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            // 1. Exact normalized match
            let idx = orderList.findIndex(o => o.toLowerCase().replace(/[^a-z0-9]/g, '') === cleanSub);
            if (idx !== -1) return idx;
            // 2. Fallback prefix or substring match
            idx = orderList.findIndex(o => {
                const cleanO = o.toLowerCase().replace(/[^a-z0-9]/g, '');
                return cleanSub.includes(cleanO) || cleanO.includes(cleanSub);
            });
            return idx !== -1 ? idx : 999;
        }

        subjectList.sort((a, b) => getSubjectIndex(a.name) - getSubjectIndex(b.name));

        return {
            discipline: currentDiscipline,
            totalNotes: filteredNotes.length,
            subjects: subjectList
        };
    }

    function updateNotesMegamenuTriggerLabel(hierarchy) {
        const label = document.getElementById('notes-megamenu-label');
        if (!label || !hierarchy) return;

        if (currentNotesSubjectFilter === 'all' || !currentNotesSubjectFilter) {
            label.textContent = `All Subjects (${hierarchy.subjects.length} • ${hierarchy.totalNotes} Notes)`;
            return;
        }

        const cleanSubName = currentNotesSubjectFilter.replace(/^\d+\.\s*/, '');
        if (currentNotesChapterFilter === 'all' || !currentNotesChapterFilter) {
            const subObj = hierarchy.subjects.find(s => s.name.toLowerCase() === currentNotesSubjectFilter.toLowerCase());
            const count = subObj ? subObj.totalNotes : 0;
            label.textContent = `${cleanSubName} (${count} Notes)`;
        } else {
            const subObj = hierarchy.subjects.find(s => s.name.toLowerCase() === currentNotesSubjectFilter.toLowerCase());
            const chObj = subObj ? subObj.chapters.find(c => c.name.toLowerCase() === currentNotesChapterFilter.toLowerCase()) : null;
            const count = chObj ? chObj.count : 0;
            label.textContent = `${cleanSubName} > ${currentNotesChapterFilter} (${count})`;
        }
    }

    function highlightNotesSearchMatch(text, query) {
        if (!query || !text) return text;
        const qClean = query.trim().replace(/[.*+?^$${}()|[\]\\]/g, '\\$&');
        if (!qClean) return text;
        try {
            const regex = new RegExp('(' + qClean + ')', 'gi');
            return text.replace(regex, '<mark class="bg-amber-300/90 dark:bg-amber-400/50 text-slate-900 dark:text-amber-100 px-0.5 rounded font-bold">$1</mark>');
        } catch (e) {
            return text;
        }
    }

    function renderNotesMegamenuSubjects(filterQuery = '') {
        const listEl = document.getElementById('notes-megamenu-subjects-list');
        if (!listEl) return;
        if (!cachedNotesHierarchy) {
            const currentDiscipline = localStorage.getItem('enggtv_discipline') || 'Mechanical';
            const filteredNotes = (typeof notesData !== 'undefined' ? notesData : []).filter(item => item.discipline === currentDiscipline);
            cachedNotesHierarchy = buildNotesHierarchy(filteredNotes, currentDiscipline);
        }
        if (!cachedNotesHierarchy) return;

        const q = (filterQuery || '').toLowerCase().trim();
        const subjects = cachedNotesHierarchy.subjects;
        let html = '';

        if (q) {
            // Count total matching chapters & topics across syllabus
            let totalMatchingChapters = 0;
            let totalMatchingTopics = 0;
            subjects.forEach(sub => {
                sub.chapters.forEach(ch => {
                    const chMatches = ch.name.toLowerCase().includes(q) || sub.name.toLowerCase().includes(q);
                    const matchingTops = ch.topics ? ch.topics.filter(t => t.toLowerCase().includes(q)) : [];
                    if (chMatches || matchingTops.length > 0) {
                        totalMatchingChapters++;
                        totalMatchingTopics += (matchingTops.length > 0 ? matchingTops.length : 1);
                    }
                });
            });

            const isAllResultsActive = (!notesMegamenuActiveSubject || notesMegamenuActiveSubject === 'all_results');

            html += `
                <div onclick="window.setNotesMegamenuActiveSubject('all_results')" class="flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-all border ${isAllResultsActive ? 'bg-gradient-to-r from-[#be0055] to-pink-600 text-white font-bold shadow-md shadow-pink-500/20 border-pink-500' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'}">
                    <div class="flex items-center gap-2 min-w-0">
                        <span class="material-symbols-outlined text-[17px] ${isAllResultsActive ? 'text-white' : 'text-[#be0055] dark:text-pink-400'}">search_check</span>
                        <span class="text-xs truncate font-bold">All Matching Topics (${totalMatchingTopics})</span>
                    </div>
                    <span class="px-2 py-0.5 rounded-md text-[10px] font-bold ${isAllResultsActive ? 'bg-white/20 text-white' : 'bg-pink-500/10 text-[#be0055] dark:text-pink-300'}">${totalMatchingChapters} chaps</span>
                </div>
            `;

            subjects.forEach(sub => {
                let subMatchingChapters = 0;
                let subMatchingTopics = 0;
                sub.chapters.forEach(ch => {
                    const chMatches = ch.name.toLowerCase().includes(q) || sub.name.toLowerCase().includes(q);
                    const matchingTops = ch.topics ? ch.topics.filter(t => t.toLowerCase().includes(q)) : [];
                    if (chMatches || matchingTops.length > 0) {
                        subMatchingChapters++;
                        subMatchingTopics += (matchingTops.length > 0 ? matchingTops.length : 1);
                    }
                });

                if (subMatchingChapters === 0) return;

                const isSubActive = (notesMegamenuActiveSubject && notesMegamenuActiveSubject.toLowerCase() === sub.name.toLowerCase());

                html += `
                    <div class="group/sub rounded-xl transition-all border ${isSubActive ? 'bg-pink-500/10 border-pink-500/40 text-[#be0055] dark:text-pink-300 shadow-sm' : 'border-transparent hover:bg-slate-100/80 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-200'}">
                        <div data-sub="${encodeURIComponent(sub.name)}" onclick="event.stopPropagation(); window.setNotesMegamenuActiveSubjectFromEl(this, event)" class="flex items-center justify-between p-2.5 cursor-pointer">
                            <div class="flex items-center gap-2 min-w-0">
                                <span class="material-symbols-outlined text-[16px] ${isSubActive ? 'text-[#be0055] dark:text-pink-400' : 'text-slate-400'}">folder</span>
                                <span class="text-xs font-semibold truncate ${isSubActive ? 'text-[#be0055] dark:text-pink-300 font-bold' : ''}">${highlightNotesSearchMatch(sub.name, q)}</span>
                            </div>
                            <div class="flex items-center gap-1.5 shrink-0">
                                <span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#be0055] text-white">${subMatchingTopics} topics</span>
                                <span class="material-symbols-outlined text-[16px] text-slate-400 transition-transform ${isSubActive ? 'rotate-90 sm:rotate-0' : ''}">chevron_right</span>
                            </div>
                        </div>

                        <!-- Mobile Inline Accordion with Matching Topics -->
                        <div class="sm:hidden px-3 pb-3 pt-1 space-y-2 border-t border-slate-200/40 dark:border-slate-800/40 ${isSubActive ? 'block' : 'hidden'}">
                            <div class="grid grid-cols-1 gap-1.5 pt-1">
                                ${sub.chapters.map(ch => {
                                    const chMatches = ch.name.toLowerCase().includes(q);
                                    const matchingTops = ch.topics ? ch.topics.filter(t => t.toLowerCase().includes(q)) : [];
                                    if (!chMatches && matchingTops.length === 0) return '';
                                    return `
                                        <div class="rounded-xl border transition-all overflow-hidden border-pink-500/80 bg-pink-500/10 shadow-sm">
                                            <div data-sub="${encodeURIComponent(sub.name)}" data-chap="${encodeURIComponent(ch.name)}" onclick="window.selectNotesSubjectChapterFromEl(this)" class="p-2.5 text-xs flex items-center justify-between cursor-pointer font-bold text-[#be0055] dark:text-pink-300">
                                                <div class="flex items-center gap-1.5 min-w-0">
                                                    <span class="material-symbols-outlined text-[15px] text-[#be0055] dark:text-pink-400 shrink-0">menu_book</span>
                                                    <span class="truncate">${highlightNotesSearchMatch(ch.name, q)}</span>
                                                </div>
                                                <span class="text-[10px] font-bold px-1.5 py-0.5 rounded ml-2 shrink-0 bg-[#be0055] text-white">${ch.count}</span>
                                            </div>
                                            ${ch.topics && ch.topics.length > 0 ? `
                                                <div class="px-2.5 pb-2 pt-0.5 space-y-1 border-t border-slate-100 dark:border-slate-800/60">
                                                    ${ch.topics.map(top => {
                                                        const isMatch = top.toLowerCase().includes(q);
                                                        return `
                                                            <div data-sub="${encodeURIComponent(sub.name)}" data-chap="${encodeURIComponent(ch.name)}" data-topic="${encodeURIComponent(top)}" onclick="event.stopPropagation(); window.selectNotesTopicFromEl(this)" class="flex items-center gap-1.5 text-[11px] py-1 px-1.5 rounded cursor-pointer transition-all ${isMatch ? 'bg-pink-500/20 text-[#be0055] dark:text-pink-200 font-bold' : 'text-slate-500 dark:text-slate-400 hover:text-[#be0055]'}">
                                                                <span class="w-1.5 h-1.5 rounded-full ${isMatch ? 'bg-[#be0055]' : 'bg-slate-300'} shrink-0"></span>
                                                                <span class="truncate">${highlightNotesSearchMatch(top, q)}</span>
                                                                ${isMatch ? '<span class="ml-auto text-[9px] px-1 rounded bg-[#be0055] text-white font-bold">Topic Match</span>' : ''}
                                                            </div>
                                                        `;
                                                    }).join('')}
                                                </div>
                                            ` : ''}
                                        </div>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    </div>
                `;
            });

        } else {
            // Normal browsing (no query)
            const isAllSelected = (currentNotesSubjectFilter === 'all' || !currentNotesSubjectFilter);
            html += `
                <div onclick="window.selectNotesSubjectChapter('all', 'all')" class="flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-all border ${isAllSelected ? 'bg-pink-500/15 border-pink-500/50 text-[#be0055] dark:text-pink-300 font-bold shadow-sm' : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'}">
                    <div class="flex items-center gap-2 min-w-0">
                        <span class="material-symbols-outlined text-[17px] ${isAllSelected ? 'text-[#be0055] dark:text-pink-400' : 'text-slate-400'}">apps</span>
                        <span class="text-xs truncate font-bold">All Subjects (Complete Syllabus)</span>
                    </div>
                    <span class="px-2 py-0.5 rounded-md text-[10px] font-bold ${isAllSelected ? 'bg-[#be0055] text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}">${cachedNotesHierarchy.totalNotes}</span>
                </div>
            `;

            subjects.forEach(sub => {
                const isSubActive = (notesMegamenuActiveSubject && notesMegamenuActiveSubject.toLowerCase() === sub.name.toLowerCase());
                const isSubFiltered = (currentNotesSubjectFilter && currentNotesSubjectFilter.toLowerCase() === sub.name.toLowerCase());

                html += `
                    <div class="group/sub rounded-xl transition-all border ${isSubActive ? 'bg-pink-500/10 border-pink-500/40 text-[#be0055] dark:text-pink-300 shadow-sm' : 'border-transparent hover:bg-slate-100/80 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-200'}">
                        <div data-sub="${encodeURIComponent(sub.name)}" onclick="event.stopPropagation(); window.setNotesMegamenuActiveSubjectFromEl(this, event)" onmouseenter="if(window.innerWidth>=640){ window.setNotesMegamenuActiveSubjectFromEl(this, event); }" class="flex items-center justify-between p-2.5 cursor-pointer">
                            <div class="flex items-center gap-2 min-w-0">
                                <span class="material-symbols-outlined text-[16px] ${isSubFiltered ? 'text-[#be0055] dark:text-pink-400' : 'text-slate-400'}">folder</span>
                                <span class="text-xs font-semibold truncate ${isSubFiltered ? 'text-[#be0055] dark:text-pink-300 font-bold' : ''}">${sub.name}</span>
                            </div>
                            <div class="flex items-center gap-1.5 shrink-0">
                                <span class="px-2 py-0.5 rounded-md text-[10px] font-bold ${isSubFiltered ? 'bg-[#be0055] text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}">${sub.totalNotes}</span>
                                <span class="material-symbols-outlined text-[16px] text-slate-400 transition-transform ${isSubActive ? 'rotate-90 sm:rotate-0' : ''}">chevron_right</span>
                            </div>
                        </div>

                        <!-- Mobile Inline Accordion with Chapters & Topics -->
                        <div class="sm:hidden px-3 pb-3 pt-1 space-y-2 border-t border-slate-200/40 dark:border-slate-800/40 ${isSubActive ? 'block' : 'hidden'}">
                            <div data-sub="${encodeURIComponent(sub.name)}" data-chap="all" onclick="window.selectNotesSubjectChapterFromEl(this)" class="p-2 rounded-lg text-xs font-semibold flex items-center justify-between bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 cursor-pointer hover:bg-pink-500/20">
                                <span>All Chapters in ${sub.name}</span>
                                <span class="text-[10px] font-bold bg-[#be0055] text-white px-1.5 py-0.5 rounded">${sub.totalNotes}</span>
                            </div>
                            <div class="grid grid-cols-1 gap-1.5 pt-1">
                                ${sub.chapters.map(ch => {
                                    const isChActive = (currentNotesSubjectFilter.toLowerCase() === sub.name.toLowerCase() && currentNotesChapterFilter.toLowerCase() === ch.name.toLowerCase());
                                    return `
                                        <div class="rounded-xl border transition-all overflow-hidden ${isChActive ? 'border-pink-500/80 bg-pink-500/10 shadow-sm' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60'}">
                                            <div data-sub="${encodeURIComponent(sub.name)}" data-chap="${encodeURIComponent(ch.name)}" onclick="window.selectNotesSubjectChapterFromEl(this)" class="p-2.5 text-xs flex items-center justify-between cursor-pointer font-bold ${isChActive ? 'text-[#be0055] dark:text-pink-300' : 'text-slate-800 dark:text-slate-100'}">
                                                <div class="flex items-center gap-1.5 min-w-0">
                                                    <span class="material-symbols-outlined text-[15px] text-[#be0055] dark:text-pink-400 shrink-0">menu_book</span>
                                                    <span class="truncate">${ch.name}</span>
                                                </div>
                                                <span class="text-[10px] font-bold px-1.5 py-0.5 rounded ml-2 shrink-0 ${isChActive ? 'bg-[#be0055] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}">${ch.count}</span>
                                            </div>
                                            ${ch.topics && ch.topics.length > 0 ? `
                                                <div class="px-2.5 pb-2 pt-0.5 space-y-1 border-t border-slate-100 dark:border-slate-800/60">
                                                    ${ch.topics.map(top => `
                                                        <div data-sub="${encodeURIComponent(sub.name)}" data-chap="${encodeURIComponent(ch.name)}" data-topic="${encodeURIComponent(top)}" onclick="event.stopPropagation(); window.selectNotesTopicFromEl(this)" class="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400 hover:text-[#be0055] dark:hover:text-pink-300 py-1 px-1.5 rounded cursor-pointer hover:bg-pink-50/50 dark:hover:bg-pink-950/30">
                                                            <span class="w-1.5 h-1.5 rounded-full bg-pink-400 shrink-0"></span>
                                                            <span class="truncate">${top}</span>
                                                        </div>
                                                    `).join('')}
                                                </div>
                                            ` : ''}
                                        </div>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    </div>
                `;
            });
        }

        listEl.innerHTML = html;
    }

    function renderNotesMegamenuChapters(filterQuery = '') {
        const panelEl = document.getElementById('notes-megamenu-chapters-panel');
        if (!panelEl) return;
        if (!cachedNotesHierarchy) {
            const currentDiscipline = localStorage.getItem('enggtv_discipline') || 'Mechanical';
            const filteredNotes = (typeof notesData !== 'undefined' ? notesData : []).filter(item => item.discipline === currentDiscipline);
            cachedNotesHierarchy = buildNotesHierarchy(filteredNotes, currentDiscipline);
        }
        if (!cachedNotesHierarchy) return;

        const q = (filterQuery || '').toLowerCase().trim();
        const subjects = cachedNotesHierarchy.subjects;

        let displayChapters = [];
        let isGlobalSearch = false;
        let headerTitle = '';
        let headerSubtitle = '';

        if (q) {
            if (!notesMegamenuActiveSubject || notesMegamenuActiveSubject === 'all_results') {
                isGlobalSearch = true;
                // Gather matching chapters across ALL subjects
                subjects.forEach(sub => {
                    sub.chapters.forEach(ch => {
                        const chMatches = ch.name.toLowerCase().includes(q) || sub.name.toLowerCase().includes(q);
                        const matchingTops = ch.topics ? ch.topics.filter(t => t.toLowerCase().includes(q)) : [];
                        if (chMatches || matchingTops.length > 0) {
                            displayChapters.push({
                                ...ch,
                                subjectName: sub.name,
                                matchingTopics: matchingTops
                            });
                        }
                    });
                });
                headerTitle = `Search Results for "${filterQuery}"`;
                headerSubtitle = `Found ${displayChapters.length} matching chapter(s) across syllabus`;
            } else {
                const sub = subjects.find(s => s.name.toLowerCase() === notesMegamenuActiveSubject.toLowerCase()) || subjects[0];
                sub.chapters.forEach(ch => {
                    const chMatches = ch.name.toLowerCase().includes(q) || sub.name.toLowerCase().includes(q);
                    const matchingTops = ch.topics ? ch.topics.filter(t => t.toLowerCase().includes(q)) : [];
                    if (chMatches || matchingTops.length > 0) {
                        displayChapters.push({
                            ...ch,
                            subjectName: sub.name,
                            matchingTopics: matchingTops
                        });
                    }
                });
                headerTitle = `"${filterQuery}" in ${sub.name}`;
                headerSubtitle = `${displayChapters.length} matching chapter(s)`;
            }
        } else {
            // Normal browsing (no search query)
            const sub = subjects.find(s => s.name.toLowerCase() === (notesMegamenuActiveSubject || '').toLowerCase()) || subjects[0];
            if (!sub) {
                panelEl.innerHTML = '<div class="text-xs text-slate-400 p-4 text-center">No chapters found for this subject</div>';
                return;
            }
            displayChapters = sub.chapters.map(ch => ({
                ...ch,
                subjectName: sub.name,
                matchingTopics: []
            }));
            headerTitle = sub.name;
            headerSubtitle = `${sub.chapterCount} Chapters • ${sub.totalNotes} Handbook Notes`;
        }

        let html = `
            <div class="mb-3 pb-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                    <h4 class="text-xs font-bold text-slate-900 dark:text-white">${headerTitle}</h4>
                    <p class="text-[11px] text-slate-500 dark:text-slate-400">${headerSubtitle}</p>
                </div>
                ${!q ? `
                    <button type="button" data-sub="${encodeURIComponent(headerTitle)}" data-chap="all" onclick="window.selectNotesSubjectChapterFromEl(this)" class="px-2 py-1 text-[11px] font-bold rounded-lg border transition-all cursor-pointer border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-pink-500 hover:text-[#be0055]">
                        All Chapters (${cachedNotesHierarchy.totalNotes})
                    </button>
                ` : ''}
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        `;

        if (!displayChapters || displayChapters.length === 0) {
            html += `
                <div class="col-span-3 p-8 text-center text-xs text-slate-400">
                    <span class="material-symbols-outlined text-[32px] text-slate-300 dark:text-slate-600 block mb-2">search_off</span>
                    No topics or chapters matching "<strong>${filterQuery}</strong>". Try searching for another concept or formula.
                </div>
            `;
        } else {
            displayChapters.forEach(ch => {
                const subName = ch.subjectName;
                const isChSelected = (currentNotesSubjectFilter.toLowerCase() === subName.toLowerCase() && currentNotesChapterFilter.toLowerCase() === ch.name.toLowerCase());
                const matchingTops = ch.matchingTopics || [];
                const otherTops = ch.topics ? ch.topics.filter(t => !matchingTops.includes(t)) : [];

                html += `
                    <div class="rounded-xl border transition-all flex flex-col group overflow-hidden shadow-sm hover:shadow-md ${matchingTops.length > 0 ? 'border-pink-500/70 bg-pink-500/[0.04] dark:bg-pink-950/20' : (isChSelected ? 'bg-pink-500/[0.08] dark:bg-pink-950/30 border-pink-500 shadow-pink-500/10' : 'bg-white dark:bg-slate-900/80 border-slate-200 dark:border-slate-800/80 hover:border-pink-500/50 hover:bg-pink-50/20 dark:hover:bg-slate-900')}">
                        <!-- Chapter Header (Direct click opens chapter) -->
                        <div data-sub="${encodeURIComponent(subName)}" data-chap="${encodeURIComponent(ch.name)}" onclick="window.selectNotesSubjectChapterFromEl(this)" class="p-3 pb-2.5 flex items-center justify-between gap-2 cursor-pointer border-b border-slate-100 dark:border-slate-800/60 bg-slate-50/60 dark:bg-slate-800/40 hover:bg-pink-500/10 transition-colors" title="Open ${ch.name}">
                            <div class="min-w-0 flex-1">
                                ${isGlobalSearch ? `<span class="text-[9px] font-black uppercase tracking-wider text-[#be0055] dark:text-pink-400 block truncate mb-0.5">${highlightNotesSearchMatch(subName, q)}</span>` : ''}
                                <div class="flex items-center gap-1.5 min-w-0">
                                    <span class="material-symbols-outlined text-[16px] text-[#be0055] dark:text-pink-400 shrink-0">menu_book</span>
                                    <span class="text-xs font-bold truncate group-hover:text-[#be0055] dark:group-hover:text-pink-300 text-slate-900 dark:text-white transition-colors">${highlightNotesSearchMatch(ch.name, q)}</span>
                                </div>
                            </div>
                            <div class="flex items-center gap-1 shrink-0">
                                ${matchingTops.length > 0 ? `
                                    <span class="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-pink-500 text-white flex items-center gap-0.5 shadow-sm" title="${matchingTops.length} matching topics">
                                        <span class="material-symbols-outlined text-[11px]">bolt</span>${matchingTops.length}
                                    </span>
                                ` : ''}
                                <span class="px-2 py-0.5 rounded-lg text-[10px] font-black shrink-0 ${isChSelected ? 'bg-[#be0055] text-white' : 'bg-pink-500/10 text-[#be0055] dark:text-pink-300 border border-pink-500/20'}">${ch.count} notes</span>
                            </div>
                        </div>

                        <!-- Topics List under Chapter -->
                        <div class="p-2.5 pt-2 flex flex-col gap-1 flex-1">
                            <!-- Matched Topics First (Highlighted) -->
                            ${matchingTops.map(top => `
                                <div data-sub="${encodeURIComponent(subName)}" data-chap="${encodeURIComponent(ch.name)}" data-topic="${encodeURIComponent(top)}" onclick="event.stopPropagation(); window.selectNotesTopicFromEl(this)" class="flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] bg-pink-500/15 dark:bg-pink-950/40 text-[#be0055] dark:text-pink-200 font-bold border border-pink-500/30 cursor-pointer hover:bg-pink-500/25 transition-all shadow-xs" title="Click to open topic: ${top}">
                                    <span class="material-symbols-outlined text-[13px] text-[#be0055] dark:text-pink-400 shrink-0">check_circle</span>
                                    <span class="truncate flex-1">${highlightNotesSearchMatch(top, q)}</span>
                                    <span class="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-[#be0055] text-white shrink-0">Topic Match</span>
                                </div>
                            `).join('')}

                            <!-- Other Topics in Chapter -->
                            ${otherTops.map(top => `
                                <div data-sub="${encodeURIComponent(subName)}" data-chap="${encodeURIComponent(ch.name)}" data-topic="${encodeURIComponent(top)}" onclick="event.stopPropagation(); window.selectNotesTopicFromEl(this)" class="flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] text-slate-600 dark:text-slate-400 hover:text-[#be0055] dark:hover:text-pink-300 hover:bg-pink-50/50 dark:hover:bg-pink-950/20 cursor-pointer transition-all">
                                    <span class="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 shrink-0"></span>
                                    <span class="truncate" title="${top}">${top}</span>
                                </div>
                            `).join('')}

                            ${(!ch.topics || ch.topics.length === 0) ? `
                                <div class="text-[11px] text-slate-400 dark:text-slate-500 italic px-2 py-1">Comprehensive formulas & theory</div>
                            ` : ''}
                        </div>
                    </div>
                `;
            });
        }

        html += `</div>`;
        panelEl.innerHTML = html;
    }

    window.setNotesMegamenuActiveSubject = function(subName, event) {
        if (event) {
            try { event.stopPropagation(); } catch (e) {}
        }
        notesMegamenuActiveSubject = subName;
        renderNotesMegamenuSubjects();
        const searchInput = document.getElementById('notes-megamenu-search');
        renderNotesMegamenuChapters(searchInput ? searchInput.value : '');
    };

    window.setNotesMegamenuActiveSubjectFromEl = function(el, event) {
        if (event) {
            try { event.stopPropagation(); } catch (e) {}
        }
        const sub = decodeURIComponent(el.getAttribute('data-sub') || '');
        if (sub) window.setNotesMegamenuActiveSubject(sub, event);
    };

    window.selectNotesSubjectChapterFromEl = function(el) {
        const sub = decodeURIComponent(el.getAttribute('data-sub') || 'all');
        const chap = decodeURIComponent(el.getAttribute('data-chap') || 'all');
        const topic = decodeURIComponent(el.getAttribute('data-topic') || '');
        window.selectNotesSubjectChapter(sub, chap, topic);
    };

    window.selectNotesTopicFromEl = function(el) {
        const sub = decodeURIComponent(el.getAttribute('data-sub') || 'all');
        const chap = decodeURIComponent(el.getAttribute('data-chap') || 'all');
        const topic = decodeURIComponent(el.getAttribute('data-topic') || '');
        window.selectNotesSubjectChapter(sub, chap, topic);
    };

    window.selectNotesTopic = function(subName, chapterName, topicName) {
        window.selectNotesSubjectChapter(decodeURIComponent(subName), decodeURIComponent(chapterName), decodeURIComponent(topicName || ''));
    };

    window.selectNotesSubjectChapter = function(subName, chapterName, targetTopicName) {
        if (subName === 'all') {
            currentNotesSubjectFilter = 'all';
            currentNotesChapterFilter = 'all';
        } else {
            currentNotesSubjectFilter = subName;
            currentNotesChapterFilter = chapterName || 'all';
        }
        if (cachedNotesHierarchy) {
            updateNotesMegamenuTriggerLabel(cachedNotesHierarchy);
        }
        closeNotesMegamenu();

        // Immediately open matching notes in notes-content-view!
        if (subName !== 'all') {
            const currentDiscipline = localStorage.getItem('enggtv_discipline') || 'Mechanical';
            const subjectNotes = (typeof notesData !== 'undefined' ? notesData : []).filter(item => 
                item.discipline === currentDiscipline && 
                (item.subject || '').toLowerCase() === subName.toLowerCase()
            );
            if (subjectNotes && subjectNotes.length > 0) {
                const targetChap = (chapterName && chapterName !== 'all') ? chapterName : (subjectNotes[0].chapter || 'General');
                const matchingNotes = subjectNotes.filter(item => 
                    (item.chapter || 'General').toLowerCase() === targetChap.toLowerCase()
                );
                openNotes(subName, targetChap, matchingNotes.length ? matchingNotes : subjectNotes, targetTopicName);
                return;
            }
        }

        if (typeof window.navigateTo === 'function') {
            window.navigateTo('notes');
        }

        renderNotes();

        const listEl = document.getElementById('notes-subject-list');
        if (listEl) {
            listEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    };

    window.clearNotesFilter = function() {
        currentNotesSubjectFilter = 'all';
        currentNotesChapterFilter = 'all';
        if (cachedNotesHierarchy) {
            updateNotesMegamenuTriggerLabel(cachedNotesHierarchy);
        }
        renderNotes();
    };

    window.onStudyNotesTabClick = function(event) {
        if (event) {
            try { event.preventDefault(); event.stopPropagation(); } catch (e) {}
        }
        const activePage = document.querySelector('section.page.active')?.id;
        if (activePage !== 'notes' && activePage !== 'notes-content-view') {
            if (typeof window.navigateTo === 'function') {
                window.navigateTo('notes');
            }
        }
        if (typeof window.switchStudyMode === 'function') {
            window.switchStudyMode('notes');
        }
        const dropdown = document.getElementById('notes-megamenu-dropdown');
        if (dropdown && !dropdown.classList.contains('hidden')) {
            if (typeof window.closeNotesMegamenu === 'function') {
                window.closeNotesMegamenu();
            }
        } else {
            if (typeof window.openNotesMegamenu === 'function') {
                window.openNotesMegamenu();
            }
        }
    };
    window.openNotesMegamenu = openNotesMegamenu;
    window.closeNotesMegamenu = closeNotesMegamenu;
    function openNotesMegamenu() {
        const trigger = document.getElementById('study-tab-btn-notes') || document.getElementById('notes-megamenu-trigger');
        const dropdown = document.getElementById('notes-megamenu-dropdown');
        const backdrop = document.getElementById('notes-megamenu-backdrop');
        if (!dropdown || !trigger) return;

        if (typeof window.loadSolvedProblemsData === 'function') {
            window.loadSolvedProblemsData();
        }
        const currentDiscipline = localStorage.getItem('enggtv_discipline') || 'Mechanical';
        if (typeof window.loadDisciplineNotes === 'function') {
            window.loadDisciplineNotes(currentDiscipline);
        }
        if (!cachedNotesHierarchy) {
            const filteredNotes = (typeof notesData !== 'undefined' ? notesData : []).filter(item => item.discipline === currentDiscipline);
            cachedNotesHierarchy = buildNotesHierarchy(filteredNotes, currentDiscipline);
        }

        const notesDiscSelect = document.getElementById('notes-discipline-select');
        if (notesDiscSelect) notesDiscSelect.value = currentDiscipline;
        const discBadge = document.getElementById('notes-megamenu-discipline-badge');
        if (discBadge) discBadge.textContent = currentDiscipline;
        const totalCountEl = document.getElementById('notes-megamenu-total-count');
        if (totalCountEl && cachedNotesHierarchy) totalCountEl.textContent = cachedNotesHierarchy.totalNotes;

        if (!notesMegamenuActiveSubject && cachedNotesHierarchy && cachedNotesHierarchy.subjects.length > 0) {
            notesMegamenuActiveSubject = cachedNotesHierarchy.subjects[0].name;
        }

        renderNotesMegamenuSubjects();
        renderNotesMegamenuChapters();

        const rect = trigger.getBoundingClientRect();
        const isMobile = window.innerWidth < 640;

        if (isMobile) {
            dropdown.style.top = `${Math.min(rect.bottom + 8, window.innerHeight - 480)}px`;
            dropdown.style.left = '8px';
            dropdown.style.right = '8px';
            dropdown.style.width = 'auto';
            dropdown.style.maxHeight = '85vh';
        } else {
            const dropdownWidth = Math.min(1240, window.innerWidth - 32);
            let left = Math.max(16, (window.innerWidth - dropdownWidth) / 2);
            dropdown.style.top = `${Math.min(rect.bottom + 8, window.innerHeight - 580)}px`;
            dropdown.style.left = `${left}px`;
            dropdown.style.right = 'auto';
            dropdown.style.width = `${dropdownWidth}px`;
            dropdown.style.maxHeight = '85vh';
        }

        if (backdrop) backdrop.classList.remove('hidden');
        dropdown.classList.remove('hidden');
        requestAnimationFrame(() => {
            if (backdrop) backdrop.classList.remove('opacity-0');
            dropdown.classList.remove('opacity-0', 'scale-95');
            dropdown.classList.add('opacity-100', 'scale-100');
        });

        const searchInput = document.getElementById('notes-megamenu-search');
        if (searchInput) {
            searchInput.value = '';
            searchInput.focus();
        }
    }

    function closeNotesMegamenu() {
        const dropdown = document.getElementById('notes-megamenu-dropdown');
        const backdrop = document.getElementById('notes-megamenu-backdrop');
        if (!dropdown) return;

        dropdown.classList.remove('opacity-100', 'scale-100');
        dropdown.classList.add('opacity-0', 'scale-95');
        if (backdrop) backdrop.classList.add('opacity-0');

        setTimeout(() => {
            dropdown.classList.add('hidden');
            if (backdrop) backdrop.classList.add('hidden');
        }, 200);
    }

    function wireNotesMegamenuControls() {
        const trigger = document.getElementById('study-tab-btn-notes') || document.getElementById('notes-megamenu-trigger');
        const closeBtn = document.getElementById('notes-megamenu-close-btn');
        const backdrop = document.getElementById('notes-megamenu-backdrop');
        const allBtn = document.getElementById('notes-megamenu-all-btn');
        const searchInput = document.getElementById('notes-megamenu-search');
        const notesDiscSelect = document.getElementById('notes-discipline-select');

        if (notesDiscSelect && (!notesDiscSelect.dataset || !notesDiscSelect.dataset.wired)) {
            if (notesDiscSelect.dataset) notesDiscSelect.dataset.wired = 'true';
            notesDiscSelect.value = localStorage.getItem('enggtv_discipline') || 'Mechanical';
            notesDiscSelect.addEventListener('change', (e) => {
                const newDisc = e.target.value;
                localStorage.setItem('enggtv_discipline', newDisc);
                const fcSelect = document.getElementById('fc-discipline-select');
                if (fcSelect) fcSelect.value = newDisc;
                if (typeof window.updateSidebarProfile === 'function') window.updateSidebarProfile();
                currentNotesSubjectFilter = 'all';
                currentNotesChapterFilter = 'all';
                cachedNotesHierarchy = null;
                notesMegamenuActiveSubject = null;
                renderNotes();
            });
        }

        const legacyTrigger = document.getElementById('notes-megamenu-trigger');
        if (legacyTrigger && (!legacyTrigger.dataset || !legacyTrigger.dataset.wired)) {
            legacyTrigger.dataset.wired = 'true';
            legacyTrigger.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (typeof window.onStudyNotesTabClick === 'function') {
                    window.onStudyNotesTabClick(e);
                }
            });
        }

        if (closeBtn && (!closeBtn.dataset || !closeBtn.dataset.wired)) {
            if (closeBtn.dataset) closeBtn.dataset.wired = 'true';
            closeBtn.addEventListener('click', (e) => {
                e.preventDefault();
                closeNotesMegamenu();
            });
        }

        if (backdrop && (!backdrop.dataset || !backdrop.dataset.wired)) {
            if (backdrop.dataset) backdrop.dataset.wired = 'true';
            backdrop.addEventListener('click', () => {
                closeNotesMegamenu();
            });
        }

        if (allBtn && (!allBtn.dataset || !allBtn.dataset.wired)) {
            if (allBtn.dataset) allBtn.dataset.wired = 'true';
            allBtn.addEventListener('click', (e) => {
                e.preventDefault();
                window.selectNotesSubjectChapter('all', 'all');
            });
        }

        if (searchInput && (!searchInput.dataset || !searchInput.dataset.wired)) {
            if (searchInput.dataset) searchInput.dataset.wired = 'true';
            searchInput.addEventListener('input', (e) => {
                const q = (e.target.value || '').trim();
                if (q) {
                    notesMegamenuActiveSubject = 'all_results';
                } else {
                    if (cachedNotesHierarchy && cachedNotesHierarchy.subjects.length > 0) {
                        notesMegamenuActiveSubject = cachedNotesHierarchy.subjects[0].name;
                    }
                }
                renderNotesMegamenuSubjects(q);
                renderNotesMegamenuChapters(q);
            });
        }
    }

    // Close notes megamenu on outside click
    document.addEventListener('click', (e) => {
        const dropdown = document.getElementById('notes-megamenu-dropdown');
        const trigger = document.getElementById('notes-megamenu-trigger');
        if (!dropdown || dropdown.classList.contains('hidden')) return;
        const subbarBrowse = document.getElementById('notes-subbar-browse-btn');
        if (dropdown.contains(e.target) || (trigger && trigger.contains(e.target)) || (subbarBrowse && subbarBrowse.contains(e.target))) return;
        closeNotesMegamenu();
    });

    // Close on escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const dropdown = document.getElementById('notes-megamenu-dropdown');
            if (dropdown && !dropdown.classList.contains('hidden')) {
                closeNotesMegamenu();
            }
        }
    });

    // Reposition notes megamenu on resize
    window.addEventListener('resize', () => {
        const dropdown = document.getElementById('notes-megamenu-dropdown');
        const trigger = document.getElementById('notes-megamenu-trigger');
        if (!dropdown || dropdown.classList.contains('hidden') || !trigger) return;
        const rect = trigger.getBoundingClientRect();
        const isMobile = window.innerWidth < 640;
        if (isMobile) {
            dropdown.style.top = `${Math.min(rect.bottom + 8, window.innerHeight - 480)}px`;
            dropdown.style.left = '8px';
            dropdown.style.right = '8px';
            dropdown.style.width = 'auto';
        } else {
            const dropdownWidth = Math.min(1240, window.innerWidth - 32);
            let left = Math.max(16, (window.innerWidth - dropdownWidth) / 2);
            dropdown.style.top = `${Math.min(rect.bottom + 8, window.innerHeight - 580)}px`;
            dropdown.style.left = `${left}px`;
            dropdown.style.width = `${dropdownWidth}px`;
        }
    });

    function renderNotes() {
        const notesList = document.getElementById('notes-subject-list');
        if (notesList) notesList.innerHTML = '';
        
        const currentDiscipline = localStorage.getItem('enggtv_discipline') || 'Mechanical';

        if (typeof notesData === 'undefined' || !notesData.length) {
            return;
        }

        const filteredNotes = notesData.filter(item => item.discipline === currentDiscipline);
        if (filteredNotes.length === 0) {
            return;
        }

        cachedNotesHierarchy = buildNotesHierarchy(filteredNotes, currentDiscipline);
        if (!notesMegamenuActiveSubject && cachedNotesHierarchy.subjects.length > 0) {
            notesMegamenuActiveSubject = cachedNotesHierarchy.subjects[0].name;
        }
        updateNotesMegamenuTriggerLabel(cachedNotesHierarchy);

        const discBadge = document.getElementById('notes-megamenu-discipline-badge');
        if (discBadge) discBadge.textContent = currentDiscipline;
        const totalCountEl = document.getElementById('notes-megamenu-total-count');
        if (totalCountEl) totalCountEl.textContent = cachedNotesHierarchy.totalNotes;

        renderNotesMegamenuSubjects();
        renderNotesMegamenuChapters();
        wireNotesMegamenuControls();
    }

    document.getElementById('close-notes-btn')?.addEventListener('click', () => navigateTo('notes'));
    document.getElementById('notes-header-back-btn')?.addEventListener('click', () => navigateTo('notes'));

    // Notes Solved Practice Problems Persistence in localStorage
    function getAnsweredNotesProblems() {
        try {
            const user = (window.state && window.state.user && window.state.user.username) ? window.state.user.username : 'guest';
            const userRaw = localStorage.getItem(`enggtv_notes_problems_answered_${user}`);
            if (userRaw) return JSON.parse(userRaw);
            const globalRaw = localStorage.getItem('enggtv_notes_problems_answered');
            return globalRaw ? JSON.parse(globalRaw) : {};
        } catch (e) {
            return {};
        }
    }
    window.getAnsweredNotesProblems = getAnsweredNotesProblems;

    function markNotesProblemAnswered(probKey, selectedOption, isCorrect) {
        if (!probKey) return;
        try {
            const user = (window.state && window.state.user && window.state.user.username) ? window.state.user.username : 'guest';
            const answered = getAnsweredNotesProblems();
            answered[probKey] = {
                selectedOption: selectedOption,
                isCorrect: Boolean(isCorrect),
                timestamp: Date.now()
            };
            const json = JSON.stringify(answered);
            localStorage.setItem(`enggtv_notes_problems_answered_${user}`, json);
            localStorage.setItem('enggtv_notes_problems_answered', json);
        } catch (e) {}
    }
    window.markNotesProblemAnswered = markNotesProblemAnswered;

    window.checkSolvedExampleOption = function(exampleId, selectedOpt, correctOpt, explicitProbKey) {
        const container = document.getElementById(exampleId);
        if (!container) return;
        const feedbackEl = document.getElementById(exampleId + '-feedback');
        const optButtons = container.querySelectorAll('.solved-ex-opt-btn');

        // Resolve stable problem key
        let probKey = explicitProbKey;
        if (!probKey) {
            const st = window.solvedProblemsState && window.solvedProblemsState[exampleId];
            if (st && st.problems && st.problems.length > 0) {
                const curIdx = st.currentIndex || 0;
                const p = st.problems[curIdx];
                probKey = (p && (p.id || p.qnum)) ? String(p.id || p.qnum) : `${exampleId}_p${curIdx}`;
            } else {
                probKey = exampleId;
            }
        }

        const answered = getAnsweredNotesProblems();
        const alreadyAnswered = Boolean(answered[probKey]);
        const normalizedSelected = String(selectedOpt || '').trim().toUpperCase();
        const normalizedCorrect = String(correctOpt || '').trim().toUpperCase();
        const isCorrect = Boolean(normalizedCorrect && normalizedSelected === normalizedCorrect);

        let newlyAwarded = false;
        if (!alreadyAnswered) {
            if (isCorrect) {
                markNotesProblemAnswered(probKey, selectedOpt, true);
                newlyAwarded = true;
                if (typeof window.addPoints === 'function') {
                    window.addPoints(1, '💡 Practice Problem Solved!');
                }
                if (typeof window.incrementQuestProgress === 'function') {
                    window.incrementQuestProgress('questions_answered', 1);
                }
                if (navigator.vibrate) {
                    try { navigator.vibrate([30, 50, 30]); } catch (e) {}
                }
            } else {
                markNotesProblemAnswered(probKey, selectedOpt, false);
            }
        }

        // Apply interactive feedback & lock buttons
        optButtons.forEach(btn => {
            const lbl = (btn.getAttribute('data-label') || '').trim().toUpperCase();
            btn.classList.remove(
                'border-emerald-500', 'bg-emerald-50/80', 'dark:bg-emerald-950/40',
                'border-red-500', 'bg-red-50/80', 'dark:bg-red-950/40',
                'ring-2', 'ring-emerald-500/30', 'ring-red-500/30',
                'hover:border-pink-500/50', 'hover:bg-pink-50/50', 'dark:hover:bg-pink-950/30',
                'cursor-pointer', 'opacity-50'
            );
            btn.classList.add('cursor-default');
            btn.disabled = true;

            if (lbl === normalizedCorrect) {
                btn.classList.add('border-emerald-500', 'bg-emerald-50/80', 'dark:bg-emerald-950/40', 'ring-2', 'ring-emerald-500/30');
            } else if (lbl === normalizedSelected && !isCorrect) {
                btn.classList.add('border-red-500', 'bg-red-50/80', 'dark:bg-red-950/40', 'ring-2', 'ring-red-500/30');
            } else {
                btn.classList.add('opacity-50');
            }
        });

        // Display feedback banner with points badge
        if (feedbackEl) {
            feedbackEl.classList.remove('hidden');
            if (isCorrect) {
                feedbackEl.className = 'mb-4 p-3.5 rounded-xl text-xs font-semibold flex items-center gap-3 bg-emerald-100/90 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-100 border border-emerald-500/50 shadow-sm animate-fadeIn';
                feedbackEl.innerHTML = `
                    <span class="w-8 h-8 rounded-lg bg-emerald-500/20 dark:bg-emerald-500/30 border border-emerald-400/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                        <span class="material-symbols-outlined text-[20px]">military_tech</span>
                    </span>
                    <div class="flex-1">
                        <div class="font-bold text-xs sm:text-sm flex items-center gap-2">
                            <span>Correct! Option (${selectedOpt})</span>
                            <span class="px-2 py-0.5 rounded-full bg-emerald-200 dark:bg-emerald-500/30 text-[10px] font-black text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">${newlyAwarded ? '+1 Point Earned' : '✓ Completed'}</span>
                        </div>
                        <div class="text-[11px] text-emerald-800/90 dark:text-emerald-200/90 mt-0.5">Great job solving this FE practice problem independently. Full step-by-step solution shown below.</div>
                    </div>
                `;
            } else {
                feedbackEl.className = 'mb-4 p-3.5 rounded-xl text-xs font-semibold flex items-center gap-3 bg-rose-100/90 dark:bg-rose-950/60 text-rose-900 dark:text-rose-100 border border-rose-500/50 shadow-sm animate-fadeIn';
                feedbackEl.innerHTML = `
                    <span class="w-8 h-8 rounded-lg bg-rose-500/20 dark:bg-rose-500/30 border border-rose-400/50 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
                        <span class="material-symbols-outlined text-[20px]">cancel</span>
                    </span>
                    <div class="flex-1">
                        <div class="font-bold text-xs sm:text-sm flex items-center gap-2">
                            <span>Incorrect — You selected (${selectedOpt})</span>
                            <span class="px-2 py-0.5 rounded-full bg-rose-200 dark:bg-rose-500/30 text-[10px] font-black text-rose-800 dark:text-rose-300 uppercase tracking-wider">0 Points</span>
                        </div>
                        <div class="text-[11px] text-rose-800/90 dark:text-rose-200/90 mt-0.5">The correct answer is Option (${correctOpt}). Review the step-by-step solution below to master this concept.</div>
                    </div>
                `;
            }
        }

        // Auto-reveal the solution so user can inspect the derivation
        const solEl = document.getElementById(exampleId + '-solution');
        const iconEl = document.getElementById(exampleId + '-toggle-icon');
        const textEl = document.getElementById(exampleId + '-toggle-text');
        if (solEl && solEl.classList.contains('hidden')) {
            solEl.classList.remove('hidden');
            if (iconEl) iconEl.textContent = 'visibility_off';
            if (textEl) textEl.textContent = 'Hide Step-by-Step Solution';
            if (typeof window.safeTypesetMath === 'function') {
                window.enhanceSolvedProblemImages(solEl);
                window.safeTypesetMath([solEl]);
            }
        }
    };

    window.toggleSolvedExampleSolution = function(exampleId) {
        const solEl = document.getElementById(exampleId + '-solution');
        const iconEl = document.getElementById(exampleId + '-toggle-icon');
        const textEl = document.getElementById(exampleId + '-toggle-text');
        if (!solEl) return;
        
        const isHidden = solEl.classList.contains('hidden');
        if (isHidden) {
            solEl.classList.remove('hidden');
            if (iconEl) iconEl.textContent = 'visibility_off';
            if (textEl) textEl.textContent = 'Hide Step-by-Step Solution';
            if (typeof window.safeTypesetMath === 'function') {
                window.enhanceSolvedProblemImages(solEl);
                window.safeTypesetMath([solEl]);
            }
        } else {
            solEl.classList.add('hidden');
            if (iconEl) iconEl.textContent = 'visibility';
            if (textEl) textEl.textContent = 'Show Step-by-Step Solution';
        }
    };

    
    
    window.enhanceSolvedProblemImages = function(container) {
        if (!container) return;
        const imgs = container.querySelectorAll('img');
        imgs.forEach(img => {
            img.classList.add('max-w-full', 'h-auto', 'rounded-xl', 'shadow-sm', 'my-3', 'mx-auto', 'block');
            if (typeof window.toDriveImgUrl === 'function') {
                img.src = window.toDriveImgUrl(img.src);
            }
        });
    };

    window.solvedProblemsState = window.solvedProblemsState || {};

    window.getSolvedProblemsCardHtml = function(cardId, state) {
        const problems = state.problems;
        const total = problems.length;
        const curIdx = state.currentIndex || 0;
        const prob = problems[curIdx];
        const isMulti = total > 1;

        const problemKey = (prob && (prob.id || prob.qnum)) ? String(prob.id || prob.qnum) : `${cardId}_p${curIdx}`;
        const answeredNotes = getAnsweredNotesProblems();
        const pastAnswer = answeredNotes[problemKey];
        const isPastAnswered = Boolean(pastAnswer);
        const pastCorrect = isPastAnswered && pastAnswer.isCorrect;

        // Build pagination dots / pills
        let paginationHtml = '';
        if (isMulti) {
            if (total <= 12) {
                paginationHtml = `
                    <div class="flex items-center gap-1 overflow-x-auto py-1 max-w-full">
                        ${problems.map((pItem, i) => {
                            const pKey_i = (pItem && (pItem.id || pItem.qnum)) ? String(pItem.id || pItem.qnum) : `${cardId}_p${i}`;
                            const isSolved_i = answeredNotes[pKey_i] && answeredNotes[pKey_i].isCorrect;
                            let btnClasses = 'w-6 h-6 rounded-md text-xs font-bold transition-all flex items-center justify-center cursor-pointer relative ';
                            if (i === curIdx) {
                                btnClasses += 'bg-[#be0055] text-white shadow-xs';
                            } else if (isSolved_i) {
                                btnClasses += 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40 hover:bg-emerald-200';
                            } else {
                                btnClasses += 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-pink-500/20';
                            }
                            return `
                                <button type="button" 
                                    onclick="window.switchSolvedProblem('${cardId}', ${i})" 
                                    class="${btnClasses}"
                                    title="${isSolved_i ? `Problem ${i + 1} (Solved +1 Pt)` : `Problem ${i + 1}`}">
                                    ${i + 1}
                                    ${isSolved_i && i !== curIdx ? '<span class="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-500 ring-1 ring-white dark:ring-slate-900"></span>' : ''}
                                </button>
                            `;
                        }).join('')}
                    </div>
                `;
            } else {
                paginationHtml = `
                    <div class="flex items-center gap-1.5">
                        <span class="text-xs text-slate-500 dark:text-slate-400 font-medium">Jump:</span>
                        <select onchange="window.switchSolvedProblem('${cardId}', parseInt(this.value))" class="text-xs font-bold py-1 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 cursor-pointer">
                            ${problems.map((pItem, i) => {
                                const pKey_i = (pItem && (pItem.id || pItem.qnum)) ? String(pItem.id || pItem.qnum) : `${cardId}_p${i}`;
                                const isSolved_i = answeredNotes[pKey_i] && answeredNotes[pKey_i].isCorrect;
                                return `
                                    <option value="${i}" ${i === curIdx ? 'selected' : ''}>${isSolved_i ? '✓ ' : ''}Problem ${i + 1} of ${total}${isSolved_i ? ' (Solved +1 Pt)' : ''}</option>
                                `;
                            }).join('')}
                        </select>
                    </div>
                `;
            }
        }

        return `
            <!-- Header -->
            <div class="flex flex-wrap items-center justify-between gap-3 border-b border-pink-500/20 pb-3 mb-4">
                <div class="flex items-center gap-2 flex-wrap">
                    <span class="flex items-center justify-center w-7 h-7 rounded-lg bg-[#FF006E]/15 text-[#be0055] dark:text-pink-400 font-bold text-sm">💡</span>
                    <h4 class="font-bold text-base text-slate-800 dark:text-slate-100">FE Solved Practice Problems</h4>
                    <span id="${cardId}-counter" class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#be0055]/10 text-[#be0055] dark:text-pink-300 border border-[#be0055]/20">
                        ${isMulti ? `Problem ${curIdx + 1} of ${total}` : '1 Problem Available'}
                    </span>
                    ${isPastAnswered ? (pastCorrect ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 flex items-center gap-1 shrink-0"><span class="material-symbols-outlined text-[12px]">check_circle</span>Solved (+1 Pt)</span>' : '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-500/30 shrink-0">Attempted</span>') : ''}
                    ${prob.difficulty ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">${prob.difficulty}</span>` : ''}
                </div>

                <div class="flex items-center gap-2 flex-wrap ml-auto">
                    <!-- Video Provision (Inactive as requested) -->
                    ${prob.has_video ? `
                        <button type="button" disabled class="opacity-60 cursor-not-allowed inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-xs font-medium shadow-2xs" title="Video walkthrough solution coming soon">
                            <span class="material-symbols-outlined text-[15px]" style="font-variation-settings:'FILL' 0;">videocam</span>
                            <span>Video Solution</span>
                            <span class="text-[9px] px-1 py-0.2 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-semibold uppercase">Soon</span>
                        </button>
                    ` : ''}

                    <!-- Prev/Next Controls in Header -->
                    ${isMulti ? `
                        <div class="flex items-center gap-1">
                            <button type="button" 
                                onclick="window.switchSolvedProblem('${cardId}', ${curIdx - 1})" 
                                ${curIdx === 0 ? 'disabled' : ''} 
                                class="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-pink-500 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-all">
                                <span class="material-symbols-outlined text-[16px] block">chevron_left</span>
                            </button>
                            <button type="button" 
                                onclick="window.switchSolvedProblem('${cardId}', ${curIdx + 1})" 
                                ${curIdx === total - 1 ? 'disabled' : ''} 
                                class="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-pink-500 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-all">
                                <span class="material-symbols-outlined text-[16px] block">chevron_right</span>
                            </button>
                        </div>
                    ` : ''}
                </div>
            </div>

            <!-- Pagination Bar if multiple problems -->
            ${isMulti ? `
                <div class="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-slate-200/40 dark:border-slate-800/40">
                    ${paginationHtml}
                    ${prob.source ? `<span class="text-[11px] text-slate-400 dark:text-slate-500 italic ml-auto truncate max-w-xs">${prob.source}</span>` : ''}
                </div>
            ` : (prob.source ? `<div class="mb-3 text-[11px] text-slate-400 dark:text-slate-500 italic">${prob.source}</div>` : '')}

            <!-- Active Problem Content -->
            <div id="${cardId}-body">
                <!-- Question Prompt -->
                <div class="mb-4 text-slate-800 dark:text-slate-200 text-sm font-medium leading-relaxed math-content">
                    ${injectFormulaTriggers(prob.question)}
                </div>

                <!-- Options Grid -->
                ${prob.options && prob.options.length > 0 ? `
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-4" id="${cardId}-options">
                        ${prob.options.map(opt => {
                            const optLabel = String(opt.label || '').trim().toUpperCase();
                            const correctAns = String(prob.ans || '').trim().toUpperCase();
                            if (isPastAnswered) {
                                let optClass = 'solved-ex-opt-btn flex items-center gap-3 p-3 rounded-xl border transition-all text-left cursor-default group shadow-2xs ';
                                if (optLabel === correctAns) {
                                    optClass += 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 ring-2 ring-emerald-500/30';
                                } else if (optLabel === String(pastAnswer.selectedOption || '').trim().toUpperCase() && !pastCorrect) {
                                    optClass += 'border-red-500 bg-red-50/80 dark:bg-red-950/40 ring-2 ring-red-500/30';
                                } else {
                                    optClass += 'border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 opacity-50';
                                }
                                return `
                                    <button type="button" disabled data-label="${opt.label}" class="${optClass}">
                                        <span class="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold border border-slate-300 dark:border-slate-700 shrink-0">${opt.label}</span>
                                        <span class="text-xs sm:text-sm text-slate-700 dark:text-slate-300 font-medium min-w-0">${injectFormulaTriggers(opt.text)}</span>
                                    </button>
                                `;
                            } else {
                                return `
                                    <button type="button" 
                                        onclick="window.checkSolvedExampleOption('${cardId}', '${opt.label}', '${prob.ans}', '${problemKey}')" 
                                        data-label="${opt.label}" 
                                        class="solved-ex-opt-btn flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 hover:border-pink-500/50 hover:bg-pink-50/50 dark:hover:bg-pink-950/30 transition-all text-left cursor-pointer group shadow-2xs">
                                        <span class="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold border border-slate-300 dark:border-slate-700 group-hover:border-pink-500 group-hover:text-pink-600 dark:group-hover:text-pink-400 shrink-0">${opt.label}</span>
                                        <span class="text-xs sm:text-sm text-slate-700 dark:text-slate-300 font-medium min-w-0">${injectFormulaTriggers(opt.text)}</span>
                                    </button>
                                `;
                            }
                        }).join('')}
                    </div>
                    <div id="${cardId}-feedback" class="${isPastAnswered ? 'mb-4 p-3.5 rounded-xl text-xs font-semibold flex items-center gap-3 shadow-sm ' + (pastCorrect ? 'bg-emerald-100/90 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-100 border border-emerald-500/50' : 'bg-rose-100/90 dark:bg-rose-950/60 text-rose-900 dark:text-rose-100 border border-rose-500/50') : 'hidden mb-4 p-3 rounded-xl text-xs font-semibold flex items-center gap-2'}">
                        ${isPastAnswered ? (pastCorrect ? `
                            <span class="w-8 h-8 rounded-lg bg-emerald-500/20 dark:bg-emerald-500/30 border border-emerald-400/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                                <span class="material-symbols-outlined text-[20px]">military_tech</span>
                            </span>
                            <div class="flex-1">
                                <div class="font-bold text-xs sm:text-sm flex items-center gap-2">
                                    <span>Correct! Option (${pastAnswer.selectedOption})</span>
                                    <span class="px-2 py-0.5 rounded-full bg-emerald-200 dark:bg-emerald-500/30 text-[10px] font-black text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">✓ Completed (+1 Pt Earned)</span>
                                </div>
                                <div class="text-[11px] text-emerald-800/90 dark:text-emerald-200/90 mt-0.5">Great job solving this FE practice problem independently. Full step-by-step solution shown below.</div>
                            </div>
                        ` : `
                            <span class="w-8 h-8 rounded-lg bg-rose-500/20 dark:bg-rose-500/30 border border-rose-400/50 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
                                <span class="material-symbols-outlined text-[20px]">cancel</span>
                            </span>
                            <div class="flex-1">
                                <div class="font-bold text-xs sm:text-sm flex items-center gap-2">
                                    <span>Incorrect — You selected (${pastAnswer.selectedOption})</span>
                                    <span class="px-2 py-0.5 rounded-full bg-rose-200 dark:bg-rose-500/30 text-[10px] font-black text-rose-800 dark:text-rose-300 uppercase tracking-wider">0 Points</span>
                                </div>
                                <div class="text-[11px] text-rose-800/90 dark:text-rose-200/90 mt-0.5">The correct answer is Option (${prob.ans}). Review the step-by-step solution below to master this concept.</div>
                            </div>
                        `) : ''}
                    </div>
                ` : ''}

                <!-- Solution Accordion -->
                <div class="pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
                    <button type="button" 
                        onclick="window.toggleSolvedExampleSolution('${cardId}')" 
                        class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-pink-500/10 dark:bg-slate-800 dark:hover:bg-pink-500/20 text-[#be0055] dark:text-pink-300 border border-slate-200 dark:border-slate-700 hover:border-pink-500/40 text-xs font-bold transition-all cursor-pointer">
                        <span class="material-symbols-outlined text-[16px]" id="${cardId}-toggle-icon">visibility</span>
                        <span id="${cardId}-toggle-text">Show Step-by-Step Solution</span>
                    </button>
                    
                    <div id="${cardId}-solution" class="hidden mt-3 p-4 rounded-xl bg-white/90 dark:bg-slate-950/90 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm leading-relaxed text-slate-800 dark:text-slate-200 space-y-3 math-content shadow-inner">
                        <div class="font-bold text-xs text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                            <span class="material-symbols-outlined text-[15px]">check_circle</span>
                            <span>Correct Answer: Option (${prob.ans})</span>
                        </div>
                        <div class="solution-body leading-relaxed">
                            ${prob.solution && prob.solution.trim().length > 0 ? injectFormulaTriggers(prob.solution) : '<p class="text-slate-500 italic">Conceptual/Numerical FE practice problem. Key answer verified as Option (' + prob.ans + ').</p>'}
                        </div>
                    </div>
                </div>
            </div>

            <!-- Bottom Footer Prev / Next Buttons if multiple problems -->
            ${isMulti ? `
                <div class="flex items-center justify-between gap-3 mt-4 pt-3 border-t border-slate-200/60 dark:border-slate-800/60">
                    <button type="button" 
                        onclick="window.switchSolvedProblem('${cardId}', ${curIdx - 1})" 
                        ${curIdx === 0 ? 'disabled' : ''} 
                        class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-pink-500 hover:text-[#be0055] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer text-xs font-bold transition-all">
                        <span class="material-symbols-outlined text-[15px]">arrow_back</span>
                        <span>Previous Problem</span>
                    </button>

                    <span class="text-xs font-semibold text-slate-400">Problem ${curIdx + 1} of ${total}</span>

                    <button type="button" 
                        onclick="window.switchSolvedProblem('${cardId}', ${curIdx + 1})" 
                        ${curIdx === total - 1 ? 'disabled' : ''} 
                        class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-pink-500 hover:text-[#be0055] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer text-xs font-bold transition-all">
                        <span>Next Problem</span>
                        <span class="material-symbols-outlined text-[15px]">arrow_forward</span>
                    </button>
                </div>
            ` : ''}
        `;
    };

    window.switchSolvedProblem = function(cardId, newIndex) {
        const state = window.solvedProblemsState && window.solvedProblemsState[cardId];
        if (!state || !state.problems || state.problems.length === 0) return;
        
        const total = state.problems.length;
        if (newIndex < 0) newIndex = 0;
        if (newIndex >= total) newIndex = total - 1;
        state.currentIndex = newIndex;
        
        const cardEl = document.getElementById(cardId);
        if (!cardEl) return;
        
        cardEl.innerHTML = window.getSolvedProblemsCardHtml(cardId, state);
        if (typeof window.safeTypesetMath === 'function') {
            window.enhanceSolvedProblemImages(cardEl);
            window.safeTypesetMath([cardEl]);
        }
    };

    window.openNotes = openNotes;
    function openNotes(subjectTitle, chapterTitle, subtopicsList, targetTopicName) {
        if (typeof closeNotesMegamenu === 'function') {
            closeNotesMegamenu();
        }
        const bdrop = document.getElementById('notes-megamenu-backdrop');
        if (bdrop) bdrop.classList.add('hidden', 'opacity-0');
        const mdrop = document.getElementById('notes-megamenu-dropdown');
        if (mdrop) mdrop.classList.add('hidden', 'opacity-0');
        currentNotesSubjectFilter = subjectTitle;
        currentNotesChapterFilter = chapterTitle;
        if (cachedNotesHierarchy) {
            updateNotesMegamenuTriggerLabel(cachedNotesHierarchy);
        }
        if (typeof window.logNotesStudySession === 'function') {
            window.logNotesStudySession(subjectTitle, chapterTitle);
        }
        document.getElementById('notes-view-subject').textContent = subjectTitle;
        document.getElementById('notes-view-title').textContent = chapterTitle;
        const headerSubEl = document.getElementById('notes-header-subject');
        if (headerSubEl) headerSubEl.textContent = subjectTitle;
        const headerTitleEl = document.getElementById('notes-header-title');
        if (headerTitleEl) headerTitleEl.textContent = chapterTitle;
        
        const container = document.getElementById('notes-topics-container');
        container.innerHTML = '';
        
        const topics = {};
        subtopicsList.forEach(item => {
            const top = item.topic || 'Overview';
            if (!topics[top]) topics[top] = [];
            topics[top].push(item);
        });
        
        for (let topicName in topics) {
            const topicDiv = document.createElement('div');
            topicDiv.className = 'glass-card p-5 flex flex-col gap-4 mb-6';
            topicDiv.id = 'notes-topic-' + encodeURIComponent(topicName.toLowerCase());
            topicDiv.dataset.topic = topicName;
            
            const topicHeader = document.createElement('div');
            topicHeader.className = 'border-b-2 border-primary/20 pb-3 mb-2 flex flex-wrap items-center justify-between gap-3';
            
            const topicTitle = document.createElement('h3');
            topicTitle.className = 'font-display-sm text-display-sm text-primary';
            topicTitle.textContent = topicName;
            topicHeader.appendChild(topicTitle);
            topicDiv.appendChild(topicHeader);
            
            topics[topicName].forEach(sub => {
                const subDiv = document.createElement('div');
                subDiv.className = 'mb-6 last:mb-0 ml-2';
                
                // Helper function to resolve thumbnail for video
                function resolveNoteVideoThumbnail(item, title) {
                    if (item && item.thumbnail) return item.thumbnail;
                    
                    const rawUrl = (item && (item.video || item.videoUrl)) || '';
                    let driveId = '';
                    const driveMatch = rawUrl.match(/(?:\/file\/d\/|[?&]id=|\/api\/drive-stream\/)([a-zA-Z0-9_-]+)/);
                    if (driveMatch) driveId = driveMatch[1];
                    
                    let baseName = '';
                    if (rawUrl.includes('/videos/')) {
                        const parts = rawUrl.split('/videos/');
                        if (parts[1]) {
                            baseName = decodeURIComponent(parts[1]).replace(/\.mp4$/i, '').trim();
                        }
                    } else if (item && item.mp4File) {
                        baseName = item.mp4File.replace(/\.mp4$/i, '').trim();
                    } else if (title) {
                        baseName = title.trim();
                    } else if (item && item.subtopic && item.subtopic !== 'Overview') {
                        baseName = item.subtopic.trim();
                    } else if (item && item.topic) {
                        baseName = item.topic.trim();
                    }

                    if (baseName) {
                        const clean = baseName.replace(/[^a-zA-Z0-9_\- ]/g, '').trim();
                        return 'assets/thumbnails/' + encodeURIComponent(clean.replace(/\s+/g, '_')) + '.jpg';
                    }
                    if (driveId) {
                        return 'https://lh3.googleusercontent.com/d/' + driveId + '=w640';
                    }
                    return 'assets/thumbnails/Distance_Formula.jpg';
                }

                // Helper to create small video thumbnail button
                function createNotesVideoThumbnail(videoUrl, videoTitle, contextDesc, item) {
                    const thumbUrl = resolveNoteVideoThumbnail(item, videoTitle);
                    const rawUrl = (item && (item.video || item.videoUrl)) || videoUrl || '';
                    let driveId = '';
                    const driveMatch = rawUrl.match(/(?:\/file\/d\/|[?&]id=|\/api\/drive-stream\/)([a-zA-Z0-9_-]+)/);
                    if (driveMatch) driveId = driveMatch[1];
                    const fallbackDriveThumb = driveId ? `https://lh3.googleusercontent.com/d/${driveId}=w640` : '';

                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = 'notes-video-trigger group relative flex-shrink-0 w-48 sm:w-56 md:w-64 h-28 sm:h-32 md:h-36 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700/80 shadow-md hover:shadow-xl hover:border-pink-500/80 transition-all cursor-pointer bg-slate-900 ml-auto flex items-center justify-center text-left focus:outline-none focus:ring-2 focus:ring-pink-500/50';
                    btn.title = 'Watch concept: ' + (videoTitle || 'Animated Concept Video');
                    
                    const displayTitle = (videoTitle || 'Concept Video').replace(/"/g, '&quot;');
                    btn.innerHTML = `
                        <div class="absolute inset-0 bg-gradient-to-br from-slate-900 via-indigo-950 to-pink-950 flex flex-col justify-end p-2 overflow-hidden">
                            <div class="absolute inset-0 opacity-20 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:10px_10px]"></div>
                        </div>
                        <img src="${thumbUrl}" alt="${displayTitle}" class="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" loading="lazy">
                        <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/10 group-hover:from-black/60 transition-all pointer-events-none"></div>
                        <div class="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <div class="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-pink-600/90 text-white flex items-center justify-center shadow-xl group-hover:scale-110 group-hover:bg-pink-500 transition-transform duration-200">
                                <span class="material-symbols-outlined text-[24px] sm:text-[28px] ml-0.5 leading-none" style="font-variation-settings:'FILL' 1;">play_arrow</span>
                            </div>
                        </div>
                        <span class="absolute bottom-1.5 right-2 px-2 py-0.5 rounded text-[10px] sm:text-xs font-bold tracking-wider uppercase bg-black/75 text-pink-300 backdrop-blur-xs flex items-center gap-1 pointer-events-none">
                            <span class="material-symbols-outlined text-[12px] sm:text-[14px]" style="font-variation-settings:'FILL' 1;">videocam</span> Video
                        </span>
                    `;

                    const imgEl = btn.querySelector('img');
                    if (imgEl) {
                        imgEl.onerror = function() {
                            if (fallbackDriveThumb && this.src !== fallbackDriveThumb) {
                                this.src = fallbackDriveThumb;
                            } else {
                                this.style.opacity = '0';
                            }
                        };
                    }

                    btn.onclick = (e) => {
                        e.stopPropagation();
                        window.openNotesVideoDrawer(videoUrl, videoTitle, contextDesc);
                    };
                    return btn;
                }

                if (sub.subtopic && sub.subtopic !== 'Overview') {
                    const subHeader = document.createElement('div');
                    subHeader.className = 'flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 mb-3 pb-2 border-b border-slate-100 dark:border-slate-800/60';
                    
                    const subTitle = document.createElement('h5');
                    subTitle.className = 'font-bold text-sm text-on-surface dark:text-slate-200 flex-1';
                    subTitle.textContent = sub.subtopic;
                    subHeader.appendChild(subTitle);

                    if (sub.video || sub.videoUrl) {
                        const vBtn = createNotesVideoThumbnail(
                            sub.video || sub.videoUrl, 
                            sub.videoTitle || sub.subtopic, 
                            sub.subtopic + ' (' + chapterTitle + ')',
                            sub
                        );
                        subHeader.appendChild(vBtn);
                    }
                    subDiv.appendChild(subHeader);
                } else if (sub.video || sub.videoUrl) {
                    if (!topicHeader.querySelector('.notes-video-trigger')) {
                        const vBtn = createNotesVideoThumbnail(
                            sub.video || sub.videoUrl, 
                            sub.videoTitle || topicName, 
                            topicName + ' (' + chapterTitle + ')',
                            sub
                        );
                        topicHeader.appendChild(vBtn);
                    }
                }
                
                const contentDiv = document.createElement('div');
                contentDiv.className = 'text-sm text-slate-700 dark:text-slate-300 leading-relaxed space-y-4';
                
                let html = sub.content_html || '<p class="text-slate-400 italic">No notes available.</p>';
                if (sub.important) {
                    html += `<div class="mt-5 p-4 bg-red-50 dark:bg-red-900/20 border-l-4 border-red-500 rounded"><strong class="text-red-700 dark:text-red-400 block mb-2">Important:</strong><div class="math-content">${sub.important}</div></div>`;
                }
                if (sub.resources) {
                    html += sub.resources;
                }
                contentDiv.innerHTML = html;

                // Transform any inline concept video buttons inside content to thumbnails
                const inlineConceptBtns = contentDiv.querySelectorAll('button');
                inlineConceptBtns.forEach(b => {
                    if (b.textContent && b.textContent.includes('Watch Concept')) {
                        const onclickAttr = b.getAttribute('onclick') || '';
                        let videoUrl = sub.video || sub.videoUrl;
                        let videoTitle = sub.videoTitle || sub.subtopic || topicName;
                        let contextDesc = (sub.subtopic || topicName) + ' (' + chapterTitle + ')';
                        
                        const m = onclickAttr.match(/openNotesVideoDrawer\((?:'|")([^'"]+)(?:'|"),\s*(?:'|")([^'"]+)(?:'|"),\s*(?:'|")([^'"]+)(?:'|")\)/);
                        if (m) {
                            videoUrl = m[1];
                            videoTitle = m[2];
                            contextDesc = m[3];
                        }
                        
                        const thumbBtn = createNotesVideoThumbnail(videoUrl, videoTitle, contextDesc, { ...sub, videoTitle, video: videoUrl });
                        b.replaceWith(thumbBtn);
                    }
                });
                
                const imgs = contentDiv.querySelectorAll('img');
                imgs.forEach(img => {
                    img.classList.add('max-w-full', 'rounded', 'shadow-sm', 'inline-block');
                    if (typeof toDriveImgUrl === 'function') {
                        img.src = toDriveImgUrl(img.src);
                    }
                });
                
                // Style wikimedia attributions if they exist inside small tags
                const smalls = contentDiv.querySelectorAll('small');
                smalls.forEach(small => {
                    small.classList.add('text-xs', 'text-slate-500', 'dark:text-slate-400', 'mt-1', 'block');
                });
                
                subDiv.appendChild(contentDiv);
                topicDiv.appendChild(subDiv);
            });
            
            
            
            // Attach Solved Practice Problems Card if available for this topic
            try {
                const topicKey = topicName.trim().toLowerCase();
                let topicProblems = [];
                const explicitExamples = topics[topicName].flatMap(s => s.solved_examples || []);
                if (explicitExamples.length > 0) {
                    topicProblems = explicitExamples;
                } else if (typeof window.solvedProblemsData !== 'undefined' && window.solvedProblemsData && window.solvedProblemsData[topicKey]) {
                    topicProblems = window.solvedProblemsData[topicKey];
                }

                const activeDiscipline = localStorage.getItem('enggtv_discipline') || (state.user && state.user.discipline) || 'Mechanical';
                topicProblems = (topicProblems || []).filter(p => !p.excludedDisciplines || !p.excludedDisciplines.includes(activeDiscipline));

                if (topicProblems && topicProblems.length > 0) {
                    const cardId = 'solved-problems-' + encodeURIComponent(topicKey).replace(/[^a-zA-Z0-9_-]/g, '_');
                    const solvedProblemsCard = document.createElement('div');
                    solvedProblemsCard.id = cardId;
                    solvedProblemsCard.className = 'mt-4 rounded-2xl border border-pink-500/30 dark:border-pink-500/40 bg-gradient-to-br from-pink-500/5 via-slate-50/80 to-indigo-500/5 dark:from-pink-950/20 dark:via-slate-900/60 dark:to-indigo-950/20 p-5 shadow-sm';
                    
                    window.solvedProblemsState = window.solvedProblemsState || {};
                    window.solvedProblemsState[cardId] = {
                        problems: topicProblems,
                        currentIndex: 0
                    };
                    
                    solvedProblemsCard.innerHTML = window.getSolvedProblemsCardHtml(cardId, window.solvedProblemsState[cardId]);
                    topicDiv.appendChild(solvedProblemsCard);
                }
            } catch (err) {
                console.error('Error attaching solved problems to topic:', err);
            }

            container.appendChild(topicDiv);
        }

        if (targetTopicName) {
            window.__skipScrollToTop = true;
        }
        
        navigateTo('notes-content-view');

        if (targetTopicName) {
            scrollToNotesTopic(targetTopicName);
        }

        if (typeof window.publishPeerMilestone === 'function') {
            const disc = localStorage.getItem('enggtv_discipline') || 'Mechanical';
            window.publishPeerMilestone({
                type: 'notes_reviewed',
                title: `Reviewed ${subjectTitle || 'Core'} Study Notes`,
                detail: `Mastering theoretical principles and reference equations`,
                discipline: disc
            });
        }
        
        
        if (typeof window.publishPeerMilestone === 'function') {
            const disc = localStorage.getItem('enggtv_discipline') || 'Mechanical';
            window.publishPeerMilestone({
                type: 'notes_reviewed',
                title: `Reviewed ${subjectTitle || 'Core'} Study Notes`,
                detail: `Mastering theoretical principles and reference equations`,
                discipline: disc
            });
        }
        
        const typesetPromise = window.safeTypesetMath([container]);

        if (targetTopicName) {
            scrollToNotesTopic(targetTopicName, typesetPromise);
        }
    }

    window.scrollToNotesTopic = scrollToNotesTopic;
    function scrollToNotesTopic(targetTopicName, typesetPromise) {
        if (!targetTopicName) return;
        const targetClean = targetTopicName.trim().toLowerCase();

        function findTarget() {
            // 1. Direct ID match
            let el = document.getElementById('notes-topic-' + encodeURIComponent(targetClean));
            if (el) return el;

            // 2. data-topic match
            const cards = document.querySelectorAll('#notes-topics-container .glass-card');
            for (let i = 0; i < cards.length; i++) {
                const c = cards[i];
                const dt = (c.getAttribute('data-topic') || c.dataset.topic || '').trim().toLowerCase();
                if (dt === targetClean) return c;
            }

            // 3. Substring or title match
            for (let i = 0; i < cards.length; i++) {
                const c = cards[i];
                const h3 = c.querySelector('h3');
                if (h3 && h3.textContent.trim().toLowerCase() === targetClean) return c;
                const dt = (c.getAttribute('data-topic') || c.dataset.topic || '').trim().toLowerCase();
                if (dt.includes(targetClean) || targetClean.includes(dt)) return c;
            }

            // 4. Subtopic headings (h5)
            for (let i = 0; i < cards.length; i++) {
                const c = cards[i];
                const h5s = c.querySelectorAll('h5');
                for (let j = 0; j < h5s.length; j++) {
                    const h5Text = h5s[j].textContent.trim().toLowerCase();
                    if (h5Text === targetClean || h5Text.includes(targetClean)) return c;
                }
            }
            return null;
        }

        function executeScroll(isSmooth) {
            const targetEl = findTarget();
            if (!targetEl) return false;

            const mainHeader = document.getElementById('main-header');
            const headerHeight = mainHeader ? mainHeader.getBoundingClientRect().height : 120;
            const offset = Math.max(headerHeight, 110) + 16;

            const rect = targetEl.getBoundingClientRect();
            const currentScrollY = window.pageYOffset || document.documentElement.scrollTop || window.scrollY || 0;
            const targetY = Math.max(0, currentScrollY + rect.top - offset);

            const dist = Math.abs(currentScrollY - targetY);
            // If jump is large, jump instantly to avoid long sluggish scrolling; fine-tune with smooth
            const useSmooth = isSmooth && dist < 1200;

            window.scrollTo({
                top: targetY,
                behavior: useSmooth ? 'smooth' : 'auto'
            });

            targetEl.classList.remove('topic-target-pulse');
            void targetEl.offsetWidth;
            targetEl.classList.add('topic-target-pulse');
            return true;
        }

        // Multi-phase scroll schedule:
        // Immediate jump into vicinity
        requestAnimationFrame(() => executeScroll(false));
        setTimeout(() => executeScroll(false), 50);

        // Alignment pass
        setTimeout(() => executeScroll(true), 150);

        // When MathJax finishes typesetting, snap into final position
        if (typesetPromise && typeof typesetPromise.then === 'function') {
            typesetPromise.then(() => {
                setTimeout(() => executeScroll(true), 30);
                setTimeout(() => executeScroll(true), 150);
            }).catch(() => {});
        }

        // Failsafe passes
        setTimeout(() => executeScroll(true), 400);
        setTimeout(() => executeScroll(true), 750);
    }

    // --- Notes Video Offcanvas Drawer Controller ---
    window.openNotesVideoDrawer = function(videoUrl, videoTitle, desc) {
        const backdrop = document.getElementById('notes-video-drawer-backdrop');
        const drawer = document.getElementById('notes-video-drawer');
        const player = document.getElementById('notes-video-player');
        const driveFrame = document.getElementById('notes-drive-player');
        const titleEl = document.getElementById('notes-video-drawer-title');
        const descEl = document.getElementById('notes-video-drawer-desc');
        
        if (!drawer || (!player && !driveFrame)) return;
        
        if (titleEl) titleEl.textContent = videoTitle || 'Concept Demonstration';
        if (descEl) descEl.textContent = desc ? 'Animated conceptual walkthrough for ' + desc + '.' : 'Watch the animation to visualize key engineering processes and reference formulas.';
        
        const isDrive = videoUrl && (videoUrl.includes('drive.google.com') || videoUrl.includes('drive.usercontent.google.com') || videoUrl.startsWith('/api/drive-stream/'));
        
        if (isDrive) {
            let driveId = '';
            const m = videoUrl.match(/(?:\/file\/d\/|[?&]id=|\/api\/drive-stream\/)([a-zA-Z0-9_-]+)/);
            if (m) driveId = m[1];

            if (player && driveId) {
                if (driveFrame) {
                    driveFrame.src = '';
                    driveFrame.classList.add('hidden');
                }
                player.classList.remove('hidden');
                player.src = '/api/drive-stream/' + driveId;
                player.muted = false;
                player.load();

                player.onerror = function() {
                    console.warn('Direct stream error, falling back to Drive iframe preview');
                    player.classList.add('hidden');
                    if (driveFrame) {
                        driveFrame.src = 'https://drive.google.com/file/d/' + driveId + '/preview';
                        driveFrame.classList.remove('hidden');
                    }
                };

                const p = player.play();
                if (p !== undefined) {
                    p.catch(() => {
                        // If browser blocks unmuted autoplay, mute and play
                        player.muted = true;
                        player.play().catch(() => {});
                    });
                }
            } else if (driveFrame && driveId) {
                if (player) player.classList.add('hidden');
                driveFrame.src = 'https://drive.google.com/file/d/' + driveId + '/preview';
                driveFrame.classList.remove('hidden');
            }
        } else {
            if (driveFrame) {
                driveFrame.src = '';
                driveFrame.classList.add('hidden');
            }
            if (player) {
                player.classList.remove('hidden');
                player.pause();
                player.src = encodeURI(videoUrl);
                player.load();
                player.play().catch(() => {});
            }
        }
        
        if (backdrop) {
            backdrop.classList.remove('hidden');
            requestAnimationFrame(() => {
                backdrop.classList.remove('opacity-0');
                drawer.classList.remove('translate-x-full');
            });
        } else {
            drawer.classList.remove('translate-x-full');
        }
    };

    window.closeNotesVideoDrawer = function() {
        const backdrop = document.getElementById('notes-video-drawer-backdrop');
        const drawer = document.getElementById('notes-video-drawer');
        const player = document.getElementById('notes-video-player');
        const driveFrame = document.getElementById('notes-drive-player');
        
        if (player) {
            player.pause();
            player.currentTime = 0;
            player.removeAttribute('src');
            player.load();
        }
        if (driveFrame) {
            driveFrame.src = '';
            driveFrame.classList.add('hidden');
        }
        if (drawer) {
            drawer.classList.add('translate-x-full');
        }
        if (backdrop) {
            backdrop.classList.add('opacity-0');
            setTimeout(() => {
                backdrop.classList.add('hidden');
            }, 300);
        }
    };

    function updateDashboardStats() {
        if (!textDisplay) return;

        let totalQuestions = 0;
        let totalCompleted = 0;
        let coursesStarted = 0;

        state.subjects.forEach(subject => {
            const questionsInSubject = (getQuestionsSource()[subject.id] || []).length;
            const completedKey = getSubjectProgressKey(subject.id);
            const completed = (state.userProgress[completedKey] && state.userProgress[completedKey].completed) || 0;
            
            if (completed > 0) coursesStarted++;
            totalQuestions += questionsInSubject;
            totalCompleted += completed;
        });

        const percentage = totalQuestions > 0 ? Math.round((totalCompleted / totalQuestions) * 100) : 0;
        textDisplay.textContent = `${percentage}% Completed`;
        if (circleDisplay) circleDisplay.textContent = `${percentage}%`;

        // Update Course Display in Settings
        const coursesDisplay = document.getElementById('settings-courses-display');
        const coursesSubtitle = document.getElementById('settings-courses-subtitle');
        if (coursesDisplay) coursesDisplay.textContent = `${coursesStarted} Started`;
        if (coursesSubtitle) coursesSubtitle.textContent = `of ${state.subjects.length} total`;

        // Calculate and Update Streak
        const streak = calculateStreak();
        const streakDisplay = document.getElementById('settings-streak-display');
        if (streakDisplay) streakDisplay.textContent = `${streak} Day${streak !== 1 ? 's' : ''}`;

        // SVG Ring Animation (stroke-dashoffset)
        const ringCircle = document.getElementById('overall-progress-circle');
        if (ringCircle && ringCircle.tagName === 'circle') {
            const circumference = 263.9; // 2 * Math.PI * 42
            const offset = circumference * (1 - percentage / 100);
            ringCircle.style.strokeDashoffset = offset;
        }


        const peerText = textDisplay.nextElementSibling;
        if (peerText && peerText.tagName === 'P') {
            const peerPercent = Math.min(99, Math.max(5, percentage + 25));
            peerText.textContent = `You're ahead of ${peerPercent}% of peers!`;
        }
        
        renderRecentActivity();
        initCharts(percentage, state.intensityRange || '7d');
        if (typeof renderDailyQuests === 'function') renderDailyQuests();
    }

    function calculateStreakFromActivity(activityList) {
        if (!activityList || activityList.length === 0) return 0;
        
        // Get unique dates sorted descending
        const dates = [...new Set(activityList.map(a => 
            new Date(a.timestamp).toDateString()
        ))].map(d => new Date(d)).sort((a, b) => b - a);
        
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        const yesterday = new Date(today);
        yesterday.setDate(today.getDate() - 1);

        // If most recent is not today or yesterday, streak is broken
        if (dates[0] < yesterday) return 0;

        let streak = 0;
        let currentDate = today;

        for (let i = 0; i < dates.length; i++) {
            const diff = Math.round((currentDate - dates[i]) / (1000 * 60 * 60 * 24));
            
            if (diff === 0) {
                // Same day as current check, continue
                if (i === 0) streak++; // Start streak if today/yesterday
            } else if (diff === 1) {
                // Exactly one day apart
                streak++;
                currentDate = dates[i];
            } else {
                // Gap in streak
                break;
            }
        }
        return streak;
    }

    function calculateStreak() {
        return calculateStreakFromActivity(state.recentActivity);
    }

    function renderRecentActivity() {
        const list = document.getElementById('recent-activity-list');
        if (!list) return;

        if (state.recentActivity.length === 0) {
            list.innerHTML = `
                <div class="flex flex-col items-center justify-center p-8 text-center bg-slate-50/50 dark:bg-slate-900/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                    <span class="material-symbols-outlined text-slate-300 dark:text-slate-700 text-4xl mb-2">history</span>
                    <p class="text-sm text-slate-400 font-medium">No recent activity yet. Start studying!</p>
                </div>
            `;
            return;
        }

        list.innerHTML = state.recentActivity.slice(0, 5).map((activity, idx) => {
            const date = new Date(activity.timestamp);
            const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            const dateStr = date.toLocaleDateString([], { month: 'short', day: 'numeric' });
            
            const accuracyColor = activity.accuracy >= 80 ? 'text-green-500' : (activity.accuracy >= 50 ? 'text-amber-500' : 'text-red-500');
            
            return `
                <div class="stagger-item glass-card-sm p-4 rounded-2xl flex items-center justify-between group hover:border-pink-500/30 transition-all cursor-pointer tilt-card" 
                     onclick="window.reviewActivity('${activity.id}')" style="animation-delay: ${idx * 100}ms">
                    <div class="flex items-center gap-4">
                        <div class="w-10 h-10 rounded-xl bg-pink-500/10 flex items-center justify-center text-pink-500">
                            <span class="material-symbols-outlined">${activity.isMockExam ? 'assignment' : 'menu_book'}</span>
                        </div>
                        <div>
                            <h4 class="text-sm font-bold text-slate-800 dark:text-slate-100">${activity.title}</h4>
                            <p class="text-[10px] text-slate-400 font-medium uppercase tracking-wider">${dateStr} • ${timeStr}</p>
                        </div>
                    </div>
                    <div class="text-right">
                        <p class="text-xs font-black ${accuracyColor}">${activity.accuracy}%</p>
                        <p class="text-[9px] text-slate-400 font-bold uppercase tracking-widest">${activity.score}/${activity.attempted}</p>
                    </div>
                </div>
            `;
        }).join('');
        initTilt();
    }

    window.reviewActivity = function(activityId) {
        const activity = state.recentActivity.find(a => a.id === activityId);
        if (activity && activity.type === 'notes') {
            navigateTo('notes');
            return;
        }
        if (!activity || !activity.stateSnapshot) return;

        // Restore state from snapshot
        state.quizQuestions = activity.stateSnapshot.quizQuestions;
        state.answers = activity.stateSnapshot.answers;
        state.submitted = activity.stateSnapshot.submitted;
        state.flagged = activity.stateSnapshot.flagged;
        state.confidence = activity.stateSnapshot.confidence || new Array(state.quizQuestions.length).fill(null);
        state.questionTimes = activity.stateSnapshot.questionTimes || new Array(state.quizQuestions.length).fill(0);
        state.currentSubject = activity.stateSnapshot.currentSubject;
        state.currentTopic = activity.stateSnapshot.currentTopic;
        state.isMockExam = activity.isMockExam;
        state.score = activity.score;
        state.isFinished = true;

        navigateTo('quiz-view');
        state.currentQuestionIndex = 0;
        loadQuestion();
    };



    function initCharts(overallPercentage, range = '7d') {
        state.intensityRange = range;
        
        // Update toggle UI
        const btn7d = document.getElementById('btn-intensity-7d');
        const btn30d = document.getElementById('btn-intensity-30d');
        if (btn7d && btn30d) {
            if (range === '7d') {
                btn7d.className = "text-[10px] px-2 py-0.5 rounded-full bg-secondary text-white font-bold transition-all";
                btn30d.className = "text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-outline font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition-all";
            } else {
                btn30d.className = "text-[10px] px-2 py-0.5 rounded-full bg-secondary text-white font-bold transition-all";
                btn7d.className = "text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-outline font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition-all";
            }
        }

        // Study Intensity Line Chart (B-3)
        const lineCtx = document.getElementById('studyIntensityChart');
        if (lineCtx) {
            let labels = [];
            let intensityData = [];
            const daysCount = range === '7d' ? 7 : 30;
            
            // Generate labels and real data
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            
            for (let i = daysCount - 1; i >= 0; i--) {
                const date = new Date(today);
                date.setDate(today.getDate() - i);
                
                if (range === '7d') {
                    labels.push(date.toLocaleDateString([], { weekday: 'short' }));
                } else {
                    labels.push(date.toLocaleDateString([], { month: 'short', day: 'numeric' }));
                }
                
                // Calculate real intensity for this day
                const dayStart = new Date(date).getTime();
                const dayEnd = dayStart + (24 * 60 * 60 * 1000);
                
                const dayIntensity = state.recentActivity
                    .filter(a => {
                        const ts = new Date(a.timestamp).getTime();
                        return ts >= dayStart && ts < dayEnd;
                    })
                    .reduce((sum, a) => sum + (a.attempted || 0), 0);
                
                intensityData.push(dayIntensity);
            }

            if (state.charts.line) {
                state.charts.line.data.labels = labels;
                state.charts.line.data.datasets[0].data = intensityData;
                state.charts.line.update();
            } else {
                const ctx = lineCtx.getContext('2d');
                const gradient = ctx.createLinearGradient(0, 0, 0, 200);
                gradient.addColorStop(0, 'rgba(255, 0, 110, 0.3)');
                gradient.addColorStop(1, 'rgba(255, 0, 110, 0.02)');

                state.charts.line = new Chart(lineCtx, {
                    type: 'line',
                    data: {
                        labels: labels,
                        datasets: [{
                            label: 'Questions Answered',
                            data: intensityData,
                            borderColor: '#FF006E',
                            backgroundColor: gradient,
                            fill: true,
                            tension: 0.4,
                            borderWidth: 4,
                            pointRadius: range === '7d' ? 4 : 0,
                            pointBackgroundColor: '#FF006E',
                            pointHoverRadius: 6,
                            pointHoverBackgroundColor: '#ffffff',
                            pointHoverBorderColor: '#FF006E',
                            pointHoverBorderWidth: 3
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { 
                            legend: { display: false },
                            tooltip: {
                                backgroundColor: 'rgba(30, 41, 59, 0.9)',
                                titleFont: { family: 'Outfit', size: 12 },
                                bodyFont: { family: 'Lexend', size: 12 },
                                padding: 12,
                                cornerRadius: 8,
                                callbacks: {
                                    label: function(context) {
                                        return ` ${context.parsed.y} Questions`;
                                    }
                                }
                            }
                        },
                        scales: {
                            x: { 
                                grid: { display: false }, 
                                border: { display: false },
                                ticks: {
                                    display: true,
                                    maxRotation: 0,
                                    autoSkip: true,
                                    maxTicksLimit: 7,
                                    font: { size: 9, family: 'Lexend' },
                                    color: '#94a3b8'
                                }
                            },
                            y: { 
                                display: false, 
                                grid: { display: false },
                                beginAtZero: true
                            }
                        }
                    }
                });
            }
        }

        // Diagnostic Performance Report (NCEES Style)
        renderDiagnosticReport();
    }
        // Diagnostic Performance Report (NCEES Style)
    function renderDiagnosticReport() {
        const diagnosticTbody = document.getElementById('diagnostic-report-body');
        if (!diagnosticTbody) return;

        const subjects = state.subjects || [];
        if (!subjects.length) return;

        const subjectStats = {};
        subjects.forEach(s => {
            subjectStats[s.id] = { id: s.id, name: s.name, correct: 0, attempted: 0, topics: s.topics || [] };
        });

        // Helper to find matching subject ID for any activity
        function findSubjectId(act) {
            if (!act) return null;
            // 1. Direct subjectId on activity or snapshots
            if (act.subjectId && subjectStats[act.subjectId]) return act.subjectId;
            if (act.minimalSnapshot && act.minimalSnapshot.subjectId && subjectStats[act.minimalSnapshot.subjectId]) return act.minimalSnapshot.subjectId;
            if (act.stateSnapshot && act.stateSnapshot.currentSubject && act.stateSnapshot.currentSubject.id && subjectStats[act.stateSnapshot.currentSubject.id]) {
                return act.stateSnapshot.currentSubject.id;
            }

            // 2. Check question level
            if (act.minimalSnapshot && act.minimalSnapshot.questions && act.minimalSnapshot.questions[0] && act.minimalSnapshot.questions[0].sid && subjectStats[act.minimalSnapshot.questions[0].sid]) {
                return act.minimalSnapshot.questions[0].sid;
            }
            if (act.stateSnapshot && act.stateSnapshot.quizQuestions && act.stateSnapshot.quizQuestions[0] && act.stateSnapshot.quizQuestions[0].subjectId && subjectStats[act.stateSnapshot.quizQuestions[0].subjectId]) {
                return act.stateSnapshot.quizQuestions[0].subjectId;
            }

            // 3. Match by name or topic in title
            const title = (act.title || act.subject || (act.minimalSnapshot && act.minimalSnapshot.topic) || (act.stateSnapshot && act.stateSnapshot.currentTopic) || '').toLowerCase();
            if (!title) return null;

            // Specialized keywords for Engineering Economics
            if (title.includes('econ') || title.includes('cash flow') || title.includes('depreciation') || title.includes('interest') || title.includes('time value') || title.includes('annual worth') || title.includes('present worth') || title.includes('benefit-cost')) {
                if (subjectStats['econ']) return 'econ';
            }

            // Search subject names and topic lists
            for (const s of subjects) {
                const sNameLower = s.name.toLowerCase();
                if (title.includes(sNameLower) || sNameLower.includes(title)) {
                    return s.id;
                }
                if (s.topics && Array.isArray(s.topics)) {
                    for (const t of s.topics) {
                        const tLower = t.toLowerCase();
                        if (title.includes(tLower) || tLower.includes(title)) {
                            return s.id;
                        }
                    }
                }
            }
            return null;
        }

        // Accumulate all activities
        const activities = state.recentActivity || [];
        activities.forEach(a => {
            if (!a) return;

            // If it's a mock exam with individual question snapshots, attribute each question
            if (a.isMockExam && a.stateSnapshot && a.stateSnapshot.quizQuestions && a.stateSnapshot.answers) {
                a.stateSnapshot.quizQuestions.forEach((q, idx) => {
                    const sid = q.subjectId || (q.topic && findSubjectId({ title: q.topic }));
                    if (sid && subjectStats[sid]) {
                        const userAns = a.stateSnapshot.answers[idx];
                        if (userAns !== null && userAns !== undefined) {
                            subjectStats[sid].attempted++;
                            if (q.options && q.options[userAns] && q.options[userAns].is_correct) {
                                subjectStats[sid].correct++;
                            }
                        }
                    }
                });
                return;
            }

            // Regular quiz, search drill, or topic practice
            const sid = findSubjectId(a);
            if (sid && subjectStats[sid]) {
                subjectStats[sid].correct += (Number(a.score) || 0);
                subjectStats[sid].attempted += (Number(a.attempted) || 0);
            }
        });

        const diagnosticSubjects = subjects.map(s => subjectStats[s.id]);
        let html = '';

        if (!diagnosticSubjects.some(s => s.attempted > 0)) {
            html = '<tr><td colspan="3" class="text-center py-12 text-slate-400 dark:text-slate-500 text-sm font-medium">No diagnostic data available.<br>Complete a quiz to generate your report.</td></tr>';
        } else {
            diagnosticSubjects.forEach((s, idx) => {
                const accuracy = s.attempted > 0 ? Math.round((s.correct / s.attempted) * 100) : 0;
                const barColor = accuracy >= 70 ? 'bg-emerald-500' : (accuracy >= 50 ? 'bg-amber-500' : 'bg-red-500');
                const isTargetMet = accuracy >= 70;
                const widthVal = s.attempted === 0 ? 0 : accuracy;

                html += `
                <tr class="diagnostic-row border-b border-slate-100 dark:border-slate-800/30 hover:bg-slate-50 dark:hover:bg-slate-800/20 transition-colors group cursor-default" style="--row-idx: ${idx};">
                    <td class="py-3 px-1 sm:px-2 text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200">
                        <div class="flex items-center gap-1.5">
                            ${isTargetMet ? '<span class="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0 shadow-sm shadow-emerald-500/50" title="Target Met (>= 70%)"></span>' : ''}
                            <span class="truncate">${s.name}</span>
                        </div>
                    </td>
                    <td class="py-3 px-1 sm:px-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400 text-center font-mono font-bold">${s.attempted > 0 ? accuracy + '%' : '—'}</td>
                    <td class="py-3 px-1 sm:px-2 relative">
                        <!-- Continuous Dashed Target Line -->
                        <div class="absolute top-0 bottom-0 left-[70%] w-0 border-l-2 border-dashed border-black dark:border-white z-20 opacity-80 pointer-events-none"></div>
                        
                        <!-- Progress Bar Container -->
                        <div class="w-full h-3.5 bg-slate-200 dark:bg-slate-700/50 rounded-full relative overflow-hidden shadow-inner z-10" title="${accuracy}% accuracy (${s.correct}/${s.attempted} correct)">
                            <!-- Performance Bar -->
                            <div class="diagnostic-bar-fill h-full ${barColor} ${isTargetMet ? 'diagnostic-bar-target-met' : ''} rounded-full relative transition-all duration-700" style="width: ${widthVal}%; --target-width: ${widthVal}%; --row-idx: ${idx};"></div>
                        </div>
                    </td>
                </tr>`;
            });
        }
        diagnosticTbody.innerHTML = html;
    }
    window.renderDiagnosticReport = renderDiagnosticReport;
    window.updateDashboardStats = updateDashboardStats;
    
    function renderRecentActivity() {
        const container = document.getElementById('recent-activity-list');
        if (!container) return;

        if (!state.recentActivity || state.recentActivity.length === 0) {
            container.innerHTML = `
                <div class="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 shadow-[0_4px_20px_rgba(0,0,0,0.05)] text-center border border-slate-50 dark:border-slate-800">
                    <p class="font-body-sm text-outline dark:text-slate-400">No recent activity yet. Start studying!</p>
                </div>
            `;
            return;
        }

        container.innerHTML = state.recentActivity.slice(0, 5).map((activity, idx) => {
            const timeAgo = getTimeAgo(activity.timestamp);
            if (activity.type === 'notes') {
                return `
                    <div class="stagger-item glass-card p-4 flex items-center gap-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors" onclick="navigateTo('notes')" style="animation-delay: ${idx * 100}ms">
                        <div class="w-12 h-12 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-500">
                            <span class="material-symbols-outlined text-amber-500">auto_stories</span>
                        </div>
                        <div class="flex-1">
                            <p class="font-title-sm text-body-base text-on-surface dark:text-slate-100">${activity.subject || 'Engineering'}: ${activity.title}</p>
                            <p class="font-body-sm text-body-sm text-outline dark:text-slate-400">Notes Read • Completed ${timeAgo}</p>
                        </div>
                        <span class="material-symbols-outlined text-outline" data-icon="chevron_right">chevron_right</span>
                    </div>
                `;
            }
            return `
                <div class="stagger-item glass-card p-4 flex items-center gap-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors" onclick="window.loadRecentActivity('${activity.id}')" style="animation-delay: ${idx * 100}ms">
                    <div class="w-12 h-12 rounded-lg bg-${activity.isMockExam ? 'primary' : 'secondary'}/10 flex items-center justify-center">
                        <span class="material-symbols-outlined text-${activity.isMockExam ? 'primary' : 'secondary'}" data-icon="quiz">quiz</span>
                    </div>
                    <div class="flex-1">
                        <p class="font-title-sm text-body-base text-on-surface dark:text-slate-100">${activity.title}</p>
                        <p class="font-body-sm text-body-sm text-outline dark:text-slate-400">Score: ${activity.accuracy}% • Completed ${timeAgo}</p>
                    </div>
                    <span class="material-symbols-outlined text-outline" data-icon="chevron_right">chevron_right</span>
                </div>
            `;
        }).join('');
    }

    function getTimeAgo(timestamp) {
        const diffMs = Date.now() - timestamp;
        const diffHrs = Math.floor(diffMs / (1000 * 60 * 60));
        const diffMins = Math.floor(diffMs / (1000 * 60));
        if (diffHrs > 24) {
            return `${Math.floor(diffHrs / 24)}d ago`;
        } else if (diffHrs > 0) {
            return `${diffHrs}h ago`;
        } else if (diffMins > 0) {
            return `${diffMins}m ago`;
        } else {
            return 'Just now';
        }
    }

    window.loadRecentActivity = function(activityId) {
        const activity = state.recentActivity.find(a => a.id === activityId);
        if (activity && activity.type === 'notes') {
            navigateTo('notes');
            return;
        }
        if (!activity || (!activity.stateSnapshot && !activity.minimalSnapshot)) {
            alert("Sorry, full details for this older activity were not saved.");
            return;
        }

        // Reconstruct full state if only minimal snapshot exists (e.g. from cloud sync)
        if (!activity.stateSnapshot && activity.minimalSnapshot) {
            console.log("��️ Reconstructing activity from minimal snapshot...", activityId);
            const min = activity.minimalSnapshot;
            const isAdv = activity.isAdvanced || min.isAdvanced;
            const source = typeof ADVANCED_QUESTIONS !== 'undefined' && isAdv ? ADVANCED_QUESTIONS : QUESTIONS;
            
            // Rebuild quizQuestions from indices or per-question refs
            let rebuiltQuestions = [];
            try {
                if (min.questions) {
                    rebuiltQuestions = min.questions.map(qRef => {
                        const masterList = source[qRef.sid] || [];
                        const q = masterList[qRef.idx];
                        if (q) return { ...JSON.parse(JSON.stringify(q)), subjectId: qRef.sid };
                        return null;
                    }).filter(q => q);
                } else if (min.questionIndices) {
                    const masterList = source[min.subjectId] || [];
                    rebuiltQuestions = min.questionIndices.map(idx => {
                        const q = masterList[idx];
                        if (q) return { ...JSON.parse(JSON.stringify(q)), subjectId: min.subjectId };
                        return null;
                    }).filter(q => q);
                }
            } catch (e) {
                console.error("❌ Reconstruction failed:", e);
            }
            
            if (rebuiltQuestions.length === 0) {
                alert("Could not reconstruct activity details. The question database may have been updated.");
                return;
            }

            let subObj = null;
            if (min.subjectId === 'mock' || activity.isMockExam) {
                subObj = { id: 'mock', name: 'Mock Exam' };
            } else {
                subObj = state.subjects.find(s => s.id === min.subjectId);
                if (!subObj) {
                    const allPossible = [...(typeof MECHANICAL_SUBJECTS !== 'undefined' ? MECHANICAL_SUBJECTS : []), ...(typeof CIVIL_SUBJECTS !== 'undefined' ? CIVIL_SUBJECTS : []), ...(typeof OTHER_SUBJECTS !== 'undefined' ? OTHER_SUBJECTS : [])];
                    subObj = allPossible.find(s => s.id === min.subjectId);
                }
            }

            activity.stateSnapshot = {
                quizQuestions: rebuiltQuestions,
                answers: [...(min.answers || [])],
                submitted: [...(min.submitted || [])],
                flagged: [...(min.flagged || [])],
                confidence: [...(min.confidence || [])],
                questionTimes: [...(min.questionTimes || [])],
                currentSubject: subObj || { id: min.subjectId, name: activity.title },
                currentTopic: min.topic
            };
            console.log("✅ Reconstruction complete. Correctness match:", activity.stateSnapshot.answers);
        }

        // Restore state
        state.quizQuestions = activity.stateSnapshot.quizQuestions;
        state.answers = activity.stateSnapshot.answers;
        state.submitted = activity.stateSnapshot.submitted;
        state.flagged = activity.stateSnapshot.flagged;
        state.confidence = activity.stateSnapshot.confidence || new Array(state.quizQuestions.length).fill(null);
        state.questionTimes = activity.stateSnapshot.questionTimes || new Array(state.quizQuestions.length).fill(0);
        state.currentSubject = activity.stateSnapshot.currentSubject;
        state.currentTopic = activity.stateSnapshot.currentTopic;
        
        state.isMockExam = activity.isMockExam;
        state.score = activity.score;
        state.isFinished = true;

        // Display results
        let attempted = activity.attempted || 0;
        let correct = activity.score || 0;
        const accuracy = activity.accuracy || 0;
        
        resTotal.textContent = state.quizQuestions.length;
        resAttempted.textContent = attempted;
        resCorrect.textContent = state.score;
        resAccuracy.textContent = `${accuracy}%`;
        resultsSubjectName.textContent = state.currentTopic || state.currentSubject.name;

        updateQuestionMap();

        // Render Session Autopsy for past quizzes too
        renderSessionAutopsy(attempted, correct, accuracy);

        window.safeTypesetMath(resultsDetailedList ? [resultsDetailedList] : null);

        if (state.score === state.quizQuestions.length && state.quizQuestions.length > 0) {
            triggerConfetti();
        }

        navigateTo('results-view');
    };
    
    // Quiz Engine
    function shuffleArray(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
    }

    function isTheoryQuestion(q) {
        if (!q) return false;
        if (q.type === 'theory' || q.difficulty === 'Theory' || q.is_theory === true || q.category === 'theory') return true;
        if (q.type === 'numerical' || q.difficulty === 'Numerical' || q.is_theory === false || q.category === 'numerical') return false;
        if (q.subjectId === 'ethics') return true;

        const optTexts = (q.options || []).map(o => (o.text || '').trim());
        if (optTexts.length === 0) return false;

        const hasMathInOptions = optTexts.some(t => {
            const clean = t.replace(/^\([A-D]\)\s*/i, '').trim();
            return /\$|\\text|\\frac|[0-9]+\.?[0-9]*\s*(kPa|MPa|Pa|kJ|J|W|kW|MW|K|°C|deg|kg|m|cm|mm|s|hr|min|rad|N|kN|lb|psi|ft|in|%|ohm|V|A|Hz|rpm)/i.test(clean) ||
                   /^[+-]?[0-9]+(\.[0-9]+)?$/.test(clean) ||
                   /\d+\.?\d*/.test(clean);
        });

        if (!hasMathInOptions) return true;

        const numMathOpts = optTexts.filter(t => {
            const clean = t.replace(/^\([A-D]\)\s*/i, '').trim();
            return /\$|\\text|\\frac|[0-9]+\.?[0-9]*/.test(clean) && !/[a-zA-Z]{15,}/.test(clean);
        }).length;

        if (numMathOpts >= 2) return false;

        const qLower = (q.question || q.question_text || '').toLowerCase();
        if (/(calculate|compute|determine the magnitude|find the value|evaluate|what is the value)/i.test(qLower)) return false;
        if (/(which of the following|the principle of|is defined as|is known as|the term|the purpose of|the unit of|according to)/i.test(qLower) && !hasMathInOptions) return true;

        return false;
    }
    window.isTheoryQuestion = isTheoryQuestion;

    async function startQuiz(subjectId, topicName) {
        // Update background theme for the subject (A-1)
        if (window.updateBackgroundTheme) window.updateBackgroundTheme(subjectId);

        if (window.ensureSubjectQuestionsLoaded) {
            await window.ensureSubjectQuestionsLoaded(subjectId);
        }

        const subject = state.subjects.find(s => s.id === subjectId);
        let questions = getQuestionsSource()[subjectId] || [];
        
        // Filter out any questions excluded for the active discipline
        const activeDiscipline = localStorage.getItem('enggtv_discipline') || (state.user && state.user.discipline) || 'Mechanical';
        questions = questions.filter(q => !q.excludedDisciplines || !q.excludedDisciplines.includes(activeDiscipline));

        if (topicName) {
            questions = questions.filter(q => q.topic === topicName);
        }

        if (questions.length === 0) {
            alert("No questions available for this topic yet.");
            return;
        }

        state.currentSubject = subject;
        state.currentTopic = topicName;
        
        // Enforce not more than 40% theory questions (max 4 theory out of 10)
        const targetQuizCount = Math.min(10, questions.length);
        const maxTheoryAllowed = Math.floor(targetQuizCount * 0.40);

        let theoryPool = [];
        let numericalPool = [];
        questions.forEach(q => {
            const tagged = { ...q, subjectId: subjectId };
            if (isTheoryQuestion(tagged)) {
                theoryPool.push(tagged);
            } else {
                numericalPool.push(tagged);
            }
        });

        theoryPool = shuffleArray(theoryPool).sort((a, b) => (a.times_presented || 0) - (b.times_presented || 0));
        numericalPool = shuffleArray(numericalPool).sort((a, b) => (a.times_presented || 0) - (b.times_presented || 0));

        let selectedRaw = [];
        const minNumericalNeeded = targetQuizCount - maxTheoryAllowed;

        if (numericalPool.length >= minNumericalNeeded) {
            const numToTake = Math.min(numericalPool.length, targetQuizCount - Math.min(maxTheoryAllowed, theoryPool.length));
            selectedRaw.push(...numericalPool.slice(0, numToTake));
            
            const remainingNeeded = targetQuizCount - selectedRaw.length;
            const theoryToTake = Math.min(remainingNeeded, maxTheoryAllowed, theoryPool.length);
            selectedRaw.push(...theoryPool.slice(0, theoryToTake));

            if (selectedRaw.length < targetQuizCount && numericalPool.length > numToTake) {
                const moreNum = numericalPool.slice(numToTake, numToTake + (targetQuizCount - selectedRaw.length));
                selectedRaw.push(...moreNum);
            }
        } else {
            // Limited numerical questions in this topic/subject (e.g. Ethics)
            selectedRaw.push(...numericalPool);
            const remaining = targetQuizCount - selectedRaw.length;
            selectedRaw.push(...theoryPool.slice(0, remaining));
        }

        selectedRaw = shuffleArray(selectedRaw);
        incrementQuestionStats(selectedRaw);
        state.quizQuestions = prepareQuestions(selectedRaw);
        
        state.currentQuestionIndex = 0;
        state.answers = new Array(state.quizQuestions.length).fill(null);
        state.submitted = new Array(state.quizQuestions.length).fill(false);
        state.flagged = new Array(state.quizQuestions.length).fill(false);
        state.confidence = new Array(state.quizQuestions.length).fill(null);
        state.questionTimes = new Array(state.quizQuestions.length).fill(0);
        state.questionEnteredAt = Date.now();
        state.score = 0;
        state.secondsElapsed = 0;
        state.isFinished = false;
        state.isMockExam = false;

        navigateTo('quiz-view');
        updateQuestionMap();
        loadQuestion();
        startTimer();
    }

    function recordTimeOnActiveQuestion() {
        if (!state.isFinished && state.questionEnteredAt && state.currentQuestionIndex !== null && state.currentQuestionIndex !== undefined) {
            const elapsed = (Date.now() - state.questionEnteredAt) / 1000;
            if (elapsed > 0) {
                if (!Array.isArray(state.questionTimes)) {
                    state.questionTimes = new Array(state.quizQuestions.length).fill(0);
                }
                const currentSecs = state.questionTimes[state.currentQuestionIndex] || 0;
                state.questionTimes[state.currentQuestionIndex] = currentSecs + Math.max(1, Math.round(elapsed));
            }
            state.questionEnteredAt = Date.now();
        }
    }

    function loadQuestion() {
        // Record accumulated time spent on the active question before loading a new one
        recordTimeOnActiveQuestion();
        state.questionEnteredAt = Date.now();

        const question = state.quizQuestions[state.currentQuestionIndex];
        if (state.isFullFEExam) {
            questionMeta.textContent = `Question ${state.currentQuestionIndex + 1} of ${state.quizQuestions.length}`;
        } else {
            const drillBadge = question.isSolvedProblem ? ' • 💡 Solved Drill' : '';
            questionMeta.textContent = `Question ${state.currentQuestionIndex + 1} of ${state.quizQuestions.length} • ${state.currentTopic || state.currentSubject.name}${drillBadge}`;
        }
        
        questionText.innerHTML = `<p>${injectFormulaTriggers(question.question)}</p>`;
        
        const diagramsUnlocked = true; // Images unlocked for all users
        
        if (diagramsUnlocked) {
            if (question.question_image) {
                const imgDiv = document.createElement('div');
                imgDiv.className = 'question-image-container';
                let primarySrc = question.local_question_image ? question.local_question_image : toDriveImgUrl(question.question_image);
                let fallbackAttr = question.local_question_image ? ` onerror="this.onerror=null; this.src='${toDriveImgUrl(question.question_image)}'"` : '';
                imgDiv.innerHTML = `<img src="${primarySrc}" alt="Question Diagram" class="quiz-image"${fallbackAttr}>`;
                questionText.appendChild(imgDiv);
            } else if (question.image) {
                const imgDiv = document.createElement('div');
                imgDiv.className = 'question-image-container';
                imgDiv.innerHTML = `<img src="${toDriveImgUrl(question.image)}" alt="Question Diagram" class="quiz-image">`;
                questionText.appendChild(imgDiv);
            } else if (question.tikz) {
                const tikzDiv = document.createElement('div');
                tikzDiv.className = 'tikz-container';
                const script = document.createElement('script');
                script.type = 'text/tikz';
                script.textContent = question.tikz;
                tikzDiv.appendChild(script);
                questionText.appendChild(tikzDiv);
                
                const trigger = () => window.dispatchEvent(new Event('load'));
                setTimeout(trigger, 50);
                setTimeout(trigger, 200);
                setTimeout(trigger, 500);
            }
        } else if (question.question_image || question.image || question.tikz) {
            const lockedDiv = document.createElement('div');
            lockedDiv.className = 'bg-surface-container-low dark:bg-slate-800 p-4 rounded-xl text-center my-4 border border-outline/20 dark:border-slate-700';
            lockedDiv.innerHTML = '<span class="material-symbols-outlined text-outline dark:text-slate-400 mb-2">lock</span><p class="font-body-sm text-body-sm text-on-surface-variant dark:text-slate-400">Diagram locked. Earn 150 points to view.</p>';
            questionText.appendChild(lockedDiv);
        }
        
        const progress = ((state.currentQuestionIndex + 1) / state.quizQuestions.length) * 100;
        quizProgressInner.style.width = `${progress}%`;

        explanationContainer.classList.add('hidden');
        explanationText.innerHTML = '';

        // --- Confidence Slider ---
        const existingConfBar = document.getElementById('confidence-bar');
        if (existingConfBar) existingConfBar.remove();
        // Remove stale review badges to prevent stacking on question navigation
        document.querySelectorAll('.confidence-review-badge').forEach(el => el.remove());

        if (!state.isFinished && !state.submitted[state.currentQuestionIndex]) {
            const confBar = document.createElement('div');
            confBar.id = 'confidence-bar';
            confBar.className = 'confidence-bar';
            const savedConf = state.confidence[state.currentQuestionIndex];
            confBar.innerHTML = `
                <div class="confidence-label">How confident are you?</div>
                <div class="confidence-options">
                    ${[1,2,3,4,5].map(level => {
                        const emojis = ['😰','🤔','😐','😊','😎'];
                        const labels = ['Guessing','Unsure','Neutral','Fairly Sure','Certain'];
                        return `<button class="conf-btn ${savedConf === level ? 'conf-active' : ''}" data-conf="${level}" title="${labels[level-1]}">
                            <span class="conf-emoji">${emojis[level-1]}</span>
                            <span class="conf-text">${labels[level-1]}</span>
                        </button>`;
                    }).join('')}
                </div>
            `;
            // Insert before the quiz footer
            const quizFooter = document.querySelector('.quiz-footer');
            if (quizFooter) {
                quizFooter.parentNode.insertBefore(confBar, quizFooter);
            }
            confBar.querySelectorAll('.conf-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const level = parseInt(btn.getAttribute('data-conf'));
                    state.confidence[state.currentQuestionIndex] = level;
                    confBar.querySelectorAll('.conf-btn').forEach(b => b.classList.remove('conf-active'));
                    btn.classList.add('conf-active');
                });
            });
        } else if (state.isFinished || state.submitted[state.currentQuestionIndex]) {
            // Show confidence badge in review mode if one was recorded
            const confLevel = state.confidence[state.currentQuestionIndex];
            if (confLevel) {
                const emojis = ['😰','🤔','😐','😊','😎'];
                const labels = ['Guessing','Unsure','Neutral','Fairly Sure','Certain'];
                const badge = document.createElement('div');
                badge.className = 'confidence-review-badge';
                badge.innerHTML = `<span>${emojis[confLevel-1]}</span> You felt: <strong>${labels[confLevel-1]}</strong>`;
                const quizFooter = document.querySelector('.quiz-footer');
                if (quizFooter) {
                    quizFooter.parentNode.insertBefore(badge, quizFooter);
                }
            }
        }

        optionsContainer.innerHTML = '';
        question.options.forEach((option, index) => {
            const div = document.createElement('div');
            div.className = 'option';
            if (state.answers[state.currentQuestionIndex] === index) {
                div.classList.add('selected');
            }
            
            div.innerHTML = `
                <span class="option-prefix">${option.label}</span>
                <span class="option-text">${injectFormulaTriggers(option.text)}</span>
            `;
            
            div.addEventListener('click', () => selectOption(index));
            optionsContainer.appendChild(div);
        });

        window.safeTypesetMath([questionText, optionsContainer]);

        updateQuestionMap();

        if (state.isFinished) {
            quizLegendActive.classList.add('hidden');
            quizLegendReview.classList.remove('hidden');
        } else {
            quizLegendActive.classList.remove('hidden');
            quizLegendReview.classList.add('hidden');
        }

        prevBtn.disabled = state.currentQuestionIndex === 0;
        
        if (state.flagged[state.currentQuestionIndex]) {
            flagBtn.classList.add('active');
        } else {
            flagBtn.classList.remove('active');
        }

        nextBtn.disabled = state.currentQuestionIndex === state.quizQuestions.length - 1;
        nextBtn.classList.remove('hidden');
        prevBtn.classList.remove('hidden');

        if (state.isFinished) {
            showFeedback();
            submitBtn.classList.add('hidden');
        } else {
            if (state.submitted[state.currentQuestionIndex]) {
                submitBtn.classList.add('hidden');
            } else {
                submitBtn.classList.remove('hidden');
            }
        }
    }

    function selectOption(index) {
        if (state.isFinished || state.submitted[state.currentQuestionIndex]) return; 
        
        if (navigator.vibrate) navigator.vibrate(10);
        
        const options = document.querySelectorAll('.option');
        options.forEach(opt => opt.classList.remove('selected', 'tap-bounce'));
        
        const selectedOpt = options[index];
        selectedOpt.classList.add('selected', 'tap-bounce');
        setTimeout(() => selectedOpt.classList.remove('tap-bounce'), 200);
        
        state.answers[state.currentQuestionIndex] = index;
        updateQuestionMap();
    }

    function updateQuestionMap() {
        if (!questionMap) return;
        questionMap.innerHTML = '';
        state.quizQuestions.forEach((_, idx) => {
            const btn = document.createElement('button');
            btn.className = 'map-btn w-8 h-8 rounded-lg font-bold text-xs transition-all active:scale-90 flex items-center justify-center';
            btn.textContent = idx + 1;
            
            // Apply semantic color-coding based on active quiz state
            if (idx === state.currentQuestionIndex) {
                btn.classList.add('current');
            }
            
            if (state.flagged[idx]) {
                btn.classList.add('flagged');
            }
            
            if (state.isFinished) {
                if (state.submitted[idx] || (state.answers[idx] !== null && state.answers[idx] !== undefined)) {
                    const q = state.quizQuestions[idx];
                    const selectedIdx = state.answers[idx];
                    const isCorrect = selectedIdx !== null && selectedIdx !== undefined && q.options[selectedIdx] && q.options[selectedIdx].is_correct;
                    btn.classList.add(isCorrect ? 'correct-res' : 'wrong-res');
                }
            } else {
                if (state.submitted[idx] || (state.answers[idx] !== null && state.answers[idx] !== undefined)) {
                    btn.classList.add('answered');
                }
            }
            
            // FE Exam Part lockdown: grey out and disable locked halves
            let isLocked = false;
            if (state.isFullFEExam && !state.isFinished) {
                if (!state.hasTakenFEBreak && idx >= 55) {
                    isLocked = true; // Part 1: lock Part 2 questions
                } else if (state.hasTakenFEBreak && idx < 55) {
                    isLocked = true; // Part 2: lock Part 1 questions
                }
            }
            
            if (isLocked) {
                btn.style.opacity = '0.2';
                btn.style.pointerEvents = 'none';
                btn.style.filter = 'grayscale(100%)';
            } else {
                btn.onclick = () => {
                    recordTimeOnActiveQuestion();
                    state.currentQuestionIndex = idx;
                    loadQuestion();
                };
            }
            
            // Add visual separator between Part 1 and Part 2 in FE exam
            if (state.isFullFEExam && idx === 55) {
                const separator = document.createElement('div');
                separator.className = 'w-full';
                separator.style.cssText = 'height: 2px; background: linear-gradient(90deg, transparent, #94a3b8, transparent); margin: 12px 0; grid-column: 1 / -1;';
                
                const label = document.createElement('div');
                label.style.cssText = 'grid-column: 1 / -1; text-align: center; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 2px; color: #94a3b8; margin-bottom: 8px;';
                label.textContent = state.hasTakenFEBreak ? '▼ Part 2 (Questions 56–110)' : '▽ Part 2 (Locked)';
                
                questionMap.appendChild(separator);
                questionMap.appendChild(label);
            }
            
            questionMap.appendChild(btn);
        });
        
        // Also update results question map if it exists
        if (resultsQuestionMap && state.isFinished) {
            resultsQuestionMap.innerHTML = questionMap.innerHTML;
            const resultBtns = resultsQuestionMap.querySelectorAll('button');
            resultBtns.forEach((btn, idx) => {
                btn.onclick = () => {
                    navigateTo('quiz-view');
                    state.currentQuestionIndex = idx;
                    loadQuestion();
                };
            });
        }
        
        if (window.updateFollowerListeners) window.updateFollowerListeners();
    }

    function showFeedback() {
        const question = state.quizQuestions[state.currentQuestionIndex];
        const selectedIndex = state.answers[state.currentQuestionIndex];
        const options = document.querySelectorAll('.option');
        
        options.forEach((opt, idx) => {
            if (question.options[idx].is_correct) {
                opt.classList.add('correct');
            } else if (idx === selectedIndex) {
                opt.classList.add('wrong');
            }
        });

        explanationText.innerHTML = '';

        const diagramsUnlocked = true; // Images unlocked for all users
        const solImg = question.solution_image || (question.solution && question.solution.solution_image);
        const localSolImg = question.local_solution_image || (question.solution && question.solution.local_solution_image);
        
        if (diagramsUnlocked) {
            if (solImg) {
                const globalImgDiv = document.createElement('div');
                globalImgDiv.className = 'solution-image-container';
                let primarySrc = localSolImg ? localSolImg : toDriveImgUrl(solImg);
                let fallbackAttr = localSolImg ? ` onerror="this.onerror=null; this.src='${toDriveImgUrl(solImg)}'"` : '';
                globalImgDiv.innerHTML = `<img src="${primarySrc}" alt="Solution Overview" class="quiz-image"${fallbackAttr}>`;
                explanationText.appendChild(globalImgDiv);
            }
        } else if (solImg) {
            const lockedDiv = document.createElement('div');
            lockedDiv.className = 'bg-surface-container-low dark:bg-slate-800 p-4 rounded-xl text-center my-4 border border-outline/20 dark:border-slate-700';
            lockedDiv.innerHTML = '<span class="material-symbols-outlined text-outline dark:text-slate-400 mb-2">lock</span><p class="font-body-sm text-body-sm text-on-surface-variant dark:text-slate-400">Solution diagram locked. Earn 150 points to view.</p>';
            explanationText.appendChild(lockedDiv);
        }

        question.solution.steps.forEach((step, idx) => {
            const stepDiv = document.createElement('div');
            stepDiv.className = 'solution-step';
            
            stepDiv.innerHTML = `
                <h5>Step ${idx + 1}: ${step.title}</h5>
                <p>${injectFormulaTriggers(step.content)}</p>
            `;
            const stepImg = step.solution_image || step.image;
            const localStepImg = step.local_solution_image || step.local_image;
            
            if (diagramsUnlocked) {
                if (stepImg) {
                    const imgDiv = document.createElement('div');
                    imgDiv.className = 'step-image-container';
                    let primarySrc = localStepImg ? localStepImg : toDriveImgUrl(stepImg);
                    let fallbackAttr = localStepImg ? ` onerror="this.onerror=null; this.src='${toDriveImgUrl(stepImg)}'"` : '';
                    imgDiv.innerHTML = `<img src="${primarySrc}" alt="Step ${idx + 1} Diagram" class="quiz-image"${fallbackAttr}>`;
                    stepDiv.appendChild(imgDiv);
                } else if (step.tikz) {
                    const tikzDiv = document.createElement('div');
                    tikzDiv.className = 'tikz-container';
                    const script = document.createElement('script');
                    script.type = 'text/tikz';
                    script.textContent = step.tikz;
                    tikzDiv.appendChild(script);
                    stepDiv.appendChild(tikzDiv);
                    
                    const trigger = () => window.dispatchEvent(new Event('load'));
                    setTimeout(trigger, 50);
                    setTimeout(trigger, 200);
                    setTimeout(trigger, 500);
                }
            } else if (stepImg || step.tikz) {
                const lockedDiv = document.createElement('div');
                lockedDiv.className = 'bg-surface-container-low dark:bg-slate-800 p-4 rounded-xl text-center my-4 border border-outline/20 dark:border-slate-700';
                lockedDiv.innerHTML = '<span class="material-symbols-outlined text-outline dark:text-slate-400 mb-2">lock</span><p class="font-body-sm text-body-sm text-on-surface-variant dark:text-slate-400">Step diagram locked. Earn 150 points to view.</p>';
                stepDiv.appendChild(lockedDiv);
            }
            explanationText.appendChild(stepDiv);
        });

        const finalDiv = document.createElement('div');
        finalDiv.className = 'final-answer';
        finalDiv.innerHTML = `<strong>Final Answer:</strong> ${injectFormulaTriggers(question.solution.final_answer || '')}`;
        if (question.source) {
            const srcDiv = document.createElement('div');
            srcDiv.className = 'text-xs text-slate-500 dark:text-slate-400 font-medium italic mt-2 flex items-center gap-1';
            srcDiv.innerHTML = `<span class="material-symbols-outlined text-[13px]">source</span> ${question.source}`;
            explanationText.appendChild(srcDiv);
        }
        explanationText.appendChild(finalDiv);

        // --- NCEES Handbook Reference ---
        if (question.ncees_reference) {
            const nceesDiv = document.createElement('div');
            nceesDiv.className = 'mt-4 mb-2 p-4 rounded-[20px] bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40 flex items-center gap-3 relative overflow-hidden';
            nceesDiv.innerHTML = `
                <div class="w-12 h-12 rounded-xl bg-amber-100 dark:bg-amber-900/60 shadow-inner flex items-center justify-center shrink-0 z-10 border border-amber-200 dark:border-amber-700/50">
                    <span class="material-symbols-outlined text-amber-600 dark:text-amber-400 text-2xl" style="font-variation-settings:'FILL' 1;">menu_book</span>
                </div>
                <div class="flex-1 min-w-0 z-10">
                    <div class="flex items-center gap-2 mb-1">
                        <span class="text-[9px] font-black bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm px-1.5 py-0.5 rounded uppercase tracking-widest">NCEES v${question.ncees_reference.version || '10.6'}</span>
                        <span class="text-xs font-bold text-amber-900 dark:text-amber-100 truncate">${question.ncees_reference.section}</span>
                    </div>
                    <p class="text-[11px] text-amber-700 dark:text-amber-300 leading-tight">
                        Topic: <strong>${question.ncees_reference.topic}</strong><br>
                        ${question.ncees_reference.page_number ? `<span class="opacity-100 font-bold bg-amber-200/50 dark:bg-amber-800/50 px-1 rounded inline-block mt-0.5 mb-0.5 shadow-sm">Page ${question.ncees_reference.page_number}</span> &middot; ` : ''}<span class="opacity-80">Search for: <em>"${question.ncees_reference.search_term}"</em></span>
                    </p>
                </div>
                <div class="absolute -right-6 -top-6 w-24 h-24 bg-white/40 dark:bg-white/5 blur-2xl rounded-full pointer-events-none"></div>
            `;
            explanationText.appendChild(nceesDiv);
        }

        // --- Video Explanation (Vimeo or Native HTML5 MP4/WebM) ---
        const videoField = question.solution && question.solution.video_explanation;
        if (videoField && videoField.trim() !== '') {
            const vStr = videoField.trim();
            const videoDiv = document.createElement('div');
            videoDiv.className = 'video-explanation-container mt-4 p-4 rounded-2xl bg-slate-900 border border-slate-800 text-white shadow-md';

            // Check if it's a direct video file (MP4/WebM/local asset)
            if (vStr.endsWith('.mp4') || vStr.endsWith('.webm') || vStr.includes('assets/videos/') || vStr.startsWith('blob:')) {
                videoDiv.innerHTML = `
                    <div class="video-explanation-header flex items-center gap-2 mb-3 font-bold text-sm text-pink-400">
                        <span class="material-symbols-outlined" style="font-variation-settings:'FILL' 1; color: #FF006E;">play_circle</span>
                        <span>Video Demonstration & Walkthrough</span>
                    </div>
                    <div class="video-native-wrapper rounded-xl overflow-hidden bg-black aspect-video relative shadow-inner border border-slate-700/60">
                        <video controls controlsList="nodownload" disablePictureInPicture oncontextmenu="return false;" playsinline preload="metadata" class="w-full h-full object-cover">
                            <source src="${vStr}" type="${vStr.endsWith('.webm') ? 'video/webm' : 'video/mp4'}">
                            Your browser does not support HTML5 video.
                        </video>
                    </div>
                `;
                explanationText.appendChild(videoDiv);
            } else {
                // Accept full URL (https://vimeo.com/123456789) or bare numeric ID
                const vimeoIdMatch = vStr.match(/(?:vimeo\.com\/|^)(\d+)/);
                const vimeoId = vimeoIdMatch ? vimeoIdMatch[1] : null;
                if (vimeoId) {
                    videoDiv.innerHTML = `
                        <div class="video-explanation-header flex items-center gap-2 mb-3 font-bold text-sm text-pink-400">
                            <span class="material-symbols-outlined" style="font-variation-settings:'FILL' 1; color: #FF006E;">play_circle</span>
                            <span>Video Explanation</span>
                        </div>
                        <div class="video-iframe-wrapper rounded-xl overflow-hidden aspect-video">
                            <iframe
                                src="https://player.vimeo.com/video/${vimeoId}?badge=0&autopause=0&player_id=0&app_id=58479"
                                frameborder="0"
                                allow="autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media"
                                allowfullscreen
                                title="Video Explanation"
                                loading="lazy"
                                class="w-full h-full">
                            </iframe>
                        </div>
                    `;
                    explanationText.appendChild(videoDiv);
                }
            }
        }

        // --- Performance Benchmarking ---
        const qStr = question.question.substring(0, 50);
        let hash = 0;
        for(let i=0; i<qStr.length; i++) hash = ((hash << 5) - hash) + qStr.charCodeAt(i);
        const peerTime = 40 + Math.abs(hash % 120); 
        const peerSuccess = 35 + Math.abs(hash % 50); 
        
        const userTime = state.questionTimes[state.currentQuestionIndex] || 0;
        const timeDiff = userTime - peerTime;
        let timeColor = timeDiff > 10 ? 'text-amber-500' : (timeDiff < -10 ? 'text-green-500' : 'text-slate-500 dark:text-slate-400');
        
        const benchmarkDiv = document.createElement('div');
        benchmarkDiv.className = 'mt-4 p-4 rounded-[20px] bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col gap-2 relative overflow-hidden';
        benchmarkDiv.innerHTML = `
            <div class="absolute -right-4 -top-4 w-16 h-16 bg-secondary/10 rounded-full blur-xl pointer-events-none"></div>
            <div class="flex items-center gap-2 mb-1">
                <span class="material-symbols-outlined text-secondary text-lg" style="font-variation-settings:'FILL' 1;">analytics</span>
                <span class="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Peer Benchmarking</span>
            </div>
            <div class="flex flex-col sm:flex-row gap-4 relative z-10">
                <div class="flex-1 flex flex-col gap-1">
                    <span class="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Time Spent</span>
                    <div class="flex items-baseline gap-2">
                        <span class="text-xl font-black ${timeColor}">${userTime}s</span>
                        <span class="text-[10px] text-slate-400 font-medium bg-slate-200/50 dark:bg-slate-700/50 px-1.5 py-0.5 rounded">Avg: ${peerTime}s</span>
                    </div>
                </div>
                <div class="w-px bg-slate-200 dark:bg-slate-700 hidden sm:block"></div>
                <div class="flex-1 flex flex-col gap-1">
                    <span class="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Success Rate</span>
                    <div class="flex items-baseline gap-2">
                        <span class="text-xl font-black text-slate-700 dark:text-slate-200">${peerSuccess}%</span>
                        <span class="text-[10px] text-slate-400 font-medium">Got it right</span>
                    </div>
                </div>
            </div>
        `;
        explanationText.appendChild(benchmarkDiv);

        explanationContainer.classList.remove('hidden');


        window.safeTypesetMath([explanationContainer]);

        submitBtn.classList.add('hidden');
        nextBtn.classList.remove('hidden');
    }

    function setupQuizListeners() {
        if (finishBtn) {
            finishBtn.addEventListener('click', () => {
                const total = (state.quizQuestions && state.quizQuestions.length) || 0;
                const answered = (state.answers || []).filter(a => a !== null && a !== undefined).length;
                if (total > 0 && answered < total) {
                    if (!confirm(`You have answered ${answered} of ${total} questions. Are you sure you want to finish and see your results?`)) {
                        return;
                    }
                }
                finishQuiz();
            });
        }

        if (flagBtn) {
            flagBtn.addEventListener('click', () => {
                state.flagged[state.currentQuestionIndex] = !state.flagged[state.currentQuestionIndex];
                flagBtn.classList.toggle('active');
                updateQuestionMap();
            });
        }

        if (submitBtn) {
            submitBtn.addEventListener('click', () => {
                const selectedIdx = state.answers[state.currentQuestionIndex];
                if (selectedIdx === null || selectedIdx === undefined) {
                    alert("Please select an option first.");
                    return;
                }
                
                // Record time spent on this question
                recordTimeOnActiveQuestion();

                // Default confidence to 3 (Neutral) if not set
                if (state.confidence[state.currentQuestionIndex] === null) {
                    state.confidence[state.currentQuestionIndex] = 3;
                }

                const question = state.quizQuestions[state.currentQuestionIndex];
                const isCorrect = question.options[selectedIdx].is_correct;
                
                if (window.recordSRS) window.recordSRS(question, isCorrect);
                if (window.incrementQuestProgress) window.incrementQuestProgress('questions_answered', 1);
                
                state.submitted[state.currentQuestionIndex] = true;
                state.flagged[state.currentQuestionIndex] = false;
                
                const selectedEl = document.querySelector('.option.selected');
                
                if (isCorrect) {
                    addPoints(1);
                    if (navigator.vibrate) navigator.vibrate([30, 50, 30]); // Success vibration
                    if (selectedEl) {
                        selectedEl.classList.add('correct-pulse');
                        setTimeout(() => selectedEl.classList.remove('correct-pulse'), 400);
                    }
                } else {
                    if (navigator.vibrate) navigator.vibrate([100, 50, 100]); // Failure vibration
                    if (selectedEl) {
                        selectedEl.classList.add('shake-error');
                        setTimeout(() => selectedEl.classList.remove('shake-error'), 400);
                    }
                }
                
                updateQuestionMap();
                
                if (state.currentQuestionIndex < state.quizQuestions.length - 1) {
                    setTimeout(() => {
                        if (!state.isFinished) {
                            state.currentQuestionIndex++;
                            // FE Exam: route through window.loadQuestion to trigger break at Q55
                            if (state.isFullFEExam && window.loadQuestion) {
                                window.loadQuestion();
                            } else {
                                loadQuestion();
                            }
                        }
                    }, 300);
                } else {
                    loadQuestion();
                    if (typeof window.showToast === 'function') {
                        window.showToast('Quiz Completed!', 'All questions answered. Click Finish to view results.', 'task_alt');
                    } else {
                        alert("Last question answered! Click 'Finish' to see results.");
                    }
                }
            });
        }

        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                recordTimeOnActiveQuestion();
                // FE Exam: block advancing past question 55 during Part 1
                if (state.isFullFEExam && !state.hasTakenFEBreak && state.currentQuestionIndex >= 54) {
                    if (state.currentQuestionIndex === 54) {
                        state.currentQuestionIndex++;
                        // Must call window.loadQuestion (intercepted) to trigger break
                        if (window.loadQuestion) {
                            window.loadQuestion();
                        }
                    }
                    return;
                }
                if (state.currentQuestionIndex < state.quizQuestions.length - 1) {
                    state.currentQuestionIndex++;
                    loadQuestion();
                }
            });
        }

        if (closeResultsBtn) {
            closeResultsBtn.addEventListener('click', () => {
                navigateTo('study');
            });
        }

        if (reviewResultsBtn) {
            reviewResultsBtn.addEventListener('click', () => {
                navigateTo('quiz-view');
                state.currentQuestionIndex = 0;
                loadQuestion();
            });
        }

        if (resetDataBtn) {
            resetDataBtn.addEventListener('click', () => {
                if (confirm("Are you sure you want to erase all your progress? This cannot be undone.")) {
                    const key = `enggtv_progress_${state.user.username}`;
                    localStorage.removeItem(key);
                    state.userProgress = {};
                    renderSubjects();
                    updateDashboardStats();
                    alert("All progress has been reset.");
                }
            });
        }

        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                recordTimeOnActiveQuestion();
                if (state.isFullFEExam && state.hasTakenFEBreak && state.currentQuestionIndex === 55) {
                    if (window.showFEBlockModal) {
                        window.showFEBlockModal("Access Denied", "You cannot return to Part 1 (Questions 1-55) after your scheduled break.");
                    } else {
                        alert("You cannot return to Part 1 (Questions 1-55) after your scheduled break.");
                    }
                    return;
                }
                if (state.currentQuestionIndex > 0) {
                    state.currentQuestionIndex--;
                    loadQuestion();
                }
            });
        }

        if (exitQuizBtn) {
            exitQuizBtn.addEventListener('click', () => {
                const exitModal = document.getElementById('exit-quiz-modal');
                if (exitModal) {
                    exitModal.classList.remove('hidden');
                } else {
                    if (confirm("Are you sure you want to exit the quiz? Your progress won't be saved.")) {
                        stopTimer();
                        navigateTo('study');
                    }
                }
            });
        }

        const exitQuizCancelBtn = document.getElementById('btn-exit-quiz-cancel');
        const exitQuizConfirmBtn = document.getElementById('btn-exit-quiz-confirm');

        if (exitQuizCancelBtn) {
            exitQuizCancelBtn.addEventListener('click', () => {
                const exitModal = document.getElementById('exit-quiz-modal');
                if (exitModal) exitModal.classList.add('hidden');
            });
        }

        if (exitQuizConfirmBtn) {
            exitQuizConfirmBtn.addEventListener('click', () => {
                const exitModal = document.getElementById('exit-quiz-modal');
                if (exitModal) exitModal.classList.add('hidden');
                stopTimer();
                navigateTo('study');
            });
        }

        // Inline handler in HTML now handles start-mock-exam
    }

    function openMockPreview() {
        const modal = document.getElementById('mock-preview-modal');
        if (modal) modal.classList.remove('hidden');
    }

    function closeMockPreview() {
        const modal = document.getElementById('mock-preview-modal');
        if (modal) modal.classList.add('hidden');
    }

    function confirmStartMock() {
        closeMockPreview();
        startMockExam();
    }

    async function startMockExam() {
        if (window.currentDisciplinePromise) {
            await window.currentDisciplinePromise;
        }
        const totalExamQuestions = 20;
        const maxTheoryAllowed = Math.floor(totalExamQuestions * 0.40); // 8 theory max (<= 40%)
        const targetTheory = Math.min(maxTheoryAllowed, Math.round(totalExamQuestions * 0.30)); // 6 target theory (~30%)
        const targetNumerical = totalExamQuestions - targetTheory; // 14 target numerical (~70%)

        let numericalPools = [];
        let theoryPools = [];

        const activeDiscipline = localStorage.getItem('enggtv_discipline') || (state.user && state.user.discipline) || 'Mechanical';
        state.subjects.forEach(subject => {
            const rawQuestions = (typeof QUESTIONS !== 'undefined' ? QUESTIONS[subject.id] : []) || [];
            const subjectQuestions = rawQuestions.filter(q => !q.excludedDisciplines || !q.excludedDisciplines.includes(activeDiscipline));
            if (subjectQuestions.length > 0) {
                const taggedPool = subjectQuestions.map(q => ({ ...q, subjectId: subject.id }));
                const num = shuffleArray(taggedPool.filter(q => !isTheoryQuestion(q))).sort((a, b) => (a.times_presented || 0) - (b.times_presented || 0));
                const th = shuffleArray(taggedPool.filter(q => isTheoryQuestion(q))).sort((a, b) => (a.times_presented || 0) - (b.times_presented || 0));
                if (num.length > 0) numericalPools.push(num);
                if (th.length > 0) theoryPools.push(th);
            }
        });

        if (numericalPools.length === 0 && theoryPools.length === 0) {
            alert("No questions available.");
            return;
        }

        let selectedQuestions = [];

        // 1. Pick targetNumerical from numericalPools round-robin across subjects
        let pIdx = 0;
        while (selectedQuestions.length < targetNumerical && numericalPools.length > 0) {
            const q = numericalPools[pIdx].pop();
            selectedQuestions.push(q);
            if (numericalPools[pIdx].length === 0) numericalPools.splice(pIdx, 1);
            else pIdx++;
            if (pIdx >= numericalPools.length) pIdx = 0;
        }

        // 2. Pick targetTheory from theoryPools round-robin across subjects
        let thSelected = [];
        pIdx = 0;
        while (thSelected.length < targetTheory && theoryPools.length > 0) {
            const q = theoryPools[pIdx].pop();
            thSelected.push(q);
            if (theoryPools[pIdx].length === 0) theoryPools.splice(pIdx, 1);
            else pIdx++;
            if (pIdx >= theoryPools.length) pIdx = 0;
        }
        selectedQuestions.push(...thSelected);

        // 3. Fill any shortfall to reach 20 questions, ensuring theory <= maxTheoryAllowed
        while (selectedQuestions.length < totalExamQuestions) {
            const currentTheory = selectedQuestions.filter(isTheoryQuestion).length;
            if (currentTheory < maxTheoryAllowed && theoryPools.length > 0) {
                const q = theoryPools[0].pop();
                selectedQuestions.push(q);
                if (theoryPools[0].length === 0) theoryPools.shift();
            } else if (numericalPools.length > 0) {
                const q = numericalPools[0].pop();
                selectedQuestions.push(q);
                if (numericalPools[0].length === 0) numericalPools.shift();
            } else {
                break;
            }
        }

        selectedQuestions = shuffleArray(selectedQuestions);


        state.currentSubject = { name: "Full Mock Exam", id: "mock" };
        state.currentTopic = "All Subjects";
        incrementQuestionStats(selectedQuestions);
        state.quizQuestions = prepareQuestions(selectedQuestions);
        state.currentQuestionIndex = 0;
        state.answers = new Array(state.quizQuestions.length).fill(null);
        state.submitted = new Array(state.quizQuestions.length).fill(false);
        state.flagged = new Array(state.quizQuestions.length).fill(false);
        state.confidence = new Array(state.quizQuestions.length).fill(null);
        state.questionTimes = new Array(state.quizQuestions.length).fill(0);
        state.questionEnteredAt = Date.now();
        state.score = 0;
        state.secondsElapsed = 0;
        state.isFinished = false;
        state.isMockExam = true;

        navigateTo('quiz-view');
        updateQuestionMap();
        loadQuestion();
        startTimer();
    }

    // Broken hoisted showToast removed; delegates to window.showToast

    function formatQuestionHeaderForReview(text, maxLength = 100) {
        if (!text) return '';
        let cleaned = injectFormulaTriggers(text);
        if (cleaned.length <= maxLength) return cleaned;
        
        let truncated = cleaned.substring(0, maxLength);
        const dollarCount = (truncated.match(/(?<!\\)\$/g) || []).length;
        if (dollarCount % 2 !== 0) {
            const rest = cleaned.substring(maxLength);
            const closeIdx = rest.indexOf('$');
            if (closeIdx !== -1 && closeIdx < 35) {
                truncated += rest.substring(0, closeIdx + 1);
            } else {
                truncated += '$';
            }
        }
        return truncated + '...';
    }

    function finishQuiz() {
        stopTimer();
        
        if (state.isFinished) {
            navigateTo('results-view');
            return;
        }

        try {
            // Record accumulated time for the active question
            recordTimeOnActiveQuestion();

            // Auto-finalize and evaluate all questions where the user selected an answer
            (state.quizQuestions || []).forEach((q, idx) => {
                const selectedIdx = state.answers[idx];
                if (selectedIdx !== null && selectedIdx !== undefined) {
                    const isCorrect = !!(q.options && q.options[selectedIdx] && q.options[selectedIdx].is_correct);
                    
                    // If it wasn't submitted via the submit button during drill, finalize now and process rewards
                    if (!state.submitted[idx]) {
                        state.submitted[idx] = true;
                        if (isCorrect) {
                            addPoints(1);
                        }
                        if (window.recordSRS) window.recordSRS(q, isCorrect);
                        if (window.incrementQuestProgress) window.incrementQuestProgress('questions_answered', 1);
                    }
                }
            });

            const prevPoints = state.userPoints;
            let attempted = 0;
            let correct = 0;

            (state.quizQuestions || []).forEach((q, idx) => {
                if (state.submitted[idx] || (state.answers[idx] !== null && state.answers[idx] !== undefined)) {
                    attempted++;
                    const selectedIndex = state.answers[idx];
                    if (selectedIndex !== null && selectedIndex !== undefined && q.options && q.options[selectedIndex] && q.options[selectedIndex].is_correct) {
                        correct++;
                    }
                }
            });
            
            // Save points (User specific)
            if (state.user && state.user.username) {
                const pointsKey = `enggtv_points_${state.user.username}`;
                localStorage.setItem(pointsKey, state.userPoints.toString());
            }
            
            state.score = correct;
            const newPoints = state.userPoints;

            // Check for achievements
            if (Array.isArray(ACHIEVEMENTS)) {
                ACHIEVEMENTS.forEach(ach => {
                    if (prevPoints < ach.points && newPoints >= ach.points) {
                        setTimeout(() => {
                            if (typeof window.showToast === 'function') {
                                window.showToast('Milestone Unlocked! 🎉', ach.name, ach.icon);
                            }
                        }, 1000);
                    }
                });
            }

            const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
            
            // Prevent exploit: Only award "Flawless Victory" if the user actually finished the entire quiz
            const isQuizCompleted = attempted === state.quizQuestions.length && attempted > 0;
            if (accuracy >= 80 && isQuizCompleted && window.incrementQuestProgress) {
                window.incrementQuestProgress('perfect_quiz', 1);
            }
            if (state.currentSubject && state.currentSubject.id === 'srs-review' && window.incrementQuestProgress) {
                window.incrementQuestProgress('srs_review', 1);
            }

            // Save to recent activity
            const activityTitle = state.isMockExam ? 'Mock Exam' : (state.currentTopic || (state.currentSubject ? state.currentSubject.name : 'Practice Drill'));
            const isActivityAdvanced = !state.isMockExam && localStorage.getItem('enggtv_advanced_mode') === 'true';
            const safeSubjectId = (state.currentSubject && state.currentSubject.id) ? state.currentSubject.id : ((state.quizQuestions && state.quizQuestions[0]) ? state.quizQuestions[0].subjectId : 'general');

            // Broadcast to Live Peer Milestone Ticker
            if (attempted > 0 && typeof window.publishPeerMilestone === 'function') {
                const disc = localStorage.getItem('enggtv_discipline') || 'Mechanical';
                let milestoneTitle = `Completed ${attempted}-Question Drill in ${activityTitle}`;
                if (accuracy >= 90) milestoneTitle = `Aced ${activityTitle} Drill (${accuracy}%) 🏆`;
                else if (accuracy >= 70) milestoneTitle = `Passed ${activityTitle} Drill (${accuracy}%)`;

                window.publishPeerMilestone({
                    type: 'quiz_finish',
                    title: milestoneTitle,
                    detail: `${correct}/${attempted} correct questions in FE ${disc} practice`,
                    discipline: disc
                });
            }

            const newActivity = {
                id: Date.now().toString(),
                title: activityTitle,
                subjectId: safeSubjectId,
                score: correct,
                accuracy: accuracy,
                attempted: attempted,
                isMockExam: state.isMockExam,
                isAdvanced: isActivityAdvanced,
                timestamp: Date.now(),
                stateSnapshot: {
                    quizQuestions: JSON.parse(JSON.stringify(state.quizQuestions || [])),
                    answers: [...(state.answers || [])],
                    submitted: [...(state.submitted || [])],
                    flagged: [...(state.flagged || [])],
                    confidence: [...(state.confidence || [])],
                    questionTimes: [...(state.questionTimes || [])],
                    currentSubject: state.currentSubject ? JSON.parse(JSON.stringify(state.currentSubject)) : null,
                    currentTopic: state.currentTopic || ''
                },
                minimalSnapshot: {
                    isAdvanced: isActivityAdvanced,
                    subjectId: safeSubjectId,
                    topic: state.currentTopic || '',
                    questions: (state.quizQuestions || []).map(q => {
                        const sId = q.subjectId || safeSubjectId;
                        const masterList = (isActivityAdvanced ? (typeof ADVANCED_QUESTIONS !== 'undefined' ? ADVANCED_QUESTIONS : {}) : (typeof QUESTIONS !== 'undefined' ? QUESTIONS : {}))[sId] || [];
                        return {
                            sid: sId,
                            idx: masterList.findIndex(item => item.title === q.title)
                        };
                    }),
                    // Store answer indices relative to the MASTER list (stable), not the shuffled list
                    answers: (state.answers || []).map((ansIdx, qIdx) => {
                        if (ansIdx === null || ansIdx === undefined) return null;
                        const opt = state.quizQuestions[qIdx]?.options?.[ansIdx];
                        return (opt && opt.originalIndex !== undefined) ? opt.originalIndex : ansIdx;
                    }),
                    submitted: [...(state.submitted || [])],
                    flagged: [...(state.flagged || [])],
                    confidence: [...(state.confidence || [])],
                    questionTimes: [...(state.questionTimes || [])]
                }
            };
            
            if (!Array.isArray(state.recentActivity)) {
                state.recentActivity = [];
            }
            state.recentActivity.unshift(newActivity);
            
            // Strip huge stateSnapshot from older activities to save space
            state.recentActivity.forEach((act, idx) => {
                if (idx >= 5 && act.stateSnapshot) {
                    delete act.stateSnapshot;
                }
            });

            if (state.recentActivity.length > 100) {
                state.recentActivity.pop();
            }
            if (state.user && state.user.username) {
                const activityKey = `enggtv_recent_activity_${state.user.username}`;
                localStorage.setItem(activityKey, JSON.stringify(state.recentActivity));
            }

            // Final Cloud Sync
            updateGamificationUI();
            if (typeof window.renderDiagnosticReport === 'function') {
                window.renderDiagnosticReport();
            }

            if (resTotal) resTotal.textContent = state.quizQuestions.length;
            if (resAttempted) resAttempted.textContent = attempted;
            if (resCorrect) resCorrect.textContent = state.score;
            if (resAccuracy) resAccuracy.textContent = `${accuracy}%`;
            if (resultsSubjectName) resultsSubjectName.textContent = state.currentTopic || (state.currentSubject ? state.currentSubject.name : 'Practice Session');

            if (resultsQuestionMap) {
                resultsQuestionMap.innerHTML = state.quizQuestions.map((q, idx) => {
                    let statusClass = '';
                    if (state.submitted[idx]) {
                        const selectedIndex = state.answers[idx];
                        if (selectedIndex !== null && selectedIndex !== undefined && q.options && q.options[selectedIndex] && q.options[selectedIndex].is_correct) {
                            statusClass = 'correct-res';
                        } else {
                            statusClass = 'wrong-res';
                        }
                    }
                    return `<button class="map-btn ${statusClass}" data-index="${idx}">${idx + 1}</button>`;
                }).join('');

                document.querySelectorAll('.results-map .map-btn').forEach(btn => {
                    btn.addEventListener('click', () => {
                        state.currentQuestionIndex = parseInt(btn.getAttribute('data-index'));
                        state.isFinished = true;
                        navigateTo('quiz-view');
                        loadQuestion();
                    });
                });
            }

            // Populate Detailed List
            if (resultsDetailedList) {
                resultsDetailedList.innerHTML = state.quizQuestions.map((q, idx) => {
                    let status = 'unanswered';
                    let icon = '○';
                    if (state.submitted[idx]) {
                        const selectedIndex = state.answers[idx];
                        if (selectedIndex !== null && selectedIndex !== undefined && q.options && q.options[selectedIndex] && q.options[selectedIndex].is_correct) {
                            status = 'correct';
                            icon = '✓';
                        } else {
                            status = 'wrong';
                            icon = '✗';
                        }
                    }
                    
                    // Keep LaTeX markers and truncate carefully without cutting math formulas in half
                    let displayHeader = formatQuestionHeaderForReview(q.question, 100);
                    
                    // --- Performance Benchmarking ---
                    const qStr = (q.question || '').substring(0, 50);
                    let hash = 0;
                    for(let i=0; i<qStr.length; i++) hash = ((hash << 5) - hash) + qStr.charCodeAt(i);
                    const peerTime = 40 + Math.abs(hash % 120); 
                    const peerSuccess = 35 + Math.abs(hash % 50); 
                    
                    const userTime = (state.questionTimes && state.questionTimes[idx]) || 0;
                    const timeDiff = userTime - peerTime;
                    let timeColor = timeDiff > 10 ? 'text-amber-500' : (timeDiff < -10 ? 'text-green-500' : 'text-slate-400');
                    
                    return `
                        <div class="result-item" data-index="${idx}" style="flex-direction: column; align-items: stretch; gap: 12px; padding-bottom: 16px;">
                            <div style="display: flex; align-items: center; gap: 15px;">
                                <div class="result-status-icon ${status} shrink-0">${icon}</div>
                                <div class="result-text">${idx + 1}. ${displayHeader}</div>
                            </div>
                            <div class="flex items-center gap-6 ml-[55px] text-[10px] font-bold uppercase tracking-widest text-slate-400">
                                <div class="flex items-center gap-1.5" title="Time Spent vs Average">
                                    <span class="material-symbols-outlined text-[14px]">timer</span>
                                    <span class="${timeColor}">${userTime}s</span> <span class="opacity-60">(Avg: ${peerTime}s)</span>
                                </div>
                                <div class="flex items-center gap-1.5" title="Global Success Rate">
                                    <span class="material-symbols-outlined text-[14px]">public</span>
                                    <span>${peerSuccess}% Success</span>
                                </div>
                            </div>
                        </div>
                    `;
                }).join('');

                window.safeTypesetMath(resultsDetailedList ? [resultsDetailedList] : null);

                document.querySelectorAll('.result-item').forEach(item => {
                    item.addEventListener('click', () => {
                        state.currentQuestionIndex = parseInt(item.getAttribute('data-index'));
                        state.isFinished = true;
                        navigateTo('quiz-view');
                        loadQuestion();
                    });
                });
            }

            if (state.score === state.quizQuestions.length && state.quizQuestions.length > 0 && typeof triggerConfetti === 'function') {
                triggerConfetti();
            }

            // ================================================================
            // SESSION AUTOPSY — Post-Quiz Performance Breakdown
            // ================================================================
            if (typeof renderSessionAutopsy === 'function') {
                renderSessionAutopsy(attempted, correct, accuracy);
            }

            // Save Progress
            if (!state.isMockExam && state.currentSubject && state.currentSubject.id && typeof updateProgress === 'function') {
                updateProgress(state.currentSubject.id, attempted);
            }
        } catch (err) {
            console.error("Critical error in finishQuiz, recovering gracefully:", err);
        }

        state.isFinished = true;
        navigateTo('results-view');

        // Show summary toast for points gained - Triggered AFTER navigation for visibility
        setTimeout(() => {
            const pointText = state.score === 1 ? 'point' : 'points';
            if (typeof window.showToast === 'function') {
                window.showToast(`+${state.score} ${pointText} gained!`, `Total: ${state.userPoints} points`, 'stars');
            }
        }, 1000);
    }

    // ================================================================
    // SESSION AUTOPSY RENDERER
    // ================================================================
    function renderSessionAutopsy(attempted, correct, accuracy) {
        let autopsyContainer = document.getElementById('session-autopsy');
        if (!autopsyContainer) {
            // Create the autopsy section inside results-view
            const resultsReviewSection = document.querySelector('.results-review-section');
            if (!resultsReviewSection) return;
            autopsyContainer = document.createElement('div');
            autopsyContainer.id = 'session-autopsy';
            autopsyContainer.className = 'session-autopsy';
            resultsReviewSection.parentNode.insertBefore(autopsyContainer, resultsReviewSection);
        }

        const times = state.questionTimes;
        const totalTimeSec = times.reduce((a, b) => a + b, 0);
        const avgTimeSec = attempted > 0 ? (totalTimeSec / state.quizQuestions.length) : 0;
        const maxTime = Math.max(...times, 1);
        const fastestIdx = times.indexOf(Math.min(...times.filter(t => t > 0)));
        const slowestIdx = times.indexOf(Math.max(...times));

        // Build Confidence vs Accuracy matrix data with per-question tracking
        let matrix = { confRight: [], confWrong: [], unsureRight: [], unsureWrong: [] };
        state.quizQuestions.forEach((q, idx) => {
            if (!state.submitted[idx]) return;
            const selectedIndex = state.answers[idx];
            const isCorrect = selectedIndex !== null && selectedIndex !== undefined && q.options && q.options[selectedIndex] && q.options[selectedIndex].is_correct;
            const conf = state.confidence[idx] || 3;
            const isConfident = conf >= 4;
            if (isConfident && isCorrect) matrix.confRight.push(idx);
            else if (isConfident && !isCorrect) matrix.confWrong.push(idx);
            else if (!isConfident && isCorrect) matrix.unsureRight.push(idx);
            else matrix.unsureWrong.push(idx);
        });

        const totalMatrix = matrix.confRight.length + matrix.confWrong.length + matrix.unsureRight.length + matrix.unsureWrong.length;

        // Helper to render clickable question number badges for a matrix cell
        function renderMatrixQBadges(indices, cssClass) {
            if (indices.length === 0) return '';
            return `<div class="matrix-q-badges">${indices.map(i =>
                `<span class="matrix-q-badge ${cssClass}" data-q-index="${i}">Q${i + 1}</span>`
            ).join('')}</div>`;
        }

        // Insight generation
        let speedInsight = '';
        if (avgTimeSec < 30) speedInsight = '⚡ Lightning fast! Make sure you\'re reading carefully.';
        else if (avgTimeSec < 60) speedInsight = '✅ Good pace — well-balanced speed and thought.';
        else if (avgTimeSec < 120) speedInsight = '🧠 Thoughtful approach. Practice will increase speed.';
        else speedInsight = '🐢 Taking your time. Focus on pattern recognition to speed up.';

        let blindSpotInsight = '';
        if (matrix.confWrong.length > 0) {
            const pct = Math.round((matrix.confWrong.length / totalMatrix) * 100);
            blindSpotInsight = `<div class="autopsy-alert autopsy-alert-danger">
                <span class="material-symbols-outlined">warning</span>
                <div>
                    <strong>Blind Spot Detected!</strong>
                    <p>${matrix.confWrong.length} question${matrix.confWrong.length > 1 ? 's' : ''} (${pct}%) — you felt confident but answered incorrectly. These are the most dangerous gaps in your knowledge.</p>
                </div>
            </div>`;
        } else {
            blindSpotInsight = `<div class="autopsy-alert autopsy-alert-success">
                <span class="material-symbols-outlined">verified</span>
                <div>
                    <strong>No Blind Spots!</strong>
                    <p>Your confidence aligned well with your accuracy. Great self-awareness!</p>
                </div>
            </div>`;
        }

        autopsyContainer.innerHTML = `
            <div class="autopsy-header">
                <div class="autopsy-icon">🔬</div>
                <div>
                    <h3>Session Autopsy</h3>
                    <p class="autopsy-subtitle">Deep-dive into your performance patterns</p>
                </div>
            </div>

            <!-- Quick Stats Row -->
            <div class="autopsy-quick-stats">
                <div class="autopsy-stat-pill">
                    <span class="material-symbols-outlined">timer</span>
                    <div>
                        <span class="pill-value">${formatTimeCompact(totalTimeSec)}</span>
                        <span class="pill-label">Total Time</span>
                    </div>
                </div>
                <div class="autopsy-stat-pill">
                    <span class="material-symbols-outlined">speed</span>
                    <div>
                        <span class="pill-value">${formatTimeCompact(Math.round(avgTimeSec))}</span>
                        <span class="pill-label">Avg / Question</span>
                    </div>
                </div>
                <div class="autopsy-stat-pill">
                    <span class="material-symbols-outlined">bolt</span>
                    <div>
                        <span class="pill-value">${formatTimeCompact(times[fastestIdx] || 0)}</span>
                        <span class="pill-label">Fastest (Q${fastestIdx + 1})</span>
                    </div>
                </div>
                <div class="autopsy-stat-pill">
                    <span class="material-symbols-outlined">hourglass_top</span>
                    <div>
                        <span class="pill-value">${formatTimeCompact(times[slowestIdx] || 0)}</span>
                        <span class="pill-label">Slowest (Q${slowestIdx + 1})</span>
                    </div>
                </div>
            </div>

            <p class="autopsy-speed-insight">${speedInsight}</p>

            <!-- Time Per Question Histogram -->
            <div class="autopsy-section">
                <h4><span class="material-symbols-outlined">bar_chart</span> Time Per Question</h4>
                <div class="autopsy-histogram">
                    ${state.quizQuestions.map((q, idx) => {
                        const t = times[idx] || 0;
                        const pct = Math.max(4, (t / maxTime) * 100);
                        const selectedIndex = state.answers[idx];
                        const isCorrect = state.submitted[idx] && selectedIndex !== null && q.options[selectedIndex].is_correct;
                        const isWrong = state.submitted[idx] && !isCorrect;
                        const barClass = !state.submitted[idx] ? 'bar-unanswered' : isCorrect ? 'bar-correct' : 'bar-wrong';
                        return `
                            <div class="hist-col" title="Q${idx+1}: ${t}s — ${!state.submitted[idx] ? 'Unanswered' : isCorrect ? 'Correct' : 'Wrong'}">
                                <div class="hist-bar ${barClass}" style="height:${pct}%">
                                    <span class="hist-time">${t}s</span>
                                </div>
                                <span class="hist-label">Q${idx+1}</span>
                            </div>`;
                    }).join('')}
                </div>
                <div class="hist-legend">
                    <span><span class="hist-dot bar-correct"></span> Correct</span>
                    <span><span class="hist-dot bar-wrong"></span> Wrong</span>
                    <span><span class="hist-dot bar-unanswered"></span> Unanswered</span>
                </div>
            </div>

            <!-- Confidence vs Accuracy Matrix -->
            <div class="autopsy-section">
                <h4><span class="material-symbols-outlined">psychology</span> Confidence vs. Accuracy</h4>
                <div class="conf-matrix">
                    <div class="matrix-corner"></div>
                    <div class="matrix-col-header">✅ Correct</div>
                    <div class="matrix-col-header">❌ Incorrect</div>
                    
                    <div class="matrix-row-header">😎 Confident<br><span>(4-5)</span></div>
                    <div class="matrix-cell cell-good">
                        <span class="matrix-count">${matrix.confRight.length}</span>
                        <span class="matrix-label">Mastered</span>
                        ${renderMatrixQBadges(matrix.confRight, 'badge-good')}
                    </div>
                    <div class="matrix-cell cell-danger">
                        <span class="matrix-count">${matrix.confWrong.length}</span>
                        <span class="matrix-label">Blind Spot ⚠️</span>
                        ${renderMatrixQBadges(matrix.confWrong, 'badge-danger')}
                    </div>
                    
                    <div class="matrix-row-header">🤔 Unsure<br><span>(1-3)</span></div>
                    <div class="matrix-cell cell-lucky">
                        <span class="matrix-count">${matrix.unsureRight.length}</span>
                        <span class="matrix-label">Lucky / Intuitive</span>
                        ${renderMatrixQBadges(matrix.unsureRight, 'badge-lucky')}
                    </div>
                    <div class="matrix-cell cell-expected">
                        <span class="matrix-count">${matrix.unsureWrong.length}</span>
                        <span class="matrix-label">Learning Zone</span>
                        ${renderMatrixQBadges(matrix.unsureWrong, 'badge-expected')}
                    </div>
                </div>
                ${blindSpotInsight}
            </div>
        `;

        // Attach click handlers to all question badges in matrix cells
        autopsyContainer.querySelectorAll('.matrix-q-badge').forEach(badge => {
            badge.addEventListener('click', (e) => {
                e.stopPropagation();
                const qIdx = parseInt(badge.getAttribute('data-q-index'));
                state.currentQuestionIndex = qIdx;
                state.isFinished = true;
                navigateTo('quiz-view');
                loadQuestion();
            });
        });
    }

    function formatTimeCompact(seconds) {
        if (seconds < 60) return seconds + 's';
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return mins + 'm ' + secs + 's';
    }

    function updateProgress(subjectId, newlyCompleted) {
        const compKey = getSubjectProgressKey(subjectId);
        if (!state.userProgress[compKey]) {
            state.userProgress[compKey] = { completed: 0 };
        }
        
        // Add newly completed questions to cumulative total
        state.userProgress[compKey].completed += newlyCompleted;
        
        // Cap at total questions (calculated from QUESTIONS object)
        const questionsInSubject = (getQuestionsSource()[subjectId] || []).length;
        if (state.userProgress[compKey].completed > questionsInSubject) {
            state.userProgress[compKey].completed = questionsInSubject;
        }

        const progressKey = `enggtv_progress_${state.user.username}`;
        localStorage.setItem(progressKey, JSON.stringify(state.userProgress));
        
        renderSubjects();
    }

    // Timer Utilities
    function startTimer() {
        // Clear any existing timer to prevent compounding intervals
        if (state.timer) {
            clearInterval(state.timer);
            state.timer = null;
        }
        state.secondsElapsed = 0;
        state.quizStartTime = Date.now();
        if (state.isMockExam) {
            if (state.isFullFEExam) {
                state.totalDuration = 160 * 60; // 160 minutes (Half of 5hr 20m)
            } else {
                state.totalDuration = 60 * 60; // 60 minutes for standard mock
            }
            state.secondsRemaining = state.totalDuration;
            if (quizTimer) quizTimer.classList.remove('blinking-timer');
            updateTimerDisplay();
        } else {
            if (quizTimer) quizTimer.classList.remove('blinking-timer');
            updateTimerDisplay();
        }
        
        state.timer = setInterval(() => {
            const elapsed = Math.floor((Date.now() - state.quizStartTime) / 1000);
            if (state.isMockExam) {
                state.secondsRemaining = Math.max(0, state.totalDuration - elapsed);
                updateTimerDisplay();
                
                if (state.secondsRemaining <= 300 && state.secondsRemaining > 0) {
                    if (quizTimer) quizTimer.classList.add('blinking-timer');
                } else {
                    if (quizTimer) quizTimer.classList.remove('blinking-timer');
                }
                
                if (state.secondsRemaining <= 0) {
                    stopTimer();
                    alert("Time is up! The mock exam has ended.");
                    
                    // Force finish
                    state.isFinished = true;
                    finishQuiz();
                }
            } else {
                state.secondsElapsed = elapsed;
                updateTimerDisplay();
            }
        }, 1000);
    }

    function stopTimer() {
        if (state.timer) {
            clearInterval(state.timer);
            state.timer = null;
        }
        if (quizTimer) quizTimer.classList.remove('blinking-timer');
    }

    function updateTimerDisplay() {
        if (state.isMockExam) {
            quizTimer.textContent = formatTime(state.secondsRemaining);
        } else {
            quizTimer.textContent = formatTime(state.secondsElapsed);
        }
    }

    function formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }

    function updateGamificationUI() {
        const points = state.userPoints;

        const pointsDisplay = document.getElementById('user-points-display');
        const levelDisplay = document.getElementById('user-level-display');
        const levelBadgeDisplay = document.getElementById('level-badge-display');
        
        if (pointsDisplay) pointsDisplay.textContent = points;
        const headerPoints = document.getElementById('header-points-count');
        if (headerPoints) headerPoints.textContent = points;
        
        // Mock levels
        let levelName = 'Apprentice';
        if (points >= 1000) levelName = 'Exam Ready';
        else if (points >= 500) levelName = 'Master';
        else if (points >= 250) levelName = 'Lead Engineer';
        else if (points >= 100) levelName = 'Senior Engineer';
        else if (points >= 50) levelName = 'Dedicated';
        
        if (levelDisplay) levelDisplay.textContent = levelName;
        if (levelBadgeDisplay) levelBadgeDisplay.textContent = levelName;


        const annSection = document.getElementById('announcement-section');
        const annLocked = document.getElementById('announcement-locked');
        const pointsProgress = document.getElementById('points-progress-bar');
        const pointsNeededText = document.getElementById('points-needed-text');
        const settingsPoints = document.getElementById('settings-points-display');
        const pointsToNextLevel = document.getElementById('points-to-next-level');

        // Use the global ANNOUNCEMENT_CONFIG defined at the top of the file
        const isAnnouncementExpired = new Date() > new Date(ANNOUNCEMENT_CONFIG.expiryDate);

        const required = 50;

        // Note: Removed state.user.tier === 'premium' bypass to make point-based progression meaningful
        const isUnlocked = points >= required || (state.user.username && state.user.username.toLowerCase() === 'admin') || state.user.role === 'admin';

        if (annSection && annLocked) {
            if (isAnnouncementExpired) {
                // If expired, completely hide the announcement cards from the dashboard
                annSection.classList.add('hidden');
                annLocked.classList.add('hidden');
            } else {
                // Dynamically update dashboard announcement title
                const annTitleDisplay = annSection.querySelector('.font-body-sm');
                if (annTitleDisplay) annTitleDisplay.textContent = `Next Lecture: ${ANNOUNCEMENT_CONFIG.title.split(':')[0]}`; // Keep it short for dashboard
                if (isUnlocked) {
                    annSection.classList.remove('hidden');
                    annLocked.classList.add('hidden');
                } else {
                    annSection.classList.add('hidden');
                    annLocked.classList.remove('hidden');
                    
                    if (pointsProgress) {
                        const percent = Math.min(100, (points / required) * 100);
                        pointsProgress.style.width = `${percent}%`;
                    }
                    if (pointsNeededText) {
                        pointsNeededText.textContent = `${points}/${required} Points`;
                    }
                }
            }
        }
        
        // Handle the actual announcements view content based on expiry
        const annPosterContainer = document.querySelector('.announcement-poster-container');
        if (annPosterContainer) {
            if (isAnnouncementExpired && !annPosterContainer.dataset.expiredHandled) {
                annPosterContainer.dataset.expiredHandled = 'true';
                annPosterContainer.innerHTML = `
                    <div class="glass-card rounded-[32px] p-12 text-center border border-white/20 shadow-xl flex flex-col items-center justify-center">
                        <div class="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-[28px] flex items-center justify-center mb-6 shadow-inner">
                            <span class="material-symbols-outlined text-slate-400 text-4xl">event_busy</span>
                        </div>
                        <h3 class="font-display-lg text-2xl text-slate-800 dark:text-white mb-2">No Upcoming Events</h3>
                        <p class="text-slate-500 dark:text-slate-400 max-w-sm mx-auto">There are currently no scheduled live lectures. We will notify you when the next revision series is announced!</p>
                    </div>
                `;
            } else if (!isAnnouncementExpired && annPosterContainer.dataset.expiredHandled !== 'false') {
                // Dynamically render the active poster from config
                annPosterContainer.dataset.expiredHandled = 'false';
                annPosterContainer.innerHTML = `
                    <div class="glass-card overflow-hidden rounded-[32px] border-4 border-white/20 shadow-2xl relative">
                        <iframe id="announcement-poster-img" src="${ANNOUNCEMENT_CONFIG.posterUrl}" allow="autoplay" class="w-full h-auto min-h-[480px] border-0 transition-transform duration-700 group-hover:scale-105"></iframe>
                        <div class="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 flex flex-col justify-end p-8 pointer-events-none">
                            <p class="text-white font-display-lg text-2xl drop-shadow-md">${ANNOUNCEMENT_CONFIG.dateLabel}</p>
                            <p class="text-white/90 font-body-sm drop-shadow-md">${ANNOUNCEMENT_CONFIG.title}</p>
                        </div>
                    </div>
                    <div class="mt-8 flex justify-center">
                        <button class="bg-secondary text-white font-bold px-10 py-4 rounded-2xl shadow-lg shadow-pink-500/20 active:scale-95 transition-all hover:brightness-110 hover:shadow-pink-500/40" onclick="alert('${ANNOUNCEMENT_CONFIG.registrationMessage}')">
                            Register for Lecture
                        </button>
                    </div>
                `;
            }
        }

        const examUnlocked = document.getElementById('exam-unlocked');
        const examLocked = document.getElementById('exam-locked');
        const navExam = document.getElementById('nav-exam');
        const milestoneBadge = document.getElementById('milestone-badge');
        const dashboardMilestoneBadge = document.getElementById('dashboard-milestone-badge');
        
        const examRequired = 100;
        // Note: Removed state.user.tier === 'premium' bypass to make point-based progression meaningful
        const isExamUnlocked = points >= examRequired || (state.user.username && state.user.username.toLowerCase() === 'admin') || state.user.role === 'admin';
        
        // Handle Exam Menu Visibility (Nav Item)
        if (navExam) {
            if (isExamUnlocked) {
                navExam.classList.remove('hidden');
            } else {
                navExam.classList.add('hidden');
            }
        }

        // Handle Milestone Badges
        const currentMilestone = [...ACHIEVEMENTS].reverse().find(a => points >= a.points && a.points >= 100);
        
        if (milestoneBadge) {
            if (currentMilestone) {
                milestoneBadge.textContent = currentMilestone.name;
                milestoneBadge.classList.remove('hidden');
            } else {
                milestoneBadge.classList.add('hidden');
            }
        }
        if (dashboardMilestoneBadge) {
            if (currentMilestone) {
                dashboardMilestoneBadge.textContent = currentMilestone.name;
                dashboardMilestoneBadge.classList.remove('hidden');
            } else {
                dashboardMilestoneBadge.classList.add('hidden');
            }
        }
        
        if (examUnlocked && examLocked) {
            if (isExamUnlocked) {
                examUnlocked.classList.remove('hidden');
                examLocked.classList.add('hidden');
            } else {
                examUnlocked.classList.add('hidden');
                examLocked.classList.remove('hidden');
                
                const examProgress = document.getElementById('exam-points-progress-bar');
                const examNeededText = document.getElementById('exam-points-needed-text');
                
                if (examProgress) {
                    const percent = Math.min(100, (points / examRequired) * 100);
                    examProgress.style.width = `${percent}%`;
                }
                if (examNeededText) {
                    examNeededText.textContent = `${points}/${examRequired} Points`;
                }
            }
        }

        if (settingsPoints) {
            settingsPoints.textContent = `${points} Points`;
        }

        const settingsRankDisplay = document.getElementById('settings-rank-display');
        if (settingsRankDisplay) {
            const savedRank = localStorage.getItem('enggtv_user_rank');
            if (savedRank) {
                settingsRankDisplay.textContent = `Rank #${savedRank}`;
            } else {
                settingsRankDisplay.textContent = 'Worldwide Rank';
            }
        }
        const feedbackRankDisplay = document.getElementById('feedback-rank-display');
        if (feedbackRankDisplay) {
            const savedRank = localStorage.getItem('enggtv_user_rank');
            if (savedRank) {
                feedbackRankDisplay.textContent = `${points} Points - Rank #${savedRank}`;
            } else {
                feedbackRankDisplay.textContent = `${points} Points - Worldwide Rank`;
            }
        }

        // --- Dynamic Streak Calculation ---
        // Counts consecutive calendar days (today + backwards) that had activity
        const streakDisplay = document.getElementById('settings-streak-display');
        const streakSubtitle = document.getElementById('settings-streak-subtitle');
        if (streakDisplay) {
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            // Build a Set of unique day strings from recentActivity timestamps
            const activeDays = new Set(
                (state.recentActivity || []).map(a => {
                    const d = new Date(a.timestamp);
                    d.setHours(0, 0, 0, 0);
                    return d.getTime();
                })
            );

            // Walk backwards from today counting consecutive active days
            let streak = 0;
            let checkDay = today.getTime();
            while (activeDays.has(checkDay)) {
                streak++;
                checkDay -= 86400000; // subtract one day
            }
            // If today has no activity yet, also check if yesterday does (streak still alive)
            if (streak === 0) {
                const yesterday = today.getTime() - 86400000;
                let checkYesterday = yesterday;
                while (activeDays.has(checkYesterday)) {
                    streak++;
                    checkYesterday -= 86400000;
                }
            }

            streakDisplay.textContent = `${streak} ${streak === 1 ? 'Day' : 'Days'}`;
            if (streakSubtitle) {
                if (streak === 0) {
                    streakSubtitle.textContent = 'Start today!';
                } else if (streak < 3) {
                    streakSubtitle.textContent = 'Good start!';
                } else if (streak < 7) {
                    streakSubtitle.textContent = 'Building momentum!';
                } else {
                    streakSubtitle.textContent = `${streak} days strong ��`;
                }
            }
        }

        // --- Dynamic Courses Calculation ---
        // Counts subjects with any progress vs total subjects available
        const coursesDisplay = document.getElementById('settings-courses-display');
        const coursesSubtitle = document.getElementById('settings-courses-subtitle');
        if (coursesDisplay) {
            const totalSubjects = state.subjects.length;
            const startedSubjects = state.subjects.filter(s => {
                const prog = state.userProgress[s.id];
                return prog && prog.completed > 0;
            }).length;

            coursesDisplay.textContent = `${startedSubjects} Started`;
            if (coursesSubtitle) {
                coursesSubtitle.textContent = `of ${totalSubjects} total`;
            }
        }
        const levelBadge = document.querySelector('.text-right p:first-child');
        if (levelBadge) {
            let level = 1;
            if (points >= 1000) level = 8;
            else if (points >= 500) level = 7;
            else if (points >= 250) level = 6;
            else if (points >= 100) level = 5;
            else if (points >= 50) level = 4;
            else if (points >= 25) level = 3;
            else if (points >= 10) level = 2;
            levelBadge.textContent = `Level ${level}`;
        }

        // Update next milestone display using the already declared pointsToNextLevel
        if (pointsToNextLevel) {
            const nextMilestone = ACHIEVEMENTS.find(a => a.points > points);
            if (nextMilestone) {
                pointsToNextLevel.textContent = `${nextMilestone.points - points} pts to ${nextMilestone.name}`;
                pointsToNextLevel.className = "text-[10px] font-medium text-outline";
            } else {
                pointsToNextLevel.textContent = "Max Level Reached!";
                pointsToNextLevel.className = "text-[10px] font-medium text-green-500";
            }
        }
    
        // Check FE Simulator unlock state whenever gamification UI updates
        if (window.checkFESimulatorUnlock) window.checkFESimulatorUnlock();
    }
    window.updateGamificationUI = updateGamificationUI;

    window.switchTestTab = function(tabName) {
        const quizView = document.getElementById('test-view-quiz');
        const simView = document.getElementById('test-view-simulator');
        const miniView = document.getElementById('test-view-mini');
        const quizBtn = document.getElementById('test-tab-btn-quiz');
        const simBtn = document.getElementById('test-tab-btn-simulator');
        const miniBtn = document.getElementById('test-tab-btn-mini');

        const activeClasses = "test-tab-btn flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer text-white bg-primary shadow-sm whitespace-nowrap";
        const inactiveClasses = "test-tab-btn flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer text-slate-600 dark:text-slate-400 hover:text-primary dark:hover:text-primary hover:bg-white/40 dark:hover:bg-slate-800/40 whitespace-nowrap";

        if (quizView) {
            quizView.classList.toggle('hidden', tabName !== 'quiz');
        }
        if (simView) {
            simView.classList.toggle('hidden', tabName !== 'simulator');
            if (tabName === 'simulator') simView.classList.add('flex');
            else simView.classList.remove('flex');
        }
        if (miniView) {
            miniView.classList.toggle('hidden', tabName !== 'mini');
            if (tabName === 'mini') miniView.classList.add('flex');
            else miniView.classList.remove('flex');
        }

        if (quizBtn) quizBtn.className = tabName === 'quiz' ? activeClasses : inactiveClasses;
        if (simBtn) simBtn.className = tabName === 'simulator' ? activeClasses : inactiveClasses;
        if (miniBtn) miniBtn.className = tabName === 'mini' ? activeClasses : inactiveClasses;

        if (tabName === 'quiz' && typeof renderSubjects === 'function') {
            renderSubjects();
        }
    };

    window.switchExamTab = function(tabName) {
        window.switchTestTab(tabName);
    };


    // Settings Functionality
    const btnNotif = document.getElementById('btn-notifications');
    const toggleDark = document.getElementById('toggle-dark-mode');
    const btnSub = document.getElementById('btn-subscription');
    const btnLogout = document.getElementById('btn-logout');

    // Account Info View Logic
    const saveAccountBtn = document.getElementById('save-account-info');
    const dateJoinedDisplay = document.getElementById('date-joined-display');
    const userDisciplineDisplay = document.getElementById('user-discipline-display');

    function initAccountInfo() {
        // Force-show the discipline selector for ALL users regardless of CSS classes
        const disciplineSelector = document.getElementById('admin-discipline-selector');
        if (disciplineSelector) {
            disciplineSelector.classList.remove('hidden');
            disciplineSelector.style.display = 'block';
        }

        // Display Discipline (Static)
        const savedDiscipline = localStorage.getItem('enggtv_discipline') || state.user.discipline || 'Mechanical';
        if (userDisciplineDisplay) userDisciplineDisplay.textContent = savedDiscipline;
        if (document.getElementById('discipline-profile-display')) {
            document.getElementById('discipline-profile-display').textContent = savedDiscipline;
        }

        // Pre-select current discipline in the dropdown
        const selectDisc = document.getElementById('select-discipline');
        if (selectDisc) {
            selectDisc.value = savedDiscipline;
        }
        const headerDisc = document.getElementById('header-discipline-select');
        if (headerDisc) headerDisc.value = savedDiscipline;

        // Load/Set Date Joined
        let dateJoined = localStorage.getItem('enggtv_date_joined');
        if (!dateJoined) {
            const now = new Date();
            dateJoined = now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
            localStorage.setItem('enggtv_date_joined', dateJoined);
        }
        if (dateJoinedDisplay) dateJoinedDisplay.textContent = dateJoined;
    }

    window.setAppDiscipline = function(newDiscipline, triggerEl) {
        if (!newDiscipline) return;
        localStorage.setItem('enggtv_discipline', newDiscipline);
        if (typeof state !== 'undefined' && state && state.user) {
            state.user.discipline = newDiscipline;
        }
        try {
            const localUser = JSON.parse(localStorage.getItem('enggtv_user')) || {};
            localUser.discipline = newDiscipline;
            localStorage.setItem('enggtv_user', JSON.stringify(localUser));
        } catch (err) {}

        // Sync all discipline select dropdowns
        const discSelectIds = ['header-discipline-select', 'select-discipline', 'notes-discipline-select', 'fc-discipline-select'];
        discSelectIds.forEach(id => {
            const el = document.getElementById(id);
            if (el && el.value !== newDiscipline) {
                el.value = newDiscipline;
            }
        });

        // Sync discipline text badges across the entire app
        if (typeof userDisciplineDisplay !== 'undefined' && userDisciplineDisplay) userDisciplineDisplay.textContent = newDiscipline;
        const discBadgeDisplay = document.getElementById('discipline-badge-display');
        if (discBadgeDisplay) discBadgeDisplay.textContent = newDiscipline;
        const discProfileDisplay = document.getElementById('discipline-profile-display');
        if (discProfileDisplay) discProfileDisplay.textContent = newDiscipline;
        const notesMegamenuBadge = document.getElementById('notes-megamenu-discipline-badge');
        if (notesMegamenuBadge) notesMegamenuBadge.textContent = newDiscipline;
        if (typeof window.updateSidebarProfile === 'function') {
            window.updateSidebarProfile();
        }
        if (typeof window.updateCoursesNavVisibility === 'function') {
            window.updateCoursesNavVisibility(newDiscipline);
        }

        // Invalidate cached hierarchy for notes/flashcards
        if (typeof cachedNotesHierarchy !== 'undefined') {
            cachedNotesHierarchy = null;
        }
        if (typeof currentNotesSubjectFilter !== 'undefined') currentNotesSubjectFilter = 'all';
        if (typeof currentNotesChapterFilter !== 'undefined') currentNotesChapterFilter = 'all';

        // Reload subjects for selected discipline
        if (typeof state !== 'undefined' && state) {
            if (newDiscipline === 'Mechanical') state.subjects = typeof MECHANICAL_SUBJECTS !== 'undefined' ? MECHANICAL_SUBJECTS : [];
            else if (newDiscipline === 'Civil' || newDiscipline === 'Civil Engineering') state.subjects = typeof CIVIL_SUBJECTS !== 'undefined' ? CIVIL_SUBJECTS : [];
            else if (newDiscipline === 'Chemical') state.subjects = typeof CHEMICAL_SUBJECTS !== 'undefined' ? CHEMICAL_SUBJECTS : [];
            else if (newDiscipline === 'Environmental') state.subjects = typeof ENVIRONMENTAL_SUBJECTS !== 'undefined' ? ENVIRONMENTAL_SUBJECTS : [];
            else if (newDiscipline === 'Industrial') state.subjects = typeof INDUSTRIAL_SUBJECTS !== 'undefined' ? INDUSTRIAL_SUBJECTS : [];
            else if (newDiscipline === 'Electrical and Computer') state.subjects = typeof ELECTRICAL_COMPUTER_SUBJECTS !== 'undefined' ? ELECTRICAL_COMPUTER_SUBJECTS : [];
            else state.subjects = typeof OTHER_SUBJECTS !== 'undefined' ? OTHER_SUBJECTS : [];
        }

        if (typeof updateUIForTier === 'function') updateUIForTier();
        if (typeof renderSubjects === 'function') renderSubjects();
        if (typeof renderNotes === 'function') renderNotes();
        if (typeof updateDashboardStats === 'function') updateDashboardStats();
        if (typeof updateGamificationUI === 'function') updateGamificationUI();
        if (typeof window.initPeerTicker === 'function') {
            window.initPeerTicker();
        }
        if (typeof window.loadDisciplineQuestions === 'function') {
            window.loadDisciplineQuestions(newDiscipline).then(() => {
                if (typeof renderSubjects === 'function') renderSubjects();
                if (typeof updateDashboardStats === 'function') updateDashboardStats();
            });
        }
        if (typeof window.loadDisciplineNotes === 'function') {
            window.loadDisciplineNotes(newDiscipline).then(() => {
                if (typeof renderNotes === 'function') renderNotes();
            });
        }

        if (typeof window.showToast === 'function') {
            window.showToast('Discipline changed to ' + newDiscipline, 'success');
        }
    };

    const selectDiscipline = document.getElementById('select-discipline');
    if (selectDiscipline) {
        selectDiscipline.addEventListener('change', (e) => {
            window.setAppDiscipline(e.target.value, e.target);
        });
    }

    initAccountInfo();
    if (btnNotif) btnNotif.addEventListener('click', () => alert('Notification Preferences coming soon!'));
    

    if (btnSub) btnSub.addEventListener('click', () => navigateTo('plans-view'));
    const logoutModal = document.getElementById('logout-confirm-modal');
    const btnLogoutCancel = document.getElementById('btn-logout-cancel');
    const btnLogoutConfirm = document.getElementById('btn-logout-confirm');

    if (btnLogout) {
        btnLogout.addEventListener('click', () => {
            if (logoutModal) {
                logoutModal.classList.remove('hidden');
                logoutModal.classList.add('flex');
            }
        });
    }

    if (btnLogoutCancel) {
        btnLogoutCancel.addEventListener('click', () => {
            if (logoutModal) {
                logoutModal.classList.add('hidden');
                logoutModal.classList.remove('flex');
            }
        });
    }

    if (btnLogoutConfirm) {
        btnLogoutConfirm.addEventListener('click', async () => {
            // Preserve tracking, theme, and settings
            const keysToPreserve = ['enggtv_theme', 'enggtv_question_stats', 'enggtv_advanced_mode', 'enggtv_has_reviewed_app'];
            const preservedData = {};
            keysToPreserve.forEach(key => {
                preservedData[key] = localStorage.getItem(key);
            });
            
            // Clear all user session data
            if (window.syncToFirebase) await window.syncToFirebase();
            localStorage.clear();
            
            // Restore preserved keys
            keysToPreserve.forEach(key => {
                if (preservedData[key] !== null) {
                    localStorage.setItem(key, preservedData[key]);
                }
            });
            
            if (window.firebase && window.firebase.auth) {
                try {
                    await window.firebase.auth().signOut();
                } catch (e) {
                    console.error("Firebase sign out error:", e);
                }
            }
            
            window.location.href = 'login.html';
        });
    }

    if (logoutModal) {
        logoutModal.addEventListener('click', (e) => {
            if (e.target === logoutModal) {
                logoutModal.classList.add('hidden');
                logoutModal.classList.remove('flex');
            }
        });
    }

    if (toggleDark) {
        // Initialize toggle state based on body classes
        toggleDark.checked = document.body.classList.contains('dark-theme') || document.documentElement.classList.contains('dark');
        toggleDark.addEventListener('change', (e) => {
            const isDark = e.target.checked;
            if(isDark) {
                document.documentElement.classList.add('dark');
                document.body.classList.add('dark-theme');
                localStorage.setItem('enggtv_theme', 'dark');
            } else {
                document.documentElement.classList.remove('dark');
                document.body.classList.remove('dark-theme');
                localStorage.setItem('enggtv_theme', 'light');
            }
            if (typeof window.syncDarkModeUI === 'function') {
                window.syncDarkModeUI(isDark);
            }
        });
    }

    const ACHIEVEMENTS = [
        { id: 'first_point', name: 'First Step', points: 1, icon: 'bolt', description: 'Earn your first point.' },
        { id: 'consistent', name: 'Consistent Learner', points: 10, icon: 'auto_stories', description: 'Reach 10 points.' },
        { id: 'dedicated', name: 'Dedicated Engineer', points: 25, icon: 'engineering', description: 'Reach 25 points.' },
        { id: 'announcement_unlocked', name: 'Insider Access', points: 50, icon: 'campaign', description: 'Unlock the Announcements section.' },
        { id: 'scholar', name: 'Senior Engineer', points: 100, icon: 'school', description: 'Unlock the full-length Mock Exam simulation.' },
        { id: 'master', name: 'Lead Engineer', points: 250, icon: 'workspace_premium', description: 'Reach 250 points and command a strong grasp of FE fundamentals.' },
        { id: 'senior', name: 'Concept Master', points: 500, icon: 'military_tech', description: 'Exhibiting advanced mastery of core engineering principles.' },
        { id: 'professional', name: 'Official Exam Ready', points: 1000, icon: 'verified', description: 'Our Professors say Go ahead and be successful in your actual exam' }
    ];

    function renderAchievements() {
        const list = document.getElementById('achievements-list');
        const totalPointsDisplay = document.getElementById('achievements-total-points');
        if (!list || !totalPointsDisplay) return;

        totalPointsDisplay.textContent = `${state.userPoints} Points`;
        
        list.className = "grid grid-cols-2 gap-4 mt-4";
        list.innerHTML = '';

        ACHIEVEMENTS.forEach(ach => {
            const isUnlocked = state.userPoints >= ach.points;
            const statusClass = isUnlocked ? 'bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border-amber-200 dark:border-amber-800/50 shadow-lg shadow-amber-500/10' : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 opacity-60 grayscale';
            const iconColor = isUnlocked ? 'text-amber-500 drop-shadow-md' : 'text-slate-400';
            const textTitle = isUnlocked ? 'text-amber-900 dark:text-amber-400' : 'text-slate-600 dark:text-slate-400';
            
            list.innerHTML += `
                <div class="flex flex-col items-center text-center gap-3 p-5 rounded-[24px] border ${statusClass} transition-all relative overflow-hidden">
                    ${isUnlocked ? '<div class="absolute -top-4 -right-4 w-16 h-16 bg-white/40 dark:bg-white/5 blur-xl rounded-full pointer-events-none"></div>' : ''}
                    <div class="w-14 h-14 rounded-2xl ${isUnlocked ? 'bg-white dark:bg-slate-800 shadow-inner' : 'bg-slate-200 dark:bg-slate-700'} flex items-center justify-center shrink-0 z-10">
                        <span class="material-symbols-outlined ${iconColor} text-3xl" style="font-variation-settings:'FILL' ${isUnlocked ? 1 : 0};">${ach.icon}</span>
                    </div>
                    <div class="z-10 w-full">
                        <h5 class="font-black ${textTitle} text-xs mb-1.5 leading-tight w-full break-words">${ach.name}</h5>
                        <span class="text-[9px] font-black ${isUnlocked ? 'bg-amber-200 dark:bg-amber-800/60 text-amber-800 dark:text-amber-200' : 'bg-slate-200 dark:bg-slate-700 text-slate-500'} px-2 py-0.5 rounded-full uppercase tracking-widest mb-2 inline-block">${ach.points} pts</span>
                        <p class="text-[9px] text-slate-500 dark:text-slate-400 leading-tight uppercase tracking-wider">${ach.description}</p>
                    </div>
                </div>
            `;
        });
    }

    const btnPointsInfo = document.getElementById('btn-points-info');
    const backFromAchievements = document.getElementById('back-from-achievements');

    if (btnPointsInfo) btnPointsInfo.addEventListener('click', () => navigateTo('achievements-view'));
    if (backFromAchievements) backFromAchievements.addEventListener('click', () => navigateTo('settings'));

    // ============================================================
    // B-3: Avatar Picker Logic
    // ============================================================
    const AVATAR_PRESETS = [
        { id: 'scholar',   emoji: '🎓', gradient: 'linear-gradient(135deg, #FDA60A, #FF006E)',   label: 'Scholar'   },
        { id: 'engineer',  emoji: '⚙️',  gradient: 'linear-gradient(135deg, #3B82F6, #8B5CF6)',   label: 'Engineer'  },
        { id: 'scientist', emoji: '🔬', gradient: 'linear-gradient(135deg, #10B981, #06B6D4)',   label: 'Scientist' },
        { id: 'architect', emoji: '📐', gradient: 'linear-gradient(135deg, #8B5CF6, #EC4899)',   label: 'Architect' },
        { id: 'pioneer',   emoji: '🚀', gradient: 'linear-gradient(135deg, #EF4444, #F97316)',   label: 'Pioneer'   },
    ];

    const MOCK_LEADERBOARD = [
        { username: 'Sara', points: 482, discipline: 'Civil', country: 'United States', avatar: 'https://i.pravatar.cc/150?u=sara', trend: 'up', streak: 12 },
        { username: 'MikeEng', points: 395, discipline: 'Mechanical', country: 'Canada', avatar: 'https://i.pravatar.cc/150?u=mike', trend: 'down', streak: 5 },
        { username: 'Julia', points: 320, discipline: 'Civil', country: 'Egypt', avatar: 'https://i.pravatar.cc/150?u=julia', trend: 'up', streak: 8 },
        { username: 'Tom', points: 285, discipline: 'Mechanical', country: 'United Arab Emirates', avatar: 'https://i.pravatar.cc/150?u=tom', trend: 'same', streak: 3 },
        { username: 'Elena', points: 210, discipline: 'Mechanical', country: 'India', avatar: 'https://i.pravatar.cc/150?u=elena', trend: 'up', streak: 15 },
        { username: 'David', points: 195, discipline: 'Other', country: 'United Kingdom', avatar: 'https://i.pravatar.cc/150?u=david', trend: 'down', streak: 2 },
        { username: 'Chris', points: 150, discipline: 'Mechanical', country: 'Australia', avatar: 'https://i.pravatar.cc/150?u=chris', trend: 'up', streak: 4 },
        { username: 'Emma', points: 120, discipline: 'Other', country: 'Canada', avatar: 'https://i.pravatar.cc/150?u=emma', trend: 'same', streak: 0 },
        { username: 'Ryan', points: 95, discipline: 'Civil', country: 'United States', avatar: 'https://i.pravatar.cc/150?u=ryan', trend: 'down', streak: 1 },
        { username: 'Li Wei', points: 512, discipline: 'Electrical and Computer', country: 'Other', avatar: 'https://i.pravatar.cc/150?u=liwei', trend: 'up', streak: 18 },
        { username: 'Amina', points: 430, discipline: 'Chemical', country: 'Egypt', avatar: 'https://i.pravatar.cc/150?u=amina', trend: 'up', streak: 10 },
        { username: 'Lucas', points: 365, discipline: 'Environmental', country: 'Australia', avatar: 'https://i.pravatar.cc/150?u=lucas', trend: 'down', streak: 7 },
        { username: 'Fatima', points: 310, discipline: 'Industrial', country: 'United Arab Emirates', avatar: 'https://i.pravatar.cc/150?u=fatima', trend: 'same', streak: 6 },
        { username: 'Carlos', points: 260, discipline: 'Civil', country: 'Other', avatar: 'https://i.pravatar.cc/150?u=carlos', trend: 'up', streak: 9 },
        { username: 'Priya', points: 225, discipline: 'Electrical and Computer', country: 'India', avatar: 'https://i.pravatar.cc/150?u=priya', trend: 'up', streak: 14 },
        { username: 'Stefan', points: 180, discipline: 'Mechanical', country: 'United Kingdom', avatar: 'https://i.pravatar.cc/150?u=stefan', trend: 'down', streak: 3 },
        { username: 'Yuki', points: 145, discipline: 'Chemical', country: 'Other', avatar: 'https://i.pravatar.cc/150?u=yuki', trend: 'up', streak: 5 },
        { username: 'Chloe', points: 115, discipline: 'Environmental', country: 'Canada', avatar: 'https://i.pravatar.cc/150?u=chloe', trend: 'same', streak: 2 },
        { username: 'Omar', points: 88, discipline: 'Electrical and Computer', country: 'Egypt', avatar: 'https://i.pravatar.cc/150?u=omar', trend: 'up', streak: 4 },
        { username: 'Sophia', points: 75, discipline: 'Industrial', country: 'United States', avatar: 'https://i.pravatar.cc/150?u=sophia', trend: 'down', streak: 1 },
        { username: 'Daniel', points: 60, discipline: 'Other', country: 'United Kingdom', avatar: 'https://i.pravatar.cc/150?u=daniel', trend: 'same', streak: 0 },
        { username: 'Mateo', points: 45, discipline: 'Civil', country: 'Other', avatar: 'https://i.pravatar.cc/150?u=mateo', trend: 'up', streak: 3 },
        { username: 'Hannah', points: 30, discipline: 'Mechanical', country: 'United States', avatar: 'https://i.pravatar.cc/150?u=hannah', trend: 'up', streak: 2 }
    ];

    async function renderLeaderboard() {
        const list = document.getElementById('leaderboard-list');
        if (!list) return;

        // Display a high-quality loading spinner matching the premium design
        list.innerHTML = `
            <div class="flex flex-col items-center justify-center py-12 text-slate-400">
                <div class="w-8 h-8 border-4 border-secondary border-t-transparent rounded-full animate-spin mb-4"></div>
                <p class="text-xs font-bold uppercase tracking-widest">Syncing Global Standings...</p>
            </div>
        `;

        let realUsers = [];
        let firestoreError = null;
        
        try {
            if (window.firebaseDb) {
                // Fetch all users to ensure we don't miss legacy accounts that only have 'points' instead of 'userPoints'
                // This resolves the missing 22 users issue (76 total users vs 54).
                const snapshot = await window.firebaseDb.collection("users").limit(1000).get();
                if (!snapshot.empty) {
                    realUsers = [];
                    snapshot.forEach(doc => {
                        const data = doc.data();
                        if (data.username) {
                            realUsers.push({
                                username: data.username,
                                points: (data.userPoints !== undefined ? data.userPoints : data.points) || 0,
                                discipline: data.discipline || 'Other',
                                country: data.country || 'Other',
                                avatar: data.avatar || null,
                                profilePic: data.profilePic || null,
                                trend: data.trend || 'same',
                                streak: data.streak || 0
                            });
                        }
                    });
                    
                    // We will sort and trim AFTER deduplicating below.
                }
            }
        } catch (e) {
            console.error("Failed to fetch leaderboard from Firestore", e);
            firestoreError = e.message;
        }

        const userCountry = state.user.country || 'Other';
        const userStreak = calculateStreak();

        // Add current user entry
        const currentUserData = {
            username: state.user.username === 'demo' ? 'You (Alex)' : `You (${state.user.username})`,
            points: state.userPoints,
            discipline: localStorage.getItem('enggtv_discipline') || 'FE Candidate',
            country: userCountry,
            isCurrentUser: true,
            trend: 'up',
            streak: userStreak,
            avatar: localStorage.getItem('enggtv_avatar') || null,
            profilePic: localStorage.getItem('enggtv_profile_pic') || null
        };

        // Remove the current user from fetched list (re-added below with "You (...)" label)
        const currentUsername = state.user.username;
        const filteredRealUsers = realUsers.filter(u =>
            u.username !== currentUsername && !u.username.startsWith('You (')
        );

        // Deduplicate by username (case-insensitive), keep highest points
        const uniqueUsersMap = new Map();
        filteredRealUsers.forEach(u => {
            const key = u.username.toLowerCase();
            if (!uniqueUsersMap.has(key) || u.points > uniqueUsersMap.get(key).points) {
                uniqueUsersMap.set(key, u);
            }
        });
        const deduplicatedRealUsers = Array.from(uniqueUsersMap.values());

        // Cache real users to localStorage for resilient offline/instant loading
        if (deduplicatedRealUsers.length > 0) {
            try {
                localStorage.setItem('enggtv_leaderboard_cache', JSON.stringify(deduplicatedRealUsers));
            } catch (e) {}
        }

        let baseUsers = deduplicatedRealUsers;

        // If fetch failed or yielded no users, try loading from cache
        if (baseUsers.length === 0) {
            try {
                const cached = JSON.parse(localStorage.getItem('enggtv_leaderboard_cache') || '[]');
                if (cached && cached.length > 0) {
                    baseUsers = cached;
                    firestoreError = null; // Successfully restored from cache
                }
            } catch (e) {}
        }

        // If still empty and an error occurred, fall back to mock data
        if (baseUsers.length === 0 && firestoreError) {
            console.warn("Using mock leaderboard fallback due to error:", firestoreError);
            baseUsers = MOCK_LEADERBOARD;
            firestoreError = null;
        }

        // If Firestore threw an error and no cache or fallback is available, show error
        if (firestoreError) {
            list.innerHTML = `
                <div class="flex flex-col items-center justify-center py-12 text-slate-400 gap-3">
                    <span class="material-symbols-outlined text-4xl text-red-400">cloud_off</span>
                    <p class="text-sm font-bold text-red-500">Could not load standings</p>
                    <p class="text-xs text-slate-400 text-center px-4">Firestore error: ${firestoreError}</p>
                    <button onclick="renderLeaderboard()" class="mt-2 text-xs font-bold text-primary underline">Retry</button>
                </div>
            `;
            return;
        }

        let allUsers = [...baseUsers, currentUserData];

        // Sort by points descending
        allUsers.sort((a, b) => b.points - a.points);

        // Update current user's global rank
        const myRankIndex = allUsers.findIndex(u => u.isCurrentUser);
        if (myRankIndex !== -1) {
            const myRank = myRankIndex + 1;
            localStorage.setItem('enggtv_user_rank', String(myRank));
            const settingsRankDisplay = document.getElementById('settings-rank-display');
            if (settingsRankDisplay) {
                settingsRankDisplay.textContent = `Rank #${myRank}`;
            }
        }

        // Take top 500
        const top500 = allUsers.slice(0, 500);

        const isAdmin = state.user.username && state.user.username.toLowerCase() === 'admin';

        list.innerHTML = top500.map((user, index) => {
            const rank = index + 1;
            let rankBadge = '';
            if (rank === 1) rankBadge = 'bg-amber-400 text-white';
            else if (rank === 2) rankBadge = 'bg-slate-300 text-slate-700';
            else if (rank === 3) rankBadge = 'bg-amber-600/60 text-white';
            else rankBadge = 'bg-slate-100 dark:bg-slate-800 text-slate-400';

            const trendIcon = user.trend === 'up' ? 'trending_up' : (user.trend === 'down' ? 'trending_down' : 'remove');
            const trendColor = user.trend === 'up' ? 'text-green-500' : (user.trend === 'down' ? 'text-red-500' : 'text-slate-400');

            let displayName = user.username;
            // Always strip email domain for privacy — show only the part before @
            if (displayName.includes('@')) {
                displayName = displayName.split('@')[0];
            }
            // Handle "You (user@email.com)" format
            if (displayName.startsWith('You (') && displayName.endsWith(')')) {
                const inner = displayName.slice(5, -1);
                if (inner.includes('@')) {
                    displayName = `You (${inner.split('@')[0]})`;
                }
            }


            const preset = AVATAR_PRESETS.find(p => p.id === user.avatar);
            let avatarHTML = '';
            if (user.profilePic) {
                avatarHTML = `<img src="${user.profilePic}" class="w-full h-full object-cover" alt="${displayName}">`;
            } else if (preset) {
                avatarHTML = `
                    <div class="avatar-emoji-display" style="background:${preset.gradient}; font-size: 20px;">
                        ${preset.emoji}
                    </div>`;
            } else {
                const avatarUrl = user.avatar || 'https://lh3.googleusercontent.com/aida-public/AB6AXuCe2S82u2sZJ3xmW3cB9zBfpog-Qu3ypJ-ZTjq6ymCTfI96k-XIcFqQH3_f-tnsCfhMQ8xlR31x9mShYD9i8-wV6691uWOysJOwRmYJOT1Ri-FqPpcoLhpq1mI6oavBfjrHajem7t3UOUFVx768eyERSx9s7OsNOezurrmnjosEF6xlDNMD4mV6KEGawwDBhd8IsqV63tn97lLQ5B0aCocCRUAL3iKJJLR_byQT4Dg_BIwq5vtnwpwp3QJNAE0FMVnXpM1IfkQKccq4';
                avatarHTML = `<img src="${avatarUrl}" class="w-full h-full object-cover" alt="${displayName}">`;
            }

            return `
                <div class="flex items-center gap-4 p-5 ${user.isCurrentUser ? 'bg-primary/5 dark:bg-primary/10 border-l-4 border-primary' : ''}">
                    <div class="flex flex-col items-center shrink-0 w-8">
                        <div class="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${rankBadge}">
                            ${rank}
                        </div>
                        <span class="material-symbols-outlined text-[14px] ${trendColor} mt-1">${trendIcon}</span>
                    </div>
                    <div class="w-10 h-10 rounded-xl overflow-hidden shrink-0 border border-slate-100 dark:border-slate-800 relative">
                        ${avatarHTML}
                        ${user.streak > 5 ? '<div class="absolute bottom-0 right-0 bg-orange-500 text-white rounded-full p-0.5"><span class="material-symbols-outlined text-[10px] block">local_fire_department</span></div>' : ''}
                    </div>
                    <div class="flex-1">
                        <h4 class="font-bold text-sm ${user.isCurrentUser ? 'text-primary' : 'text-slate-800 dark:text-slate-100'} flex items-center gap-1">
                            ${displayName} 
                            ${user.isCurrentUser ? '<span class="text-[8px] bg-primary text-white px-1 py-0.5 rounded uppercase font-black">Me</span>' : ''}
                            ${user.streak > 10 ? '<span class="material-symbols-outlined text-orange-500 text-sm animate-pulse">local_fire_department</span>' : ''}
                        </h4>
                        <div class="flex items-center gap-1.5 mt-0.5">
                            <span class="material-symbols-outlined text-[12px] text-slate-400">public</span>
                            <p class="text-[10px] text-slate-500 dark:text-slate-400 font-medium uppercase tracking-tighter">${user.country}</p>
                            <span class="w-1 h-1 rounded-full bg-slate-300"></span>
                            <p class="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-tighter font-bold">${user.discipline}</p>
                        </div>
                    </div>
                    <div class="text-right">
                        <p class="font-black text-slate-800 dark:text-slate-100">${user.points}</p>
                        <p class="text-[9px] text-slate-400 font-bold uppercase tracking-widest">Points</p>
                    </div>
                </div>
            `;
        }).join('');
    }

    // Expose functions to global scope for inline handlers
    window.startMockExam = startMockExam;
    window.startQuiz = startQuiz;
    window.openMockPreview = openMockPreview;
    window.closeMockPreview = closeMockPreview;
    window.confirmStartMock = confirmStartMock;

    // AVATAR_PRESETS is defined above renderLeaderboard() to ensure it is in scope when the leaderboard renders.

    let pendingAvatarId = localStorage.getItem('enggtv_avatar') || null;

    function applyAvatar() {
        const savedId = localStorage.getItem('enggtv_avatar');
        const customPic = localStorage.getItem('enggtv_profile_pic');
        const preset = AVATAR_PRESETS.find(a => a.id === savedId);

        const headerContainer   = document.getElementById('header-avatar-container');
        const settingsContainer = document.getElementById('settings-avatar-container');

        [headerContainer, settingsContainer].forEach((container, i) => {
            if (!container) return;
            
            const isSettings = i > 0;
            const clickAttrs = isSettings ? 'cursor-pointer hover:scale-105 transition-transform duration-300" onclick="window.showPhotoLightbox(this.src)"' : '"';

            if (customPic && !savedId) {
                container.innerHTML = `<img class="w-full h-full object-cover ${clickAttrs} src="${customPic}" />`;
            } else if (preset) {
                const size = i === 0 ? '22px' : (i === 1 ? '36px' : '48px');
                container.innerHTML = `
                    <div class="avatar-emoji-display"
                         style="background:${preset.gradient}; font-size:${size};">
                        ${preset.emoji}
                    </div>`;
            } else {
                // Restore original imgs if no avatar chosen
                if (i === 0) {
                    container.innerHTML = `<img id="header-avatar-img" class="w-full h-full object-cover ${clickAttrs}
                        src="https://lh3.googleusercontent.com/aida-public/AB6AXuCe2S82u2sZJ3xmW3cB9zBfpog-Qu3ypJ-ZTjq6ymCTfI96k-XIcFqQH3_f-tnsCfhMQ8xlR31x9mShYD9i8-wV6691uWOysJOwRmYJOT1Ri-FqPpcoLhpq1mI6oavBfjrHajem7t3UOUFVx768eyERSx9s7OsNOezurrmnjosEF6xlDNMD4mV6KEGawwDBhd8IsqV63tn97lLQ5B0aCocCRUAL3iKJJLR_byQT4Dg_BIwq5vtnwpwp3QJNAE0FMVnXpM1IfkQKccq4" />`;
                } else {
                    container.innerHTML = `<img class="w-full h-full object-cover ${clickAttrs} alt="Profile"
                        src="https://lh3.googleusercontent.com/aida-public/AB6AXuB5KvXfnOr12k5SzP6fbV0MWcvNYjQppUc89dWdHwtt0LrMrxWc1UtbF12daBvTIvDM4-Pbiso8pORGGDZgEp95bsmWYDbPdggsVh89FcxWsuzHhPxhY9KM5FxwbYYVVJlRdHw1eVngYCCJYLEwkE1OZnwygR0y-za4B_I1aACLrZJ5_SsP0Uundq_5ePMlIxpXJi2YoSsNZnCF4Mp0shocQ1xiC60lxWTjsK-CY3Md962fc6vAc6Csv8KEhV8gBTOGs4jAoTC5mKjN" />`;
                }
            }
        });
    }

    // Photo Lightbox modal functions
    window.showPhotoLightbox = function(src) {
        const modal = document.getElementById('photo-lightbox-modal');
        const img = document.getElementById('photo-lightbox-img');
        const card = document.getElementById('photo-lightbox-card');
        if (!modal || !img) return;

        img.src = src;
        modal.classList.remove('hidden');
        // Force reflow
        modal.offsetHeight;
        modal.classList.remove('opacity-0');
        modal.classList.add('opacity-100');
        if (card) {
            card.classList.remove('scale-95');
            card.classList.add('scale-100');
        }
    };

    window.hidePhotoLightbox = function() {
        const modal = document.getElementById('photo-lightbox-modal');
        const card = document.getElementById('photo-lightbox-card');
        if (!modal) return;

        modal.classList.remove('opacity-100');
        modal.classList.add('opacity-0');
        if (card) {
            card.classList.remove('scale-100');
            card.classList.add('scale-95');
        }
        setTimeout(() => {
            modal.classList.add('hidden');
        }, 300);
    };

    function renderAvatarGrid() {
        const grid = document.getElementById('avatar-options-grid');
        if (!grid) return;
        grid.innerHTML = AVATAR_PRESETS.map(a => `
            <div class="avatar-option ${pendingAvatarId === a.id ? 'selected-avatar' : ''}"
                 data-avatar-id="${a.id}"
                 style="background: ${a.gradient};"
                 onclick="window._selectAvatar('${a.id}')">
                ${a.emoji}
            </div>
        `).join('');
    }

    window._selectAvatar = function(id) {
        pendingAvatarId = id;
        document.querySelectorAll('.avatar-option').forEach(el => {
            el.classList.toggle('selected-avatar', el.dataset.avatarId === id);
        });
    };

    const avatarModal      = document.getElementById('avatar-picker-modal');
    const openAvatarBtn    = document.getElementById('btn-open-avatar-picker');
    const closeAvatarBtn   = document.getElementById('close-avatar-picker');
    const saveAvatarBtn    = document.getElementById('btn-save-avatar');
    const removeAvatarBtn  = document.getElementById('btn-remove-avatar');

    const customAvatarUpload = document.getElementById('custom-avatar-upload');

    if (customAvatarUpload) {
        customAvatarUpload.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;

            if (file.size > 15 * 1024 * 1024) {
                window.showToast("File too large", "Please select an image under 15MB.", "error");
                return;
            }

            const reader = new FileReader();
            reader.onload = (event) => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    const MAX_SIZE = 256;
                    const size = Math.min(img.width, img.height);
                    const startX = (img.width - size) / 2;
                    const startY = (img.height - size) / 2;

                    canvas.width = MAX_SIZE;
                    canvas.height = MAX_SIZE;
                    const ctx = canvas.getContext('2d');
                    
                    ctx.drawImage(img, startX, startY, size, size, 0, 0, MAX_SIZE, MAX_SIZE);
                    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);

                    localStorage.setItem('enggtv_profile_pic', dataUrl);
                    localStorage.removeItem('enggtv_avatar'); // Clear preset flag
                    
                    applyAvatar();
                    if(typeof syncToFirebase === 'function') 
                    window.showToast("Success", "Custom avatar uploaded!", "check_circle");
                    if (avatarModal) avatarModal.classList.remove('open');
                };
                img.src = event.target.result;
            };
            reader.readAsDataURL(file);
        });
    }

    if (openAvatarBtn) {
        openAvatarBtn.addEventListener('click', () => {
            pendingAvatarId = localStorage.getItem('enggtv_avatar') || null;
            renderAvatarGrid();
            avatarModal.classList.add('open');
        });
    }
    if (closeAvatarBtn)  closeAvatarBtn.addEventListener('click',  () => avatarModal.classList.remove('open'));
    if (avatarModal)     avatarModal.addEventListener('click', e => { if (e.target === avatarModal) avatarModal.classList.remove('open'); });

    if (saveAvatarBtn) {
        saveAvatarBtn.addEventListener('click', () => {
            if (pendingAvatarId) {
                localStorage.setItem('enggtv_avatar', pendingAvatarId);
                localStorage.removeItem('enggtv_profile_pic');
            } else {
                localStorage.removeItem('enggtv_avatar');
            }
            applyAvatar();
             // Sync avatar change to cloud
            avatarModal.classList.remove('open');
        });
    }
    if (removeAvatarBtn) {
        removeAvatarBtn.addEventListener('click', () => {
            pendingAvatarId = null;
            localStorage.removeItem('enggtv_avatar');
            localStorage.removeItem('enggtv_profile_pic');
            applyAvatar();
             // Sync avatar removal to cloud
            avatarModal.classList.remove('open');
        });
    }



    function triggerConfetti() {
        if (typeof confetti === 'function') {
            const duration = 3 * 1000;
            const end = Date.now() + duration;

            (function frame() {
                confetti({
                    particleCount: 4,
                    angle: 60,
                    spread: 55,
                    origin: { x: 0 },
                    colors: ['#FF006E', '#FDA60A', '#720026']
                });
                confetti({
                    particleCount: 4,
                    angle: 120,
                    spread: 55,
                    origin: { x: 1 },
                    colors: ['#FF006E', '#FDA60A', '#720026']
                });

                if (Date.now() < end) {
                    requestAnimationFrame(frame);
                }
            }());
        }
    }

    // Apply saved avatar immediately on load
    applyAvatar();




    // ===== OFFLINE SYNC PROGRESS UI BANNER =====
    function getOrCreateOfflineSyncBanner() {
        let banner = document.getElementById('offline-sync-progress-banner');
        if (banner) return banner;

        banner = document.createElement('div');
        banner.id = 'offline-sync-progress-banner';
        banner.className = 'fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-[99999] w-[calc(100vw-2.5rem)] sm:w-96 bg-slate-900/95 dark:bg-[#1C120A]/95 text-slate-100 rounded-2xl shadow-2xl border border-amber-500/30 backdrop-blur-xl p-4 transition-all duration-300 transform translate-y-24 opacity-0 pointer-events-none';
        banner.innerHTML = `
            <div class="flex items-center justify-between gap-3 mb-2">
                <div class="flex items-center gap-2.5 min-w-0">
                    <span id="sync-banner-icon" class="material-symbols-outlined text-amber-400 animate-spin text-xl shrink-0">sync</span>
                    <div class="min-w-0">
                        <h4 id="sync-banner-title" class="text-xs font-bold uppercase tracking-wider text-amber-200 truncate">Caching Offline Assets</h4>
                        <p id="sync-banner-sub" class="text-[11px] text-slate-400 truncate">Preparing download queue...</p>
                    </div>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                    <span id="sync-banner-percent" class="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">0%</span>
                    <button id="sync-banner-close-btn" class="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800/80 transition-colors cursor-pointer" title="Dismiss banner">
                        <span class="material-symbols-outlined text-base">close</span>
                    </button>
                </div>
            </div>
            <!-- Progress Bar Track -->
            <div class="w-full h-2 bg-slate-800 rounded-full overflow-hidden my-2 border border-slate-700/50">
                <div id="sync-banner-progress-fill" class="h-full bg-gradient-to-r from-amber-500 via-amber-400 to-emerald-400 rounded-full transition-all duration-200" style="width: 0%;"></div>
            </div>
            <!-- Progress Details -->
            <div class="flex justify-between items-center text-[10px] text-slate-400 mt-1 font-mono">
                <span id="sync-banner-count">0 / 0 cached</span>
                <span id="sync-banner-file" class="truncate max-w-[170px] text-slate-500 text-right">Connecting...</span>
            </div>
        `;

        document.body.appendChild(banner);

        const closeBtn = banner.querySelector('#sync-banner-close-btn');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                banner.classList.add('translate-y-24', 'opacity-0', 'pointer-events-none');
            });
        }

        return banner;
    }

    function showOfflineSyncBanner(disciplineName) {
        const banner = getOrCreateOfflineSyncBanner();
        banner.classList.remove('translate-y-24', 'opacity-0', 'pointer-events-none');
        banner.classList.add('translate-y-0', 'opacity-100');

        const icon = document.getElementById('sync-banner-icon');
        const title = document.getElementById('sync-banner-title');
        const sub = document.getElementById('sync-banner-sub');
        const bar = document.getElementById('sync-banner-progress-fill');
        const percent = document.getElementById('sync-banner-percent');
        const count = document.getElementById('sync-banner-count');
        const file = document.getElementById('sync-banner-file');

        if (icon) {
            icon.className = 'material-symbols-outlined text-amber-400 animate-spin text-xl shrink-0';
            icon.textContent = 'sync';
        }
        if (title) title.textContent = disciplineName ? ('Caching ' + disciplineName + ' FE') : 'Caching Offline Assets';
        if (sub) sub.textContent = 'Preparing filtered question bank & diagrams...';
        if (bar) {
            bar.style.width = '0%';
            bar.className = 'h-full bg-gradient-to-r from-amber-500 via-amber-400 to-emerald-400 rounded-full transition-all duration-200';
        }
        if (percent) {
            percent.textContent = '0%';
            percent.className = 'text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30';
        }
        if (count) count.textContent = '0 / 0 cached';
        if (file) file.textContent = 'Starting...';
    }

    // Attach global listeners for progress & completion
    window.addEventListener('offline-sync-progress', (e) => {
        const data = e.detail;
        if (!data) return;

        const banner = getOrCreateOfflineSyncBanner();
        banner.classList.remove('translate-y-24', 'opacity-0', 'pointer-events-none');
        banner.classList.add('translate-y-0', 'opacity-100');

        const bar = document.getElementById('sync-banner-progress-fill');
        const percent = document.getElementById('sync-banner-percent');
        const count = document.getElementById('sync-banner-count');
        const file = document.getElementById('sync-banner-file');
        const sub = document.getElementById('sync-banner-sub');

        const pct = Math.min(100, Math.max(0, data.percent || 0));
        if (bar) bar.style.width = pct + '%';
        if (percent) percent.textContent = pct + '%';
        if (count) count.textContent = data.completed + ' / ' + data.total + ' cached';
        if (sub) sub.textContent = 'Downloading ' + data.completed + ' of ' + data.total + ' items...';

        if (file && data.currentUrl) {
            const cleanName = data.currentUrl.split('/').pop() || data.currentUrl;
            file.textContent = cleanName;
        }
    });

    window.addEventListener('offline-sync-complete', (e) => {
        const data = e.detail || {};
        const banner = getOrCreateOfflineSyncBanner();

        const icon = document.getElementById('sync-banner-icon');
        const title = document.getElementById('sync-banner-title');
        const sub = document.getElementById('sync-banner-sub');
        const bar = document.getElementById('sync-banner-progress-fill');
        const percent = document.getElementById('sync-banner-percent');
        const file = document.getElementById('sync-banner-file');

        if (icon) {
            icon.className = 'material-symbols-outlined text-emerald-400 text-xl shrink-0';
            icon.textContent = 'check_circle';
        }
        if (title) title.textContent = (data.discipline ? data.discipline + ' FE ' : '') + 'Offline Ready!';
        if (sub) sub.textContent = 'Package saved to device cache for offline study';
        if (bar) {
            bar.style.width = '100%';
            bar.className = 'h-full bg-emerald-400 rounded-full transition-all duration-300';
        }
        if (percent) {
            percent.textContent = '100%';
            percent.className = 'text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
        }
        if (file) file.textContent = 'Ready offline ✅';

        // Auto-dismiss banner after 4.5 seconds
        setTimeout(() => {
            if (banner && !window.isOfflineSyncing) {
                banner.classList.add('translate-y-24', 'opacity-0', 'pointer-events-none');
            }
        }, 4500);
    });

    // Offline Sync State
    window.isOfflineSyncing = false;
    window.offlineSyncProgress = { completed: 0, total: 0, percent: 0, currentUrl: '', discipline: '' };

    // Offline Sync Trigger - Discipline-Specific Caching
    window.triggerOfflineSync = async function() {
        if (window.isOfflineSyncing) {
            window.showToast("Sync In Progress", "Offline assets are currently downloading. Please wait...", "sync");
            return;
        }

        if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) {
            window.showToast("Cannot Sync", "Service Worker is not active yet. Please reload the page first.", "error");
            return;
        }

        // Identify active discipline (e.g. Mechanical, Civil, Electrical, etc.)
        const activeDiscipline = localStorage.getItem('enggtv_discipline') || window.currentDiscipline || 'Mechanical';
        const discKey = window.normalizeDiscipline ? window.normalizeDiscipline(activeDiscipline) : (String(activeDiscipline).toLowerCase().includes('mech') ? 'mechanical' : 'other');

        window.isOfflineSyncing = true;
        window.offlineSyncProgress = { completed: 0, total: 0, percent: 0, currentUrl: '', discipline: activeDiscipline };

        showOfflineSyncBanner(activeDiscipline);

        const syncBtn = document.getElementById('btn-offline-sync');
        const originalBtnHtml = syncBtn ? syncBtn.innerHTML : '';
        if (syncBtn) {
            syncBtn.disabled = true;
            syncBtn.classList.add('opacity-80', 'cursor-not-allowed');
            syncBtn.innerHTML = '<span class="material-symbols-outlined text-[18px] text-[#F59E0B] animate-spin">sync</span> <span id="offline-sync-btn-text">Preparing ' + activeDiscipline + '...</span>';
        }

        window.showToast("Syncing " + activeDiscipline + " FE", "Gathering question banks and diagrams...", "cloud_download");

        // Ensure questions for the active discipline are loaded into memory first
        if (window.loadDisciplineQuestions) {
            try {
                await window.loadDisciplineQuestions(activeDiscipline);
            } catch (err) {
                console.warn("Could not pre-load discipline questions script:", err);
            }
        }

        // Collect local images strictly for the active discipline questions
        const imageUrls = [];
        try {
            if (typeof QUESTIONS !== 'undefined') {
                Object.values(QUESTIONS).flat().forEach(q => {
                    if (q.local_question_image) imageUrls.push('./' + q.local_question_image.replace(/^\.?\//, ''));
                    if (q.local_solution_image) imageUrls.push('./' + q.local_solution_image.replace(/^\.?\//, ''));
                });
            }
            if (typeof ADVANCED_QUESTIONS !== 'undefined') {
                Object.values(ADVANCED_QUESTIONS).flat().forEach(q => {
                    if (q.local_question_image) imageUrls.push('./' + q.local_question_image.replace(/^\.?\//, ''));
                    if (q.local_solution_image) imageUrls.push('./' + q.local_solution_image.replace(/^\.?\//, ''));
                });
            }
            if (typeof EXAM_QUESTIONS !== 'undefined') {
                Object.values(EXAM_QUESTIONS).flat().forEach(q => {
                    if (q.local_question_image) imageUrls.push('./' + q.local_question_image.replace(/^\.?\//, ''));
                    if (q.local_solution_image) imageUrls.push('./' + q.local_solution_image.replace(/^\.?\//, ''));
                });
            }
        } catch (e) {
            console.error("Could not collect discipline local images", e);
        }

        // Core App Shell + Active Discipline Question Bank + Active Discipline Notes
        const coreAppShell = [
            './',
            './index.html',
            './app.js',
            './style.css',
            './manifest.json',
            './questions_common.js',
            './js/questions-loader.js',
            './js/data-manager.js',
            './js/dashboard-tabs.js',
            './js/fe-theorems-data.js',
            './js/fe-flashcards.js',
            './js/daily-motivation.js',
            './js/featured-video.js',
            './js/zen-study.js',
            './js/achievements.js',
            './js/onboarding.js',
            './js/global-search.js',
            './js/particles.js',
            './js/scratchpad.js'
        ];

        const disciplineSpecificFiles = [
            './questions_' + discKey + '.js',
            './notes_data/notes_' + discKey + '.js'
        ];

        // Deduplicate all asset URLs
        const allTargetUrls = Array.from(new Set([
            ...coreAppShell,
            ...disciplineSpecificFiles,
            ...imageUrls
        ].filter(Boolean)));

        const messageChannel = new MessageChannel();

        messageChannel.port1.onmessage = (event) => {
            const data = event.data;
            if (!data) return;

            if (data.type === 'CACHE_PROGRESS') {
                window.offlineSyncProgress = {
                    completed: data.completed,
                    total: data.total,
                    percent: data.percent,
                    currentUrl: data.currentUrl,
                    discipline: activeDiscipline
                };

                const btnText = document.getElementById('offline-sync-btn-text');
                if (btnText) {
                    btnText.textContent = 'Syncing ' + data.percent + '%';
                }

                window.dispatchEvent(new CustomEvent('offline-sync-progress', { detail: { ...data, discipline: activeDiscipline } }));
            } else if (data.type === 'CACHE_COMPLETE' || data.success) {
                window.isOfflineSyncing = false;
                if (syncBtn) {
                    syncBtn.disabled = false;
                    syncBtn.classList.remove('opacity-80', 'cursor-not-allowed');
                    syncBtn.innerHTML = '<span class="material-symbols-outlined text-[18px] text-emerald-400">cloud_done</span> ' + activeDiscipline + ' Offline Ready';
                    setTimeout(() => {
                        if (syncBtn && !window.isOfflineSyncing) {
                            syncBtn.innerHTML = originalBtnHtml;
                        }
                    }, 4000);
                }

                window.showToast("Offline Ready", 'Successfully cached ' + activeDiscipline + ' FE (' + (data.completed || allTargetUrls.length) + ' assets) for offline study.', "cloud_done");
                window.dispatchEvent(new CustomEvent('offline-sync-complete', { detail: { ...data, discipline: activeDiscipline } }));
            }
        };

        navigator.serviceWorker.controller.postMessage({
            type: 'CACHE_ASSETS',
            urls: allTargetUrls
        }, [messageChannel.port2]);
    };
    // ===== ON-DEMAND OFFLINE VIDEO CACHING =====
    window.isVideoCachedOffline = async function(videoUrl) {
        if (!videoUrl || !('caches' in window)) return false;
        try {
            const cleanUrl = videoUrl.split('?')[0];
            const cache = await caches.open('engg-prep-offline-videos');
            const match = (await cache.match(cleanUrl)) || (await cache.match(videoUrl));
            return Boolean(match);
        } catch (e) {
            return false;
        }
    };

    window.toggleCacheVideoOffline = async function(videoUrl, videoTitle) {
        if (!videoUrl) return false;
        if (!('caches' in window)) {
            window.showToast("Offline Video", "Cache storage not supported in this browser.", "error");
            return false;
        }

        const cleanUrl = videoUrl.split('?')[0];
        const cache = await caches.open('engg-prep-offline-videos');
        const isCached = await window.isVideoCachedOffline(cleanUrl);

        if (isCached) {
            await cache.delete(cleanUrl);
            await cache.delete(videoUrl);
            window.showToast("Video Removed", (videoTitle || 'Video') + ' removed from offline cache.', "delete");
            window.dispatchEvent(new CustomEvent('offline-video-updated', { detail: { videoUrl: cleanUrl, isCached: false } }));
            return false;
        } else {
            window.showToast("Saving Video Offline", 'Downloading ' + (videoTitle || 'video') + ' (~2.5 MB)...', "download");
            try {
                const response = await fetch(cleanUrl);
                if (!response.ok && response.status !== 0) throw new Error("HTTP " + response.status);
                await cache.put(cleanUrl, response);
                window.showToast("Video Ready Offline! 🎬", (videoTitle || 'Video') + ' saved for offline viewing.', "offline_pin");
                window.dispatchEvent(new CustomEvent('offline-video-updated', { detail: { videoUrl: cleanUrl, isCached: true } }));
                return true;
            } catch (err) {
                console.error("Failed to cache video:", err);
                window.showToast("Download Failed", "Could not cache video. Check internet connection.", "error");
                return false;
            }
        }
    };

    // ===== NATIVE SHARE API =====
    window.shareApp = async function() {
        const shareData = {
            title: 'Engg.tv - Engineering Exam Prep',
            text: 'I\'m using Engg.tv to study for my FE Exam! It has thousands of practice questions, step-by-step solutions, and it\'s completely free. Check it out:',
            url: 'https://pacificocean11.github.io/Engg-Prep'
        };

        try {
            if (navigator.share) {
                await navigator.share(shareData);
                showToast('Shared successfully!', 'Thanks for spreading the word.', 'celebration');
            } else {
                // Fallback: Copy to clipboard
                await navigator.clipboard.writeText(`${shareData.text} ${shareData.url}`);
                showToast('Link copied!', 'Share it with your classmates.', 'content_copy');
            }
        } catch (err) {
            console.error('Error sharing:', err);
        }
    };

// Extracted to js/global-search.js


// Extracted to js/onboarding.js


// Extracted to js/achievements.js

// ===== NAME EDITOR LOGIC =====
    const inputChangeName = document.getElementById('input-change-name');
    const btnSaveName = document.getElementById('btn-save-name');
    const settingsNameDisplay = document.getElementById('settings-name-display');
    const accountInfoName = document.getElementById('account-info-name');

    function updateNameDisplay(newName) {
        newName = newName || 'Alex Riviera';
        state.userName = newName; // for share modal
        if (settingsNameDisplay) settingsNameDisplay.textContent = newName;
        if (accountInfoName) accountInfoName.textContent = newName;
        if (inputChangeName) inputChangeName.value = newName;
    }

    const storedNameKey = `enggtv_display_name_${state.user && state.user.username ? state.user.username : 'default'}`;
    const initialName = localStorage.getItem(storedNameKey) || (state.user && state.user.username && state.user.username !== 'demo' ? state.user.username : (state.user && state.user.name ? state.user.name : 'Alex Riviera'));
    updateNameDisplay(initialName);

    if (btnSaveName && inputChangeName) {
        btnSaveName.addEventListener('click', () => {
            const newName = inputChangeName.value.trim();
            if (newName) {
                localStorage.setItem(storedNameKey, newName);
                updateNameDisplay(newName);
                window.showToast("Name Updated", "Your display name has been successfully changed.", "person");
            } else {
                window.showToast("Invalid Name", "Please enter a valid name.", "error");
            }
        });
    }


    // Run Init
    init();

    if (window.currentDisciplinePromise) {
        window.currentDisciplinePromise.then(() => {
            if (typeof renderSubjects === 'function') renderSubjects();
            if (typeof updateDashboardStats === 'function') updateDashboardStats();
        });
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startApp);
} else {
    startApp();
}

// =========================================================================
// ENGG.tv DASHBOARD ENGINES (Tabs, Calendar, Motivation, Alumni, Video, Peer Ticker, Zen Mode)
// Bundled into app.js to guarantee live-site compatibility
// =========================================================================

// --- BEGIN js/dashboard-tabs.js ---
/**
 * ENGG.tv - Dashboard Segmented Sub-Navigation Module
 * Divides the Home view into 4 focused panes:
 * 1. Overview (Launchpad, Mentoring, Readiness, Quests)
 * 2. Analytics (Diagnostic Performance Report)
 * 3. History (Study Calendar, Recent Activity)
 * 4. Alumni & Theory (Engg.tv Alumni Spotlight, Daily Mindset Quotes, FE Theorems)
 */

(function() {
    const TABS = ['overview', 'analytics', 'history'];
    let currentTab = 'overview';

    function switchDashboardTab(tabId, persist = true) {
        const pOverview = document.getElementById('dash-pane-overview');
        const pHistory = document.getElementById('dash-pane-history');
        if (pOverview) { pOverview.classList.remove('hidden'); pOverview.style.display = 'grid'; }
        if (pHistory) { pHistory.classList.remove('hidden'); pHistory.style.display = 'grid'; }
        if (typeof renderRecentActivity === 'function') renderRecentActivity();
    }

    window.switchDashboardTab = switchDashboardTab;
    function init() {
        switchDashboardTab('overview', false);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        setTimeout(init, 50);
    }
})();

// --- END js/dashboard-tabs.js ---



// --- BEGIN js/featured-video.js ---
/**
 * ENGG.tv - Featured Engineering Mechanism & Video Showcase Module
 * Displays interactive 3D CAD/kinematic mechanism demonstrations.
 * Configured as a modular developer placeholder that can easily be swapped
 * with custom video content anytime.
 */

(function() {
    'use strict';

    // Global Configuration Object - High-yield FE Exam explainer
    window.ENGGTV_FEATURED_VIDEO = {
        id: 'transformers-fe-explainer',
        title: 'FE Exam Core: Electrical Transformers Masterclass',
        subtitle: 'Ideal Relations, Dot Convention & Impedance Reflection',
        badge: 'FE Exam Core • Electrical & General',
        srcMp4: 'assets/videos/placeholder_video.mp4',
        srcWebm: 'assets/videos/transformers_fe_explainer.webm',
        poster: 'assets/videos/transformers_poster.jpg',
        attribution: {
            creator: 'EnggPrep NCEES FE Review',
            license: 'NCEES Exam Prep Curriculum (Educational)',
            source: 'EnggPrep Studio'
        },
        description: 'Comprehensive high-yield walkthrough of single-phase ideal and real transformers for the FE Exam. Covers turns ratio a = N1/N2, dot convention polarity, impedance reflection (Zin = a² ZL), core vs copper losses, condition for maximum efficiency, and worked numerical FE problems.',
        keyTakeaways: [
            { icon: 'bolt', text: 'Turns Ratio: a = N₁/N₂ = V₁/V₂ = I₂/I₁. Voltages transform directly; currents inversely. Apparent power is conserved: S₁ = S₂.' },
            { icon: 'alt_route', text: 'Dot Convention: If currents both enter (or both leave) dotted terminals, use +a. If one enters and one leaves, insert a negative sign: V₁/V₂ = -a.' },
            { icon: 'memory', text: 'Impedance Reflection: Secondary impedance reflected to primary scales by a²: Zin = a² · ZL. Always square the turns ratio!' },
            { icon: 'offline_bolt', text: 'Losses & Max Efficiency: Copper losses Pcu ∝ I²; Core losses Pcore ≈ const. Maximum efficiency occurs when Pcu = Pcore.' }
        ],
        developerNote: 'Active FE Video: assets/videos/transformers_fe_explainer.webm (HD 720p Explainer Video)'
    };

    let videoEl = null;
    let playBtn = null;
    let isPlaying = false;

    function initVideoShowcase() {
        const container = document.getElementById('featured-mechanism-video-card');
        if (!container) return;

        videoEl = document.getElementById('mechanism-video-player');
        playBtn = document.getElementById('btn-mechanism-play-toggle');

        if (!videoEl) return;

        // Ensure proper attributes
        videoEl.playsInline = true;
        videoEl.loop = true;
        videoEl.muted = true; // Required for reliable autoplay compliance

        // Update UI when video state changes
        videoEl.addEventListener('play', () => {
            isPlaying = true;
            updatePlayButtonUI(true);
        });

        videoEl.addEventListener('pause', () => {
            isPlaying = false;
            updatePlayButtonUI(false);
        });

        if (playBtn) {
            playBtn.onclick = togglePlay;
        }

        // Click directly on video or overlay to toggle play/pause
        const videoWrapper = document.getElementById('mechanism-video-wrapper');
        if (videoWrapper) {
            videoWrapper.onclick = (e) => {
                // If clicked on controls buttons, ignore
                if (e.target.closest('button') && e.target.closest('button') !== playBtn) return;
                togglePlay();
            };
        }

        // Setup sound toggle button
        const soundBtn = document.getElementById('btn-mechanism-sound-toggle');
        if (soundBtn) {
            soundBtn.onclick = (e) => {
                e.stopPropagation();
                if (!videoEl) return;
                videoEl.muted = !videoEl.muted;
                const icon = soundBtn.querySelector('.material-symbols-outlined');
                if (icon) {
                    icon.textContent = videoEl.muted ? 'volume_off' : 'volume_up';
                }
            };
        }

        // Setup fullscreen button
        const fsBtn = document.getElementById('btn-mechanism-fullscreen');
        if (fsBtn) {
            fsBtn.onclick = (e) => {
                e.stopPropagation();
                if (!videoEl) return;
                if (videoEl.requestFullscreen) {
                    videoEl.requestFullscreen();
                } else if (videoEl.webkitRequestFullscreen) {
                    videoEl.webkitRequestFullscreen();
                }
            };
        }

        // Setup developer copy button
        const copyBtn = document.getElementById('btn-copy-video-path');
        if (copyBtn) {
            copyBtn.onclick = (e) => {
                e.stopPropagation();
                const pathText = 'assets/videos/transformers_fe_explainer.webm';
                const originalHtml = copyBtn.innerHTML;
                const setSuccess = () => {
                    copyBtn.innerHTML = '<span class="material-symbols-outlined text-[12px] text-emerald-400">check</span><span class="text-emerald-400">Copied!</span>';
                    setTimeout(() => {
                        copyBtn.innerHTML = originalHtml;
                    }, 2000);
                };
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(pathText).then(setSuccess).catch(setSuccess);
                } else {
                    setSuccess();
                }
            };
        }
    }

    function togglePlay() {
        if (!videoEl) return;
        if (videoEl.paused) {
            videoEl.play().catch(err => {
                console.warn('Playback error:', err);
            });
        } else {
            videoEl.pause();
        }
    }

    function updatePlayButtonUI(playing) {
        const overlay = document.getElementById('mechanism-play-overlay');
        const icon = playBtn ? playBtn.querySelector('.material-symbols-outlined') : null;

        if (overlay) {
            if (playing) {
                overlay.classList.add('opacity-0', 'pointer-events-none');
            } else {
                overlay.classList.remove('opacity-0', 'pointer-events-none');
            }
        }

        if (icon) {
            icon.textContent = playing ? 'pause' : 'play_arrow';
        }
    }

    // Expose helpers globally
    window.initFeaturedMechanismVideo = initVideoShowcase;
    window.toggleFeaturedMechanismPlay = togglePlay;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initVideoShowcase);
    } else {
        setTimeout(initVideoShowcase, 60);
    }
})();

// --- END js/featured-video.js ---

// --- BEGIN js/zen-study.js ---
/**
 * ENGG.tv - Simplistic Study Mode (Zen Focus Mode)
 * Distraction-free 2-tab micro-learning tool:
 * Tab 1: Single discipline FE Theorem/Formula with shuffle icon
 * Tab 2: Single discipline FE Practice Question with shuffle icon, hidden explanation, and +1 score integration
 */

(function() {
    'use strict';

    let currentDiscipline = 'Mechanical';
    let currentTheoremIndex = 0;
    let currentQuestion = null;
    let hasAnswered = false;
    let hasRevealedExplanation = false;
    let activeZenTab = 'theorem';

    // Map discipline names to standard keys
    function normalizeDiscipline(disc) {
        if (!disc) return 'Mechanical';
        if (disc === 'Civil Engineering') return 'Civil';
        if (disc === 'Electrical') return 'Electrical and Computer';
        if (disc === 'Other Disciplines' || disc === 'FE_Other Discipline' || disc.toLowerCase().includes('other')) return 'Other';
        return disc;
    }

    function getActiveDiscipline() {
        if (window.getActiveMotivationDiscipline) {
            return window.getActiveMotivationDiscipline();
        }
        const disc = localStorage.getItem('enggtv_discipline') || 
                     (window.state && window.state.user && window.state.user.discipline) || 
                     'Mechanical';
        return normalizeDiscipline(disc);
    }

    function getTheoremsList() {
        const disc = getActiveDiscipline();
        const theoremsMap = window.THEOREMS_BY_DISCIPLINE || {};
        if (theoremsMap[disc] && theoremsMap[disc].length > 0) {
            return theoremsMap[disc];
        }
        return theoremsMap['Mechanical'] || [];
    }

    function getAllDisciplineQuestions() {
        const disc = getActiveDiscipline();
        const source = window.getQuestionsSource ? window.getQuestionsSource() : (typeof QUESTIONS !== 'undefined' ? QUESTIONS : {});
        const allQuestions = [];

        // 1. Try to use window.state.subjects if populated
        let subjects = (window.state && window.state.subjects) || [];

        // 2. If state subjects are empty or don't match current discipline, retrieve from global arrays
        if (!subjects || subjects.length === 0) {
            if (disc === 'Mechanical' && typeof MECHANICAL_SUBJECTS !== 'undefined') subjects = MECHANICAL_SUBJECTS;
            else if (disc === 'Civil' && typeof CIVIL_SUBJECTS !== 'undefined') subjects = CIVIL_SUBJECTS;
            else if (disc === 'Chemical' && typeof CHEMICAL_SUBJECTS !== 'undefined') subjects = CHEMICAL_SUBJECTS;
            else if (disc === 'Industrial' && typeof INDUSTRIAL_SUBJECTS !== 'undefined') subjects = INDUSTRIAL_SUBJECTS;
            else if (disc === 'Environmental' && typeof ENVIRONMENTAL_SUBJECTS !== 'undefined') subjects = ENVIRONMENTAL_SUBJECTS;
            else if (disc === 'Electrical and Computer' && typeof ELECTRICAL_COMPUTER_SUBJECTS !== 'undefined') subjects = ELECTRICAL_COMPUTER_SUBJECTS;
            else if (typeof OTHER_SUBJECTS !== 'undefined') subjects = OTHER_SUBJECTS;
        }

        if (subjects && subjects.length > 0) {
            subjects.forEach(sub => {
                if (source[sub.id] && Array.isArray(source[sub.id])) {
                    source[sub.id].forEach(q => {
                        allQuestions.push({
                            ...q,
                            subjectId: sub.id,
                            subjectName: sub.name || sub.id
                        });
                    });
                }
            });
        }

        // Fallback: If still empty, collect all questions in source
        if (allQuestions.length === 0 && source) {
            Object.keys(source).forEach(key => {
                if (Array.isArray(source[key])) {
                    source[key].forEach(q => {
                        allQuestions.push({
                            ...q,
                            subjectId: key,
                            subjectName: key
                        });
                    });
                }
            });
        }

        return allQuestions;
    }

    // --- Tab 1: Theorem Logic ---
    function renderTheorem() {
        const theorems = getTheoremsList();
        if (!theorems || theorems.length === 0) return;

        if (currentTheoremIndex >= theorems.length) {
            currentTheoremIndex = 0;
        }

        const th = theorems[currentTheoremIndex];
        const titleEl = document.getElementById('zen-theorem-title');
        const formulaEl = document.getElementById('zen-theorem-formula');
        const descEl = document.getElementById('zen-theorem-desc');
        const tipEl = document.getElementById('zen-theorem-tip');
        const countEl = document.getElementById('zen-theorem-count');

        if (titleEl) titleEl.textContent = th.title;
        if (formulaEl) formulaEl.innerHTML = th.formula;
        if (descEl) descEl.textContent = th.description;
        if (tipEl) tipEl.textContent = th.examTip;
        if (countEl) countEl.textContent = `Formula ${currentTheoremIndex + 1} of ${theorems.length}`;

        // Typeset LaTeX equation
        const panel = document.getElementById('zen-theorem-panel');
        if (panel) {
            if (window.safeTypesetMath) {
                window.safeTypesetMath([panel]);
            } else if (window.MathJax && window.MathJax.typesetPromise) {
                window.MathJax.typesetPromise([panel]).catch(e => console.warn('MathJax zen render:', e));
            }
        }
    }

    function shuffleTheorem() {
        const theorems = getTheoremsList();
        if (theorems.length <= 1) return;

        let nextIndex = Math.floor(Math.random() * theorems.length);
        while (nextIndex === currentTheoremIndex && theorems.length > 1) {
            nextIndex = Math.floor(Math.random() * theorems.length);
        }
        currentTheoremIndex = nextIndex;

        // Visual feedback on shuffle button
        const shuffleBtn = document.getElementById('zen-shuffle-theorem-btn');
        if (shuffleBtn) {
            shuffleBtn.classList.add('rotate-180');
            setTimeout(() => shuffleBtn.classList.remove('rotate-180'), 300);
        }

        renderTheorem();
    }

    function nextTheorem() {
        const theorems = getTheoremsList();
        if (!theorems || theorems.length === 0) return;
        currentTheoremIndex = (currentTheoremIndex + 1) % theorems.length;
        renderTheorem();
    }

    function prevTheorem() {
        const theorems = getTheoremsList();
        if (!theorems || theorems.length === 0) return;
        currentTheoremIndex = (currentTheoremIndex - 1 + theorems.length) % theorems.length;
        renderTheorem();
    }

    // --- Tab 2: Question Logic ---
    function loadRandomQuestion() {
        const questions = getAllDisciplineQuestions();
        if (!questions || questions.length === 0) {
            const qPrompt = document.getElementById('zen-question-prompt');
            if (qPrompt) qPrompt.textContent = 'No questions found for this discipline.';
            return;
        }

        let nextQ = questions[Math.floor(Math.random() * questions.length)];
        if (currentQuestion && questions.length > 1) {
            while (nextQ.id === currentQuestion.id) {
                nextQ = questions[Math.floor(Math.random() * questions.length)];
            }
        }
        currentQuestion = nextQ;
        hasAnswered = false;
        hasRevealedExplanation = false;

        renderCurrentQuestion();
    }

    function renderCurrentQuestion() {
        if (!currentQuestion) return;

        const topicEl = document.getElementById('zen-question-topic');
        const promptEl = document.getElementById('zen-question-prompt');
        const imageContainer = document.getElementById('zen-question-image-container');
        const optionsContainer = document.getElementById('zen-options-container');
        const explanationContainer = document.getElementById('zen-explanation-container');
        const toggleExpBtn = document.getElementById('zen-toggle-exp-btn');
        const feedbackBanner = document.getElementById('zen-feedback-banner');

        if (topicEl) {
            topicEl.textContent = `${currentQuestion.subjectName || 'FE Practice'} • ${currentQuestion.topic || 'Core Problem'}`;
        }
        if (promptEl) {
            promptEl.innerHTML = currentQuestion.question || '';
        }

        // Image Handling
        if (imageContainer) {
            const qImg = currentQuestion.local_image || currentQuestion.image;
            if (qImg) {
                const src = window.toDriveImgUrl ? window.toDriveImgUrl(qImg) : qImg;
                imageContainer.innerHTML = `<img src="${src}" alt="Problem Diagram" class="max-h-56 mx-auto rounded-xl border border-slate-700/60 shadow-md my-3 object-contain">`;
                imageContainer.classList.remove('hidden');
            } else {
                imageContainer.innerHTML = '';
                imageContainer.classList.add('hidden');
            }
        }

        // Reset Feedback Banner
        if (feedbackBanner) {
            feedbackBanner.innerHTML = '';
            feedbackBanner.className = 'hidden mb-4 p-3.5 rounded-2xl text-xs font-bold transition-all';
        }

        // Render Options A, B, C, D
        if (optionsContainer) {
            optionsContainer.innerHTML = '';
            const letters = ['A', 'B', 'C', 'D'];
            (currentQuestion.options || []).forEach((opt, idx) => {
                const optBtn = document.createElement('button');
                optBtn.className = 'zen-option-btn w-full p-4 rounded-2xl bg-slate-800/80 hover:bg-slate-750 border border-slate-700/80 hover:border-indigo-500/60 transition-all flex items-start gap-3.5 text-left text-sm text-slate-200 cursor-pointer group active:scale-[0.99]';
                optBtn.setAttribute('data-index', idx);
                optBtn.innerHTML = `
                    <span class="zen-opt-letter w-7 h-7 rounded-xl bg-slate-700/80 text-slate-300 text-xs font-black flex items-center justify-center shrink-0 border border-slate-600 group-hover:border-indigo-400 group-hover:text-white transition-colors">
                        ${letters[idx] || (idx + 1)}
                    </span>
                    <span class="zen-opt-text flex-1 pt-0.5 leading-relaxed">${opt.text || ''}</span>
                `;
                optBtn.onclick = () => handleOptionSelect(idx);
                optionsContainer.appendChild(optBtn);
            });
        }

        // Reset & Populate Explanation (Hidden Initially)
        if (explanationContainer) {
            explanationContainer.classList.add('hidden');
            populateExplanationContent(explanationContainer);
        }

        // Reset Explanation Toggle Button
        if (toggleExpBtn) {
            toggleExpBtn.innerHTML = `
                <span class="material-symbols-outlined text-[18px]">visibility</span>
                <span>Explain Solution (Hidden)</span>
            `;
            toggleExpBtn.className = 'px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-indigo-300 hover:text-white text-xs font-bold border border-indigo-500/30 flex items-center gap-2 transition-all cursor-pointer shadow-sm';
        }

        // Typeset MathJax in Question Prompt and Options
        const panel = document.getElementById('zen-question-panel');
        if (panel) {
            if (window.safeTypesetMath) {
                window.safeTypesetMath([panel]);
            } else if (window.MathJax && window.MathJax.typesetPromise) {
                window.MathJax.typesetPromise([panel]).catch(e => console.warn('MathJax zen question render:', e));
            }
        }
    }

    function populateExplanationContent(container) {
        if (!currentQuestion) return;

        let stepsHtml = '';
        if (currentQuestion.solution && currentQuestion.solution.steps && Array.isArray(currentQuestion.solution.steps)) {
            stepsHtml = currentQuestion.solution.steps.map((st, i) => `
                <div class="p-3.5 rounded-xl bg-slate-800/90 border border-slate-700/60 mb-2.5">
                    <span class="text-xs font-black text-indigo-300 block mb-1 uppercase tracking-wider">Step ${i + 1}: ${st.title || ''}</span>
                    <p class="text-xs text-slate-300 leading-relaxed">${st.content || ''}</p>
                </div>
            `).join('');
        }

        // NCEES reference box
        let nceesHtml = '';
        if (currentQuestion.ncees_reference) {
            const ref = currentQuestion.ncees_reference;
            nceesHtml = `
                <div class="mt-3 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-xs text-amber-200">
                    <span class="material-symbols-outlined text-amber-400 text-lg shrink-0 mt-0.5">menu_book</span>
                    <div>
                        <span class="font-bold text-amber-300 block mb-0.5 uppercase tracking-wide text-[10px]">NCEES Reference Handbook • ${ref.section || 'General'}</span>
                        <p class="text-amber-100/90 leading-tight">Topic: <strong>${ref.topic || ''}</strong> ${ref.page_number ? `• Page ${ref.page_number}` : ''} ${ref.search_term ? `• Search: <em>"${ref.search_term}"</em>` : ''}</p>
                    </div>
                </div>
            `;
        }

        // Engg.tv AI Big Idea / Pitfalls
        let copilotHtml = '';
        if (currentQuestion.copilot_explanation) {
            const copilot = currentQuestion.copilot_explanation;
            if (copilot.big_idea) {
                copilotHtml += `
                    <div class="mt-3 p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-xs text-indigo-200 leading-relaxed">
                        <strong class="text-indigo-300 block mb-1 text-[11px] uppercase tracking-wider font-bold">💡 The Big Idea:</strong>
                        ${copilot.big_idea}
                    </div>
                `;
            }
        }

        const finalAnswer = (currentQuestion.solution && currentQuestion.solution.final_answer) || '';

        container.innerHTML = `
            <div class="p-5 rounded-2xl bg-slate-900/90 border border-indigo-500/30 space-y-3 mt-4 shadow-xl">
                <div class="flex items-center justify-between border-b border-slate-700/60 pb-3">
                    <div class="flex items-center gap-2">
                        <span class="material-symbols-outlined text-indigo-400 text-xl">auto_stories</span>
                        <span class="text-xs font-black uppercase tracking-wider text-indigo-200">Step-by-Step Explanation</span>
                    </div>
                    ${finalAnswer ? `<span class="px-2.5 py-1 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 text-xs font-bold">Final: ${finalAnswer}</span>` : ''}
                </div>

                <div class="space-y-2 pt-1">
                    ${stepsHtml}
                </div>

                ${nceesHtml}
                ${copilotHtml}
            </div>
        `;
    }

    function handleOptionSelect(selectedIndex) {
        if (hasAnswered || !currentQuestion) return;
        hasAnswered = true;

        const options = currentQuestion.options || [];
        const selectedOpt = options[selectedIndex];
        const isCorrect = !!(selectedOpt && selectedOpt.is_correct);

        const optionButtons = document.querySelectorAll('#zen-options-container .zen-option-btn');
        optionButtons.forEach((btn, idx) => {
            const opt = options[idx];
            btn.classList.remove('hover:bg-slate-750', 'hover:border-indigo-500/60', 'cursor-pointer');
            btn.classList.add('cursor-default');

            if (opt && opt.is_correct) {
                btn.className = 'zen-option-btn w-full p-4 rounded-2xl bg-emerald-950/60 border-2 border-emerald-500 text-emerald-200 transition-all flex items-start gap-3.5 text-left text-sm shadow-[0_0_20px_rgba(16,185,129,0.2)]';
                const letterEl = btn.querySelector('.zen-opt-letter');
                if (letterEl) letterEl.className = 'zen-opt-letter w-7 h-7 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black flex items-center justify-center shrink-0';
            } else if (idx === selectedIndex) {
                btn.className = 'zen-option-btn w-full p-4 rounded-2xl bg-rose-950/60 border-2 border-rose-500 text-rose-200 transition-all flex items-start gap-3.5 text-left text-sm shadow-[0_0_20px_rgba(244,63,94,0.2)]';
                const letterEl = btn.querySelector('.zen-opt-letter');
                if (letterEl) letterEl.className = 'zen-opt-letter w-7 h-7 rounded-xl bg-rose-500 text-white text-xs font-black flex items-center justify-center shrink-0';
            } else {
                btn.classList.add('opacity-40');
            }
        });

        // Feedback Banner & Points Award
        const feedbackBanner = document.getElementById('zen-feedback-banner');
        if (feedbackBanner) {
            feedbackBanner.classList.remove('hidden');
            if (isCorrect) {
                feedbackBanner.className = 'mb-4 p-3.5 rounded-2xl text-xs font-bold bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 flex items-center justify-between';
                
                // Award 1 point if not previously revealed
                if (!hasRevealedExplanation) {
                    if (window.addPoints) {
                        window.addPoints(1, 'Simplistic Study Mode Correct Answer!');
                    }
                    if (typeof window.publishPeerMilestone === 'function' && currentQuestion) {
                        const disc = getActiveDiscipline();
                        window.publishPeerMilestone({
                            type: 'zen_solved',
                            title: `Solved ${currentQuestion.topic || 'FE Practice'} Problem in Simplistic Study`,
                            detail: `FE ${disc} Focus • +1 Point awarded`,
                            discipline: disc
                        });
                    }
                    feedbackBanner.innerHTML = `
                        <div class="flex items-center gap-2">
                            <span class="material-symbols-outlined text-emerald-400">check_circle</span>
                            <span>Correct! +1 point added to your score.</span>
                        </div>
                        <span class="px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black uppercase tracking-wider">+1 PT</span>
                    `;
                } else {
                    feedbackBanner.innerHTML = `
                        <div class="flex items-center gap-2">
                            <span class="material-symbols-outlined text-emerald-400">check_circle</span>
                            <span>Correct! (Solution was previously revealed)</span>
                        </div>
                    `;
                }
            } else {
                feedbackBanner.className = 'mb-4 p-3.5 rounded-2xl text-xs font-bold bg-rose-500/20 border border-rose-500/50 text-rose-300 flex items-center gap-2';
                feedbackBanner.innerHTML = `
                    <span class="material-symbols-outlined text-rose-400">cancel</span>
                    <span>Incorrect. Review the step-by-step solution below.</span>
                `;
            }
        }

        // Auto-reveal explanation upon answering
        revealExplanation(true);
    }

    function toggleExplanation() {
        const expContainer = document.getElementById('zen-explanation-container');
        if (!expContainer) return;

        const isHidden = expContainer.classList.contains('hidden');
        if (isHidden) {
            hasRevealedExplanation = true;
            revealExplanation(false);
        } else {
            expContainer.classList.add('hidden');
            const toggleExpBtn = document.getElementById('zen-toggle-exp-btn');
            if (toggleExpBtn) {
                toggleExpBtn.innerHTML = `
                    <span class="material-symbols-outlined text-[18px]">visibility</span>
                    <span>Explain Solution (Hidden)</span>
                `;
            }
        }
    }

    function revealExplanation(isAfterAnswering) {
        const expContainer = document.getElementById('zen-explanation-container');
        const toggleExpBtn = document.getElementById('zen-toggle-exp-btn');
        if (!expContainer) return;

        expContainer.classList.remove('hidden');

        setTimeout(() => {
            expContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 60);

        if (toggleExpBtn) {
            toggleExpBtn.innerHTML = `
                <span class="material-symbols-outlined text-[18px]">visibility_off</span>
                <span>Hide Explanation</span>
            `;
            toggleExpBtn.className = 'px-4 py-2.5 rounded-xl bg-indigo-600/30 hover:bg-indigo-600/40 text-indigo-200 text-xs font-bold border border-indigo-500/50 flex items-center gap-2 transition-all cursor-pointer shadow-sm';
        }

        // If revealed before answering, highlight correct option so user learns immediately
        if (!hasAnswered && currentQuestion && currentQuestion.options) {
            const optionButtons = document.querySelectorAll('#zen-options-container .zen-option-btn');
            optionButtons.forEach((btn, idx) => {
                const opt = currentQuestion.options[idx];
                if (opt && opt.is_correct) {
                    btn.className = 'zen-option-btn w-full p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/60 text-emerald-200 transition-all flex items-start gap-3.5 text-left text-sm';
                }
            });
        }

        // Typeset MathJax inside explanation container
        if (window.safeTypesetMath) {
            window.safeTypesetMath([expContainer]);
        } else if (window.MathJax && window.MathJax.typesetPromise) {
            window.MathJax.typesetPromise([expContainer]).catch(e => console.warn('MathJax exp render:', e));
        }
    }

    function shuffleQuestion() {
        const shuffleBtn = document.getElementById('zen-shuffle-question-btn');
        if (shuffleBtn) {
            shuffleBtn.classList.add('rotate-180');
            setTimeout(() => shuffleBtn.classList.remove('rotate-180'), 300);
        }
        loadRandomQuestion();
    }

    // --- Tab Switching ---
    function setZenTab(tab) {
        activeZenTab = tab;
        const theoremPanel = document.getElementById('zen-theorem-panel');
        const questionPanel = document.getElementById('zen-question-panel');
        const tabTheoremBtn = document.getElementById('zen-tab-theorem-btn');
        const tabQuestionBtn = document.getElementById('zen-tab-question-btn');

        if (tab === 'theorem') {
            if (theoremPanel) theoremPanel.classList.remove('hidden');
            if (questionPanel) questionPanel.classList.add('hidden');

            if (tabTheoremBtn) {
                tabTheoremBtn.className = 'px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-500 to-indigo-600 text-white shadow-md shadow-indigo-500/30 transition-all cursor-pointer';
            }
            if (tabQuestionBtn) {
                tabQuestionBtn.className = 'px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-slate-200 transition-all cursor-pointer';
            }

            renderTheorem();
        } else {
            if (theoremPanel) theoremPanel.classList.add('hidden');
            if (questionPanel) questionPanel.classList.remove('hidden');

            if (tabQuestionBtn) {
                tabQuestionBtn.className = 'px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-500 to-indigo-600 text-white shadow-md shadow-indigo-500/30 transition-all cursor-pointer';
            }
            if (tabTheoremBtn) {
                tabTheoremBtn.className = 'px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-slate-200 transition-all cursor-pointer';
            }

            if (!currentQuestion) {
                loadRandomQuestion();
            } else {
                if (questionPanel) {
                    if (window.safeTypesetMath) {
                        window.safeTypesetMath([questionPanel]);
                    } else if (window.MathJax && window.MathJax.typesetPromise) {
                        window.MathJax.typesetPromise([questionPanel]).catch(e => console.warn(e));
                    }
                }
            }
        }
    }

    // --- Modal Lifecycle ---
    function openModal() {
        const modal = document.getElementById('simplistic-study-modal');
        if (!modal) return;

        currentDiscipline = getActiveDiscipline();
        const discBadge = document.getElementById('zen-discipline-badge');
        if (discBadge) {
            discBadge.textContent = currentDiscipline;
        }

        modal.classList.remove('hidden');
        setTimeout(() => {
            modal.classList.remove('opacity-0');
            const sheet = document.getElementById('zen-modal-card');
            if (sheet) {
                sheet.classList.remove('scale-95', 'opacity-0');
                sheet.classList.add('scale-100', 'opacity-100');
            }
        }, 10);

        setZenTab(activeZenTab);
    }

    function closeModal() {
        const modal = document.getElementById('simplistic-study-modal');
        const sheet = document.getElementById('zen-modal-card');
        if (!modal) return;

        if (sheet) {
            sheet.classList.remove('scale-100', 'opacity-100');
            sheet.classList.add('scale-95', 'opacity-0');
        }
        modal.classList.add('opacity-0');

        setTimeout(() => {
            modal.classList.add('hidden');
        }, 250);
    }

    function toggleModal() {
        const modal = document.getElementById('simplistic-study-modal');
        if (!modal) return;
        if (modal.classList.contains('hidden')) {
            openModal();
        } else {
            closeModal();
        }
    }

    function init() {
        // Wire up tab buttons
        const tabTheoremBtn = document.getElementById('zen-tab-theorem-btn');
        if (tabTheoremBtn) {
            tabTheoremBtn.onclick = () => setZenTab('theorem');
        }

        const tabQuestionBtn = document.getElementById('zen-tab-question-btn');
        if (tabQuestionBtn) {
            tabQuestionBtn.onclick = () => setZenTab('question');
        }

        // Shuffle buttons
        const shuffleThBtn = document.getElementById('zen-shuffle-theorem-btn');
        if (shuffleThBtn) {
            shuffleThBtn.onclick = shuffleTheorem;
        }

        const prevThBtn = document.getElementById('zen-prev-theorem-btn');
        if (prevThBtn) {
            prevThBtn.onclick = prevTheorem;
        }

        const nextThBtn = document.getElementById('zen-next-theorem-btn');
        if (nextThBtn) {
            nextThBtn.onclick = nextTheorem;
        }

        const shuffleQBtn = document.getElementById('zen-shuffle-question-btn');
        if (shuffleQBtn) {
            shuffleQBtn.onclick = shuffleQuestion;
        }

        const nextQBtn = document.getElementById('zen-next-q-btn');
        if (nextQBtn) {
            nextQBtn.onclick = shuffleQuestion;
        }

        // Toggle Explanation Button
        const toggleExpBtn = document.getElementById('zen-toggle-exp-btn');
        if (toggleExpBtn) {
            toggleExpBtn.onclick = toggleExplanation;
        }

        // Close Modal button & backdrop
        const closeBtn = document.getElementById('zen-modal-close-btn');
        if (closeBtn) {
            closeBtn.onclick = closeModal;
        }

        const modal = document.getElementById('simplistic-study-modal');
        if (modal) {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    closeModal();
                }
            });
        }

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && modal && !modal.classList.contains('hidden')) {
                closeModal();
            }
        });
    }

    // Expose globally
    window.openSimplisticStudyModal = openModal;
    window.closeSimplisticStudyModal = closeModal;
    window.toggleSimplisticStudyModal = toggleModal;
    window.setZenTab = setZenTab;
    window.shuffleZenTheorem = shuffleTheorem;
    window.nextZenTheorem = nextTheorem;
    window.prevZenTheorem = prevTheorem;
    window.shuffleZenQuestion = shuffleQuestion;
    window.handleZenOptionSelect = handleOptionSelect;
    window.toggleZenExplanation = toggleExplanation;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        setTimeout(init, 50);
    }
})();

// --- END js/zen-study.js ---

// (fe-theorems-data.js is loaded via js/fe-theorems-data.js)

// --- BEGIN js/fe-flashcards.js ---
/**
 * FE THEOREM RAPID FLASHCARD STUDIO
 * Part of Engg.tv Prep — NCEES FE Exam Preparation Platform
 */
(function() {
    'use strict';

    let currentDeck = [];
    let currentIndex = 0;
    let isFlipped = true;
    let currentMode = 'recall'; // 'recall' or 'identify'
    let currentDiscipline = 'current';
    let currentSubjectFilter = 'all'; // 'all' or 1..14
    let activeMediaTab = 'video'; // 'video' or 'blueprint'

    const MECHANICAL_SUBJECTS = [
        { id: 1, name: '1. Mathematics' },
        { id: 2, name: '2. Probability & Statistics' },
        { id: 3, name: '3. Ethics & Professional Practice' },
        { id: 4, name: '4. Engineering Economics' },
        { id: 5, name: '5. Electricity & Magnetism' },
        { id: 6, name: '6. Statics' },
        { id: 7, name: '7. Dynamics & Vibrations' },
        { id: 8, name: '8. Mechanics of Materials' },
        { id: 9, name: '9. Material Properties & Processing' },
        { id: 10, name: '10. Fluid Mechanics' },
        { id: 11, name: '11. Thermodynamics' },
        { id: 12, name: '12. Heat Transfer' },
        { id: 13, name: '13. Measurements & Controls' },
        { id: 14, name: '14. Mechanical Design & Analysis' }
    ];

    function getMechanicalSubjectId(title, examTip) {
        const lower = (title || '').toLowerCase();
        if (/limit gauges|limit gauge|riveted joints|riveted joint/i.test(lower)) return 14;
        if (/linear variable differential|\blvdt\b/i.test(lower)) return 13;
        if (/cyclic process/i.test(lower)) return 11;
        if (/incomplete combustion/i.test(lower)) return 11;
        if (/computer numerical control|\bcnc\b/i.test(lower)) return 9;
        if (/material selection factors|material selection/i.test(lower)) return 9;
        if (/powder metallurgy|electrical properties of material|non-traditional machining|non traditional machining/i.test(lower)) return 9;
        if (/types of springs|helical compression|helical torsion|belleville/i.test(lower)) return 14;
        if (/valves in fluid power|directional control valve|flow control valve|logic control valve|\bvalves\b/i.test(lower) && !/pressure relief valve sizing formula for vapor/i.test(lower)) return 14;
        if (/pneumatic system|components of a pneumatic|components of a hydraulic system/i.test(lower)) return 14;
        if (/applying boundary conditions|boundary conditions/i.test(lower)) return 1;
        if (/sustainability/i.test(lower)) return 3;
        if (/types of cash flows|cash flow/i.test(lower)) return 4;
        if (/depreciation methods|depreciation/i.test(lower)) return 4;
        if (/pneumatic system|components of a pneumatic|components of a hydraulic system/i.test(lower)) return 14;
        if (/applying boundary conditions|boundary conditions/i.test(lower)) return 1;
        if (/sustainability/i.test(lower)) return 3;
        if (/types of cash flows|cash flow/i.test(lower)) return 4;
        if (/depreciation methods|depreciation/i.test(lower)) return 4;
        if (/concept of complex numbers|complex numbers/i.test(lower)) return 1;
        if (/derivative of logarithmic|indefinite integrals/i.test(lower)) return 1;
        if (/control systems/i.test(lower)) return 13;
        // Priority overrides for new additions
        if (/methods for controlling corrosion|corrosion/i.test(lower)) return 9;
        if (/feature control frame/i.test(lower)) return 14;
        if (/ceramics/i.test(lower)) return 9;
        if (/composite plane wall|heat transfer through fins|types of convection/i.test(lower)) return 12;
        if (/fisher’s equation|fisher's equation|inflation/i.test(lower)) return 4;
        if (/dimensionless numbers/i.test(lower)) return 10;
        if (/static vs\.? kinetic friction/i.test(lower)) return 6;
        if (/elastic vs\.? inelastic collision|damped free vibrations/i.test(lower)) return 7;
        if (/third law of thermodynamics|second law of thermodynamics|mayer’s formula|meyer’s formula|meyers formula/i.test(lower)) return 11;
        if (/permutations with repetition|multinomial permutations/i.test(lower)) return 2;
        if (/elastomer|stainless steel|cast iron/i.test(lower)) return 9;
        if (/inversion of a mechanism|kinematic inversion/i.test(lower)) return 7;
        if (/forward rectangular|rectangular rule/i.test(lower)) return 1;
        if (/incremental cost/i.test(lower)) return 4;
        if (/ethical and legal|professional and technical societies/i.test(lower)) return 3;
        // 1. Mathematics
        if (/distance formula|angle between two non-vertical|slope-intercept|conic section|types of parabolas|l’hôpital|gradient vector|chain rule for differentiation|product and quotient rules|integration by parts|taylor and maclaurin|taylor series|infinite series convergence|homogeneous vs non-homogeneous|order and degree of differential|second-order linear homogeneous ode|laplace transforms|laplace transform definition|matrix multiplication|inverse of a square matrix|inverse of a matrix|vector magnitude|vector dot product|vector cross product|properties of dot|properties of cross|length of a vector|curl of a vector|divergence of a vector|newton-raphson|newton's method for root|trapezoidal rule|simpson’s 1\/3 rule|simpson's rule|algorithm|flowchart|pseudocode|quadratic equation|complex numbers:|law of sines|double-angle|arithmetic vs geometric|volumes of basic shapes|coordinates of foci and equation of directrix|maxima and minima|partial derivatives|curvature of any curve|properties of identity matrix|complementary function and particular integral/i.test(lower)) return 1;
        // 2. Probability and Statistics
        if (/geometric mean|expected value and variance of a linear combination of variables|properties of normal distribution|when to use normal distribution|general character of probability|type i and type ii|binomial distribution|standard normal distribution|probability density function|cumulative distribution|sample variance|median of a sample|mode of a sample|variance and standard deviation|sample mean and standard error|confidence intervals|student’s \$t\$-confidence|expected values|simple linear regression|correlation coefficient and coefficient|permutations and combinations|null hypothesis|student's t-distribution two-sample|one-way analysis of variance|chi-square goodness|statistical process control|2^n factorial experiments|2n factorial experiments|analysis of variance for 2^n factorial|analysis of variance for 2n factorial|exponentially weighted moving average|western electric|six sigma|bathtub failure|mean time between failures|parallel system reliability|standby redundancy/i.test(lower)) return 2;
        // 3. Ethics and Professional Practice
        if (/trademark/i.test(lower)) return 3;
        if (/paramount duty|pe seal integrity|code of ethics|safety data sheet|signal words|flammability, lfl and ufl|confined space safety|noise pollution measurements|osha|hazard quotient|excess lifetime cancer|chronic daily intake|hierarchy of controls|nfpa 704|electrical safety: gfci|hazop study|lower and upper flammability|intellectual property: patents|conflicts of interest|whistleblowing|conflict of interest|obligations of a licensed|licensed professional engineer|design patent vs utility patent|design patent|ncees model rules|ergonomic posture assessment/i.test(lower)) return 3;
        // 4. Engineering Economics
        if (/sunk cost|sunk costs|overhead rate|overhead analysis|compound interest|nominal vs\. effective annual|capitalized cost|straight-line depreciation|book value|macrs|bonds|benefit-cost|break-even production volume|internal rate of return|simple payback period|break-even analysis for make-or-buy|payback period:|sensitivity analysis|critical path method|economic order quantity|earned value management|predetermined motion time|kanban production|bill of materials|exponential smoothing|forecasting error|total productive maintenance/i.test(lower)) return 4;
        // 5. Electricity and Magnetism
        if (/coulomb’s law|coulomb's law|coulombs law|electrostatic|ohm’s law and joule|poynting vector|kirchhoff|thevenin|wheatstone bridge|first-order rc transient|first-order rc circuit time|operational amplifier|ideal operational amplifier|instrumentation amplifier|schmitt trigger|equivalent resistance in series|series rlc resonance|second-order rlc|characteristic roots and damping|equivalent capacitance and inductance|ac power triangle|three-phase induction motor|synchronous machine|dc shunt motor|ideal transformer|dc motor back-emf|specific resistance of a conductor|capacitance of a parallel plate|parallel plate capacitor/i.test(lower)) return 5;
        // 6. Statics
        if (/resolution of a force|lami's theorem|2d static equilibrium|moments \(couples\)|gravity retaining wall|free body diagram support|two-force and three-force|truss zero-force|method of joints|method of sections|parallel axis theorem \(second moment|centroid of composite|area moment of inertia|radius of gyration|product of inertia|centroid and moment of inertia for composite|centroids and area moments of inertia for standard shapes|coulomb dry friction|limiting friction/i.test(lower)) return 6;
        // 7. Dynamics, Kinematics, and Vibrations
        if (/variable acceleration rotational motion equations|constant acceleration rotational motion equations|instantaneous centers of various types of links|rotational motion|underdamped|critically damped|overdamped|coriolis|normal and tangential acceleration in curvilinear|rectilinear kinematics|constant acceleration motion|variable acceleration motion|relative motion|projectile motion|kinematics of particles: normal|uniform circular motion|kinetic friction|particle kinetics: direct|potential energy in many|kinetic energy|linear impulse and momentum|coefficient of restitution|instantaneous center of rotation|kennedy's rule|planar rigid body relative velocity|work-energy principle \(rigid body|rotational kinetic energy|mass moment of inertia of common|mass moment of inertia parallel axis|angular impulse and momentum|planar rigid body equations of motion|conservation of linear and angular momentum for colliding|sdof undamped natural frequency|damped sdof natural frequency|logarithmic decrement|vibration transmissibility/i.test(lower)) return 7;
        // 8. Mechanics of Materials
        if (/factor of safety|differential relationships between load, shear|mohr’s circle for plane stress|analytical in-plane principal stresses|generalized hooke’s law|isotropic elastic constants|elastic strain energy|cantilever sheet pile|triaxial shear|vertical stress increase beneath point loads|axial stress and elongation|poisson’s ratio|elastic flexure formula|elastic section modulus|beam flexure formula|torsion formula|polar moment of inertia|pure torsion of circular shafts|transverse shear stress in beams|shear center|maximum shear stress in rectangular cross-section|thermal expansion deformation and thermal stress|combined axial and bending|moment-area first theorem|moment-area second theorem|beam deflection differential|cantilever beam tip deflection|simply supported beam center deflection|euler’s critical buckling|slenderness ratio for steel|thin-walled pressure vessel|modulus of elasticity vs\. modulus of rigidity|transformation of composite section|theoretical effective-length factors/i.test(lower)) return 8;
        // 9. Material Properties and Processing
        if (/standard portland cement|bragg's law|engineering stress-strain vs|modulus of resilience vs|cubic crystal structures|binary eutectic phase diagram|iron-carbon microstructures|binary phase diagram lever rule|eutectic and eutectoid|gibbs phase rule|fick’s first law|fick's first law|first-order chemical reaction half-life|malleability and ductility|hardness of a material|relationship between hardness and tensile|ductile-to-brittle transition|ductile to brittle transition|amorphous materials vs. crystalline|amorphous materials vs crystalline|hardness and tensile strength|jominy hardenability|photoelectric effect|charpy and izod|thermoplastics vs|peritectic vs|failure by creep|failure by fracture|difference between quenching and annealing|intrinsic semiconductors vs extrinsic semiconductor|difference between quenching and annealing|quenching and annealing/i.test(lower)) return 9;
        // 10. Fluid Mechanics
        if (/newton's law of viscosity|newtonian vs non-newtonian|power-law|non-newtonian|surface tension|capillarity|capillary rise height|hydrostatic pressure distribution|manometers|bouyancy force|hydrostatic force on submerged curved|buoyancy and metacentric|hydrostatic center of pressure|archimedes’ principle|bernoulli’s principle|continuity equation|modified fluid energy equation|darcy-weisbach|reynolds number|schmidt number|hagen-poiseuille|moody, darcy|hydraulic diameter for non-circular|laminar flow friction factor|rapid sand filter|storm sewer gravity|hazen-williams|hardy cross|minor head losses in pipe|drag coefficient and lift|stokes' law|boundary layer displacement|speed of sound & mach|stagnation temperature|froude number and hydraulic|net positive suction head|pump hydraulic power|centrifugal pump cavitation|centrifugal pump affinity laws|pump specific speed|pitot tube|venturi meter|orifice meter|orifice discharging freely|orifice$|coagulation velocity gradient|camp-stein rapid mixing|viscosity of a fluid|impulse turbine vs|specific gravity|energy equation for steady incompressible flow|concept of head in fluid mechanics/i.test(lower)) return 10;
        // 11. Thermodynamics
        if (/ideal gas law equation|van der waals|compressibility factor|properties for two-phase|mole fraction vs\. mass fraction|zeroth law of thermodynamics|mollier chart|clausius-clapeyron|first law of thermodynamics \(closed|steady-flow energy equation|enthalpy$|carnot thermal efficiency|entropy$|exergy|clausius inequality|entropy change of ideal gases|isothermal process|le chatelier’s principle|isentropic relations for ideal|polytropic process boundary|enthalpy definition and specific heat|ideal rankine cycle|ideal otto cycle|isentropic efficiencies of turbines|gas turbine regenerator|ideal diesel cycle|ideal brayton cycle|refrigeration cycles|coefficient of performance \(cop\)|cop of refrigeration vs|vapor-compression refrigeration|psychrometric humidity ratio|psychrometric chart|dry-bulb, wet-bulb|absolute humidity vs\.|hvac processes|indoor air quality single-compartment|combustion theoretical air|excess air and theoretical|intensive vs\. extensive|universal vs\. specific gas constant|combustion of methane|steam tables|superheated water|work done in open process vs closed process|work done in open vs closed|gibbs free energy vs helmholtz free energy/i.test(lower)) return 11;
        // 12. Heat Transfer
        if (/fourier’s law of thermal conduction|critical radius of thermal insulation|extended surface fin efficiency|conduction through a plain|conduction through a cylindrical|thermal resistance of an object|newton’s law of cooling|natural convection rayleigh|pool boiling curve|condensation heat transfer|stefan-boltzmann law|radiation view factor|radiation heat exchange|black body vs\. grey|net energy exchange by radiation|biot number for transient|lumped capacitance method|biot number vs\. fourier|log mean temperature difference|overall heat transfer coefficient|effectiveness-ntu method|heat exchanger fouling/i.test(lower)) return 12;
        // 13. Measurements, Instrumentation, and Controls
        if (/strain gauge gauge factor|temperature sensors: thermocouple|first-order sensor dynamic step|second-order sensor natural frequency|open-loop step response method|laplace transform final value|closed-loop feedback control|steady-state error constants|bode plot gain margin|ce, cb and cc transistor|ce cb and cc transistor|routh-hurwitz stability|root locus construction|pid controller time-domain|process control: first-order|process control: ziegler-nichols|ratio control strategy|cascade control architecture|uncertainty|piezoelectric effect|piezoelectric/i.test(lower)) return 13;
        // 14. Mechanical Design and Analysis
        if (/types of screw threads|types of threads|screw threads|power screws|modified goodman fatigue criterion|modified goodman fatigue failure|soderberg theory|s-n fatigue curve|maximum shear stress theory|distortion energy theory|maximum normal stress theory|coulomb-mohr and modified mohr|marin factors for fatigue|helical compression spring|equivalent spring stiffness for springs in parallel and series|rolling element bearing rated|equivalent dynamic radial load|power screws lifting torque|flat belt friction|agma lewis bending|asme transmission shaft|spur gear geometry|bolted joint preload|pressure relief valve sizing|types of fits|three types of fits in manufacturing|moving average forecasting|three types of fits in manufacturing|involute gear tooth nomenclature|ansi symbols for hydraulic power|first angle vs\. third|geometric dimensioning and tolerancing|failure by fatigue/i.test(lower)) return 14;

        return 1;
    }

    const CIVIL_SUBJECTS = [
        { id: 1, name: '1. Mathematics & Statistics' },
        { id: 2, name: '2. Ethics & Professional Practice' },
        { id: 3, name: '3. Engineering Economics' },
        { id: 4, name: '4. Statics' },
        { id: 5, name: '5. Dynamics' },
        { id: 6, name: '6. Mechanics of Materials' },
        { id: 7, name: '7. Materials' },
        { id: 8, name: '8. Fluid Mechanics' },
        { id: 9, name: '9. Surveying' },
        { id: 10, name: '10. Water Resources & Environmental' },
        { id: 11, name: '11. Structural Engineering' },
        { id: 12, name: '12. Geotechnical Engineering' },
        { id: 13, name: '13. Transportation Engineering' },
        { id: 14, name: '14. Construction Engineering' }
    ];

    function getCivilSubjectId(title, examTip, description) {
        const lower = (title || '').toLowerCase();
        const tip = (examTip || '').toLowerCase();

        // Priority overrides
        if (/ceramics/i.test(lower)) return 7;
        if (/composite plane wall/i.test(lower)) return 7;
        if (/fisher’s equation|fisher's equation|inflation/i.test(lower)) return 3;
        if (/dimensionless numbers/i.test(lower)) return 8;
        if (/static vs\.? kinetic friction/i.test(lower)) return 4;
        if (/elastic vs\.? inelastic collision|damped free vibrations/i.test(lower)) return 5;
        if (/permutations with repetition|multinomial permutations/i.test(lower)) return 1;
        if (/elastomer|stainless steel|cast iron/i.test(lower)) return 7;
        if (/inversion of a mechanism|kinematic inversion/i.test(lower)) return 5;
        if (/forward rectangular|rectangular rule/i.test(lower)) return 1;
        if (/incremental cost/i.test(lower)) return 3;
        if (/ethical and legal|professional and technical societies/i.test(lower)) return 2;
        if (/geometric mean/i.test(lower)) return 1;
        if (/law of cosines|law of sines|trigonometric/i.test(lower)) return 1;
        if (/fourier/i.test(lower)) return 1;
        if (/plastic section modulus and shape factor/i.test(lower)) return 11;
        if (/total float and free float in activity networks|bill of materials explosion tree/i.test(lower)) return 14;
        if (/mass haul diagram|first angle vs\. third angle/i.test(lower)) return 14;
        if (/osha soil classifications|construction equipment fleet productivity|osha permissible noise/i.test(lower)) return 14;
        if (/lrfd load combinations|wind load design velocity pressure/i.test(lower)) return 11;
        if (/standard portland cement types|binary phase diagram lever rule|concrete maturity method|hardness of a material/i.test(lower)) return 7;
        if (/type iii zone settling|solution concentration: molarity/i.test(lower)) return 10;
        if (/modified goodman fatigue|strain gauge gauge factor|distortion energy theory|coulomb-mohr and modified mohr failure criteria/i.test(lower)) return 6;
        if (/hazard quotient|hazard index/i.test(lower)) return 10;
        if (/hierarchy of controls|nfpa 704|hazop study/i.test(lower)) return 2;
        if (/pressure relief valve sizing/i.test(lower)) return 8;
        if (/kanban production system/i.test(lower)) return 3;
        if (/permutations and combinations|bathtub failure curve|exponential smoothing forecasting|forecasting error metrics/i.test(lower)) return 1;
        if (/integration by parts|calculus|derivative|integral|limit|chain rule|taylor|l’hôpital|homogeneous vs non-homogeneous|order and degree of differential|newton-raphson|trapezoidal rule|simpson’s 1\/3 rule|laplace transforms|newton's method for root|simpson's rule|infinite series convergence/i.test(lower)) return 1;
        if (/equivalent capacitance and inductance|ohm’s law|kirchhoff|circuit analysis/i.test(lower) || /circuit/i.test(tip)) return 1;

        // 12. Geotechnical Engineering
        if (/terzaghi|darcy’s law for hydraulic seepage|hydraulic conductivity|effective stress|boussinesq|consolidation|settlement|bearing capacity|rankine|coulomb.*earth pressure|mohr-coulomb.*soil|quick condition|soil boiling|atterberg|plasticity index|void ratio|porosity|proctor|retaining wall|slope stability|flow net|seepage|active lateral|passive lateral|earth pressure|foundation|pile|footing|unconfined compression.*soil|triaxial.*test|cyclic stress ratio|liquefaction|group index|aashto soil classification/i.test(lower) ||
            /geotechnical|foundation engineering|soil mechanics/i.test(tip)) return 12;

        // 14. Construction Engineering
        if (/critical path method|cpm|float equation|earliest start|latest finish|earned value management|cost variance and schedule|project delivery|construction safety|excavation safety|trench|earthwork.*haul|mass haul/i.test(lower) || 
            /construction|project management|project controls/i.test(tip)) return 14;

        // 13. Transportation Engineering
        if (/traffic|highway|stopping sight distance|sight distance|crest vertical|sag vertical|horizontal curve|horizontal circular curve|superelevation|greenshields|pavement|esal|structural number|peak hour factor|level of service|trip generation|vertical curvature \(\$k\$-value\)|conflict points/i.test(lower) ||
            /transportation|highway design/i.test(tip)) return 13;

        // 9. Surveying
        if (/surveying|traverse|leveling|benchmark|azimuth|compass rule|bowditch|curvature and refraction|stadia|prismoidal|end area/i.test(lower) ||
            /(?<!bearing\s)bearing/i.test(lower) ||
            /surveying/i.test(tip)) return 9;

        // 10. Water Resources & Environmental Engineering
        if (/manning|open channel|hazen-williams|rational method|storm runoff|aquifer|dupuit|weir|froude|specific energy|hydraulic jump|hydrology|water treatment|wastewater|bod|biochemical oxygen demand|streeter-phelps|chlorination|coagulation|flocculation|sedimentation basin|filtration|detention basin|runoff|flood|groundwater|well|shields diagram/i.test(lower) ||
            /hydraulics|hydrology|water resources|environmental/i.test(tip)) return 10;

        // 11. Structural Engineering
        if (/whitney rectangular|plastic moment capacity of structural steel|aci 318|aisc|structural steel|reinforced concrete|concrete beam|flexural reinforcement|shear stirrup|punching shear|development length|short column.*aci|cracking moment|prestress|influence line|müller-breslau|moment distribution|hardy cross|degree of static indeterminacy|virtual work.*beam|castigliano.*truss|temperature and fabrication deflections in trusses|seismic base shear|equivalent lateral force|theoretical effective-length factors/i.test(lower) ||
            /reinforced concrete|concrete design|steel design|structural analysis|prestressed concrete/i.test(tip)) return 11;

        // 7. Materials
        if (/concrete.*mix|asphalt|aggregate|superpave|marshall|curing|fineness modulus|air entrainment|slump test|compressive strength of concrete|wood design|timber|modulus of elasticity of structural concrete|concrete maturity method|malleability and ductility|charpy and izod|hardness of a material/i.test(lower) ||
            /material properties|concrete technology/i.test(tip)) return 7;

        // 6. Mechanics of Materials
        if (/flexure formula|torsion formula|shear stress|transverse shear|jourawski|thin-walled.*tube|bredt|shear center|stress and elongation|axial stress|poisson’s ratio|thermal expansion.*stress|mohr’s circle|beam deflection|cantilever beam tip deflection|simply supported beam center|elastic section modulus|elastic strain energy|principal stresses|combined axial and bending|hooke’s law|pressure vessel|torsion of circular shafts|maximum shear stress in rectangular|euler’s critical buckling|modulus of elasticity vs\. modulus of rigidity|failure by fatigue|failure by fracture|transformation of composite section/i.test(lower) ||
            /mechanics of materials/i.test(tip)) return 6;

        // 8. Fluid Mechanics
        if (/bernoulli|darcy-weisbach|reynolds number|continuity equation|viscosity|surface tension|capillarity|buoyancy|archimedes|hydrostatic pressure|center of pressure|manometer|pitot tube|venturi|orifice|impulse turbine vs|universal vs\. specific gas constant/i.test(lower) ||
            /fluid mechanics/i.test(tip)) return 8;

        // 4. Statics
        if (/concurrent forces|lami's theorem|moments \(couples\)|2d static equilibrium|free body diagram|support reaction|two-force|three-force|truss zero-force|method of joints|method of sections|parallel axis theorem|centroid of composite|area moment of inertia|radius of gyration|product of inertia|static friction|coulomb dry friction/i.test(lower) ||
            /statics/i.test(tip)) return 4;

        // 5. Dynamics
        if (/kinematics|constant acceleration|relative motion|curvilinear|normal and tangential|uniform circular|instantaneous center|particle kinetics|equations of motion|mass moment of inertia|linear impulse|angular impulse|momentum|restitution|work-energy|kinetic energy|potential energy|vibration|frequency|damping/i.test(lower) ||
            /dynamics/i.test(tip)) return 5;

        // 3. Engineering Economics
        if (/compound interest|nominal vs\. effective|straight-line depreciation|macrs|book value|benefit-cost|break-even|internal rate of return|simple payback|capitalized cost|bonds|sensitivity analysis/i.test(lower) ||
            /engineering economics|economics/i.test(tip)) return 3;

        // 2. Ethics & Professional Practice
        if (/trademark/i.test(lower)) return 2;
        if (/ethics|code of ethics|public welfare|pe seal|licensure|conflict of interest|whistleblowing|liability|contract law/i.test(lower) ||
            /ethics|professional practice/i.test(tip)) return 2;

        // 1. Mathematics & Statistics
        if (/confidence interval|sample mean|variance|standard deviation|normal distribution|binomial|regression|curve fitting|hypothesis|anova|chi-square/i.test(lower) || /statistics/i.test(tip)) return 1;
        if (/vector|matrix|linear algebra|determinant|dot product|cross product/i.test(lower)) return 1;
        if (/calculus|derivative|integral|limit|chain rule|taylor|l’hôpital/i.test(lower)) return 1;

        return 1;
    }

    const OTHER_SUBJECTS = [
        { id: 1, name: '1. Mathematics' },
        { id: 2, name: '2. Probability & Statistics' },
        { id: 3, name: '3. Chemistry' },
        { id: 4, name: '4. Instrumentation & Controls' },
        { id: 5, name: '5. Ethics & Societal Impacts' },
        { id: 6, name: '6. Safety, Health & Environment' },
        { id: 7, name: '7. Engineering Economics' },
        { id: 8, name: '8. Statics' },
        { id: 9, name: '9. Dynamics' },
        { id: 10, name: '10. Strength of Materials' },
        { id: 11, name: '11. Materials' },
        { id: 12, name: '12. Fluid Mechanics' },
        { id: 13, name: '13. Basic Electrical Engineering' },
        { id: 14, name: '14. Thermodynamics & Heat Transfer' }
    ];

    function getOtherSubjectId(title, examTip, description) {
        const lower = (title || '').toLowerCase();
        const tip = (examTip || '').toLowerCase();

        // Priority overrides
        if (/ceramics/i.test(lower)) return 11;
        if (/composite plane wall|heat transfer through fins|types of convection|third law of thermodynamics|second law of thermodynamics|mayer’s formula|meyer’s formula|meyers formula/i.test(lower)) return 14;
        if (/fisher’s equation|fisher's equation|inflation/i.test(lower)) return 7;
        if (/dimensionless numbers/i.test(lower)) return 12;
        if (/static vs\.? kinetic friction/i.test(lower)) return 8;
        if (/elastic vs\.? inelastic collision|damped free vibrations/i.test(lower)) return 9;
        if (/permutations with repetition|multinomial permutations/i.test(lower)) return 2;
        if (/elastomer|stainless steel|cast iron/i.test(lower)) return 11;
        if (/inversion of a mechanism|kinematic inversion/i.test(lower)) return 9;
        if (/forward rectangular|rectangular rule/i.test(lower)) return 1;
        if (/incremental cost/i.test(lower)) return 7;
        if (/ethical and legal|professional and technical societies/i.test(lower)) return 5;
        if (/coulomb’s law|coulomb's law|coulombs law/i.test(lower)) return 13;
        if (/geometric mean/i.test(lower)) return 2;
        if (/law of cosines|law of sines|trigonometric/i.test(lower)) return 1;
        if (/mohr/i.test(lower)) return 10;
        if (/magnetic force on a straight current/i.test(lower)) return 13;
        if (/rectifier with filter capacitor ripple voltage/i.test(lower)) return 13;
        if (/bjt|mosfet|transconductance|cmos inverter/i.test(lower)) return 4;
        if (/critical path method/i.test(lower)) return 7;
        if (/fick’s first law|fick's first law/i.test(lower)) return 11;
        if (/mollier chart/i.test(lower)) return 14;
        if (/refrigeration cycles/i.test(lower)) return 14;

        // 1. Mathematics
        if (/distance formula|angle between two non-vertical|slope-intercept|conic section|types of parabolas|parabola|ellipse|hyperbola|circle|trigonometr|law of sines|law of cosines|double-angle|complex number|algebra|arithmetic vs geometric progression|quadratic equation|polar coordinates|homogeneous vs non-homogeneous|order and degree of differential|second-order linear homogeneous ode|differential equation|first-order linear ode|laplace transforms|laplace transform definition|newton-raphson|newton's method for root|trapezoidal rule|simpson’s 1\/3 rule|simpson's rule|numerical integration|algorithm|flowchart|pseudocode|precision limits|matrix|linear algebra|eigenvalue|determinant|vector magnitude|vector dot product|vector cross product|properties of dot|properties of cross|length of a vector|curl of a vector|divergence of a vector|gradient vector|green’s theorem|divergence theorem|stokes’ theorem|l’hôpital|chain rule for differentiation|product and quotient rules|integration by parts|taylor and maclaurin|taylor series|infinite series convergence/i.test(lower) && !/beam deflection|force|stress|strain|truss/i.test(lower)) return 1;

        // 2. Probability and Statistics
        if (/confidence interval|student’s \$t\$-confidence|sample mean and standard error|expected value|sample variance|variance and standard deviation|median of a sample|mode of a sample|central tendenc|dispersion|binomial distribution|standard normal distribution|normal distribution|probability density function|cumulative distribution|student's t-distribution two-sample|one-way analysis of variance|anova|chi-square|null hypothesis|permutations and combinations|bathtub failure curve|simple linear regression|correlation coefficient|least squares|goodness of fit|curve fitting|forecasting error metrics/i.test(lower)) return 2;

        // 3. Chemistry
        if (/galvanic cell|nernst equation|faraday’s law of electrolysis|oxidation|reduction|redox|molarity, molality|solution concentration|ph scale|acids? and bases?|buffer|periodic table|chemical equilibrium constant|chemical compatibility|first-order chemical reaction half-life|photosynthesis|alcohols|selected rules of nomenclature in organic chemistry: alcohols|selected rules of nomenclature in organic chemistry|cellular biology|aldehydes and ketones|alkanes, alkenes, alkynes|ethers, carboxylic/i.test(lower)) return 3;

        // 4. Instrumentation and Controls
        if (/strain gauge gauge factor|first-order sensor dynamic step|second-order sensor natural frequency|temperature sensors: thermocouple|thermocouple seebeck|operational amplifier|op-amp|instrumentation amplifier|schmitt trigger|nyquist-shannon|flip-flop|multiplexers and demultiplexers|two's complement|half-adder and full-adder|binary ripple carry|static cmos inverter|closed-loop feedback control|steady-state error constants|bode plot gain margin/i.test(lower)) return 4;

        // 5. Engineering Ethics and Societal Impacts
        if (/paramount duty to public welfare|code of ethics|pe seal integrity|conflicts of interest|whistleblowing|intellectual property: patents|ergonomic posture/i.test(lower)) return 5;

        // 6. Safety, Health, and Environment
        if (/carcinogens|dose-response|chronic daily intake|excess lifetime cancer|exposure limits|hazard quotient|pressure relief valve sizing|flammability, lfl and ufl|lower and upper flammability|electrical safety: gfci|confined space safety|safety data sheet|signal words|noise pollution|nfpa 704|osha recordable|osha permissible noise|hazop study|osha soil classifications|osha excavation safety/i.test(lower)) return 6;

        // 7. Engineering Economics
        if (/compound interest|nominal vs\. effective annual|effective annual|straight-line depreciation|macrs|book value|benefit-cost|break-even|internal rate of return|simple payback|capitalized cost|bonds|sensitivity analysis|economic order quantity|earned value management|kanban production|bill of materials|exponential smoothing|hierarchy of controls/i.test(lower) || /economics|industrial/i.test(tip)) return 7;

        // 8. Statics
        if (/resolution of a force|concurrent forces|lami's theorem|moments \(couples\)|2d static equilibrium|free body diagram support|two-force and three-force|truss zero-force|method of joints|method of sections|gravity retaining wall|parallel axis theorem|centroid of composite|area moment of inertia|radius of gyration|product of inertia|centroids and area moments|coulomb dry friction|angle of static friction|flat belt friction|power screws lifting|weight and mass/i.test(lower) || /statics/i.test(tip)) return 8;

        // 9. Dynamics
        if (/rectilinear kinematics|constant acceleration motion|relative motion|normal and tangential acceleration|uniform circular motion|instantaneous center of rotation|kennedy's rule|planar rigid body relative velocity|particle kinetics: direct|kinetic friction|planar rigid body equations of motion|newton’s second law for rigid|mass moment of inertia|linear impulse and momentum|angular impulse and momentum|coefficient of restitution|conservation of linear and angular momentum|work-energy principle|kinetic energy|rotational kinetic energy|dynamic friction|sdof undamped natural frequency|damped sdof natural frequency|logarithmic decrement|vibration transmissibility|vibration/i.test(lower) || (/\bdynamics\b/i.test(tip) && !/thermodynamics/i.test(tip))) return 9;

        // 10. Strength of Materials
        if (/differential relationships between load, shear|axial stress and elongation|poisson’s ratio|elastic flexure formula|beam flexure formula|torsion formula|polar moment of inertia|pure torsion of circular shafts|transverse shear stress in beams|maximum shear stress in rectangular|thermal expansion deformation and thermal stress|elastic section modulus|helical compression spring|agma lewis bending|combined axial and bending|beam deflection differential|cantilever beam tip deflection|simply supported beam center deflection|moment-area first theorem|moment-area second theorem|elastic strain energy|analytical in-plane principal stresses|maximum shear stress theory|distortion energy theory|maximum normal stress theory|coulomb-mohr and modified mohr|euler’s critical buckling|slenderness ratio for steel|thin-walled pressure vessel|modified goodman|soderberg|s-n fatigue curve|marin factor|rolling element bearing|cantilever sheet pile|modulus of elasticity vs\. modulus of rigidity|transformation of composite section|theoretical effective-length factors|failure by fatigue/i.test(lower) || (/mechanics of materials|mechanical design/i.test(tip) && !/hardness of a material|failure by creep|failure by fracture/i.test(lower))) return 10;

        // 11. Materials
        if (/binary eutectic phase diagram|iron-carbon microstructures|binary phase diagram lever rule|engineering stress-strain vs|modulus of resilience vs|factor of safety definition|cubic crystal structures|types of fits|first angle vs\. third angle|malleability and ductility|charpy and izod|hardness of a material|thermoplastics vs|peritectic vs|failure by creep|failure by fracture/i.test(lower) || /material/i.test(tip)) return 11;

        // 12. Fluid Mechanics
        if (/newton's law of viscosity|power-law|non-newtonian|surface tension|capillarity|capillary rise height|drag coefficient and lift|reynolds number|schmidt number|speed of sound & mach|hydrostatic pressure distribution|buoyancy and metacentric|hydrostatic center of pressure|archimedes’ principle|bernoulli’s principle|continuity equation|linear impulse-momentum for fluid|modified fluid energy equation|darcy-weisbach|hydraulic diameter for non-circular|laminar flow friction factor|minor head losses in pipe|manning’s equation|pitot tube|venturi meter|orifice meter|orifice discharging freely|net positive suction head|pump hydraulic power|centrifugal pump affinity laws|pump specific speed|viscosity of a fluid|impulse turbine vs/i.test(lower) || (/fluid/i.test(tip) && !/universal vs\. specific gas constant/i.test(lower))) return 12;

        // 13. Basic Electrical Engineering
        if (/ohm’s law and joule|kirchhoff|first-order rc transient|equivalent resistance in series|series rlc resonance|second-order rlc|characteristic roots and damping|equivalent capacitance and inductance|ac power triangle|wheatstone bridge|thevenin’s equivalent|norton’s equivalent|norton's equivalent|norton|poynting vector|ideal transformer|three-phase induction motor|dc motor back-emf|specific resistance of a conductor/i.test(lower) || /electrical/i.test(tip)) return 13;

        // 14. Thermodynamics and Heat Transfer
        if (/zeroth law of thermodynamics|first law of thermodynamics \(closed|second law of thermodynamics \(carnot|ideal gas law equation|van der waals|compressibility factor|mole fraction vs\. mass fraction|isothermal process|steady-flow energy equation|ideal rankine cycle|ideal otto cycle|coefficient of performance \(cop\)|fourier’s law of thermal conduction|critical radius of thermal insulation|newton’s law of cooling|stefan-boltzmann law|biot number vs\. fourier|log mean temperature difference|overall heat transfer coefficient|effectiveness-ntu method|conduction through a plain|conduction through a cylindrical|thermal resistance of an object|pool boiling curve|condensation heat transfer|dry-bulb, wet-bulb|absolute humidity vs\.|psychrometric chart|hvac processes|combustion theoretical air|excess air and theoretical|intensive vs\. extensive|universal vs\. specific gas constant|combustion of methane|steam tables|superheated water/i.test(lower) || /thermodynamics|heat transfer/i.test(tip)) return 14;

        return 1;
    }



// Universal Discipline Definitions and Classifier Functions for ENGG.tv FE Flashcards

const ELECTRICAL_SUBJECTS = [
    { id: 1, name: '1. Mathematics' },
    { id: 2, name: '2. Probability & Statistics' },
    { id: 3, name: '3. Ethics & Professional Practice' },
    { id: 4, name: '4. Engineering Economics' },
    { id: 5, name: '5. Properties of Electrical Materials' },
    { id: 6, name: '6. Circuit Analysis' },
    { id: 7, name: '7. Linear Systems' },
    { id: 8, name: '8. Signal Processing' },
    { id: 9, name: '9. Electronics' },
    { id: 10, name: '10. Power Systems' },
    { id: 11, name: '11. Electromagnetics' },
    { id: 12, name: '12. Control Systems' },
    { id: 13, name: '13. Communications' },
    { id: 14, name: '14. Computer Networks' },
    { id: 15, name: '15. Digital Systems' },
    { id: 16, name: '16. Computer Systems' },
    { id: 17, name: '17. Software Engineering' }
];

function getElectricalSubjectId(title, examTip, description) {
    const lower = (title || '').toLowerCase();
    const tip = (examTip || '').toLowerCase();

    // Specific overrides
    if (/forward rectangular|rectangular rule/i.test(lower)) return 1;
    if (/incremental cost/i.test(lower)) return 4;
    if (/ethical and legal|professional and technical societies/i.test(lower)) return 3;
    if (/geometric mean/i.test(lower)) return 2;
    if (/law of cosines|law of sines|trigonometric/i.test(lower)) return 1;
    if (/attenuation constant and phase constant/i.test(lower)) return 11;
    if (/dirac delta impulse and unit step integration/i.test(lower)) return 7;
    if (/laplace transform time delay property/i.test(lower)) return 7;
    if (/second-order control system step response overshoot/i.test(lower)) return 12;
    if (/biot-savart law for magnetic fields/i.test(lower)) return 11;
    if (/energy stored in inductors and magnetic field density/i.test(lower)) return 11;
    if (/parallel-plate capacitor capacitance and energy density/i.test(lower)) return 11;
    if (/inductive and capacitive reactance and susceptance/i.test(lower)) return 6;
    if (/full-wave bridge rectifier with filter capacitor ripple voltage/i.test(lower)) return 9;

    // 17. Software Engineering
    if (/software engineering|data structures|algorithms/i.test(tip) ||
        /big-o|sorting algorithm|binary search tree|stack and queue|hash table|object-oriented|breadth-first|depth-first|dijkstra|linked list|software development life cycle/i.test(lower)) {
        return 17;
    }

    // 16. Computer Systems
    if (/computer systems|computer architecture|microprocessors|processor design|memory architecture|operating systems|parallel computing|embedded systems/i.test(tip) ||
        /cache memory|hit ratio|pipeline|instruction set|von neumann|harvard architecture|microcontroller|assembly language|interrupt vector|virtual memory|page fault|little-endian|direct memory access|alu /i.test(lower)) {
        return 16;
    }

    // 15. Digital Systems
    if (/digital systems|sequential logic|arithmetic circuits|digital ics/i.test(tip) ||
        /karnaugh map|k-map|de morgan|boolean algebra|multiplexer|demultiplexer|decoder|priority encoder|flip-flop|jk flip-flop|d flip-flop|sr latch|finite state machine|mealy|moore|setup and hold time|clock skew|propagation delay.*logic|two’s complement|full adder|ripple carry/i.test(lower)) {
        return 15;
    }

    // 14. Computer Networks
    if (/computer networks/i.test(tip) ||
        /osi model|tcp\/ip|csma\/cd|ethernet|ip addressing|subnet mask|cidr|routing table|distance-vector|link-state|transport layer|flow control|sliding window|network security|firewall/i.test(lower)) {
        return 14;
    }

    // 13. Communications
    if (/communications/i.test(tip) ||
        /shannon-hartley|channel capacity|amplitude modulation|frequency modulation|phase modulation|am modulation index|frequency deviation|fsk|psk|qam|signal-to-noise|noise figure|friis transmission|multiplexing|tdm|fdm/i.test(lower)) {
        return 13;
    }

    // 12. Control Systems
    if (/control systems|controls|controls: dynamic|controls: frequency/i.test(tip) ||
        /routh-hurwitz|bode plot|gain margin|phase margin|nyquist stability|root locus|state-space|pid controller|lead-lag compensator|steady-state error|system type number|second-order control system step response overshoot|closed-loop transfer function|block diagram reduction/i.test(lower)) {
        return 12;
    }

    // 11. Electromagnetics
    if (/electromagnetics/i.test(tip) ||
        /maxwell’s equations|gauss’s law|biot-savart|ampere’s circuital|faraday’s law of induction|lorenz force|poynting vector|skin depth|characteristic impedance.*transmission line|standing wave ratio|vswr|reflection coefficient|smith chart|parallel-plate capacitor capacitance and energy density|energy stored in inductors and magnetic field density|coulomb’s law|electric dipole/i.test(lower)) {
        return 11;
    }

    // 10. Power Systems
    if (/power systems|power engineering|ac power systems|power:|rotating machines|transformers/i.test(tip) ||
        /power factor correction|synchronous generator|synchronous motor|three-phase induction motor|slip.*induction|per-unit system|symmetrical components|positive sequence|zero sequence|transmission line regulation|complex power|apparent power|transformer turns ratio|short-circuit ratio|dc shunt motor|torque-speed characteristic/i.test(lower)) {
        return 10;
    }

    // 9. Electronics
    if (/electronics|semiconductor electronics|active filters|power supplies|operational amplifiers|bjts|mosfets/i.test(tip) ||
        /operational amplifier|op-amp|inverting op-amp|non-inverting op-amp|summing amplifier|instrumentation amplifier|bjt|bipolar junction|mosfet|threshold voltage|drain current|small-signal hybrid-pi|zener diode|full-wave bridge rectifier|half-wave rectifier|ripple voltage|pn junction diode equation|clamping circuit|clipper circuit|class a amplifier|class b amplifier|cmos inverter/i.test(lower)) {
        return 9;
    }

    // 8. Signal Processing
    if (/signal processing|digital signal processing/i.test(tip) ||
        /nyquist-shannon sampling|aliasing|discrete fourier transform|fast fourier transform|dft|fft|z-transform|region of convergence|bilinear transform|convolution integral|continuous-time fourier transform|impulse response|finite impulse response|fir filter|iir filter/i.test(lower)) {
        return 8;
    }

    // 7. Linear Systems
    if (/linear systems|signals and systems/i.test(tip) ||
        /transfer function|poles and zeros|impulse response and step response|dirac delta impulse and unit step integration|laplace transform time delay property|state-transition matrix|convolution sum|frequency response function/i.test(lower)) {
        return 7;
    }

    // 6. Circuit Analysis
    if (/circuit analysis|electrical circuits|transient circuit|ac circuits|circuit transients/i.test(tip) ||
        /thevenin|norton|kirchhoff|kcl|kvl|maximum power transfer|superposition|mesh current|node voltage|first-order rc|first-order rl|series rlc resonance|parallel rlc|quality factor.*resonance|resonant frequency|inductive and capacitive reactance and susceptance|balanced three-phase|delta-wye|wye-delta|two-port network|impedance parameters|admittance parameters|joule heating/i.test(lower)) {
        return 6;
    }

    // 5. Properties of Electrical Materials
    if (/properties of electrical materials|materials|semiconductor physics/i.test(tip) ||
        /intrinsic semiconductor|carrier concentration|band gap|dielectric constant|dielectric breakdown|permittivity|permeability|resistivity and conductivity|temperature coefficient of resistance|fermi level|drift velocity|hall effect|specific resistance of a conductor/i.test(lower)) {
        return 5;
    }

    // 4. Engineering Economics
    if (/engineering economics|economics/i.test(tip) ||
        /present worth|future worth|capital recovery|uniform series|benefit-cost|internal rate of return|depreciation|macrs|straight-line depreciation|annual worth/i.test(lower)) {
        return 4;
    }

    // 3. Ethics and Professional Practice
    if (/ethics/i.test(tip) ||
        /code of ethics|public health|safety.*welfare|licensure|conflict of interest|whistleblowing|contract/i.test(lower)) {
        return 3;
    }

    // 2. Probability and Statistics
    if (/probability|statistics/i.test(tip) ||
        /central limit|bayes’ theorem|binomial distribution|poisson distribution|normal distribution|standard normal|confidence interval|hypothesis test|linear regression|expected value|variance|standard deviation/i.test(lower)) {
        return 2;
    }

    // 1. Mathematics
    return 1;
}

const CHEMICAL_SUBJECTS = [
    { id: 1, name: '1. Mathematics' },
    { id: 2, name: '2. Probability & Statistics' },
    { id: 3, name: '3. Engineering Sciences' },
    { id: 4, name: '4. Materials Science' },
    { id: 5, name: '5. Chemistry and Biology' },
    { id: 6, name: '6. Fluid Mechanics/Dynamics' },
    { id: 7, name: '7. Thermodynamics' },
    { id: 8, name: '8. Material/Energy Balances' },
    { id: 9, name: '9. Heat Transfer' },
    { id: 10, name: '10. Mass Transfer and Separation' },
    { id: 11, name: '11. Solids Handling' },
    { id: 12, name: '12. Chemical Reaction Engineering' },
    { id: 13, name: '13. Economics' },
    { id: 14, name: '14. Process Design' },
    { id: 15, name: '15. Process Control' },
    { id: 16, name: '16. Safety, Health, and Environment' }
];

function getChemicalSubjectId(title, examTip, description) {
    const lower = (title || '').toLowerCase();
    const tip = (examTip || '').toLowerCase();

    // Overrides
    if (/elastomer|stainless steel|cast iron/i.test(lower)) return 4;
    if (/inversion of a mechanism|kinematic inversion/i.test(lower)) return 3;
    if (/forward rectangular|rectangular rule/i.test(lower)) return 1;
    if (/incremental cost/i.test(lower)) return 13;
    if (/ethical and legal|professional and technical societies/i.test(lower)) return 16;
    if (/law of cosines|law of sines|trigonometric/i.test(lower)) return 1;

    // 16. Safety, Health, and Environment
    if (/hazard quotient|hazard index|gaussian plume|pressure relief valve sizing|hazop|flammability limits|lower and upper flammability|threshold limit value|toxic vapor dispersion|nfpa 704|hierarchy of controls|osha|safety/i.test(lower) || /process safety|safety/i.test(tip)) {
        return 16;
    }

    // 15. Process Control
    if (/process control|process dynamics|pid controller|bode plot|routh-hurwitz|nyquist|closed-loop|feedback control|control valve/i.test(tip) ||
        /transfer function|first-order process|time constant and dead time|pid tuning|ziegler-nichols|control valve sizing/i.test(lower)) {
        return 15;
    }

    // 14. Process Design
    if (/process design|chemical plant design|pinch analysis|composite curve|process flow diagram|piping and instrumentation diagram|p&id|utility heat exchanger network/i.test(tip) ||
        /pinch analysis|heat exchanger network|minimum hot and cold utility|steam economy in multiple-effect|packed tower flooding velocity|six-tenths rule of cost sizing/i.test(lower)) {
        return 14;
    }

    // 13. Economics
    if (/engineering economics|economics|cost estimation|profitability|depreciation|macrs|payback period|internal rate of return|net present value|bare module cost|cepci/i.test(tip) ||
        /capital cost|cepci|guthrie bare module|present worth|future worth|break-even|depreciation|benefit-cost/i.test(lower)) {
        return 13;
    }

    // 12. Chemical Reaction Engineering
    if (/reaction engineering|kinetics|cstr|pfr|plug flow|batch reactor|arrhenius|activation energy|michaelis-menten|catalyst|effectiveness factor|thiele modulus|levenspiel/i.test(tip) ||
        /arrhenius|activation energy|cstr|pfr|plug flow reactor|continuous stirred-tank|batch reactor space time|damköhler number|reaction order|rate law|catalytic effectiveness|thiele modulus|levenspiel plot/i.test(lower)) {
        return 12;
    }

    // 11. Solids Handling
    if (/solids handling|particle|filtration|settling|cyclone|elutriation|fluidization|ergun|packed bed|pneumatic conveying/i.test(tip) ||
        /ergun equation|minimum fluidization velocity|terminal settling velocity|stokes’ law for particle|cake filtration equation|rotary drum filter|sieve analysis|particle size distribution/i.test(lower)) {
        return 11;
    }

    // 10. Mass Transfer and Separation
    if (/mass transfer|separations|distillation|absorption|stripping|mccabe-thiele|fick’s|diffusion|extraction|membrane|adsorption isotherm|freundlich|langmuir/i.test(tip) ||
        /fick’s first law|fick’s second law|equimolar counterdiffusion|mccabe-thiele|relative volatility|minimum reflux ratio|underwood equation|fenske equation|absorption factor|kremser equation|height of a transfer unit|number of transfer units|htu|ntu|liquid-liquid extraction|tie line|lever rule.*extraction|langmuir|freundlich/i.test(lower)) {
        return 10;
    }

    // 9. Heat Transfer
    if (/heat transfer|conduction|convection|radiation|heat exchanger|lmtd|ntu|fourier’s law|nusselt|prandtl|stefan-boltzmann|boiling/i.test(tip) ||
        /fourier’s law of heat conduction|newton’s law of cooling|overall heat transfer coefficient|log mean temperature difference|lmtd|effectiveness-ntu|stefan-boltzmann|view factor|radiation heat transfer|fouling factor|critical radius of insulation|nucleate pool boiling|critical heat flux/i.test(lower)) {
        return 9;
    }

    // 8. Material/Energy Balances
    if (/material and energy balances|material balances|energy balances|recycle|purge|bypass|stoichiometric combustion|excess air/i.test(tip) ||
        /material balance|mass balance|recycle ratio|purge ratio|bypass stream|extent of reaction|atomic species balance|steady-state energy balance|heat of reaction|hess’s law|latent heat of vaporization|single-pass conversion|combustion of methane/i.test(lower)) {
        return 8;
    }

    // 7. Thermodynamics
    if (/thermodynamics|chemical thermodynamics|phase equilibrium|vle|raoult’s|henry’s|antoine|clausius-clapeyron|fugacity|activity coefficient|van der waals|peng-robinson|virial|carnot/i.test(tip) ||
        /raoult’s law|henry’s law|antoine equation|clausius-clapeyron|van der waals equation|redlich-kwong|compressibility factor|gibbs free energy|chemical potential|joule-thomson|carnot efficiency|rankine cycle|refrigeration cycle|fugacity coefficient|activity coefficient|intensive vs\. extensive|universal vs\. specific gas constant|steam tables|superheated water/i.test(lower)) {
        return 7;
    }

    // 6. Fluid Mechanics/Dynamics
    if (/fluid mechanics|transport phenomena|fluid dynamics|pumps|friction factor|darcy-weisbach|bernoulli|hagen-poiseuille/i.test(tip) ||
        /hagen-poiseuille|bernoulli equation|darcy-weisbach|moody diagram|reynolds number|pump npsh|net positive suction head|system head curve|orifice plate|venturi meter|rotameter|drag coefficient|manometer|fluid statics|choked mass flow|viscosity of a fluid/i.test(lower)) {
        return 6;
    }

    // 5. Chemistry and Biology
    if (/chemistry|biology|bioprocessing|organic chemistry|physical chemistry/i.test(tip) ||
        /le chatelier|equilibrium constant|ph and poh|henderson-hasselbalch|buffer solution|solubility product|ksp|galvanic cell|nernst equation|faraday’s law of electrolysis|organic functional groups|sn1 and sn2|enzyme kinetics|monod cell growth|photosynthesis/i.test(lower)) {
        return 5;
    }

    // 4. Materials Science
    if (/materials science|materials|corrosion/i.test(tip) ||
        /lever rule|binary phase diagram|bragg’s law|miller indices|eutectic|yield strength|ultimate tensile|hooke’s law.*materials|tarnishing|galvanic corrosion|crevice corrosion|malleability and ductility|failure by creep|thermoplastics vs|peritectic vs/i.test(lower)) {
        return 4;
    }

    // 3. Engineering Sciences
    if (/engineering sciences|statics|dynamics|mechanics of materials|circuits|electricity/i.test(tip) ||
        /free body diagram|concurrent forces|method of joints|moment of inertia|projectile motion|work-energy|torsion formula|flexure formula|axial stress|shear stress|ohm’s law|kirchhoff/i.test(lower)) {
        return 3;
    }

    // 2. Probability and Statistics
    if (/probability|statistics/i.test(tip) ||
        /central limit|bayes’ theorem|binomial|poisson|normal distribution|hypothesis testing|student’s t-test|confidence interval|linear regression/i.test(lower)) {
        return 2;
    }

    // 1. Mathematics
    return 1;
}

const ENVIRONMENTAL_SUBJECTS = [
    { id: 1, name: '1. Mathematics' },
    { id: 2, name: '2. Probability & Statistics' },
    { id: 3, name: '3. Ethics & Professional Practice' },
    { id: 4, name: '4. Engineering Economics' },
    { id: 5, name: '5. Materials Science' },
    { id: 6, name: '6. Environmental Science and Chemistry' },
    { id: 7, name: '7. Thermodynamics and Phase Equilibrium' },
    { id: 8, name: '8. Fluid Mechanics' },
    { id: 9, name: '9. Water Resources' },
    { id: 10, name: '10. Water and Wastewater Engineering' },
    { id: 11, name: '11. Air Quality and Control' },
    { id: 12, name: '12. Solid and Hazardous Waste' },
    { id: 13, name: '13. Groundwater and Soils' },
    { id: 14, name: '14. Environmental Health and Safety' }
];

function getEnvironmentalSubjectId(title, examTip, description) {
    const lower = (title || '').toLowerCase();
    const tip = (examTip || '').toLowerCase();

    // Overrides
    if (/elastomer|stainless steel|cast iron/i.test(lower)) return 5;
    if (/forward rectangular|rectangular rule/i.test(lower)) return 1;
    if (/incremental cost/i.test(lower)) return 4;
    if (/ethical and legal|professional and technical societies/i.test(lower)) return 3;
    if (/geometric mean/i.test(lower)) return 2;
    if (/law of cosines|law of sines|trigonometric/i.test(lower)) return 1;

    // 14. Environmental Health and Safety
    if (/environmental health|industrial hygiene|radiation protection|toxicology|noise|osha/i.test(tip) ||
        /sound pressure level|decibel addition|noise reduction coefficient|dosimetry|dose-response|ld50|carcinogenic risk|hazard index|hazard quotient|reference dose|radiation half-life|absorbed dose|sievert|gray|\brad\b|\brem\b|osha permissible exposure|time-weighted average twa/i.test(lower)) {
        return 14;
    }

    // 13. Groundwater and Soils
    if (/hydrogeology|groundwater|subsurface|soil remediation|geotechnical/i.test(tip) ||
        /darcy’s law for groundwater|hydraulic conductivity|transmissivity|theis equation|cooper-jacob|dupuit|unconfined aquifer|confined aquifer|drawdown|well cone of depression|retardation factor|contaminant transport|dispersion coefficient|soil vapor extraction|air sparging|pump and treat|permeable reactive barrier|uscs soil classification/i.test(lower)) {
        return 13;
    }

    // 12. Solid and Hazardous Waste
    if (/solid waste|hazardous waste|landfill|remediation/i.test(tip) ||
        /landfill|municipal solid waste|landfill leachate|landfill gas generation|methane generation|rcra|hazardous waste characteristics|toxicity characteristic leaching procedure|tclp|incineration destruction and removal efficiency|dre|clay liner permeability|geomembrane|composting c:n ratio/i.test(lower)) {
        return 12;
    }

    // 11. Air Quality and Control
    if (/air quality|air pollution|climate/i.test(tip) ||
        /gaussian plume|atmospheric dispersion|pasquill-gifford|plume rise|holland equation|cyclone separator cut diameter|baghouse fabric filter|electrostatic precipitator|deutsch-anderson|venturi scrubber|flue gas desulfurization|scrubber absorption|ambient air quality standards|naaqs|ppm to mg\/m3|greenhouse gas global warming potential/i.test(lower)) {
        return 11;
    }

    // 10. Water and Wastewater Engineering
    if (/water quality|water treatment|wastewater|drinking water|disinfection|sludge/i.test(tip) ||
        /streeter-phelps|dissolved oxygen sag|critical deficit|bod|biochemical oxygen demand|ultimate bod|trickling filter|nrc formula|two-film|chick-watson disinfection kinetics|chlorine contact chamber|ct concept|sedimentation basin surface overflow rate|rapid mix velocity gradient|g-value|camp-stein|coagulation|flocculation|dual media filtration|carman-kozeny|activated sludge|aeration tank|mean cell residence time|mcrt|food-to-mass ratio|f\/m ratio|sludge volume index|svi|weir overflow rate|break point chlorination|nitrogen removal|nitrification and denitrification|phosphorus removal/i.test(lower)) {
        return 10;
    }

    // 9. Water Resources
    if (/water resources|hydrology|hydraulics and hydrologic|stormwater/i.test(tip) ||
        /rational method runoff|runoff coefficient|time of concentration|scs curve number|hydrograph|unit hydrograph|manning’s equation for open channel|hydraulic jump|specific energy|froude number|weir equation|sharp-crested weir|v-notch weir|reservoir routing|flood frequency/i.test(lower)) {
        return 9;
    }

    // 8. Fluid Mechanics
    if ((/fluid mechanics|hydraulics|fluid statics|pipe flow/i.test(tip) && !/universal vs\. specific gas constant/i.test(lower)) ||
        /bernoulli equation|darcy-weisbach|friction factor|moody diagram|hazen-williams|pipe network|hardy cross|pump characteristic curve|net positive suction head|npsh|cavitation|fluid viscosity|viscosity of a fluid|hydrostatic pressure|buoyancy|continuity equation/i.test(lower)) {
        return 8;
    }

    // 7. Thermodynamics and Phase Equilibrium
    if ((/thermodynamics|phase equilibrium/i.test(tip) && !/combustion of methane/i.test(lower)) ||
        /ideal gas law|partial pressure|dalton’s law|henry’s law for gas solubility|raoult’s law|vapor pressure|antoine equation|latent heat|enthalpy|entropy|first law of thermodynamics|second law of thermodynamics|intensive vs\. extensive|universal vs\. specific gas constant/i.test(lower)) {
        return 7;
    }

    // 6. Environmental Science and Chemistry
    if (/environmental chemistry|chemistry|water chemistry|ecology/i.test(tip) ||
        /carbonate equilibrium|alkalinity|hardness|calcium carbonate equivalent|ph and poh|henderson-hasselbalch|solubility product constant|ksp|nernst equation|chemical equilibrium constant|freundlich adsorption|langmuir adsorption|monod kinetics|photosynthesis and respiration|nitrogen cycle|phosphorus cycle|combustion of methane/i.test(lower)) {
        return 6;
    }

    // 5. Materials Science
    if (/materials science|materials|corrosion/i.test(tip) ||
        /corrosion rate|galvanic series|passivity|cathodic protection|polymer degradation/i.test(lower)) {
        return 5;
    }

    // 4. Engineering Economics
    if (/engineering economics|economics/i.test(tip) ||
        /present worth|future worth|annual worth|capital recovery|benefit-cost ratio|internal rate of return|payback period|depreciation|macrs|capitalized cost/i.test(lower)) {
        return 4;
    }

    // 3. Ethics and Professional Practice
    if (/ethics/i.test(tip) ||
        /code of ethics|public health, safety|licensure|conflict of interest|whistleblowing|environmental ethics/i.test(lower)) {
        return 3;
    }

    // 2. Probability and Statistics
    if (/probability|statistics/i.test(tip) ||
        /central limit|probability distribution|normal distribution|student’s t|confidence interval|hypothesis test|linear regression|correlation coefficient|variance|standard deviation/i.test(lower)) {
        return 2;
    }

    // 1. Mathematics
    return 1;
}

const INDUSTRIAL_SUBJECTS = [
    { id: 1, name: '1. Mathematics' },
    { id: 2, name: '2. Engineering Sciences' },
    { id: 3, name: '3. Ethics & Professional Practice' },
    { id: 4, name: '4. Engineering Economics' },
    { id: 5, name: '5. Probability & Statistics' },
    { id: 6, name: '6. Modeling and Computations' },
    { id: 7, name: '7. Industrial Management' },
    { id: 8, name: '8. Manufacturing, Production, and Service Systems' },
    { id: 9, name: '9. Facilities and Logistics' },
    { id: 10, name: '10. Human Factors, Ergonomics, and Safety' },
    { id: 11, name: '11. Work Design' },
    { id: 12, name: '12. Quality' },
    { id: 13, name: '13. Systems Engineering, Analysis, and Design' }
];

function getIndustrialSubjectId(title, examTip, description) {
    const lower = (title || '').trim().toLowerCase();
    const tip = (examTip || '').toLowerCase();

    // Priority overrides
    if (/elastomer|stainless steel|cast iron|inversion of a mechanism|kinematic inversion/i.test(lower)) return 2;
    if (/forward rectangular|rectangular rule/i.test(lower)) return 1;
    if (/incremental cost/i.test(lower)) return 4;
    if (/ethical and legal|professional and technical societies/i.test(lower)) return 3;
    if (/law of cosines|law of sines|trigonometric/i.test(lower)) return 1;
    if (/vector cross product|vector dot product|vector magnitude/i.test(lower)) {
        return 1;
    }
    if (/chronic daily intake|excess lifetime cancer|exposure limits|hazard quotient|toxicology|noise pollution|permissible noise/i.test(lower) || /environmental health|hygiene|safety/i.test(tip)) {
        return 10;
    }
    if (/poynting vector|centrifugal pump|retaining wall|engineering stress-strain|modulus of resilience|first angle vs\. third/i.test(lower)) {
        return 2;
    }
    if (/rolling element bearing/i.test(lower)) {
        return 13;
    }

    // 13. Systems Engineering, Analysis, and Design
    if (/systems engineering|reliability engineering|decision analysis|\breliability\b/i.test(tip) ||
        /fault tree|\bfmea\b|decision tree|monetary value|utility theory|\breliability\b|standby redundancy|k-out-of-n|\bmtbf\b|\bmttf\b|bathtub curve/i.test(lower)) {
        return 13;
    }

    // 12. Quality
    if (/quality|six sigma|statistical process control|\bspc\b/i.test(tip) ||
        /shewhart|control chart|x-bar|r chart|p-chart|c-chart|u-chart|process capability|\bcp\b|\bcpk\b|\bpp\b|\bppk\b|control limit|\bdmaic\b|operating characteristic|\baql\b|gage r&r/i.test(lower)) {
        return 12;
    }

    // 11. Work Design
    if (/work design|work measurement|methods engineering|time study/i.test(tip) ||
        /time study|standard time|normal time|observed time|performance rating|allowance factor|predetermined motion|methods-time|\bmtm\b|work sampling|learning curve/i.test(lower)) {
        return 11;
    }

    // 10. Human Factors, Ergonomics, and Safety
    if (/ergonomics|human factors|industrial safety|safety/i.test(tip) ||
        /niosh|lifting|biomechanic|l5\/s1|anthropometric|\brula\b|metabolic|noise exposure|\bdba\b|hierarchy of controls|osha|hazard/i.test(lower)) {
        return 10;
    }

    // 9. Facilities and Logistics
    if (/facilities|logistics|supply chain|warehouse/i.test(tip) ||
        /center of gravity|rectilinear|euclidean distance|layout planning|from-to chart|assembly line balancing|cycle time|balance delay|automated guided vehicle|\bagv\b|material handling/i.test(lower)) {
        return 9;
    }

    // 8. Manufacturing, Production, and Service Systems
    if (/production|inventory|manufacturing|forecasting|lean|operations|scheduling/i.test(tip) ||
        /economic order quantity|\beoq\b|\bepq\b|reorder point|safety stock|exponential smoothing|moving average|tracking signal|\bmrp\b|bill of materials|\bbom\b|johnson’s rule|kanban|takt time|just-in-time|\bsmed\b|setup reduction|overall equipment effectiveness|\boee\b|dispatching rule|available-to-promise|\batp\b|inventory cost/i.test(lower)) {
        return 8;
    }

    // 7. Industrial Management
    if (/project management|\bcpm\b|management|cost accounting/i.test(tip) ||
        /critical path|\bcpm\b|\bpert\b|crashing|earned value|cost variance|schedule variance|standard costing/i.test(lower)) {
        return 7;
    }

    // 6. Modeling and Computations
    if (/operations research|queueing|queuing|simulation|linear programming|stochastic/i.test(tip) ||
        /little’s law|m\/m\/|linear programming|simplex|graphical lp|dual problem|shadow price|transportation problem|assignment problem|hungarian|markov|transition matrix|steady-state|monte carlo/i.test(lower)) {
        return 6;
    }

    // 5. Probability and Statistics
    if (/probability|statistics|design of experiments|\bdoe\b/i.test(tip) ||
        /central limit|bayes|binomial|poisson|exponential distribution|normal distribution|sample mean|sample variance|confidence interval|hypothesis test|student’s t|chi-square|anova|linear regression|factorial design/i.test(lower)) {
        return 5;
    }

    // 4. Engineering Economics
    if (/engineering economics|economics/i.test(tip) ||
        /present worth|future worth|annual worth|capital recovery|uniform gradient|internal rate|benefit-cost|depreciation|macrs|capitalized cost|breakeven/i.test(lower)) {
        return 4;
    }

    // 3. Ethics and Professional Practice
    if (/ethics/i.test(tip) ||
        /code of ethics|public safety|licensure|whistleblowing|conflict of interest/i.test(lower)) {
        return 3;
    }

    // 2. Engineering Sciences
    if (/statics|dynamics|mechanics of materials|electricity|circuits|thermodynamics|geotechnical/i.test(tip) ||
        /rigid bod|free body|truss|centroid|moment of inertia|kinematic|work-energy|stress and strain|hooke|shear and moment|ohm’s law|kirchhoff|malleability and ductility|failure by fatigue|failure by creep|charpy and izod|hardness of a material|thermoplastics vs/i.test(lower)) {
        return 2;
    }

    // 1. Mathematics
    return 1;
}

const DISCIPLINE_SUBJECT_CONFIG = {
    'Mechanical': { list: MECHANICAL_SUBJECTS, getSubjectId: getMechanicalSubjectId, defaultName: '1. Mathematics' },
    'Civil': { list: CIVIL_SUBJECTS, getSubjectId: getCivilSubjectId, defaultName: '1. Mathematics & Statistics' },
    'Other': { list: OTHER_SUBJECTS, getSubjectId: getOtherSubjectId, defaultName: '1. Mathematics' },
    'Electrical and Computer': { list: ELECTRICAL_SUBJECTS, getSubjectId: getElectricalSubjectId, defaultName: '1. Mathematics' },
    'Chemical': { list: CHEMICAL_SUBJECTS, getSubjectId: getChemicalSubjectId, defaultName: '1. Mathematics' },
    'Environmental': { list: ENVIRONMENTAL_SUBJECTS, getSubjectId: getEnvironmentalSubjectId, defaultName: '1. Mathematics' },
    'Industrial': { list: INDUSTRIAL_SUBJECTS, getSubjectId: getIndustrialSubjectId, defaultName: '1. Mathematics' }
};


    // =========================================================================
    // FE Rapid Flashcard Subject & Chapter Classification (Option A: Megamenu)
    // =========================================================================
    function getCardChapter(card, disc, subjectId) {
        if (card.chapter) return card.chapter;
        const text = (card.title + ' ' + (card.examTip || '') + ' ' + (card.description || '')).toLowerCase();

        // 1. Mathematics
        if (subjectId === 1) {
            if (/differential equation|particular integral|complementary function|cauchy-euler|homogeneous equation|separable|integrating factor|laplace transform|wronskian|undetermined coefficients|initial value problem|boundary value|ode/i.test(text)) {
                return 'Differential Equations';
            }
            if (/matrix|matrices|eigenvalue|eigenvector|determinant|cramer|vector dot|vector cross|linear algebra|rank of matrix|inverse matrix/i.test(text)) {
                return 'Linear Algebra';
            }
            if (/derivative|integral|integration|limit|calculus|taylor series|maclaurin|l'hopital|curvature|gradient|divergence|curl|chain rule|power rule|product rule|quotient rule|maxima and minima|partial derivative|inflection point|definite integral|indefinite integral/i.test(text)) {
                return 'Calculus';
            }
            if (/ellipse|parabola|hyperbola|circle|conic|straight line|slope|perpendicular|distance between|coordinates|polar coordinates|cartesian|tangent to curve|analytic geometry|foci|directrix|eccentricity/i.test(text)) {
                return 'Analytic Geometry';
            }
            if (/numerical|algorithm|iteration|newton-raphson|bisection|euler's method|trapezoidal rule|simpson/i.test(text)) {
                return 'Numerical Methods';
            }
            return 'Math Basics';
        }

        // 2. Probability & Statistics
        if (subjectId === 2) {
            if (/regression|least squares|correlation coefficient|curve fitting/i.test(text)) return 'Regression & Curve Fitting';
            if (/hypothesis|t-test|z-test|confidence interval|p-value|significance/i.test(text)) return 'Hypothesis Testing';
            if (/permutation|combination|counting/i.test(text)) return 'Permutations & Combinations';
            if (/normal distribution|binomial|poisson|probability density|expected value|variance|standard deviation/i.test(text)) return 'Distributions & Expected Values';
            return 'Laws of Probability';
        }

        // 3. Ethics & Professional Practice
        if (subjectId === 3) {
            if (/intellectual property|patent|copyright|trade secret/i.test(text)) return 'Intellectual Property';
            if (/public health|safety|welfare|whistleblowing/i.test(text)) return 'Public Health & Safety';
            return 'Codes of Ethics';
        }

        // 4. Engineering Economics
        if (subjectId === 4) {
            if (/break-even|payback/i.test(text)) return 'Break-even Analysis';
            if (/capitalized cost|perpetuity/i.test(text)) return 'Capitalized Costs';
            if (/inflation|depreciation/i.test(text)) return 'Inflation & Depreciation';
            if (/annual compounding|effective rate|nominal rate/i.test(text)) return 'Compounding Rates';
            return 'Time Value of Money';
        }

        // 5. Electricity & Magnetism
        if (subjectId === 5) {
            if (/ac circuit|impedance|phasor|power factor|reactive power/i.test(text)) return 'AC Circuits';
            if (/capacitor|inductor|rc circuit|rl circuit|rlc circuit/i.test(text)) return 'Capacitors & Inductors';
            if (/three-phase|wye|delta/i.test(text)) return 'Three-phase Power';
            if (/transformer|mutual inductance/i.test(text)) return 'Transformers';
            if (/motor|generator|torque-speed/i.test(text)) return 'Motors & Generators';
            return 'Electrical Fundamentals';
        }

        // 6. Statics
        if (subjectId === 6) {
            if (/truss|method of joints|method of sections|zero force/i.test(text)) return 'Statically Determinate Truss';
            if (/friction|impending slip|belt friction|screw thread|angle of repose/i.test(text)) return 'Static Friction';
            if (/centroid|center of gravity|first moment/i.test(text)) return 'Centroids';
            if (/moment of inertia|parallel axis|radius of gyration/i.test(text)) return 'Moment of Inertia';
            if (/moment|couple|torque/i.test(text)) return 'Moments & Couples';
            return 'Equilibrium of Rigid Bodies';
        }

        // 7. Dynamics & Vibrations
        if (subjectId === 7) {
            if (/vibration|natural frequency|damping|resonance|sdof/i.test(text)) return 'Vibrations';
            if (/impulse|momentum|collision|restitution/i.test(text)) return 'Impulse & Momentum';
            if (/work-energy|kinetic energy|potential energy|conservation of energy/i.test(text)) return 'Work-Energy Principles';
            if (/rigid body|rotation|instantaneous center|rolling without slip/i.test(text)) return 'Kinematics & Kinetics of Rigid Bodies';
            return 'Kinematics of Particles';
        }

        // 8. Mechanics of Materials
        if (subjectId === 8) {
            if (/mohr|principal stress|shear stress|stress transformation/i.test(text)) return 'Mohr\'s Circle & Stress States';
            if (/beam|shear diagram|moment diagram|flexure formula|bending stress/i.test(text)) return 'Beams & Bending Loads';
            if (/torsion|torsional shear|polar moment/i.test(text)) return 'Torsion';
            if (/column|buckling|euler buckling/i.test(text)) return 'Columns & Buckling';
            if (/pressure vessel|thin-walled|hoop stress/i.test(text)) return 'Pressure Vessels';
            if (/thermal deformation|thermal stress/i.test(text)) return 'Thermal Deformations';
            return 'Uniaxial Stress-Strain';
        }

        // 9. Material Properties & Processing
        if (subjectId === 9) {
            if (/phase diagram|eutectic|heat treat|austenite|martensite/i.test(text)) return 'Phase Diagrams & Heat Treating';
            if (/corrosion|galvanic|oxidation/i.test(text)) return 'Corrosion & Degradation';
            if (/failure mechanism|fatigue|creep|fracture toughness|sn curve/i.test(text)) return 'Failure Mechanisms';
            if (/ferrous|steel|cast iron|nonferrous|aluminum|brass/i.test(text)) return 'Ferrous & Nonferrous Metals';
            return 'Material Properties & Testing';
        }

        // 10. Fluid Mechanics
        if (subjectId === 10) {
            if (/pipe flow|head loss|darcy|friction factor|moody|minor loss|internal flow/i.test(text)) return 'Internal Flow & Pipe Networks';
            if (/manometer|buoyancy|hydrostatic|pressure distribution/i.test(text)) return 'Fluid Statics';
            if (/bernoulli|continuity|energy equation|one-dimensional/i.test(text)) return 'One-Dimensional Fluid Flow';
            if (/mach number|compressible|isentropic flow|shock wave/i.test(text)) return 'Compressible Flow';
            if (/pump|turbine|scaling laws|specific speed/i.test(text)) return 'Fluid Machinery & Pumps';
            if (/reynolds|dimensionless|dimensional analysis|buckingham/i.test(text)) return 'Dimensional Analysis';
            return 'Fluid Properties';
        }

        // 11. Thermodynamics
        if (subjectId === 11) {
            if (/carnot|brayton|rankine|otto|diesel|cycle/i.test(text)) return 'Power & Refrigeration Cycles';
            if (/first law|closed system|open system|steady flow/i.test(text)) return 'First Law of Thermodynamics';
            if (/second law|entropy|clausius|kelvin-planck|irreversibility/i.test(text)) return 'Second Law & Entropy';
            if (/ideal gas|pvt|equation of state|compressibility factor/i.test(text)) return 'Properties of Ideal Gases & Pure Substances';
            if (/psychrometric|humidity|dew point|wet bulb/i.test(text)) return 'Psychrometrics';
            return 'Thermodynamic Processes';
        }

        // 12. Heat Transfer
        if (subjectId === 12) {
            if (/conduction|fourier|thermal resistance|composite wall/i.test(text)) return 'Conduction';
            if (/convection|nusselt|prandtl|heat transfer coefficient/i.test(text)) return 'Convection';
            if (/radiation|stefan-boltzmann|emissivity|view factor|blackbody/i.test(text)) return 'Radiation';
            if (/heat exchanger|lmtd|ntu/i.test(text)) return 'Heat Exchangers';
            return 'Conduction & Thermal Resistance';
        }

        // 13. Measurements & Controls
        if (subjectId === 13) {
            if (/bode|root locus|transfer function|block diagram|feedback|stability|pid|control/i.test(text)) return 'Control Systems';
            if (/sensor|transducer|thermocouple|strain gauge/i.test(text)) return 'Sensors & Transducers';
            if (/uncertainty|error propagation/i.test(text)) return 'Measurement Uncertainty';
            return 'Dynamic System Response';
        }

        // 14. Mechanical Design & Analysis
        if (subjectId === 14) {
            if (/spring|helical spring|spring constant/i.test(text)) return 'Springs';
            if (/bearing|journal bearing|ball bearing|roller bearing/i.test(text)) return 'Bearings';
            if (/gear|gear train|pinion|spur gear|power transmission/i.test(text)) return 'Power Transmission & Gears';
            if (/bolt|rivet|weld|joining/i.test(text)) return 'Fasteners & Joining Methods';
            if (/failure theory|von mises|tresca|goodman|soderberg/i.test(text)) return 'Static & Fatigue Failure Theories';
            if (/power screw|lead screw/i.test(text)) return 'Power Screws';
            return 'Machine Element Analysis';
        }

        return 'Core Topics';
    }

    let cachedHierarchy = null;
    let megamenuActiveSubjectId = 1;

    function buildDisciplineHierarchy(fullDeck, actualDisc) {
        const config = DISCIPLINE_SUBJECT_CONFIG[actualDisc];
        if (!config) return null;

        const subjectList = config.list;
        const getSubjectFn = config.getSubjectId;

        const hierarchy = {
            discipline: actualDisc,
            totalCards: fullDeck.length,
            subjects: []
        };

        const subjectMap = {};
        subjectList.forEach(sub => {
            subjectMap[sub.id] = {
                id: sub.id,
                name: sub.name,
                total: 0,
                chapters: {}
            };
        });

        fullDeck.forEach(c => {
            const sId = c.subjectId || getSubjectFn(c.title, c.examTip, c.description);
            const ch = c.chapter || getCardChapter(c, actualDisc, sId);
            c.subjectId = sId;
            c.chapter = ch;
            if (subjectMap[sId]) {
                subjectMap[sId].total++;
                if (!subjectMap[sId].chapters[ch]) {
                    subjectMap[sId].chapters[ch] = {
                        count: 0,
                        topicsMap: {},
                        topics: []
                    };
                }
                subjectMap[sId].chapters[ch].count++;
                const top = (c.title || '').trim();
                if (top && !subjectMap[sId].chapters[ch].topicsMap[top]) {
                    subjectMap[sId].chapters[ch].topicsMap[top] = true;
                    subjectMap[sId].chapters[ch].topics.push(top);
                }
            }
        });

        hierarchy.subjects = subjectList.map(sub => {
            const data = subjectMap[sub.id];
            const chList = Object.keys(data.chapters).map(chName => ({
                name: chName,
                count: data.chapters[chName].count,
                topics: data.chapters[chName].topics || []
            }));
            chList.sort((a, b) => b.count - a.count);
            return {
                id: sub.id,
                name: sub.name,
                total: data.total,
                chapterCount: chList.length,
                chapters: chList
            };
        });

        return hierarchy;
    }

    function updateMegamenuTriggerLabel(hierarchy) {
        const label = document.getElementById('fc-megamenu-label');
        if (!label || !hierarchy) return;

        if (currentSubjectFilter === 'all' || !currentSubjectFilter) {
            label.textContent = `All Subjects (${hierarchy.totalCards})`;
            return;
        }

        if (typeof currentSubjectFilter === 'string' && currentSubjectFilter.includes(':')) {
            const [subIdStr, chapterName] = currentSubjectFilter.split(':');
            const targetSub = hierarchy.subjects.find(s => s.id === Number(subIdStr));
            if (!targetSub) {
                label.textContent = `All Subjects (${hierarchy.totalCards})`;
                return;
            }
            const cleanSubName = targetSub.name.replace(/^\d+\.\s*/, '');
            if (!chapterName || chapterName === 'all') {
                label.textContent = `${cleanSubName} (${targetSub.total})`;
            } else {
                const chObj = targetSub.chapters.find(c => c.name === chapterName);
                const count = chObj ? chObj.count : 0;
                label.textContent = `${cleanSubName} > ${chapterName} (${count})`;
            }
        } else {
            const targetSub = hierarchy.subjects.find(s => s.id === Number(currentSubjectFilter));
            if (targetSub) {
                const cleanSubName = targetSub.name.replace(/^\d+\.\s*/, '');
                label.textContent = `${cleanSubName} (${targetSub.total})`;
            } else {
                label.textContent = `All Subjects (${hierarchy.totalCards})`;
            }
        }
    }

    function highlightFlashcardSearchMatch(text, query) {
        if (!query || !text) return text;
        const qClean = query.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (!qClean) return text;
        try {
            const regex = new RegExp('(' + qClean + ')', 'gi');
            return text.replace(regex, '<mark class="bg-amber-300/90 dark:bg-amber-400/50 text-slate-900 dark:text-amber-100 px-0.5 rounded font-bold">$1</mark>');
        } catch (e) {
            return text;
        }
    }

    function renderMegamenuSubjects(filterQuery = '') {
        const listEl = document.getElementById('fc-megamenu-subjects-list');
        if (!listEl || !cachedHierarchy) return;

        const q = (filterQuery || '').toLowerCase().trim();
        const subjects = cachedHierarchy.subjects;
        let html = '';

        if (q) {
            // Count total matching chapters & topics across syllabus
            let totalMatchingChapters = 0;
            let totalMatchingTopics = 0;
            subjects.forEach(sub => {
                sub.chapters.forEach(ch => {
                    const chMatches = ch.name.toLowerCase().includes(q) || sub.name.toLowerCase().includes(q);
                    const matchingTops = ch.topics ? ch.topics.filter(t => t.toLowerCase().includes(q)) : [];
                    if (chMatches || matchingTops.length > 0) {
                        totalMatchingChapters++;
                        totalMatchingTopics += (matchingTops.length > 0 ? matchingTops.length : 1);
                    }
                });
            });

            const isAllResultsActive = (!megamenuActiveSubjectId || megamenuActiveSubjectId === 'all_results');

            html += `
                <div onclick="window.setMegamenuActiveSubject('all_results')" class="flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-all border ${isAllResultsActive ? 'bg-gradient-to-r from-[#be0055] to-pink-600 text-white font-bold shadow-md shadow-pink-500/20 border-pink-500' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'}">
                    <div class="flex items-center gap-2 min-w-0">
                        <span class="material-symbols-outlined text-[17px] ${isAllResultsActive ? 'text-white' : 'text-[#be0055] dark:text-pink-400'}">search_check</span>
                        <span class="text-xs truncate font-bold">All Matching Topics (${totalMatchingTopics})</span>
                    </div>
                    <span class="px-2 py-0.5 rounded-md text-[10px] font-bold ${isAllResultsActive ? 'bg-white/20 text-white' : 'bg-pink-500/10 text-[#be0055] dark:text-pink-300'}">${totalMatchingChapters} chaps</span>
                </div>
            `;

            subjects.forEach(sub => {
                let subMatchingChapters = 0;
                let subMatchingTopics = 0;
                sub.chapters.forEach(ch => {
                    const chMatches = ch.name.toLowerCase().includes(q) || sub.name.toLowerCase().includes(q);
                    const matchingTops = ch.topics ? ch.topics.filter(t => t.toLowerCase().includes(q)) : [];
                    if (chMatches || matchingTops.length > 0) {
                        subMatchingChapters++;
                        subMatchingTopics += (matchingTops.length > 0 ? matchingTops.length : 1);
                    }
                });

                if (subMatchingChapters === 0) return;

                const isSubActive = (megamenuActiveSubjectId === sub.id);

                html += `
                    <div class="group/sub rounded-xl transition-all border ${isSubActive ? 'bg-pink-500/10 border-pink-500/40 text-[#be0055] dark:text-pink-300 shadow-sm' : 'border-transparent hover:bg-slate-100/80 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-200'}">
                        <div onclick="event.stopPropagation(); window.setMegamenuActiveSubject(${sub.id}, event)" onmouseenter="if(window.innerWidth>=640){ window.setMegamenuActiveSubject(${sub.id}, event); }" class="flex items-center justify-between p-2.5 cursor-pointer">
                            <div class="flex items-center gap-2 min-w-0">
                                <span class="material-symbols-outlined text-[16px] ${isSubActive ? 'text-[#be0055] dark:text-pink-400' : 'text-slate-400'}">folder</span>
                                <span class="text-xs font-semibold truncate ${isSubActive ? 'text-[#be0055] dark:text-pink-300 font-bold' : ''}">${highlightFlashcardSearchMatch(sub.name, q)}</span>
                            </div>
                            <div class="flex items-center gap-1.5 shrink-0">
                                <span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#be0055] text-white">${subMatchingTopics} topics</span>
                                <span class="material-symbols-outlined text-[16px] text-slate-400 transition-transform ${isSubActive ? 'rotate-90 sm:rotate-0' : ''}">chevron_right</span>
                            </div>
                        </div>

                        <!-- Mobile Inline Accordion with Matching Topics -->
                        <div class="sm:hidden px-3 pb-3 pt-1 space-y-2 border-t border-slate-200/40 dark:border-slate-800/40 ${isSubActive ? 'block' : 'hidden'}">
                            <div class="grid grid-cols-1 gap-1.5 pt-1">
                                ${sub.chapters.map(ch => {
                                    const chMatches = ch.name.toLowerCase().includes(q);
                                    const matchingTops = ch.topics ? ch.topics.filter(t => t.toLowerCase().includes(q)) : [];
                                    if (!chMatches && matchingTops.length === 0) return '';
                                    return `
                                        <div class="rounded-xl border transition-all overflow-hidden border-pink-500/80 bg-pink-500/10 shadow-sm">
                                            <div data-sub-id="${sub.id}" data-chap="${encodeURIComponent(ch.name)}" onclick="window.selectFlashcardSubjectChapterFromEl(this)" class="p-2.5 text-xs flex items-center justify-between cursor-pointer font-bold text-[#be0055] dark:text-pink-300">
                                                <div class="flex items-center gap-1.5 min-w-0">
                                                    <span class="material-symbols-outlined text-[15px] text-[#be0055] dark:text-pink-400 shrink-0">menu_book</span>
                                                    <span class="truncate">${highlightFlashcardSearchMatch(ch.name, q)}</span>
                                                </div>
                                                <span class="text-[10px] font-bold px-1.5 py-0.5 rounded ml-2 shrink-0 bg-[#be0055] text-white">${ch.count}</span>
                                            </div>
                                            ${ch.topics && ch.topics.length > 0 ? `
                                                <div class="px-2.5 pb-2 pt-0.5 space-y-1 border-t border-slate-100 dark:border-slate-800/60">
                                                    ${ch.topics.map(top => {
                                                        const isMatch = top.toLowerCase().includes(q);
                                                        return `
                                                            <div data-sub-id="${sub.id}" data-chap="${encodeURIComponent(ch.name)}" data-topic="${encodeURIComponent(top)}" onclick="event.stopPropagation(); window.selectFlashcardTopicFromEl(this)" class="flex items-center gap-1.5 text-[11px] py-1 px-1.5 rounded cursor-pointer transition-all ${isMatch ? 'bg-pink-500/20 text-[#be0055] dark:text-pink-200 font-bold' : 'text-slate-500 dark:text-slate-400 hover:text-[#be0055]'}">
                                                                <span class="w-1.5 h-1.5 rounded-full ${isMatch ? 'bg-[#be0055]' : 'bg-slate-300'} shrink-0"></span>
                                                                <span class="truncate">${highlightFlashcardSearchMatch(top, q)}</span>
                                                                ${isMatch ? '<span class="ml-auto text-[9px] px-1 rounded bg-[#be0055] text-white font-bold">Topic Match</span>' : ''}
                                                            </div>
                                                        `;
                                                    }).join('')}
                                                </div>
                                            ` : ''}
                                        </div>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    </div>
                `;
            });

        } else {
            // Normal browsing (no query)
            const isAllSelected = (currentSubjectFilter === 'all' || !currentSubjectFilter);
            html += `
                <div onclick="window.selectFlashcardSubjectChapter('all', 'all')" class="flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-all border ${isAllSelected ? 'bg-pink-500/15 border-pink-500/50 text-[#be0055] dark:text-pink-300 font-bold shadow-sm' : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'}">
                    <div class="flex items-center gap-2 min-w-0">
                        <span class="material-symbols-outlined text-[17px] ${isAllSelected ? 'text-[#be0055] dark:text-pink-400' : 'text-slate-400'}">apps</span>
                        <span class="text-xs truncate font-bold">All Subjects (Complete Deck)</span>
                    </div>
                    <span class="px-2 py-0.5 rounded-md text-[10px] font-bold ${isAllSelected ? 'bg-[#be0055] text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}">${cachedHierarchy.totalCards}</span>
                </div>
            `;

            subjects.forEach(sub => {
                const isSubActive = (megamenuActiveSubjectId === sub.id);
                const isSubFiltered = (
                    (typeof currentSubjectFilter === 'string' && currentSubjectFilter.startsWith(`${sub.id}:`)) ||
                    String(currentSubjectFilter) === String(sub.id)
                );

                html += `
                    <div class="group/sub rounded-xl transition-all border ${isSubActive ? 'bg-pink-500/10 border-pink-500/40 text-[#be0055] dark:text-pink-300' : 'border-transparent hover:bg-slate-100/80 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-200'}">
                        <div onclick="event.stopPropagation(); window.setMegamenuActiveSubject(${sub.id}, event)" onmouseenter="if(window.innerWidth>=640){ window.setMegamenuActiveSubject(${sub.id}, event); }" class="flex items-center justify-between p-2.5 cursor-pointer">
                            <div class="flex items-center gap-2 min-w-0">
                                <span class="material-symbols-outlined text-[16px] ${isSubFiltered ? 'text-[#be0055] dark:text-pink-400' : 'text-slate-400'}">folder</span>
                                <span class="text-xs font-semibold truncate ${isSubFiltered ? 'text-[#be0055] dark:text-pink-300 font-bold' : ''}">${sub.name}</span>
                            </div>
                            <div class="flex items-center gap-1.5 shrink-0">
                                <span class="px-2 py-0.5 rounded-md text-[10px] font-bold ${isSubFiltered ? 'bg-[#be0055] text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}">${sub.total}</span>
                                <span class="material-symbols-outlined text-[16px] text-slate-400 transition-transform ${isSubActive ? 'rotate-90 sm:rotate-0' : ''}">chevron_right</span>
                            </div>
                        </div>

                        <!-- Mobile Inline Accordion with Chapters and Topics -->
                        <div class="sm:hidden px-3 pb-3 pt-1 space-y-1.5 border-t border-slate-200/40 dark:border-slate-800/40 ${isSubActive ? 'block' : 'hidden'}">
                            <div data-sub-id="${sub.id}" data-chap="all" onclick="window.selectFlashcardSubjectChapterFromEl(this)" class="p-2 rounded-lg text-xs font-semibold flex items-center justify-between bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 cursor-pointer hover:bg-pink-500/20">
                                <span>All Chapters in ${sub.name.replace(/^\d+\.\s*/, '')}</span>
                                <span class="text-[10px] font-bold bg-[#be0055] text-white px-1.5 py-0.5 rounded">${sub.total}</span>
                            </div>
                            <div class="grid grid-cols-1 gap-1.5 pt-1">
                                ${sub.chapters.map(ch => {
                                    const isChActive = (currentSubjectFilter === `${sub.id}:${ch.name}`);
                                    return `
                                        <div class="rounded-xl border transition-all overflow-hidden ${isChActive ? 'border-pink-500 bg-pink-500/10 shadow-sm' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60'}">
                                            <div data-sub-id="${sub.id}" data-chap="${encodeURIComponent(ch.name)}" onclick="window.selectFlashcardSubjectChapterFromEl(this)" class="p-2.5 text-xs flex items-center justify-between cursor-pointer font-bold ${isChActive ? 'text-[#be0055] dark:text-pink-300' : 'text-slate-800 dark:text-slate-100'}">
                                                <div class="flex items-center gap-1.5 min-w-0">
                                                    <span class="material-symbols-outlined text-[15px] ${isChActive ? 'text-[#be0055] dark:text-pink-400' : 'text-slate-400'} shrink-0">menu_book</span>
                                                    <span class="truncate">${ch.name}</span>
                                                </div>
                                                <span class="text-[10px] font-bold px-1.5 py-0.5 rounded ml-2 shrink-0 ${isChActive ? 'bg-[#be0055] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}">${ch.count}</span>
                                            </div>
                                            ${ch.topics && ch.topics.length > 0 ? `
                                                <div class="px-2.5 pb-2 pt-0.5 space-y-1 border-t border-slate-100 dark:border-slate-800/60">
                                                    ${ch.topics.map(top => `
                                                        <div data-sub-id="${sub.id}" data-chap="${encodeURIComponent(ch.name)}" data-topic="${encodeURIComponent(top)}" onclick="event.stopPropagation(); window.selectFlashcardTopicFromEl(this)" class="flex items-center gap-1.5 text-[11px] py-1 px-1.5 rounded cursor-pointer text-slate-500 dark:text-slate-400 hover:text-[#be0055] hover:bg-pink-500/10 transition-all">
                                                            <span class="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 shrink-0"></span>
                                                            <span class="truncate">${top}</span>
                                                        </div>
                                                    `).join('')}
                                                </div>
                                            ` : ''}
                                        </div>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    </div>
                `;
            });
        }

        listEl.innerHTML = html;
    }

    function renderMegamenuChapters(filterQuery = '') {
        const panelEl = document.getElementById('fc-megamenu-chapters-panel');
        if (!panelEl || !cachedHierarchy) return;

        const q = (typeof filterQuery === 'string' ? filterQuery : (document.getElementById('fc-megamenu-search')?.value || '')).toLowerCase().trim();
        const subjects = cachedHierarchy.subjects;

        let displayChapters = [];
        let isGlobalSearch = false;
        let headerTitle = '';
        let headerSubtitle = '';

        if (q) {
            if (!megamenuActiveSubjectId || megamenuActiveSubjectId === 'all_results') {
                isGlobalSearch = true;
                // Gather matching chapters across ALL subjects
                subjects.forEach(sub => {
                    sub.chapters.forEach(ch => {
                        const chMatches = ch.name.toLowerCase().includes(q) || sub.name.toLowerCase().includes(q);
                        const matchingTops = ch.topics ? ch.topics.filter(t => t.toLowerCase().includes(q)) : [];
                        if (chMatches || matchingTops.length > 0) {
                            displayChapters.push({
                                ...ch,
                                subId: sub.id,
                                subjectName: sub.name,
                                matchingTopics: matchingTops
                            });
                        }
                    });
                });
                headerTitle = `Search Results for "${filterQuery}"`;
                headerSubtitle = `Found ${displayChapters.length} matching chapter(s) across rapid deck`;
            } else {
                const sub = subjects.find(s => s.id === megamenuActiveSubjectId) || subjects[0];
                sub.chapters.forEach(ch => {
                    const chMatches = ch.name.toLowerCase().includes(q) || sub.name.toLowerCase().includes(q);
                    const matchingTops = ch.topics ? ch.topics.filter(t => t.toLowerCase().includes(q)) : [];
                    if (chMatches || matchingTops.length > 0) {
                        displayChapters.push({
                            ...ch,
                            subId: sub.id,
                            subjectName: sub.name,
                            matchingTopics: matchingTops
                        });
                    }
                });
                headerTitle = `"${filterQuery}" in ${sub.name}`;
                headerSubtitle = `${displayChapters.length} matching chapter(s)`;
            }
        } else {
            // Normal browsing (no search query)
            const sub = subjects.find(s => s.id === megamenuActiveSubjectId) || subjects[0];
            if (!sub) {
                panelEl.innerHTML = '<div class="text-xs text-slate-400 p-4 text-center">No chapters found for this subject</div>';
                return;
            }
            displayChapters = sub.chapters.map(ch => ({
                ...ch,
                subId: sub.id,
                subjectName: sub.name,
                matchingTopics: []
            }));
            headerTitle = sub.name;
            headerSubtitle = `${sub.chapterCount} Chapters • ${sub.total} Rapid Flashcards`;
        }

        let html = `
            <div class="mb-3 pb-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                    <h4 class="text-xs font-bold text-slate-900 dark:text-white">${headerTitle}</h4>
                    <p class="text-[11px] text-slate-500 dark:text-slate-400">${headerSubtitle}</p>
                </div>
                ${!q ? `
                    <button type="button" data-sub-id="${megamenuActiveSubjectId}" data-chap="all" onclick="window.selectFlashcardSubjectChapterFromEl(this)" class="px-2 py-1 text-[11px] font-bold rounded-lg border transition-all cursor-pointer border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-pink-500 hover:text-[#be0055]">
                        All Chapters (${cachedHierarchy.totalCards})
                    </button>
                ` : ''}
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        `;

        if (!displayChapters || displayChapters.length === 0) {
            html += `
                <div class="col-span-3 p-8 text-center text-xs text-slate-400">
                    <span class="material-symbols-outlined text-[32px] text-slate-300 dark:text-slate-600 block mb-2">search_off</span>
                    No flashcard topics or chapters matching "<strong>${filterQuery}</strong>". Try searching for another concept or formula.
                </div>
            `;
        } else {
            displayChapters.forEach(ch => {
                const subId = ch.subId;
                const subName = ch.subjectName;
                const isChSelected = (currentSubjectFilter === `${subId}:${ch.name}`);
                const matchingTops = ch.matchingTopics || [];
                const otherTops = ch.topics ? ch.topics.filter(t => !matchingTops.includes(t)) : [];

                html += `
                    <div class="rounded-xl border transition-all flex flex-col group overflow-hidden shadow-sm hover:shadow-md ${matchingTops.length > 0 ? 'border-pink-500/70 bg-pink-500/[0.04] dark:bg-pink-950/20' : (isChSelected ? 'bg-pink-500/[0.08] dark:bg-pink-950/30 border-pink-500 shadow-pink-500/10' : 'bg-white dark:bg-slate-900/80 border-slate-200 dark:border-slate-800/80 hover:border-pink-500/50 hover:bg-pink-50/20 dark:hover:bg-slate-900')}">
                        <!-- Chapter Header (Direct click opens chapter) -->
                        <div data-sub-id="${subId}" data-chap="${encodeURIComponent(ch.name)}" onclick="window.selectFlashcardSubjectChapterFromEl(this)" class="p-3 pb-2.5 flex items-center justify-between gap-2 cursor-pointer border-b border-slate-100 dark:border-slate-800/60 bg-slate-50/60 dark:bg-slate-800/40 hover:bg-pink-500/10 transition-colors" title="Open ${ch.name}">
                            <div class="min-w-0 flex-1">
                                ${isGlobalSearch ? `<span class="text-[9px] font-black uppercase tracking-wider text-[#be0055] dark:text-pink-400 block truncate mb-0.5">${highlightFlashcardSearchMatch(subName, q)}</span>` : ''}
                                <div class="flex items-center gap-1.5 min-w-0">
                                    <span class="material-symbols-outlined text-[16px] text-[#be0055] dark:text-pink-400 shrink-0">menu_book</span>
                                    <span class="text-xs font-bold truncate group-hover:text-[#be0055] dark:group-hover:text-pink-300 text-slate-900 dark:text-white transition-colors">${highlightFlashcardSearchMatch(ch.name, q)}</span>
                                </div>
                            </div>
                            <div class="flex items-center gap-1 shrink-0">
                                ${matchingTops.length > 0 ? `
                                    <span class="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-pink-500 text-white flex items-center gap-0.5 shadow-sm" title="${matchingTops.length} matching topics">
                                        <span class="material-symbols-outlined text-[11px]">bolt</span>${matchingTops.length}
                                    </span>
                                ` : ''}
                                <span class="px-2 py-0.5 rounded-lg text-[10px] font-black shrink-0 ${isChSelected ? 'bg-[#be0055] text-white' : 'bg-pink-500/10 text-[#be0055] dark:text-pink-300 border border-pink-500/20'}">${ch.count} cards</span>
                            </div>
                        </div>

                        <!-- Topics List under Chapter -->
                        <div class="p-2.5 pt-2 flex flex-col gap-1 flex-1">
                            <!-- Matched Topics First (Highlighted) -->
                            ${matchingTops.map(top => `
                                <div data-sub-id="${subId}" data-chap="${encodeURIComponent(ch.name)}" data-topic="${encodeURIComponent(top)}" onclick="event.stopPropagation(); window.selectFlashcardTopicFromEl(this)" class="flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] bg-pink-500/15 dark:bg-pink-950/40 text-[#be0055] dark:text-pink-200 font-bold border border-pink-500/30 cursor-pointer hover:bg-pink-500/25 transition-all shadow-xs" title="Click to open topic: ${top}">
                                    <span class="material-symbols-outlined text-[13px] text-[#be0055] dark:text-pink-400 shrink-0">check_circle</span>
                                    <span class="truncate flex-1">${highlightFlashcardSearchMatch(top, q)}</span>
                                    <span class="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-[#be0055] text-white shrink-0">Topic Match</span>
                                </div>
                            `).join('')}

                            <!-- Other Topics in Chapter -->
                            ${otherTops.map(top => `
                                <div data-sub-id="${subId}" data-chap="${encodeURIComponent(ch.name)}" data-topic="${encodeURIComponent(top)}" onclick="event.stopPropagation(); window.selectFlashcardTopicFromEl(this)" class="flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] text-slate-600 dark:text-slate-400 hover:text-[#be0055] dark:hover:text-pink-300 hover:bg-pink-50/50 dark:hover:bg-pink-950/20 cursor-pointer transition-all">
                                    <span class="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 shrink-0"></span>
                                    <span class="truncate" title="${top}">${top}</span>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                `;
            });
        }

        html += `</div>`;
        panelEl.innerHTML = html;
    }

    window.setMegamenuActiveSubject = function(subId, event) {
        if (event) {
            try { event.stopPropagation(); } catch (e) {}
        }
        megamenuActiveSubjectId = subId;
        const q = (document.getElementById('fc-megamenu-search')?.value || '');
        renderMegamenuSubjects(q);
        renderMegamenuChapters(q);
    };

    window.selectFlashcardSubjectChapterFromEl = function(el) {
        if (!el) return;
        const subId = el.getAttribute('data-sub-id') || 'all';
        const chap = decodeURIComponent(el.getAttribute('data-chap') || '');
        const topic = decodeURIComponent(el.getAttribute('data-topic') || '');
        window.selectFlashcardSubjectChapter(subId, chap, topic);
    };

    window.selectFlashcardTopicFromEl = function(el) {
        if (!el) return;
        const subId = el.getAttribute('data-sub-id') || 'all';
        const chap = decodeURIComponent(el.getAttribute('data-chap') || '');
        const topic = decodeURIComponent(el.getAttribute('data-topic') || '');
        window.selectFlashcardSubjectChapter(subId, chap, topic);
    };

    window.selectFlashcardSubjectChapter = function(subId, chapterName, targetCardTitle) {
        if (subId === 'all') {
            currentSubjectFilter = 'all';
        } else if (chapterName === 'all') {
            currentSubjectFilter = String(subId);
        } else {
            currentSubjectFilter = `${subId}:${chapterName}`;
        }
        closeMegamenu();
        openFlashcardStudio(currentDiscipline, currentMode, currentSubjectFilter, targetCardTitle);
    };

    function openMegamenu() {
        const trigger = document.getElementById('fc-megamenu-trigger');
        const dropdown = document.getElementById('fc-megamenu-dropdown');
        const backdrop = document.getElementById('fc-megamenu-backdrop');
        if (!dropdown || !trigger) return;

        const rect = trigger.getBoundingClientRect();
        const isMobile = window.innerWidth < 640;

        if (isMobile) {
            dropdown.style.top = `${Math.min(rect.bottom + 8, window.innerHeight - 480)}px`;
            dropdown.style.left = '8px';
            dropdown.style.right = '8px';
            dropdown.style.width = 'auto';
            dropdown.style.maxHeight = '82vh';
        } else {
            const dropdownWidth = Math.min(1240, window.innerWidth - 32);
            let left = Math.max(16, (window.innerWidth - dropdownWidth) / 2);
            dropdown.style.top = `${Math.min(rect.bottom + 8, window.innerHeight - 580)}px`;
            dropdown.style.left = `${left}px`;
            dropdown.style.right = 'auto';
            dropdown.style.width = `${dropdownWidth}px`;
            dropdown.style.maxHeight = '85vh';
        }

        if (backdrop) backdrop.classList.remove('hidden');
        dropdown.classList.remove('hidden');
        requestAnimationFrame(() => {
            if (backdrop) backdrop.classList.remove('opacity-0');
            dropdown.classList.remove('opacity-0', 'scale-95');
            dropdown.classList.add('opacity-100', 'scale-100');
        });

        const searchInput = document.getElementById('fc-megamenu-search');
        if (searchInput) {
            searchInput.value = '';
            searchInput.focus();
        }
    }

    function closeMegamenu() {
        const dropdown = document.getElementById('fc-megamenu-dropdown');
        const backdrop = document.getElementById('fc-megamenu-backdrop');
        if (!dropdown) return;

        dropdown.classList.remove('opacity-100', 'scale-100');
        dropdown.classList.add('opacity-0', 'scale-95');
        if (backdrop) backdrop.classList.add('opacity-0');

        setTimeout(() => {
            dropdown.classList.add('hidden');
            if (backdrop) backdrop.classList.add('hidden');
        }, 200);
    }

    function syncSubjectSelectVisibility() {
        const trigger = document.getElementById('fc-megamenu-trigger');
        const legacySelect = document.getElementById('fc-subject-select');
        const actualDisc = (currentDiscipline === 'current' || !currentDiscipline) 
            ? getActiveDiscipline() 
            : currentDiscipline;
        const hasSubjects = (actualDisc !== 'all' && Boolean(DISCIPLINE_SUBJECT_CONFIG[actualDisc]));

        if (hasSubjects) {
            if (trigger) {
                trigger.classList.remove('hidden');
                trigger.classList.add('flex');
            }
        } else {
            if (trigger) {
                trigger.classList.remove('flex');
                trigger.classList.add('hidden');
            }
            if (legacySelect) legacySelect.classList.add('hidden');
        }
    }

    function updateSubjectSelectOptions(fullDeck, actualDisc) {
        const config = DISCIPLINE_SUBJECT_CONFIG[actualDisc];
        if (!config) {
            const trigger = document.getElementById('fc-megamenu-trigger');
            if (trigger) trigger.classList.add('hidden');
            return;
        }

        cachedHierarchy = buildDisciplineHierarchy(fullDeck, actualDisc);
        if (!cachedHierarchy) return;

        if (typeof currentSubjectFilter === 'string' && currentSubjectFilter.includes(':')) {
            megamenuActiveSubjectId = Number(currentSubjectFilter.split(':')[0]) || 1;
        } else if (currentSubjectFilter && currentSubjectFilter !== 'all') {
            megamenuActiveSubjectId = Number(currentSubjectFilter) || 1;
        }

        updateMegamenuTriggerLabel(cachedHierarchy);

        const discBadge = document.getElementById('fc-megamenu-discipline-badge');
        if (discBadge) discBadge.textContent = actualDisc;
        const totalCountEl = document.getElementById('fc-megamenu-total-count');
        if (totalCountEl) totalCountEl.textContent = cachedHierarchy.totalCards;

        renderMegamenuSubjects();
        renderMegamenuChapters();

        const select = document.getElementById('fc-subject-select');
        if (select) {
            let html = `<option value="all">All Subjects (${cachedHierarchy.totalCards} Cards)</option>`;
            cachedHierarchy.subjects.forEach(sub => {
                html += `<option value="${sub.id}">${sub.name} (${sub.total})</option>`;
            });
            select.innerHTML = html;
            select.value = (typeof currentSubjectFilter === 'string' && currentSubjectFilter.includes(':'))
                ? currentSubjectFilter.split(':')[0]
                : currentSubjectFilter;
        }
    }

    // Get active discipline from app or localStorage
    function getActiveDiscipline() {
        if (typeof window.getActiveMotivationDiscipline === 'function') {
            return window.getActiveMotivationDiscipline();
        }
        return localStorage.getItem('enggtv_discipline') || 'Mechanical';
    }

    // Build the theorem queue for current session
    function buildSessionQueue(disc, mode, subjectFilter = 'all') {
        const datasets = window.THEOREMS_BY_DISCIPLINE || {};
        let actualDisc = disc;
        if (disc === 'current' || !disc) {
            actualDisc = getActiveDiscipline();
        }

        let allTheorems = [];
        if (disc === 'all') {
            Object.keys(datasets).forEach(d => {
                (datasets[d] || []).forEach(t => allTheorems.push({ ...t, disc: d }));
            });
        } else {
            allTheorems = (datasets[actualDisc] || []).map(t => ({ ...t, disc: actualDisc }));
        }

        // Only include flashcards that have videos associated with them
        allTheorems = allTheorems.filter(card => Boolean(card && card.videoUrl));

        // Tag cards with subject information according to NCEES CBT specifications
        const config = DISCIPLINE_SUBJECT_CONFIG[actualDisc];
        if (config) {
            allTheorems.forEach(card => {
                card.subjectId = config.getSubjectId(card.title, card.examTip, card.description);
                const subObj = config.list.find(s => s.id === card.subjectId);
                card.subjectName = subObj ? subObj.name : config.defaultName;
                card.chapter = getCardChapter(card, actualDisc, card.subjectId);
            });

            // Apply subject and chapter filter if selected
            if (subjectFilter && subjectFilter !== 'all') {
                if (typeof subjectFilter === 'string' && subjectFilter.includes(':')) {
                    const [subIdStr, chapterName] = subjectFilter.split(':');
                    const targetSubId = Number(subIdStr);
                    allTheorems = allTheorems.filter(card => {
                        if (card.subjectId !== targetSubId) return false;
                        if (!chapterName || chapterName === 'all') return true;
                        return card.chapter === chapterName;
                    });
                } else {
                    const targetSubId = Number(subjectFilter);
                    if (!isNaN(targetSubId)) {
                        allTheorems = allTheorems.filter(card => card.subjectId === targetSubId);
                    }
                }
            }
        }

        return allTheorems;
    }

    // Render current card state
        // =========================================================================
    // Instant Image Preloader & Decoded Memory Cache (Eliminates Flashcard Lag)
    // =========================================================================
    const preloadedImageCache = new Map();

    function preloadCardImage(url) {
        if (!url || preloadedImageCache.has(url)) return;
        const img = new Image();
        img.decoding = 'async';
        img.loading = 'eager';
        img.src = url;
        preloadedImageCache.set(url, img);
        if (img.decode) {
            img.decode().catch(() => {});
        }
    }

    function preloadAdjacentCardImages(index, lookaheadCount = 6) {
        if (!currentDeck || !currentDeck.length) return;
        const total = currentDeck.length;
        // Preload upcoming lookaheadCount cards (primary navigation direction)
        for (let offset = 1; offset <= lookaheadCount; offset++) {
            const nextIdx = (index + offset) % total;
            const nextCard = currentDeck[nextIdx];
            if (nextCard && nextCard.imageUrl) {
                preloadCardImage(nextCard.imageUrl);
            }
        }
        // Preload previous 2 cards (backward navigation)
        for (let offset = 1; offset <= 2; offset++) {
            const prevIdx = (index - offset + total) % total;
            const prevCard = currentDeck[prevIdx];
            if (prevCard && prevCard.imageUrl) {
                preloadCardImage(prevCard.imageUrl);
            }
        }
    }

    // Format flashcard formula: Semantic Clause Splitting (Logical Multi-Line Breaking)
    // 1. Splits on display blocks and top-level statement semicolons (;)
    // 2. In long clauses (>= 48 chars), splits at top-level equality (=, \approx) or separators (\quad, \qquad)
    // to prevent formulas from shrinking to tiny unreadable font heights in one line.
    function formatFlashcardFormula(formulaStr) {
        if (!formulaStr) return '';
        const str = String(formulaStr).trim();

        // Extract individual $$...$$ display equation blocks
        let rawBlocks = [];
        const blockMatches = str.match(/\$\$[\s\S]*?\$\$/g);
        if (blockMatches && blockMatches.length > 0) {
            rawBlocks = blockMatches.map(b => b.replace(/^\$\$|\$\$$/g, '').trim());
        } else {
            rawBlocks = [str.replace(/^\$+|\$+$/g, '').trim()];
        }

        const clauses = [];

        rawBlocks.forEach(block => {
            block = block.replace(/[\r\n]+/g, ' ').trim();
            if (!block) return;

            let cur = '';
            let envDepth = 0;
            let braceDepth = 0;
            let bracketDepth = 0;
            let parenDepth = 0;
            let i = 0;

            while (i < block.length) {
                if (block.startsWith('\\begin{', i)) {
                    envDepth++;
                    cur += '\\begin{';
                    i += 7;
                    continue;
                }
                if (block.startsWith('\\end{', i)) {
                    envDepth = Math.max(0, envDepth - 1);
                    cur += '\\end{';
                    i += 5;
                    continue;
                }

                const ch = block[i];
                if (ch === '{') braceDepth++;
                else if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);
                else if (ch === '[') bracketDepth++;
                else if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);
                else if (ch === '(') parenDepth++;
                else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);

                // Split strictly at top-level statement boundaries:
                // Semicolon (;) outside any brackets, parens, or LaTeX environments, excluding LaTeX spacing like \;
                if (envDepth === 0 && braceDepth === 0 && bracketDepth === 0 && parenDepth === 0) {
                    if (ch === ';' && (i === 0 || block[i - 1] !== '\\')) {
                        const trimmed = cur.trim();
                        if (trimmed) clauses.push(trimmed);
                        cur = '';
                        i++;
                        while (block.startsWith('\\quad', i) || block[i] === ' ') {
                            if (block.startsWith('\\quad', i)) i += 5;
                            else i++;
                        }
                        continue;
                    }
                }

                cur += ch;
                i++;
            }

            if (cur.trim()) {
                clauses.push(cur.trim());
            }
        });

        // Helper: Split an individual long clause (>= 48 chars) at a natural mathematical breakpoint
        // so it renders on multiple lines at 100% full font size without horizontal scaling.
        function splitClauseIfLong(clause) {
            const s = clause.trim();
            if (s.length < 48) return [s];

            // Don't split if already inside an explicit multi-line or tabular LaTeX environment
            if (s.includes('\\begin{cases}') || s.includes('\\begin{aligned}') || s.includes('\\begin{matrix}') || s.includes('\\begin{array}')) {
                return [s];
            }

            let envDepth = 0, braceDepth = 0, bracketDepth = 0, parenDepth = 0;
            const candidates = [];

            let i = 0;
            while (i < s.length) {
                if (s.startsWith('\\begin{', i)) { envDepth++; i += 7; continue; }
                if (s.startsWith('\\end{', i)) { envDepth = Math.max(0, envDepth - 1); i += 5; continue; }

                const ch = s[i];
                if (ch === '{') braceDepth++;
                else if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);
                else if (ch === '[') bracketDepth++;
                else if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);
                else if (ch === '(') parenDepth++;
                else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);

                if (envDepth === 0 && braceDepth === 0 && bracketDepth === 0 && parenDepth === 0) {
                    if (s.startsWith('\\qquad', i) && !/[a-zA-Z]/.test(s[i + 6] || '')) {
                        candidates.push({ index: i, len: 6, type: 'sep' });
                    } else if (s.startsWith('\\quad', i) && !/[a-zA-Z]/.test(s[i + 5] || '')) {
                        candidates.push({ index: i, len: 5, type: 'sep' });
                    } else if (ch === '=' && s[i + 1] !== '=' && (i === 0 || s[i - 1] !== '=') && (i === 0 || s[i - 1] !== '\\')) {
                        candidates.push({ index: i, len: 1, type: 'eq' });
                    } else if (s.startsWith('\\approx', i) && !/[a-zA-Z]/.test(s[i + 7] || '')) {
                        candidates.push({ index: i, len: 7, type: 'rel' });
                    } else if (s.startsWith('\\equiv', i) && !/[a-zA-Z]/.test(s[i + 6] || '')) {
                        candidates.push({ index: i, len: 6, type: 'rel' });
                    }
                }
                i++;
            }

            if (candidates.length === 0) return [s];

            // Priority 1: Spacing separators (\quad, \qquad)
            const seps = candidates.filter(c => c.type === 'sep');
            if (seps.length > 0) {
                const mid = s.length / 2;
                seps.sort((a, b) => Math.abs(a.index - mid) - Math.abs(b.index - mid));
                const best = seps[0];
                const p1 = s.substring(0, best.index).trim();
                const p2 = s.substring(best.index + best.len).trim();
                if (p1 && p2) {
                    const sub2 = splitClauseIfLong(p2);
                    return [p1, ...sub2];
                }
            }

            // Priority 2: Equality or relation operators (=, \approx, etc.)
            const eqs = candidates.filter(c => c.type === 'eq' || c.type === 'rel');
            if (eqs.length > 0) {
                const mid = s.length / 2;
                eqs.sort((a, b) => Math.abs(a.index - mid) - Math.abs(b.index - mid));
                const best = eqs[0];
                const p1 = s.substring(0, best.index + best.len).trim();
                const p2 = s.substring(best.index + best.len).trim();
                if (p1 && p2) {
                    const sub2 = splitClauseIfLong(p2);
                    return [p1, ...sub2];
                }
            }

            return [s];
        }

        const cleanedClauses = [];
        clauses.forEach(c => {
            let s = c.trim();
            s = s.replace(/;+$/, '').trim();
            s = s.replace(/^(\\quad|\s)+|(\\quad|\s)+$/g, '').trim();
            if (s) {
                const parts = splitClauseIfLong(s);
                cleanedClauses.push(...parts);
            }
        });

        return cleanedClauses.map(clause => `<div class="fc-formula-row">$$${clause}$$</div>`).join('');
    }

    function renderCard() {
        const headerNotesControls = document.getElementById('header-notes-controls');
        if (headerNotesControls) {
            headerNotesControls.classList.add('hidden');
            headerNotesControls.classList.remove('flex');
        }
        if (typeof window.closeNotesMegamenu === 'function') {
            window.closeNotesMegamenu();
        }
        const modal = document.getElementById('fe-flashcards-modal');
        const cardEl = document.getElementById('flashcard-studio-card');
        const paneFc = document.getElementById('study-pane-flashcards');
        const paneNotes = document.getElementById('study-pane-notes');
        if (paneFc) paneFc.classList.remove('hidden');
        if (paneNotes) paneNotes.classList.add('hidden');
        if (!modal) return;
        if (modal.classList.contains('hidden') && modal.style.display !== 'flex') return;

        const summaryView = document.getElementById('fc-summary-view');
        const cardTrigger = document.getElementById('fc-card-trigger');
        const ratingDock = document.getElementById('fc-rating-dock');

        if (!currentDeck || currentDeck.length === 0) {
            if (cardTrigger) cardTrigger.classList.add('hidden');
            return;
        }

        if (cardTrigger) cardTrigger.classList.remove('hidden');
        if (summaryView) summaryView.classList.add('hidden');
        if (ratingDock) ratingDock.classList.remove('hidden');

        // Circular wrap-around bounds check
        if (currentIndex < 0) currentIndex = currentDeck.length - 1;
        if (currentIndex >= currentDeck.length) currentIndex = 0;

        const card = currentDeck[currentIndex];
        // Lookahead Preloader: Warm up upcoming card images in the background
        preloadAdjacentCardImages(currentIndex, 6);
        isFlipped = true;
        const inner = document.getElementById('fc-flip-inner');
        if (inner) inner.classList.remove('flipped');

        // Update Header Progress
        const progressText = document.getElementById('fc-progress-text');
        const progressBar = document.getElementById('fc-session-progress-bar');

        if (progressText) progressText.textContent = `Card ${currentIndex + 1} of ${currentDeck.length}`;
        if (progressBar) {
            const pct = Math.round(((currentIndex + 1) / currentDeck.length) * 100);
            progressBar.style.width = `${Math.max(2, pct)}%`;
        }

        // Card Front Fields
        const cardDisc = document.getElementById('fc-card-discipline');
        const cardLvl = document.getElementById('fc-card-level-badge');
        const frontPrompt = document.getElementById('fc-front-prompt-label');
        const frontTitle = document.getElementById('fc-front-title');
        const frontFormulaView = document.getElementById('fc-front-formula-view');
        const frontHint = document.getElementById('fc-front-hint');

        if (cardDisc) {
            if (card.subjectName) {
                cardDisc.textContent = `${card.disc} FE Focus • ${card.subjectName}`;
            } else {
                cardDisc.textContent = `${card.disc || getActiveDiscipline()} FE Focus`;
            }
        }
        if (cardLvl) {
            cardLvl.textContent = `#${currentIndex + 1} of ${currentDeck.length}`;
            cardLvl.className = 'hidden'; cardLvl.style.display = 'none';
        }

        if (currentMode === 'identify') {
            if (frontPrompt) frontPrompt.textContent = 'Identify this Governing Principle:';
            if (frontTitle) frontTitle.classList.add('hidden');
            if (frontFormulaView) {
                frontFormulaView.classList.remove('hidden');
                frontFormulaView.innerHTML = formatFlashcardFormula(card.formula);
            }
            if (frontHint) {
                frontHint.innerHTML = 'What is the name of this theorem, and what FE topic does it govern?';
            }
            triggerMathTypeset([frontFormulaView]);
        } else {
            if (frontPrompt) frontPrompt.textContent = 'Recall the Governing Equation:';
            if (frontTitle) {
                frontTitle.classList.remove('hidden');
                frontTitle.innerHTML = card.title || '';
            }
            if (frontFormulaView) frontFormulaView.classList.add('hidden');
            if (frontHint) {
                const cleanSnippet = (card.description || '').replace(/\$\$[\s\S]*?\$\$/g, '').trim();
                frontHint.innerHTML = cleanSnippet || 'What is the mathematical equation, key variables, and assumptions?';
            }
            triggerMathTypeset([frontTitle, frontHint]);
        }

        // Responsive Front Blueprint Image Setup (Visible on Desktop/Laptop/Tablet, Hidden on Mobile Phones)
        const hasImage = Boolean(card.imageUrl);
        const frontGrid = document.getElementById('fc-front-grid');
        const frontTextCol = document.getElementById('fc-front-text-col');
        const frontImgCol = document.getElementById('fc-front-image-col');
        const frontImg = document.getElementById('fc-front-image');
        const frontImgContainer = document.getElementById('fc-front-image-container');
        const frontCaptionText = document.getElementById('fc-front-caption-text');

        if (hasImage) {
            if (frontImgCol) {
                frontImgCol.classList.remove('hidden');
                frontImgCol.className = 'hidden md:flex md:col-span-5 flex-col items-center justify-center shrink-0 w-full transition-all duration-300';
            }
            if (frontGrid) {
                frontGrid.className = 'w-full max-w-6xl grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-10 items-center justify-center transition-all duration-300';
            }
            if (frontTextCol) {
                frontTextCol.className = 'w-full md:col-span-7 flex flex-col items-center md:items-start text-center md:text-left gap-3 transition-all duration-300';
            }
            if (frontImg) {
                frontImg.alt = card.imageTitle || card.title || 'Technical Diagram';
                frontImg.decoding = 'async';
                frontImg.loading = 'eager';

                const cached = preloadedImageCache.get(card.imageUrl);
                const isAlreadyLoaded = (frontImg.src && frontImg.src.endsWith(card.imageUrl) && frontImg.complete && frontImg.naturalWidth > 0) ||
                                        (cached && cached.complete && cached.naturalWidth > 0);

                if (isAlreadyLoaded) {
                    frontImg.src = card.imageUrl;
                    frontImg.classList.remove('opacity-0');
                    frontImg.classList.add('opacity-100');
                } else {
                    frontImg.classList.remove('opacity-100');
                    frontImg.classList.add('opacity-0');
                    frontImg.onload = function() {
                        frontImg.classList.remove('opacity-0');
                        frontImg.classList.add('opacity-100');
                    };
                    frontImg.src = card.imageUrl;
                }
            }
            if (frontCaptionText) {
                frontCaptionText.textContent = card.imageTitle || 'Technical Illustration Blueprint';
            }
            if (frontImgContainer) {
                frontImgContainer.onclick = function(e) {
                    if (e && e.stopPropagation) e.stopPropagation();
                    openBlueprintLightbox(e);
                };
            }
        } else {
            if (frontImgCol) {
                frontImgCol.className = 'hidden';
            }
            if (frontGrid) {
                frontGrid.className = 'w-full max-w-5xl flex flex-col items-center justify-center text-center gap-4 transition-all duration-300';
            }
            if (frontTextCol) {
                frontTextCol.className = 'w-full flex flex-col items-center justify-center text-center gap-3 transition-all duration-300';
            }
            if (frontImg) {
                frontImg.removeAttribute('src');
            }
        }

        // Card Back Fields
        const backTitle = document.getElementById('fc-back-title');
        const backFormula = document.getElementById('fc-back-formula');
        const backDesc = document.getElementById('fc-back-desc');
        const backTip = document.getElementById('fc-back-tip');

        if (backTitle) backTitle.innerHTML = card.title || '';
        if (backFormula) backFormula.innerHTML = formatFlashcardFormula(card.formula);
        if (backDesc) backDesc.innerHTML = card.description || '';
        if (backTip) backTip.innerHTML = card.examTip || '';

        // Typeset back math directly on every card render
        const backEls = [backFormula, backDesc, backTip, backTitle].filter(Boolean);
        triggerMathTypeset(backEls);
        setTimeout(() => triggerMathTypeset(backEls), 50);
        setTimeout(() => triggerMathTypeset(backEls), 200);

        // Responsive Media Layout on Back
        const hasVideo = Boolean(card.videoUrl);
        const backColVideo = document.getElementById('fc-back-col-video');
        const backColPrimary = document.getElementById('fc-back-col-primary');
        const mediaSwitcher = document.getElementById('fc-media-switcher');
        const mediaStaticHeader = document.getElementById('fc-media-static-header');
        const headerIcon = document.getElementById('fc-media-header-icon');
        const headerLabel = document.getElementById('fc-media-header-label');
        const videoDur = document.getElementById('fc-back-video-duration');
        const backVideo = document.getElementById('fc-back-video');
        const backImg = document.getElementById('fc-back-image');
        const backVideoContainer = document.getElementById('fc-back-video-container');
        const backImgContainer = document.getElementById('fc-back-image-container');

        function resolveVideoUrl(url) {
            if (!url) return '';
            if (url.startsWith('assets/videos/') || url.includes('raw.githubusercontent.com')) {
                const filename = url.split('/').pop();
                const decoded = decodeURIComponent(filename);
                const rel = `assets/videos/${encodeURI(decoded)}`;
                if (typeof window !== 'undefined' && window.location.hostname.endsWith('github.io')) {
                    return `https://raw.githubusercontent.com/pacificocean11/Engg-Prep/main/${rel}`;
                }
                return rel;
            }
            return url;
        }

        function setFlashcardVideoSource(videoUrl) {
            const backVideo = document.getElementById('fc-back-video');
            const driveFrame = document.getElementById('fc-back-drive-frame');
            if (!videoUrl) {
                if (backVideo) {
                    backVideo.pause();
                    backVideo.removeAttribute('src');
                    backVideo.load();
                    backVideo.classList.add('hidden');
                }
                if (driveFrame) {
                    driveFrame.src = '';
                    driveFrame.classList.add('hidden');
                }
                return;
            }

            const isLocalHost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || window.location.protocol === 'file:';
            
            // On localhost, all local files exist. On live GitHub Pages, only files uploaded to the repository exist.
            const hasLocalMp4 = isLocalHost 
                ? (videoUrl.startsWith('assets/videos/') || Boolean(card && card.mp4File)) 
                : Boolean(card && card.isUploadedToGithub);

            const driveUrl = (card && card.driveUrl) || (videoUrl.includes('drive.google.com') ? videoUrl : '');
            let driveId = '';
            if (driveUrl) {
                const m = driveUrl.match(/(?:\/file\/d\/|[?&]id=|\/api\/drive-stream\/)([a-zA-Z0-9_-]+)/);
                if (m) driveId = m[1];
            }

            if (hasLocalMp4) {
                // Native MP4 is available (works on localhost, and on GitHub Pages via relative path)
                const cleanUrl = resolveVideoUrl(videoUrl);
                if (driveFrame) {
                    driveFrame.src = '';
                    driveFrame.classList.add('hidden');
                }
                if (backVideo) {
                    backVideo.classList.remove('hidden');
                    backVideo.src = cleanUrl;
                    backVideo.load();

                    backVideo.onerror = function() {
                        console.warn('Native MP4 failed, falling back to Drive preview or diagram');
                        backVideo.classList.add('hidden');
                        if (driveId && driveFrame) {
                            driveFrame.src = 'https://drive.google.com/file/d/' + driveId + '/preview';
                            driveFrame.classList.remove('hidden');
                        }
                    };

                    if (typeof playBackVideo === 'function') {
                        playBackVideo();
                    } else {
                        backVideo.muted = typeof userAudioMuted !== 'undefined' ? userAudioMuted : true;
                        backVideo.play().catch(() => {
                            backVideo.muted = true;
                            backVideo.play().catch(() => {});
                        });
                    }
                }
            } else if (driveId) {
                // Video is not yet on GitHub Pages, or pure Drive:
                if (isLocalHost && backVideo) {
                    // Local Node server supports /api/drive-stream/
                    if (driveFrame) {
                        driveFrame.src = '';
                        driveFrame.classList.add('hidden');
                    }
                    backVideo.classList.remove('hidden');
                    backVideo.src = '/api/drive-stream/' + driveId;
                    backVideo.load();
                    backVideo.onerror = function() {
                        backVideo.classList.add('hidden');
                        if (driveFrame) {
                            driveFrame.src = 'https://drive.google.com/file/d/' + driveId + '/preview';
                            driveFrame.classList.remove('hidden');
                        }
                    };
                    if (typeof playBackVideo === 'function') playBackVideo();
                } else if (driveFrame) {
                    // Live static host (GitHub Pages): proxy does not exist, use Drive iframe preview directly!
                    if (backVideo) {
                        backVideo.pause();
                        backVideo.removeAttribute('src');
                        backVideo.load();
                        backVideo.classList.add('hidden');
                    }
                    driveFrame.src = 'https://drive.google.com/file/d/' + driveId + '/preview';
                    driveFrame.classList.remove('hidden');
                }
            }
        }


        if (hasVideo && hasImage) {
            if (backColVideo) {
                backColVideo.classList.remove('hidden');
                backColVideo.className = 'order-2 lg:order-none w-full lg:col-span-7 flex flex-col space-y-2 mt-1 sm:mt-2 lg:mt-0';
            }
            if (backColPrimary) {
                backColPrimary.className = 'contents lg:flex lg:flex-col lg:col-span-5 lg:justify-start lg:space-y-3';
            }

        setFlashcardVideoSource(card.videoUrl);

            if (backImg) {
                backImg.alt = card.imageTitle || card.title || 'Technical Blueprint Diagram';
                backImg.decoding = 'async';
                backImg.loading = 'eager';
                backImg.src = card.imageUrl;
            }
            if (backImgContainer) {
                backImgContainer.onclick = openBlueprintLightbox;
            }

            if (mediaSwitcher) {
                mediaSwitcher.classList.remove('hidden');
                mediaSwitcher.classList.add('flex');
            }
            if (mediaStaticHeader) mediaStaticHeader.classList.add('hidden');

            const btnVid = document.getElementById('fc-toggle-btn-video');
            const btnBp = document.getElementById('fc-toggle-btn-blueprint');
            if (btnVid) btnVid.onclick = (e) => { if (e && e.stopPropagation) e.stopPropagation(); setMediaTab('video'); };
            if (btnBp) btnBp.onclick = (e) => { if (e && e.stopPropagation) e.stopPropagation(); setMediaTab('blueprint'); };

            if (videoDur) {
                videoDur.textContent = card.videoDuration || '10s';
            }
            setMediaTab('video');
        } else if (hasVideo) {
            if (backColVideo) {
                backColVideo.classList.remove('hidden');
                backColVideo.className = 'order-2 lg:order-none w-full lg:col-span-7 flex flex-col space-y-2 mt-1 sm:mt-2 lg:mt-0';
            }
            if (backColPrimary) {
                backColPrimary.className = 'contents lg:flex lg:flex-col lg:col-span-5 lg:justify-start lg:space-y-3';
            }

            setFlashcardVideoSource(card.videoUrl);

            if (backVideoContainer) backVideoContainer.classList.remove('hidden');
            if (backImgContainer) backImgContainer.classList.add('hidden');

            if (mediaSwitcher) {
                mediaSwitcher.classList.add('hidden');
                mediaSwitcher.classList.remove('flex');
            }
            if (mediaStaticHeader) mediaStaticHeader.classList.remove('hidden');
            if (headerIcon) {
                headerIcon.textContent = 'smart_display';
                headerIcon.className = 'material-symbols-outlined text-[15px] text-[#FF006E]';
            }
            if (headerLabel) {
                headerLabel.textContent = '10s Video Explainer';
                headerLabel.className = 'text-[10px] font-black uppercase tracking-widest text-[#FF006E]';
            }
            if (videoDur) {
                videoDur.textContent = card.videoDuration || '10s';
            }
            activeMediaTab = 'video';

        // Update on-demand offline video save button
        const cacheVidBtn = document.getElementById('fc-btn-cache-video');
        if (cacheVidBtn) {
            if (card && card.videoUrl && !card.videoUrl.includes('drive.google.com')) {
                cacheVidBtn.classList.remove('hidden');
                cacheVidBtn.classList.add('flex');
                const updateBtnUi = async () => {
                    const isSaved = window.isVideoCachedOffline ? await window.isVideoCachedOffline(card.videoUrl) : false;
                    const icon = document.getElementById('fc-cache-video-icon');
                    const label = document.getElementById('fc-cache-video-label');
                    if (isSaved) {
                        if (icon) { icon.textContent = 'offline_pin'; icon.className = 'material-symbols-outlined text-[13px] text-emerald-400'; }
                        if (label) { label.textContent = 'Saved'; label.className = 'text-emerald-300'; }
                        cacheVidBtn.className = 'flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold transition-all border border-emerald-500/50 bg-emerald-950/40 text-emerald-300 cursor-pointer shadow-sm';
                        cacheVidBtn.title = 'Saved offline on your device. Click to remove.';
                    } else {
                        if (icon) { icon.textContent = 'download_for_offline'; icon.className = 'material-symbols-outlined text-[13px] text-amber-400'; }
                        if (label) { label.textContent = 'Save Offline'; label.className = 'text-slate-300'; }
                        cacheVidBtn.className = 'flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold transition-all border border-slate-700 bg-slate-800/90 text-slate-300 hover:text-white hover:border-amber-400 cursor-pointer shadow-sm';
                        cacheVidBtn.title = 'Save this 10s video for offline playback (~2.5 MB)';
                    }
                };
                updateBtnUi();
                cacheVidBtn.onclick = async (e) => {
                    if (e && e.stopPropagation) e.stopPropagation();
                    cacheVidBtn.disabled = true;
                    const icon = document.getElementById('fc-cache-video-icon');
                    if (icon) { icon.textContent = 'sync'; icon.className = 'material-symbols-outlined text-[13px] text-amber-400 animate-spin'; }
                    if (window.toggleCacheVideoOffline) {
                        await window.toggleCacheVideoOffline(card.videoUrl, card.title);
                    }
                    await updateBtnUi();
                    cacheVidBtn.disabled = false;
                };
            } else {
                cacheVidBtn.classList.add('hidden');
                cacheVidBtn.classList.remove('flex');
            }
        }

            playBackVideo();
        } else if (hasImage) {
            // Blueprint fallback on back only if no video exists
            if (backColVideo) {
                backColVideo.classList.remove('hidden');
                backColVideo.className = 'order-2 lg:order-none w-full lg:col-span-7 flex flex-col space-y-2 mt-1 sm:mt-2 lg:mt-0';
            }
            if (backColPrimary) {
                backColPrimary.className = 'contents lg:flex lg:flex-col lg:col-span-5 lg:justify-start lg:space-y-3';
            }
            if (mediaSwitcher) {
                mediaSwitcher.classList.add('hidden');
                mediaSwitcher.classList.remove('flex');
            }
            if (mediaStaticHeader) mediaStaticHeader.classList.remove('hidden');
            if (headerIcon) {
                headerIcon.textContent = 'architecture';
                headerIcon.className = 'material-symbols-outlined text-[15px] text-purple-400';
            }
            if (headerLabel) {
                headerLabel.textContent = 'Technical Blueprint';
                headerLabel.className = 'text-[10px] font-black uppercase tracking-widest text-purple-400';
            }
            if (backImg) {
                backImg.alt = card.imageTitle || card.title || 'Technical Blueprint Diagram';
                backImg.decoding = 'async';
                backImg.loading = 'eager';

                const cached = preloadedImageCache.get(card.imageUrl);
                const isAlreadyLoaded = (backImg.src && backImg.src.endsWith(card.imageUrl) && backImg.complete && backImg.naturalWidth > 0) ||
                                        (cached && cached.complete && cached.naturalWidth > 0);

                if (isAlreadyLoaded) {
                    backImg.src = card.imageUrl;
                    backImg.classList.remove('opacity-0');
                    backImg.classList.add('opacity-100');
                } else {
                    backImg.classList.remove('opacity-100');
                    backImg.classList.add('opacity-0');
                    backImg.onload = function() {
                        backImg.classList.remove('opacity-0');
                        backImg.classList.add('opacity-100');
                    };
                    backImg.src = card.imageUrl;
                }
                if (backImgContainer) {
                    backImgContainer.onclick = openBlueprintLightbox;
                }
            }
            setMediaTab('blueprint');
        } else {
            // Neither video nor image exists
            if (backColVideo) backColVideo.classList.add('hidden');
            if (backColPrimary) {
                backColPrimary.className = 'w-full sm:col-span-12 max-w-2xl lg:max-w-4xl mx-auto space-y-4';
            }
            if (backVideo) {
                backVideo.pause();
                backVideo.removeAttribute('src');
            }
        }

        // Solved Example Handling on Card Back (Video Side - Floating on Video)
        const btnVideoExample = document.getElementById('fc-btn-video-example');
        const exampleOverlay = document.getElementById('fc-video-example-overlay');
        const exampleQuestion = document.getElementById('fc-video-example-question');
        const exampleSolution = document.getElementById('fc-video-example-solution');
        const solutionBtnLabel = document.getElementById('fc-solution-btn-label');
        const exampleFeedback = document.getElementById('fc-example-feedback');

        if (card.solvedExample) {
            if (btnVideoExample) btnVideoExample.classList.remove('hidden');
            if (exampleOverlay) exampleOverlay.classList.add('hidden');
            if (exampleSolution) exampleSolution.classList.add('hidden');
            if (solutionBtnLabel) solutionBtnLabel.textContent = 'Show me the Solution';
            if (exampleFeedback) {
                exampleFeedback.classList.add('hidden');
                exampleFeedback.innerHTML = '';
            }

            if (exampleQuestion) {
                exampleQuestion.innerHTML = formatSolvedExampleQuestion(card.solvedExample.question || '');
            }
            if (exampleSolution) {
                exampleSolution.innerHTML = formatSolvedExampleSolution(card.solvedExample.solution || '');
            }

            // Restore previous answer state if user previously attempted this card
            const answeredMap = getAnsweredSolvedExamples();
            const pastAttempt = answeredMap[card.title];
            const correctAnswer = extractSolvedExampleAnswer(card);

            if (pastAttempt) {
                applySolvedExampleOptionStyles(pastAttempt.selectedOption, pastAttempt.isCorrect, correctAnswer);
                if (exampleFeedback) {
                    exampleFeedback.classList.remove('hidden');
                    if (pastAttempt.isCorrect) {
                        exampleFeedback.innerHTML = `
                            <div class="p-2.5 rounded-xl bg-pink-50 dark:bg-pink-500/15 border border-pink-300 dark:border-pink-400/40 text-pink-950 dark:text-pink-200 text-xs font-semibold flex items-center gap-2.5">
                                <span class="material-symbols-outlined text-[#be0055] dark:text-pink-300 text-[18px]">verified</span>
                                <span>Previously Solved Correctly: Option (${pastAttempt.selectedOption})</span>
                            </div>
                        `;
                    } else {
                        exampleFeedback.innerHTML = `
                            <div class="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-400/35 text-amber-900 dark:text-amber-200 text-xs font-semibold flex items-center gap-2.5">
                                <span class="material-symbols-outlined text-amber-700 dark:text-amber-300 text-[18px]">info</span>
                                <span>Previously Attempted: Option (${pastAttempt.selectedOption}) | Correct: Option (${correctAnswer || 'N/A'})</span>
                            </div>
                        `;
                    }
                }
            }

            // Ensure media column is displayed on the back face so solved example is visible
            if (!hasVideo && !hasImage) {
                if (backColVideo) {
                    backColVideo.classList.remove('hidden');
                    backColVideo.className = 'order-2 lg:order-none w-full lg:col-span-7 flex flex-col space-y-2 mt-1 sm:mt-2 lg:mt-0';
                }
                if (backColPrimary) {
                    backColPrimary.className = 'contents lg:flex lg:flex-col lg:col-span-5 lg:justify-start lg:space-y-3';
                }
                if (backVideoContainer) {
                    backVideoContainer.classList.remove('hidden');
                    backVideoContainer.style.background = 'radial-gradient(circle at center, #1e293b 0%, #020617 100%)';
                }
                const mediaStaticHeader = document.getElementById('fc-media-static-header');
                const mediaSubtext = document.getElementById('fc-media-subtext');
                const videoDurationBadge = document.getElementById('fc-back-video-duration');
                if (mediaStaticHeader) mediaStaticHeader.classList.remove('hidden');
                if (videoDurationBadge) videoDurationBadge.classList.add('hidden');
                const headerIcon = document.getElementById('fc-media-header-icon');
                const headerLabel = document.getElementById('fc-media-header-label');
                if (headerIcon) {
                    headerIcon.textContent = 'school';
                    headerIcon.className = 'material-symbols-outlined text-[15px] text-[#FF006E]';
                }
                if (headerLabel) {
                    headerLabel.textContent = 'FE Practice Problem';
                    headerLabel.className = 'text-[10px] font-black uppercase tracking-widest text-[#FF006E]';
                }
                if (mediaSubtext) mediaSubtext.classList.add('hidden');
            } else {
                if (backVideoContainer) backVideoContainer.style.background = '';
                const videoDurationBadge = document.getElementById('fc-back-video-duration');
                if (videoDurationBadge) videoDurationBadge.classList.remove('hidden');
                const mediaSubtext = document.getElementById('fc-media-subtext');
                if (mediaSubtext) mediaSubtext.classList.remove('hidden');
            }
        } else {
            if (btnVideoExample) btnVideoExample.classList.add('hidden');
            if (exampleOverlay) exampleOverlay.classList.add('hidden');
            if (exampleSolution) exampleSolution.classList.add('hidden');
            if (backVideoContainer) backVideoContainer.style.background = '';
            const videoDurationBadge = document.getElementById('fc-back-video-duration');
            if (videoDurationBadge) videoDurationBadge.classList.remove('hidden');
        }

        // Initialize In-Video Karaoke Captions
        initKaraokeCues(card);
        wireKaraokeVideoEvents();
    }

    // Helper to format solved example questions, ensuring LaTeX delimiters on math options
    function formatSolvedExampleQuestion(html) {
        if (!html || typeof html !== 'string') return '';
        let processed = html.replace(/\bfont-mono\b/g, 'font-sans font-medium');

        processed = processed.replace(/(<div class="[^"]*p-2[^"]*">\s*\(([A-D])\)\s*)([\s\S]*?)(<\/div>)/g, (fullMatch, prefix, letter, content, suffix) => {
            let trimmed = content.trim();
            if (trimmed.includes('$')) return fullMatch;

            const englishWords = (trimmed.match(/\b[a-zA-Z]{3,}\b/g) || []).filter(w => !/^(rad|rpm|sec|min|deg|avg|max|min|solid|hollow|sync|gauge|abs|amp)$/i.test(w));
            if (englishWords.length >= 4) return fullMatch;

            if (!/[=\^_×⁻²³ζωστδαθλρμΩ°]/.test(trimmed) && !/^\s*[-+]?\d+(?:\.\d+)?\s*[a-zA-Z/°Ω·%]*\s*$/.test(trimmed) && !/[a-zA-Z]_[a-zA-Z0-9]/.test(trimmed)) {
                return fullMatch;
            }

            let latex = trimmed
                .replace(/ζ/g, '\\zeta')
                .replace(/ω_d/g, '\\omega_d')
                .replace(/ω_0/g, '\\omega_0')
                .replace(/ω/g, '\\omega')
                .replace(/σ_avg/g, '\\sigma_{\\text{avg}}')
                .replace(/σ_max/g, '\\sigma_{\\max}')
                .replace(/σ_min/g, '\\sigma_{\\min}')
                .replace(/σ_h/g, '\\sigma_h')
                .replace(/σ_l/g, '\\sigma_l')
                .replace(/σ_1/g, '\\sigma_1')
                .replace(/σ_2/g, '\\sigma_2')
                .replace(/σ_T/g, '\\sigma_T')
                .replace(/σ_E/g, '\\sigma_E')
                .replace(/σ/g, '\\sigma')
                .replace(/τ_max/g, '\\tau_{\\max}')
                .replace(/τ_y/g, '\\tau_y')
                .replace(/τ/g, '\\tau')
                .replace(/δ/g, '\\delta')
                .replace(/Δd/g, '\\Delta d')
                .replace(/ΔM/g, '\\Delta M')
                .replace(/Δh/g, '\\Delta h')
                .replace(/ΔP_f/g, '\\Delta P_f')
                .replace(/ΔP/g, '\\Delta P')
                .replace(/Δ/g, '\\Delta ')
                .replace(/α/g, '\\alpha')
                .replace(/θ/g, '\\theta')
                .replace(/λ/g, '\\lambda')
                .replace(/ρ/g, '\\rho')
                .replace(/μ_app/g, '\\mu_{\\text{app}}')
                .replace(/μ_p/g, '\\mu_p')
                .replace(/με/g, '\\ \\mu\\epsilon')
                .replace(/μ/g, '\\mu')
                .replace(/ε_T/g, '\\epsilon_T')
                .replace(/ε_E/g, '\\epsilon_E')
                .replace(/×/g, '\\times ')
                .replace(/≈/g, '\\approx ')
                .replace(/·/g, '\\cdot ')
                .replace(/\bI_solid\b/g, 'I_{\\text{solid}}')
                .replace(/\bI_hollow\b/g, 'I_{\\text{hollow}}')
                .replace(/\bI_G\b/g, 'I_G')
                .replace(/\bI_O\b/g, 'I_O')
                .replace(/\bI_x\b/g, 'I_x')
                .replace(/\bI_y\b/g, 'I_y')
                .replace(/\bI_xy\b/g, 'I_{xy}')
                .replace(/\bV_th\b/g, 'V_{\\text{th}}')
                .replace(/\bR_th\b/g, 'R_{\\text{th}}')
                .replace(/\bC_eq\b/g, 'C_{\\text{eq}}')
                .replace(/\bL_eq\b/g, 'L_{\\text{eq}}')
                .replace(/\bV_s\b/g, 'V_s')
                .replace(/\bI_s\b/g, 'I_s')
                .replace(/\bZ_in\b/g, 'Z_{\\text{in}}')
                .replace(/\bE_b\b/g, 'E_b')
                .replace(/\bn_sync\b/g, 'n_{\\text{sync}}')
                .replace(/\bF_x\b/g, 'F_x')
                .replace(/\bF_y\b/g, 'F_y')
                .replace(/\bF_n\b/g, 'F_n')
                .replace(/\bF_c\b/g, 'F_c')
                .replace(/\bF_R\b/g, 'F_R')
                .replace(/\bF_H\b/g, 'F_H')
                .replace(/\bF_V\b/g, 'F_V')
                .replace(/\bR_Ax\b/g, 'R_{Ax}')
                .replace(/\bR_Ay\b/g, 'R_{Ay}')
                .replace(/\bR_By\b/g, 'R_{By}')
                .replace(/\ba_t\b/g, 'a_t')
                .replace(/\ba_n\b/g, 'a_n')
                .replace(/\ba_c\b/g, 'a_c')
                .replace(/\bv_A2\b/g, 'v_{A2}')
                .replace(/\bv_B2\b/g, 'v_{B2}')
                .replace(/\bv_1'\b/g, "v_1'")
                .replace(/\bv_2'\b/g, "v_2'")
                .replace(/\bv_A\b/g, 'v_A')
                .replace(/\bv_B\b/g, 'v_B')
                .replace(/\bv_1\b/g, 'v_1')
                .replace(/\bv_2\b/g, 'v_2')
                .replace(/\bQ_1\b/g, 'Q_1')
                .replace(/\bQ_2\b/g, 'Q_2')
                .replace(/\bP_gauge\b/g, 'P_{\\text{gauge}}')
                .replace(/\bP_abs\b/g, 'P_{\\text{abs}}')
                .replace(/\bP_1\b/g, 'P_1')
                .replace(/\bP_2\b/g, 'P_2')
                .replace(/\bh_p\b/g, 'h_p')
                .replace(/\bh_f\b/g, 'h_f')
                .replace(/\bh_c\b/g, 'h_c')
                .replace(/\by_cp\b/g, 'y_{cp}')
                .replace(/\bW_L\b/g, 'W_L')
                .replace(/\bW_α\b/g, 'W_\\alpha')
                .replace(/\bt_1\/2\b/g, 't_{1/2}')
                .replace(/10\^([0-9\-]+)/g, '10^{$1}')
                .replace(/(?<=\d|\))\s*m\/s\^2\b/g, '\\text{ m/s}^2')
                .replace(/(?<=\d|\))\s*rad\/s\^2\b/g, '\\text{ rad/s}^2')
                .replace(/(?<=\d|\))\s*rad\/s\b/g, '\\text{ rad/s}')
                .replace(/(?<=\d|\))\s*m\/s\b/g, '\\text{ m/s}')
                .replace(/(?<=\d|\))\s*m\^3\/s\b/g, '\\text{ m}^3/\\text{s}')
                .replace(/(?<=\d|\))\s*m\^4\b/g, '\\text{ m}^4')
                .replace(/(?<=\d|\))\s*mm\^4\b/g, '\\text{ mm}^4')
                .replace(/(?<=\d|\))\s*mm\^3\b/g, '\\text{ mm}^3')
                .replace(/(?<=\d|\))\s*kJ\/m³\b/g, '\\text{ kJ/m}^3')
                .replace(/(?<=\d|\))\s*MJ\/m³\b/g, '\\text{ MJ/m}^3')
                .replace(/(?<=\d|\))\s*kg\/m³\b/g, '\\text{ kg/m}^3')
                .replace(/(?<=\d|\))\s*kg\/m\^3\b/g, '\\text{ kg/m}^3')
                .replace(/(?<=\d|\))\s*kg·m\^2\b/g, '\\text{ kg}\\cdot\\text{m}^2')
                .replace(/(?<=\d|\))\s*kN·m\b/g, '\\text{ kN}\\cdot\\text{m}')
                .replace(/(?<=\d|\))\s*N·m\b/g, '\\text{ N}\\cdot\\text{m}')
                .replace(/(?<=\d|\))\s*kN\/m\b/g, '\\text{ kN/m}')
                .replace(/(?<=\d|\))\s*N\/m\b/g, '\\text{ N/m}')
                .replace(/(?<=\d|\))\s*kN\b/g, '\\text{ kN}')
                .replace(/(?<=\d|\))\s*MN\b/g, '\\text{ MN}')
                .replace(/(?<=\d|\))\s*MPa\b/g, '\\text{ MPa}')
                .replace(/(?<=\d|\))\s*kPa\b/g, '\\text{ kPa}')
                .replace(/(?<=\d|\))\s*GPa\b/g, '\\text{ GPa}')
                .replace(/(?<=\d|\))\s*Pa·s\b/g, '\\text{ Pa}\\cdot\\text{s}')
                .replace(/(?<=\d|\))\s*Pa\b/g, '\\text{ Pa}')
                .replace(/(?<=\d|\))\s*mm\b/g, '\\text{ mm}')
                .replace(/(?<=\d|\))\s*km\/h\b/g, '\\text{ km/h}')
                .replace(/(?<=\d|\))\s*Hz\b/g, '\\text{ Hz}')
                .replace(/(?<=\d|\))\s*rpm\b/g, '\\text{ rpm}')
                .replace(/(?<=\d|\))\s*kJ\b/g, '\\text{ kJ}')
                .replace(/(?<=\d|\))\s*MJ\b/g, '\\text{ MJ}')
                .replace(/(?<=\d|\))\s*J\b/g, '\\text{ J}')
                .replace(/(?<=\d|\))\s*kW\b/g, '\\text{ kW}')
                .replace(/(?<=\d|\))\s*MW\b/g, '\\text{ MW}')
                .replace(/(?<=\d|\))\s*W\b/g, '\\text{ W}')
                .replace(/(?<=\d|\))\s*μF\b/g, '\\mu\\text{F}')
                .replace(/(?<=\d|\))\s*mH\b/g, '\\text{mH}')
                .replace(/(?<=\d|\))\s*Ω\b/g, '\\ \\Omega')
                .replace(/(?<=\d)°/g, '^\\circ')
                .replace(/,\s+/g, ',\\quad ');

            return `${prefix}$${latex}$${suffix}`;
        });

        // Transform options grid into responsive layout and option divs into interactive clickable buttons
        processed = processed.replace(/<div class="grid grid-cols-2 gap-2/g, '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5');

        processed = processed.replace(/<div class="[^"]*p-2[^"]*">\s*\(([A-D])\)\s*([\s\S]*?)<\/div>/g, (m, letter, content) => {
            const cleanContent = content.trim();
            return `<button type="button" data-option="${letter}" onclick="event.stopPropagation(); window.selectSolvedExampleOption && window.selectSolvedExampleOption('${letter}', this, event);" class="fc-example-option group/opt w-full text-left p-2.5 sm:p-3 rounded-xl border border-slate-300 dark:border-slate-700/80 bg-white hover:bg-slate-50 dark:bg-slate-900/90 dark:hover:bg-slate-800/90 hover:border-[#FF006E] dark:hover:border-pink-400/80 active:scale-[0.99] transition-all duration-200 cursor-pointer flex items-start gap-2.5 shadow-sm text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                <span class="fc-option-letter w-6 h-6 rounded-lg bg-pink-100 dark:bg-pink-950/80 border border-pink-300 dark:border-pink-500/40 text-[#be0055] dark:text-pink-300 font-bold text-xs flex items-center justify-center shrink-0 group-hover/opt:border-[#FF006E] group-hover/opt:bg-pink-200 dark:group-hover/opt:bg-pink-900 transition-colors">${letter}</span>
                <span class="fc-option-text flex-1 text-slate-800 dark:text-slate-200 leading-relaxed font-sans font-medium">${cleanContent}</span>
                <span class="fc-option-status-icon hidden text-[16px] shrink-0"></span>
            </button>`;
        });

        return processed;
    }

    // Helper to extract the correct answer (A, B, C, D) from solved example solution
    function extractSolvedExampleAnswer(card) {
        if (!card || !card.solvedExample) return null;
        const sol = card.solvedExample.solution || '';
        const patterns = [
            /Correct\s+(?:Answer|Option)[^:(<]*[:\s]+(?:<[^>]+>\s*)*\(([A-D])\)/i,
            /Correct\s+(?:Answer|Option)[^:(<]*[:\s]+(?:<[^>]+>\s*)*([A-D])(?:\b|\s|\))/i,
            /Answer\s*[:\s]+(?:<[^>]+>\s*)*\(([A-D])\)/i,
            /text-emerald-300[^>]*>\s*\(([A-D])\)/i,
            /font-bold[^>]*>\s*\(([A-D])\)/i,
            /\b(?:choice|option)\s+\(([A-D])\)/i,
            /\(([A-D])\)\s*is\s+correct/i
        ];
        for (const pat of patterns) {
            const m = sol.match(pat);
            if (m && m[1]) return m[1].toUpperCase();
        }
        return null;
    }

    // Solved example state storage in localStorage
    function getAnsweredSolvedExamples() {
        try {
            const raw = localStorage.getItem('enggtv_solved_examples_answered');
            return raw ? JSON.parse(raw) : {};
        } catch (e) {
            return {};
        }
    }

    function markSolvedExampleAnswered(cardTitle, selectedOption, isCorrect) {
        if (!cardTitle) return;
        try {
            const answered = getAnsweredSolvedExamples();
            answered[cardTitle] = {
                selectedOption,
                isCorrect,
                timestamp: Date.now()
            };
            localStorage.setItem('enggtv_solved_examples_answered', JSON.stringify(answered));
        } catch (e) {}
    }

    // Apply visual styling to option buttons according to selection and correct answer
    function applySolvedExampleOptionStyles(selectedOption, isCorrect, correctAnswer) {
        const allBtns = document.querySelectorAll('.fc-example-option');
        allBtns.forEach(btn => {
            btn.disabled = true;
            btn.classList.remove('hover:bg-slate-800/90', 'hover:border-cyan-400/60', 'hover:border-pink-400/80', 'cursor-pointer', 'active:scale-[0.99]');
            btn.classList.add('cursor-default');

            const opt = (btn.getAttribute('data-option') || '').toUpperCase();
            const letterEl = btn.querySelector('.fc-option-letter');
            const statusIcon = btn.querySelector('.fc-option-status-icon');

            if (opt === (correctAnswer || '').toUpperCase()) {
                // Highlight correct option in glowing emerald green
                btn.classList.remove('bg-white', 'bg-slate-900/90', 'border-slate-300', 'border-slate-700/80', 'text-slate-900', 'text-slate-100');
                btn.classList.add('bg-emerald-50', 'dark:bg-emerald-500/20', 'border-emerald-500', 'dark:border-emerald-400', 'text-emerald-950', 'dark:text-emerald-100', 'shadow-[0_0_15px_rgba(16,185,129,0.25)]');
                if (letterEl) {
                    letterEl.className = 'fc-option-letter w-6 h-6 rounded-lg bg-emerald-600 text-white font-black text-xs flex items-center justify-center shrink-0 shadow-sm';
                }
                if (statusIcon) {
                    statusIcon.className = 'fc-option-status-icon material-symbols-outlined text-emerald-600 dark:text-emerald-400 text-[18px] shrink-0';
                    statusIcon.textContent = 'check_circle';
                    statusIcon.classList.remove('hidden');
                }
            } else if (opt === (selectedOption || '').toUpperCase() && !isCorrect) {
                // Highlight user's incorrect pick in rose red
                btn.classList.remove('bg-white', 'bg-slate-900/90', 'border-slate-300', 'border-slate-700/80', 'text-slate-900', 'text-slate-100');
                btn.classList.add('bg-rose-50', 'dark:bg-rose-500/20', 'border-rose-400', 'dark:border-rose-500', 'text-rose-950', 'dark:text-rose-200');
                if (letterEl) {
                    letterEl.className = 'fc-option-letter w-6 h-6 rounded-lg bg-rose-600 text-white font-black text-xs flex items-center justify-center shrink-0 shadow-sm';
                }
                if (statusIcon) {
                    statusIcon.className = 'fc-option-status-icon material-symbols-outlined text-rose-600 dark:text-rose-400 text-[18px] shrink-0';
                    statusIcon.textContent = 'cancel';
                    statusIcon.classList.remove('hidden');
                }
            } else {
                btn.classList.add('opacity-45');
            }
        });
    }

    // Handler when user clicks an option in solved example
    function selectSolvedExampleOption(selectedOption, clickedBtn, e) {
        if (e && e.stopPropagation) e.stopPropagation();
        const card = currentDeck && currentDeck[currentIndex];
        if (!card || !card.solvedExample) return;

        const correctAnswer = extractSolvedExampleAnswer(card);
        const answered = getAnsweredSolvedExamples();
        const alreadyAnswered = Boolean(answered[card.title]);
        const isCorrect = Boolean(correctAnswer && selectedOption.toUpperCase() === correctAnswer.toUpperCase());

        if (!alreadyAnswered) {
            if (isCorrect) {
                markSolvedExampleAnswered(card.title, selectedOption, true);
                if (window.addPoints) {
                    window.addPoints(1, '🎯 Solved Example Correct!');
                }
            } else {
                markSolvedExampleAnswered(card.title, selectedOption, false);
            }
        }

        applySolvedExampleOptionStyles(selectedOption, isCorrect, correctAnswer);

        // Display feedback banner
        const feedbackEl = document.getElementById('fc-example-feedback');
        if (feedbackEl) {
            feedbackEl.classList.remove('hidden');
            if (isCorrect) {
                feedbackEl.innerHTML = `
                    <div class="p-3 rounded-xl bg-pink-50 dark:bg-pink-500/15 border border-pink-300 dark:border-pink-400/40 text-pink-950 dark:text-pink-200 text-xs font-semibold flex items-center gap-3 animate-fadeIn shadow-sm">
                        <span class="w-8 h-8 rounded-lg bg-pink-500/20 dark:bg-pink-500/30 border border-pink-400/50 flex items-center justify-center text-[#be0055] dark:text-pink-300 shrink-0">
                            <span class="material-symbols-outlined text-[20px]">military_tech</span>
                        </span>
                        <div class="flex-1">
                            <div class="font-bold text-slate-900 dark:text-white text-xs sm:text-sm flex items-center gap-2">
                                <span>Correct! Option (${selectedOption})</span>
                                <span class="px-2 py-0.5 rounded-full bg-pink-200 dark:bg-pink-500/30 text-[10px] font-black text-[#be0055] dark:text-pink-300 uppercase tracking-wider">+1 Point</span>
                            </div>
                            <div class="text-[11px] text-pink-800 dark:text-pink-200/90 mt-0.5">Great job solving this FE practice problem independently. Full step-by-step solution shown below!</div>
                        </div>
                    </div>
                `;
            } else {
                feedbackEl.innerHTML = `
                    <div class="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-400/35 text-amber-950 dark:text-amber-200 text-xs font-semibold flex items-center gap-3 animate-fadeIn shadow-sm">
                        <span class="w-8 h-8 rounded-lg bg-amber-500/20 dark:bg-amber-500/30 border border-amber-400/40 flex items-center justify-center text-amber-700 dark:text-amber-300 shrink-0">
                            <span class="material-symbols-outlined text-[20px]">lightbulb</span>
                        </span>
                        <div class="flex-1">
                            <div class="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">Incorrect — Correct Option is (${correctAnswer || 'N/A'})</div>
                            <div class="text-[11px] text-amber-800 dark:text-amber-200/90 mt-0.5">No points this time, but examine the step-by-step FE solution below to master this concept.</div>
                        </div>
                    </div>
                `;
            }
        }

        // Automatically reveal the solution so user can review the mathematical derivation
        const solution = document.getElementById('fc-video-example-solution');
        const btnLabel = document.getElementById('fc-solution-btn-label');
        if (solution) {
            solution.classList.remove('hidden');
            if (btnLabel) btnLabel.textContent = 'Hide Solution';
            triggerMathTypeset([solution]);
            setTimeout(() => {
                if (solution && typeof solution.scrollIntoView === 'function') {
                    solution.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            }, 80);
        }
    }

    // Helper to format solved example solution text
    function formatSolvedExampleSolution(html) {
        if (!html || typeof html !== 'string') return '';
        return html.replace(/(<span class="[^"]*text-emerald-300 font-bold[^"]*">\s*\(([A-D])\)\s*)([^<]+)(<\/span>)/g, (fullMatch, prefix, letter, content, suffix) => {
            let trimmed = content.trim();
            if (trimmed.includes('$')) return fullMatch;
            const englishWords = (trimmed.match(/\b[a-zA-Z]{3,}\b/g) || []).filter(w => !/^(rad|rpm|sec|min|deg|avg|max|min|solid|hollow|sync|gauge|abs|amp)$/i.test(w));
            if (englishWords.length >= 4) return fullMatch;
            if (!/[=\^_×⁻²³ζωστδαθλρμΩ°]/.test(trimmed) && !/^\s*[-+]?\d+(?:\.\d+)?\s*[a-zA-Z/°Ω·%]*\s*$/.test(trimmed) && !/[a-zA-Z]_[a-zA-Z0-9]/.test(trimmed)) {
                return fullMatch;
            }
            let latex = trimmed
                .replace(/ζ/g, '\\zeta')
                .replace(/ω_d/g, '\\omega_d')
                .replace(/ω_0/g, '\\omega_0')
                .replace(/ω/g, '\\omega')
                .replace(/σ_avg/g, '\\sigma_{\\text{avg}}')
                .replace(/σ_max/g, '\\sigma_{\\max}')
                .replace(/σ_min/g, '\\sigma_{\\min}')
                .replace(/σ_h/g, '\\sigma_h')
                .replace(/σ_l/g, '\\sigma_l')
                .replace(/σ_1/g, '\\sigma_1')
                .replace(/σ_2/g, '\\sigma_2')
                .replace(/σ_T/g, '\\sigma_T')
                .replace(/σ_E/g, '\\sigma_E')
                .replace(/σ/g, '\\sigma')
                .replace(/τ_max/g, '\\tau_{\\max}')
                .replace(/τ_y/g, '\\tau_y')
                .replace(/τ/g, '\\tau')
                .replace(/δ/g, '\\delta')
                .replace(/Δd/g, '\\Delta d')
                .replace(/ΔM/g, '\\Delta M')
                .replace(/Δh/g, '\\Delta h')
                .replace(/ΔP_f/g, '\\Delta P_f')
                .replace(/ΔP/g, '\\Delta P')
                .replace(/Δ/g, '\\Delta ')
                .replace(/α/g, '\\alpha')
                .replace(/θ/g, '\\theta')
                .replace(/λ/g, '\\lambda')
                .replace(/ρ/g, '\\rho')
                .replace(/μ_app/g, '\\mu_{\\text{app}}')
                .replace(/μ_p/g, '\\mu_p')
                .replace(/με/g, '\\ \\mu\\epsilon')
                .replace(/μ/g, '\\mu')
                .replace(/ε_T/g, '\\epsilon_T')
                .replace(/ε_E/g, '\\epsilon_E')
                .replace(/×/g, '\\times ')
                .replace(/≈/g, '\\approx ')
                .replace(/·/g, '\\cdot ')
                .replace(/\bI_solid\b/g, 'I_{\\text{solid}}')
                .replace(/\bI_hollow\b/g, 'I_{\\text{hollow}}')
                .replace(/\bI_G\b/g, 'I_G')
                .replace(/\bI_O\b/g, 'I_O')
                .replace(/\bI_x\b/g, 'I_x')
                .replace(/\bI_y\b/g, 'I_y')
                .replace(/\bI_xy\b/g, 'I_{xy}')
                .replace(/\bV_th\b/g, 'V_{\\text{th}}')
                .replace(/\bR_th\b/g, 'R_{\\text{th}}')
                .replace(/\bC_eq\b/g, 'C_{\\text{eq}}')
                .replace(/\bL_eq\b/g, 'L_{\\text{eq}}')
                .replace(/\bV_s\b/g, 'V_s')
                .replace(/\bI_s\b/g, 'I_s')
                .replace(/\bZ_in\b/g, 'Z_{\\text{in}}')
                .replace(/\bE_b\b/g, 'E_b')
                .replace(/\bn_sync\b/g, 'n_{\\text{sync}}')
                .replace(/\bF_x\b/g, 'F_x')
                .replace(/\bF_y\b/g, 'F_y')
                .replace(/\bF_n\b/g, 'F_n')
                .replace(/\bF_c\b/g, 'F_c')
                .replace(/\bF_R\b/g, 'F_R')
                .replace(/\bF_H\b/g, 'F_H')
                .replace(/\bF_V\b/g, 'F_V')
                .replace(/\bR_Ax\b/g, 'R_{Ax}')
                .replace(/\bR_Ay\b/g, 'R_{Ay}')
                .replace(/\bR_By\b/g, 'R_{By}')
                .replace(/\ba_t\b/g, 'a_t')
                .replace(/\ba_n\b/g, 'a_n')
                .replace(/\ba_c\b/g, 'a_c')
                .replace(/\bv_A2\b/g, 'v_{A2}')
                .replace(/\bv_B2\b/g, 'v_{B2}')
                .replace(/\bv_1'\b/g, "v_1'")
                .replace(/\bv_2'\b/g, "v_2'")
                .replace(/\bv_A\b/g, 'v_A')
                .replace(/\bv_B\b/g, 'v_B')
                .replace(/\bv_1\b/g, 'v_1')
                .replace(/\bv_2\b/g, 'v_2')
                .replace(/\bQ_1\b/g, 'Q_1')
                .replace(/\bQ_2\b/g, 'Q_2')
                .replace(/\bP_gauge\b/g, 'P_{\\text{gauge}}')
                .replace(/\bP_abs\b/g, 'P_{\\text{abs}}')
                .replace(/\bP_1\b/g, 'P_1')
                .replace(/\bP_2\b/g, 'P_2')
                .replace(/\bh_p\b/g, 'h_p')
                .replace(/\bh_f\b/g, 'h_f')
                .replace(/\bh_c\b/g, 'h_c')
                .replace(/\by_cp\b/g, 'y_{cp}')
                .replace(/\bW_L\b/g, 'W_L')
                .replace(/\bW_α\b/g, 'W_\\alpha')
                .replace(/\bt_1\/2\b/g, 't_{1/2}')
                .replace(/10\^([0-9\-]+)/g, '10^{$1}')
                .replace(/(?<=\d|\))\s*m\/s\^2\b/g, '\\text{ m/s}^2')
                .replace(/(?<=\d|\))\s*rad\/s\^2\b/g, '\\text{ rad/s}^2')
                .replace(/(?<=\d|\))\s*rad\/s\b/g, '\\text{ rad/s}')
                .replace(/(?<=\d|\))\s*m\/s\b/g, '\\text{ m/s}')
                .replace(/(?<=\d|\))\s*m\^3\/s\b/g, '\\text{ m}^3/\\text{s}')
                .replace(/(?<=\d|\))\s*m\^4\b/g, '\\text{ m}^4')
                .replace(/(?<=\d|\))\s*mm\^4\b/g, '\\text{ mm}^4')
                .replace(/(?<=\d|\))\s*mm\^3\b/g, '\\text{ mm}^3')
                .replace(/(?<=\d|\))\s*kJ\/m³\b/g, '\\text{ kJ/m}^3')
                .replace(/(?<=\d|\))\s*MJ\/m³\b/g, '\\text{ MJ/m}^3')
                .replace(/(?<=\d|\))\s*kg\/m³\b/g, '\\text{ kg/m}^3')
                .replace(/(?<=\d|\))\s*kg\/m\^3\b/g, '\\text{ kg/m}^3')
                .replace(/(?<=\d|\))\s*kg·m\^2\b/g, '\\text{ kg}\\cdot\\text{m}^2')
                .replace(/(?<=\d|\))\s*kN·m\b/g, '\\text{ kN}\\cdot\\text{m}')
                .replace(/(?<=\d|\))\s*N·m\b/g, '\\text{ N}\\cdot\\text{m}')
                .replace(/(?<=\d|\))\s*kN\/m\b/g, '\\text{ kN/m}')
                .replace(/(?<=\d|\))\s*N\/m\b/g, '\\text{ N/m}')
                .replace(/(?<=\d|\))\s*kN\b/g, '\\text{ kN}')
                .replace(/(?<=\d|\))\s*MN\b/g, '\\text{ MN}')
                .replace(/(?<=\d|\))\s*MPa\b/g, '\\text{ MPa}')
                .replace(/(?<=\d|\))\s*kPa\b/g, '\\text{ kPa}')
                .replace(/(?<=\d|\))\s*GPa\b/g, '\\text{ GPa}')
                .replace(/(?<=\d|\))\s*Pa·s\b/g, '\\text{ Pa}\\cdot\\text{s}')
                .replace(/(?<=\d|\))\s*Pa\b/g, '\\text{ Pa}')
                .replace(/(?<=\d|\))\s*mm\b/g, '\\text{ mm}')
                .replace(/(?<=\d|\))\s*km\/h\b/g, '\\text{ km/h}')
                .replace(/(?<=\d|\))\s*Hz\b/g, '\\text{ Hz}')
                .replace(/(?<=\d|\))\s*rpm\b/g, '\\text{ rpm}')
                .replace(/(?<=\d|\))\s*kJ\b/g, '\\text{ kJ}')
                .replace(/(?<=\d|\))\s*MJ\b/g, '\\text{ MJ}')
                .replace(/(?<=\d|\))\s*J\b/g, '\\text{ J}')
                .replace(/(?<=\d|\))\s*kW\b/g, '\\text{ kW}')
                .replace(/(?<=\d|\))\s*MW\b/g, '\\text{ MW}')
                .replace(/(?<=\d|\))\s*W\b/g, '\\text{ W}')
                .replace(/(?<=\d|\))\s*μF\b/g, '\\mu\\text{F}')
                .replace(/(?<=\d|\))\s*mH\b/g, '\\text{mH}')
                .replace(/(?<=\d|\))\s*Ω\b/g, '\\ \\Omega')
                .replace(/(?<=\d)°/g, '^\\circ')
                .replace(/,\s+/g, ',\\quad ');

            return `${prefix}$${latex}$${suffix}`;
        });
    }

    function toggleSolvedExample(e) {
        if (e && e.stopPropagation) e.stopPropagation();
        const overlay = document.getElementById('fc-video-example-overlay');
        const questionEl = document.getElementById('fc-video-example-question');
        const video = document.getElementById('fc-back-video');
        const karaokeBox = document.getElementById('fc-karaoke-box');

        if (!overlay) return;
        const isHidden = overlay.classList.contains('hidden');

        if (isHidden) {
            overlay.classList.remove('hidden');
            // Pause video and hide captions if playing
            if (video && !video.paused) {
                video.pause();
            }
            if (karaokeBox) karaokeBox.classList.add('hidden');
            triggerMathTypeset([questionEl]);
            setTimeout(() => triggerMathTypeset([questionEl]), 60);
            setTimeout(() => triggerMathTypeset([questionEl]), 220);
        } else {
            overlay.classList.add('hidden');
        }
    }

    function toggleSolvedExampleSolution(e) {
        if (e && e.stopPropagation) e.stopPropagation();
        const solution = document.getElementById('fc-video-example-solution');
        const btnLabel = document.getElementById('fc-solution-btn-label');
        const card = currentDeck && currentDeck[currentIndex];

        if (!solution) return;
        const isHidden = solution.classList.contains('hidden');

        if (isHidden) {
            solution.classList.remove('hidden');
            if (btnLabel) btnLabel.textContent = 'Hide Solution';

            // If user opened solution directly without attempting, disable options so they cannot claim points retroactively
            if (card) {
                const answeredMap = getAnsweredSolvedExamples();
                if (!answeredMap[card.title]) {
                    const allBtns = document.querySelectorAll('.fc-example-option');
                    const correctAnswer = extractSolvedExampleAnswer(card);
                    if (allBtns.length > 0) {
                        allBtns.forEach(btn => {
                            btn.disabled = true;
                            btn.classList.remove('hover:bg-slate-800/90', 'hover:border-cyan-400/60', 'hover:border-pink-400/80', 'cursor-pointer');
                            btn.classList.add('cursor-default');
                            const opt = (btn.getAttribute('data-option') || '').toUpperCase();
                            if (opt === (correctAnswer || '').toUpperCase()) {
                                btn.classList.add('border-emerald-500', 'bg-emerald-50', 'dark:border-emerald-400/70', 'dark:bg-emerald-500/15');
                            } else {
                                btn.classList.add('opacity-45');
                            }
                        });
                        const feedbackEl = document.getElementById('fc-example-feedback');
                        if (feedbackEl && feedbackEl.classList.contains('hidden')) {
                            feedbackEl.classList.remove('hidden');
                            feedbackEl.innerHTML = `
                                <div class="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs flex items-center gap-2">
                                    <span class="material-symbols-outlined text-slate-500 dark:text-slate-400 text-[18px]">visibility</span>
                                    <span>Solution revealed directly without self-attempt (0 points).</span>
                                </div>
                            `;
                        }
                    }
                }
            }

            triggerMathTypeset([solution]);
            setTimeout(() => triggerMathTypeset([solution]), 60);
            setTimeout(() => triggerMathTypeset([solution]), 220);
            setTimeout(() => {
                if (solution && typeof solution.scrollIntoView === 'function') {
                    solution.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            }, 50);
        } else {
            solution.classList.add('hidden');
            if (btnLabel) btnLabel.textContent = 'Show me the Solution';
        }
    }

    // Typeset math helper
    function triggerMathTypeset(elements) {
        const els = (elements || []).filter(el => el && el.nodeType === 1);
        if (els.length === 0) return;

        if (typeof window.safeTypesetMath === 'function') {
            window.safeTypesetMath(els);
        } else if (window.MathJax && window.MathJax.typesetPromise) {
            try {
                if (typeof window.MathJax.typesetClear === 'function') {
                    window.MathJax.typesetClear(els);
                }
                window.MathJax.typesetPromise(els).catch(err => console.warn('MathJax notice:', err));
            } catch (e) {}
        }
    }

    
    // Autoplay flashcard video with robust unmuted sound policy
    function playBackVideo() {
        const video = document.getElementById('fc-back-video');
        if (!video) return;

        const card = currentDeck && currentDeck[currentIndex];
        if (!card || !card.videoUrl) return;
        if (activeMediaTab !== 'video') return;

        // Ensure video element matches user preference (default: unmuted)
        video.muted = userAudioMuted;
        updateAudioButtonUI(video.muted);

        // Cancel previous pending canplay listener if any
        if (video._pendingPlayHandler) {
            video.removeEventListener('canplay', video._pendingPlayHandler);
            video._pendingPlayHandler = null;
        }

        const startPlayback = () => {
            video._pendingPlayHandler = null;
            const modal = document.getElementById('fe-flashcards-modal');
            if (!modal || modal.classList.contains('hidden') || modal.style.display === 'none') return;
            if (activeMediaTab !== 'video') return;

            // Ensure muted matches user preference at moment of playback
            video.muted = userAudioMuted;

            const playPromise = video.play();
            if (playPromise !== undefined) {
                playPromise.then(() => {
                    updateAudioButtonUI(video.muted);
                }).catch(err => {
                    // Browser prevented unmuted autoplay due to policy
                    if (!userAudioMuted) {
                        console.warn('[Flashcards] Browser blocked unmuted autoplay; falling back to muted with tap-to-unmute:', err);
                        video.muted = true;
                        updateAudioButtonUI(true, true);
                        video.play().catch(() => {});
                        armOneTouchUnmute();
                    }
                });
            }
        };

        if (video.readyState >= 2) {
            startPlayback();
        } else {
            // DO NOT call startPlayback() immediately when readyState < 2 (prevents premature promise rejection & bogus muting)
            video._pendingPlayHandler = startPlayback;
            video.addEventListener('canplay', startPlayback, { once: true });
        }
    }

    // Set active media tab (Option A: Switch between Video and Blueprint Diagram)
    function setMediaTab(tab) {
        activeMediaTab = tab;
        const videoContainer = document.getElementById('fc-back-video-container');
        const imageContainer = document.getElementById('fc-back-image-container');
        const btnVideo = document.getElementById('fc-toggle-btn-video');
        const btnBlueprint = document.getElementById('fc-toggle-btn-blueprint');
        const subtext = document.getElementById('fc-media-subtext');
        const video = document.getElementById('fc-back-video');
        const badge = document.getElementById('fc-back-video-duration');

        if (tab === 'blueprint') {
            if (videoContainer) videoContainer.classList.add('hidden');
            if (imageContainer) imageContainer.classList.remove('hidden');
            if (subtext) subtext.textContent = 'Click diagram to zoom in full resolution';
            if (badge) badge.textContent = 'HD CAD';

            if (btnBlueprint) {
                btnBlueprint.className = 'px-2.5 py-0.5 text-[10px] font-bold rounded-lg transition-all flex items-center gap-1 bg-purple-500/25 text-purple-300 border border-purple-500/40 shadow-sm';
            }
            if (btnVideo) {
                btnVideo.className = 'px-2.5 py-0.5 text-[10px] font-bold rounded-lg transition-all flex items-center gap-1 text-slate-400 hover:text-slate-200';
            }
            if (video) video.pause();
        } else {
            if (imageContainer) imageContainer.classList.add('hidden');
            if (videoContainer) videoContainer.classList.remove('hidden');
            if (subtext) subtext.textContent = 'Autoplays instantly • Tap for controls';

            const card = currentDeck[currentIndex];
            if (badge) badge.textContent = (card && card.videoDuration) || '10s';

            if (btnVideo) {
                btnVideo.className = 'px-2.5 py-0.5 text-[10px] font-bold rounded-lg transition-all flex items-center gap-1 bg-[#FF006E]/20 text-pink-300 border border-[#FF006E]/40 shadow-sm';
            }
            if (btnBlueprint) {
                btnBlueprint.className = 'px-2.5 py-0.5 text-[10px] font-bold rounded-lg transition-all flex items-center gap-1 text-slate-400 hover:text-slate-200';
            }
            playBackVideo();
        }
        updateKaraokeUI();
    }

            // =========================================================================
    // In-Video Karaoke Captions Engine
    // =========================================================================
    // Default to OFF unless explicitly activated by the user
    let karaokeActive = localStorage.getItem('engg_fc_karaoke') === 'true';
    let currentActiveCueIndex = -1;

    function toggleKaraokeCaptions() {
        karaokeActive = !karaokeActive;
        try { localStorage.setItem('engg_fc_karaoke', karaokeActive); } catch (e) {}
        updateKaraokeUI();
    }

    /**
     * Retrieves precision captions or dynamically generates karaoke cues on-the-fly
     * for any 10-second NCEES theorem explainer video across all disciplines.
     */
    function getCardCaptions(card) {
        if (!card || !card.videoUrl) return [];
        if (card.captions && Array.isArray(card.captions) && card.captions.length > 0) {
            return card.captions;
        }

        const cues = [];
        const dur = 10.0;

        // Phase 1 (0.0s - 4.4s): Concept & Core Principle
        let p1Text = card.title || '';
        if (card.description) {
            const rawSentence = card.description.split('.')[0].trim();
            p1Text = `${card.title}: ${rawSentence}.`;
        }
        const words1 = p1Text.split(/\s+/).filter(Boolean);
        const p1Duration = 4.4;
        const wDur1 = p1Duration / Math.max(words1.length, 1);
        const timedWords1 = words1.map((w, idx) => ({
            text: w,
            start: parseFloat((idx * wDur1).toFixed(2)),
            end: parseFloat(((idx + 1) * wDur1).toFixed(2))
        }));
        cues.push({
            start: 0.0,
            end: 4.4,
            words: timedWords1
        });

        // Phase 2 (4.4s - 7.6s): Governing Formula (displayed in live MathJax without word-splitting)
        if (card.formula) {
            cues.push({
                start: 4.4,
                end: 7.6,
                isEquation: true,
                text: card.formula
            });
        }

        // Phase 3 (7.6s - 10.0s): NCEES Exam Trap & Key Tip
        let p3Text = card.examTip || 'Found in NCEES FE Reference Handbook. Review core assumptions!';
        const cleanTip = p3Text.replace(/^Search NCEES Handbook under [^.]*\.\s*/i, '').trim();
        const tipSentence = cleanTip.split('.')[0] || cleanTip;
        const p3Display = `Exam Tip: ${tipSentence}!`;
        const words3 = p3Display.split(/\s+/).filter(Boolean);
        const p3Start = card.formula ? 7.6 : 4.6;
        const p3Duration = dur - p3Start;
        const wDur3 = p3Duration / Math.max(words3.length, 1);
        const timedWords3 = words3.map((w, idx) => ({
            text: w,
            start: parseFloat((p3Start + idx * wDur3).toFixed(2)),
            end: parseFloat((p3Start + (idx + 1) * wDur3).toFixed(2))
        }));
        cues.push({
            start: p3Start,
            end: dur,
            words: timedWords3
        });

        return cues;
    }

    
    // Flashcard Video Audio Control (Mute / Unmute) & User Preference Persistence
    let userAudioMuted = (function() {
        try {
            return localStorage.getItem('fe_flashcard_user_muted') === 'true';
        } catch (e) {
            return false;
        }
    })();

    function updateAudioButtonUI(isMuted, isAutoplayBlocked = false) {
        const icon = document.getElementById('fc-audio-icon');
        const text = document.getElementById('fc-audio-text');
        const btn = document.getElementById('fc-btn-toggle-audio');
        if (!icon || !text) return;
        if (isMuted) {
            icon.textContent = 'volume_off';
            if (isAutoplayBlocked) {
                text.textContent = 'Tap for Sound';
                if (btn) {
                    btn.className = 'flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold transition-all border bg-amber-500/25 text-amber-300 border-amber-400/50 hover:bg-amber-500/35 cursor-pointer shadow-sm animate-pulse';
                    btn.title = 'Sound muted by browser autoplay policy — tap here or on video to enable sound';
                }
            } else {
                text.textContent = 'Muted';
                if (btn) {
                    btn.className = 'flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold transition-all border bg-slate-800/80 text-amber-300 border-amber-500/40 hover:bg-amber-500/20 cursor-pointer shadow-sm';
                    btn.title = 'Sound is muted — click to unmute';
                }
            }
        } else {
            icon.textContent = 'volume_up';
            text.textContent = 'Sound On';
            if (btn) {
                btn.className = 'flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold transition-all border bg-[#FF006E]/20 text-pink-300 border border-[#FF006E]/40 hover:bg-[#FF006E]/30 cursor-pointer shadow-sm';
                btn.title = 'Sound is active — click to mute';
            }
        }
    }

    function armOneTouchUnmute() {
        const container = document.getElementById('fc-back-video-container');
        if (!container || container._oneTouchArmed) return;
        container._oneTouchArmed = true;

        const unmuteHandler = (e) => {
            const video = document.getElementById('fc-back-video');
            if (video && video.muted && !userAudioMuted) {
                video.muted = false;
                updateAudioButtonUI(false);
                if (video.paused) video.play().catch(() => {});
            }
            container.removeEventListener('click', unmuteHandler);
            container.removeEventListener('touchstart', unmuteHandler);
            container._oneTouchArmed = false;
        };

        container.addEventListener('click', unmuteHandler, { once: true });
        container.addEventListener('touchstart', unmuteHandler, { once: true, passive: true });
    }

    function toggleFlashcardAudio() {
        const video = document.getElementById('fc-back-video');
        if (!video) return;
        userAudioMuted = !video.muted;
        try {
            localStorage.setItem('fe_flashcard_user_muted', userAudioMuted ? 'true' : 'false');
        } catch (e) {}

        video.muted = userAudioMuted;
        updateAudioButtonUI(video.muted);

        if (!video.muted && video.paused) {
            video.play().catch(() => {});
        }
    }

    function updateKaraokeUI() {
        const btn = document.getElementById('fc-btn-toggle-captions');
        const statusText = document.getElementById('fc-caption-status-text');
        const overlay = document.getElementById('fc-video-caption-overlay');
        const box = document.getElementById('fc-karaoke-box');
        const card = currentDeck[currentIndex];
        const captions = getCardCaptions(card);
        const hasCaptions = Boolean(card && card.videoUrl && captions.length > 0);

        if (!hasCaptions || activeMediaTab !== 'video') {
            if (btn) {
                btn.classList.add('hidden');
                btn.classList.remove('flex');
            }
            if (overlay) overlay.classList.add('hidden');
            if (box) box.classList.add('hidden');
            return;
        }

        if (btn) {
            btn.classList.remove('hidden');
            btn.classList.add('flex');
            if (karaokeActive) {
                btn.className = 'flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold transition-all border bg-[#FF006E]/20 text-pink-300 border border-[#FF006E]/40 hover:bg-[#FF006E]/30 cursor-pointer shadow-sm';
                if (statusText) statusText.textContent = 'CC On';
            } else {
                btn.className = 'flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold transition-all border bg-slate-800/80 text-slate-400 border-slate-700 hover:text-slate-200 cursor-pointer';
                if (statusText) statusText.textContent = 'CC Off';
            }
        }

        if (overlay) {
            if (karaokeActive) {
                overlay.classList.remove('hidden');
            } else {
                overlay.classList.add('hidden');
                if (box) box.classList.add('hidden');
            }
        }
    }

    function initKaraokeCues(card) {
        currentActiveCueIndex = -1;
        const textEl = document.getElementById('fc-karaoke-text');
        const box = document.getElementById('fc-karaoke-box');
        if (textEl) textEl.innerHTML = '';
        if (box) box.classList.add('hidden');
        updateKaraokeUI();
    }

    function renderKaraokeCue(cue, cueIndex) {
        currentActiveCueIndex = cueIndex;
        const textEl = document.getElementById('fc-karaoke-text');
        const box = document.getElementById('fc-karaoke-box');
        if (!textEl || !box) return;

        box.classList.remove('hidden');

        if (cue.isEquation) {
            // Presenter is showing/stating the equation: render full MathJax formula with Apple dock badge
            textEl.innerHTML = `<div class="inline-flex items-center gap-2.5 py-0.5 px-2 font-mono tracking-wide text-sm sm:text-base text-pink-300"><span class="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-[#FF006E]/20 text-pink-300 border border-[#FF006E]/40 shadow-sm">NCEES Equation</span><span>${cue.text}</span></div>`;
            triggerMathTypeset([textEl]);
        } else if (cue.words && Array.isArray(cue.words)) {
            // Render Karaoke words
            textEl.innerHTML = cue.words.map((w, idx) => {
                return `<span class="fc-karaoke-word" data-idx="${idx}" data-start="${w.start}" data-end="${w.end}">${w.text}</span>`;
            }).join(' ');
        } else if (cue.text) {
            textEl.textContent = cue.text;
        }
    }

    function wireKaraokeVideoEvents() {
        const video = document.getElementById('fc-back-video');
        if (!video || video._karaokeWired) return;
        video._karaokeWired = true;

        video.addEventListener('volumechange', () => {
            updateAudioButtonUI(video.muted);
        });

        video.addEventListener('timeupdate', () => {
            const card = currentDeck[currentIndex];
            const overlay = document.getElementById('fc-video-caption-overlay');
            const box = document.getElementById('fc-karaoke-box');
            const textEl = document.getElementById('fc-karaoke-text');
            const captions = getCardCaptions(card);

            if (!card || !card.videoUrl || captions.length === 0 || !karaokeActive) {
                if (box) box.classList.add('hidden');
                return;
            }

            const t = video.currentTime;
            const newIndex = captions.findIndex(c => t >= c.start && t < c.end);

            if (newIndex === -1) {
                currentActiveCueIndex = -1;
                if (box) box.classList.add('hidden');
                return;
            }

            const activeCue = captions[newIndex];

            // If cue index changed, rebuild the cue content
            if (newIndex !== currentActiveCueIndex) {
                renderKaraokeCue(activeCue, newIndex);
            }

            // If cue has words, update the instant Karaoke highlight
            if (activeCue.words && textEl) {
                const wordSpans = textEl.querySelectorAll('.fc-karaoke-word');
                wordSpans.forEach(span => {
                    const start = parseFloat(span.dataset.start);
                    const end = parseFloat(span.dataset.end);
                    if (t < start) {
                        span.className = 'fc-karaoke-word';
                    } else if (t >= start && t < end) {
                        span.className = 'fc-karaoke-word is-active';
                    } else {
                        span.className = 'fc-karaoke-word is-spoken';
                    }
                });
            }
        });
    }

    // Open Blueprint Lightbox
    function openBlueprintLightbox() {
        const card = currentDeck[currentIndex];
        if (!card || !card.imageUrl) return;
        const lightbox = document.getElementById('fc-blueprint-lightbox');
        const img = document.getElementById('fc-lightbox-img');
        const title = document.getElementById('fc-lightbox-title');
        if (img) img.src = card.imageUrl;
        if (title) {
            title.innerHTML = `<span class="material-symbols-outlined text-[18px]">architecture</span><span>${card.imageTitle || card.title || 'Technical Blueprint Diagram'}</span>`;
        }
        if (lightbox) {
            lightbox.classList.remove('hidden');
            lightbox.classList.add('flex');
        }
    }

    // Close Blueprint Lightbox
    function closeBlueprintLightbox() {
        const lightbox = document.getElementById('fc-blueprint-lightbox');
        if (lightbox) {
            lightbox.classList.add('hidden');
            lightbox.classList.remove('flex');
        }
    }

    // Flip action (Direct view: no-op)
    function flipCard() {
        // Direct back-side view: no flip action needed
    }

    // Previous card action
    function prevCard() {
        if (currentDeck.length === 0) return;
        const video = document.getElementById('fc-back-video');
        if (video) {
            video.pause();
            if (!userAudioMuted) video.muted = false;
        }

        currentIndex = (currentIndex - 1 + currentDeck.length) % currentDeck.length;
        renderCard();
    }

    // Next card action
    function nextCard() {
        if (currentDeck.length === 0) return;
        const video = document.getElementById('fc-back-video');
        if (video) {
            video.pause();
            if (!userAudioMuted) video.muted = false;
        }

        currentIndex = (currentIndex + 1) % currentDeck.length;
        renderCard();
    }

    // Shuffle deck
    function shuffleCards() {
        if (currentDeck.length <= 1) return;
        const video = document.getElementById('fc-back-video');
        if (video) video.pause();

        for (let i = currentDeck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [currentDeck[i], currentDeck[j]] = [currentDeck[j], currentDeck[i]];
        }
        currentIndex = 0;
        renderCard();
    }

    // Open Flashcard Studio Modal
    function openFlashcardStudio(disc, mode, subjectFilter, targetCardTitle) {
        currentDiscipline = disc || currentDiscipline;
        currentMode = mode || currentMode;
        if (typeof subjectFilter !== 'undefined') {
            currentSubjectFilter = subjectFilter;
        }

        const actualDisc = (currentDiscipline === 'current' || !currentDiscipline) 
            ? getActiveDiscipline() 
            : currentDiscipline;
        if (actualDisc === 'all' || !DISCIPLINE_SUBJECT_CONFIG[actualDisc]) {
            currentSubjectFilter = 'all';
        }

        currentDeck = buildSessionQueue(currentDiscipline, currentMode, currentSubjectFilter);
        currentIndex = 0;
        isFlipped = true;

        if (targetCardTitle && currentDeck && currentDeck.length > 0) {
            const cleanTarget = targetCardTitle.toLowerCase().trim();
            const foundIdx = currentDeck.findIndex(c => 
                (c.title && c.title.toLowerCase().trim() === cleanTarget) ||
                (c.title && c.title.toLowerCase().includes(cleanTarget))
            );
            if (foundIdx !== -1) {
                currentIndex = foundIdx;
            }
        }

        // Immediately preload first 8 cards in this session
        if (currentDeck && currentDeck.length > 0) {
            for (let i = 0; i < Math.min(8, currentDeck.length); i++) {
                if (currentDeck[i].imageUrl) preloadCardImage(currentDeck[i].imageUrl);
            }
        }

        const modal = document.getElementById('fe-flashcards-modal');
        const card = document.getElementById('flashcard-studio-card');
        if (!modal) return;

        modal.classList.remove('hidden', 'opacity-0');
        modal.classList.add('opacity-100');
        modal.style.display = 'flex';
        modal.style.opacity = '1';
        modal.style.visibility = 'visible';
        modal.style.pointerEvents = 'auto';
        if (card) {
            card.classList.remove('scale-95', 'opacity-0');
            card.classList.add('scale-100', 'opacity-100');
            card.style.opacity = '1';
            card.style.transform = 'scale(1)';
        }

        // Set select values
        const discSelect = document.getElementById('fc-discipline-select');
        const modeSelect = document.getElementById('fc-mode-select');
        if (discSelect) discSelect.value = currentDiscipline;
        if (modeSelect) modeSelect.value = currentMode;

        if (actualDisc !== 'all' && DISCIPLINE_SUBJECT_CONFIG[actualDisc]) {
            const datasets = window.THEOREMS_BY_DISCIPLINE || {};
            const fullDeck = (datasets[actualDisc] || []).filter(card => Boolean(card && card.videoUrl));
            updateSubjectSelectOptions(fullDeck, actualDisc);
        }
        syncSubjectSelectVisibility();

        renderCard();
    }

    // Close Flashcard Studio Modal
    function closeFlashcardStudio(resetTab = true) {
        const modal = document.getElementById('fe-flashcards-modal');
        const card = document.getElementById('flashcard-studio-card');
        const video = document.getElementById('fc-back-video');
        const driveFrame = document.getElementById('fc-back-drive-frame');
        if (driveFrame) {
            driveFrame.src = '';
            driveFrame.classList.add('hidden');
        }
        if (video) {
            try {
                video.pause();
                video.currentTime = 0;
            } catch (err) {}
        }

        if (modal) {
            modal.classList.remove('opacity-100');
            modal.classList.add('opacity-0');
            modal.style.opacity = '0';
            modal.style.pointerEvents = 'none';
            if (card) {
                card.classList.remove('scale-100', 'opacity-100');
                card.classList.add('scale-95', 'opacity-0');
                card.style.opacity = '0';
                card.style.transform = 'scale(0.95)';
            }
            setTimeout(() => {
                modal.classList.add('hidden');
                modal.style.display = 'none';
                modal.style.visibility = 'hidden';
            }, 250);
        }

        if (resetTab && typeof window.switchStudyMode === 'function') {
            window.switchStudyMode('notes');
        }
    }

    
    // Close Megamenu on click outside
    document.addEventListener('click', (e) => {
        const dropdown = document.getElementById('fc-megamenu-dropdown');
        const trigger = document.getElementById('fc-megamenu-trigger');
        if (!dropdown || dropdown.classList.contains('hidden')) return;
        // Never close if clicked inside the dropdown or trigger
        if (dropdown.contains(e.target) || (trigger && trigger.contains(e.target))) return;
        closeMegamenu();
    });

    // Reposition on window resize
    window.addEventListener('resize', () => {
        const dropdown = document.getElementById('fc-megamenu-dropdown');
        const trigger = document.getElementById('fc-megamenu-trigger');
        if (!dropdown || dropdown.classList.contains('hidden') || !trigger) return;
        const rect = trigger.getBoundingClientRect();
        const isMobile = window.innerWidth < 640;
        if (isMobile) {
            dropdown.style.top = `${Math.min(rect.bottom + 8, window.innerHeight - 480)}px`;
            dropdown.style.left = '8px';
            dropdown.style.right = '8px';
            dropdown.style.width = 'auto';
        } else {
            const dropdownWidth = Math.min(1240, window.innerWidth - 32);
            let left = Math.max(16, (window.innerWidth - dropdownWidth) / 2);
            dropdown.style.top = `${Math.min(rect.bottom + 8, window.innerHeight - 580)}px`;
            dropdown.style.left = `${left}px`;
            dropdown.style.width = `${dropdownWidth}px`;
        }
    });

    // Attach Keyboard Hotkeys
    document.addEventListener('keydown', (e) => {
        const modal = document.getElementById('fe-flashcards-modal');
        if (!modal || modal.classList.contains('hidden') || modal.style.display === 'none') return;

        if (e.target && (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT')) return;

        if (e.code === 'Escape') {
            const lb = document.getElementById('fc-blueprint-lightbox');
            if (lb && !lb.classList.contains('hidden')) {
                e.preventDefault();
                closeBlueprintLightbox();
                return;
            }
            e.preventDefault();
            closeFlashcardStudio();
        } else if (e.code === 'Space' || e.code === 'Enter') {
            e.preventDefault();
            nextCard();
        } else if (e.code === 'ArrowLeft') {
            e.preventDefault();
            prevCard();
        } else if (e.code === 'ArrowRight') {
            e.preventDefault();
            nextCard();
        }
    });

    // Wire studio controls and button click events (idempotent)
    function wireStudioControls() {
        const discSelect = document.getElementById('fc-discipline-select');
        const modeSelect = document.getElementById('fc-mode-select');
        const subjectSelect = document.getElementById('fc-subject-select');

        if (discSelect && !discSelect.dataset.wired) {
            discSelect.dataset.wired = 'true';
            discSelect.addEventListener('change', (e) => {
                currentDiscipline = e.target.value;
                currentSubjectFilter = 'all';
                openFlashcardStudio(currentDiscipline, currentMode, currentSubjectFilter);
            });
        }

        if (modeSelect && !modeSelect.dataset.wired) {
            modeSelect.dataset.wired = 'true';
            modeSelect.addEventListener('change', (e) => {
                currentMode = e.target.value;
                openFlashcardStudio(currentDiscipline, currentMode, currentSubjectFilter);
            });
        }

        if (subjectSelect && !subjectSelect.dataset.wired) {
            subjectSelect.dataset.wired = 'true';
            subjectSelect.addEventListener('change', (e) => {
                currentSubjectFilter = e.target.value;
                openFlashcardStudio(currentDiscipline, currentMode, currentSubjectFilter);
            });
        }

        // Wire Megamenu Trigger & Controls
        const trigger = document.getElementById('fc-megamenu-trigger');
        const closeBtnMegamenu = document.getElementById('fc-megamenu-close-btn');
        const backdrop = document.getElementById('fc-megamenu-backdrop');
        const allBtn = document.getElementById('fc-megamenu-all-btn');
        const searchInput = document.getElementById('fc-megamenu-search');

        if (trigger && (!trigger.dataset || !trigger.dataset.wired)) {
            if (trigger.dataset) trigger.dataset.wired = 'true';
            trigger.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const dropdown = document.getElementById('fc-megamenu-dropdown');
                if (dropdown && !dropdown.classList.contains('hidden')) {
                    closeMegamenu();
                } else {
                    openMegamenu();
                }
            });
        }

        if (closeBtnMegamenu && (!closeBtnMegamenu.dataset || !closeBtnMegamenu.dataset.wired)) {
            if (closeBtnMegamenu.dataset) closeBtnMegamenu.dataset.wired = 'true';
            closeBtnMegamenu.addEventListener('click', (e) => {
                e.preventDefault();
                closeMegamenu();
            });
        }

        if (backdrop && (!backdrop.dataset || !backdrop.dataset.wired)) {
            if (backdrop.dataset) backdrop.dataset.wired = 'true';
            backdrop.addEventListener('click', () => {
                closeMegamenu();
            });
        }

        if (allBtn && (!allBtn.dataset || !allBtn.dataset.wired)) {
            if (allBtn.dataset) allBtn.dataset.wired = 'true';
            allBtn.addEventListener('click', (e) => {
                e.preventDefault();
                window.selectFlashcardSubjectChapter('all', 'all');
            });
        }

        if (searchInput && (!searchInput.dataset || !searchInput.dataset.wired)) {
            if (searchInput.dataset) searchInput.dataset.wired = 'true';
            searchInput.addEventListener('input', (e) => {
                const q = e.target.value;
                renderMegamenuSubjects(q);
                renderMegamenuChapters(q);
            });
        }


        // Top-right Close Button
        const closeBtn = document.getElementById('fc-close-btn');
        if (closeBtn) {
            closeBtn.onclick = (e) => {
                if (e) { e.preventDefault(); e.stopPropagation(); }
                closeFlashcardStudio();
            };
        }

        // Bottom-right Next Button
        const nextBtn = document.getElementById('fc-btn-next');
        if (nextBtn) {
            nextBtn.onclick = (e) => {
                if (e) { e.preventDefault(); e.stopPropagation(); }
                nextCard();
            };
        }

        // Bottom-left Previous Button
        const prevBtn = document.getElementById('fc-btn-prev');
        if (prevBtn) {
            prevBtn.onclick = (e) => {
                if (e) { e.preventDefault(); e.stopPropagation(); }
                prevCard();
            };
        }

        // Top Shuffle Button
        const shuffleBtn = document.getElementById('fc-shuffle-btn');
        if (shuffleBtn) {
            shuffleBtn.onclick = (e) => {
                if (e) { e.preventDefault(); e.stopPropagation(); }
                shuffleCards();
            };
        }

        // Bottom Nav Revise Tab
        const reviseNavBtn = document.getElementById('bottom-nav-revise');
        if (reviseNavBtn) {
            reviseNavBtn.onclick = (e) => {
                if (e) { e.preventDefault(); e.stopPropagation(); }
                openFlashcardStudio();
            };
        }

        // Backdrop click to close (click outside flashcard container)
        const modal = document.getElementById('fe-flashcards-modal');
        if (modal) {
            modal.onclick = (e) => {
                if (e.target === modal) {
                    closeFlashcardStudio();
                }
            };
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', wireStudioControls);
    } else {
        wireStudioControls();
    }
    window.addEventListener('resize', syncSubjectSelectVisibility);

    // Re-typeset active flashcard when MathJax finishes loading asynchronously
    window.addEventListener('mathjax-ready', () => {
        const modal = document.getElementById('fe-flashcards-modal');
        if (modal && !modal.classList.contains('hidden')) {
            renderCard();
            if (isFlipped) {
                const backFormula = document.getElementById('fc-back-formula');
                const backDesc = document.getElementById('fc-back-desc');
                const backTip = document.getElementById('fc-back-tip');
                const backTitle = document.getElementById('fc-back-title');
                const backEls = [backFormula, backDesc, backTip, backTitle].filter(Boolean);
                triggerMathTypeset(backEls);
            }
        }
    });

    // Public Window API
    window.setMediaTab = setMediaTab;
    window.openBlueprintLightbox = openBlueprintLightbox;
    window.closeBlueprintLightbox = closeBlueprintLightbox;
    window.openFlashcardStudio = openFlashcardStudio;
    window.jumpToFlashcard = function(target) {
        if (!currentDeck || currentDeck.length === 0) return false;
        if (typeof target === 'number') {
            currentIndex = Math.max(0, Math.min(target, currentDeck.length - 1));
            renderCard();
            return true;
        }
        const clean = String(target).trim().toLowerCase();
        const idx = currentDeck.findIndex(c => (c.title || '').trim().toLowerCase() === clean || (c.title || '').toLowerCase().includes(clean));
        if (idx !== -1) {
            currentIndex = idx;
            renderCard();
            return true;
        }
        return false;
    };
    window.closeFlashcardStudio = closeFlashcardStudio;
    window.flipFlashcard = flipCard;
    window.prevFlashcard = prevCard;
    window.nextFlashcard = nextCard;
    window.shuffleFlashcards = shuffleCards;
    window.toggleKaraokeCaptions = toggleKaraokeCaptions;
    window.toggleFlashcardAudio = toggleFlashcardAudio;
    window.toggleTeleprompter = toggleKaraokeCaptions;
    window.toggleSolvedExample = toggleSolvedExample;
    window.toggleSolvedExampleSolution = toggleSolvedExampleSolution;
    window.selectSolvedExampleOption = selectSolvedExampleOption;
    // Backwards compatibility aliases
    window.rateFlashcard = nextCard;
    window.restartFlashcardSession = () => openFlashcardStudio(currentDiscipline, currentMode, currentSubjectFilter);
    window.DISCIPLINE_SUBJECT_CONFIG = DISCIPLINE_SUBJECT_CONFIG;

})();

    // Idle Background Preloader for Flashcard Blueprints
    if (typeof window !== 'undefined') {
        const idlePreloadTheorems = () => {
            try {
                const datasets = window.THEOREMS_BY_DISCIPLINE || {};
                let count = 0;
                for (const d of Object.keys(datasets)) {
                    for (const t of datasets[d]) {
                        if (t && t.imageUrl && !preloadedImageCache.has(t.imageUrl)) {
                            preloadCardImage(t.imageUrl);
                            count++;
                            if (count >= 15) return;
                        }
                    }
                }
            } catch (err) {}
        };
        if ('requestIdleCallback' in window) {
            window.requestIdleCallback(idlePreloadTheorems, { timeout: 3000 });
        } else {
            setTimeout(idlePreloadTheorems, 2000);
        }
    }

// --- END js/fe-flashcards.js ---

