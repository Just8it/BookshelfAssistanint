import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, FlatList, SafeAreaView, Alert } from 'react-native';
import { Book } from '../types/schema';
import { LocalDB } from '../services/local-db';

const COLORS = {
    voidBlack: '#000000',
    offBlack: '#121212',
    royalBlue: '#135BEC',
    white: '#FFFFFF',
    textMuted: '#9CA3AF',
    separatorGray: '#27272A',
};

interface Props {
    navigation: any;
    route: {
        params: {
            books: Omit<Book, 'id' | 'dateAdded'>[];
        };
    };
}

export default function StagingScreen({ navigation, route }: Props) {
    const [books, setBooks] = useState(route.params.books || []);
    const [isSaving, setIsSaving] = useState(false);

    const handleRemove = (index: number) => {
        setBooks(books.filter((_, i) => i !== index));
    };

    const handleSaveAll = async () => {
        if (books.length === 0) {
            Alert.alert('No Books', 'Add some books before saving.');
            return;
        }

        try {
            setIsSaving(true);

            // Save all books to the JSON DB
            for (const book of books) {
                await LocalDB.addBook(book);
            }

            Alert.alert('Success', `${books.length} book(s) added to your library!`, [
                { text: 'OK', onPress: () => navigation.navigate('Home') }
            ]);
        } catch (error) {
            console.error('Save error:', error);
            Alert.alert('Error', 'Failed to save books. Please try again.');
        } finally {
            setIsSaving(false);
        }
    };

    const renderBook = ({ item, index }: { item: Omit<Book, 'id' | 'dateAdded'>; index: number }) => (
        <View style={styles.bookCard}>
            <View style={[styles.spineIndicator, { backgroundColor: item.spineColor || COLORS.offBlack }]} />

            <View style={styles.bookInfo}>
                <Text style={styles.bookTitle} numberOfLines={1}>{item.title}</Text>
                <Text style={styles.bookAuthors} numberOfLines={1}>
                    {item.authors.join(', ')}
                </Text>
                {item.pageCount && (
                    <Text style={styles.bookMeta}>{item.pageCount} pages</Text>
                )}
            </View>

            <TouchableOpacity
                style={styles.removeButton}
                onPress={() => handleRemove(index)}
            >
                <Text style={styles.removeText}>✕</Text>
            </TouchableOpacity>
        </View>
    );

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <Text style={styles.backButton}>← Back</Text>
                </TouchableOpacity>
                <Text style={styles.title}>Review Books</Text>
                <Text style={styles.subtitle}>{books.length} detected</Text>
            </View>

            <FlatList
                data={books}
                keyExtractor={(_, index) => index.toString()}
                renderItem={renderBook}
                contentContainerStyle={styles.list}
                ListEmptyComponent={
                    <View style={styles.emptyState}>
                        <Text style={styles.emptyText}>No books detected.</Text>
                        <Text style={styles.emptySubText}>Try scanning again.</Text>
                    </View>
                }
            />

            {books.length > 0 && (
                <View style={styles.footer}>
                    <TouchableOpacity
                        style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
                        onPress={handleSaveAll}
                        disabled={isSaving}
                    >
                        <Text style={styles.saveButtonText}>
                            {isSaving ? 'Saving...' : `Save ${books.length} Book(s)`}
                        </Text>
                    </TouchableOpacity>
                </View>
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.voidBlack,
    },
    header: {
        padding: 20,
        marginTop: 40,
    },
    backButton: {
        color: COLORS.royalBlue,
        fontSize: 16,
        marginBottom: 16,
    },
    title: {
        fontSize: 28,
        fontWeight: '700',
        color: COLORS.white,
        letterSpacing: -0.5,
    },
    subtitle: {
        fontSize: 14,
        color: COLORS.textMuted,
        marginTop: 4,
    },
    list: {
        padding: 20,
        paddingTop: 0,
    },
    bookCard: {
        flexDirection: 'row',
        backgroundColor: COLORS.offBlack,
        borderRadius: 8,
        padding: 16,
        marginBottom: 12,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: COLORS.separatorGray,
    },
    spineIndicator: {
        width: 8,
        height: 60,
        borderRadius: 4,
        marginRight: 16,
    },
    bookInfo: {
        flex: 1,
    },
    bookTitle: {
        color: COLORS.white,
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 4,
    },
    bookAuthors: {
        color: COLORS.textMuted,
        fontSize: 14,
        marginBottom: 4,
    },
    bookMeta: {
        color: COLORS.textMuted,
        fontSize: 12,
    },
    removeButton: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: 12,
    },
    removeText: {
        color: COLORS.white,
        fontSize: 18,
        fontWeight: '300',
    },
    footer: {
        padding: 20,
        paddingBottom: 40,
        borderTopWidth: 1,
        borderTopColor: COLORS.separatorGray,
    },
    saveButton: {
        backgroundColor: COLORS.royalBlue,
        paddingVertical: 16,
        borderRadius: 8,
        alignItems: 'center',
    },
    saveButtonDisabled: {
        opacity: 0.5,
    },
    saveButtonText: {
        color: COLORS.white,
        fontSize: 16,
        fontWeight: '600',
    },
    emptyState: {
        alignItems: 'center',
        marginTop: 60,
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
