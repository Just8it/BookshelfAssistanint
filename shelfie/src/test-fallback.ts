
// Simple verification script for the fallback logic
import { enrichBook } from './services/open-library';

// Polyfill fetch if needed (for older Node versions)
if (!global.fetch) {
    console.log('Polyfilling fetch...');
    // @ts-ignore
    global.fetch = require('node-fetch');
}

async function runTest() {
    console.log('--- Starting Fallback Test ---');

    // Case 1: A book that likely exists on Google Books but maybe not well on Open Library
    // Or we can just use a common book and see if it hits GB (it likely won't if OL finds it)
    // To FORCE fallback, we'd need to mock findBestMatch, but let's just try a query
    // "The pragmatic programmer 20th anniversary edition" -> usually has good coverage, 
    // but maybe we can try something very specific or a structured object that implies a difficult match.

    // Let's try a made-up book that definitely won't be on OL but might match something close on GB if fuzzy is loose,
    // OR deeper: use a book where I know OL lacks cover. 
    // "Clean Code" usually has cover. 
    // Let's try searching for a book by "Unknown Author" to reduce OL confidence?

    const testBook = {
        title: "The Anxious Generation",
        author: "Jonathan Haidt",
        series: undefined,
        seriesNumber: undefined
    };

    console.log(`\nTesting book: ${testBook.title}`);
    const result = await enrichBook(testBook);

    console.log('\nResult:', JSON.stringify(result, null, 2));

    if (result.confidence > 0) {
        if (result.coverUrl && result.coverUrl.includes('googleusercontent')) {
            console.log('SUCCESS: Got cover from Google Books');
        } else if (result.coverUrl && result.coverUrl.includes('covers.openlibrary.org')) {
            console.log('NOTE: Got cover from Open Library (Fallback not needed/triggered)');
        } else if (result.confidence === 0.8) {
            console.log('SUCCESS: Confidence indicates Google Books fallback (0.8)');
        } else {
            console.log('Result source unsure based on output inspection.');
        }
    } else {
        console.log('FAILED: No match found');
    }
}

runTest().catch(console.error);
