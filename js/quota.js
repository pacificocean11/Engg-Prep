/**
 * Engg.tv Weekly Freemium Quota, Upgrade Request Form (with hidden admin email),
 * and Admin Upgrade Panel.
 *
 * Limits for `free` tier:
 *   - Study (notes/flashcards): Unlimited / generous preview
 *   - Evaluate (quizzes):       2 quizzes per UTC ISO week
 *   - Evaluate (mock exams):    Premium only
 *   - TV (Long Videos only):    4 unique long videos per UTC ISO week
 *                               (10-second clips on the login page and inside the Study section are NEVER counted or limited)
 *
 * Existing users and admin remain `premium`.
 * Temporary policy: DEFAULT_NEW_USER_TIER is set to 'premium' until further notice.
 * To re-enable freemium limits for new sign-ups later, switch DEFAULT_NEW_USER_TIER (and login.html/app.js defaults) back to 'free'.
 * Admin recipient email is strictly server-side and NEVER included in this file.
 */
(function (global) {
    'use strict';

    const DEFAULT_NEW_USER_TIER = 'premium';

    const LIMITS = {
        quizzesPerWeek: 2,
        videosPerWeek: 4
    };

    const STORAGE_PREFIX = 'enggtv_weekly_usage_';

    // ── Week Helpers (UTC, resets every Monday 00:00 UTC) ──────────────
    function getIsoWeekKey(date) {
        const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
        const dayNum = d.getUTCDay() || 7;
        d.setUTCDate(d.getUTCDate() + 4 - dayNum);
        const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
        const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
        return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
    }

    function getCurrentWeekKey() {
        return getIsoWeekKey(new Date());
    }

    function getNextResetDate() {
        const now = new Date();
        const day = now.getUTCDay(); // 0=Sun, 1=Mon, ...
        const daysUntilMonday = day === 0 ? 1 : (8 - day);
        return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysUntilMonday, 0, 0, 0));
    }

    function getTimeUntilReset() {
        const diffMs = Math.max(0, getNextResetDate().getTime() - Date.now());
        const totalHours = Math.floor(diffMs / 3600000);
        const days = Math.floor(totalHours / 24);
        const hours = totalHours % 24;
        const minutes = Math.floor((diffMs % 3600000) / 60000);
        if (days > 0) return `${days} day${days === 1 ? '' : 's'}, ${hours} hr${hours === 1 ? '' : 's'}`;
        if (hours > 0) return `${hours} hr${hours === 1 ? '' : 's'}, ${minutes} min`;
        return `${Math.max(1, minutes)} min`;
    }

    // ── User & Tier Helpers ────────────────────────────────────────────
    function getCurrentUser() {
        if (global.state && global.state.user) return global.state.user;
        try {
            return JSON.parse(localStorage.getItem('enggtv_user')) || { tier: DEFAULT_NEW_USER_TIER, username: 'guest' };
        } catch (e) {
            return { tier: DEFAULT_NEW_USER_TIER, username: 'guest' };
        }
    }

    function getUserKey() {
        const u = getCurrentUser();
        return u.uid || u.username || 'guest';
    }

    function isAdmin() {
        const u = getCurrentUser();
        const uname = String(u.username || '').toLowerCase();
        return uname === 'admin' || u.role === 'admin' || u.tier === 'admin';
    }

    function isPremium() {
        const u = getCurrentUser();
        if (isAdmin()) return true;
        return String(u.tier || '').toLowerCase() === 'premium';
    }

    // ── Usage Storage (localStorage + Firestore) ───────────────────────
    function freshUsage(weekKey) {
        return {
            weekKey: weekKey || getCurrentWeekKey(),
            quizzesUsed: 0,
            quizIds: [],
            videosUsed: 0,
            videoIds: []
        };
    }

    function normalizeUsage(raw) {
        const currentWeek = getCurrentWeekKey();
        if (!raw || typeof raw !== 'object' || raw.weekKey !== currentWeek) {
            return freshUsage(currentWeek);
        }
        const quizIds = Array.isArray(raw.quizIds) ? [...new Set(raw.quizIds.filter(Boolean))] : [];
        const videoIds = Array.isArray(raw.videoIds) ? [...new Set(raw.videoIds.filter(Boolean))] : [];
        return {
            weekKey: currentWeek,
            quizzesUsed: Math.max(Number(raw.quizzesUsed) || 0, quizIds.length),
            quizIds,
            videosUsed: Math.max(Number(raw.videosUsed) || 0, videoIds.length),
            videoIds
        };
    }

    function getUsage() {
        try {
            const raw = JSON.parse(localStorage.getItem(STORAGE_PREFIX + getUserKey()));
            return normalizeUsage(raw);
        } catch (e) {
            return freshUsage();
        }
    }

    function saveUsage(usage, syncCloud = true) {
        const clean = normalizeUsage(usage);
        try {
            localStorage.setItem(STORAGE_PREFIX + getUserKey(), JSON.stringify(clean));
        } catch (e) {}

        if (syncCloud && global.firebaseDb) {
            const u = getCurrentUser();
            const docId = u.uid || u.username;
            if (docId && docId !== 'guest') {
                global.firebaseDb.collection('users').doc(docId)
                    .set({ weeklyUsage: clean }, { merge: true })
                    .catch(err => console.warn('Could not sync weeklyUsage:', err.message));
            }
        }
        renderQuotaBadges();
        return clean;
    }

    function hydrateFromCloud(data) {
        if (!data || typeof data !== 'object') return;
        const u = getCurrentUser();

        if (data.tier && data.tier !== u.tier) {
            u.tier = data.tier;
            if (global.state && global.state.user) global.state.user.tier = data.tier;
            try { localStorage.setItem('enggtv_user', JSON.stringify(u)); } catch (e) {}
            if (typeof global.updateUIForTier === 'function') global.updateUIForTier();
        }

        if (data.weeklyUsage) {
            const cloud = normalizeUsage(data.weeklyUsage);
            const local = getUsage();
            const mergedQuizIds = [...new Set([...local.quizIds, ...cloud.quizIds])];
            const mergedVideoIds = [...new Set([...local.videoIds, ...cloud.videoIds])];
            const merged = {
                weekKey: getCurrentWeekKey(),
                quizIds: mergedQuizIds,
                quizzesUsed: Math.max(local.quizzesUsed, cloud.quizzesUsed, mergedQuizIds.length),
                videoIds: mergedVideoIds,
                videosUsed: Math.max(local.videosUsed, cloud.videosUsed, mergedVideoIds.length)
            };
            saveUsage(merged, false);
        }

        ensureAdminMenuButton();
        renderQuotaBadges();
    }

    // ── Quota Checks & Recording ───────────────────────────────────────
    function canStartQuiz() {
        if (isPremium()) return true;
        const usage = getUsage();
        if (usage.quizzesUsed >= LIMITS.quizzesPerWeek) {
            openUpgradeModal('quiz');
            return false;
        }
        return true;
    }

    function recordQuizStart(quizId) {
        if (isPremium()) return;
        const usage = getUsage();
        const id = quizId || `quiz_${Date.now()}`;
        if (!usage.quizIds.includes(id)) {
            usage.quizIds.push(id);
            usage.quizzesUsed = Math.max(usage.quizzesUsed + 1, usage.quizIds.length);
            saveUsage(usage, true);
        }
    }

    function canStartMockExam() {
        if (isPremium()) return true;
        openUpgradeModal('mock');
        return false;
    }

    function canWatchVideo(videoId) {
        if (isPremium()) return true;
        const usage = getUsage();
        if (videoId && usage.videoIds.includes(videoId)) return true; // Rewatch allowed!
        if (usage.videosUsed >= LIMITS.videosPerWeek) {
            openUpgradeModal('video');
            return false;
        }
        return true;
    }

    function recordVideoWatch(videoId) {
        if (isPremium() || !videoId) return;
        const usage = getUsage();
        if (!usage.videoIds.includes(videoId)) {
            usage.videoIds.push(videoId);
            usage.videosUsed = Math.max(usage.videosUsed + 1, usage.videoIds.length);
            saveUsage(usage, true);
        }
    }

    // ── Remaining Quota Pills ──────────────────────────────────────────
    function renderQuotaBadges() {
        const existingTv = document.getElementById('tv-quota-pill');
        const existingHeader = document.getElementById('header-quota-pill');

        if (isPremium()) {
            if (existingTv) existingTv.remove();
            if (existingHeader) existingHeader.remove();
            return;
        }

        const usage = getUsage();
        const qLeft = Math.max(0, LIMITS.quizzesPerWeek - usage.quizzesUsed);
        const vLeft = Math.max(0, LIMITS.videosPerWeek - usage.videosUsed);
        const resetStr = getTimeUntilReset();

        // Header compact pill (visible for free users)
        const pointsBadge = document.getElementById('header-points-badge');
        if (pointsBadge && pointsBadge.parentElement) {
            let pill = existingHeader;
            if (!pill) {
                pill = document.createElement('button');
                pill.id = 'header-quota-pill';
                pill.type = 'button';
                pill.className = 'hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-indigo-500/10 dark:bg-indigo-500/20 border border-indigo-500/30 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold cursor-pointer hover:bg-indigo-500/20 transition-all shrink-0';
                pill.onclick = () => openUpgradeModal('info');
                pointsBadge.parentElement.insertBefore(pill, pointsBadge);
            }
            pill.title = `Weekly free limit resets in ${resetStr}. Click to unlock Premium & a bonus 1-hour demo lecture.`;
            pill.innerHTML = `<span class="material-symbols-outlined text-[13px]">hourglass_top</span><span>Free: ${qLeft}Q · ${vLeft}V</span>`;
        }

        // TV section quota pill
        const coursesSec = document.getElementById('courses-section');
        if (coursesSec) {
            let pill = existingTv;
            if (!pill) {
                pill = document.createElement('div');
                pill.id = 'tv-quota-pill';
                pill.className = 'mb-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 text-xs';
                coursesSec.insertBefore(pill, coursesSec.firstChild);
            }
            pill.innerHTML = `
                <div class="flex items-center gap-2 text-indigo-900 dark:text-indigo-200 font-semibold">
                    <span class="material-symbols-outlined text-[18px] text-indigo-500">live_tv</span>
                    <span>Free Weekly TV Allowance: <strong>${vLeft} of ${LIMITS.videosPerWeek}</strong> videos left (resets in ${resetStr})</span>
                </div>
                <button type="button" onclick="window.EnggQuota.openUpgradeModal('video')" class="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] cursor-pointer transition-all shadow-sm">
                    Upgrade + Free 1-Hr Demo
                </button>
            `;
        }
    }

    // ── Upgrade / Contact Admin Modal (Admin Email NEVER Exposed) ──────
    function ensureUpgradeModal() {
        let modal = document.getElementById('upgrade-quota-modal');
        if (modal) return modal;

        modal = document.createElement('div');
        modal.id = 'upgrade-quota-modal';
        modal.className = 'fixed inset-0 hidden items-center justify-center p-4 bg-slate-900/70 backdrop-blur-md overflow-y-auto';
        modal.style.zIndex = '10120';
        modal.innerHTML = `
            <div class="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-auto">
                <div class="bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 px-6 py-5 text-white relative">
                    <button type="button" id="uqm-close-btn" class="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer transition-colors" aria-label="Close">
                        <span class="material-symbols-outlined text-[18px]">close</span>
                    </button>
                    <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 text-[10px] font-bold uppercase tracking-wider mb-2">
                        <span class="material-symbols-outlined text-[13px]">workspace_premium</span>
                        <span id="uqm-badge-text">Weekly Limit Reached</span>
                    </div>
                    <h3 id="uqm-title" class="text-xl font-extrabold leading-tight">Unlock Unlimited Access</h3>
                    <p id="uqm-subtitle" class="text-xs text-white/90 mt-1"></p>
                </div>

                <div class="p-6">
                    <!-- Bonus Offer Banner -->
                    <div class="mb-5 p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-start gap-3">
                        <span class="material-symbols-outlined text-amber-500 text-[22px] shrink-0 mt-0.5">redeem</span>
                        <div class="text-xs text-amber-900 dark:text-amber-100 leading-relaxed">
                            <strong class="block text-amber-950 dark:text-amber-50 mb-0.5">Bonus: 1-Hour Demo Lecture Included!</strong>
                            Submit the contact form below to reach our admin team securely. When you complete this step, you will be granted <strong>one bonus 1-hour live demo lecture</strong> to help kick off your FE prep.
                        </div>
                    </div>

                    <form id="uqm-contact-form" class="space-y-4">
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1" for="uqm-exam-plan">When are you planning to take the exam? *</label>
                                <select id="uqm-exam-plan" required class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-3 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500">
                                    <option value="">Select timeframe...</option>
                                    <option value="Within 1 month">Within 1 month</option>
                                    <option value="1–3 months">1–3 months</option>
                                    <option value="3–6 months">3–6 months</option>
                                    <option value="6+ months">6+ months</option>
                                    <option value="Not sure yet">Not sure yet</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1" for="uqm-attempts">Previous exam attempts *</label>
                                <select id="uqm-attempts" required class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-3 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500">
                                    <option value="">Select attempts...</option>
                                    <option value="0 (First attempt)">0 (First attempt)</option>
                                    <option value="1">1 time</option>
                                    <option value="2">2 times</option>
                                    <option value="3+">3 or more times</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1" for="uqm-reply-email">Your email address (for our reply &amp; demo invite) *</label>
                            <input id="uqm-reply-email" type="email" required placeholder="you@example.com" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                        </div>

                        <div>
                            <label class="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1" for="uqm-timezone-time">Your timezone &amp; possible demo lecture time *</label>
                            <textarea id="uqm-timezone-time" rows="3" required placeholder="Example: EST (UTC-5). Available weekdays after 6:00 PM or Saturday mornings around 10:00 AM. Would love to cover Statics or Fluids." class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"></textarea>
                        </div>

                        <div id="uqm-status-msg" class="hidden rounded-xl px-3 py-2 text-xs font-semibold"></div>

                        <div class="flex flex-col sm:flex-row gap-2.5 pt-1">
                            <button type="submit" id="uqm-submit-btn" class="flex-1 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-md">
                                <span class="material-symbols-outlined text-[16px]">send</span>
                                <span>Send Request &amp; Claim 1-Hr Demo</span>
                            </button>
                            <button type="button" id="uqm-later-btn" class="py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer transition-all">
                                Wait Until Next Week
                            </button>
                        </div>
                        <p class="text-[10px] text-center text-slate-500 dark:text-slate-400">
                            Your message is sent securely to our admin team. You can continue using the <strong>Study</strong> preview while you wait.
                        </p>
                    </form>

                    <!-- Success View -->
                    <div id="uqm-success-view" class="hidden text-center py-4 space-y-3">
                        <div class="w-14 h-14 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                            <span class="material-symbols-outlined text-[32px]">check_circle</span>
                        </div>
                        <h4 class="text-lg font-extrabold text-slate-900 dark:text-white">Request Sent!</h4>
                        <p id="uqm-success-detail" class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-sm mx-auto"></p>
                        <button type="button" id="uqm-done-btn" class="mt-2 px-6 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold cursor-pointer">
                            Back to Study
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        const close = () => {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        };
        modal.querySelector('#uqm-close-btn').onclick = close;
        modal.querySelector('#uqm-later-btn').onclick = close;
        modal.querySelector('#uqm-done-btn').onclick = close;
        modal.addEventListener('click', (e) => { if (e.target === modal) close(); });

        const form = modal.querySelector('#uqm-contact-form');
        form.addEventListener('submit', handleUpgradeSubmit);

        return modal;
    }

    function openUpgradeModal(reason) {
        const modal = ensureUpgradeModal();
        const resetStr = getTimeUntilReset();
        const usage = getUsage();

        const badge = modal.querySelector('#uqm-badge-text');
        const title = modal.querySelector('#uqm-title');
        const subtitle = modal.querySelector('#uqm-subtitle');
        const form = modal.querySelector('#uqm-contact-form');
        const success = modal.querySelector('#uqm-success-view');
        const statusMsg = modal.querySelector('#uqm-status-msg');
        const emailInput = modal.querySelector('#uqm-reply-email');

        form.classList.remove('hidden');
        success.classList.add('hidden');
        statusMsg.classList.add('hidden');

        const u = getCurrentUser();
        if (emailInput && !emailInput.value && u.email) {
            emailInput.value = u.email;
        }

        if (reason === 'quiz') {
            badge.textContent = `Weekly Quiz Limit (${usage.quizzesUsed}/${LIMITS.quizzesPerWeek})`;
            title.textContent = 'You Used Both Free Quizzes This Week';
            subtitle.textContent = `Your next 2 free quizzes unlock in ${resetStr}, or contact us below for Premium access.`;
        } else if (reason === 'video') {
            badge.textContent = `Weekly TV Limit (${usage.videosUsed}/${LIMITS.videosPerWeek})`;
            title.textContent = 'You Watched All 4 Free Videos This Week';
            subtitle.textContent = `Your next 4 free videos unlock in ${resetStr} (rewatching this week's videos is still allowed!).`;
        } else if (reason === 'mock') {
            badge.textContent = 'Premium Feature';
            title.textContent = 'Full Mock Exams Are for Premium Members';
            subtitle.textContent = `Free members get 2 quizzes & 4 TV videos per week (resets in ${resetStr}). Contact us to unlock everything.`;
        } else {
            badge.textContent = 'Free Plan Status';
            title.textContent = `${Math.max(0, LIMITS.quizzesPerWeek - usage.quizzesUsed)} Quizzes & ${Math.max(0, LIMITS.videosPerWeek - usage.videosUsed)} Videos Left`;
            subtitle.textContent = `Weekly allowance resets in ${resetStr}. Contact us anytime to upgrade to Premium.`;
        }

        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }

    async function handleUpgradeSubmit(e) {
        e.preventDefault();
        const modal = document.getElementById('upgrade-quota-modal');
        const form = modal.querySelector('#uqm-contact-form');
        const btn = modal.querySelector('#uqm-submit-btn');
        const statusMsg = modal.querySelector('#uqm-status-msg');
        const successView = modal.querySelector('#uqm-success-view');
        const successDetail = modal.querySelector('#uqm-success-detail');

        const examPlan = modal.querySelector('#uqm-exam-plan').value.trim();
        const attempts = modal.querySelector('#uqm-attempts').value.trim();
        const replyEmail = modal.querySelector('#uqm-reply-email').value.trim();
        const timezoneAndTime = modal.querySelector('#uqm-timezone-time').value.trim();

        const u = getCurrentUser();
        const payload = {
            uid: u.uid || null,
            username: u.username || 'guest',
            userEmail: replyEmail || u.email || '',
            discipline: localStorage.getItem('enggtv_discipline') || u.discipline || 'Mechanical',
            examPlan,
            attempts,
            timezoneAndTime,
            weeklyUsage: getUsage(),
            submittedAt: new Date().toISOString()
        };

        btn.disabled = true;
        btn.innerHTML = `<span class="material-symbols-outlined text-[16px] animate-spin">sync</span><span>Sending...</span>`;
        statusMsg.classList.add('hidden');

        const emailjsConfig = {
            serviceId: 'service_flquaml',
            templateId: 'template_a97ngqw'
        };

        try {
            let emailSent = false;
            if (global.emailjs && typeof global.emailjs.send === 'function') {
                const fullMessage = [
                    `New Upgrade & Bonus 1-Hour Demo Lecture Request`,
                    `--------------------------------------------------`,
                    `Username: ${payload.username}`,
                    `Email: ${payload.userEmail}`,
                    `Discipline: ${payload.discipline}`,
                    `Planned Exam Date: ${payload.examPlan}`,
                    `Previous Attempts: ${payload.attempts}`,
                    ``,
                    `Timezone & Preferred Demo Lecture Time:`,
                    payload.timezoneAndTime,
                    ``,
                    `Bonus Granted: Yes (1-hour live demo lecture)`,
                    `Weekly Usage: ${payload.weeklyUsage.quizzesUsed} quizzes, ${payload.weeklyUsage.videosUsed} videos (${payload.weeklyUsage.weekKey})`
                ].join('\n');

                await global.emailjs.send(emailjsConfig.serviceId, emailjsConfig.templateId, {
                    name: payload.username,
                    from_name: payload.username,
                    username: payload.username,
                    email: payload.userEmail,
                    from_email: payload.userEmail,
                    user_email: payload.userEmail,
                    reply_to: payload.userEmail,
                    discipline: payload.discipline,
                    exam_plan: payload.examPlan,
                    attempts: payload.attempts,
                    timezone_and_time: payload.timezoneAndTime,
                    subject: `[Engg.tv Upgrade + 1-Hr Demo] ${payload.username} (${payload.discipline})`,
                    title: `Upgrade & 1-Hr Demo Request — ${payload.username}`,
                    message: fullMessage
                });
                emailSent = true;
            }

            let serverOk = false;
            try {
                const resp = await fetch('/api/upgrade-request', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ...payload, emailSentViaClient: emailSent })
                });
                if (resp.ok) {
                    const json = await resp.json();
                    if (json && json.ok) serverOk = true;
                }
            } catch (networkErr) {
                // Static hosting fallback: persist directly to Firestore upgradeRequests
            }

            if (!serverOk && global.firebaseDb) {
                try {
                    const ref = await global.firebaseDb.collection('upgradeRequests').add({
                        ...payload,
                        status: 'pending',
                        emailSentViaClient: emailSent,
                        bonusDemoGranted: true
                    });
                    if (payload.uid) {
                        await global.firebaseDb.collection('users').doc(payload.uid).set({
                            demoLectureBonus: {
                                granted: true,
                                grantedAt: new Date().toISOString(),
                                requestId: ref.id
                            }
                        }, { merge: true });
                    }
                } catch (fbErr) {
                    if (!emailSent) throw fbErr;
                }
            } else if (!serverOk && !emailSent) {
                throw new Error('Unable to send request right now. Please check your connection and try again.');
            }

            form.classList.add('hidden');
            successView.classList.remove('hidden');
            successDetail.innerHTML = `Your message has been delivered to our admin team! As a thank-you for completing this step, you have been granted <strong>one bonus 1-hour demo lecture</strong>. We'll reach out to <strong>${escapeHtml(replyEmail)}</strong> soon to schedule it and discuss Premium membership or tutoring.`;
        } catch (err) {
            statusMsg.textContent = err.message || 'Could not send your request. Please try again.';
            statusMsg.className = 'rounded-xl px-3 py-2 text-xs font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800';
            statusMsg.classList.remove('hidden');
        } finally {
            btn.disabled = false;
            btn.innerHTML = `<span class="material-symbols-outlined text-[16px]">send</span><span>Send Request &amp; Claim 1-Hr Demo</span>`;
        }
    }

    function escapeHtml(str) {
        return String(str || '').replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s]));
    }

    // ── Admin Panel (Only Visible to Admin) ────────────────────────────
    function ensureAdminMenuButton() {
        const menu = document.getElementById('header-settings-menu');
        if (!menu) return;
        const existing = document.getElementById('admin-panel-menu-btn');
        if (!isAdmin()) {
            if (existing) existing.remove();
            return;
        }
        if (existing) return;

        const btn = document.createElement('button');
        btn.id = 'admin-panel-menu-btn';
        btn.type = 'button';
        btn.className = 'w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-bold transition-all cursor-pointer text-left';
        btn.innerHTML = `<span class="material-symbols-outlined text-[17px]">admin_panel_settings</span><span>Admin: Users &amp; Upgrades</span>`;
        btn.onclick = () => {
            menu.classList.add('hidden');
            openAdminPanel();
        };
        menu.insertBefore(btn, menu.firstChild);
    }

    function ensureAdminModal() {
        let modal = document.getElementById('admin-upgrade-modal');
        if (modal) return modal;

        modal = document.createElement('div');
        modal.id = 'admin-upgrade-modal';
        modal.className = 'fixed inset-0 hidden items-center justify-center p-4 bg-slate-900/75 backdrop-blur-md';
        modal.style.zIndex = '10130';
        modal.innerHTML = `
            <div class="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
                <div class="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
                    <div class="flex items-center gap-2.5">
                        <span class="material-symbols-outlined text-amber-400">admin_panel_settings</span>
                        <div>
                            <h3 class="text-base font-extrabold">Admin Panel — Upgrade Requests &amp; Memberships</h3>
                            <p class="text-[11px] text-slate-300">Review bonus demo requests and upgrade users to Premium</p>
                        </div>
                    </div>
                    <button type="button" id="adm-close-btn" class="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer">
                        <span class="material-symbols-outlined text-[18px]">close</span>
                    </button>
                </div>

                <div class="px-6 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0 bg-slate-50 dark:bg-slate-950/40">
                    <div class="flex gap-2">
                        <button type="button" id="adm-tab-requests" class="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 text-white cursor-pointer">Upgrade Requests</button>
                        <button type="button" id="adm-tab-users" class="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer">All Users</button>
                    </div>
                    <div class="flex items-center gap-2">
                        <input id="adm-search" type="text" placeholder="Search user or email..." class="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                        <button type="button" id="adm-refresh-btn" class="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">Refresh</button>
                    </div>
                </div>

                <div id="adm-body" class="p-6 overflow-y-auto flex-1 text-xs">
                    <div class="text-center py-10 text-slate-500">Loading...</div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const close = () => { modal.classList.add('hidden'); modal.classList.remove('flex'); };
        modal.querySelector('#adm-close-btn').onclick = close;
        modal.addEventListener('click', e => { if (e.target === modal) close(); });

        modal._activeTab = 'requests';
        modal._data = { requests: [], users: [] };

        modal.querySelector('#adm-tab-requests').onclick = () => {
            modal._activeTab = 'requests';
            renderAdminBody(modal);
        };
        modal.querySelector('#adm-tab-users').onclick = () => {
            modal._activeTab = 'users';
            renderAdminBody(modal);
        };
        modal.querySelector('#adm-search').oninput = () => renderAdminBody(modal);
        modal.querySelector('#adm-refresh-btn').onclick = () => loadAdminData(modal);

        return modal;
    }

    async function getAdminAuthHeader() {
        try {
            if (global.firebase && global.firebase.auth && global.firebase.auth().currentUser) {
                const token = await global.firebase.auth().currentUser.getIdToken();
                return { 'Authorization': `Bearer ${token}` };
            }
        } catch (e) {}
        return {};
    }

    async function loadAdminData(modal) {
        const body = modal.querySelector('#adm-body');
        body.innerHTML = `<div class="text-center py-10 text-slate-500">Loading users &amp; upgrade requests...</div>`;

        try {
            const headers = await getAdminAuthHeader();
            const resp = await fetch('/api/admin/overview', { headers });
            if (resp.ok) {
                const json = await resp.json();
                if (json && json.ok) {
                    modal._data = { requests: json.requests || [], users: json.users || [] };
                    renderAdminBody(modal);
                    return;
                }
            }
            // Fallback to Firestore client SDK if server API unavailable
            if (!global.firebaseDb) throw new Error('Admin API unavailable and Firestore not initialized.');
            const [reqSnap, userSnap] = await Promise.all([
                global.firebaseDb.collection('upgradeRequests').get(),
                global.firebaseDb.collection('users').get()
            ]);
            const requests = reqSnap.docs.map(d => ({ id: d.id, ...d.data() }))
                .sort((a, b) => String(b.submittedAt || '').localeCompare(String(a.submittedAt || '')));
            const users = userSnap.docs.map(d => ({ uid: d.id, ...d.data() }));
            modal._data = { requests, users };
            renderAdminBody(modal);
        } catch (err) {
            body.innerHTML = `<div class="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">${escapeHtml(err.message)}</div>`;
        }
    }

    async function setUserTier(uid, newTier, requestId) {
        try {
            const headers = { 'Content-Type': 'application/json', ...(await getAdminAuthHeader()) };
            const resp = await fetch('/api/admin/set-tier', {
                method: 'POST',
                headers,
                body: JSON.stringify({ uid, tier: newTier, requestId: requestId || null })
            });
            let ok = false;
            if (resp.ok) {
                const json = await resp.json();
                ok = !!(json && json.ok);
            }
            if (!ok && global.firebaseDb) {
                await global.firebaseDb.collection('users').doc(uid).set({
                    tier: newTier,
                    tierUpdatedAt: new Date().toISOString()
                }, { merge: true });
                if (requestId) {
                    await global.firebaseDb.collection('upgradeRequests').doc(requestId).set({
                        status: newTier === 'premium' ? 'upgraded' : 'pending'
                    }, { merge: true });
                }
                ok = true;
            }
            if (!ok) throw new Error('Failed to update user tier.');
            const modal = document.getElementById('admin-upgrade-modal');
            if (modal) await loadAdminData(modal);
        } catch (err) {
            alert('Error updating tier: ' + err.message);
        }
    }

    async function deleteUpgradeRequest(requestId) {
        if (!requestId) return;
        const modal = document.getElementById('admin-upgrade-modal');
        const reqItem = modal && modal._data && Array.isArray(modal._data.requests)
            ? modal._data.requests.find(r => r.id === requestId)
            : null;
        const label = reqItem && (reqItem.username || reqItem.userEmail)
            ? `${reqItem.username || 'User'}${reqItem.userEmail ? ` (${reqItem.userEmail})` : ''}`
            : 'this user';
        if (!confirm(`Delete the upgrade request from ${label}? This cannot be undone.`)) {
            return;
        }

        try {
            const headers = { 'Content-Type': 'application/json', ...(await getAdminAuthHeader()) };
            const resp = await fetch('/api/admin/delete-request', {
                method: 'POST',
                headers,
                body: JSON.stringify({ requestId })
            });
            let ok = false;
            if (resp.ok) {
                const json = await resp.json();
                ok = !!(json && json.ok);
            }
            if (!ok && global.firebaseDb) {
                await global.firebaseDb.collection('upgradeRequests').doc(requestId).delete();
                ok = true;
            }
            if (!ok) throw new Error('Failed to delete upgrade request.');
            if (modal) await loadAdminData(modal);
        } catch (err) {
            alert('Error deleting request: ' + err.message);
        }
    }

    function renderAdminBody(modal) {
        const tabReq = modal.querySelector('#adm-tab-requests');
        const tabUsr = modal.querySelector('#adm-tab-users');
        const body = modal.querySelector('#adm-body');
        const q = (modal.querySelector('#adm-search').value || '').trim().toLowerCase();

        const isReqTab = modal._activeTab === 'requests';
        tabReq.className = isReqTab
            ? 'px-3.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 text-white cursor-pointer'
            : 'px-3.5 py-1.5 rounded-xl text-xs font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer';
        tabUsr.className = !isReqTab
            ? 'px-3.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 text-white cursor-pointer'
            : 'px-3.5 py-1.5 rounded-xl text-xs font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer';

        tabReq.textContent = `Upgrade Requests (${(modal._data.requests || []).length})`;
        tabUsr.textContent = `All Users (${(modal._data.users || []).length})`;

        if (isReqTab) {
            const list = (modal._data.requests || []).filter(r => {
                if (!q) return true;
                return `${r.username} ${r.userEmail} ${r.discipline} ${r.examPlan} ${r.timezoneAndTime}`.toLowerCase().includes(q);
            });
            if (list.length === 0) {
                body.innerHTML = `<div class="text-center py-10 text-slate-500">No upgrade requests found yet.</div>`;
                return;
            }
            body.innerHTML = `<div class="space-y-3">${list.map(r => {
                const upgraded = r.status === 'upgraded';
                return `
                <div class="p-4 rounded-2xl border ${upgraded ? 'border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/40 dark:bg-emerald-950/20' : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40'} flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div class="space-y-1 flex-1">
                        <div class="flex flex-wrap items-center gap-2">
                            <span class="font-extrabold text-sm text-slate-900 dark:text-white">${escapeHtml(r.username || 'User')}</span>
                            <span class="text-slate-500">${escapeHtml(r.userEmail || '—')}</span>
                            <span class="px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 font-bold text-[10px]">${escapeHtml(r.discipline || '—')}</span>
                            <span class="px-2 py-0.5 rounded-full ${upgraded ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'} font-bold text-[10px]">${upgraded ? 'Upgraded' : 'Pending'}</span>
                            <span class="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold text-[10px]">1-Hr Demo Bonus</span>
                        </div>
                        <div class="text-slate-600 dark:text-slate-300">
                            <strong>Exam:</strong> ${escapeHtml(r.examPlan || '—')} &nbsp;|&nbsp;
                            <strong>Attempts:</strong> ${escapeHtml(r.attempts || '—')} &nbsp;|&nbsp;
                            <strong>Submitted:</strong> ${escapeHtml((r.submittedAt || '').slice(0, 16).replace('T', ' '))}
                        </div>
                        <div class="text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 mt-1">
                            <strong>Timezone &amp; Demo Time:</strong> ${escapeHtml(r.timezoneAndTime || '—')}
                        </div>
                    </div>
                    <div class="shrink-0 flex flex-col gap-2">
                        ${r.uid ? `<button type="button" onclick="window.EnggQuota._setUserTier('${escapeHtml(r.uid)}', '${upgraded ? 'free' : 'premium'}', '${escapeHtml(r.id)}')" class="px-4 py-2 rounded-xl font-bold text-xs cursor-pointer ${upgraded ? 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200' : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'}">${upgraded ? 'Revert to Free' : 'Upgrade to Premium'}</button>` : '<span class="text-[10px] text-slate-400">No UID</span>'}
                        <button type="button" onclick="window.EnggQuota._deleteUpgradeRequest('${escapeHtml(r.id)}')" class="px-4 py-2 rounded-xl font-bold text-xs cursor-pointer bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-300 dark:hover:bg-rose-600 dark:hover:text-white transition-colors">Delete Request</button>
                    </div>
                </div>`;
            }).join('')}</div>`;
        } else {
            const list = (modal._data.users || []).filter(u => {
                if (!q) return true;
                return `${u.username} ${u.email} ${u.discipline} ${u.tier} ${u.uid}`.toLowerCase().includes(q);
            }).sort((a, b) => {
                const aFree = a.tier === 'free' ? 0 : 1;
                const bFree = b.tier === 'free' ? 0 : 1;
                if (aFree !== bFree) return aFree - bFree;
                return String(a.username || '').localeCompare(String(b.username || ''));
            });
            body.innerHTML = `
                <div class="overflow-x-auto">
                    <table class="w-full text-left border-collapse">
                        <thead>
                            <tr class="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 uppercase">
                                <th class="py-2 pr-3">User</th>
                                <th class="py-2 pr-3">Discipline</th>
                                <th class="py-2 pr-3">Tier</th>
                                <th class="py-2 pr-3">Weekly Usage</th>
                                <th class="py-2 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                            ${list.slice(0, 150).map(u => {
                                const prem = u.tier === 'premium';
                                const wu = u.weeklyUsage;
                                const wuStr = wu && wu.weekKey === getCurrentWeekKey() ? `${wu.quizzesUsed || 0}Q · ${wu.videosUsed || 0}V` : '—';
                                return `
                                <tr>
                                    <td class="py-2.5 pr-3">
                                        <div class="font-bold text-slate-900 dark:text-white">${escapeHtml(u.username || u.uid)}</div>
                                        <div class="text-[11px] text-slate-500">${escapeHtml(u.email || '—')}</div>
                                    </td>
                                    <td class="py-2.5 pr-3 text-slate-600 dark:text-slate-300">${escapeHtml(u.discipline || '—')}</td>
                                    <td class="py-2.5 pr-3">
                                        <span class="px-2 py-0.5 rounded-full font-bold text-[10px] ${prem ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'}">${prem ? 'Premium' : 'Free'}</span>
                                    </td>
                                    <td class="py-2.5 pr-3 text-slate-600 dark:text-slate-300">${wuStr}</td>
                                    <td class="py-2.5 text-right">
                                        <button type="button" onclick="window.EnggQuota._setUserTier('${escapeHtml(u.uid)}', '${prem ? 'free' : 'premium'}')" class="px-3 py-1.5 rounded-xl font-bold text-[11px] cursor-pointer ${prem ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-rose-100 hover:text-rose-700' : 'bg-emerald-600 hover:bg-emerald-700 text-white'}">${prem ? 'Set Free' : 'Upgrade to Premium'}</button>
                                    </td>
                                </tr>`;
                            }).join('')}
                        </tbody>
                    </table>
                    ${list.length > 150 ? `<p class="text-[11px] text-slate-400 mt-2">Showing first 150 of ${list.length} users. Use search to narrow down.</p>` : ''}
                </div>
            `;
        }
    }

    function openAdminPanel() {
        if (!isAdmin()) return;
        const modal = ensureAdminModal();
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        loadAdminData(modal);
    }

    // ── Init ───────────────────────────────────────────────────────────
    function init() {
        ensureAdminMenuButton();
        renderQuotaBadges();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    global.EnggQuota = {
        DEFAULT_NEW_USER_TIER,
        LIMITS,
        isAdmin,
        isPremium,
        getCurrentWeekKey,
        getTimeUntilReset,
        getUsage,
        hydrateFromCloud,
        canStartQuiz,
        recordQuizStart,
        canStartMockExam,
        canWatchVideo,
        recordVideoWatch,
        renderQuotaBadges,
        refreshUI: init,
        openUpgradeModal,
        openAdminPanel,
        _setUserTier: setUserTier,
        _deleteUpgradeRequest: deleteUpgradeRequest
    };
})(typeof window !== 'undefined' ? window : globalThis);
