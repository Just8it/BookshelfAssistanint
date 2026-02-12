import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    SafeAreaView,
    Image,
    ScrollView,
    ActivityIndicator,
    Alert,
    Platform,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { theme } from '../theme';
import { useStore } from '../store/useStore';
import { AIService, AIBook } from '../services/ai';
import { enrichBooks } from '../services/open-library';
import { isSameBook } from '../services/fuzzy';
import { Asset } from 'expo-asset';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';

// Debug image path (bundled with the app)
const DEBUG_IMAGE = require('../../assets/debug-bookshelf.jpg');

interface EnrichedBook extends AIBook {
    isbn?: string;
    olid?: string;
    coverUrl?: string;
    firstPublishYear?: number;
    pageCount?: number;
    description?: string;
    subjects?: string[];
    subtitle?: string;
    isPageCountEstimated?: boolean;
    confidence: number;
    selected: boolean;
    height?: number; // Physical height in mm
    isDuplicate?: boolean; // Already exists in library
}

type ScanStep = 'idle' | 'loading' | 'detecting' | 'enriching' | 'results' | 'saving' | 'error';

export const ScanScreen = () => {
    const navigation = useNavigation<any>();
    const { library, loadLibrary, addBooks } = useStore();

    const [step, setStep] = useState<ScanStep>('idle');
    const [error, setError] = useState<string | null>(null);
    const [books, setBooks] = useState<EnrichedBook[]>([]);
    const [imageUri, setImageUri] = useState<string | null>(null);

    useEffect(() => {
        loadLibrary();
    }, []);

    const hasApiKey = !!library?.userSettings?.apiKey;

    const loadDebugImage = async (): Promise<string> => {
        // Load the bundled asset
        const asset = Asset.fromModule(DEBUG_IMAGE);
        await asset.downloadAsync();

        if (!asset.localUri && !asset.uri) {
            throw new Error('Failed to load debug image');
        }

        const imageUri = asset.localUri || asset.uri;
        setImageUri(imageUri);

        // On web, fetch the image and convert to base64
        // On native, we could use FileSystem but fetch works on both
        try {
            const response = await fetch(imageUri);
            const blob = await response.blob();

            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onloadend = () => {
                    const base64data = reader.result as string;
                    // Remove the data URL prefix (e.g., "data:image/jpeg;base64,")
                    const base64 = base64data.split(',')[1];
                    resolve(base64);
                };
                reader.onerror = reject;
                reader.readAsDataURL(blob);
            });
        } catch (err) {
            console.error('Failed to read image as base64:', err);
            throw new Error('Failed to convert image to base64');
        }
    };

    const captureFromCamera = async (): Promise<string | null> => {
        // Request camera permissions
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert('Permission Required', 'Camera access is needed to scan bookshelves.');
            return null;
        }

        // Launch camera
        const result = await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            quality: 0.8,
            base64: false, // We'll resize first then get base64
        });

        if (result.canceled || !result.assets?.[0]?.uri) {
            return null;
        }

        const photoUri = result.assets[0].uri;
        setImageUri(photoUri);

        // Resize/Compress - keeping full resolution for max detail
        // but converting to JPEG/base64
        const processed = await ImageManipulator.manipulateAsync(
            photoUri,
            [], // No resize actions
            { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true }
        );

        if (!processed.base64) {
            throw new Error('Failed to process camera image');
        }

        return processed.base64;
    };

    const runPipeline = async (source: 'debug' | 'camera' = 'debug') => {
        if (!library?.userSettings?.apiKey) {
            Alert.alert('API Key Required', 'Please configure your OpenRouter API key in Settings first.');
            return;
        }

        setError(null);
        setBooks([]);

        try {
            // Step 1: Load image
            setStep('loading');
            let base64Image: string | null;

            if (source === 'camera') {
                base64Image = await captureFromCamera();
                if (!base64Image) {
                    // User cancelled camera
                    setStep('idle');
                    return;
                }
            } else {
                base64Image = await loadDebugImage();
            }

            // Step 2: AI Detection
            setStep('detecting');
            const { books: detectedBooks, diagnostics } = await AIService.analyzeShelfie(
                base64Image,
                library.userSettings.apiKey,
                library.userSettings.modelUrl
            );

            if (diagnostics) {
                console.log('Scan Diagnostics:', diagnostics);
                if (diagnostics.unrecognizedBooks > 0) {
                    Alert.alert(
                        'Scan Incomplete',
                        `Found ${diagnostics.totalVisibleBooks} spines, but couldn't read ${diagnostics.unrecognizedBooks} of them. Try moving closer or better lighting.`
                    );
                }
            }

            if (detectedBooks.length === 0) {
                setStep('error');
                setError('No books detected in the image');
                return;
            }

            // Step 3: Open Library Enrichment
            setStep('enriching');
            const booksToEnrich = detectedBooks.map(b => ({
                title: b.title,
                author: b.authors?.[0],
                series: b.series || undefined,
                seriesNumber: b.seriesNumber || undefined,
                estimatedPages: b.estimatedPages || undefined,
            }));

            const enrichedData = await enrichBooks(booksToEnrich);

            // Merge AI data with enriched data
            const existingBooks = library?.books ?? [];
            const mergedBooks: EnrichedBook[] = detectedBooks.map((aiBook, index) => {
                const enriched = enrichedData[index];

                // Check if this book already exists in the library
                const candidateBook = {
                    title: enriched.title || aiBook.title,
                    authors: aiBook.authors,
                    isbn: enriched.isbn,
                    olid: enriched.olid,
                };
                const isDuplicate = existingBooks.some(existing =>
                    isSameBook(candidateBook, {
                        title: existing.title,
                        authors: existing.authors,
                        isbn: existing.isbn,
                        olid: existing.olid,
                    })
                );

                return {
                    ...aiBook,
                    isbn: enriched.isbn,
                    olid: enriched.olid,
                    coverUrl: enriched.coverUrl,
                    firstPublishYear: enriched.firstPublishYear,
                    pageCount: enriched.pageCount || aiBook.estimatedPages || undefined,
                    height: aiBook.estimatedHeightMm || undefined,
                    isHardcover: aiBook.isHardcover,
                    description: enriched.description,
                    subjects: enriched.subjects,
                    subtitle: enriched.subtitle,
                    isPageCountEstimated: enriched.isPageCountEstimated,
                    confidence: enriched.confidence,
                    selected: !isDuplicate && enriched.confidence > 0.3,
                    isDuplicate,
                };
            });

            setBooks(mergedBooks);
            setStep('results');

        } catch (err: any) {
            console.error('Pipeline error:', err);
            setStep('error');
            setError(err.message || 'An error occurred');
        }
    };

    const toggleBook = (index: number) => {
        setBooks(prev => prev.map((b, i) =>
            i === index ? { ...b, selected: !b.selected } : b
        ));
    };

    const handleSaveSelected = async () => {
        const selectedBooks = books.filter(b => b.selected);
        if (selectedBooks.length === 0) {
            Alert.alert('No Books Selected', 'Please select at least one book to add.');
            return;
        }

        setStep('saving');

        try {
            const booksToAdd = selectedBooks.map(b => ({
                title: b.title,
                authors: b.authors || [],
                isbn: b.isbn,
                olid: b.olid,
                coverUrl: b.coverUrl,
                firstPublishYear: b.firstPublishYear,
                pageCount: b.pageCount,
                spineColor: b.spineColor || undefined,
                description: b.description,
                subjects: b.subjects,
                subtitle: b.subtitle,
                isPageCountEstimated: b.isPageCountEstimated,
                currentPage: 0,
            }));

            await addBooks(booksToAdd);

            Alert.alert(
                'Success!',
                `Added ${selectedBooks.length} books to your library`,
                [{ text: 'OK', onPress: () => navigation.navigate('Main', { screen: 'Library' }) }]
            );

            setStep('idle');
            setBooks([]);

        } catch (err: any) {
            setStep('error');
            setError(err.message || 'Failed to save books');
        }
    };

    const selectedCount = books.filter(b => b.selected).length;
    const duplicateCount = books.filter(b => b.isDuplicate).length;
    const newCount = books.length - duplicateCount;

    const renderContent = () => {
        switch (step) {
            case 'idle':
                return (
                    <View style={styles.centerContent}>
                        <View style={styles.iconCircle}>
                            <MaterialIcons name="photo-camera" size={48} color={theme.colors.primary} />
                        </View>
                        <Text style={styles.title}>Scan Your Bookshelf</Text>
                        <Text style={styles.subtitle}>
                            Take a photo of your bookshelf and we'll automatically detect and catalog your books
                        </Text>

                        <TouchableOpacity
                            style={[styles.primaryButton, !hasApiKey && styles.disabledButton]}
                            onPress={() => runPipeline('camera')}
                            disabled={!hasApiKey}
                        >
                            <MaterialIcons name="camera-alt" size={20} color="white" />
                            <Text style={styles.primaryButtonText}>Scan Bookshelf</Text>
                        </TouchableOpacity>

                        {!hasApiKey && (
                            <Text style={styles.warningText}>
                                Configure your API key in Settings first
                            </Text>
                        )}

                        {__DEV__ && (
                            <TouchableOpacity
                                style={styles.secondaryButton}
                                onPress={() => runPipeline('debug')}
                                disabled={!hasApiKey}
                            >
                                <MaterialIcons name="auto-awesome" size={20} color={theme.colors.primary} />
                                <Text style={styles.secondaryButtonText}>Use Debug Image</Text>
                            </TouchableOpacity>
                        )
                        }
                    </View>
                );

            case 'loading':
            case 'detecting':
            case 'enriching':
            case 'saving':
                return (
                    <View style={styles.centerContent}>
                        <ActivityIndicator size="large" color={theme.colors.primary} />
                        <Text style={styles.statusText}>
                            {step === 'loading' && 'Loading image...'}
                            {step === 'detecting' && 'AI is detecting books...'}
                            {step === 'enriching' && 'Enriching with Open Library...'}
                            {step === 'saving' && 'Saving to library...'}
                        </Text>
                        {imageUri && step !== 'loading' && (
                            <Image source={{ uri: imageUri }} style={styles.previewImage} />
                        )}
                    </View>
                );

            case 'error':
                return (
                    <View style={styles.centerContent}>
                        <View style={[styles.iconCircle, { backgroundColor: '#FEE2E2' }]}>
                            <MaterialIcons name="error-outline" size={48} color="#EF4444" />
                        </View>
                        <Text style={styles.title}>Something went wrong</Text>
                        <Text style={styles.errorText}>{error}</Text>
                        <TouchableOpacity style={styles.primaryButton} onPress={() => setStep('idle')}>
                            <Text style={styles.primaryButtonText}>Try Again</Text>
                        </TouchableOpacity>
                    </View>
                );

            case 'results':
                return (
                    <View style={styles.resultsContainer}>
                        <View style={styles.resultsHeader}>
                            <Text style={styles.resultsTitle}>
                                {books.length} Books Detected
                            </Text>
                            <Text style={styles.resultsSubtitle}>
                                {selectedCount} selected{duplicateCount > 0 ? ` · ${newCount} new · ${duplicateCount} already in library` : ''}
                            </Text>
                        </View>

                        <ScrollView style={styles.bookList} showsVerticalScrollIndicator={false}>
                            {books.map((book, index) => (
                                <TouchableOpacity
                                    key={index}
                                    style={[styles.bookCard, book.selected && styles.bookCardSelected]}
                                    onPress={() => toggleBook(index)}
                                >
                                    {book.coverUrl ? (
                                        <Image source={{ uri: book.coverUrl }} style={styles.bookCover} />
                                    ) : (
                                        <View style={[styles.bookCover, styles.noCover, { backgroundColor: book.spineColor || '#ccc' }]}>
                                            <MaterialIcons name="menu-book" size={24} color="white" />
                                        </View>
                                    )}
                                    <View style={styles.bookInfo}>
                                        <Text style={styles.bookTitle} numberOfLines={2}>{book.title}</Text>
                                        {book.authors && book.authors.length > 0 && (
                                            <Text style={styles.bookAuthor}>{book.authors.join(', ')}</Text>
                                        )}
                                        <View style={styles.bookMeta}>
                                            <View style={[
                                                styles.confidenceBadge,
                                                book.confidence > 0.7 ? styles.highConfidence :
                                                    book.confidence > 0.3 ? styles.mediumConfidence : styles.lowConfidence
                                            ]}>
                                                <Text style={styles.confidenceText}>
                                                    {Math.round(book.confidence * 100)}% match
                                                </Text>
                                            </View>
                                            {book.isDuplicate && (
                                                <View style={styles.duplicateBadge}>
                                                    <MaterialIcons name="library-books" size={10} color="#6B7280" />
                                                    <Text style={styles.duplicateText}>Already in library</Text>
                                                </View>
                                            )}
                                            {book.firstPublishYear && (
                                                <Text style={styles.yearText}>{book.firstPublishYear}</Text>
                                            )}
                                        </View>
                                    </View>
                                    <View style={[styles.checkbox, book.selected && styles.checkboxSelected]}>
                                        {book.selected && (
                                            <MaterialIcons name="check" size={16} color="white" />
                                        )}
                                    </View>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>

                        <View style={styles.actionBar}>
                            <TouchableOpacity
                                style={styles.secondaryButton}
                                onPress={() => setStep('idle')}
                            >
                                <Text style={styles.secondaryButtonText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.primaryButton, selectedCount === 0 && styles.disabledButton]}
                                onPress={handleSaveSelected}
                                disabled={selectedCount === 0}
                            >
                                <MaterialIcons name="add" size={20} color="white" />
                                <Text style={styles.primaryButtonText}>
                                    Add {selectedCount} Books
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                );
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <MaterialIcons name="arrow-back" size={24} color={theme.colors.textPrimary} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Scan Books</Text>
                <View style={{ width: 24 }} />
            </View>
            {renderContent()}
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F6F6F8',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 24,
        paddingTop: 48,
        paddingBottom: 16,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: theme.colors.textPrimary,
    },
    centerContent: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 32,
    },
    iconCircle: {
        width: 96,
        height: 96,
        borderRadius: 48,
        backgroundColor: theme.colors.primary + '15',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 24,
    },
    title: {
        fontSize: 24,
        fontWeight: '700',
        color: theme.colors.textPrimary,
        marginBottom: 12,
        textAlign: 'center',
    },
    subtitle: {
        fontSize: 16,
        color: theme.colors.textSecondary,
        textAlign: 'center',
        marginBottom: 32,
        lineHeight: 24,
    },
    primaryButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 32,
        paddingVertical: 16,
        borderRadius: 12,
        marginBottom: 16,
    },
    disabledButton: {
        opacity: 0.5,
    },
    primaryButtonText: {
        fontSize: 16,
        fontWeight: '600',
        color: 'white',
    },
    secondaryButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingHorizontal: 24,
        paddingVertical: 14,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
        backgroundColor: 'white',
    },
    secondaryButtonText: {
        fontSize: 16,
        fontWeight: '600',
        color: theme.colors.primary,
    },
    warningText: {
        fontSize: 14,
        color: '#EF4444',
        marginBottom: 16,
    },
    statusText: {
        fontSize: 18,
        color: theme.colors.textSecondary,
        marginTop: 24,
    },
    errorText: {
        fontSize: 14,
        color: theme.colors.textSecondary,
        textAlign: 'center',
        marginBottom: 24,
    },
    previewImage: {
        width: 200,
        height: 150,
        borderRadius: 8,
        marginTop: 24,
    },
    // Results styles
    resultsContainer: {
        flex: 1,
    },
    resultsHeader: {
        paddingHorizontal: 24,
        paddingBottom: 16,
    },
    resultsTitle: {
        fontSize: 24,
        fontWeight: '700',
        color: theme.colors.textPrimary,
    },
    resultsSubtitle: {
        fontSize: 14,
        color: theme.colors.textSecondary,
    },
    bookList: {
        flex: 1,
        paddingHorizontal: 24,
    },
    bookCard: {
        flexDirection: 'row',
        backgroundColor: 'white',
        borderRadius: 12,
        padding: 12,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
    },
    bookCardSelected: {
        borderColor: theme.colors.primary,
        backgroundColor: theme.colors.primary + '08',
    },
    bookCover: {
        width: 50,
        height: 75,
        borderRadius: 4,
        backgroundColor: '#eee',
    },
    noCover: {
        justifyContent: 'center',
        alignItems: 'center',
    },
    bookInfo: {
        flex: 1,
        marginLeft: 12,
        justifyContent: 'center',
    },
    bookTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.textPrimary,
        marginBottom: 4,
    },
    bookAuthor: {
        fontSize: 12,
        color: theme.colors.textSecondary,
        marginBottom: 8,
    },
    bookMeta: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    confidenceBadge: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 4,
    },
    highConfidence: {
        backgroundColor: '#DCFCE7',
    },
    mediumConfidence: {
        backgroundColor: '#FEF3C7',
    },
    lowConfidence: {
        backgroundColor: '#FEE2E2',
    },
    confidenceText: {
        fontSize: 10,
        fontWeight: '600',
    },
    yearText: {
        fontSize: 12,
        color: theme.colors.textMuted,
    },
    checkbox: {
        width: 24,
        height: 24,
        borderRadius: 12,
        borderWidth: 2,
        borderColor: theme.colors.borderLight,
        justifyContent: 'center',
        alignItems: 'center',
        alignSelf: 'center',
    },
    checkboxSelected: {
        backgroundColor: theme.colors.primary,
        borderColor: theme.colors.primary,
    },
    actionBar: {
        flexDirection: 'row',
        gap: 12,
        padding: 24,
        backgroundColor: 'white',
        borderTopWidth: 1,
        borderTopColor: theme.colors.borderLight,
    },
    duplicateBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
        backgroundColor: '#F3F4F6',
    },
    duplicateText: {
        fontSize: 10,
        fontWeight: '500',
        color: '#6B7280',
    },
});
