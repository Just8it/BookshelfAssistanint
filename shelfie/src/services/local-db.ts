// @ts-nocheck
// TypeScript type definitions for expo-file-system don't match runtime exports
import * as FileSystem from 'expo-file-system';
import { Library, LibrarySchema } from '../types/schema';
import { z } from 'zod';
import * as Crypto from 'expo-crypto';

const LIBRARY_FILE = FileSystem.documentDirectory + 'library.json';

const INITIAL_LIBRARY: Library = {
    metadata: {
        version: 1,
        lastUpdated: new Date().toISOString(),
        deviceId: 'device-id-placeholder',
    },
    books: [],
    userSettings: {
        theme: 'system',
        syncProvider: 'none',
    },
};

export const LocalDB = {
    async init(): Promise<Library> {
        const fileInfo = await FileSystem.getInfoAsync(LIBRARY_FILE);
        if (!fileInfo.exists) {
            await this.save(INITIAL_LIBRARY);
            return INITIAL_LIBRARY;
        }
        return this.load();
    },

    async load(): Promise<Library> {
        try {
            const content = await FileSystem.readAsStringAsync(LIBRARY_FILE);
            const json = JSON.parse(content);
            return LibrarySchema.parse(json);
        } catch (error) {
            console.error('Failed to load library:', error);
            return INITIAL_LIBRARY;
        }
    },

    async save(library: Library): Promise<void> {
        library.metadata.lastUpdated = new Date().toISOString();
        await FileSystem.writeAsStringAsync(LIBRARY_FILE, JSON.stringify(library, null, 2));
    },

    async addBook(bookData: Omit<z.infer<typeof import('../types/schema').BookSchema>, 'id' | 'dateAdded'>): Promise<void> {
        const library = await this.load();
        const newBook = {
            ...bookData,
            id: Crypto.randomUUID(),
            dateAdded: new Date().toISOString(),
        };

        library.books.push(newBook);
        await this.save(library);
    }
};
