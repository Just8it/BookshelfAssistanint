/**
 * Open Library API Service
 * Fetches book metadata, covers, and ISBNs from Open Library
 */

import { z } from 'zod';
import * as Goodreads from './goodreads';
import * as GoogleBooks from './google-books';
import { fuzzyMatch, similarity, getSearchQueries } from './fuzzy';

// --- Schemas ---

const OLSearchDocSchema = z.object({
    key: z.string(), // e.g., "/works/OL45804W"
    title: z.string(),
    author_name: z.array(z.string()).optional(),
    author_key: z.array(z.string()).optional(),
    cover_i: z.number().optional(),
    first_publish_year: z.number().optional(),
    isbn: z.array(z.string()).optional(),
    number_of_pages_median: z.number().optional(),
    edition_count: z.number().optional(),
    language: z.array(z.string()).optional(),
});

const OLSearchResponseSchema = z.object({
    numFound: z.number(),
    start: z.number(),
    docs: z.array(OLSearchDocSchema),
});

const OLBookSchema = z.object({
    title: z.string(),
    authors: z.array(z.object({ key: z.string() })).optional(),
    covers: z.array(z.number()).optional(),
    isbn_10: z.array(z.string()).optional(),
    isbn_13: z.array(z.string()).optional(),
    number_of_pages: z.number().optional(),
    publish_date: z.string().optional(),
    publishers: z.array(z.string()).optional(),
    subjects: z.array(z.string()).optional(),
});

export type OLSearchDoc = z.infer<typeof OLSearchDocSchema>;
export type OLSearchResponse = z.infer<typeof OLSearchResponseSchema>;
export type OLBook = z.infer<typeof OLBookSchema>;

const OLWorkSchema = z.object({
    title: z.string().optional(),
    description: z.union([
        z.string(),
        z.object({ value: z.string() })
    ]).optional(),
    subjects: z.array(z.string()).optional(),
    subject_places: z.array(z.string()).optional(),
    subject_people: z.array(z.string()).optional(),
    excerpts: z.array(z.object({ text: z.string() })).optional(),
    links: z.array(z.object({ title: z.string(), url: z.string() })).optional(),
    notes: z.union([
        z.string(),
        z.object({ value: z.string() })
    ]).optional(),
});

export type OLWork = z.infer<typeof OLWorkSchema>;

// --- API Functions ---

const BASE_URL = 'https://openlibrary.org';
const COVERS_URL = 'https://covers.openlibrary.org';

/**
 * Search for books by title and/or author
 */
export async function searchBooks(
    title: string,
    author?: string,
    limit: number = 5
): Promise<OLSearchDoc[]> {
    const params = new URLSearchParams();

    if (title && author) {
        params.set('title', title);
        params.set('author', author);
    } else if (title) {
        params.set('q', title);
    }

    params.set('limit', limit.toString());
    params.set('fields', 'key,title,author_name,author_key,cover_i,first_publish_year,isbn,number_of_pages_median,edition_count,language');

    const url = `${BASE_URL}/search.json?${params.toString()}`;

    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Open Library search failed: ${response.status}`);
        }

        const data = await response.json();
        const parsed = OLSearchResponseSchema.safeParse(data);

        if (!parsed.success) {
            console.warn('Open Library response parse warning:', parsed.error);
            return data.docs || [];
        }

        return parsed.data.docs;
    } catch (error) {
        console.error('Open Library search error:', error);
        return [];
    }
}

/**
 * Get work details by ID (e.g., "/works/OL45804W")
 */
export async function getWorkDetails(workKey: string): Promise<OLWork | null> {
    const url = `${BASE_URL}${workKey}.json`;

    try {
        const response = await fetch(url);
        if (!response.ok) return null;

        const data = await response.json();
        const parsed = OLWorkSchema.safeParse(data);

        return parsed.success ? parsed.data : null;
    } catch (error) {
        console.error('Open Library work details error:', error);
        return null;
    }
}

/**
 * Get book details by ISBN
 */
export async function getBookByISBN(isbn: string): Promise<OLBook | null> {
    const cleanISBN = isbn.replace(/[-\s]/g, '');
    const url = `${BASE_URL}/isbn/${cleanISBN}.json`;

    try {
        const response = await fetch(url);
        if (!response.ok) {
            return null;
        }

        const data = await response.json();
        const parsed = OLBookSchema.safeParse(data);

        return parsed.success ? parsed.data : data;
    } catch (error) {
        console.error('Open Library ISBN lookup error:', error);
        return null;
    }
}

/**
 * Get cover image URL
 * @param key - 'isbn', 'id' (cover_i), or 'olid'
 * @param value - The identifier value
 * @param size - 'S' (small), 'M' (medium), 'L' (large)
 */
export function getCoverUrl(
    key: 'isbn' | 'id' | 'olid',
    value: string | number,
    size: 'S' | 'M' | 'L' = 'M'
): string {
    return `${COVERS_URL}/b/${key}/${value}-${size}.jpg`;
}

/**
 * Get cover URL from search result, trying multiple methods
 */
export function getCoverFromSearchResult(doc: OLSearchDoc, size: 'S' | 'M' | 'L' = 'M'): string | null {
    // Try cover_i first (most reliable)
    if (doc.cover_i) {
        return getCoverUrl('id', doc.cover_i, size);
    }

    // Try ISBN
    if (doc.isbn && doc.isbn.length > 0) {
        return getCoverUrl('isbn', doc.isbn[0], size);
    }

    // Try OLID from key
    if (doc.key) {
        const olid = doc.key.replace('/works/', '');
        return getCoverUrl('olid', olid, size);
    }

    return null;
}

/**
 * Find the best match for a book from AI detection
 */
export async function findBestMatch(
    title: string,
    author?: string,
    series?: string
): Promise<{
    match: OLSearchDoc | null;
    coverUrl: string | null;
    confidence: number;
}> {
    const queries = getSearchQueries(title);

    // If we have series info from the AI, add it as a search query too
    if (series && !queries.some(q => q.toLowerCase() === series.toLowerCase())) {
        queries.push(series);
    }

    console.log(`[OL] Search queries for "${title}":`, queries);

    let bestOverall: { doc: OLSearchDoc; score: number } | null = null;

    // Try each query, stop early if we find a high-confidence match
    for (const query of queries) {
        const results = await searchBooks(query, author, 5);

        if (results.length === 0) {
            // If author-qualified search returned nothing, try without author
            if (author) {
                const fallbackResults = await searchBooks(query, undefined, 5);
                if (fallbackResults.length === 0) continue;
                results.push(...fallbackResults);
            } else {
                continue;
            }
        }

        // Score each result against the ORIGINAL title (not the cleaned query)
        const scored = results.map(doc => {
            let score = 0;

            // Title similarity (fuzzy — handles typos, reordering, OCR errors)
            const titleScore = fuzzyMatch(title, doc.title);
            score += titleScore * 100; // 0..100 continuous scale

            // Author match (fuzzy)
            if (author && doc.author_name) {
                const bestAuthorScore = Math.max(
                    ...doc.author_name.map(a => similarity(author, a))
                );
                score += bestAuthorScore * 50; // 0..50 continuous scale
            }

            // Bonus for having cover
            if (doc.cover_i) score += 10;

            // Bonus for having ISBN
            if (doc.isbn && doc.isbn.length > 0) score += 10;

            // Bonus for more editions (popular book)
            if (doc.edition_count && doc.edition_count > 10) score += 5;

            return { doc, score };
        });

        scored.sort((a, b) => b.score - a.score);
        const best = scored[0];

        if (!bestOverall || best.score > bestOverall.score) {
            bestOverall = best;
            console.log(`[OL] New best match from query "${query}": "${best.doc.title}" (score: ${best.score.toFixed(1)})`);
        }

        // If we have a high-confidence match, stop searching
        if (bestOverall.score >= 80) break;
    }

    if (!bestOverall) {
        return { match: null, coverUrl: null, confidence: 0 };
    }

    const confidence = Math.min(bestOverall.score / 160, 1);
    return {
        match: bestOverall.doc,
        coverUrl: getCoverFromSearchResult(bestOverall.doc, 'M'),
        confidence,
    };
}

/**
 * Enrich a book detected by AI with Open Library data
 * Falls back to Goodreads if Open Library has no cover
 */
export async function enrichBook(aiBook: {
    title: string;
    author?: string;
    series?: string;
    seriesNumber?: number;
    estimatedPages?: number;
}): Promise<{
    title: string;
    author?: string;
    isbn?: string;
    olid?: string;
    coverUrl?: string;
    firstPublishYear?: number;
    pageCount?: number;
    confidence: number;
    description?: string;
    subjects?: string[];
    subtitle?: string;
    isPageCountEstimated?: boolean;
}> {
    const { match, coverUrl, confidence } = await findBestMatch(aiBook.title, aiBook.author, aiBook.series);

    if (!match) {
        console.log(`[Enrichment] No Open Library match for "${aiBook.title}". Trying Google Books...`);

        // 1. Fallback: Google Books (Full Metadata)
        const gbResults = await GoogleBooks.searchBooks(aiBook.title, aiBook.author);
        if (gbResults.length > 0) {
            const gbBook = gbResults[0];
            const gbCover = GoogleBooks.getBestCoverUrl(gbBook.volumeInfo.imageLinks);
            console.log(`[Enrichment] ✅ Found match on Google Books: "${gbBook.volumeInfo.title}"`);

            return {
                title: gbBook.volumeInfo.title,
                author: gbBook.volumeInfo.authors?.[0] || aiBook.author,
                isbn: gbBook.volumeInfo.industryIdentifiers?.find(id => id.type === 'ISBN_13')?.identifier ||
                    gbBook.volumeInfo.industryIdentifiers?.find(id => id.type === 'ISBN_10')?.identifier,
                coverUrl: gbCover,
                firstPublishYear: gbBook.volumeInfo.publishedDate ? parseInt(gbBook.volumeInfo.publishedDate.substring(0, 4)) : undefined,
                pageCount: gbBook.volumeInfo.pageCount || aiBook.estimatedPages || 300,
                confidence: 0.8, // Decent confidence if Google found it
                description: gbBook.volumeInfo.description,
                subjects: gbBook.volumeInfo.categories,
                subtitle: gbBook.volumeInfo.subtitle,
                isPageCountEstimated: !gbBook.volumeInfo.pageCount,
            };
        }

        // 2. Tertiary Fallback: Goodreads (Cover only)
        console.log(`[Enrichment] No Google Books match. Trying Goodreads for cover...`);
        const goodreadsCover = await Goodreads.getCover(aiBook.title, aiBook.author);

        return {
            ...aiBook,
            coverUrl: goodreadsCover || undefined,
            confidence: 0,
            pageCount: 300,
            isPageCountEstimated: true,
        };
    }

    let finalCoverUrl = coverUrl;

    // If Open Library has no cover, try Google Books, then Goodreads
    if (!coverUrl) {
        console.log(`[Enrichment] No Open Library cover for "${aiBook.title}", trying fallbacks...`);

        // Fallback 1: Google Books for Cover
        const gbResults = await GoogleBooks.searchBooks(match.title, match.author_name?.[0]);
        if (gbResults.length > 0) {
            const gbCover = GoogleBooks.getBestCoverUrl(gbResults[0].volumeInfo.imageLinks);
            if (gbCover) {
                console.log(`[Enrichment] ✅ Found cover on Google Books`);
                finalCoverUrl = gbCover;
            }
        }

        // Fallback 2: Goodreads for Cover (if GB didn't find one)
        if (!finalCoverUrl) {
            console.log(`[Enrichment] No Google Books cover, trying Goodreads...`);
            const isbn = match.isbn?.[0];
            const goodreadsCover = await Goodreads.getCover(match.title, match.author_name?.[0], isbn);

            if (goodreadsCover) {
                console.log(`[Enrichment] ✅ Found cover on Goodreads`);
                finalCoverUrl = goodreadsCover;
            } else {
                console.log(`[Enrichment] ❌ No cover found on Goodreads either`);
            }
        }
    }

    // Fetch detailed work data
    let description: string | undefined;
    let subjects: string[] | undefined;

    if (match.key) {
        const workDetails = await getWorkDetails(match.key);
        if (workDetails) {
            // Extract description
            if (typeof workDetails.description === 'string') {
                description = workDetails.description;
            } else if (workDetails.description?.value) {
                description = workDetails.description.value;
            }

            // Extract subjects (limit to 10)
            if (workDetails.subjects) {
                subjects = workDetails.subjects.slice(0, 10);
            }
        }
    }

    const hasRealPageCount = !!match.number_of_pages_median;

    return {
        title: match.title,
        author: match.author_name?.[0] || aiBook.author,
        isbn: match.isbn?.[0],
        olid: match.key?.replace('/works/', ''),
        coverUrl: finalCoverUrl || undefined,
        firstPublishYear: match.first_publish_year,
        pageCount: match.number_of_pages_median || 300,
        confidence,
        description,
        subjects,
        isPageCountEstimated: !hasRealPageCount,
    };
}

/**
 * Batch enrich multiple books
 */
export async function enrichBooks(aiBooks: Array<{ title: string; author?: string; series?: string; seriesNumber?: number; estimatedPages?: number }>): Promise<
    Array<{
        title: string;
        author?: string;
        isbn?: string;
        olid?: string;
        coverUrl?: string;
        firstPublishYear?: number;
        pageCount?: number;
        confidence: number;
        description?: string;
        subjects?: string[];
        subtitle?: string;
        isPageCountEstimated?: boolean;
    }>
> {
    // Process sequentially to avoid rate limiting
    const results = [];

    for (const book of aiBooks) {
        const enriched = await enrichBook(book);
        results.push(enriched);

        // Small delay to be nice to the API
        await new Promise(resolve => setTimeout(resolve, 200));
    }

    return results;
}

/**
 * Get books by subject (e.g. "science_fiction")
 */
export async function getBooksBySubject(subject: string, limit: number = 10): Promise<OLSearchDoc[]> {
    const url = `${BASE_URL}/subjects/${subject}.json?limit=${limit}`;

    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Open Library subject search failed: ${response.status}`);
        }

        const data = await response.json();
        // The subject API returns a different structure ('works' array), request needs mapping
        // We map it to look like a SearchDoc for consistency
        return data.works.map((work: any) => ({
            key: work.key,
            title: work.title,
            author_name: work.authors?.map((a: any) => a.name),
            author_key: work.authors?.map((a: any) => a.key),
            cover_i: work.cover_id,
            first_publish_year: work.first_publish_year,
            isbn: [], // Subjects API doesn't usually return ISBNs directly
            number_of_pages_median: undefined,
            edition_count: work.edition_count,
            language: undefined
        }));
    } catch (error) {
        console.error(`Open Library subject search error for "${subject}":`, error);
        return [];
    }
}
