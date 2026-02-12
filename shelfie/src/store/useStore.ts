/**
 * Global state store using Zustand
 * Manages library data, books, and user settings
 */

import { create } from 'zustand';
import { Book, Library } from '../types/schema';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';

const STORAGE_KEY = 'shelfie_library';

// Default library structure
const createDefaultLibrary = (): Library => ({
    metadata: {
        version: 1,
        lastUpdated: new Date().toISOString(),
        deviceId: Crypto.randomUUID(),
    },
    books: [],
    userSettings: {
        theme: 'system',
        apiKey: undefined,
        modelUrl: 'google/gemini-pro-vision',
        syncProvider: 'none',
    },
});

interface AppState {
    // State
    library: Library | null;
    isLoading: boolean;
    error: string | null;

    // Actions
    loadLibrary: () => Promise<void>;
    saveLibrary: () => Promise<void>;
    addBooks: (books: Omit<Book, 'id' | 'dateAdded' | 'status'>[]) => Promise<void>;
    removeBook: (bookId: string) => void;
    updateBook: (bookId: string, updates: Partial<Book>) => Promise<void>;
    updateSettings: (settings: Partial<Library['userSettings']>) => Promise<void>;
    clearError: () => void;
    resetLibrary: () => Promise<void>;
}

export const useStore = create<AppState>((set, get) => ({
    library: null,
    isLoading: false,
    error: null,

    loadLibrary: async () => {
        set({ isLoading: true, error: null });
        try {
            const stored = await AsyncStorage.getItem(STORAGE_KEY);
            if (stored) {
                const parsed = JSON.parse(stored) as Library;
                set({ library: parsed, isLoading: false });
            } else {
                // Create default library
                const defaultLib = createDefaultLibrary();
                await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(defaultLib));
                set({ library: defaultLib, isLoading: false });
            }
        } catch (error) {
            console.error('Failed to load library:', error);
            set({ error: 'Failed to load library', isLoading: false });
        }
    },

    saveLibrary: async () => {
        const { library } = get();
        if (!library) return;

        try {
            const updated = {
                ...library,
                metadata: {
                    ...library.metadata,
                    lastUpdated: new Date().toISOString(),
                },
            };
            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
            set({ library: updated });
        } catch (error) {
            console.error('Failed to save library:', error);
            set({ error: 'Failed to save library' });
        }
    },

    addBooks: async (books) => {
        const { library, saveLibrary } = get();
        if (!library) return;

        const newBooks: Book[] = books.map((book) => ({
            ...book,
            id: Crypto.randomUUID(),
            status: 'tbr' as const,
            dateAdded: new Date().toISOString(),
            authors: book.authors || [],
        }));

        set({
            library: {
                ...library,
                books: [...library.books, ...newBooks],
            },
        });

        await saveLibrary();
    },

    removeBook: (bookId) => {
        const { library } = get();
        if (!library) return;

        set({
            library: {
                ...library,
                books: library.books.filter((b) => b.id !== bookId),
            },
        });
    },

    updateBook: async (bookId, updates) => {
        const { library, saveLibrary } = get();
        if (!library) return;

        set({
            library: {
                ...library,
                books: library.books.map((b) =>
                    b.id === bookId ? { ...b, ...updates } : b
                ),
            },
        });

        await saveLibrary();
    },

    updateSettings: async (settings) => {
        const { library, saveLibrary } = get();
        if (!library) return;

        set({
            library: {
                ...library,
                userSettings: {
                    ...library.userSettings,
                    ...settings,
                },
            },
        });

        await saveLibrary();
    },

    clearError: () => set({ error: null }),

    resetLibrary: async () => {
        try {
            await AsyncStorage.removeItem(STORAGE_KEY);
            const defaultLib = createDefaultLibrary();
            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(defaultLib));
            set({ library: defaultLib });
        } catch (error) {
            console.error('Failed to reset library:', error);
            set({ error: 'Failed to reset library' });
        }
    },
}));
