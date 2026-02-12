// @ts-nocheck
// TypeScript type definitions for expo-file-system don't match runtime exports
import * as FileSystem from 'expo-file-system';
import { Platform } from 'react-native';
import { StateStorage } from 'zustand/middleware';

const isWeb = Platform.OS === 'web';

export const storage: StateStorage = {
    getItem: async (name: string): Promise<string | null> => {
        if (isWeb) {
            return localStorage.getItem(name);
        }
        try {
            const fileUri = FileSystem.documentDirectory + `${name}.json`;
            const fileInfo = await FileSystem.getInfoAsync(fileUri);
            if (!fileInfo.exists) {
                return null;
            }
            return await FileSystem.readAsStringAsync(fileUri);
        } catch (e) {
            console.error('Failed to read storage', e);
            return null;
        }
    },
    setItem: async (name: string, value: string): Promise<void> => {
        if (isWeb) {
            localStorage.setItem(name, value);
            return;
        }
        try {
            const fileUri = FileSystem.documentDirectory + `${name}.json`;
            await FileSystem.writeAsStringAsync(fileUri, value);
        } catch (e) {
            console.error('Failed to write storage', e);
        }
    },
    removeItem: async (name: string): Promise<void> => {
        if (isWeb) {
            localStorage.removeItem(name);
            return;
        }
        try {
            const fileUri = FileSystem.documentDirectory + `${name}.json`;
            await FileSystem.deleteAsync(fileUri, { idempotent: true });
        } catch (e) {
            console.error('Failed to delete storage', e);
        }
    },
};
