import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { theme } from '../../theme';

interface GenreCardProps {
    title: string;
    count: string;
    icon: keyof typeof MaterialIcons.glyphMap;
    onPress: () => void;
}

const GenreCard: React.FC<GenreCardProps> = ({ title, count, icon, onPress }) => (
    <TouchableOpacity
        style={styles.card}
        onPress={onPress}
        activeOpacity={0.7}
    >
        <View style={styles.iconContainer}>
            <MaterialIcons name={icon} size={24} color={theme.colors.primary} />
        </View>
        <View>
            <Text style={styles.cardTitle}>{title}</Text>
            <Text style={styles.cardCount}>{count} BOOKS</Text>
        </View>
    </TouchableOpacity>
);

export const GenreGrid: React.FC = () => {
    // These could eventually come from API or Config
    const genres = [
        { title: 'Philosophy', count: '420', icon: 'history-edu' },
        { title: 'Sci-Fi', count: '1.2k', icon: 'auto-awesome' },
        { title: 'Biographies', count: '850', icon: 'menu-book' },
        { title: 'Design', count: '315', icon: 'palette' },
    ];

    return (
        <View style={styles.section}>
            <View style={styles.headerRow}>
                <Text style={styles.sectionTitle}>EXPLORE GENRES</Text>
            </View>

            <View style={styles.grid}>
                {genres.map((g, i) => (
                    <GenreCard
                        key={i}
                        title={g.title}
                        count={g.count}
                        icon={g.icon as any}
                        onPress={() => console.log(`Selected ${g.title}`)}
                    />
                ))}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    section: {
        paddingHorizontal: 24,
        marginBottom: 48,
    },
    headerRow: {
        marginBottom: 24,
    },
    sectionTitle: {
        fontSize: 11,
        fontWeight: 'bold',
        textTransform: 'uppercase',
        letterSpacing: 2,
        color: theme.colors.textMuted,
    },
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 16,
    },
    card: {
        width: '47%', // 2 columns with gap
        backgroundColor: theme.colors.surface,
        borderRadius: 16,
        padding: 24,
        gap: 16,
    },
    iconContainer: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(166, 124, 82, 0.1)', // Primary with opacity
        justifyContent: 'center',
        alignItems: 'center',
    },
    cardTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: theme.colors.textPrimary,
        marginBottom: 4,
        fontFamily: 'System', // Serif
    },
    cardCount: {
        fontSize: 10,
        fontWeight: '600',
        color: theme.colors.textMuted,
        letterSpacing: 1,
    }
});
