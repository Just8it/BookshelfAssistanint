import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { Book, UserSettings } from '../types/schemas';
import { storage } from '../services/storage';

interface LibraryState {
    books: Book[];
    userSettings: UserSettings;
    addBook: (book: Book) => void;
    removeBook: (id: string) => void;
    updateBook: (id: string, updates: Partial<Book>) => void;
    updateSettings: (updates: Partial<UserSettings>) => void;
}

const defaultSettings: UserSettings = {
    theme: 'system',
    syncProvider: 'none',
    // apiKey is optional
};

export const useLibraryStore = create<LibraryState>()(
    persist(
        (set) => ({
            books: [],
            userSettings: defaultSettings,
            addBook: (book) =>
                set((state) => ({ books: [...state.books, book] })),
            removeBook: (id) =>
                set((state) => ({
                    books: state.books.filter((b) => b.id !== id),
                })),
            updateBook: (id, updates) =>
                set((state) => ({
                    books: state.books.map((b) =>
                        b.id === id ? { ...b, ...updates } : b
                    ),
                })),
            updateSettings: (updates) =>
                set((state) => ({
                    userSettings: { ...state.userSettings, ...updates },
                })),
        }),
        {
            name: 'library-storage', // unique name
            storage: createJSONStorage(() => storage),
        }
    )
);
