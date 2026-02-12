import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Book } from '../types/schemas';
import { theme } from '../constants/theme';

interface SpineProps {
    book: Book;
    onPress: (book: Book) => void;
}

export const Spine: React.FC<SpineProps> = ({ book, onPress }) => {
    // Dynamic height based on page count or random if missing
    // 100 pages = 10px height ? No, let's say min 80, max 140.
    const baseHeight = 90;
    const pageFactor = book.pageCount ? Math.min(book.pageCount / 10, 50) : (Math.random() * 40);
    const height = baseHeight + pageFactor;

    // Background color
    const backgroundColor = book.spineColor || theme.colors.primary;

    // Text color logic (simplified)
    const textColor = theme.colors.text; // Assuming dark spines generally? 
    // Or we should check luminance. For now, white text on colored spine.

    return (
        <TouchableOpacity onPress={() => onPress(book)} activeOpacity={0.8}>
            <View style={[styles.container, { height, backgroundColor }]}>
                <Text style={styles.title} numberOfLines={1} ellipsizeMode="tail">
                    {book.title}
                </Text>
                <Text style={styles.author} numberOfLines={1}>
                    {book.authors[0]}
                </Text>
            </View>
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    container: {
        width: 32, // Spine width
        marginHorizontal: 2,
        borderRadius: 2,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 0.5,
        borderColor: 'rgba(255,255,255,0.1)',
        overflow: 'hidden',
        paddingVertical: 4,
    },
    title: {
        color: '#fff',
        fontSize: 10,
        fontWeight: 'bold',
        width: 120, // Wider than container to rotate
        textAlign: 'center',
        transform: [{ rotate: '90deg' }],
        position: 'absolute',
        top: '40%',
    },
    author: {
        color: 'rgba(255,255,255,0.8)',
        fontSize: 8,
        width: 120,
        textAlign: 'center',
        transform: [{ rotate: '90deg' }],
        position: 'absolute',
        bottom: 15,
    }
});
