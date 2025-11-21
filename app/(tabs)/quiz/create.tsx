//app/(tabs)/quiz/generate.tsx
import {
    FIREBASE_AUTH,
    FIREBASE_DB
} from '@/constants/firebaseConfig';
import { useTheme } from '@/context/ThemeContext';
import { generateQuiz } from '@/services/geminiService';
import { MaterialIcons } from '@expo/vector-icons';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import {
    addDoc,
    collection,
    getDocs,
    query,
    serverTimestamp
} from 'firebase/firestore';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// --- TYPE DEFINITIONS ---

interface Flashcard {
    id: string;
    term: string;
    definition: string;
}

interface QuizQuestion {
    question: string;
    options: string[]; 
    correctAnswer: string; 
}

type GenerationStatus = 'IDLE' | 'LOADING_CARDS' | 'GENERATING' | 'SUCCESS' | 'ERROR';

// --- MAIN COMPONENT ---

export default function GenerateQuizScreen() {
    const { colors } = useTheme();
    const user = FIREBASE_AUTH.currentUser;
    // setId: flashcard deck ID
    // setTitle: flashcard deck Name
    const { setId, setTitle } = useLocalSearchParams<{ setId: string, setTitle: string }>(); 

    const [status, setStatus] = useState<GenerationStatus>('IDLE');
    const [cardData, setCardData] = useState<Flashcard[]>([]);
    const [numQuestions, setNumQuestions] = useState('5'); // Default to 5 questions
    const [error, setError] = useState<string | null>(null);

    // 1. Fetch Flashcards
    const fetchFlashcards = useCallback(async (setID: string) => {
        if (!user) return;
        setStatus('LOADING_CARDS');
        setError(null);
        try {
            // ★ FIX: Using the consistent collection name 'flashcardDecks' ★
            const cardsRef = collection(FIREBASE_DB, 'flashcardDecks', setID, 'cards'); 
            const q = query(cardsRef);
            const snapshot = await getDocs(q);

            const fetchedCards: Flashcard[] = snapshot.docs.map(doc => ({
                id: doc.id,
                // Ensure term/definition matches what was saved in create.tsx
                term: doc.data().front || doc.data().term, 
                definition: doc.data().back || doc.data().definition,
            } as Flashcard));
            
            if (fetchedCards.length === 0) {
                setError("This flashcard set is empty. Add cards before generating a quiz.");
                setStatus('ERROR');
            } else {
                setCardData(fetchedCards);
                setStatus('IDLE');
            }
        } catch (e) {
            console.error("Error fetching flashcards:", e);
            setError("Failed to load flashcards. Check the database path.");
            setStatus('ERROR');
        }
    }, [user]);

    useEffect(() => {
        if (setId) {
            fetchFlashcards(setId);
        } else {
            setError("No flashcard set selected. Please select a set first.");
            setStatus('ERROR');
        }
    }, [setId, fetchFlashcards]);

    // Format card data for the AI prompt
    const contextText = useMemo(() => {
        return cardData.map(card => `Term: ${card.term} | Definition: ${card.definition}`).join('\n');
    }, [cardData]);

    // 2. Generate Quiz with AI
    const generateQuizWithAI = useCallback(async () => {
        if (!user || !contextText || !setTitle || status !== 'IDLE') return;
        
        const questionCount = parseInt(numQuestions);
        if (isNaN(questionCount) || questionCount < 1 || questionCount > 10) {
            Alert.alert("Invalid Input", "Please enter a number between 1 and 10 for the quiz size.");
            return;
        }

        setStatus('GENERATING');
        setError(null);
        
        try {
            const generatedQuestions = await generateQuiz(contextText);

            if (!generatedQuestions || generatedQuestions.length === 0) {
                throw new Error("AI generated an empty quiz. Try adjusting the flashcard content.");
            }

            // 3. Save Quiz to Firestore
            const quizData = {
                title: `AI Quiz: ${setTitle}`,
                questions: generatedQuestions,
                setId: setId,
                setTitle: setTitle,
                userId: user.uid,
                type: 'AI_GENERATED',
                createdAt: serverTimestamp(),
            };
            
            const docRef = await addDoc(collection(FIREBASE_DB, 'quizzes'), quizData);
            
            setStatus('SUCCESS');
            
            // 4. Navigate to the Quiz Player
            router.replace({
                pathname: '/quiz-player', 
                params: { quizId: docRef.id, quizTitle: quizData.title },
            });
            
        } catch (e) {
            console.error("Quiz Generation Error:", e);
            setError(`Failed to generate quiz: ${e instanceof Error ? e.message : 'Unknown error.'}`);
            setStatus('ERROR');
        }
    }, [user, contextText, setTitle, numQuestions, setId, status]);

    // --- RENDER LOGIC ---

    const isLoading = status === 'LOADING_CARDS' || status === 'GENERATING';

    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
            <Stack.Screen 
                options={{ 
                    title: 'Generate AI Quiz',
                }} 
            />
            
            <ScrollView contentContainerStyle={styles.scrollContent}>

                {/* Header Card */}
                <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <MaterialIcons name="auto-fix-high" size={28} color={colors.primary} />
                    <Text style={[styles.title, { color: colors.text }]}>
                        Quiz from Set: <Text style={{ fontWeight: 'bold' }}>{setTitle}</Text>
                    </Text>
                    <Text style={[styles.subtitle, { color: colors.secondaryText }]}>
                        {cardData.length} cards loaded. Ready to generate!
                    </Text>
                </View>

                {/* Configuration */}
                <Text style={[styles.label, { color: colors.text }]}>Number of Questions (1-10)</Text>
                <TextInput
                    style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]}
                    keyboardType="numeric"
                    placeholder="E.g., 5"
                    placeholderTextColor={colors.secondaryText + '88'}
                    value={numQuestions}
                    onChangeText={(text) => setNumQuestions(text.replace(/[^0-9]/g, '').slice(0, 2))}
                    maxLength={2}
                    editable={!isLoading}
                />
                
                {/* Status/Error Display */}
                {isLoading && (
                    <View style={styles.statusBox}>
                        <ActivityIndicator size="large" color={colors.primary} />
                        <Text style={[styles.statusText, { color: colors.primary }]}>
                            {status === 'LOADING_CARDS' ? 'Fetching flashcards...' : 'AI is generating questions...'}
                        </Text>
                    </View>
                )}
                
                {error && (
                    <View style={[styles.statusBox, { backgroundColor: colors.danger + '1A', borderColor: colors.danger }]}>
                        <MaterialIcons name="error-outline" size={24} color={colors.danger} />
                        <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
                        <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 10 }}>
                            <Text style={{ color: colors.secondaryText, textDecorationLine: 'underline' }}>
                                Go back
                            </Text>
                        </TouchableOpacity>
                    </View>
                )}

                {/* Generate Button */}
                <TouchableOpacity
                    style={[
                        styles.generateButton, 
                        { backgroundColor: isLoading || error || cardData.length === 0 ? colors.secondaryText : colors.primary }
                    ]}
                    onPress={generateQuizWithAI}
                    disabled={isLoading || error !== null || cardData.length === 0 || !numQuestions || parseInt(numQuestions) < 1 || parseInt(numQuestions) > 10}
                >
                    {isLoading ? (
                        <Text style={styles.generateButtonText}>Generating...</Text>
                    ) : (
                        <Text style={styles.generateButtonText}>Generate {numQuestions || 'Quiz'} Questions</Text>
                    )}
                </TouchableOpacity>

                <Text style={[styles.hintText, { color: colors.secondaryText }]}>
                    * Generation time may vary (10-30 seconds). Please wait.
                </Text>

            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: { flex: 1 },
    scrollContent: {
        padding: 20,
    },
    card: {
        padding: 20,
        borderRadius: 15,
        borderWidth: 1,
        marginBottom: 20,
        alignItems: 'center',
        shadowOpacity: 0.05,
        shadowRadius: 5,
        elevation: 2,
    },
    title: {
        fontSize: 20,
        marginTop: 10,
    },
    subtitle: {
        fontSize: 14,
        marginTop: 5,
        textAlign: 'center',
    },
    label: {
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 8,
        marginTop: 15,
    },
    input: {
        height: 50,
        borderRadius: 10,
        borderWidth: 1,
        paddingHorizontal: 15,
        fontSize: 17,
        marginBottom: 30,
    },
    statusBox: {
        padding: 20,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 20,
        borderWidth: 1,
        borderColor: 'transparent'
    },
    statusText: {
        marginTop: 10,
        fontSize: 16,
        fontWeight: '600',
    },
    errorText: {
        marginTop: 5,
        fontSize: 15,
        fontWeight: '500',
        textAlign: 'center',
    },
    generateButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 15,
        borderRadius: 12,
        shadowOpacity: 0.2,
        shadowRadius: 5,
        elevation: 5,
    },
    generateButtonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
    },
    hintText: {
        textAlign: 'center',
        fontSize: 12,
        marginTop: 15,
    }
});