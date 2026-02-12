import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Switch,
    SafeAreaView,
    Modal,
    TextInput,
    Alert,
    Platform,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { theme } from '../theme';
import { useStore } from '../store/useStore';
import { AIService } from '../services/ai';

export const SettingsScreen = () => {
    const { library, loadLibrary, updateSettings } = useStore();
    const [darkMode, setDarkMode] = useState(false);

    // Modal states
    const [apiKeyModalVisible, setApiKeyModalVisible] = useState(false);
    const [modelModalVisible, setModelModalVisible] = useState(false);
    const [apiKeyInput, setApiKeyInput] = useState('');

    const modelOptions = AIService.getModelOptions();

    useEffect(() => {
        loadLibrary();
    }, []);

    const settings = library?.userSettings;
    const hasApiKey = !!settings?.apiKey;
    const currentModel = settings?.modelUrl || 'google/gemini-pro-vision';
    const currentModelName = modelOptions.find(m => m.id === currentModel)?.name || 'Custom';

    const handleSaveApiKey = async () => {
        if (!apiKeyInput.trim()) {
            Alert.alert('Error', 'Please enter an API key');
            return;
        }
        await updateSettings({ apiKey: apiKeyInput.trim() });
        setApiKeyModalVisible(false);
        setApiKeyInput('');
        Alert.alert('Success', 'API key saved');
    };

    const handleSelectModel = async (modelId: string) => {
        await updateSettings({ modelUrl: modelId });
        setModelModalVisible(false);
    };

    return (
        <SafeAreaView style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Settings</Text>
            </View>

            <ScrollView style={styles.content} showsVerticalScrollIndicator={false} contentContainerStyle={styles.contentInner}>
                {/* AI Configuration Section */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>AI CONFIGURATION</Text>
                    <View style={styles.sectionContent}>
                        {/* API Key */}
                        <TouchableOpacity style={styles.row} onPress={() => setApiKeyModalVisible(true)}>
                            <View style={styles.rowLeft}>
                                <MaterialIcons name="vpn-key" size={20} color={theme.colors.textSecondary} />
                                <Text style={styles.rowLabel}>API Key</Text>
                            </View>
                            <View style={styles.rowRight}>
                                <Text style={[styles.rowValue, hasApiKey ? { color: '#22C55E' } : { color: '#EF4444' }]}>
                                    {hasApiKey ? 'Configured' : 'Not Set'}
                                </Text>
                                <MaterialIcons name="chevron-right" size={24} color={theme.colors.textMuted} />
                            </View>
                        </TouchableOpacity>
                        <View style={styles.divider} />
                        {/* Model Selection */}
                        <TouchableOpacity style={styles.row} onPress={() => setModelModalVisible(true)}>
                            <View style={styles.rowLeft}>
                                <MaterialIcons name="psychology" size={20} color={theme.colors.textSecondary} />
                                <Text style={styles.rowLabel}>AI Model</Text>
                            </View>
                            <View style={styles.rowRight}>
                                <Text style={styles.rowValue}>{currentModelName}</Text>
                                <MaterialIcons name="chevron-right" size={24} color={theme.colors.textMuted} />
                            </View>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Library Customization Section */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>LIBRARY CUSTOMIZATION</Text>
                    <View style={styles.sectionContent}>
                        {/* Primary Color Picker */}
                        <View style={styles.row}>
                            <View style={styles.rowLeft}>
                                <MaterialIcons name="palette" size={20} color={theme.colors.textSecondary} />
                                <Text style={styles.rowLabel}>Accent Color</Text>
                            </View>
                        </View>
                        <View style={styles.colorPickerRow}>
                            {[
                                { hex: '#A67C52', name: 'Warm Brown' },
                                { hex: '#4682B4', name: 'Steel Blue' },
                                { hex: '#2E8B57', name: 'Sea Green' },
                                { hex: '#8B5CF6', name: 'Violet' },
                                { hex: '#DC143C', name: 'Crimson' },
                                { hex: '#1C1C1C', name: 'Charcoal' },
                            ].map((color) => {
                                const isActive = (settings?.primaryColor || '#A67C52') === color.hex;
                                return (
                                    <TouchableOpacity
                                        key={color.hex}
                                        style={[
                                            styles.colorSwatch,
                                            { backgroundColor: color.hex },
                                            isActive && styles.colorSwatchActive,
                                        ]}
                                        onPress={() => updateSettings({ primaryColor: color.hex })}
                                    >
                                        {isActive && (
                                            <MaterialIcons name="check" size={16} color="white" />
                                        )}
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                        <View style={styles.divider} />
                        {/* Proportional Spine Width */}
                        <View style={styles.row}>
                            <View style={[styles.rowLeft, { flex: 1 }]}>
                                <MaterialIcons name="menu-book" size={20} color={theme.colors.textSecondary} />
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.rowLabel}>Proportional Width</Text>
                                    <Text style={styles.rowHint}>
                                        Longer books appear thicker on the shelf
                                    </Text>
                                </View>
                            </View>
                            <Switch
                                value={settings?.proportionalSpines ?? false}
                                onValueChange={(val) => updateSettings({ proportionalSpines: val })}
                                trackColor={{ false: theme.colors.borderLight, true: theme.colors.primary }}
                                thumbColor="white"
                            />
                        </View>
                    </View>
                </View>

                {/* Appearance Section */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>APPEARANCE</Text>
                    <View style={styles.sectionContent}>
                        <View style={styles.row}>
                            <View style={styles.rowLeft}>
                                <MaterialIcons name="dark-mode" size={20} color={theme.colors.textSecondary} />
                                <Text style={styles.rowLabel}>Dark Mode</Text>
                            </View>
                            <Switch
                                value={darkMode}
                                onValueChange={setDarkMode}
                                trackColor={{ false: theme.colors.borderLight, true: theme.colors.primary }}
                                thumbColor="white"
                            />
                        </View>
                        <View style={styles.divider} />
                        <TouchableOpacity style={styles.row}>
                            <View style={styles.rowLeft}>
                                <MaterialIcons name="view-agenda" size={20} color={theme.colors.textSecondary} />
                                <Text style={styles.rowLabel}>Default View</Text>
                            </View>
                            <View style={styles.rowRight}>
                                <Text style={styles.rowValue}>Spine</Text>
                                <MaterialIcons name="chevron-right" size={24} color={theme.colors.textMuted} />
                            </View>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Data & Sync Section */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>DATA & SYNC</Text>
                    <View style={styles.sectionContent}>
                        <TouchableOpacity style={styles.row}>
                            <View style={styles.rowLeft}>
                                <MaterialIcons name="cloud-sync" size={20} color={theme.colors.textSecondary} />
                                <Text style={styles.rowLabel}>Cloud Backup</Text>
                            </View>
                            <View style={styles.rowRight}>
                                <Text style={styles.rowValue}>{settings?.syncProvider || 'None'}</Text>
                                <MaterialIcons name="chevron-right" size={24} color={theme.colors.textMuted} />
                            </View>
                        </TouchableOpacity>
                        <View style={styles.divider} />
                        <TouchableOpacity style={styles.row}>
                            <View style={styles.rowLeft}>
                                <MaterialIcons name="file-download" size={20} color={theme.colors.textSecondary} />
                                <Text style={styles.rowLabel}>Export Library</Text>
                            </View>
                            <MaterialIcons name="chevron-right" size={24} color={theme.colors.textMuted} />
                        </TouchableOpacity>
                    </View>
                </View>

                {/* About Section */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>ABOUT</Text>
                    <View style={styles.sectionContent}>
                        <View style={styles.row}>
                            <Text style={styles.rowLabel}>Version</Text>
                            <Text style={styles.rowValue}>1.0.0</Text>
                        </View>
                        <View style={styles.divider} />
                        <View style={styles.row}>
                            <Text style={styles.rowLabel}>Books in Library</Text>
                            <Text style={styles.rowValue}>{library?.books?.length || 0}</Text>
                        </View>
                    </View>
                </View>

                {/* Reset Section */}
                <View style={[styles.section, { marginBottom: 40 }]}>
                    <Text style={[styles.sectionTitle, { color: '#EF4444' }]}>DANGER ZONE</Text>
                    <View style={[styles.sectionContent, { borderColor: '#FEE2E2' }]}>
                        <TouchableOpacity
                            style={styles.row}
                            onPress={async () => {
                                if (Platform.OS === 'web') {
                                    const confirmed = window.confirm(
                                        'Are you sure you want to clear your entire library? This cannot be undone.'
                                    );
                                    if (confirmed) {
                                        const { resetLibrary } = useStore.getState();
                                        await resetLibrary();
                                        window.alert('Library has been cleared.');
                                    }
                                } else {
                                    Alert.alert(
                                        'Clear All Data',
                                        'Are you sure you want to clear your entire library? This cannot be undone.',
                                        [
                                            { text: 'Cancel', style: 'cancel' },
                                            {
                                                text: 'Clear Data',
                                                style: 'destructive',
                                                onPress: async () => {
                                                    const { resetLibrary } = useStore.getState();
                                                    await resetLibrary();
                                                    Alert.alert('Success', 'Library has been cleared.');
                                                }
                                            }
                                        ]
                                    );
                                }
                            }}
                        >
                            <View style={styles.rowLeft}>
                                <MaterialIcons name="delete-forever" size={20} color="#EF4444" />
                                <Text style={[styles.rowLabel, { color: '#EF4444' }]}>Clear All Data</Text>
                            </View>
                            <MaterialIcons name="chevron-right" size={24} color={theme.colors.textMuted} />
                        </TouchableOpacity>
                    </View>
                </View>
            </ScrollView>

            {/* API Key Modal */}
            <Modal
                animationType="slide"
                transparent={true}
                visible={apiKeyModalVisible}
                onRequestClose={() => setApiKeyModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>OpenRouter API Key</Text>
                        <Text style={styles.modalSubtitle}>
                            Get your key at openrouter.ai
                        </Text>
                        <TextInput
                            style={styles.input}
                            placeholder="sk-or-..."
                            value={apiKeyInput}
                            onChangeText={setApiKeyInput}
                            autoCapitalize="none"
                            autoCorrect={false}
                            secureTextEntry
                        />
                        <View style={styles.modalButtons}>
                            <TouchableOpacity
                                style={[styles.modalButton, styles.cancelButton]}
                                onPress={() => setApiKeyModalVisible(false)}
                            >
                                <Text style={styles.cancelButtonText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.modalButton, styles.saveButton]}
                                onPress={handleSaveApiKey}
                            >
                                <Text style={styles.saveButtonText}>Save</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Model Selection Modal */}
            <Modal
                animationType="slide"
                transparent={true}
                visible={modelModalVisible}
                onRequestClose={() => setModelModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Select AI Model</Text>
                        <ScrollView style={styles.modelList}>
                            {modelOptions.map((model) => (
                                <TouchableOpacity
                                    key={model.id}
                                    style={[
                                        styles.modelOption,
                                        currentModel === model.id && styles.modelOptionSelected,
                                    ]}
                                    onPress={() => handleSelectModel(model.id)}
                                >
                                    <View style={styles.modelInfo}>
                                        <Text style={styles.modelName}>{model.name}</Text>
                                        <Text style={styles.modelDesc}>{model.description}</Text>
                                    </View>
                                    {currentModel === model.id && (
                                        <MaterialIcons name="check" size={24} color={theme.colors.primary} />
                                    )}
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                        <TouchableOpacity
                            style={[styles.modalButton, styles.cancelButton, { alignSelf: 'center', marginTop: 16 }]}
                            onPress={() => setModelModalVisible(false)}
                        >
                            <Text style={styles.cancelButtonText}>Close</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F6F6F8',
    },
    header: {
        paddingHorizontal: 24,
        paddingTop: 48,
        paddingBottom: 16,
        backgroundColor: 'rgba(246,246,248,0.9)',
    },
    headerTitle: {
        fontSize: 32,
        fontWeight: '700',
        color: theme.colors.textPrimary,
        letterSpacing: -0.5,
    },
    content: {
        flex: 1,
    },
    contentInner: {
        padding: 24,
        gap: 24,
    },
    section: {},
    sectionTitle: {
        fontSize: 10,
        fontWeight: '700',
        color: theme.colors.textMuted,
        letterSpacing: 1.5,
        marginBottom: 8,
        marginLeft: 4,
    },
    sectionContent: {
        backgroundColor: 'white',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
        overflow: 'hidden',
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingVertical: 16,
    },
    rowLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    rowRight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    rowLabel: {
        fontSize: 14,
        fontWeight: '500',
        color: theme.colors.textPrimary,
    },
    rowValue: {
        fontSize: 14,
        color: theme.colors.textMuted,
    },
    divider: {
        height: 1,
        backgroundColor: theme.colors.borderLight,
        marginHorizontal: 20,
    },
    // Modal styles
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    modalContent: {
        backgroundColor: 'white',
        borderRadius: 16,
        padding: 24,
        width: '100%',
        maxHeight: '80%',
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: theme.colors.textPrimary,
        marginBottom: 8,
    },
    modalSubtitle: {
        fontSize: 14,
        color: theme.colors.textSecondary,
        marginBottom: 16,
    },
    input: {
        borderWidth: 1,
        borderColor: theme.colors.borderLight,
        borderRadius: 8,
        paddingHorizontal: 16,
        paddingVertical: 12,
        fontSize: 16,
        marginBottom: 16,
    },
    modalButtons: {
        flexDirection: 'row',
        gap: 12,
    },
    modalButton: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 8,
        alignItems: 'center',
    },
    cancelButton: {
        backgroundColor: theme.colors.borderLight,
    },
    saveButton: {
        backgroundColor: theme.colors.primary,
    },
    cancelButtonText: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.textSecondary,
    },
    saveButtonText: {
        fontSize: 14,
        fontWeight: '600',
        color: 'white',
    },
    modelList: {
        maxHeight: 300,
    },
    modelOption: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderRadius: 8,
        marginBottom: 8,
        backgroundColor: '#F8F8FA',
    },
    modelOptionSelected: {
        backgroundColor: theme.colors.primary + '15',
        borderWidth: 1,
        borderColor: theme.colors.primary,
    },
    modelInfo: {
        flex: 1,
    },
    modelName: {
        fontSize: 16,
        fontWeight: '600',
        color: theme.colors.textPrimary,
    },
    modelDesc: {
        fontSize: 12,
        color: theme.colors.textSecondary,
        marginTop: 2,
    },
    // Library Customization styles
    colorPickerRow: {
        flexDirection: 'row',
        gap: 12,
        paddingHorizontal: 20,
        paddingBottom: 16,
    },
    colorSwatch: {
        width: 36,
        height: 36,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
    },
    colorSwatchActive: {
        borderWidth: 3,
        borderColor: 'white',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
        elevation: 4,
    },
    rowHint: {
        fontSize: 11,
        color: theme.colors.textMuted,
        marginTop: 2,
    },
});
