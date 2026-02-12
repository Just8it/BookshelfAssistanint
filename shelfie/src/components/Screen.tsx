import React from 'react';
import { View, StyleSheet, StatusBar, SafeAreaView } from 'react-native';
import { theme } from '../constants/theme';

interface ScreenProps {
    children: React.ReactNode;
}

export const Screen: React.FC<ScreenProps> = ({ children }) => {
    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor={theme.colors.background} />
            <View style={styles.content}>
                {children}
            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    content: {
        flex: 1,
        padding: theme.spacing.m,
    },
});
