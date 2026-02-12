import { z } from 'zod';

// Minimal schemas for Google Books API response
const GBVolumeInfoSchema = z.object({
  title: z.string(),
  authors: z.array(z.string()).optional(),
  description: z.string().optional(),
  industryIdentifiers: z.array(z.object({
    type: z.string(),
    identifier: z.string()
  })).optional(),
  pageCount: z.number().optional(),
  mainCategory: z.string().optional(),
  categories: z.array(z.string()).optional(),
  imageLinks: z.object({
    smallThumbnail: z.string().optional(),
    thumbnail: z.string().optional(),
    small: z.string().optional(),
    medium: z.string().optional(),
    large: z.string().optional(),
    extraLarge: z.string().optional(),
  }).optional(),
  publishedDate: z.string().optional(),
  subtitle: z.string().optional(),
});

const GBVolumeSchema = z.object({
  id: z.string(),
  volumeInfo: GBVolumeInfoSchema,
});

const GBSearchResponseSchema = z.object({
  totalItems: z.number(),
  items: z.array(GBVolumeSchema).optional(),
});

export type GoogleBook = z.infer<typeof GBVolumeSchema>;

const BASE_URL = 'https://www.googleapis.com/books/v1/volumes';

/**
 * Search Google Books API
 */
export async function searchBooks(
  query: string,
  author?: string,
  langRestrict: string = 'en',
  maxResults: number = 3
): Promise<GoogleBook[]> {
  const params = new URLSearchParams();
  
  // Construct advanced query
  let q = `intitle:${query}`;
  if (author) {
    q += `+inauthor:${author}`;
  }
  
  params.set('q', q);
  params.set('maxResults', maxResults.toString());
  params.set('langRestrict', langRestrict);
  params.set('printType', 'books');
  params.set('orderBy', 'relevance');

  const url = `${BASE_URL}?${params.toString()}`;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      console.warn(`[GoogleBooks] Search failed with status: ${response.status}`);
      return [];
    }

    const data = await response.json();
    const parsed = GBSearchResponseSchema.safeParse(data);

    if (!parsed.success) {
      console.warn('[GoogleBooks] Response parsing failed:', parsed.error);
      return [];
    }

    return parsed.data.items || [];
  } catch (error) {
    console.error('[GoogleBooks] Network error:', error);
    return [];
  }
}

/**
 * Get the best cover URL from imageLinks
 * Google Books images are often http, so we force https
 */
export function getBestCoverUrl(imageLinks?: z.infer<typeof GBVolumeInfoSchema>['imageLinks']): string | undefined {
  if (!imageLinks) return undefined;

  // Order of preference
  const url = imageLinks.extraLarge || 
              imageLinks.large || 
              imageLinks.medium || 
              imageLinks.small || 
              imageLinks.thumbnail || 
              imageLinks.smallThumbnail;
              
  if (!url) return undefined;

  // Force HTTPS
  return url.replace(/^http:\/\//, 'https://');
}
