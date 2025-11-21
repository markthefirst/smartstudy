// app/(tabs)/flashcards/create.tsx
import { FIREBASE_AUTH, FIREBASE_DB } from '@/constants/firebaseConfig';
import { useTheme } from '@/context/ThemeContext';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import {
    collection,
    doc,
    Timestamp,
    writeBatch
} from 'firebase/firestore';
import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// --- Import AI Service and Type ---
import { FlashcardResult, generateFlashcards } from '@/services/geminiService';


const CreateDeckScreen = () => {
    const { colors } = useTheme();
    const navigation = useNavigation();
    const { prefilledCards, noteTitle } = useLocalSearchParams();
    const user = FIREBASE_AUTH.currentUser;

    // --- State for Deck Inputs ---
    const [name, setName] = useState(noteTitle as string || '');
    const [description, setDescription] = useState('');
    
    // --- State for AI Generation ---
    const [aiMaterial, setAiMaterial] = useState('');
    const [generatedCards, setGeneratedCards] = useState<FlashcardResult[]>([]);
    const [isGenerating, setIsGenerating] = useState(false);

    // --- State for Deck Saving ---
    const [isCreatingDeck, setIsCreatingDeck] = useState(false);

    // --- Handle Prefilled Cards from Notes ---
    useEffect(() => {
        if (prefilledCards) {
            try {
                const cards = JSON.parse(prefilledCards as string);
                if (Array.isArray(cards)) {
                    setGeneratedCards(cards);
                }
            } catch (error) {
                console.error("Error parsing prefilled cards:", error);
            }
        }
    }, [prefilledCards]);


    // --- Core Save Handler: Creates Deck AND Cards (AI) atomically ---
    const handleCreateDeck = useCallback(async () => {
        if (!user) {
            Alert.alert("Authentication Required", "Please log in to create a flashcard deck.");
            return;
        }
        if (!name.trim()) {
            Alert.alert("Validation", "Deck Name is required.");
            return;
        }

        setIsCreatingDeck(true);
        const batch = writeBatch(FIREBASE_DB);
        console.log("--- Starting Firestore Batch for Deck Creation ---");

        try {
            // 1. Create a reference for the new deck and get its ID
            const decksCollectionRef = collection(FIREBASE_DB, 'flashcardDecks');
            const newDeckDocRef = doc(decksCollectionRef);
            const newDeckId = newDeckDocRef.id;

            // 2. Set the Deck details in the batch
            batch.set(newDeckDocRef, {
                userId: user.uid,
                name: name.trim(),
                description: description.trim(),
                cardCount: generatedCards.length,
                createdAt: Timestamp.now(), 
                updatedAt: Timestamp.now(),
            });

            // 3. Add all generated cards to the batch (if any)
            if (generatedCards.length > 0) {
                const cardsCollectionRef = collection(FIREBASE_DB, `flashcardDecks/${newDeckId}/cards`);
                
                generatedCards.forEach(card => {
                    const newCardDocRef = doc(cardsCollectionRef); 
                    batch.set(newCardDocRef, {
                        front: card.front,
                        back: card.back,
                        createdAt: Timestamp.now(),
                    });
                });
            }

            // 4. Commit the batch
            await batch.commit();
            console.log(`--- Firestore Batch Committed. New Deck ID: ${newDeckId} ---`);

            Alert.alert("Success!", `Deck '${name}' created with ${generatedCards.length} cards.`);
            
            // Add a small delay to ensure Firestore has propagated the data
            await new Promise(resolve => setTimeout(resolve, 500));
            
            // Navigate to the newly created Deck's edit screen
            router.replace(`/(tabs)/flashcards/${newDeckId}/edit`); 

        } catch (error) {
            console.error("Error creating deck/cards (Batch failed):", error);
            Alert.alert("Error", "Failed to create the deck and cards. Please check your network connection and permissions.");
        } finally {
            setIsCreatingDeck(false);
            console.log("--- Finished Deck Creation Attempt ---");
        }
    }, [name, description, user, generatedCards]);


    // --- AI Generation Logic ---
    const handleAIGenerate = useCallback(async () => {
        if (!aiMaterial.trim()) {
            Alert.alert("No Material", "Please paste your notes into the text box to generate cards.");
            return;
        }
        
        setIsGenerating(true);
        
        try {
            const newCards = await generateFlashcards(aiMaterial);
            
            if (newCards && newCards.length > 0) {
                // Append the generated cards to the state
                setGeneratedCards(prev => [...prev, ...newCards]);
                setAiMaterial(''); // Clear the input after successful generation
                Alert.alert("Success!", `AI generated ${newCards.length} cards. Total cards ready: ${generatedCards.length + newCards.length}.`);
            } else {
                Alert.alert("Generation Failed", "The AI couldn't create cards from that text. Try adding more detail.");
            }
            
        } catch (error: any) {
            console.error("AI Error:", error.message);
            Alert.alert("AI Error", `Failed to generate flashcards. Please check your material and API key setup.`);
        } finally {
            setIsGenerating(false);
        }
    }, [aiMaterial, generatedCards.length]);


    // --- Header Configuration (Keep Close, Remove Save) ---
    useLayoutEffect(() => {
        navigation.setOptions({
            headerTitle: "New Flashcard Deck",
            headerRight: () => (
                isCreatingDeck || isGenerating ? (
                    <ActivityIndicator size="small" color={colors.primary} style={{ marginRight: 15 }} />
                ) : null
            ),
            headerLeft: () => (
                <TouchableOpacity onPress={() => router.back()} style={{ marginLeft: 10 }} disabled={isCreatingDeck || isGenerating}>
                    <MaterialIcons name="close" size={24} color={colors.text} />
                </TouchableOpacity>
            ),
        });
    }, [colors, navigation, isCreatingDeck, isGenerating]);


    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
            <ScrollView contentContainerStyle={styles.container}>
                
                {/* 1. Deck Details */}
                <Text style={[styles.sectionHeader, { color: colors.text }]}>Deck Details</Text>
                <Text style={[styles.label, { color: colors.text }]}>Deck Name *</Text>
                <TextInput
                    style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card }]}
                    placeholder="e.g., Organic Chemistry Basicss"
                    placeholderTextColor={colors.secondaryText}
                    value={name}
                    onChangeText={setName}
                    maxLength={100}
                    editable={!isCreatingDeck && !isGenerating}
                />

                <Text style={[styles.label, { color: colors.text, marginTop: 20 }]}>Description (Optional)</Text>
                <TextInput
                    style={[styles.input, styles.textArea, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card }]}
                    placeholder="Brief summary of the deck's contents"
                    placeholderTextColor={colors.secondaryText}
                    value={description}
                    onChangeText={setDescription}
                    multiline
                    maxLength={500}
                    editable={!isCreatingDeck && !isGenerating}
                />

                {/* --- 2. AI Generation Section --- */}
                <Text style={[styles.sectionHeader, { color: colors.text, marginTop: 30 }]}>🧠 Generate Cards with AI</Text>
                
                {/* Current Card Count Preview */}
                <Text style={[styles.previewText, { color: colors.primary }]}>
                    Cards ready to be saved: {generatedCards.length}
                </Text>

                <TextInput
                    style={[styles.input, styles.textArea, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card, height: 120 }]}
                    value={aiMaterial}
                    onChangeText={setAiMaterial}
                    placeholder="Paste your notes/text here to auto-create Q&A pairs. (e.g., Photosynthesis is the process...)"
                    placeholderTextColor={colors.secondaryText}
                    multiline
                    editable={!isGenerating && !isCreatingDeck}
                />

                <TouchableOpacity 
                    style={[styles.aiButton, { 
                        backgroundColor: isGenerating || !aiMaterial.trim() ? colors.secondaryText : colors.primary 
                    }]}
                    onPress={handleAIGenerate}
                    disabled={isGenerating || isCreatingDeck || !aiMaterial.trim()}
                >
                    {isGenerating ? (
                        <ActivityIndicator size="small" color="#fff" />
                    ) : (
                        <>
                            <MaterialIcons name="auto-fix-high" size={24} color="#fff" />
                            <Text style={styles.aiButtonText}>Generate & Add to Staging</Text>
                        </>
                    )}
                </TouchableOpacity>

                {/* --- Reset AI Cards --- */}
                 {generatedCards.length > 0 && (
                    <TouchableOpacity 
                        style={[styles.resetButton, { borderColor: colors.danger }]}
                        onPress={() => setGeneratedCards([])}
                        disabled={isCreatingDeck || isGenerating}
                    >
                        <Text style={[styles.resetButtonText, { color: colors.danger }]}>Clear Staged Cards</Text>
                    </TouchableOpacity>
                )}

                {/* --- 3. Final Create Button (Now with Loading Indicator) --- */}
                <View style={[styles.createButtonContainer, { borderTopColor: colors.border }]}>
                    <TouchableOpacity 
                        style={[styles.createButton, { 
                            // Disable if currently saving OR deck name is missing
                            backgroundColor: isCreatingDeck || !name.trim() ? colors.secondaryText : colors.success,
                        }]}
                        onPress={handleCreateDeck}
                        disabled={isCreatingDeck || !name.trim()}
                    >
                        {isCreatingDeck ? (
                            <ActivityIndicator size="large" color="#fff" />
                        ) : (
                            <Text style={styles.createButtonText}>
                                Create Deck ({generatedCards.length} Cards)
                            </Text>
                        )}
                    </TouchableOpacity>
                </View>

            </ScrollView>
        </SafeAreaView>
    );
};

export default CreateDeckScreen;

// --- STYLING ---

const styles = StyleSheet.create({
    safeArea: { flex: 1 },
    container: { padding: 20 },
    sectionHeader: { 
        fontSize: 18, 
        fontWeight: '700', 
        marginBottom: 10,
        paddingBottom: 5,
        borderBottomWidth: 1,
        borderBottomColor: '#ccc',
    },
    label: {
        fontSize: 16,
        fontWeight: 'bold',
        marginBottom: 8,
    },
    input: {
        borderWidth: 1,
        borderRadius: 8,
        padding: 12,
        fontSize: 16,
    },
    textArea: {
        height: 120,
        textAlignVertical: 'top',
        marginBottom: 20,
    },
    previewText: {
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 10,
        textAlign: 'center',
    },
    // AI Generate Button
    aiButton: {
        flexDirection: 'row',
        padding: 15,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 5,
    },
    aiButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold',
        marginLeft: 10,
    },
    // Reset Button
    resetButton: {
        marginTop: 10,
        padding: 10,
        borderWidth: 1,
        borderRadius: 8,
        alignItems: 'center',
    },
    resetButtonText: {
        fontSize: 14,
        fontWeight: '600',
    },
    // Final Create Button
    createButtonContainer: {
        marginTop: 40,
        paddingTop: 20,
        borderTopWidth: 1,
    },
    createButton: {
        padding: 18,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        shadowOpacity: 0.1,
        shadowRadius: 5,
        elevation: 3,
    },
    createButtonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '700',
    },
});