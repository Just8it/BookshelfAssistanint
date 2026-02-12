import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { theme } from '../../theme';
import { Book } from '../../types/schema';

interface SpineCarouselProps {
    title: string;
    books: Book[];
    onBookPress: (book: Book) => void;
}

const SPINE_COLORS = [
    '#2C3E50', '#8B7355', '#556B2F', '#4A4A4A',
    '#4682B4', '#2F4F4F', '#800000', '#5F9EA0', '#5C4033'
];

export const SpineCarousel: React.FC<SpineCarouselProps> = ({ title, books, onBookPress }) => {
    return (
        <View style={styles.container}>
            <View style={styles.headerRow}>
                <Text style={styles.sectionTitle}>{title}</Text>
                <Text style={styles.liveHeat}>LIVE HEAT</Text>
            </View>

            <View style={styles.shelfContainer}>
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.scrollContent}
                >
                    {books.map((book, index) => {
                        const height = 180 + (Math.random() * 60); // Random height variation
                        const color = SPINE_COLORS[index % SPINE_COLORS.length];

                        return (
                            <TouchableOpacity
                                key={book.id}
                                activeOpacity={0.8}
                                onPress={() => onBookPress(book)}
                                style={[styles.spine, { height, backgroundColor: color }]}
                            >
                                <View style={styles.spineInnerShadow} pointerEvents="none" />
                                <View style={styles.textContainer}>
                                    <Text
                                        style={styles.spineText}
                                        numberOfLines={1}
                                        ellipsizeMode="tail"
                                    >
                                        {book.title.toUpperCase()}
                                    </Text>
                                </View>
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>
                {/* Shelf-like gradient at the bottom */}
                <LinearGradient
                    colors={['transparent', 'rgba(0,0,0,0.05)']}
                    style={styles.shelfGradient}
                />
                {/* Physical shelf line */}
                <View style={[styles.shelfLine, { backgroundColor: theme.colors.surface }]} />
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        marginBottom: 48,
    },
    headerRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        paddingHorizontal: 24,
        marginBottom: 24,
    },
    sectionTitle: {
        fontSize: 11,
        fontWeight: 'bold',
        textTransform: 'uppercase',
        letterSpacing: 2,
        color: theme.colors.textMuted,
    },
    liveHeat: {
        fontSize: 11,
        fontWeight: '600',
        textTransform: 'uppercase',
        color: theme.colors.primary,
        fontFamily: 'System', // Mono-ish if possible
    },
    shelfContainer: {
        position: 'relative',
        paddingLeft: 24,
    },
    scrollContent: {
        alignItems: 'flex-end',
        paddingRight: 24,
        paddingBottom: 24, // Space for shelf
        gap: 4,
    },
    spine: {
        width: 44,
        borderRadius: 2,
        justifyContent: 'center',
        alignItems: 'center',
        // Shadow
        shadowColor: '#000',
        shadowOffset: { width: 1, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 2,
        elevation: 3,
        overflow: 'hidden',
    },
    spineInnerShadow: {
        ...StyleSheet.absoluteFillObject,
        // Approximate the inset shadow CSS with two simple overlays if needed
        // For simplicity in RN, a light overlay on left
        borderLeftWidth: 1,
        borderLeftColor: 'rgba(255,255,255,0.15)',
        borderRightWidth: 1,
        borderRightColor: 'rgba(0,0,0,0.2)',
    },
    textContainer: {
        // Vertical text hack
        transform: [{ rotate: '90deg' }],
        width: 200, // Make it wide enough to not wrap
        alignItems: 'center',
        justifyContent: 'center',
    },
    spineText: {
        color: 'rgba(255,255,255,0.9)',
        fontSize: 10,
        fontWeight: '600',
        letterSpacing: 1.5,
        textAlign: 'center',
    },
    shelfGradient: {
        position: 'absolute',
        bottom: 6, // Above the line
        left: 0,
        right: 0,
        height: 20,
        zIndex: -1,
    },
    shelfLine: {
        position: 'absolute',
        bottom: 0,
        left: 24,
        right: 24,
        height: 6,
        borderRadius: 3,
    }
});
