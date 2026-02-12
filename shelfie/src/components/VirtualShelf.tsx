import React from 'react';
import { StyleSheet, Text, View, ScrollView, Dimensions } from 'react-native';
import { Book } from '../types/schema';

// Design Tokens
const COLORS = {
    offBlack: '#121212',
    white: '#FFFFFF',
    textMuted: '#9CA3AF',
};

interface Props {
    books: Book[];
    onRefresh?: () => void;
}

export default function VirtualShelf({ books }: Props) {
    if (books.length === 0) {
        return (
            <View style={styles.emptyState}>
                <Text style={styles.emptyText}>Your shelf is empty.</Text>
                <Text style={styles.emptySubText}>Scan a book to get started.</Text>
            </View>
        );
    }

    return (
        <ScrollView contentContainerStyle={styles.shelfContainer}>
            <View style={styles.grid}>
                {books.map((book) => (
                    <View key={book.id} style={[styles.bookSpine, { backgroundColor: book.spineColor || COLORS.offBlack }]}>
                        <Text style={styles.spineText} numberOfLines={1} ellipsizeMode="tail">
                            {book.title}
                        </Text>
                    </View>
                ))}
            </View>
        </ScrollView>
    );
}

const { width } = Dimensions.get('window');
const SPINES_PER_ROW = 8;
const SPINE_WIDTH = (width - 40) / SPINES_PER_ROW; // 40px padding

const styles = StyleSheet.create({
    shelfContainer: {
        padding: 20,
    },
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'flex-end', // Aligns spines to the "shelf" bottom
    },
    bookSpine: {
        width: SPINE_WIDTH - 4, // Gap
        margin: 2,
        height: 120, // Vary this in real app based on page count!
        borderRadius: 4,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    spineText: {
        color: COLORS.white,
        fontSize: 10,
        fontWeight: '600',
        transform: [{ rotate: '90deg' }], // Vertical text
        width: 100, // Ensure text has space to render before rotation
        textAlign: 'center',
    },
    emptyState: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 100,
    },
    emptyText: {
        color: COLORS.white,
        fontSize: 18,
        fontWeight: '600',
    },
    emptySubText: {
        color: COLORS.textMuted,
        fontSize: 14,
        marginTop: 8,
    },
});
