// id/index.tsx
import React, { useState, useEffect, useLayoutEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, ActivityIndicator, Alert, FlatList, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useTheme } from '@/context/ThemeContext';
import { FIREBASE_DB } from '@/constants/firebaseConfig';
import { doc, getDoc, collection, query, onSnapshot } from 'firebase/firestore';

// Get screen width for responsive sizing
const { width } = Dimensions.get('window');

// --- TYPE DEFINITIONS ---
type FlashcardDeck = {
    id: string;
    name: string;
    description: string;
};

type CardItem = {
    id: string;
    front: string;
    back: string;
};

// --- COMPONENTS ---

// Simple Card Preview Component
const CardPreviewItem = ({ card, index, colors }: { card: CardItem, index: number, colors: any }) => (
    <View style={[styles.cardPreview, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.cardPreviewTextContainer}>
            <Text style={[styles.cardIndex, { color: colors.secondaryText }]}>Card {index + 1}</Text>
            <Text style={[styles.cardFrontText, { color: colors.text }]} numberOfLines={1}>
                {card.front}
            </Text>
        </View>
        <MaterialIcons name="chevron-right" size={24} color={colors.secondaryText} />
    </View>
);


// --- MAIN SCREEN COMPONENT ---

const DeckDetailScreen = () => {
    const { colors } = useTheme();
    const navigation = useNavigation();
    const { id } = useLocalSearchParams(); // Deck ID

    const deckId = typeof id === 'string' ? id : null;

    const [deck, setDeck] = useState<FlashcardDeck | null>(null);
    const [cards, setCards] = useState<CardItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // --- Data Fetching: Deck Details & Cards ---
    useEffect(() => {
        if (!deckId) {
            setError("Invalid Deck ID.");
            setLoading(false);
            return;
        }

        const deckDocRef = doc(FIREBASE_DB, 'flashcardDecks', deckId);
        const cardsCollectionRef = collection(FIREBASE_DB, `flashcardDecks/${deckId}/cards`);

        // 1. Fetch Deck Details (One-time fetch)
        const fetchDeckDetails = async () => {
            try {
                const docSnap = await getDoc(deckDocRef);
                if (docSnap.exists()) {
                    const data = docSnap.data();
                    setDeck({
                        id: docSnap.id,
                        name: data.name || 'Untitled Deck',
                        description: data.description || '',
                    });
                } else {
                    setError("Flashcard Deck not found.");
                }
            } catch (err) {
                console.error("Error fetching deck:", err);
                setError("Failed to load deck details.");
            }
        };

        fetchDeckDetails();

        // 2. Cards Real-time listener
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
                setLoading(false); // Set loading to false once cards are fetched
            } catch (err) {
                console.error("Error processing card snapshot:", err);
                setLoading(false);
            }
        }, (dbError) => {
            console.error("Firebase Card Snapshot Error:", dbError);
            Alert.alert("Error", "Failed to connect to real-time card updates.");
            setLoading(false);
        });

        return () => unsubscribe(); // Clean up listener
    }, [deckId]);

    // --- Header Configuration (Edit Button) ---
    useLayoutEffect(() => {
        navigation.setOptions({
            headerTitle: deck?.name || 'Deck Details',
            headerRight: () => (
                <TouchableOpacity 
                    // Navigate to the edit screen in the same folder: /flashcards/[id]/edit
                    onPress={() => router.push(`/flashcards/${deckId}/edit` as any)} 
                    disabled={!deckId}
                    style={{ marginRight: 15 }}
                >
                    <MaterialIcons 
                        name="edit" 
                        size={26} 
                        color={deckId ? colors.primary : colors.secondaryText} 
                    />
                </TouchableOpacity>
            ),
        });
    }, [colors, navigation, deckId, deck?.name]);
    
    // --- Study Action ---
    const handleStartStudy = () => {
        if (cards.length === 0) {
            Alert.alert(
                "Cannot Start Study", 
                "Add cards to this deck before you can start studying.",
                [{ text: "OK" }]
            );
            return;
        }
        // Navigate to the study session screen in the same folder: /flashcards/[id]/study
        router.push(`/flashcards/${deckId}/study` as any);
    };


    // --- Render Logic ---

    if (loading) {
        return (
            <SafeAreaView style={[styles.centeredContainer, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.primary} />
            </SafeAreaView>
        );
    }

    if (error) {
        return (
            <SafeAreaView style={[styles.centeredContainer, { backgroundColor: colors.background }]}>
                <Text style={{ color: colors.danger, fontSize: 16, textAlign: 'center' }}>Error: {error}</Text>
                <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 20 }}>
                     <Text style={{ color: colors.primary, fontSize: 16 }}>Go Back</Text>
                </TouchableOpacity>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
            <ScrollView contentContainerStyle={styles.scrollContainer}>
                
                {/* Deck Summary */}
                <View style={[styles.summaryContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <Text style={[styles.summaryTitle, { color: colors.text }]}>{deck?.name}</Text>
                    <Text style={[styles.summaryDescription, { color: colors.secondaryText }]}>
                        {deck?.description || 'No description provided.'}
                    </Text>
                    <View style={styles.statsRow}>
                        <MaterialIcons name="layers" size={20} color={colors.primary} />
                        <Text style={[styles.cardCountText, { color: colors.text, marginLeft: 8 }]}>
                            {cards.length} {cards.length === 1 ? 'Card' : 'Cards'}
                        </Text>
                    </View>
                </View>

                {/* Main Action Button */}
                <TouchableOpacity 
                    style={[
                        styles.studyButton, 
                        { backgroundColor: cards.length > 0 ? colors.primary : colors.secondaryText }
                    ]}
                    onPress={handleStartStudy}
                    disabled={cards.length === 0}
                >
                    <MaterialIcons name="school" size={24} color="#fff" />
                    <Text style={styles.studyButtonText}>
                        {cards.length > 0 ? 'Start Study Session' : 'Add Cards to Start'}
                    </Text>
                </TouchableOpacity>

                {/* Card List Preview Section */}
                <Text style={[styles.sectionHeader, { color: colors.text }]}>Card Previews</Text>
                {cards.length > 0 ? (
                    <FlatList
                        data={cards.slice(0, 5)} // Show max 5 previews
                        keyExtractor={item => item.id}
                        renderItem={({ item, index }) => <CardPreviewItem card={item} index={index} colors={colors} />}
                        scrollEnabled={false} // Disable scrolling inside ScrollView
                        contentContainerStyle={styles.cardList}
                    />
                ) : (
                    <Text style={[styles.emptyCardsText, { color: colors.secondaryText }]}>
                        No cards in this deck. Tap the edit icon in the top right to add some!
                    </Text>
                )}
                
                {cards.length > 5 && (
                    <Text style={[styles.viewAllText, { color: colors.secondaryText }]}>
                        ...and {cards.length - 5} more cards.
                    </Text>
                )}
                
                <View style={{ height: 30 }} />

            </ScrollView>
        </SafeAreaView>
    );
};

export default DeckDetailScreen;

// --- STYLING ---

const styles = StyleSheet.create({
    safeArea: { flex: 1 },
    centeredContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    scrollContainer: { padding: 20 },
    
    // Summary Styles
    summaryContainer: {
        padding: 15,
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
        marginBottom: 20,
    },
    summaryTitle: { fontSize: 24, fontWeight: 'bold', marginBottom: 10 },
    summaryDescription: { fontSize: 16, marginBottom: 15 },
    statsRow: { flexDirection: 'row', alignItems: 'center' },
    cardCountText: { fontSize: 18, fontWeight: '600' },

    // Action Button Styles
    studyButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 15,
        borderRadius: 12,
        marginBottom: 30,
    },
    studyButtonText: { 
        color: '#fff', 
        fontSize: 18, 
        fontWeight: 'bold', 
        marginLeft: 10 
    },

    // Card Preview Styles
    sectionHeader: { fontSize: 20, fontWeight: 'bold', marginBottom: 15 },
    cardList: { paddingBottom: 10 },
    cardPreview: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 15,
        borderRadius: 8,
        marginBottom: 8,
        borderWidth: StyleSheet.hairlineWidth,
    },
    cardPreviewTextContainer: {
        flex: 1,
        marginRight: 10,
    },
    cardIndex: { fontSize: 12, fontWeight: 'bold', opacity: 0.7 },
    cardFrontText: { fontSize: 16, fontWeight: '500' },
    emptyCardsText: {
        fontSize: 16,
        fontStyle: 'italic',
        textAlign: 'center',
        paddingVertical: 20,
    },
    viewAllText: {
        fontSize: 14,
        textAlign: 'center',
        marginTop: 5,
        marginBottom: 20,
        fontStyle: 'italic',
    }
});