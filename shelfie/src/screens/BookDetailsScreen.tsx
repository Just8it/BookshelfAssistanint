import React, { useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    Image,
    TouchableOpacity,
    SafeAreaView,
    Modal,
    TextInput,
    Platform,
    Alert,
    StatusBar,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { theme } from '../theme';
import { useStore } from '../store/useStore';
import { Book } from '../types/schema';

export const BookDetailsScreen = () => {
    const navigation = useNavigation();
    const route = useRoute<any>();
    const { library, updateBook } = useStore();

    const bookId = route.params?.bookId;
    const book = library?.books.find(b => b.id === bookId);

    const [showPageInput, setShowPageInput] = useState(false);
    const [pageInputValue, setPageInputValue] = useState('');
    const [showFullDescription, setShowFullDescription] = useState(false);
    const [showEditPageCount, setShowEditPageCount] = useState(false);
    const [pageCountInput, setPageCountInput] = useState('');

    if (!book) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.header}>
                    <TouchableOpacity style={styles.iconButton} onPress={() => navigation.goBack()}>
                        <MaterialIcons name="arrow-back" size={24} color={theme.colors.textPrimary} />
                    </TouchableOpacity>
                </View>
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                    <Text style={{ color: theme.colors.textSecondary }}>Book not found</Text>
                </View>
            </SafeAreaView>
        );
    }

    // Compute reading progress from currentPage / pageCount
    const totalPages = book.pageCount || book.number_of_pages || 0;
    const currentPage = book.currentPage || 0;
    const progressPercent = totalPages > 0 ? Math.min(Math.round((currentPage / totalPages) * 100), 100) : 0;
    const isEstimated = book.isPageCountEstimated === true;

    const handleUpdatePage = async () => {
        const page = parseInt(pageInputValue, 10);
        if (isNaN(page) || page < 0) return;

        const clampedPage = totalPages > 0 ? Math.min(page, totalPages) : page;
        const newProgress = totalPages > 0 ? Math.min(Math.round((clampedPage / totalPages) * 100), 100) : 0;

        await updateBook(book.id, {
            currentPage: clampedPage,
            readingProgress: newProgress,
            status: newProgress >= 100 ? 'read' : clampedPage > 0 ? 'reading' : book.status,
        });
        setShowPageInput(false);
        setPageInputValue('');
    };

    const handleUpdatePageCount = async () => {
        const count = parseInt(pageCountInput, 10);
        if (isNaN(count) || count <= 0) return;

        const newProgress = currentPage > 0 ? Math.min(Math.round((currentPage / count) * 100), 100) : 0;

        await updateBook(book.id, {
            pageCount: count,
            isPageCountEstimated: false,
            readingProgress: newProgress,
        });
        setShowEditPageCount(false);
        setPageCountInput('');
    };

    const handleMarkAsRead = async () => {
        await updateBook(book.id, {
            status: 'read',
            currentPage: totalPages || currentPage,
            readingProgress: 100,
        });
    };

    const handleStatusChange = async () => {
        const nextStatus = book.status === 'read' ? 'tbr' : book.status === 'tbr' ? 'reading' : book.status === 'reading' ? 'read' : 'tbr';
        const updates: Partial<Book> = { status: nextStatus };
        if (nextStatus === 'read') {
            updates.currentPage = totalPages || currentPage;
            updates.readingProgress = 100;
        } else if (nextStatus === 'tbr') {
            updates.currentPage = 0;
            updates.readingProgress = 0;
        }
        await updateBook(book.id, updates);
    };

    const statusLabel = book.status === 'tbr' ? 'To Read' : book.status === 'reading' ? 'Reading' : book.status === 'read' ? 'Read' : 'Abandoned';
    const actionButtonLabel = book.status === 'read' ? 'FINISHED ✓' : book.status === 'reading' ? 'MARK AS READ' : 'START READING';

    const renderStars = (rating: number) => {
        return Array.from({ length: 5 }, (_, i) => (
            <MaterialIcons
                key={i}
                name={i < Math.floor(rating) ? 'star' : i < rating ? 'star-half' : 'star-outline'}
                size={18}
                color={i < rating ? theme.colors.primary : theme.colors.borderLight}
            />
        ));
    };

    const descriptionText = book.description || 'No description available for this book.';
    const shouldTruncateDesc = descriptionText.length > 250 && !showFullDescription;

    return (
        <SafeAreaView style={[styles.container, { paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 }]}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity style={styles.iconButton} onPress={() => navigation.goBack()}>
                    <MaterialIcons name="arrow-back" size={24} color={theme.colors.textPrimary} />
                </TouchableOpacity>
                <View style={styles.headerActions}>

                    <TouchableOpacity style={styles.iconButton}>
                        <MaterialIcons name="more-horiz" size={24} color={theme.colors.textPrimary} />
                    </TouchableOpacity>
                </View>
            </View>

            <ScrollView style={styles.content} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
                {/* Hero Cover — Centered, Large */}
                <View style={styles.heroSection}>
                    <View style={styles.coverGlow}>
                        <View style={styles.coverContainer}>
                            {book.coverUrl ? (
                                <Image source={{ uri: book.coverUrl }} style={styles.coverImage} />
                            ) : (
                                <View style={[styles.coverImage, { backgroundColor: book.spineColor || '#888', justifyContent: 'center', alignItems: 'center' }]}>
                                    <MaterialIcons name="menu-book" size={48} color="rgba(255,255,255,0.6)" />
                                </View>
                            )}
                        </View>
                    </View>
                </View>

                {/* Title & Author — Centered */}
                <View style={styles.titleSection}>
                    <Text style={styles.title}>{book.title}</Text>
                    {book.subtitle && <Text style={styles.subtitle}>{book.subtitle}</Text>}
                    <Text style={styles.author}>{book.authors.join(', ')}</Text>

                    {book.rating !== undefined && (
                        <View style={styles.ratingRow}>
                            <View style={styles.stars}>{renderStars(book.rating)}</View>
                            <Text style={styles.ratingText}>{book.rating.toFixed(1)}</Text>
                        </View>
                    )}
                </View>

                {/* Metadata Grid */}
                <View style={styles.metaGrid}>
                    <View style={styles.metaItem}>
                        <Text style={styles.metaLabel}>PAGES</Text>
                        <Text style={styles.metaValue}>{totalPages || '—'}</Text>
                    </View>
                    <View style={[styles.metaItem, styles.metaItemBorder]}>
                        <Text style={styles.metaLabel}>YEAR</Text>
                        <Text style={styles.metaValue}>{book.firstPublishYear || '—'}</Text>
                    </View>
                    <View style={styles.metaItem}>
                        <Text style={styles.metaLabel}>ISBN</Text>
                        <Text style={styles.metaValue} numberOfLines={1}>{book.isbn || '—'}</Text>
                    </View>
                </View>

                {/* Reading Progress */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionLabel}>READING PROGRESS</Text>
                        <TouchableOpacity onPress={() => { setPageInputValue(String(currentPage || '')); setShowPageInput(true); }}>
                            <Text style={styles.updateLink}>Update</Text>
                        </TouchableOpacity>
                    </View>

                    <View style={styles.progressBarBg}>
                        <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
                    </View>

                    <View style={styles.progressInfo}>
                        <Text style={styles.progressText}>
                            Page {currentPage} of {totalPages || '?'} — {progressPercent}%
                        </Text>
                    </View>

                    {isEstimated && (
                        <TouchableOpacity style={styles.warningBanner} onPress={() => { setPageCountInput(String(totalPages || '')); setShowEditPageCount(true); }}>
                            <MaterialIcons name="warning-amber" size={16} color={theme.colors.warning} />
                            <Text style={styles.warningText}>Page count is estimated — tap to correct</Text>
                        </TouchableOpacity>
                    )}
                </View>

                {/* Description / Synopsis */}
                <View style={styles.section}>
                    <Text style={styles.sectionLabel}>SYNOPSIS</Text>
                    <Text style={styles.descriptionText}>
                        {shouldTruncateDesc ? descriptionText.slice(0, 250) + '...' : descriptionText}
                    </Text>
                    {descriptionText.length > 250 && (
                        <TouchableOpacity onPress={() => setShowFullDescription(!showFullDescription)}>
                            <Text style={styles.readMoreLink}>
                                {showFullDescription ? 'Show less' : 'Read more'}
                            </Text>
                        </TouchableOpacity>
                    )}
                </View>

                {/* Subjects */}
                {book.subjects && book.subjects.length > 0 && (
                    <View style={styles.section}>
                        <Text style={styles.sectionLabel}>SUBJECTS</Text>
                        <View style={styles.chipContainer}>
                            {book.subjects.slice(0, 12).map((subject, i) => (
                                <View key={i} style={styles.chip}>
                                    <Text style={styles.chipText}>{subject}</Text>
                                </View>
                            ))}
                        </View>
                    </View>
                )}

                {/* Details (Publisher, Format, Weight, etc.) */}
                <View style={styles.section}>
                    <Text style={styles.sectionLabel}>DETAILS</Text>
                    <View style={styles.detailsCard}>
                        {book.publishers && book.publishers.length > 0 && (
                            <View style={styles.detailRow}>
                                <Text style={styles.detailLabel}>Publisher</Text>
                                <Text style={styles.detailValue}>{book.publishers.join(', ')}</Text>
                            </View>
                        )}
                        {book.physicalFormat && (
                            <View style={styles.detailRow}>
                                <Text style={styles.detailLabel}>Format</Text>
                                <Text style={styles.detailValue}>{book.physicalFormat}</Text>
                            </View>
                        )}
                        {book.firstPublishYear && (
                            <View style={styles.detailRow}>
                                <Text style={styles.detailLabel}>First Published</Text>
                                <Text style={styles.detailValue}>{book.firstPublishYear}</Text>
                            </View>
                        )}
                        {book.weight && (
                            <View style={styles.detailRow}>
                                <Text style={styles.detailLabel}>Weight</Text>
                                <Text style={styles.detailValue}>{book.weight}</Text>
                            </View>
                        )}
                        {book.publishPlaces && book.publishPlaces.length > 0 && (
                            <View style={styles.detailRow}>
                                <Text style={styles.detailLabel}>Published In</Text>
                                <Text style={styles.detailValue}>{book.publishPlaces.join(', ')}</Text>
                            </View>
                        )}
                        {book.notes && (
                            <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
                                <Text style={styles.detailLabel}>Notes</Text>
                                <Text style={[styles.detailValue, { flex: 1 }]} numberOfLines={3}>{book.notes}</Text>
                            </View>
                        )}
                        {book.olid && (
                            <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
                                <Text style={styles.detailLabel}>Open Library</Text>
                                <Text style={[styles.detailValue, { color: theme.colors.primary }]}>{book.olid}</Text>
                            </View>
                        )}
                    </View>
                </View>
            </ScrollView>

            {/* Fixed Footer Actions */}
            <View style={styles.footer}>
                <View style={styles.footerGradient} />
                <View style={styles.footerContent}>
                    <TouchableOpacity
                        style={[
                            styles.actionButton,
                            book.status === 'read' && styles.actionButtonCompleted,
                        ]}
                        onPress={book.status === 'read' ? handleStatusChange : book.status === 'reading' ? handleMarkAsRead : handleStatusChange}
                    >
                        <Text style={[
                            styles.actionButtonText,
                            book.status === 'read' && { color: theme.colors.success },
                        ]}>{actionButtonLabel}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.shareButton}
                        onPress={() => updateBook(book.id, { isFavorite: !book.isFavorite })}
                    >
                        <MaterialIcons
                            name={book.isFavorite ? "favorite" : "favorite-outline"}
                            size={22}
                            color={book.isFavorite ? theme.colors.primary : theme.colors.textPrimary}
                        />
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.shareButton}>
                        <MaterialIcons name="share" size={22} color={theme.colors.textPrimary} />
                    </TouchableOpacity>
                </View>
            </View>

            {/* Page Input Modal */}
            <Modal visible={showPageInput} transparent animationType="fade">
                <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowPageInput(false)}>
                    <View style={styles.modalContent} onStartShouldSetResponder={() => true}>
                        <Text style={styles.modalTitle}>Update Progress</Text>
                        <Text style={styles.modalSubtitle}>What page are you on?</Text>
                        <TextInput
                            style={styles.modalInput}
                            keyboardType="number-pad"
                            value={pageInputValue}
                            onChangeText={setPageInputValue}
                            placeholder={`0 – ${totalPages || '???'}`}
                            placeholderTextColor={theme.colors.textMuted}
                            autoFocus
                        />
                        <View style={styles.modalActions}>
                            <TouchableOpacity style={styles.modalCancel} onPress={() => setShowPageInput(false)}>
                                <Text style={styles.modalCancelText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.modalConfirm} onPress={handleUpdatePage}>
                                <Text style={styles.modalConfirmText}>Save</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </TouchableOpacity>
            </Modal>

            {/* Page Count Edit Modal */}
            <Modal visible={showEditPageCount} transparent animationType="fade">
                <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowEditPageCount(false)}>
                    <View style={styles.modalContent} onStartShouldSetResponder={() => true}>
                        <Text style={styles.modalTitle}>Correct Page Count</Text>
                        <Text style={styles.modalSubtitle}>How many pages does this book have?</Text>
                        <TextInput
                            style={styles.modalInput}
                            keyboardType="number-pad"
                            value={pageCountInput}
                            onChangeText={setPageCountInput}
                            placeholder="Total pages"
                            placeholderTextColor={theme.colors.textMuted}
                            autoFocus
                        />
                        <View style={styles.modalActions}>
                            <TouchableOpacity style={styles.modalCancel} onPress={() => setShowEditPageCount(false)}>
                                <Text style={styles.modalCancelText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.modalConfirm} onPress={handleUpdatePageCount}>
                                <Text style={styles.modalConfirmText}>Save</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </TouchableOpacity>
            </Modal>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FFFFFF',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 8,
        backgroundColor: 'rgba(255,255,255,0.8)',
    },
    headerActions: {
        flexDirection: 'row',
        gap: 4,
    },
    iconButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
    },
    content: {
        flex: 1,
    },

    // ── Hero Cover ──
    heroSection: {
        alignItems: 'center',
        paddingTop: 16,
        paddingBottom: 24,
    },
    coverGlow: {
        padding: 8,
        borderRadius: 12,
    },
    coverContainer: {
        width: 200,
        aspectRatio: 2 / 3,
        borderRadius: 8,
        overflow: 'hidden',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 16 },
        shadowOpacity: 0.2,
        shadowRadius: 32,
        elevation: 12,
    },
    coverImage: {
        width: '100%',
        height: '100%',
    },

    // ── Title & Author ──
    titleSection: {
        alignItems: 'center',
        paddingHorizontal: 32,
        marginBottom: 24,
    },
    title: {
        fontSize: 28,
        fontWeight: '700',
        color: theme.colors.textPrimary,
        textAlign: 'center',
        letterSpacing: -0.5,
        marginBottom: 4,
    },
    subtitle: {
        fontSize: 16,
        fontWeight: '400',
        fontStyle: 'italic',
        color: theme.colors.textSecondary,
        textAlign: 'center',
        marginBottom: 4,
    },
    author: {
        fontSize: 16,
        fontWeight: '500',
        color: theme.colors.textSecondary,
        textAlign: 'center',
    },
    ratingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 12,
        gap: 8,
    },
    stars: {
        flexDirection: 'row',
    },
    ratingText: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.textPrimary,
    },

    // ── Metadata Grid ──
    metaGrid: {
        flexDirection: 'row',
        marginHorizontal: 24,
        paddingVertical: 20,
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderColor: theme.colors.borderLight,
        marginBottom: 24,
    },
    metaItem: {
        flex: 1,
        alignItems: 'center',
    },
    metaItemBorder: {
        borderLeftWidth: 1,
        borderRightWidth: 1,
        borderColor: theme.colors.borderLight,
    },
    metaLabel: {
        fontSize: 10,
        fontWeight: '700',
        color: theme.colors.textMuted,
        letterSpacing: 2,
        marginBottom: 4,
    },
    metaValue: {
        fontSize: 15,
        fontWeight: '700',
        color: theme.colors.textPrimary,
    },

    // ── Sections ──
    section: {
        paddingHorizontal: 24,
        marginBottom: 28,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    sectionLabel: {
        fontSize: 10,
        fontWeight: '700',
        color: theme.colors.textMuted,
        letterSpacing: 2,
        marginBottom: 12,
    },
    updateLink: {
        fontSize: 13,
        fontWeight: '600',
        color: theme.colors.primary,
        marginBottom: 12,
    },

    // ── Progress ──
    progressBarBg: {
        height: 4,
        backgroundColor: theme.colors.borderLight,
        borderRadius: 2,
        overflow: 'hidden',
    },
    progressBarFill: {
        height: '100%',
        backgroundColor: theme.colors.primary,
        borderRadius: 2,
    },
    progressInfo: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        marginTop: 8,
    },
    progressText: {
        fontSize: 12,
        fontWeight: '500',
        color: theme.colors.textMuted,
    },
    warningBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginTop: 10,
        paddingVertical: 8,
        paddingHorizontal: 12,
        backgroundColor: theme.colors.warning + '15',
        borderRadius: 8,
    },
    warningText: {
        fontSize: 12,
        fontWeight: '500',
        color: theme.colors.warning,
    },

    // ── Description ──
    descriptionText: {
        fontSize: 15,
        lineHeight: 24,
        color: '#4a4a4a',
    },
    readMoreLink: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.primary,
        marginTop: 8,
    },

    // ── Subjects Chips ──
    chipContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    chip: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        backgroundColor: '#F3F4F6',
        borderRadius: 20,
    },
    chipText: {
        fontSize: 12,
        fontWeight: '500',
        color: theme.colors.textSecondary,
    },

    // ── Details ──
    detailsCard: {
        backgroundColor: '#FAFAFA',
        borderRadius: 12,
        padding: 4,
    },
    detailRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.borderLight,
    },
    detailLabel: {
        fontSize: 14,
        fontWeight: '500',
        color: theme.colors.textMuted,
    },
    detailValue: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.textPrimary,
        textAlign: 'right',
        maxWidth: '60%' as any,
    },

    // ── Footer ──
    footer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
    },
    footerGradient: {
        height: 32,
        backgroundColor: 'transparent',
    },
    footerContent: {
        flexDirection: 'row',
        gap: 12,
        paddingHorizontal: 24,
        paddingTop: 16,
        paddingBottom: 32,
        backgroundColor: '#FFFFFF',
    },
    actionButton: {
        flex: 1,
        height: 56,
        backgroundColor: theme.colors.primary,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: theme.colors.primary,
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.25,
        shadowRadius: 16,
        elevation: 8,
    },
    actionButtonCompleted: {
        backgroundColor: theme.colors.success + '15',
        shadowOpacity: 0,
        elevation: 0,
    },
    actionButtonText: {
        fontSize: 14,
        fontWeight: '700',
        color: 'white',
        letterSpacing: 1.5,
    },
    shareButton: {
        width: 56,
        height: 56,
        borderRadius: 16,
        backgroundColor: '#F3F4F6',
        justifyContent: 'center',
        alignItems: 'center',
    },

    // ── Modals ──
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.4)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    modalContent: {
        backgroundColor: 'white',
        borderRadius: 20,
        padding: 28,
        width: '100%',
        maxWidth: 360,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: theme.colors.textPrimary,
        marginBottom: 4,
    },
    modalSubtitle: {
        fontSize: 14,
        color: theme.colors.textSecondary,
        marginBottom: 20,
    },
    modalInput: {
        height: 52,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
        borderRadius: 12,
        paddingHorizontal: 16,
        fontSize: 18,
        fontWeight: '600',
        color: theme.colors.textPrimary,
        backgroundColor: '#FAFAFA',
        marginBottom: 20,
    },
    modalActions: {
        flexDirection: 'row',
        gap: 12,
    },
    modalCancel: {
        flex: 1,
        height: 48,
        borderRadius: 12,
        backgroundColor: '#F3F4F6',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalCancelText: {
        fontSize: 15,
        fontWeight: '600',
        color: theme.colors.textSecondary,
    },
    modalConfirm: {
        flex: 1,
        height: 48,
        borderRadius: 12,
        backgroundColor: theme.colors.primary,
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalConfirmText: {
        fontSize: 15,
        fontWeight: '700',
        color: 'white',
    },
});
