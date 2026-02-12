import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { theme } from '../theme';
import { useStore } from '../store/useStore';
import { Book } from '../types/schema';

const STATS = {
    booksRead: 0,
    pagesRead: 0,
    currentStreak: 0,
    weekDays: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
    streakDays: [false, false, false, false, false, false, false],
    monthlyBooks: [] as { month: string, count: number }[],
    genres: [] as { name: string, percent: number }[],
};

export const StatsScreen = () => {
    const { library } = useStore();
    const [period, setPeriod] = useState<'year' | 'all' | 'month'>('year');
    const [stats, setStats] = useState(STATS);

    useEffect(() => {
        if (!library?.books) return;

        const books = library.books;
        const now = new Date();
        const currentYear = now.getFullYear();
        const currentMonth = now.getMonth();

        // 1. Books Read & Pages Read
        let booksRead = 0;
        let pagesRead = 0;
        books.forEach((book: Book) => {
            if (book.status === 'read') {
                booksRead++;
                pagesRead += (book.pageCount || book.number_of_pages || 0);
            } else if (book.status === 'reading') {
                pagesRead += (book.currentPage || 0);
            }
        });

        // 2. Monthly Books (Added)
        const monthlyCounts: { [key: number]: number } = {};
        for (let i = 0; i < 6; i++) monthlyCounts[i] = 0; // Initialize last 6 months

        books.forEach((book: Book) => {
            const date = new Date(book.dateAdded);
            if (date.getFullYear() === currentYear) {
                // Simplified: Group by month index
                // Note: Ideally allow scrolling or full year, but sticking to 6 bars for UI
                const diff = currentMonth - date.getMonth();
                if (diff >= 0 && diff < 6) {
                    monthlyCounts[5 - diff] = (monthlyCounts[5 - diff] || 0) + 1;
                }
            }
        });

        const monthlyBooks = Object.keys(monthlyCounts).map(idx => {
            const monthIdx = (currentMonth - (5 - parseInt(idx)) + 12) % 12;
            const monthName = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'][monthIdx];
            return { month: monthName, count: monthlyCounts[parseInt(idx)] };
        });


        // 3. Top Genres
        const genreCounts: { [key: string]: number } = {};
        books.forEach((book: Book) => {
            book.subjects?.forEach((subject: string) => {
                // Normalize: remove generic terms if needed, or just count
                // Simple normalization:
                const s = subject.trim();
                genreCounts[s] = (genreCounts[s] || 0) + 1;
            });
        });

        const sortedGenres = Object.entries(genreCounts)
            .sort(([, a], [, b]) => b - a)
            .slice(0, 3)
            .map(([name, count]) => ({
                name,
                percent: Math.round((count / Math.max(1, books.length)) * 100) // Percent of total books? Or total tags?
            }));

        // 4. Streak (Mocked for now or simplistic)
        // We don't have daily read tracking. 
        // Logic: if added recently? No. 
        // Let's just use 0 or hide it. 
        // For now, keeping mock structure but 0.
        const streak = 0;

        setStats({
            booksRead,
            pagesRead,
            currentStreak: streak,
            weekDays: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
            streakDays: [false, false, false, false, false, false, false],
            monthlyBooks,
            genres: sortedGenres.length > 0 ? sortedGenres : [{ name: 'No Data', percent: 0 }]
        });

    }, [library, period]);

    const maxBooks = Math.max(...(stats.monthlyBooks?.map(m => m.count) || [0]), 1);

    return (
        <SafeAreaView style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <View style={styles.headerTop}>
                    <Text style={styles.headerTitle}>Stats</Text>
                    {/* Settings Icon - Navigate to Settings Tab */}
                    {/* Actually, Settings is a tab. Maybe remove this if redundant? */}
                </View>

                {/* Period Selector - Functional for UI state only right now */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.periodSelector}>
                    <TouchableOpacity
                        style={[styles.periodBtn, period === 'year' && styles.activePeriodBtn]}
                        onPress={() => setPeriod('year')}
                    >
                        <Text style={[styles.periodText, period === 'year' && styles.activePeriodText]}>THIS YEAR</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.periodBtn, period === 'all' && styles.activePeriodBtn]}
                        onPress={() => setPeriod('all')}
                    >
                        <Text style={[styles.periodText, period === 'all' && styles.activePeriodText]}>ALL TIME</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.periodBtn, period === 'month' && styles.activePeriodBtn]}
                        onPress={() => setPeriod('month')}
                    >
                        <Text style={[styles.periodText, period === 'month' && styles.activePeriodText]}>THIS MONTH</Text>
                    </TouchableOpacity>
                </ScrollView>
            </View>

            <ScrollView style={styles.content} showsVerticalScrollIndicator={false} contentContainerStyle={styles.contentInner}>
                {/* Big Numbers */}
                <View style={styles.bigNumbers}>
                    <View style={styles.statCard}>
                        <Text style={styles.statLabel}>BOOKS READ</Text>
                        <Text style={[styles.statValue, { color: theme.colors.primary }]}>{stats.booksRead}</Text>
                    </View>
                    <View style={styles.statCard}>
                        <Text style={styles.statLabel}>PAGES READ</Text>
                        <Text style={styles.statValue}>{stats.pagesRead.toLocaleString()}</Text>
                    </View>
                </View>

                {/* Reading Streak - Hidden for now as we don't track daily usage */}
                {/* 
                <View style={styles.card}>
                    <View style={styles.cardHeader}>
                        <Text style={styles.cardLabel}>CURRENT STREAK</Text>
                         // ... 
                    </View>
                </View> 
                */}

                {/* Monthly Chart */}
                <View style={styles.card}>
                    <Text style={styles.cardLabel}>NEW BOOKS BY MONTH</Text>
                    <View style={styles.chart}>
                        {stats.monthlyBooks.map((m, i) => (
                            <View key={i} style={styles.barContainer}>
                                <View
                                    style={[
                                        styles.bar,
                                        {
                                            height: (m.count / maxBooks) * 80,
                                            backgroundColor: m.count === maxBooks && m.count > 0 ? theme.colors.primary : theme.colors.primary + '33',
                                        },
                                    ]}
                                />
                                <Text style={styles.barLabel}>{m.month}</Text>
                            </View>
                        ))}
                    </View>
                </View>

                {/* Genre Breakdown */}
                <View style={styles.card}>
                    <Text style={styles.cardLabel}>TOP GENRES</Text>
                    <View style={styles.genreList}>
                        {stats.genres.map((g, i) => (
                            <View key={i} style={styles.genreItem}>
                                <View style={styles.genreHeader}>
                                    <Text style={styles.genreName}>{g.name}</Text>
                                    <Text style={styles.genrePercent}>{g.percent}%</Text>
                                </View>
                                <View style={styles.genreBarBg}>
                                    <View
                                        style={[
                                            styles.genreBarFill,
                                            {
                                                width: `${g.percent}%`,
                                                backgroundColor: i === 0 ? theme.colors.primary : theme.colors.primary + (i === 1 ? '99' : '66'),
                                            },
                                        ]}
                                    />
                                </View>
                            </View>
                        ))}
                    </View>
                </View>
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
        paddingHorizontal: 24,
        paddingTop: 16,
        backgroundColor: 'rgba(255,255,255,0.9)',
    },
    headerTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 24,
    },
    headerTitle: {
        fontSize: 32,
        fontWeight: '700',
        color: theme.colors.textPrimary,
        letterSpacing: -0.5,
    },
    iconButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
    },
    periodSelector: {
        flexDirection: 'row',
        marginBottom: 16,
    },
    periodBtn: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 8,
        marginRight: 8,
    },
    activePeriodBtn: {
        backgroundColor: theme.colors.textPrimary,
    },
    periodText: {
        fontSize: 12,
        fontWeight: '700',
        color: theme.colors.textMuted,
        letterSpacing: 1.5,
    },
    activePeriodText: {
        color: 'white',
    },
    content: {
        flex: 1,
    },
    contentInner: {
        padding: 24,
        gap: 16,
    },
    bigNumbers: {
        flexDirection: 'row',
        gap: 16,
    },
    statCard: {
        flex: 1,
        padding: 20,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
        backgroundColor: theme.colors.backgroundLight,
    },
    statLabel: {
        fontSize: 10,
        fontWeight: '700',
        color: theme.colors.textMuted,
        letterSpacing: 1.5,
        marginBottom: 8,
    },
    statValue: {
        fontSize: 36,
        fontWeight: '700',
        color: theme.colors.textPrimary,
        letterSpacing: -1,
    },
    card: {
        padding: 20,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
        backgroundColor: theme.colors.backgroundLight,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    cardLabel: {
        fontSize: 10,
        fontWeight: '700',
        color: theme.colors.textMuted,
        letterSpacing: 1.5,
        marginBottom: 16,
    },
    streakBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    streakText: {
        fontSize: 12,
        fontWeight: '700',
        color: theme.colors.primary,
    },
    weekRow: {
        flexDirection: 'row',
        gap: 4,
    },
    dayBox: {
        flex: 1,
        height: 32,
        borderRadius: 4,
        justifyContent: 'center',
        alignItems: 'center',
    },
    activeDay: {
        backgroundColor: theme.colors.primary,
    },
    inactiveDay: {
        backgroundColor: theme.colors.surface,
    },
    dayText: {
        fontSize: 10,
        fontWeight: '600',
        color: theme.colors.textMuted,
    },
    activeDayText: {
        color: 'white',
    },
    chart: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        height: 100,
    },
    barContainer: {
        flex: 1,
        alignItems: 'center',
        gap: 4,
    },
    bar: {
        width: '80%',
        borderTopLeftRadius: 4,
        borderTopRightRadius: 4,
    },
    barLabel: {
        fontSize: 9,
        fontWeight: '700',
        color: theme.colors.textMuted,
    },
    genreList: {
        gap: 12,
    },
    genreItem: {},
    genreHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 4,
    },
    genreName: {
        fontSize: 14,
        fontWeight: '500',
        color: theme.colors.textPrimary,
    },
    genrePercent: {
        fontSize: 12,
        color: theme.colors.textMuted,
    },
    genreBarBg: {
        height: 6,
        backgroundColor: theme.colors.surface,
        borderRadius: 3,
        overflow: 'hidden',
    },
    genreBarFill: {
        height: '100%',
        borderRadius: 3,
    },
});
