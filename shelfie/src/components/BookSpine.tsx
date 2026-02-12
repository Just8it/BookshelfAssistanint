import React, { useState, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, Platform, Modal, TouchableOpacity, Image } from 'react-native';
import { theme } from '../theme';
import { Book } from '../types/schema';
import { useStore } from '../store/useStore';

// ── Proportional spine width constants ──
const SPINE_WIDTH_DEFAULT = 44;
const SPINE_WIDTH_MIN = 32;  // Thin books — still hoverable
const SPINE_WIDTH_MAX = 56;  // Thick books — not clunky
const PAGE_COUNT_MIN = 100;  // Books ≤100 pages get min width
const PAGE_COUNT_MAX = 800;  // Books ≥800 pages get max width

/** Calculate spine width based on page count (exported for HomeScreen layout) */
export const getSpineWidth = (pageCount: number | undefined, proportional: boolean): number => {
    if (!proportional) return SPINE_WIDTH_DEFAULT;
    const pages = pageCount || 300;
    const clamped = Math.max(PAGE_COUNT_MIN, Math.min(PAGE_COUNT_MAX, pages));
    const ratio = (clamped - PAGE_COUNT_MIN) / (PAGE_COUNT_MAX - PAGE_COUNT_MIN);
    return Math.round(SPINE_WIDTH_MIN + ratio * (SPINE_WIDTH_MAX - SPINE_WIDTH_MIN));
};

interface BookSpineProps {
    book: Book;
    onPress?: () => void;
}

/**
 * BookSpine component - Warm minimalist spine with inner shadow & texture
 * 
 * Web: Hover to expand — cover pops out with info card
 * Mobile: Tap spine to open modal with full book details
 */
export const BookSpine: React.FC<BookSpineProps> = ({ book, onPress }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const settings = useStore(s => s.library?.userSettings);

    const spineColor = book.spineColor || theme.colors.primary;

    // Calculate height: use physical height (mm) if available, otherwise heuristic from page count
    const spineHeight = book.height
        ? Math.min(300, Math.max(160, book.height * 1.2))
        : Math.min(256, Math.max(160, (book.pageCount || 300) / 1.8));
    const proportional = settings?.proportionalSpines ?? false;
    const spineWidth = getSpineWidth(book.pageCount, proportional);
    const expandedWidth = 140;
    const coverHeight = spineHeight;

    // Truncate title for spine display
    const truncateTitle = (title: string, maxLen: number = 18) => {
        if (title.length <= maxLen) return title;
        return title.substring(0, maxLen - 2) + '..';
    };

    // Calculate contrasting text color
    const getContrastColor = (hexColor: string) => {
        try {
            const hex = hexColor.replace('#', '');
            const r = parseInt(hex.substr(0, 2), 16);
            const g = parseInt(hex.substr(2, 2), 16);
            const b = parseInt(hex.substr(4, 2), 16);
            const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            return luminance > 0.5 ? '#1a1a1a' : '#f0ece6';
        } catch {
            return '#f0ece6';
        }
    };

    const textColor = getContrastColor(spineColor);

    const spineRef = useRef<any>(null);
    const [expandDirection, setExpandDirection] = useState<'right' | 'left'>('right');

    const handleMouseEnter = () => {
        if (spineRef.current && Platform.OS === 'web') {
            const rect = (spineRef.current as any).getBoundingClientRect();
            const spaceOnRight = window.innerWidth - rect.right;
            if (spaceOnRight < expandedWidth + 20) {
                setExpandDirection('left');
            } else {
                setExpandDirection('right');
            }
        }
        setIsExpanded(true);
    };

    if (Platform.OS === 'web') {
        return (
            <div
                ref={spineRef}
                style={{
                    width: spineWidth,
                    height: spineHeight,
                    position: 'relative',
                    zIndex: isExpanded ? 100 : 1,
                    alignSelf: 'flex-end',
                    transition: 'z-index 0s linear 0.1s',
                }}
                onMouseEnter={handleMouseEnter}
                onMouseLeave={() => setIsExpanded(false)}
            >
                {/* SPINE — warm minimalist with inner shadow & texture */}
                <div
                    style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: spineWidth,
                        height: spineHeight,
                        backgroundColor: spineColor,
                        borderRadius: '2px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        // Inner shadow for 3D depth (matches Stitch reference)
                        boxShadow: `
                            inset 2px 0 4px rgba(255,255,255,0.1),
                            inset -2px 0 6px rgba(0,0,0,0.2),
                            1px 2px 4px rgba(0,0,0,0.12)
                        `,
                        // Subtle linen texture overlay
                        backgroundImage: `url("data:image/svg+xml,%3Csvg width='4' height='4' viewBox='0 0 4 4' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 3h1v1H1V3zm2-2h1v1H3V1z' fill='%23000000' fill-opacity='0.03' fill-rule='evenodd'/%3E%3C/svg%3E")`,
                        transition: 'transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1)',
                        transform: isExpanded ? 'translateY(-8px)' : 'translateY(0)',
                    }}
                    onClick={onPress}
                >
                    <div
                        style={{
                            writingMode: 'vertical-rl',
                            textOrientation: 'mixed',
                            transform: 'rotate(180deg)',
                            color: textColor,
                            fontSize: 10,
                            fontWeight: 500,
                            letterSpacing: 1.5,
                            textTransform: 'uppercase',
                            padding: '12px 0',
                            width: '100%',
                            height: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            overflow: 'hidden',
                            textShadow: '0 1px 2px rgba(0,0,0,0.3)',
                            fontFamily: "'DM Mono', 'SF Mono', monospace",
                        }}
                    >
                        <span style={{
                            display: 'block',
                            maxHeight: spineHeight - 24,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            textAlign: 'center',
                        }}>
                            {truncateTitle(book.title.toUpperCase())}
                        </span>
                    </div>
                </div>

                {/* EXPANDED VIEW — pop-out card */}
                <div
                    style={{
                        position: 'absolute',
                        bottom: 10,
                        left: expandDirection === 'right' ? -10 : 'auto',
                        right: expandDirection === 'left' ? -10 : 'auto',
                        width: expandedWidth,
                        opacity: isExpanded ? 1 : 0,
                        transform: isExpanded ? 'scale(1) translateY(0)' : 'scale(0.95) translateY(-10px)',
                        transformOrigin: expandDirection === 'right' ? 'bottom left' : 'bottom right',
                        transition: 'opacity 0.2s cubic-bezier(0.2, 0.8, 0.2, 1), transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1)',
                        pointerEvents: isExpanded ? 'auto' : 'none',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        zIndex: 110,
                    }}
                >
                    {/* Cover Image */}
                    <div
                        style={{
                            maxHeight: coverHeight + 20,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            flexShrink: 0,
                            width: '100%',
                            position: 'relative',
                        }}
                        onClick={onPress}
                    >
                        {book.coverUrl ? (
                            <img
                                src={book.coverUrl}
                                alt={book.title}
                                style={{
                                    height: 'auto',
                                    maxHeight: coverHeight + 20,
                                    width: '100%',
                                    maxWidth: expandedWidth,
                                    objectFit: 'contain',
                                    borderRadius: '4px 8px 8px 4px',
                                    boxShadow: '4px 8px 20px rgba(166, 124, 82, 0.25), 0 2px 4px rgba(0,0,0,0.15)',
                                }}
                            />
                        ) : (
                            <div
                                style={{
                                    height: spineHeight,
                                    width: 100,
                                    background: `linear-gradient(to right, rgba(0,0,0,0.08), rgba(0,0,0,0) 20%), ${spineColor}`,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    padding: 10,
                                    borderRadius: '4px 8px 8px 4px',
                                    boxShadow: '4px 8px 20px rgba(166, 124, 82, 0.25)',
                                }}
                            >
                                <span style={{
                                    color: textColor,
                                    fontSize: 11,
                                    textAlign: 'center',
                                    fontWeight: 600,
                                    textShadow: '0 1px 2px rgba(0,0,0,0.2)',
                                }}>
                                    {book.title}
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Info Panel */}
                    <div
                        style={{
                            width: '100%',
                            marginTop: 8,
                            padding: 12,
                            backgroundColor: theme.colors.backgroundLight,
                            borderRadius: 8,
                            boxShadow: '0 4px 20px -2px rgba(166, 124, 82, 0.1)',
                            border: `1px solid ${theme.colors.borderLight}`,
                            textAlign: 'left',
                        }}
                    >
                        {/* Title */}
                        <div
                            style={{
                                fontSize: 12,
                                fontWeight: 700,
                                color: theme.colors.textPrimary,
                                marginBottom: 4,
                                lineHeight: 1.3,
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden',
                            }}
                        >
                            {book.title}
                        </div>

                        {/* Author */}
                        <div
                            style={{
                                fontSize: 10,
                                color: theme.colors.textMuted,
                                marginBottom: 8,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                            }}
                        >
                            {book.authors?.join(', ') || 'Unknown'}
                        </div>

                        {/* Stats Row */}
                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                fontSize: 9,
                                color: theme.colors.textMuted,
                                borderTop: `1px solid ${theme.colors.borderLight}`,
                                paddingTop: 6,
                                fontFamily: "'DM Mono', monospace",
                                letterSpacing: 0.5,
                            }}
                        >
                            {book.pageCount && <span>{book.pageCount} pgs</span>}
                            {book.firstPublishYear && <span>{book.firstPublishYear}</span>}
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // ========== MOBILE: Tap to open modal ==========
    return (
        <>
            <Pressable onPress={() => setShowModal(true)}>
                <View style={[styles.spine, { height: spineHeight, backgroundColor: spineColor }]}>
                    <Text
                        style={[styles.spineText, { color: textColor }]}
                        numberOfLines={1}
                    >
                        {truncateTitle(book.title.toUpperCase())}
                    </Text>
                </View>
            </Pressable>

            {/* Mobile Modal */}
            <Modal
                visible={showModal}
                transparent
                animationType="slide"
                onRequestClose={() => setShowModal(false)}
            >
                <Pressable
                    style={styles.modalOverlay}
                    onPress={() => setShowModal(false)}
                >
                    <Pressable style={styles.modalContent} onPress={() => { }}>
                        {/* Cover */}
                        {book.coverUrl ? (
                            <Image
                                source={{ uri: book.coverUrl }}
                                style={styles.modalCover}
                                resizeMode="cover"
                            />
                        ) : (
                            <View style={[styles.modalCover, { backgroundColor: spineColor, justifyContent: 'center', alignItems: 'center' }]}>
                                <Text style={{ color: textColor, fontSize: 16, fontWeight: '600', textAlign: 'center', padding: 16 }}>
                                    {book.title}
                                </Text>
                            </View>
                        )}

                        {/* Info */}
                        <View style={styles.modalInfo}>
                            <Text style={styles.modalTitle}>{book.title}</Text>
                            <Text style={styles.modalAuthor}>{book.authors?.join(', ') || 'Unknown Author'}</Text>

                            <View style={styles.modalStats}>
                                {book.pageCount && (
                                    <Text style={styles.modalStat}>{book.pageCount} pages</Text>
                                )}
                                {book.firstPublishYear && (
                                    <Text style={styles.modalStat}>Published {book.firstPublishYear}</Text>
                                )}
                            </View>

                            {/* Action buttons */}
                            <View style={styles.modalActions}>
                                <TouchableOpacity
                                    style={styles.modalButton}
                                    onPress={() => {
                                        setShowModal(false);
                                        onPress?.();
                                    }}
                                >
                                    <Text style={styles.modalButtonText}>View Details</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[styles.modalButton, styles.modalButtonSecondary]}
                                    onPress={() => setShowModal(false)}
                                >
                                    <Text style={[styles.modalButtonText, styles.modalButtonTextSecondary]}>Close</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </Pressable>
                </Pressable>
            </Modal>
        </>
    );
};

const styles = StyleSheet.create({
    spine: {
        width: 44,
        borderRadius: 2,
        justifyContent: 'center',
        alignItems: 'center',
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 1, height: 2 },
                shadowOpacity: 0.15,
                shadowRadius: 4,
            },
            android: {
                elevation: 3,
            },
            web: {
                boxShadow: 'inset 2px 0 4px rgba(255,255,255,0.1), inset -2px 0 6px rgba(0,0,0,0.2), 1px 2px 4px rgba(0,0,0,0.12)',
            }
        }),
    },
    spineText: {
        transform: [{ rotate: '90deg' }],
        width: 150,
        fontSize: 10,
        fontWeight: '500',
        textAlign: 'center',
        letterSpacing: 1.5,
        textTransform: 'uppercase',
    },

    // Mobile Modal styles
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.4)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: theme.colors.backgroundLight,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        paddingBottom: 40,
        maxHeight: '80%',
    },
    modalCover: {
        width: '100%',
        height: 280,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
    },
    modalInfo: {
        padding: 24,
    },
    modalTitle: {
        fontSize: 22,
        fontWeight: '700',
        color: theme.colors.textPrimary,
        marginBottom: 4,
    },
    modalAuthor: {
        fontSize: 16,
        color: theme.colors.textMuted,
        marginBottom: 16,
    },
    modalStats: {
        flexDirection: 'row',
        gap: 20,
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: theme.colors.borderLight,
        marginBottom: 24,
    },
    modalStat: {
        fontSize: 14,
        color: theme.colors.textMuted,
    },
    modalActions: {
        flexDirection: 'row',
        gap: 12,
    },
    modalButton: {
        flex: 1,
        backgroundColor: theme.colors.primary,
        paddingVertical: 14,
        borderRadius: 12,
        alignItems: 'center',
    },
    modalButtonSecondary: {
        backgroundColor: theme.colors.surface,
    },
    modalButtonText: {
        color: 'white',
        fontSize: 16,
        fontWeight: '600',
    },
    modalButtonTextSecondary: {
        color: theme.colors.textPrimary,
    },
});
