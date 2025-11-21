// app/(tabs)/flashcards/index.tsx
import React, { useState, useEffect, useLayoutEffect, useCallback } from 'react';
import { 
    StyleSheet, 
    Text, 
    View, 
    TouchableOpacity, 
    FlatList, 
    ActivityIndicator,
    Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useNavigation } from 'expo-router';
import { useTheme } from '@/context/ThemeContext'; 
import { FIREBASE_DB, FIREBASE_AUTH } from '@/constants/firebaseConfig';
import { 
    collection, 
    query, 
    where, 
    orderBy, 
    onSnapshot, 
    Timestamp,
    QueryDocumentSnapshot,
    DocumentData
} from 'firebase/firestore';


// --- Type Definitions ---
interface FlashcardDeck {
    id: string;
    name: string;
    description: string;
    cardCount: number;
    userId: string;
    createdAt: Timestamp;
    updatedAt: Timestamp;
}

type ThemeColors = ReturnType<typeof useTheme>['colors'];

// --- Deck List Item Component ---
const DeckListItem = ({ deck, colors }: { deck: FlashcardDeck, colors: ThemeColors }) => {
    
    // Navigate to the edit/study screen for this specific deck
    const handlePress = () => {
        // Navigates to the Deck Details/Edit screen
        // Path: /flashcards/[id]/edit
        router.push(`/flashcards/${deck.id}/edit`); 
    };

    return (
        <TouchableOpacity 
            style={[styles.deckItem, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={handlePress}
            activeOpacity={0.8}
        >
            <View style={styles.deckContent}>
                <Text style={[styles.deckName, { color: colors.text }]}>
                    {deck.name}
                </Text>
                <Text style={[styles.deckDescription, { color: colors.secondaryText }]} numberOfLines={2}>
                    {deck.description || 'No description provided.'}
                </Text>
            </View>
            <View style={styles.deckStats}>
                <Text style={[styles.cardCount, { color: colors.primary }]}>
                    {deck.cardCount} Cards
                </Text>
                <MaterialIcons name="chevron-right" size={24} color={colors.secondaryText} />
            </View>
        </TouchableOpacity>
    );
};


const FlashcardsIndexScreen = () => {
    const { colors } = useTheme();
    const navigation = useNavigation();
    const user = FIREBASE_AUTH.currentUser;

    const [decks, setDecks] = useState<FlashcardDeck[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // --- Firestore Data Fetching ---
    useEffect(() => {
        if (!user) {
            // Handle case where user is not logged in
            setError("User must be logged in to view decks.");
            setIsLoading(false);
            setDecks([]);
            return;
        }

        const decksRef = collection(FIREBASE_DB, 'flashcardDecks');
        
        // Query: Only fetch decks belonging to the current user, ordered by the last update time
        const q = query(
            decksRef, 
            where('userId', '==', user.uid),
            orderBy('updatedAt', 'desc')
        );

        // Set up the real-time listener (onSnapshot)
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const fetchedDecks: FlashcardDeck[] = [];
            snapshot.forEach((doc: QueryDocumentSnapshot<DocumentData>) => {
                fetchedDecks.push({
                    id: doc.id,
                    ...doc.data()
                } as FlashcardDeck);
            });
            
            setDecks(fetchedDecks);
            setIsLoading(false);
            setError(null);
        }, (err) => {
            console.error("Firestore Fetch Error:", err);
            setError("Failed to load flashcard decks. Please check your network.");
            setIsLoading(false);
        });

        // Cleanup the listener when the component unmounts
        return () => unsubscribe();
    }, [user]); 

    // --- Header Configuration (Add Deck Button) ---
    const navigateToCreateDeck = useCallback(() => {
        // Navigates to the Create Deck screen
        // Path: /flashcards/create
        router.push('/flashcards/create');
    }, []);

    useLayoutEffect(() => {
        navigation.setOptions({
            headerTitle: "My Flashcard Decks",
            headerRight: () => (
                <TouchableOpacity onPress={navigateToCreateDeck} style={{ marginRight: 10 }}>
                    <MaterialIcons name="add-circle-outline" size={28} color={colors.primary} />
                </TouchableOpacity>
            ),
        });
    }, [colors, navigation, navigateToCreateDeck]);


    // --- Render Logic ---
    const renderContent = () => {
        if (isLoading) {
            return (
                <View style={styles.centered}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={[styles.statusText, { color: colors.secondaryText }]}>Loading your decks...</Text>
                </View>
            );
        }

        if (error) {
            return (
                <View style={styles.centered}>
                    <MaterialIcons name="error-outline" size={50} color={colors.danger} />
                    <Text style={[styles.statusText, { color: colors.danger, marginTop: 10 }]}>{error}</Text>
                </View>
            );
        }

        if (decks.length === 0) {
            return (
                <View style={styles.centered}>
                    <MaterialIcons name="library-books" size={70} color={colors.border} />
                    <Text style={[styles.statusText, { color: colors.secondaryText, marginTop: 15, textAlign: 'center' }]}>
                        You haven't created any flashcard decks yet.
                    </Text>
                    <TouchableOpacity style={[styles.emptyButton, { backgroundColor: colors.primary }]} onPress={navigateToCreateDeck}>
                        <Text style={styles.emptyButtonText}>Create Your First Deck</Text>
                    </TouchableOpacity>
                </View>
            );
        }

        return (
            <FlatList
                data={decks}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => <DeckListItem deck={item} colors={colors} />}
                contentContainerStyle={styles.listContainer}
                showsVerticalScrollIndicator={false}
            />
        );
    };


    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
            {renderContent()}
        </SafeAreaView>
    );
};

export default FlashcardsIndexScreen;

// --- STYLING ---

const styles = StyleSheet.create({
    safeArea: { 
        flex: 1 
    },
    centered: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    statusText: {
        fontSize: 16,
        marginTop: 8,
    },
    listContainer: { 
        padding: 15,
        paddingBottom: 30, // Extra space at the bottom 
    },
    // Deck Item Styling
    deckItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 15,
        borderRadius: 12,
        marginBottom: 10,
        borderLeftWidth: 5,
        // Using light shadow/elevation to make cards pop slightly
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    deckContent: {
        flex: 1,
        paddingRight: 10,
    },
    deckName: {
        fontSize: 18,
        fontWeight: '700',
        marginBottom: 4,
    },
    deckDescription: {
        fontSize: 14,
        fontWeight: '400',
    },
    deckStats: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    cardCount: {
        fontSize: 15,
        fontWeight: '600',
        marginRight: 5,
    },
    // Empty State Button
    emptyButton: {
        marginTop: 25,
        paddingVertical: 12,
        paddingHorizontal: 30,
        borderRadius: 8,
    },
    emptyButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    }
});