/**
 * Scans `Long Videos/` and generates `js/courses-data.js`
 * preserving the exact Subject -> Chapter -> Video folder hierarchy.
 *
 * Usage: node scripts/generate-courses-data.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LONG_VIDEOS_DIR = path.join(ROOT, 'Long Videos');
const EXTERNAL_VIDEOS_FILE = path.join(__dirname, 'courses-external.json');
const INSTRUCTOR_VIDEOS_FILE = path.join(__dirname, 'instructor-videos.json');
const OTHER_MAP_FILE = path.join(__dirname, 'courses-other-map.json');
const CIVIL_MAP_FILE = path.join(__dirname, 'courses-civil-map.json');
const CHEMICAL_MAP_FILE = path.join(__dirname, 'courses-chemical-map.json');
const ELECTRICAL_MAP_FILE = path.join(__dirname, 'courses-electrical-map.json');
const ENVIRONMENTAL_MAP_FILE = path.join(__dirname, 'courses-environmental-map.json');
const OUTPUT_FILE = path.join(ROOT, 'js', 'courses-data.js');

const VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov', '.m4v']);

function naturalNumberSort(a, b) {
    const numA = parseInt((a.match(/^(\d+)/) || [])[1], 10);
    const numB = parseInt((b.match(/^(\d+)/) || [])[1], 10);
    const hasA = !Number.isNaN(numA);
    const hasB = !Number.isNaN(numB);
    if (hasA && hasB && numA !== numB) return numA - numB;
    if (hasA && !hasB) return -1;
    if (!hasA && hasB) return 1;
    return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

function slugify(str) {
    return String(str)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

function ensureUniqueId(usedIds, baseId, preferredSuffix) {
    let candidate = baseId;
    if (usedIds.has(candidate) && preferredSuffix) {
        const suffixSlug = slugify(preferredSuffix);
        if (suffixSlug) candidate = `${baseId}-${suffixSlug}`;
    }
    let counter = 2;
    const stem = candidate;
    while (usedIds.has(candidate)) {
        candidate = `${stem}-${counter++}`;
    }
    usedIds.add(candidate);
    return candidate;
}

function stripExtension(filename) {
    return filename.replace(/\.[^.]+$/, '');
}

function encodeRelativePath(parts) {
    return parts.map(p => encodeURIComponent(p)).join('/');
}

function loadExternalVideos() {
    if (!fs.existsSync(EXTERNAL_VIDEOS_FILE)) return [];
    try {
        const parsed = JSON.parse(fs.readFileSync(EXTERNAL_VIDEOS_FILE, 'utf8'));
        return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
        console.warn('Warning: Could not parse courses-external.json:', err.message);
        return [];
    }
}

function loadInstructorVideoSet() {
    if (!fs.existsSync(INSTRUCTOR_VIDEOS_FILE)) return new Set();
    try {
        const parsed = JSON.parse(fs.readFileSync(INSTRUCTOR_VIDEOS_FILE, 'utf8'));
        return new Set(Array.isArray(parsed) ? parsed.map(v => String(v).trim().toLowerCase()) : []);
    } catch (err) {
        console.warn('Warning: Could not parse instructor-videos.json:', err.message);
        return new Set();
    }
}

function isInstructorEntry(instructorSet, { id, title, fileName, type, source }) {
    if (source === 'instructor' || type === 'youtube') return true;
    return [id, title, fileName].some(v => v && instructorSet.has(String(v).trim().toLowerCase()));
}

function scanLongVideos() {
    if (!fs.existsSync(LONG_VIDEOS_DIR)) {
        console.error('Long Videos directory not found at:', LONG_VIDEOS_DIR);
        process.exit(1);
    }

    const externalVideos = loadExternalVideos();
    const instructorSet = loadInstructorVideoSet();

    const subjectDirs = fs.readdirSync(LONG_VIDEOS_DIR, { withFileTypes: true })
        .filter(d => d.isDirectory() && d.name !== 'Civil' && d.name !== 'Other')
        .map(d => d.name)
        .sort(naturalNumberSort);

    const courses = subjectDirs.map((subjectName, subjectIdx) => {
        const subjectPath = path.join(LONG_VIDEOS_DIR, subjectName);
        const chapterDirs = fs.readdirSync(subjectPath, { withFileTypes: true })
            .filter(d => d.isDirectory())
            .map(d => d.name)
            .sort(naturalNumberSort);

        // Also check for any direct video files inside subject folder (if any)
        const directVideos = fs.readdirSync(subjectPath, { withFileTypes: true })
            .filter(f => f.isFile() && VIDEO_EXTS.has(path.extname(f.name).toLowerCase()))
            .map(f => f.name)
            .sort(naturalNumberSort);

        let totalVideos = 0;
        const usedVideoIds = new Set();

        const chapters = chapterDirs.map((chapterName, chapIdx) => {
            const chapterPath = path.join(subjectPath, chapterName);
            const videoFiles = fs.readdirSync(chapterPath, { withFileTypes: true })
                .filter(f => f.isFile() && VIDEO_EXTS.has(path.extname(f.name).toLowerCase()))
                .map(f => f.name)
                .sort(naturalNumberSort);

            const videos = videoFiles.map((fileName, vidIdx) => {
                totalVideos++;
                const title = stripExtension(fileName);
                const id = ensureUniqueId(usedVideoIds, slugify(`${subjectName}-${chapterName}-${title}`));
                const hasKaraoke = fs.existsSync(path.join(chapterPath, `${title}.karaoke.json`));
                return {
                    id,
                    title,
                    fileName,
                    src: encodeRelativePath(['Long Videos', subjectName, chapterName, fileName]),
                    ...(hasKaraoke ? { hasKaraoke: true } : {}),
                    ...(isInstructorEntry(instructorSet, { id, title, fileName }) ? { source: 'instructor' } : {}),
                    subjectName,
                    chapterName,
                    order: vidIdx + 1
                };
            });

            const chapterExternals = externalVideos.filter(
                ext => ext.subjectName === subjectName && ext.chapterName === chapterName
            );
            chapterExternals.forEach(ext => {
                totalVideos++;
                const type = ext.type || 'external';
                const id = ensureUniqueId(
                    usedVideoIds,
                    slugify(`${subjectName}-${chapterName}-${ext.title}`),
                    ext.videoId || type
                );
                videos.push({
                    id,
                    title: ext.title,
                    fileName: ext.fileName || '',
                    src: ext.src,
                    type,
                    ...(ext.videoId ? { videoId: ext.videoId } : {}),
                    ...(ext.avatar ? { avatar: ext.avatar } : {}),
                    ...(isInstructorEntry(instructorSet, { id, title: ext.title, fileName: ext.fileName, type, source: ext.source }) ? { source: 'instructor' } : {}),
                    subjectName,
                    chapterName,
                    order: videos.length + 1
                });
            });

            return {
                id: slugify(`${subjectName}-${chapterName}`),
                title: chapterName,
                order: chapIdx + 1,
                videos
            };
        });

        if (directVideos.length > 0) {
            const videos = directVideos.map((fileName, vidIdx) => {
                totalVideos++;
                const title = stripExtension(fileName);
                const id = ensureUniqueId(usedVideoIds, slugify(`${subjectName}-general-${title}`));
                return {
                    id,
                    title,
                    fileName,
                    src: encodeRelativePath(['Long Videos', subjectName, fileName]),
                    ...(isInstructorEntry(instructorSet, { id, title, fileName }) ? { source: 'instructor' } : {}),
                    subjectName,
                    chapterName: 'General',
                    order: vidIdx + 1
                };
            });
            chapters.unshift({
                id: slugify(`${subjectName}-general`),
                title: 'General',
                order: 0,
                videos
            });
        }

        const numMatch = subjectName.match(/^(\d+)\.\s*(.+)$/);
        const number = numMatch ? parseInt(numMatch[1], 10) : subjectIdx + 1;
        const cleanTitle = numMatch ? numMatch[2].trim() : subjectName;

        return {
            id: slugify(subjectName),
            number,
            folderName: subjectName,
            title: subjectName,
            cleanTitle,
            chapterCount: chapters.length,
            videoCount: totalVideos,
            chapters
        };
    });

function loadDisciplineMap(filePath) {
    if (!fs.existsSync(filePath)) return [];
    try {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
        console.warn(`Warning: Could not parse ${path.basename(filePath)}:`, err.message);
        return [];
    }
}

const COMMON_SUBJECTS_MAP = [
    { number: 1, cleanTitle: 'Mathematics', sourceFolder: '1. Math' },
    { number: 2, cleanTitle: 'Probability and Statistics', sourceFolder: '2. Probability and Statistics' },
    { number: 3, cleanTitle: 'Ethics and Professional Practice', sourceFolder: '3. Ethics and Professional Practice' },
    { number: 4, cleanTitle: 'Engineering Economics', sourceFolder: '4. Engineering Economics' }
];

const COMMON_ONLY_DISCIPLINES = [
    'Industrial'
];

function buildCoursesFromMap(disciplineKey, mapEntries, mechanicalCourses, externalVideos, instructorSet) {
    const byFolder = new Map(mechanicalCourses.map(c => [c.folderName, c]));
    const discPrefix = slugify(disciplineKey);

    return mapEntries.map((entry, idx) => {
        const number = entry.number || idx + 1;
        const cleanTitle = entry.cleanTitle;
        const title = `${number}. ${cleanTitle}`;
        const sourceSpecs = Array.isArray(entry.sources)
            ? entry.sources
            : (entry.sourceFolder ? [{ folder: entry.sourceFolder, excludeChapters: entry.excludeChapters }] : []);

        if (sourceSpecs.length > 0) {
            const combinedChapters = [];
            sourceSpecs.forEach(spec => {
                const sourceCourse = spec.folder ? byFolder.get(spec.folder) : null;
                if (!sourceCourse) return;
                const included = Array.isArray(spec.includeChapters)
                    ? new Set(spec.includeChapters.map(s => String(s).toLowerCase()))
                    : null;
                const excluded = new Set((spec.excludeChapters || []).map(s => String(s).toLowerCase()));
                sourceCourse.chapters.forEach(ch => {
                    const chKey = String(ch.title).toLowerCase();
                    if (included && !included.has(chKey)) return;
                    if (excluded.has(chKey)) return;
                    combinedChapters.push({
                        ...ch,
                        order: combinedChapters.length + 1
                    });
                });
            });

            const videoCount = combinedChapters.reduce((sum, ch) => sum + ch.videos.length, 0);
            return {
                id: slugify(`${discPrefix}-${cleanTitle}`),
                number,
                folderName: sourceSpecs[0].folder || title,
                title,
                cleanTitle,
                chapterCount: combinedChapters.length,
                videoCount,
                chapters: combinedChapters
            };
        }

        // Check if any local videos exist under Long Videos/<disciplineKey>/<title>
        const chaptersMap = new Map();
        if (Array.isArray(entry.chapters)) {
            entry.chapters.forEach(chName => {
                if (!chaptersMap.has(chName)) chaptersMap.set(chName, []);
            });
        }
        const usedIds = new Set();
        const localSubjectDir = path.join(LONG_VIDEOS_DIR, disciplineKey, title);
        if (fs.existsSync(localSubjectDir) && fs.statSync(localSubjectDir).isDirectory()) {
            const localChapters = fs.readdirSync(localSubjectDir, { withFileTypes: true })
                .filter(d => d.isDirectory())
                .map(d => d.name)
                .sort(naturalNumberSort);
            localChapters.forEach(chName => {
                const chPath = path.join(localSubjectDir, chName);
                const videoFiles = fs.readdirSync(chPath, { withFileTypes: true })
                    .filter(f => f.isFile() && VIDEO_EXTS.has(path.extname(f.name).toLowerCase()))
                    .map(f => f.name)
                    .sort(naturalNumberSort);
                if (!chaptersMap.has(chName)) chaptersMap.set(chName, []);
                videoFiles.forEach(fileName => {
                    const vidTitle = stripExtension(fileName);
                    const id = ensureUniqueId(usedIds, slugify(`${title}-${chName}-${vidTitle}`));
                    const hasKaraoke = fs.existsSync(path.join(chPath, `${vidTitle}.karaoke.json`));
                    chaptersMap.get(chName).push({
                        id,
                        title: vidTitle,
                        fileName,
                        src: encodeRelativePath(['Long Videos', disciplineKey, title, chName, fileName]),
                        ...(hasKaraoke ? { hasKaraoke: true } : {}),
                        ...(isInstructorEntry(instructorSet, { id, title: vidTitle, fileName }) ? { source: 'instructor' } : {}),
                        subjectName: title,
                        chapterName: chName,
                        order: chaptersMap.get(chName).length + 1
                    });
                });
            });
        }

        // Check if any external videos target this discipline-specific subject
        const matchingExternals = externalVideos.filter(
            ext => ext.subjectName === cleanTitle || ext.subjectName === title
        );
        matchingExternals.forEach(ext => {
            const chName = ext.chapterName || 'General';
            if (!chaptersMap.has(chName)) chaptersMap.set(chName, []);
            const type = ext.type || 'external';
            const id = ensureUniqueId(
                usedIds,
                slugify(`${title}-${chName}-${ext.title}`),
                ext.videoId || type
            );
            chaptersMap.get(chName).push({
                id,
                title: ext.title,
                fileName: ext.fileName || '',
                src: ext.src,
                type,
                ...(ext.videoId ? { videoId: ext.videoId } : {}),
                ...(ext.avatar ? { avatar: ext.avatar } : {}),
                ...(isInstructorEntry(instructorSet, { id, title: ext.title, fileName: ext.fileName, type, source: ext.source }) ? { source: 'instructor' } : {}),
                subjectName: title,
                chapterName: chName,
                order: chaptersMap.get(chName).length + 1
            });
        });

        const chapters = Array.from(chaptersMap.entries()).map(([chName, videos], chapIdx) => ({
            id: slugify(`${discPrefix}-${cleanTitle}-${chName}`),
            title: chName,
            order: chapIdx + 1,
            videos
        }));
        const videoCount = chapters.reduce((sum, ch) => sum + ch.videos.length, 0);

        return {
            id: slugify(`${discPrefix}-${cleanTitle}`),
            number,
            folderName: title,
            title,
            cleanTitle,
            chapterCount: chapters.length,
            videoCount,
            chapters
        };
    });
}

    const otherCourses = buildCoursesFromMap('Other', loadDisciplineMap(OTHER_MAP_FILE), courses, externalVideos, instructorSet);
    const civilCourses = buildCoursesFromMap('Civil', loadDisciplineMap(CIVIL_MAP_FILE), courses, externalVideos, instructorSet);
    const chemicalCourses = buildCoursesFromMap('Chemical', loadDisciplineMap(CHEMICAL_MAP_FILE), courses, externalVideos, instructorSet);
    const electricalCourses = buildCoursesFromMap('Electrical and Computer', loadDisciplineMap(ELECTRICAL_MAP_FILE), courses, externalVideos, instructorSet);
    const environmentalCourses = buildCoursesFromMap('Environmental', loadDisciplineMap(ENVIRONMENTAL_MAP_FILE), courses, externalVideos, instructorSet);
    const result = {
        Mechanical: courses,
        Other: otherCourses,
        Civil: civilCourses,
        Chemical: chemicalCourses,
        'Electrical and Computer': electricalCourses,
        Environmental: environmentalCourses
    };

    COMMON_ONLY_DISCIPLINES.forEach(disc => {
        result[disc] = buildCoursesFromMap(disc, COMMON_SUBJECTS_MAP, courses, externalVideos, instructorSet);
    });

    return result;
}

const data = scanLongVideos();
const disciplineSummaries = Object.entries(data).map(([disc, list]) => {
    const s = list.length;
    const c = list.reduce((acc, item) => acc + item.chapterCount, 0);
    const v = list.reduce((acc, item) => acc + item.videoCount, 0);
    return `${disc} (${s} courses, ${c} chapters, ${v} videos)`;
}).join(', ');

const fileContent = `/**
 * Auto-generated by scripts/generate-courses-data.js
 * Source: Long Videos/
 * Disciplines: ${disciplineSummaries}
 */
(function(global) {
    'use strict';
    global.LONG_VIDEOS_COURSES = ${JSON.stringify(data, null, 2)};
})(typeof window !== 'undefined' ? window : globalThis);
`;

fs.writeFileSync(OUTPUT_FILE, fileContent, 'utf8');
console.log(`Generated ${OUTPUT_FILE}: ${disciplineSummaries}.`);
