// Finds which saved task the user means when they ask to complete one.
// The model paraphrases ("the revenue report review"), so an exact substring
// match on the title is too strict. Instead, match on meaningful words.

const STOPWORDS = new Set([
    'a', 'an', 'the', 'to', 'of', 'for', 'on', 'in', 'at', 'by', 'with', 'and', 'or',
    'my', 'me', 'i', 'it', 'this', 'that', 'is', 'as', 'task', 'tasks', 'reminder',
    'remind', 'please', 'mark', 'done', 'complete', 'completed', 'finished', 'remove'
]);

function words(text) {
    return (String(text).toLowerCase().match(/[a-z0-9]+/g) || [])
        .filter(w => !STOPWORDS.has(w))
        .map(w => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w)); // crude plural fold
}

/**
 * @param {string} query  the task the model wants to complete
 * @param {{id: string, title: string}[]} tasks  tasks in the current workspace
 * @returns {{status: 'matched', task} | {status: 'ambiguous', candidates} | {status: 'not_found'}}
 */
function findTask(query, tasks) {
    const q = String(query).trim().toLowerCase();
    if (!q || !tasks.length) return { status: 'not_found' };

    // 1. Exact title match (case-insensitive) always wins.
    const exact = tasks.filter(t => t.title.trim().toLowerCase() === q);
    if (exact.length === 1) return { status: 'matched', task: exact[0] };

    // 2. Every meaningful query word appears in the title.
    const qWords = words(q);
    if (!qWords.length) return { status: 'not_found' };
    const scored = tasks
        .map(t => {
            const tWords = new Set(words(t.title));
            const hits = qWords.filter(w => tWords.has(w)).length;
            return { task: t, hits, all: hits === qWords.length };
        });

    const full = scored.filter(s => s.all);
    if (full.length === 1) return { status: 'matched', task: full[0].task };
    if (full.length > 1) return { status: 'ambiguous', candidates: full.map(s => s.task) };

    // 3. Fall back to the single best partial match, only if it covers most of the query.
    const best = Math.max(...scored.map(s => s.hits));
    if (best / qWords.length >= 0.6) {
        const top = scored.filter(s => s.hits === best);
        if (top.length === 1) return { status: 'matched', task: top[0].task };
        return { status: 'ambiguous', candidates: top.map(s => s.task) };
    }
    return { status: 'not_found' };
}

module.exports = { findTask };
