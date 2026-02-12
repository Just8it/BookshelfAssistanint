import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView, useWindowDimensions, TextInput } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MaterialIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { theme } from '../theme';
import { useStore } from '../store/useStore';
import { Book } from '../types/schema';
import { BookSpine, getSpineWidth } from '../components/BookSpine';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'react-native';
import { getCoverUrl } from '../services/open-library';

// ── Layout constants ──
const SPINE_WIDTH = 44;
const SPINE_GAP = 6;
const SHELF_PADDING_H = 24;



export const HomeScreen = () => {
    const navigation = useNavigation<any>();
    const { library, loadLibrary, isLoading } = useStore();
    const { width: screenWidth } = useWindowDimensions();
    const [searchQuery, setSearchQuery] = React.useState('');
    const [isSearchVisible, setIsSearchVisible] = React.useState(false);
    const [viewMode, setViewMode] = React.useState<'shelf' | 'grid'>('shelf');

    useEffect(() => {
        loadLibrary();
    }, []);

    const [activeTab, setActiveTab] = React.useState<'all' | 'recent' | 'favorites'>('all');
    const books = library?.books || [];

    // ── Filter & Sort Logic ──
    // ── Filter & Sort Logic ──
    const displayBooks = useMemo(() => {
        let filtered = books;

        // 1. Search Filter
        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase();
            filtered = books.filter(b =>
                b.title.toLowerCase().includes(query) ||
                b.subtitle?.toLowerCase().includes(query) ||
                b.authors.some(a => a.toLowerCase().includes(query))
            );
        }

        // 2. Tab Filter
        if (activeTab === 'recent') {
            return [...filtered].sort((a, b) =>
                new Date(b.dateAdded).getTime() - new Date(a.dateAdded).getTime()
            );
        }
        if (activeTab === 'favorites') {
            return filtered.filter(b => b.isFavorite);
        }

        return filtered;
    }, [books, activeTab, searchQuery]);

    // Grouping only used for 'all' tab
    const readingBooks = activeTab === 'all' ? books.filter(b => b.status === 'reading') : [];
    const tbrBooks = activeTab === 'all' ? books.filter(b => b.status === 'tbr') : [];
    const completedBooks = activeTab === 'all' ? books.filter(b => b.status === 'read') : [];

    // ── Layout Calculation ──
    const settings = useStore(s => s.library?.userSettings);
    const proportional = settings?.proportionalSpines ?? false;

    /** Group books into rows that fit within screen width */
    const groupBooksIntoRows = (booksToGroup: Book[]) => {
        if (!booksToGroup.length) return [];

        const rows: Book[][] = [];
        let currentRow: Book[] = [];
        let currentWidth = 0;
        const maxRowWidth = screenWidth - SHELF_PADDING_H * 2;

        booksToGroup.forEach(book => {
            const width = getSpineWidth(book.pageCount, proportional);

            // If adding this book exceeds max width (and row isn't empty), start new row
            if (currentWidth + width + SPINE_GAP > maxRowWidth && currentRow.length > 0) {
                rows.push(currentRow);
                currentRow = [book];
                currentWidth = width;
            } else {
                // Add to current row
                currentRow.push(book);
                currentWidth += (currentRow.length > 1 ? SPINE_GAP : 0) + width;
            }
        });

        // Add the last row if not empty
        if (currentRow.length > 0) {
            rows.push(currentRow);
        }

        return rows;
    };

    // Group books by status (Legacy logic replaced by above conditional logic)

    const renderSpine = (book: Book) => (
        <BookSpine
            key={book.id}
            book={book}
            onPress={() => navigation.navigate('BookDetails', { bookId: book.id })}
        />
    );

    // ── Grid Layout Logic ──
    const gap = 16;
    const padding = 24;
    const numColumns = screenWidth < 600 ? 2 : screenWidth < 1024 ? 4 : 6;
    const cardWidth = (screenWidth - (padding * 2) - ((numColumns - 1) * gap)) / numColumns;

    const renderGridBook = (book: Book) => {
        let coverUrl = book.coverUrl;
        if (!coverUrl) {
            if (book.olid) coverUrl = getCoverUrl('olid', book.olid, 'M');
            else if (book.isbn) coverUrl = getCoverUrl('isbn', book.isbn, 'M');
        }

        // Calculate progress aligned with BookDetailsScreen
        const totalPages = book.pageCount || book.number_of_pages || 0;
        const currentPage = book.currentPage || 0;
        let progress = totalPages > 0 ? (currentPage / totalPages) * 100 : 0;
        if (book.status === 'read') progress = 100;

        // Enforce 2:3 aspect ratio explicitly
        const coverHeight = cardWidth * 1.5;

        return (
            <TouchableOpacity
                key={book.id}
                style={[styles.gridCard, { width: cardWidth }]}
                onPress={() => navigation.navigate('BookDetails', { bookId: book.id })}
            >
                <View style={[styles.gridCoverContainer, { backgroundColor: createBookColor(book), height: coverHeight }]}>
                    {coverUrl ? (
                        <Image source={{ uri: coverUrl }} style={styles.gridCover} />
                    ) : (
                        <View style={styles.gridCoverPlaceholder}>
                            <Text style={styles.gridCoverTitle}>{book.title}</Text>
                        </View>
                    )}
                    <LinearGradient
                        colors={['transparent', 'rgba(0,0,0,0.6)']}
                        style={styles.gridGradient}
                    />
                </View>
                <View style={styles.gridInfo}>
                    <Text style={styles.gridTitle} numberOfLines={1}>{book.title}</Text>
                    <Text style={styles.gridAuthor} numberOfLines={1}>{book.authors[0]}</Text>
                    {/* Progress Bar - Always visible */}
                    <View style={styles.progressBarBg}>
                        <View style={[
                            styles.progressBarFill,
                            {
                                width: `${progress > 0 ? Math.max(5, progress) : 0}%`,
                                backgroundColor: book.status === 'read' ? theme.colors.success : theme.colors.primary
                            }
                        ]} />
                    </View>
                </View>
            </TouchableOpacity>
        );
    };

    // Helper to generate a consistent color from string (for placeholder/bg)
    const createBookColor = (book: Book) => {
        const colors = ['#2C3E50', '#8B7355', '#556B2F', '#4A4A4A', '#4682B4', '#2F4F4F'];
        let hash = 0;
        const str = book.title + (book.subtitle || '');
        for (let i = 0; i < str.length; i++) {
            hash = str.charCodeAt(i) + ((hash << 5) - hash);
        }
        return colors[Math.abs(hash) % colors.length];
    };

    /** Render a labeled group of shelves — books overflow into new rows */
    const renderShelfGroup = (title: string, shelfBooks: Book[]) => {
        if (shelfBooks.length === 0) return null;

        const rows = groupBooksIntoRows(shelfBooks);

        return (
            <View style={styles.shelfGroup} key={title}>
                {/* Section header — only above the first row */}
                <View style={styles.shelfHeader}>
                    <Text style={styles.shelfTitle}>{title}</Text>
                    <View style={styles.shelfCountBadge}>
                        <Text style={styles.shelfCount}>{shelfBooks.length} BOOKS</Text>
                    </View>
                </View>

                {/* Each row becomes a shelf row + bar */}
                {rows.map((rowBooks, idx) => (
                    <View key={`${title}-row-${idx}`} style={styles.shelfRow}>
                        <View style={styles.booksRow}>
                            {rowBooks.map(renderSpine)}
                        </View>
                        <View style={styles.shelfBar} />
                    </View>
                ))}
            </View>
        );
    };

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar style="auto" />

            {/* Top App Bar */}
            {/* Top App Bar */}
            <View style={styles.header}>
                {isSearchVisible ? (
                    <View style={styles.searchContainer}>
                        <MaterialIcons name="search" size={24} color={theme.colors.textMuted} style={{ marginRight: 8 }} />
                        <TextInput
                            style={styles.searchInput}
                            placeholder="Search library..."
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                            autoFocus
                        />
                        <TouchableOpacity onPress={() => {
                            setSearchQuery('');
                            setIsSearchVisible(false);
                        }}>
                            <MaterialIcons name="close" size={24} color={theme.colors.textMuted} />
                        </TouchableOpacity>
                    </View>
                ) : (
                    <>
                        <Text style={styles.headerTitle}>Library</Text>
                        <View style={styles.headerIcons}>
                            <TouchableOpacity
                                style={styles.iconButton}
                                onPress={() => setViewMode(m => m === 'shelf' ? 'grid' : 'shelf')}
                            >
                                <MaterialIcons
                                    name={viewMode === 'shelf' ? "grid-view" : "view-stream"}
                                    size={24}
                                    color={theme.colors.textMuted}
                                />
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={styles.iconButton}
                                onPress={() => setIsSearchVisible(true)}
                            >
                                <MaterialIcons name="search" size={24} color={theme.colors.textMuted} />
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.iconButton, styles.addButton]}
                                onPress={() => navigation.navigate('Scan')}
                            >
                                <MaterialIcons name="add" size={24} color={theme.colors.backgroundLight} />
                            </TouchableOpacity>
                        </View>
                    </>
                )}
            </View>

            {/* Filter Tabs */}
            <View style={styles.tabsContainer}>
                <View style={styles.tabsContent}>
                    <TouchableOpacity
                        style={[styles.tab, activeTab === 'all' && styles.activeTab]}
                        onPress={() => setActiveTab('all')}
                    >
                        <Text style={[styles.tabText, activeTab === 'all' && styles.activeTabText]}>All Books</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.tab, activeTab === 'recent' && styles.activeTab]}
                        onPress={() => setActiveTab('recent')}
                    >
                        <Text style={[styles.tabText, activeTab === 'recent' && styles.activeTabText]}>Recent</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.tab, activeTab === 'favorites' && styles.activeTab]}
                        onPress={() => setActiveTab('favorites')}
                    >
                        <Text style={[styles.tabText, activeTab === 'favorites' && styles.activeTabText]}>Favorites</Text>
                    </TouchableOpacity>
                </View>
            </View>

            {/* Scrollable content — scrollbar hidden by default, ready for future use */}
            <ScrollView
                style={styles.content}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.contentInner}
            >
                {books.length === 0 ? (
                    <View style={styles.emptyState}>
                        <View style={styles.emptyIcon}>
                            <MaterialIcons name="auto-stories" size={48} color={theme.colors.primary} />
                        </View>
                        <Text style={styles.emptyTitle}>Your library is empty</Text>
                        <Text style={styles.emptySubtitle}>
                            Scan a bookshelf to start building your collection
                        </Text>
                        <TouchableOpacity
                            style={styles.emptyButton}
                            onPress={() => navigation.navigate('Scan')}
                        >
                            <MaterialIcons name="camera-alt" size={20} color="white" />
                            <Text style={styles.emptyButtonText}>Scan Books</Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <>
                        {activeTab === 'all' ? (
                            <>
                                {searchQuery.trim() ? (
                                    viewMode === 'grid' ? (
                                        <View style={styles.gridContainer}>
                                            <Text style={styles.sectionTitle}>Search Results</Text>
                                            <View style={styles.gridRow}>{displayBooks.map(renderGridBook)}</View>
                                        </View>
                                    ) : (
                                        renderShelfGroup('Search Results', displayBooks)
                                    )
                                ) : (
                                    viewMode === 'grid' ? (
                                        <View style={styles.gridContainer}>
                                            {readingBooks.length > 0 && (
                                                <View style={styles.gridSection}>
                                                    <View style={styles.gridHeader}>
                                                        <Text style={styles.sectionTitle}>Reading Now</Text>
                                                        <View style={styles.countBadge}><Text style={styles.countText}>{readingBooks.length} BOOKS</Text></View>
                                                    </View>
                                                    <View style={styles.gridRow}>{readingBooks.map(renderGridBook)}</View>
                                                </View>
                                            )}
                                            {tbrBooks.length > 0 && (
                                                <View style={styles.gridSection}>
                                                    <View style={styles.gridHeader}>
                                                        <Text style={styles.sectionTitle}>To Be Read</Text>
                                                    </View>
                                                    <View style={styles.gridRow}>{tbrBooks.map(renderGridBook)}</View>
                                                </View>
                                            )}
                                            {completedBooks.length > 0 && (
                                                <View style={styles.gridSection}>
                                                    <View style={styles.gridHeader}>
                                                        <Text style={styles.sectionTitle}>Completed</Text>
                                                    </View>
                                                    <View style={styles.gridRow}>{completedBooks.map(renderGridBook)}</View>
                                                </View>
                                            )}
                                        </View>
                                    ) : (
                                        <>
                                            {renderShelfGroup('Reading Now', readingBooks)}
                                            {renderShelfGroup('To Be Read', tbrBooks)}
                                            {renderShelfGroup('Completed', completedBooks)}
                                        </>
                                    )
                                )}

                                {!searchQuery.trim() && readingBooks.length === 0 && tbrBooks.length === 0 && completedBooks.length === 0 && (
                                    viewMode === 'grid' ? (
                                        <View style={styles.gridContainer}>
                                            <Text style={styles.sectionTitle}>All Books</Text>
                                            <View style={styles.gridRow}>{books.map(renderGridBook)}</View>
                                        </View>
                                    ) : (
                                        renderShelfGroup('All Books', books)
                                    )
                                )}
                            </>
                        ) : (
                            viewMode === 'grid' ? (
                                <View style={styles.gridContainer}>
                                    <Text style={styles.sectionTitle}>{activeTab === 'recent' ? 'Recently Added' : 'Favorites'}</Text>
                                    <View style={styles.gridRow}>{displayBooks.map(renderGridBook)}</View>
                                </View>
                            ) : (
                                renderShelfGroup(
                                    activeTab === 'recent' ? 'Recently Added' : 'Favorites',
                                    displayBooks
                                )
                            )
                        )}
                    </>
                )}
            </ScrollView>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.backgroundLight,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 24,
        paddingTop: 48,
        paddingBottom: 16,
    },
    headerTitle: {
        fontSize: 30,
        fontWeight: '600',
        color: theme.colors.textPrimary,
        letterSpacing: -0.3,
    },
    headerIcons: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    iconButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
    },
    addButton: {
        backgroundColor: theme.colors.textPrimary,
    },
    searchContainer: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.surface,
        borderRadius: 12,
        paddingHorizontal: 12,
        height: 48,
    },
    searchInput: {
        flex: 1,
        fontSize: 16,
        color: theme.colors.textPrimary,
        height: '100%',
    },

    // ── Tabs ──
    tabsContainer: {
        paddingHorizontal: 24,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.surface,
        marginBottom: 8,
    },
    tabsContent: {
        flexDirection: 'row',
        gap: 32,
    },
    tab: {
        paddingVertical: 12,
    },
    activeTab: {
        borderBottomWidth: 1.5,
        borderBottomColor: theme.colors.primary,
    },
    tabText: {
        fontSize: 14,
        fontWeight: '500',
        color: theme.colors.textMuted,
    },
    activeTabText: {
        fontWeight: '600',
        color: theme.colors.textPrimary,
    },

    // ── Content ──
    content: {
        flex: 1,
    },
    contentInner: {
        paddingBottom: 32,
    },

    // ── Shelf Group ──
    shelfGroup: {
        marginTop: 16,
    },
    shelfHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        paddingHorizontal: 24,
        marginBottom: 12,
    },
    shelfTitle: {
        fontSize: 11,
        fontWeight: '700',
        color: theme.colors.textMuted,
        letterSpacing: 3,
        textTransform: 'uppercase',
    },
    shelfCountBadge: {
        backgroundColor: theme.colors.surface,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 4,
    },
    shelfCount: {
        fontSize: 11,
        fontWeight: '500',
        color: theme.colors.primary,
        letterSpacing: 0.5,
        fontVariant: ['tabular-nums'],
    },

    // ── Individual shelf row ──
    shelfRow: {
        marginBottom: 16,
    },
    booksRow: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        paddingHorizontal: 24,
        paddingBottom: 4,
        gap: 6,
    },
    shelfBar: {
        height: 8,
        backgroundColor: theme.colors.borderLight,
        marginHorizontal: 24,
        borderRadius: 2,
    },

    // ── Empty State ──
    emptyState: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 48,
        marginTop: 80,
    },
    emptyIcon: {
        width: 96,
        height: 96,
        borderRadius: 48,
        backgroundColor: theme.colors.surface,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 24,
    },
    emptyTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: theme.colors.textPrimary,
        marginBottom: 8,
    },
    emptySubtitle: {
        fontSize: 14,
        color: theme.colors.textSecondary,
        textAlign: 'center',
        marginBottom: 24,
    },
    emptyButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 24,
        paddingVertical: 14,
        borderRadius: 12,
    },
    emptyButtonText: {
        fontSize: 16,
        fontWeight: '600',
        color: 'white',
    },

    // ── Grid View Styles ──
    gridContainer: {
        paddingHorizontal: 24,
        paddingBottom: 40,
    },
    gridSection: {
        marginBottom: 32,
    },
    gridHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        marginBottom: 16,
    },
    sectionTitle: {
        fontSize: 11,
        fontWeight: '700',
        color: theme.colors.textMuted,
        letterSpacing: 2,
        textTransform: 'uppercase',
        marginBottom: 12,
    },
    countBadge: {
        backgroundColor: 'rgba(166, 124, 82, 0.1)',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
    },
    countText: {
        fontSize: 10,
        fontWeight: '600',
        color: theme.colors.primary,
    },
    gridRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 16,
    },
    gridCard: {
        marginBottom: 8,
    },
    gridCoverContainer: {
        width: '100%',
        borderRadius: 8,
        backgroundColor: theme.colors.surface,
        marginBottom: 8,
        overflow: 'hidden',
        position: 'relative',
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
        elevation: 4,
    },
    gridCover: {
        width: '100%',
        height: '100%',
        resizeMode: 'cover',
    },
    gridCoverPlaceholder: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 8,
    },
    gridCoverTitle: {
        fontSize: 12,
        fontWeight: '700',
        color: 'rgba(255,255,255,0.8)',
        textAlign: 'center',
        textTransform: 'uppercase',
    },
    gridGradient: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: '40%',
    },
    gridTitleOverlay: { // Not used in HTML design but kept for safety if needed
        position: 'absolute',
        bottom: 8,
        left: 8,
        right: 8,
        color: 'white',
        fontSize: 10,
        fontWeight: 'bold',
        textAlign: 'center',
        opacity: 0, // Hidden as per design which puts title below
    },
    gridInfo: {
        gap: 4,
    },
    gridTitle: {
        fontSize: 13,
        fontWeight: '700',
        color: theme.colors.textPrimary,
        fontFamily: 'serif', // Match design
    },
    gridAuthor: {
        fontSize: 11,
        fontWeight: '500',
        color: theme.colors.textMuted,
    },
    progressBarBg: {
        height: 4,
        backgroundColor: 'rgba(166, 124, 82, 0.15)',
        borderRadius: 2,
        marginTop: 4,
        overflow: 'hidden',
    },
    progressBarFill: {
        height: '100%',
        backgroundColor: theme.colors.primary,
        borderRadius: 2,
    },
});
