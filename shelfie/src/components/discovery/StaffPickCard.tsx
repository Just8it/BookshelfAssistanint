import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { theme } from '../../theme';
import { Book } from '../../types/schema';

// Mock data structure if a full Book object isn't available, but we prefer Book
interface StaffPickCardProps {
    book?: Book;
    onPress: () => void;
}

export const StaffPickCard: React.FC<StaffPickCardProps> = ({ book, onPress }) => {
    // Fallback/Placeholder data if no book provided (or loading)
    if (!book) return null;

    return (
        <View style={styles.section}>
            <View style={styles.headerRow}>
                <Text style={styles.sectionTitle}>STAFF PICKS</Text>
                <TouchableOpacity>
                    <Text style={styles.viewAll}>VIEW ALL</Text>
                </TouchableOpacity>
            </View>

            <TouchableOpacity
                activeOpacity={0.9}
                onPress={onPress}
                style={styles.card}
            >
                <View style={styles.coverContainer}>
                    <Image
                        source={{ uri: book.coverUrl }}
                        style={styles.cover}
                        resizeMode="cover"
                    />
                </View>

                <View style={styles.content}>
                    <Text style={styles.title} numberOfLines={2}>{book.title}</Text>
                    <Text style={styles.description} numberOfLines={3}>
                        {book.description || "No description available for this book. It's probably a great read though!"}
                    </Text>

                    <View style={styles.metaRow}>
                        <Text style={styles.author}>{book.authors[0]}</Text>
                        <Text style={styles.readTime}>
                            {book.pageCount ? `${Math.round(book.pageCount / 30)} MIN READ` : 'UNKNOWN LENGTH'}
                        </Text>
                    </View>
                </View>
            </TouchableOpacity>
        </View>
    );
};

const styles = StyleSheet.create({
    section: {
        paddingHorizontal: 24,
        marginBottom: 48,
    },
    headerRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        marginBottom: 24,
    },
    sectionTitle: {
        fontSize: 11,
        fontWeight: 'bold',
        textTransform: 'uppercase',
        letterSpacing: 2,
        color: theme.colors.textMuted,
    },
    viewAll: {
        fontSize: 11,
        fontWeight: '600',
        textTransform: 'uppercase',
        color: theme.colors.primary,
    },
    card: {
        backgroundColor: theme.colors.surface, // Surface light
        borderRadius: 16,
        padding: 24,
        flexDirection: 'column', // Mobile first: stack them
        gap: 24,
        // Shadow
        shadowColor: '#A67C52',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 20,
        elevation: 4,
    },
    coverContainer: {
        width: '100%',
        aspectRatio: 2 / 3,
        borderRadius: 2,
        overflow: 'hidden',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.2,
        shadowRadius: 12,
        elevation: 6,
        alignSelf: 'center',
    },
    cover: {
        width: '100%',
        height: '100%',
    },
    content: {
        justifyContent: 'center',
        gap: 12,
    },
    title: {
        fontSize: 24,
        fontWeight: '700', // Serif
        color: theme.colors.textPrimary,
        lineHeight: 28,
    },
    description: {
        fontSize: 14,
        color: theme.colors.textMuted,
        lineHeight: 22,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        marginTop: 8,
    },
    author: {
        fontSize: 11,
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 1.5,
        color: theme.colors.primary,
    },
    readTime: {
        fontSize: 11,
        textTransform: 'uppercase',
        color: theme.colors.textMuted,
    }
});
