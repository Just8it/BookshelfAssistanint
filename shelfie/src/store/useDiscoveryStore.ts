/**
 * Discovery Store
 * Manages state for the Discovery screen: Trending, Personal Recommendations, Genres
 */

import { create } from 'zustand';
import { Book, Library } from '../types/schema';
import * as DiscoveryService from '../services/discovery-service';
import * as RecEngine from '../services/recommendation-engine';
import { useStore } from './useStore'; // Access main library for personalization

interface DiscoveryState {
    // Data
    trending: Book[];
    sections: DiscoveryService.DiscoverySection[];
    lastRefreshed: number | null;

    // UI State
    isLoading: boolean;
    error: string | null;

    // Actions
    fetchTrending: () => Promise<void>;
    refreshDiscovery: (userLibrary: Library) => Promise<void>;
}

export const useDiscoveryStore = create<DiscoveryState>((set, get) => ({
    trending: [],
    sections: [],
    lastRefreshed: null,
    isLoading: false,
    error: null,

    fetchTrending: async () => {
        try {
            const books = await DiscoveryService.fetchTrendingBooks();
            set({ trending: books });
        } catch (error) {
            console.error('Failed to fetch trending:', error);
            // Don't set global error, just log it - trending might fail but others work
        }
    },

    refreshDiscovery: async (userLibrary: Library) => {
        set({ isLoading: true, error: null });

        try {
            // 1. Fetch Trending (Parallel)
            const trendingTask = DiscoveryService.fetchTrendingBooks();

            // 2. Generate Personal Queries
            const profile = RecEngine.calculateTasteProfile(userLibrary);
            const queries = RecEngine.generateDiscoveryQueries(profile);

            // 3. Fetch Personal Sections (Parallel)
            const personalTasks = queries.map(async (q) => {
                let books: Book[] = [];
                if (q.type === 'subject') {
                    books = await DiscoveryService.fetchSubjectBooks(q.value);
                } else if (q.type === 'author') {
                    // TODO: Implement author search
                    // For now fall back to subject search for simplicity or skip
                    books = await DiscoveryService.fetchSubjectBooks(q.value); // Fallback
                }

                return {
                    id: `rec-${q.type}-${q.value}`,
                    title: q.reason,
                    type: 'personalized' as const,
                    books
                };
            });

            // Wait for all
            const [trending, ...personalSections] = await Promise.all([
                trendingTask,
                ...personalTasks
            ]);

            set({
                trending,
                sections: personalSections,
                lastRefreshed: Date.now(),
                isLoading: false
            });

        } catch (error) {
            console.error('Full Discovery Refresh Failed:', error);
            set({ error: 'Failed to refresh discovery feed', isLoading: false });
        }
    }
}));
