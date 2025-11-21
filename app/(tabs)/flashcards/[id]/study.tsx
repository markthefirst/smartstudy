// app/(tabs)/flashcards/[id]/study.tsx
import React, { useState, useEffect, useLayoutEffect, useCallback } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ActivityIndicator, Alert, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useTheme } from '@/context/ThemeContext';
import { FIREBASE_DB } from '@/constants/firebaseConfig';
import { collection, query, onSnapshot, doc, getDoc } from 'firebase/firestore';

// Get screen width for card sizing
const { width } = Dimensions.get('window');

// --- TYPE DEFINITIONS ---
type CardItem = {
    id: string;
    front: string;
    back: string;
};

// --- COMPONENTS ---

// Core Flashcard Component (Visual)
const Flashcard = ({ text, isFlipped, colors }: { text: string, isFlipped: boolean, colors: any }) => (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.cardInner}>
            <Text style={[styles.cardHeaderText, { color: colors.secondaryText }]}>
                {isFlipped ? "ANSWER" : "QUESTION"}
            </Text>
            <Text style={[styles.cardText, { color: colors.text }]}>
                {text}
            </Text>
        </View>
    </View>
);

// --- MAIN SCREEN COMPONENT ---

const StudySessionScreen = () => {
    const { colors } = useTheme();
    const navigation = useNavigation();
    const { id } = useLocalSearchParams(); 
    const deckId = typeof id === 'string' ? id : null;

    // --- State for Data & Study Session ---
    const [cards, setCards] = useState<CardItem[]>([]); // All cards (shuffled at start)
    const [cardsToStudy, setCardsToStudy] = useState<CardItem[]>([]); // The active queue of cards
    const [reviewQueue, setReviewQueue] = useState<CardItem[]>([]); // Cards marked 'Needs Review'
    const [deckName, setDeckName] = useState('Study Session');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    
    // Study Session State
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isFlipped, setIsFlipped] = useState(false);
    const [sessionComplete, setSessionComplete] = useState(false);

    // Get current card being viewed
    const currentCard = cardsToStudy[currentIndex];

    // --- Data Fetching (Deck Details and Cards) ---
    useEffect(() => {
        if (!deckId) {
            setError("Invalid Deck ID.");
            setLoading(false);
            return;
        }

        // 1. Fetch Deck Name (One-time)
        const deckDocRef = doc(FIREBASE_DB, 'flashcardDecks', deckId);
        getDoc(deckDocRef).then(docSnap => {
            if (docSnap.exists()) {
                setDeckName(docSnap.data().name || 'Study Session');
            }
        }).catch(err => console.error("Error fetching deck name:", err)); 

        // 2. Real-time listener for Cards
        const cardsCollectionRef = collection(FIREBASE_DB, `flashcardDecks/${deckId}/cards`);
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
                
                if (fetchedCards.length === 0) {
                    setError("This deck has no cards to study. Add some first.");
                } else {
                    // Simple shuffle for a better study experience
                    const shuffledCards = fetchedCards.sort(() => Math.random() - 0.5);
                    setCards(fetchedCards); // Keep original list for full restart
                    setCardsToStudy(shuffledCards); // Start session with shuffled cards
                    setError(null);
                }
            } catch (err) {
                console.error("Error processing card snapshot:", err);
                setError("Failed to load cards for study.");
            } finally {
                setLoading(false);
            }
        }, (dbError) => {
            console.error("Firebase Card Snapshot Error:", dbError);
            setError("Connection error while loading cards.");
            setLoading(false);
        });

        return () => unsubscribe(); // Clean up listener
    }, [deckId]);

    // --- Study Handlers ---

    const handleFlipCard = () => {
        setIsFlipped(prev => !prev);
    };

    const handleNextCard = (isReviewNeeded: boolean) => {
        // 1. Handle feedback (add to reviewQueue if missed)
        if (isReviewNeeded && currentCard) {
            setReviewQueue(prev => [...prev, currentCard]);
            // Optional: Alert.alert("Re-queued", "This card will appear again shortly for review.");
        }
        
        // Reset flip state for the next card
        setIsFlipped(false);

        // 2. Advance the index in cardsToStudy
        if (currentIndex < cardsToStudy.length - 1) {
            setCurrentIndex(prev => prev + 1);
        } else {
            // 3. End of the current main list. Check for review queue.
            if (reviewQueue.length > 0) {
                // Start the review session with missed cards
                const newSessionCards = reviewQueue.sort(() => Math.random() - 0.5); // Re-shuffle the missed ones
                setCardsToStudy(newSessionCards);
                setReviewQueue([]);
                setCurrentIndex(0);
                // The header will auto-update to show the new count
                Alert.alert("Review Time!", `Starting review of ${newSessionCards.length} missed cards.`);
            } else {
                // Session genuinely complete
                setSessionComplete(true);
            }
        }
    };

    const handleRestartSession = () => {
        setSessionComplete(false);
        setCurrentIndex(0);
        setIsFlipped(false);
        setReviewQueue([]); // Reset review queue

        // Use the original fetched cards, shuffle and start over
        const shuffledCards = cards.sort(() => Math.random() - 0.5);
        setCardsToStudy(shuffledCards);
    };

    // --- Header Configuration ---
    useLayoutEffect(() => {
        const remainingCards = cardsToStudy.length > 0 ? cardsToStudy.length - 1 - currentIndex : 0;
        const totalCards = cardsToStudy.length;

        navigation.setOptions({
            headerTitle: sessionComplete ? "Session Complete!" : `${deckName} (${currentIndex + 1}/${totalCards})`,
            headerLeft: () => (
                <TouchableOpacity onPress={() => router.back()} style={{ marginLeft: 10 }}>
                    <MaterialIcons name="close" size={24} color={colors.text} />
                </TouchableOpacity>
            ),
            headerRight: () => (
                <Text style={{ marginRight: 15, color: colors.primary, fontWeight: '600' }}>
                    {sessionComplete || totalCards === 0 ? '' : `${remainingCards} left`}
                </Text>
            )
        });
    }, [colors, navigation, deckName, currentIndex, cardsToStudy.length, sessionComplete]);


    // --- Render Logic ---

    if (loading) {
        return (
            <SafeAreaView style={[styles.centeredContainer, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.primary} />
            </SafeAreaView>
        );
    }

    if (error || cardsToStudy.length === 0 && !sessionComplete) {
        return (
            <SafeAreaView style={[styles.centeredContainer, { backgroundColor: colors.background }]}>
                <Text style={{ color: colors.danger, fontSize: 16, textAlign: 'center', paddingHorizontal: 30 }}>
                    {error || "This deck is empty. Please add cards from the Deck Details screen."}
                </Text>
                <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 20 }}>
                     <Text style={{ color: colors.primary, fontSize: 16 }}>Go Back</Text>
                </TouchableOpacity>
            </SafeAreaView>
        );
    }
    
    if (sessionComplete) {
        return (
            <SafeAreaView style={[styles.centeredContainer, { backgroundColor: colors.background }]}>
                <MaterialIcons name="celebration" size={80} color={colors.primary} />
                <Text style={[styles.sessionCompleteText, { color: colors.text }]}>
                    Congratulations! You've reviewed all cards in this session.
                </Text>
                <TouchableOpacity 
                    style={[styles.actionButton, { backgroundColor: colors.primary, marginTop: 30 }]}
                    onPress={handleRestartSession}
                >
                    <MaterialIcons name="refresh" size={24} color="#fff" />
                    <Text style={styles.actionButtonText}>Review Entire Deck Again</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                    style={[styles.actionButton, styles.secondaryButton, { borderColor: colors.border }]}
                    onPress={() => router.back()}
                >
                    <MaterialIcons name="home" size={24} color={colors.text} />
                    <Text style={[styles.actionButtonText, { color: colors.text, marginLeft: 10 }]}>Back to Deck</Text>
                </TouchableOpacity>
            </SafeAreaView>
        );
    }


    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
            <View style={styles.contentContainer}>
                
                {/* 1. The Flashcard */}
                <TouchableOpacity 
                    style={styles.cardWrapper}
                    onPress={handleFlipCard}
                    activeOpacity={0.9}
                >
                    <Flashcard 
                        text={isFlipped ? currentCard.back : currentCard.front} 
                        isFlipped={isFlipped} 
                        colors={colors}
                    />
                </TouchableOpacity>
                
                {/* 2. Control Buttons */}
                <View style={styles.controlsContainer}>
                    {isFlipped ? (
                        <>
                            <Text style={[styles.promptText, { color: colors.secondaryText }]}>
                                How well did you know this?
                            </Text>
                            {/* "Needs Review" (Missed - uses Danger/Red) */}
                            <TouchableOpacity 
                                style={[styles.feedbackButton, { backgroundColor: colors.danger }]}
                                onPress={() => handleNextCard(true)}
                            >
                                <MaterialIcons name="repeat" size={24} color="#fff" />
                                <Text style={styles.feedbackButtonText}>Needs Review ({reviewQueue.length + 1} item(s))</Text>
                            </TouchableOpacity>
                            
                            {/* "Got It!" (Known - uses Success/Primary color) */}
                            <TouchableOpacity 
                                style={[styles.feedbackButton, { backgroundColor: colors.success || '#27ae60' }]}
                                onPress={() => handleNextCard(false)}
                            >
                                <MaterialIcons name="check-circle-outline" size={24} color="#fff" />
                                <Text style={styles.feedbackButtonText}>Got It!</Text>
                            </TouchableOpacity>
                        </>
                    ) : (
                        // Button to prompt flip
                        <TouchableOpacity 
                            style={[styles.actionButton, { backgroundColor: colors.primary }]}
                            onPress={handleFlipCard}
                        >
                            <MaterialIcons name="flip" size={24} color="#fff" />
                            <Text style={styles.actionButtonText}>Show Answer</Text>
                        </TouchableOpacity>
                    )}
                </View>

            </View>
        </SafeAreaView>
    );
};

export default StudySessionScreen;

// --- STYLING (Minor tweaks for consistency) ---

const styles = StyleSheet.create({
    safeArea: { flex: 1 },
    centeredContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 },
    contentContainer: { flex: 1, padding: 20, justifyContent: 'space-between' },
    
    // Card Styles
    cardWrapper: {
        flex: 1,
        maxHeight: '70%', 
        paddingVertical: 20,
        alignItems: 'center',
        justifyContent: 'center',
    },
    card: {
        width: width * 0.9, 
        height: '100%',
        borderRadius: 20,
        padding: 20,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        shadowOpacity: 0.2,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 5 },
        elevation: 5,
    },
    cardInner: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        width: '100%',
    },
    cardHeaderText: {
        position: 'absolute',
        top: 0,
        fontSize: 14,
        fontWeight: 'bold',
        letterSpacing: 1,
    },
    cardText: {
        fontSize: 22,
        fontWeight: '600',
        textAlign: 'center',
        padding: 10,
    },

    // Controls Styles
    controlsContainer: {
        marginBottom: 30,
        alignItems: 'center',
        width: '100%',
    },
    promptText: {
        fontSize: 16,
        marginBottom: 10,
        fontWeight: '500',
    },
    actionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 15,
        borderRadius: 12,
        width: '100%',
        marginVertical: 5,
    },
    actionButtonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
        marginLeft: 10,
    },
    
    // Feedback Buttons (After flip)
    feedbackButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 15,
        borderRadius: 12,
        width: '100%',
        marginVertical: 5,
    },
    feedbackButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold',
        marginLeft: 10,
    },
    // The explicit greenButton and redButton styles were removed in favor of dynamic
    // { backgroundColor: colors.danger } and { backgroundColor: colors.success || '#27ae60' }
    // for better theme consistency.

    // Session Complete Styles
    sessionCompleteText: {
        fontSize: 20,
        fontWeight: 'bold',
        marginTop: 20,
        textAlign: 'center',
    },
    secondaryButton: {
        backgroundColor: 'transparent',
        borderWidth: 2,
    }
});