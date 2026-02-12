import { z } from 'zod';

export const BookSchema = z.object({
    id: z.string().uuid(), // Generated locally
    title: z.string(),
    authors: z.array(z.string()),
    subtitle: z.string().optional(),
    description: z.string().optional(),
    subjects: z.array(z.string()).optional(),
    publishers: z.array(z.string()).optional(),
    publishPlaces: z.array(z.string()).optional(),
    physicalFormat: z.string().optional(),
    number_of_pages: z.number().optional(), // Maps to median or specific
    weight: z.string().optional(),
    notes: z.string().optional(),
    isbn: z.string().optional(),
    olid: z.string().optional(), // Open Library Work ID (e.g., "OL45804W")
    spineColor: z.string().regex(/^#([0-9A-F]{3}){1,2}$/i).optional(), // Hex code
    status: z.enum(['reading', 'read', 'tbr', 'abandoned']),
    rating: z.number().min(0).max(5).optional(),
    dateAdded: z.string().datetime(),
    coverUrl: z.string().url().optional(),
    pageCount: z.number().optional(),
    firstPublishYear: z.number().optional(),
    readingProgress: z.number().min(0).max(100).optional(), // Percentage 0-100
    currentPage: z.number().min(0).optional(), // User's current reading position
    isPageCountEstimated: z.boolean().optional(), // True when page count is a heuristic
    height: z.number().optional(), // Physical spine height in mm
    isHardcover: z.boolean().optional(), // Binding type
    isFavorite: z.boolean().optional(),
});

export type Book = z.infer<typeof BookSchema>;

export const LibrarySchema = z.object({
    metadata: z.object({
        version: z.number(),
        lastUpdated: z.string().datetime(),
        deviceId: z.string()
    }),
    books: z.array(BookSchema),
    userSettings: z.object({
        theme: z.enum(['light', 'dark', 'system']),
        apiKey: z.string().optional(), // Stored securely, strictly local
        modelUrl: z.string().optional(), // AI model ID (e.g., 'google/gemini-pro-vision')
        syncProvider: z.enum(['google_drive', 'github', 'none']),
        primaryColor: z.string().optional(), // Hex color for accent/primary
        proportionalSpines: z.boolean().optional(), // Scale spine width by page count
    })
});

export type Library = z.infer<typeof LibrarySchema>;
