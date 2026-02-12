/**
 * Goodreads Bookcover API Service
 * Fallback for when Open Library doesn't have covers
 * API: https://github.com/w3slley/bookcover-api
 */

const GOODREADS_API_BASE = 'https://bookcover.longitood.com';

interface GoodreadsCoverResponse {
    url?: string;
    error?: string;
}

/**
 * Fetch book cover from Goodreads by ISBN
 */
export async function getCoverByISBN(isbn: string): Promise<string | null> {
    try {
        const cleanISBN = isbn.replace(/[-\s]/g, '');
        const url = `${GOODREADS_API_BASE}/bookcover/${cleanISBN}`;

        console.log(`[Goodreads] Fetching cover for ISBN: ${cleanISBN}`);

        const response = await fetch(url);

        if (!response.ok) {
            console.warn(`[Goodreads] ISBN lookup failed: ${response.status}`);
            return null;
        }

        const data: GoodreadsCoverResponse = await response.json();

        if (data.url) {
            console.log(`[Goodreads] ✅ Found cover via ISBN`);
            return data.url;
        }

        return null;
    } catch (error) {
        console.error('[Goodreads] ISBN lookup error:', error);
        return null;
    }
}

/**
 * Fetch book cover from Goodreads by title and author
 */
export async function getCoverByTitleAuthor(
    title: string,
    author?: string
): Promise<string | null> {
    if (!author) {
        console.warn('[Goodreads] Skipping - no author provided');
        return null;
    }

    try {
        const params = new URLSearchParams({
            book_title: title,
            author_name: author,
        });

        const url = `${GOODREADS_API_BASE}/bookcover?${params.toString()}`;

        console.log(`[Goodreads] Fetching cover for "${title}" by ${author}`);

        const response = await fetch(url);

        if (!response.ok) {
            console.warn(`[Goodreads] Title/author lookup failed: ${response.status}`);
            return null;
        }

        const data: GoodreadsCoverResponse = await response.json();

        if (data.url) {
            console.log(`[Goodreads] ✅ Found cover via title/author`);
            return data.url;
        }

        return null;
    } catch (error) {
        console.error('[Goodreads] Title/author lookup error:', error);
        return null;
    }
}

/**
 * Try to get a cover from Goodreads, trying ISBN first, then title/author
 */
export async function getCover(
    title: string,
    author?: string,
    isbn?: string
): Promise<string | null> {
    // Try ISBN first if available
    if (isbn) {
        const coverUrl = await getCoverByISBN(isbn);
        if (coverUrl) return coverUrl;
    }

    // Fall back to title/author
    return getCoverByTitleAuthor(title, author);
}
