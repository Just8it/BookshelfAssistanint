/**
 * Recommendation Engine
 * Analyzes user library to build a taste profile and generate query plans
 */

import { Book, Library } from '../types/schema';

interface TasteProfile {
    topSubjects: { name: string; score: number }[];
    topAuthors: { name: string; score: number }[];
    recentSeries: { title: string; author: string }[];
}

/**
 * Calculate the user's "Taste Profile" based on their library
 */
export function calculateTasteProfile(library: Library): TasteProfile {
    const subjectScores: Record<string, number> = {};
    const authorScores: Record<string, number> = {};
    const recentSeries: { title: string; author: string }[] = [];

    library.books.forEach(book => {
        let score = 1; // Base score for adding a book

        // Status Modifiers
        if (book.status === 'reading') score += 2;
        if (book.status === 'read') score += 1;
        if (book.status === 'abandoned') score -= 5;

        // Rating Modifiers
        if (book.rating) {
            if (book.rating >= 4) score += 3;
            if (book.rating === 5) score += 2; // Bonus for 5 stars
            if (book.rating <= 2) score -= 3;
        }

        // Apply Scores to Authors
        book.authors.forEach(author => {
            authorScores[author] = (authorScores[author] || 0) + score;
        });

        // Apply Scores to Subjects
        // Note: We might need to normalize subjects (lowercase, remove noise)
        book.subjects?.forEach(subject => {
            const cleanSubject = subject.toLowerCase().trim();
            subjectScores[cleanSubject] = (subjectScores[cleanSubject] || 0) + score;
        });

        // Series Detection (Simple Heuristic for now)
        // If it's a "Vol 1" or "#1" and rated highly, consider it a series candidate
        const isSeriesStarter = /#1\b|vol\.? 1\b|book 1\b/i.test(book.title);
        if (isSeriesStarter && (!book.rating || book.rating >= 3)) {
            recentSeries.push({ title: book.title, author: book.authors[0] });
        }
    });

    // Sort and specific formats
    const topSubjects = Object.entries(subjectScores)
        .sort(([, a], [, b]) => b - a)
        .map(([name, score]) => ({ name, score }))
        .filter(s => s.score > 0) // Only positive interests
        .slice(0, 5); // Take top 5

    const topAuthors = Object.entries(authorScores)
        .sort(([, a], [, b]) => b - a)
        .map(([name, score]) => ({ name, score }))
        .filter(a => a.score > 0)
        .slice(0, 3); // Take top 3

    return { topSubjects, topAuthors, recentSeries };
}

/**
 * Generate a plan for what to fetch from APIs
 * This prevents over-fetching and ensures variety
 */
export function generateDiscoveryQueries(profile: TasteProfile): Array<{ type: 'subject' | 'author'; value: string; reason: string }> {
    const queries: Array<{ type: 'subject' | 'author'; value: string; reason: string }> = [];

    // 1. Add top 2 Subjects
    profile.topSubjects.slice(0, 2).forEach(subject => {
        queries.push({
            type: 'subject',
            value: subject.name,
            reason: `Because you read ${subject.name}`
        });
    });

    // 2. Add top Author (if strong enough signal)
    if (profile.topAuthors.length > 0 && profile.topAuthors[0].score >= 3) {
        queries.push({
            type: 'author',
            value: profile.topAuthors[0].name,
            reason: `Because you like ${profile.topAuthors[0].name}`
        });
    }

    // 3. Add a "Wildcard" if profile is thin
    if (queries.length < 3) {
        const wildcards = ['science_fiction', 'history', 'thriller', 'fantasy', 'biography'];
        const random = wildcards[Math.floor(Math.random() * wildcards.length)];
        queries.push({
            type: 'subject',
            value: random,
            reason: 'Popular Genre'
        });
    }

    return queries;
}
