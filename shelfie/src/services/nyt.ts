/**
 * NYT Books API Service
 * Fetches Best Seller lists and overviews
 */

import { CONFIG } from '../utils/config';

// Types for NYT API Responses
export interface NYTBook {
    primary_isbn13: string;
    primary_isbn10: string;
    title: string;
    author: string;
    description: string;
    book_image: string;
    rank: number;
    rank_last_week: number;
    weeks_on_list: number;
    publisher: string;
}

interface NYTList {
    list_name: string;
    display_name: string;
    books: NYTBook[];
}

interface NYTOverviewResponse {
    results: {
        bestsellers_date: string;
        lists: NYTList[];
    };
}

interface NYTListResponse {
    results: {
        list_name: string;
        books: NYTBook[];
    };
}

/**
 * Fetch the top 5 books from all major Best Seller lists
 */
export async function getBestSellersOverview(): Promise<NYTList[]> {
    if (CONFIG.NYT.API_KEY === 'YOUR_NYT_API_KEY_HERE') {
        console.warn('NYT API Key is missing. Please add it to src/utils/config.ts');
        return [];
    }

    const url = `${CONFIG.NYT.BASE_URL}/lists/overview.json?api-key=${CONFIG.NYT.API_KEY}`;

    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`NYT API Error: ${response.status}`);
        }

        const data: NYTOverviewResponse = await response.json();
        return data.results.lists;
    } catch (error) {
        console.error('Failed to fetch NYT Best Sellers:', error);
        return [];
    }
}

/**
 * Fetch a specific Best Seller list (e.g. 'hardcover-fiction')
 */
export async function getBestSellerList(listName: string): Promise<NYTBook[]> {
    if (CONFIG.NYT.API_KEY === 'YOUR_NYT_API_KEY_HERE') {
        return [];
    }

    const url = `${CONFIG.NYT.BASE_URL}/lists/current/${listName}.json?api-key=${CONFIG.NYT.API_KEY}`;

    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`NYT API Error: ${response.status}`);
        }

        const data: NYTListResponse = await response.json();
        return data.results.books;
    } catch (error) {
        console.error(`Failed to fetch NYT list "${listName}":`, error);
        return [];
    }
}
