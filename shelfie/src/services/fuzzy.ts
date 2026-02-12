/**
 * Zero-dependency fuzzy string matching utilities
 * Used for matching AI-detected book titles to Open Library results
 * and for deduplication against the existing library.
 */

// Common articles/noise words to strip for comparison
const NOISE_WORDS = new Set(['the', 'a', 'an', 'and', 'of', 'in', 'on', 'at', 'to', 'for', 'der', 'die', 'das', 'ein', 'eine']);

/**
 * Normalize a string for comparison:
 * - lowercase
 * - strip punctuation (keeping alphanumeric + spaces)
 * - collapse whitespace
 * - remove noise words (articles)
 */
export function normalize(str: string): string {
    return str
        .toLowerCase()
        .replace(/['']/g, '')          // smart quotes
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')  // keep letters, numbers, whitespace (unicode-safe)
        .split(/\s+/)
        .filter(w => w.length > 0 && !NOISE_WORDS.has(w))
        .join(' ')
        .trim();
}

/**
 * Extract tokens from a normalized string
 */
export function tokenize(str: string): string[] {
    return normalize(str).split(/\s+/).filter(t => t.length > 0);
}

/**
 * Levenshtein edit distance between two strings
 */
export function levenshteinDistance(a: string, b: string): number {
    if (a.length === 0) return b.length;
    if (b.length === 0) return a.length;

    // Use two-row optimization to save memory
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    let curr = new Array(b.length + 1);

    for (let i = 1; i <= a.length; i++) {
        curr[0] = i;
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            curr[j] = Math.min(
                curr[j - 1] + 1,      // insertion
                prev[j] + 1,          // deletion
                prev[j - 1] + cost    // substitution
            );
        }
        [prev, curr] = [curr, prev];
    }

    return prev[b.length];
}

/**
 * String similarity based on Levenshtein distance (0..1, where 1 = identical)
 */
export function similarity(a: string, b: string): number {
    const na = normalize(a);
    const nb = normalize(b);

    if (na === nb) return 1;
    if (na.length === 0 || nb.length === 0) return 0;

    const distance = levenshteinDistance(na, nb);
    const maxLen = Math.max(na.length, nb.length);

    return 1 - distance / maxLen;
}

/**
 * Jaccard similarity on token sets (0..1)
 * Handles word reordering: "The Hobbit" ↔ "Hobbit, The" → 1.0
 */
export function tokenJaccard(a: string, b: string): number {
    const tokensA = new Set(tokenize(a));
    const tokensB = new Set(tokenize(b));

    if (tokensA.size === 0 && tokensB.size === 0) return 1;
    if (tokensA.size === 0 || tokensB.size === 0) return 0;

    let intersection = 0;
    for (const t of tokensA) {
        if (tokensB.has(t)) intersection++;
    }

    const union = tokensA.size + tokensB.size - intersection;
    return intersection / union;
}

/**
 * Combined fuzzy match score (0..1)
 * Weighted blend of:
 *   - 40% Levenshtein similarity (catches typos, OCR errors)
 *   - 40% Token Jaccard (catches reordering, missing articles)
 *   - 20% Prefix/containment bonus (catches "Vol 1" inside "Overlord Vol 1")
 */
export function fuzzyMatch(query: string, candidate: string): number {
    const nq = normalize(query);
    const nc = normalize(candidate);

    if (nq === nc) return 1;
    if (nq.length === 0 || nc.length === 0) return 0;

    const levScore = 1 - levenshteinDistance(nq, nc) / Math.max(nq.length, nc.length);
    const jaccardScore = tokenJaccard(query, candidate);

    // Containment bonus: if one fully contains the other
    let containmentScore = 0;
    if (nc.includes(nq) || nq.includes(nc)) {
        const shorter = Math.min(nq.length, nc.length);
        const longer = Math.max(nq.length, nc.length);
        containmentScore = shorter / longer; // partial credit based on length ratio
    }

    return levScore * 0.4 + jaccardScore * 0.4 + containmentScore * 0.2;
}

/**
 * Check if two books are likely the same book.
 * Uses ISBN/OLID for exact match, falls back to fuzzy title+author.
 */
export function isSameBook(
    bookA: { title: string; authors?: string[]; isbn?: string; olid?: string },
    bookB: { title: string; authors?: string[]; isbn?: string; olid?: string },
    threshold: number = 0.80
): boolean {
    // Exact ISBN match (strongest signal)
    if (bookA.isbn && bookB.isbn && bookA.isbn === bookB.isbn) return true;

    // Exact OLID match (same Open Library work)
    if (bookA.olid && bookB.olid && bookA.olid === bookB.olid) return true;

    // Fuzzy title match
    const titleScore = fuzzyMatch(bookA.title, bookB.title);

    // If titles are very similar, check authors too
    if (titleScore >= threshold) {
        // If neither has authors, title match alone is enough
        const authorsA = bookA.authors?.filter(Boolean) ?? [];
        const authorsB = bookB.authors?.filter(Boolean) ?? [];

        if (authorsA.length === 0 || authorsB.length === 0) return true;

        // Check if any author pair matches
        for (const a of authorsA) {
            for (const b of authorsB) {
                if (similarity(a, b) >= 0.75) return true;
            }
        }
    }

    // Very high title score can override missing author match
    if (titleScore >= 0.95) return true;

    return false;
}

/**
 * Strip volume/series indicators from a title for better search results.
 * AI often returns "Overlord Vol 1" but Open Library stores "Overlord".
 * Returns the cleaned title, extracted volume number, and series name if found.
 * 
 * Examples:
 *   "Overlord Vol 1"                                  → { base: "Overlord", volume: "1" }
 *   "The Gate of the Ferals (Dungeon Crawler Carl Vol 4" → { base: "The Gate of the Ferals", volume: "4", series: "Dungeon Crawler Carl" }
 *   "Dune [1]"                                        → { base: "Dune", volume: "1" }
 *   "Attack on Titan 5"                               → { base: "Attack on Titan", volume: "5" }
 *   "My Book #3"                                      → { base: "My Book", volume: "3" }
 */
export function cleanSearchTitle(title: string): { base: string; volume?: string; series?: string } {
    let cleaned = title.trim();
    let volume: string | undefined;
    let series: string | undefined;

    // Step 1: Extract and remove parenthetical series info
    // Matches "(Dungeon Crawler Carl Vol 4)", "(Series Name Book 2)", etc.
    // Also handles unclosed parens like "(Dungeon Crawler Carl Vol 4"
    const parenMatch = cleaned.match(/\(([^)]+)\)?\s*$/);
    if (parenMatch) {
        const parenContent = parenMatch[1].trim();
        // Check if the parenthetical contains a volume indicator
        const seriesVolMatch = parenContent.match(/^(.+?)\s*(?:vol\.?|volume|band|tome|book|part|bk\.?|pt\.?|#)\s*(\d+)\s*$/i);
        if (seriesVolMatch) {
            series = seriesVolMatch[1].trim();
            volume = seriesVolMatch[2];
        } else {
            // Parenthetical without volume — might just be a series name or subtitle
            series = parenContent;
        }
        cleaned = cleaned.replace(parenMatch[0], '').trim();
    }

    // Step 2: Strip remaining volume indicators from the main title
    const volMatch = cleaned.match(/\b(?:vol\.?|volume|band|tome|book|part|bk\.?|pt\.?)\s*(\d+)\b/i);
    if (volMatch) {
        volume = volume || volMatch[1];
        cleaned = cleaned.replace(volMatch[0], '');
    }

    // Step 3: Bracketed numbers like "[1]", "(2)"
    const bracketMatch = cleaned.match(/[\[({]\s*(\d+)\s*[\])}]/);
    if (bracketMatch) {
        volume = volume || bracketMatch[1];
        cleaned = cleaned.replace(bracketMatch[0], '');
    }

    // Step 4: "#3" or "No. 5"
    const hashMatch = cleaned.match(/(?:#|no\.?\s*)(\d+)\b/i);
    if (hashMatch && !volume) {
        volume = hashMatch[1];
        cleaned = cleaned.replace(hashMatch[0], '');
    }

    // Step 5: Trailing standalone number like "Overlord 3"
    if (!volume) {
        const trailingNum = cleaned.match(/^(.+\S)\s+(\d+)\s*$/);
        if (trailingNum && trailingNum[1].length > 2) {
            volume = trailingNum[2];
            cleaned = trailingNum[1];
        }
    }

    // Clean up separators left behind
    cleaned = cleaned.replace(/\s*[-–:,]\s*$/, '').replace(/^\s*[-–:,]\s*/, '').trim();
    cleaned = cleaned.replace(/\s+/g, ' ').trim();

    return { base: cleaned || title.trim(), volume, series };
}

/**
 * Generate a ranked list of search queries to try for a book title.
 * Starts with the most specific and falls back to broader queries.
 * 
 * For "The Gate of the Ferals (Dungeon Crawler Carl Vol 4":
 *   1. "The Gate of the Ferals (Dungeon Crawler Carl Vol 4"  (original)
 *   2. "The Gate of the Ferals"  (base title, no series/vol)
 *   3. "Dungeon Crawler Carl"    (series name)
 */
export function getSearchQueries(title: string): string[] {
    const queries: string[] = [];
    const seen = new Set<string>();

    const add = (q: string) => {
        const trimmed = q.trim();
        const key = trimmed.toLowerCase();
        if (trimmed.length > 1 && !seen.has(key)) {
            seen.add(key);
            queries.push(trimmed);
        }
    };

    // 1. Original title
    add(title);

    // 2. Cleaned base title
    const { base, series } = cleanSearchTitle(title);
    add(base);

    // 3. Series name (if different from base)
    if (series) {
        add(series);
    }

    return queries;
}
