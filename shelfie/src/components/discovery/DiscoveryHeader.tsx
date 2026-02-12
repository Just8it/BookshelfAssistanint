import React from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { theme } from '../../theme';

interface DiscoveryHeaderProps {
    onSearchPress: () => void;
}

export const DiscoveryHeader: React.FC<DiscoveryHeaderProps> = ({ onSearchPress }) => {
    return (
        <View style={styles.container}>
            <Text style={styles.title}>Discover</Text>

            <View style={styles.actions}>
                <TouchableOpacity
                    style={styles.iconButton}
                    onPress={onSearchPress}
                >
                    <MaterialIcons name="search" size={28} color={theme.colors.textMuted} />
                </TouchableOpacity>

                <View style={styles.profileContainer}>
                    <Image
                        source={{ uri: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDjEtWVn_9a5ol9Bb7wRHNfbYJpfbMJGsAdY2-urwkCUuztEJgSXNsGFt-8PBgvTZc5VzwccUfkERvlDDNMyhHc71f5GPA0YdsQgV6-S7oIDhtiRcNUlk0OetP1ZNCamK7HpcFSbra0fprFGblQq_sOwtUxstr3JkADJcRYIjg49PsRPjbkHgJ96bEtPxSdMCnlp26IZAZTDW2SUxKfNFFbIGBgyjdttMp4rjydcq5Vm_l-JobZa4eUkqcXufu5Xs2yu_rNgdcLoW1D' }}
                        style={styles.profileImage}
                    />
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 24,
        paddingVertical: 16,
        backgroundColor: 'rgba(250, 249, 246, 0.9)', // background-light with opacity
        // Backdrop blur is platform specific, kept simple for now
    },
    title: {
        fontSize: 32,
        fontWeight: '700', // Serif-like weight
        color: theme.colors.textPrimary,
        fontFamily: 'System', // Ideally use a Serif font if available
        letterSpacing: -0.5,
    },
    actions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    iconButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
        // hover effect not applicable in RN directly, handled by TouchableOpacity opacity
    },
    profileContainer: {
        width: 40,
        height: 40,
        borderRadius: 20,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: theme.colors.surface,
    },
    profileImage: {
        width: '100%',
        height: '100%',
    }
});
