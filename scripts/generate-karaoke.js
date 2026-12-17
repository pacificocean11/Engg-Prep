/**
 * Batch Karaoke Subtitle Generator for ENGG.tv Long Videos
 * Extracts 16kHz mono MP3 audio via ffmpeg, transcribes word-level timestamps
 * using Gemini (GEMINI_API_KEY from .env), and writes <video>.karaoke.json.
 *
 * Usage:
 *   node scripts/generate-karaoke.js [--limit=5] [--filter=Statics] [--force] [--dry-run]
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const LONG_VIDEOS_DIR = path.join(ROOT, 'Long Videos');
const ENV_PATH = path.join(ROOT, '.env');
const CHUNK_SECONDS = 150; // 2.5-minute chunks for long videos

function loadEnvKey(keyName) {
    if (process.env[keyName]) return process.env[keyName];
    if (!fs.existsSync(ENV_PATH)) return '';
    const lines = fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/);
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const idx = trimmed.indexOf('=');
        if (idx === -1) continue;
        const k = trimmed.slice(0, idx).trim();
        const v = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
        if (k === keyName) return v;
    }
    return '';
}

function parseArgs(argv) {
    const opts = { limit: Infinity, filter: '', force: false, dryRun: false };
    for (const arg of argv) {
        if (arg === '--force') opts.force = true;
        else if (arg === '--dry-run') opts.dryRun = true;
        else if (arg.startsWith('--limit=')) {
            const n = parseInt(arg.slice('--limit='.length), 10);
            if (!Number.isNaN(n) && n > 0) opts.limit = n;
        } else if (arg.startsWith('--filter=')) {
            opts.filter = arg.slice('--filter='.length).toLowerCase();
        }
    }
    return opts;
}

function walkMp4s(dir, out = []) {
    if (!fs.existsSync(dir)) return out;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walkMp4s(full, out);
        else if (entry.isFile() && /\.mp4$/i.test(entry.name)) out.push(full);
    }
    return out;
}

function getDurationSeconds(filePath) {
    const out = execFileSync('ffprobe', [
        '-v', 'error',
        '-show_entries', 'format=duration',
        '-of', 'default=noprint_wrappers=1:nokey=1',
        filePath
    ], { encoding: 'utf8' }).trim();
    const dur = parseFloat(out);
    return Number.isFinite(dur) ? dur : 0;
}

function extractAudioChunk(mp4Path, mp3Path, startSec, durationSec) {
    const args = ['-y', '-ss', String(startSec), '-t', String(durationSec), '-i', mp4Path, '-vn', '-ac', '1', '-ar', '16000', '-b:a', '32k', mp3Path];
    execFileSync('ffmpeg', args, { stdio: 'ignore' });
}

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function transcribeChunkWithGemini(apiKey, mp3Path, chunkDur) {
    const audioB64 = fs.readFileSync(mp3Path).toString('base64');
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;

    const prompt = [
        'Transcribe the spoken English audio from this engineering lecture with accurate word-level timestamps.',
        `The audio clip is ${chunkDur.toFixed(2)} seconds long (timestamps start at 0.0).`,
        'Group words into natural short subtitle phrases (6 to 14 words per segment).',
        'Spell engineering and math terms accurately (e.g., Bernoulli, Reynolds, enthalpy, entropy, Laplace, Mohr, Navier-Stokes, variance, expected value).',
        'Return ONLY a JSON array matching the schema: [{ "start": number, "end": number, "words": [{ "t": number, "d": number, "w": string }] }].',
        'Each word object must have start time t (seconds from 0), duration d (> 0.05), and word text w (including trailing punctuation).'
    ].join(' ');

    const body = {
        contents: [{
            parts: [
                { text: prompt },
                { inlineData: { mimeType: 'audio/mp3', data: audioB64 } }
            ]
        }],
        generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json',
            responseSchema: {
                type: 'ARRAY',
                items: {
                    type: 'OBJECT',
                    properties: {
                        start: { type: 'NUMBER' },
                        end: { type: 'NUMBER' },
                        words: {
                            type: 'ARRAY',
                            items: {
                                type: 'OBJECT',
                                properties: {
                                    t: { type: 'NUMBER' },
                                    d: { type: 'NUMBER' },
                                    w: { type: 'STRING' }
                                },
                                required: ['t', 'd', 'w']
                            }
                        }
                    },
                    required: ['start', 'end', 'words']
                }
            }
        }
    };

    const maxAttempts = 5;
    let res;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });

        if (res.ok) break;

        const retryable = [429, 500, 502, 503, 504].includes(res.status);
        if (!retryable || attempt === maxAttempts) {
            const errText = await res.text();
            throw new Error(`Gemini API ${res.status}: ${errText.slice(0, 300)}`);
        }

        const waitMs = Math.min(32000, 3000 * Math.pow(2, attempt - 1)) + Math.floor(Math.random() * 1000);
        process.stdout.write(`[${res.status} retry ${attempt}/${maxAttempts - 1} in ${Math.round(waitMs / 1000)}s] `);
        await sleep(waitMs);
    }

    const json = await res.json();
    const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(rawText);
    if (!Array.isArray(parsed)) throw new Error('Gemini response is not an array');
    return parsed;
}

function normalizeAndOffsetSegments(segments, offsetSec) {
    const clean = [];
    for (const seg of segments) {
        if (!seg || !Array.isArray(seg.words) || seg.words.length === 0) continue;
        const words = seg.words
            .filter(w => w && typeof w.w === 'string' && w.w.trim() && Number.isFinite(w.t) && Number.isFinite(w.d))
            .map(w => ({
                t: Number((w.t + offsetSec).toFixed(2)),
                d: Number(Math.max(0.08, w.d).toFixed(2)),
                w: w.w.trim()
            }));
        if (words.length === 0) continue;
        // Split any long segment into <= 10-word subtitle chunks
        let idx = 0;
        while (idx < words.length) {
            let endIdx = Math.min(idx + 10, words.length);
            if (endIdx < words.length) {
                let bestBreak = -1;
                for (let j = idx + 4; j < endIdx; j++) {
                    if (/[.!?]$/.test(words[j].w)) { bestBreak = j + 1; break; }
                    if (/[,;:]$/.test(words[j].w)) bestBreak = j + 1;
                }
                if (bestBreak !== -1) endIdx = bestBreak;
            }
            const chunk = words.slice(idx, endIdx);
            const first = chunk[0];
            const last = chunk[chunk.length - 1];
            clean.push({
                start: first.t,
                end: Number((last.t + last.d).toFixed(2)),
                words: chunk
            });
            idx = endIdx;
        }
    }
    return clean;
}

async function processVideo(apiKey, mp4Path) {
    const totalDur = getDurationSeconds(mp4Path);
    if (totalDur <= 0) throw new Error('Could not read video duration');

    const allSegments = [];
    const tmpMp3 = mp4Path.replace(/\.mp4$/i, '.__karaoke_tmp.mp3');

    try {
        for (let offset = 0; offset < totalDur; offset += CHUNK_SECONDS) {
            const chunkDur = Math.min(CHUNK_SECONDS, totalDur - offset);
            if (chunkDur < 0.5) break;
            extractAudioChunk(mp4Path, tmpMp3, offset, chunkDur);
            const rawSegments = await transcribeChunkWithGemini(apiKey, tmpMp3, chunkDur);
            const normalized = normalizeAndOffsetSegments(rawSegments, offset);
            allSegments.push(...normalized);
        }
    } finally {
        if (fs.existsSync(tmpMp3)) fs.unlinkSync(tmpMp3);
    }

    if (allSegments.length === 0) throw new Error('No subtitle segments generated');
    const outJson = mp4Path.replace(/\.mp4$/i, '.karaoke.json');
    fs.writeFileSync(outJson, JSON.stringify(allSegments, null, 2) + '\n', 'utf8');
    return { outJson, segmentCount: allSegments.length };
}

async function main() {
    const opts = parseArgs(process.argv.slice(2));
    const apiKey = loadEnvKey('GEMINI_API_KEY');
    if (!apiKey && !opts.dryRun) {
        console.error('Error: GEMINI_API_KEY not found in .env or environment.');
        process.exit(1);
    }

    let mp4s = walkMp4s(LONG_VIDEOS_DIR).sort();
    if (opts.filter) {
        mp4s = mp4s.filter(p => p.toLowerCase().includes(opts.filter));
    }

    const queue = mp4s.filter(p => opts.force || !fs.existsSync(p.replace(/\.mp4$/i, '.karaoke.json')));
    const batch = queue.slice(0, opts.limit);

    console.log(`Found ${mp4s.length} MP4(s); ${queue.length} pending; processing ${batch.length}.`);
    if (opts.dryRun) {
        batch.forEach((p, i) => console.log(`[dry-run ${i + 1}] ${path.relative(ROOT, p)}`));
        return;
    }

    let ok = 0;
    let fail = 0;
    for (let i = 0; i < batch.length; i++) {
        const mp4 = batch[i];
        const rel = path.relative(ROOT, mp4);
        try {
            process.stdout.write(`[${i + 1}/${batch.length}] ${rel} ... `);
            const res = await processVideo(apiKey, mp4);
            ok++;
            console.log(`OK (${res.segmentCount} segments)`);
        } catch (err) {
            fail++;
            console.log(`FAILED: ${err.message}`);
        }
        if (i < batch.length - 1) {
            await sleep(1200);
        }
    }
    console.log(`Done. Succeeded: ${ok}, Failed: ${fail}`);
}

main().catch(err => {
    console.error(err);
    process.exit(1);
});
