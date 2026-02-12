import { z } from 'zod';

// Regex for hex color code validation
const HexColor = /^#([0-9A-F]{3}){1,2}$/i;

export const BookSchema = z.object({
    id: z.string().uuid(), // Generated locally
    title: z.string(),
    authors: z.array(z.string()),
    isbn: z.string().optional(),
    spineColor: z.string().regex(HexColor).optional(),
    status: z.enum(['reading', 'read', 'tbr', 'abandoned']),
    rating: z.number().min(0).max(5).optional(),
    dateAdded: z.string().datetime(),
    coverUrl: z.string().url().optional(),
    pageCount: z.number().optional()
});

export type Book = z.infer<typeof BookSchema>;

export const UserSettingsSchema = z.object({
    theme: z.enum(['light', 'dark', 'system']),
    apiKey: z.string().optional(), // Stored securely, strictly local
    syncProvider: z.enum(['google_drive', 'github', 'none'])
});

export type UserSettings = z.infer<typeof UserSettingsSchema>;

export const LibrarySchema = z.object({
    metadata: z.object({
        version: z.number(),
        lastUpdated: z.string().datetime(),
        deviceId: z.string()
    }),
    books: z.array(BookSchema),
    userSettings: UserSettingsSchema
});

export type Library = z.infer<typeof LibrarySchema>;
