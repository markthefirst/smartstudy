// app/(tabs)/quiz/select-deck.tsx
import React, { useState, useEffect, useCallback } from 'react';
import { StyleSheet, Text, View, FlatList, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { Stack, router } from 'expo-router';
import { useTheme } from '@/context/ThemeContext';
import { FIREBASE_AUTH, FIREBASE_DB } from '@/constants/firebaseConfig';
import { collection, query, where, onSnapshot } from 'firebase/firestore';

// --- TYPE DEFINITIONS ---
interface FlashcardDeck {
    id: string;
    name: string;
    cardCount: number; 
    description: string;
}

// --- MAIN COMPONENT ---
export default function DeckSelectionScreen() {
    const { colors } = useTheme();
    const user = FIREBASE_AUTH.currentUser;

    const [decks, setDecks] = useState<FlashcardDeck[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Fetch and listen for real-time deck updates
    useEffect(() => {
        if (!user) {
            setError("Authentication required.");
            setLoading(false);
            return;
        }

        const decksRef = collection(FIREBASE_DB, 'flashcardDecks');
        const q = query(
            decksRef, 
            where('userId', '==', user.uid)
        );

        // Real-time listener for decks
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const fetchedDecks: FlashcardDeck[] = snapshot.docs.map(doc => {
                const data = doc.data();
                return {
                    id: doc.id,
                    name: data.name || "Untitled Deck",
                    cardCount: data.cardCount || 0, 
                    description: data.description || "",
                };
            }).filter(deck => deck.cardCount > 0); // Only show decks with cards for quiz generation

            setDecks(fetchedDecks);
            setLoading(false);
        }, (err) => {
            console.error("Error fetching decks:", err);
            setError("Failed to load flashcard decks.");
            setLoading(false);
        });

        return () => unsubscribe();
    }, [user]);

    // Handle deck selection and navigate to the Quiz Generation screen
    const handleSelectDeck = useCallback((deck: FlashcardDeck) => {
        if (deck.cardCount === 0) {
            alert("This deck is empty. Add cards first!");
            return;
        }
        
        // Navigate to the generator screen with parameters
        // Path: /quiz/create (which is where your AI generation code lives)
        router.push({
            pathname: '/quiz/create',
            params: { setId: deck.id, setTitle: deck.name },
        });
    }, []);
    
    // --- Render Logic ---

    const renderDeckItem = ({ item }: { item: FlashcardDeck }) => (
        <TouchableOpacity 
            style={[styles.deckCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => handleSelectDeck(item)}
        >
            <MaterialIcons name="layers" size={24} color={colors.primary} />
            <View style={styles.textContainer}>
                <Text style={[styles.deckTitle, { color: colors.text }]} numberOfLines={1}>
                    {item.name}
                </Text>
                <Text style={[styles.deckCount, { color: colors.secondaryText }]}>
                    {item.cardCount} cards
                </Text>
            </View>
            <MaterialIcons name="arrow-forward-ios" size={18} color={colors.secondaryText} />
        </TouchableOpacity>
    );

    if (loading) {
        return (
            <View style={[styles.centeredContainer, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={[styles.statusText, { color: colors.secondaryText }]}>Loading eligible decks...</Text>
            </View>
        );
    }

    if (error || decks.length === 0) {
        return (
            <View style={[styles.centeredContainer, { backgroundColor: colors.background }]}>
                <MaterialIcons name="sentiment-dissatisfied" size={50} color={colors.secondaryText} />
                <Text style={[styles.statusText, { color: colors.text, marginTop: 15 }]}>
                    {error || "No decks with cards found."}
                </Text>
                <Text style={[styles.hintText, { color: colors.secondaryText }]}>
                    Please create a flashcard deck and add cards to it first.
                </Text>
                <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 20 }}>
                     <Text style={{ color: colors.primary, fontSize: 16 }}>Go Back</Text>
                </TouchableOpacity>
            </View>
        );
    }
    
    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
            <Stack.Screen 
                options={{ 
                    title: 'Select Flashcard Deck',
                    headerLeft: () => (
                        <TouchableOpacity onPress={() => router.back()} style={{ marginLeft: 10 }}>
                            <MaterialIcons name="close" size={24} color={colors.text} />
                        </TouchableOpacity>
                    ),
                    headerRight: () => null,
                }} 
            />
            <Text style={[styles.headerTitle, { color: colors.text }]}>Choose a deck to generate your quiz from.</Text>
            <FlatList
                data={decks}
                keyExtractor={item => item.id}
                renderItem={renderDeckItem}
                contentContainerStyle={styles.listContent}
            />
        </SafeAreaView>
    );
}

// --- STYLING ---
const styles = StyleSheet.create({
    safeArea: { flex: 1 },
    centeredContainer: { 
        flex: 1, 
        justifyContent: 'center', 
        alignItems: 'center', 
        paddingHorizontal: 20 
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '600',
        paddingHorizontal: 20,
        paddingVertical: 10,
    },
    listContent: {
        paddingHorizontal: 15,
        paddingBottom: 20,
    },
    statusText: {
        fontSize: 16,
        marginTop: 10,
        textAlign: 'center',
    },
    hintText: {
        fontSize: 14,
        marginTop: 10,
        textAlign: 'center',
        paddingHorizontal: 30,
    },
    deckCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 15,
        borderRadius: 12,
        borderWidth: 1,
        marginBottom: 10,
    },
    textContainer: {
        flex: 1,
        marginLeft: 15,
        marginRight: 10,
    },
    deckTitle: {
        fontSize: 16,
        fontWeight: '600',
    },
    deckCount: {
        fontSize: 13,
        marginTop: 3,
    },
});