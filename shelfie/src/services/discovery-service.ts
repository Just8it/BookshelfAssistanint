/**
 * Discovery Service
 * Orchestrates fetching from multiple sources (NYT, Open Library, etc.)
 */

import * as NYT from './nyt';
import * as OpenLibrary from './open-library';
import { Book } from '../types/schema';
import * as Crypto from 'expo-crypto';

export interface DiscoverySection {
    id: string;
    title: string;
    type: 'trending' | 'personalized' | 'subject';
    books: Book[];
}

/**
 * Convert NYT Book to our App's Book Schema
 */
function mapNYTBookToSchema(nytBook: NYT.NYTBook): Book {
    return {
        id: Crypto.randomUUID(),
        title: nytBook.title,
        authors: [nytBook.author],
        description: nytBook.description,
        coverUrl: nytBook.book_image,
        isbn: nytBook.primary_isbn13 || nytBook.primary_isbn10,
        status: 'tbr',
        dateAdded: new Date().toISOString(),
        publishers: [nytBook.publisher],
        // Default/Placeholder values
        isPageCountEstimated: true,
    };
}

/**
 * Convert Open Library Doc to our App's Book Schema
 */
function mapOLDocToSchema(doc: OpenLibrary.OLSearchDoc): Book {
    return {
        id: Crypto.randomUUID(),
        title: doc.title,
        authors: doc.author_name || ['Unknown'],
        coverUrl: OpenLibrary.getCoverFromSearchResult(doc, 'M') || undefined,
        isbn: doc.isbn?.[0],
        firstPublishYear: doc.first_publish_year,
        pageCount: doc.number_of_pages_median,
        status: 'tbr',
        dateAdded: new Date().toISOString(),
        olid: doc.key.replace('/works/', ''),
        isPageCountEstimated: !doc.number_of_pages_median,
    };
}

/**
 * Fetch "Trending" books (NYT Best Sellers)
 */
export async function fetchTrendingBooks(): Promise<Book[]> {
    const nytLists = await NYT.getBestSellersOverview();

    // Flatten the lists into a single stream of unique books
    const seenIsbns = new Set<string>();
    const books: Book[] = [];

    nytLists.forEach(list => {
        list.books.forEach(b => {
            const isbn = b.primary_isbn13 || b.primary_isbn10;
            if (isbn && !seenIsbns.has(isbn)) {
                seenIsbns.add(isbn);
                books.push(mapNYTBookToSchema(b));
            }
        });
    });

    return books.slice(0, 20); // Top 20 across all lists
}

/**
 * Fetch books for a specific subject (Open Library)
 */
export async function fetchSubjectBooks(subject: string): Promise<Book[]> {
    const docs = await OpenLibrary.getBooksBySubject(subject, 10);
    return docs.map(mapOLDocToSchema);
}
