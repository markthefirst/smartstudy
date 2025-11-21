import { FIREBASE_DB } from '@/constants/firebaseConfig';
import { useTheme } from '@/context/ThemeContext';
import { generateFlashcards } from '@/services/geminiService';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import {
    addDoc,
    collection,
    deleteDoc,
    doc, getDoc,
    onSnapshot,
    query,
    Timestamp,
    updateDoc,
    writeBatch
} from 'firebase/firestore';
import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// --- TYPE DEFINITIONS ---
type CardItem = {
    id: string;
    // Database fields:
    front: string; // Question
    back: string; // Answer
};

// Card Management Item Component (FIXED RENDERING)
const CardManagementItem = ({ 
    card, 
    index, 
    colors, 
    onDelete 
}: { 
    card: CardItem, 
    index: number, 
    colors: any, 
    onDelete: (cardId: string) => void 
}) => (
    <View style={[styles.cardItem, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.cardContent}>
            <Text style={[styles.cardIndex, { color: colors.secondaryText }]}>Card {index + 1}</Text>
            
            {/* FIX: Clearly prefix Q for Question (front) */}
            <Text style={[styles.cardFrontText, { color: colors.text }]} numberOfLines={2}>
                Q: {card.front}
            </Text>
            
            {/* FIX: Clearly prefix A for Answer (back) and use primary color for better visibility */}
            <Text style={[styles.cardBackText, { color: colors.primary }]} numberOfLines={2}>
                A: {card.back}
            </Text>
        </View>
        
        {/* Delete Button */}
        <TouchableOpacity 
            style={styles.deleteButton} 
            onPress={() => onDelete(card.id)}
        >
            <MaterialIcons name="delete-forever" size={24} color={colors.danger} />
        </TouchableOpacity>
    </View>
);


// --- MAIN SCREEN COMPONENT ---

const DeckEditScreen = () => {
    const { colors } = useTheme();
    const navigation = useNavigation();
    const { id } = useLocalSearchParams(); 
    const deckId = typeof id === 'string' ? id : null;

    // --- State ---
    const [deckName, setDeckName] = useState('');
    const [deckDescription, setDeckDescription] = useState('');
    const [initialName, setInitialName] = useState(''); 
    const [cards, setCards] = useState<CardItem[]>([]);
    const [newCardFront, setNewCardFront] = useState('');
    const [newCardBack, setNewCardBack] = useState('');
    const [aiMaterial, setAiMaterial] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [loading, setLoading] = useState(true);
    const [isSavingDeck, setIsSavingDeck] = useState(false);
    const [isAddingCard, setIsAddingCard] = useState(false);
    const [initialLoadError, setInitialLoadError] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    // --- Firestore References ---
    const deckDocRef = deckId ? doc(FIREBASE_DB, 'flashcardDecks', deckId) : null;
    const cardsCollectionRef = deckId ? collection(FIREBASE_DB, `flashcardDecks/${deckId}/cards`) : null;


    // --- 1. Fetch Deck Details & Cards ---
    useEffect(() => {
        if (!deckId || !deckDocRef || !cardsCollectionRef) {
            setInitialLoadError("Invalid Deck ID.");
            setLoading(false);
            return;
        }

        // Fetch Deck Details (One-time)
        const fetchDeckDetails = async () => {
            try {
                const docSnap = await getDoc(deckDocRef);
                if (docSnap.exists()) {
                    const data = docSnap.data();
                    setDeckName(data.name || '');
                    setInitialName(data.name || '');
                    setDeckDescription(data.description || '');
                } else {
                    setError("Flashcard Deck not found."); 
                }
            } catch (err) {
                console.error("Error fetching deck details:", err);
                setInitialLoadError("Failed to load deck details.");
            }
        };
        fetchDeckDetails();

        // Real-time listener for Cards
        const cardsQuery = query(cardsCollectionRef); 
        const unsubscribe = onSnapshot(cardsQuery, (snapshot) => {
            try {
                const fetchedCards: CardItem[] = snapshot.docs.map(doc => {
                    const data = doc.data();
                    return {
                        id: doc.id,
                        front: data.front || '',
                        back: data.back || '',
                    };
                });
                setCards(fetchedCards);
            } catch (err) {
                console.error("Error processing card snapshot:", err);
            } finally {
                setLoading(false);
            }
        }, (dbError) => {
            console.error("Firebase Card Snapshot Error:", dbError);
            Alert.alert("Error", "Failed to connect to real-time card updates.");
            setLoading(false);
        });

        return () => unsubscribe(); // Clean up card listener
    }, [deckId]);


    // --- 2. Study Session Navigation ---
    const handleStartStudy = () => {
        if (cards.length === 0) {
            Alert.alert(
                "Cannot Start Study", 
                "Add cards to this deck before you can start studying.",
                [{ text: "OK" }]
            );
            return;
        }
        // Navigate to the study session screen
        router.push(`/(tabs)/flashcards/${deckId}/study`);
    };

    // --- 3. Deck Update/Save Logic (Header Button) ---
    const handleSaveDeckDetails = useCallback(async () => {
        if (!deckDocRef) return;
        if (!deckName.trim()) {
            Alert.alert("Validation", "Deck Name is required.");
            return;
        }

        setIsSavingDeck(true);
        try {
            await updateDoc(deckDocRef, {
                name: deckName.trim(),
                description: deckDescription.trim(),
                updatedAt: Timestamp.now(), 
            });

            setInitialName(deckName.trim()); // Update initial state to reflect saved name
            Alert.alert("Success", "Deck details updated.");
        } catch (error) {
            console.error("Error updating deck details:", error);
            Alert.alert("Error", "Failed to save deck details.");
        } finally {
            setIsSavingDeck(false);
        }
    }, [deckDocRef, deckName, deckDescription]);
    
    // --- 4. Card Management Logic (Manual Add & Delete are unchanged) ---
    const handleAddCard = async () => {
        if (!cardsCollectionRef || !newCardFront.trim() || !newCardBack.trim()) {
            Alert.alert("Required", "Both Front and Back text are required for a new card.");
            return;
        }

        setIsAddingCard(true);
        try {
            const newCard = {
                front: newCardFront.trim(),
                back: newCardBack.trim(),
                createdAt: Timestamp.now(), 
            };
            
            await addDoc(cardsCollectionRef, newCard);
            
            // Success: clear the input fields
            setNewCardFront('');
            setNewCardBack('');
            
        } catch (error) {
            console.error("Error adding card:", error);
            Alert.alert("Error", "Failed to add new card.");
        } finally {
            setIsAddingCard(false);
        }
    };
    
    const handleDeleteCard = (cardId: string) => {
        if (!cardsCollectionRef) return;

        Alert.alert(
            "Confirm Delete",
            "Are you sure you want to delete this card permanently?",
            [
                { text: "Cancel", style: "cancel" },
                { 
                    text: "Delete", 
                    style: "destructive", 
                    onPress: async () => {
                        try {
                            const cardDocRef = doc(cardsCollectionRef, cardId);
                            await deleteDoc(cardDocRef);
                        } catch (error) {
                            console.error("Error deleting card:", error);
                            Alert.alert("Error", "Failed to delete card.");
                        }
                    }
                }
            ]
        );
    };

    // --- 4. AI Generation Handler (FIXED LOGIC) ---
    const handleAIGenerate = async () => {
        if (!cardsCollectionRef) return;

        if (!aiMaterial.trim()) {
            Alert.alert("No Material", "Please paste your notes into the text box to generate cards.");
            return;
        }
        
        setIsGenerating(true);
        
        try {
            // FIX: generateFlashcards returns the array directly (FlashcardResult[])
            const generatedCards = await generateFlashcards(aiMaterial);
            
            if (generatedCards && generatedCards.length > 0) {
                // --- Use Batch Write to Save AI Cards Immediately ---
                const batch = writeBatch(FIREBASE_DB);

                generatedCards.forEach((card) => { 
                    const newCardDocRef = doc(cardsCollectionRef);
                    batch.set(newCardDocRef, {
                        // Use 'front' and 'back' keys as guaranteed by the service's schema
                        front: card.front || '', 
                        back: card.back || '',
                        createdAt: Timestamp.now(),
                    });
                });

                await batch.commit();

                setAiMaterial(''); // Clear the input
                Alert.alert("Success!", `Added ${generatedCards.length} new cards to your deck from AI.`);
                
            } else {
                Alert.alert("Generation Failed", "The AI couldn't find any terms to generate from that text, or the material was too short.");
            }
            
        } catch (error: any) {
            console.error("AI Error:", error.message);
            Alert.alert("AI Error", `Failed to generate flashcards: ${error.message}`);
        } finally {
            setIsGenerating(false);
        }
    };
    

    // --- Header Configuration ---
    useLayoutEffect(() => {
        const hasChanges = initialName !== deckName.trim();

        navigation.setOptions({
            headerTitle: `Edit: ${initialName || 'Deck'}`,
            headerRight: () => (
                <TouchableOpacity 
                    onPress={handleSaveDeckDetails}
                    disabled={isSavingDeck || loading || !deckName.trim() || !hasChanges}
                    style={{ marginRight: 15 }}
                >
                    {isSavingDeck ? (
                        <ActivityIndicator size="small" color={colors.primary} />
                    ) : (
                        <MaterialIcons 
                            name="save" 
                            size={26} 
                            color={!deckName.trim() || !hasChanges ? colors.secondaryText : colors.primary} 
                        />
                    )}
                </TouchableOpacity>
            ),
        });
    }, [colors, navigation, deckName, initialName, loading, isSavingDeck, handleSaveDeckDetails]);


    // --- Render Logic ---

    if (loading) {
        return (
            <SafeAreaView style={[styles.centeredContainer, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.primary} />
            </SafeAreaView>
        );
    }

    if (initialLoadError || error) {
        return (
            <SafeAreaView style={[styles.centeredContainer, { backgroundColor: colors.background }]}>
                <Text style={{ color: colors.danger, fontSize: 16, textAlign: 'center' }}>
                    Error: {initialLoadError || error}
                </Text>
                <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 20 }}>
                     <Text style={{ color: colors.primary, fontSize: 16 }}>Go Back</Text>
                </TouchableOpacity>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
            <ScrollView contentContainerStyle={styles.container}>
                
                {/* 1. Edit Deck Details */}
                <Text style={[styles.sectionHeader, { color: colors.text }]}>Deck Details</Text>
                <Text style={[styles.label, { color: colors.text }]}>Name *</Text>
                <TextInput
                    style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card }]}
                    value={deckName}
                    onChangeText={setDeckName}
                    placeholder="Deck Name"
                    placeholderTextColor={colors.secondaryText}
                    maxLength={100}
                    multiline={false}
                />
                <Text style={[styles.label, { color: colors.text, marginTop: 15 }]}>Description</Text>
                <TextInput
                    style={[styles.input, styles.textArea, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card }]}
                    value={deckDescription}
                    onChangeText={setDeckDescription}
                    placeholder="Brief summary of the deck"
                    placeholderTextColor={colors.secondaryText}
                    multiline
                    maxLength={500}
                />

                {/* --- 2. AI Generation Section --- */}
                <Text style={[styles.sectionHeader, { color: colors.text, marginTop: 30 }]}>🧠 Generate with AI</Text>
                <Text style={[styles.label, { color: colors.secondaryText, fontWeight: 'normal', marginBottom: 5 }]}>
                    Paste your notes/text below to **auto-create flashcards**.
                </Text>
                <TextInput
                    style={[styles.input, styles.textArea, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card, height: 120 }]}
                    value={aiMaterial}
                    onChangeText={setAiMaterial}
                    placeholder="e.g., Paste notes on 'Photosynthesis' or a chapter summary."
                    placeholderTextColor={colors.secondaryText}
                    multiline
                    editable={!isGenerating && !loading}
                />
                <TouchableOpacity 
                    style={[styles.addButton, { 
                        backgroundColor: isGenerating || !aiMaterial.trim() ? colors.secondaryText : colors.primary 
                    }]}
                    onPress={handleAIGenerate}
                    disabled={isGenerating || loading || !aiMaterial.trim()}
                >
                    {isGenerating ? (
                        <ActivityIndicator size="small" color="#fff" />
                    ) : (
                        <>
                            <MaterialIcons name="auto-fix-high" size={24} color="#fff" />
                            <Text style={styles.addButtonText}>Generate Cards</Text>
                        </>
                    )}
                </TouchableOpacity>
                
                {/* --- Divider --- */}
                <View style={[styles.divider, { borderColor: colors.border }]} />

                {/* 3. Add New Card Form (Manual) */}
                <Text style={[styles.sectionHeader, { color: colors.text, marginTop: 10 }]}>➕ Add Manually</Text>
                
                <Text style={[styles.label, { color: colors.text }]}>Front of Card (Question)</Text>
                <TextInput
                    style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card }]}
                    value={newCardFront}
                    onChangeText={setNewCardFront}
                    placeholder="e.g., What is the capital of France?"
                    placeholderTextColor={colors.secondaryText}
                    editable={!isAddingCard}
                />

                <Text style={[styles.label, { color: colors.text, marginTop: 15 }]}>Back of Card (Answer)</Text>
                <TextInput
                    style={[styles.input, styles.textArea, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card }]}
                    value={newCardBack}
                    onChangeText={setNewCardBack}
                    placeholder="e.g., Paris"
                    placeholderTextColor={colors.secondaryText}
                    multiline
                    editable={!isAddingCard}
                />
                
                <TouchableOpacity 
                    style={[styles.addButton, { 
                        backgroundColor: isAddingCard || !newCardFront.trim() || !newCardBack.trim() ? colors.secondaryText : colors.secondary,
                        flexDirection: 'column', 
                        paddingVertical: 10,
                    }]}
                    onPress={handleAddCard}
                    disabled={isAddingCard || !newCardFront.trim() || !newCardBack.trim()}
                >
                    {isAddingCard ? (
                        <ActivityIndicator size="small" color="#fff" />
                    ) : (
                        <Text style={[styles.addButtonText, { marginLeft: 0 }]}>Add Card</Text>
                    )}
                </TouchableOpacity>

                {/* 4. Card List Management */}
                <Text style={[styles.sectionHeader, { color: colors.text, marginTop: 30 }]}>
                    📜 Current Cards ({cards.length})
                </Text>

                {cards.length === 0 ? (
                    <Text style={[styles.emptyCardsText, { color: colors.secondaryText }]}>
                        No cards yet! Add manually or use the AI generator above.
                    </Text>
                ) : (
                    <>
                        <FlatList
                            data={cards}
                            keyExtractor={item => item.id}
                            renderItem={({ item, index }) => (
                                <CardManagementItem 
                                    card={item} 
                                    index={index} 
                                    colors={colors} 
                                    onDelete={handleDeleteCard} 
                                />
                            )}
                            scrollEnabled={false} 
                            contentContainerStyle={styles.cardList}
                        />
                        
                        {/* Study Button */}
                        <TouchableOpacity 
                            style={[styles.studyButton, { backgroundColor: colors.primary }]}
                            onPress={handleStartStudy}
                        >
                            <MaterialIcons name="school" size={24} color="#fff" />
                            <Text style={styles.studyButtonText}>Start Study Session</Text>
                        </TouchableOpacity>
                    </>
                )}
                
                <View style={{ height: 50 }} /> {/* Bottom Spacer */}
            </ScrollView>
        </SafeAreaView>
    );
};

export default DeckEditScreen;

// --- STYLING (Unchanged) ---

const styles = StyleSheet.create({
    safeArea: { flex: 1 },
    centeredContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    container: { padding: 20 },
    
    sectionHeader: { 
        fontSize: 20, 
        fontWeight: 'bold', 
        marginBottom: 10,
        borderBottomWidth: 1,
        paddingBottom: 5,
        borderBottomColor: '#ccc',
    },
    label: { fontSize: 14, fontWeight: '600', marginBottom: 5 },
    
    // Inputs
    input: {
        borderWidth: 1,
        borderRadius: 8,
        padding: 12,
        fontSize: 16,
    },
    textArea: {
        height: 80,
        textAlignVertical: 'top',
    },
    
    // Add Button (General styles for both AI and Manual Add)
    addButton: {
        flexDirection: 'row',
        padding: 15,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 20,
    },
    addButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold',
        marginLeft: 10,
    },
    divider: {
        height: 1,
        marginTop: 30,
        marginBottom: 10,
        backgroundColor: '#ccc',
    },

    // Card List
    cardList: { marginTop: 10 },
    emptyCardsText: {
        fontSize: 16,
        fontStyle: 'italic',
        textAlign: 'center',
        paddingVertical: 20,
    },
    cardItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 15,
        borderRadius: 10,
        marginBottom: 8,
        borderWidth: StyleSheet.hairlineWidth,
        shadowOpacity: 0.05,
        shadowRadius: 2,
        shadowOffset: { width: 0, height: 1 },
        elevation: 1,
    },
    cardContent: {
        flex: 1,
        marginRight: 10,
    },
    cardIndex: { 
        fontSize: 12, 
        fontWeight: 'bold', 
        opacity: 0.7 
    },
    cardFrontText: { // Updated in the component logic
        fontSize: 16, 
        fontWeight: '600', 
        marginTop: 3 
    },
    cardBackText: { // Updated in the component logic
        fontSize: 14, 
        fontStyle: 'italic',
        opacity: 0.9 
    },
    deleteButton: {
        padding: 5,
    },
    // Study Button
    studyButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 15,
        borderRadius: 12,
        marginTop: 20,
        shadowOpacity: 0.1,
        shadowRadius: 5,
        elevation: 3,
    },
    studyButtonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
        marginLeft: 10,
    },
});