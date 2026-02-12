import React, { useState, useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, SafeAreaView, Alert } from 'react-native';
import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';
import * as ImageManipulator from 'expo-image-manipulator';
import { AIService } from '../services/ai';

const COLORS = {
    voidBlack: '#000000',
    offBlack: '#121212',
    royalBlue: '#135BEC',
    white: '#FFFFFF',
    textMuted: '#9CA3AF',
};

interface Props {
    navigation: any;
    apiKey: string;
}

export default function CameraScreen({ navigation, apiKey }: Props) {
    const [permission, requestPermission] = useCameraPermissions();
    const [facing, setFacing] = useState<CameraType>('back');
    const [isProcessing, setIsProcessing] = useState(false);
    const cameraRef = useRef<CameraView>(null);

    if (!permission) {
        return <View style={styles.container} />;
    }

    if (!permission.granted) {
        return (
            <View style={styles.container}>
                <Text style={styles.permissionText}>We need camera access to scan books</Text>
                <TouchableOpacity style={styles.permissionButton} onPress={requestPermission}>
                    <Text style={styles.buttonText}>Grant Permission</Text>
                </TouchableOpacity>
            </View>
        );
    }

    const handleCapture = async () => {
        if (!cameraRef.current || isProcessing) return;

        try {
            setIsProcessing(true);

            // Capture photo
            const photo = await cameraRef.current.takePictureAsync({
                quality: 0.7,
                base64: false,
            });

            if (!photo) {
                Alert.alert('Error', 'Failed to capture photo');
                return;
            }

            // Resize to reduce token cost
            const resized = await ImageManipulator.manipulateAsync(
                photo.uri,
                [{ resize: { width: 1024 } }],
                { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true }
            );

            if (!resized.base64) {
                Alert.alert('Error', 'Failed to process image');
                return;
            }

            // Analyze with AI
            const detectedBooks = await AIService.analyzeShelfie(resized.base64, apiKey);

            // Navigate to staging screen
            navigation.navigate('Staging', { books: detectedBooks });

        } catch (error) {
            console.error('Capture error:', error);
            Alert.alert('Error', 'Failed to analyze image. Please try again.');
        } finally {
            setIsProcessing(false);
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <CameraView style={styles.camera} facing={facing} ref={cameraRef}>
                {/* Top Bar */}
                <View style={styles.topBar}>
                    <TouchableOpacity onPress={() => navigation.goBack()} style={styles.closeButton}>
                        <Text style={styles.closeText}>✕</Text>
                    </TouchableOpacity>
                </View>

                {/* Scanning Reticle */}
                <View style={styles.reticleContainer}>
                    <View style={styles.reticle} />
                </View>

                {/* Bottom Controls */}
                <View style={styles.bottomControls}>
                    <Text style={styles.hintText}>Align book spine or shelf</Text>

                    <TouchableOpacity
                        style={[styles.shutterButton, isProcessing && styles.shutterDisabled]}
                        onPress={handleCapture}
                        disabled={isProcessing}
                    >
                        <View style={styles.shutterInner} />
                    </TouchableOpacity>

                    {isProcessing && (
                        <Text style={styles.processingText}>Analyzing...</Text>
                    )}
                </View>
            </CameraView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.voidBlack,
        justifyContent: 'center',
        alignItems: 'center',
    },
    camera: {
        flex: 1,
        width: '100%',
    },
    topBar: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        padding: 20,
        marginTop: 40,
    },
    closeButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    closeText: {
        color: COLORS.white,
        fontSize: 24,
        fontWeight: '300',
    },
    reticleContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    reticle: {
        width: 280,
        height: 200,
        borderWidth: 2,
        borderColor: COLORS.white,
        borderRadius: 8,
        opacity: 0.6,
    },
    bottomControls: {
        padding: 30,
        alignItems: 'center',
        backgroundColor: 'rgba(18, 18, 18, 0.8)',
        paddingBottom: 50,
    },
    hintText: {
        color: COLORS.textMuted,
        fontSize: 14,
        marginBottom: 20,
    },
    shutterButton: {
        width: 72,
        height: 72,
        borderRadius: 36,
        backgroundColor: COLORS.royalBlue,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 4,
        borderColor: COLORS.white,
    },
    shutterInner: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: COLORS.white,
    },
    shutterDisabled: {
        opacity: 0.5,
    },
    processingText: {
        color: COLORS.white,
        marginTop: 16,
        fontSize: 14,
    },
    permissionText: {
        color: COLORS.white,
        fontSize: 16,
        textAlign: 'center',
        marginBottom: 20,
        paddingHorizontal: 40,
    },
    permissionButton: {
        backgroundColor: COLORS.royalBlue,
        paddingHorizontal: 24,
        paddingVertical: 12,
        borderRadius: 8,
    },
    buttonText: {
        color: COLORS.white,
        fontSize: 16,
        fontWeight: '600',
    },
});
