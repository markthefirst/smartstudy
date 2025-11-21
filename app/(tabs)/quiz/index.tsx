// app/(tabs)/quiz/index.tsx
import {
    FIREBASE_AUTH,
    FIREBASE_DB
} from '@/constants/firebaseConfig';
import { useTheme } from '@/context/ThemeContext';
import { MaterialIcons } from '@expo/vector-icons';
import { Stack, router } from 'expo-router';
import {
    collection,
    onSnapshot,
    query,
    where
} from 'firebase/firestore';
import React, { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Dimensions,
    FlatList,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const { height } = Dimensions.get('window');

// --- TYPE DEFINITIONS ---
interface QuizQuestion {
    question: string;
    options: string[]; 
    correctAnswer: string; 
}

interface Quiz {
    id: string;
    title: string;
    userId: string; // Required property
    type: 'AI_GENERATED' | 'MANUAL'; // Required property
    questions: QuizQuestion[];
    setId?: string; 
    setTitle?: string; 
    createdAt: Date;
    lastScore?: number;
    lastScorePercentage?: number; 
}

// --- MAIN COMPONENT ---

export default function QuizListScreen() {
    const { colors } = useTheme();
    const user = FIREBASE_AUTH.currentUser;

    const [quizzes, setQuizzes] = useState<Quiz[]>([]);
    const [loading, setLoading] = useState(true);

    // Fetch and listen for real-time quiz updates
    useEffect(() => {
        if (!user) {
            setLoading(false);
            Alert.alert("Authentication Required", "Please log in to view your quizzes.");
            return;
        }

        const quizzesRef = collection(FIREBASE_DB, 'quizzes');
        
        // Query only quizzes belonging to the current user
        const q = query(
            quizzesRef, 
            where('userId', '==', user.uid),
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const fetchedQuizzes: Quiz[] = snapshot.docs.map(doc => {
                const data = doc.data();
                return {
                    id: doc.id,
                    // REQUIRED FIELDS (Fix for TypeScript Error 2322):
                    title: data.title as string,
                    userId: data.userId as string,
                    type: data.type as 'AI_GENERATED' | 'MANUAL',
                    
                    // OPTIONAL/TIMESTAMP FIELDS:
                    createdAt: data.createdAt?.toDate() || new Date(),
                    questions: (data.questions || []) as QuizQuestion[],
                    setId: data.setId as string | undefined,
                    setTitle: data.setTitle as string | undefined,
                    lastScore: data.lastScore as number | undefined,
                    lastScorePercentage: data.lastScorePercentage as number | undefined,
                } as Quiz;
            });

            setQuizzes(fetchedQuizzes);
            if (loading) setLoading(false);
        }, (error) => {
            console.error("Error fetching quizzes:", error);
            Alert.alert("Error", "Failed to load quizzes.");
            if (loading) setLoading(false);
        });

        return () => unsubscribe();
    }, [user]);

    
    const handleQuizPress = useCallback((quizId: string) => {
        router.push({
            pathname: "/quiz/[id]",
            params: { id: quizId },
        });
    }, []);

    // **UPDATED**: Navigate to the dedicated Deck Selection screen
    const handleGeneratePress = useCallback(() => {
        router.push('/quiz/select-deck'); 
    }, []);

    const renderQuizItem = ({ item }: { item: Quiz }) => {
        const sourceText = item.setTitle 
            ? `Source: ${item.setTitle}` 
            : `Type: ${item.type === 'AI_GENERATED' ? 'AI Generated' : 'Manual'}`;
        
        const scoreDisplay = item.lastScorePercentage !== undefined 
            ? `${item.lastScorePercentage}% (${item.lastScore}/${item.questions.length})`
            : 'Not Attempted';
            
        const isAttempted = item.lastScorePercentage !== undefined;
        const scoreColor = isAttempted 
            ? (item.lastScorePercentage! >= 70 ? colors.success : colors.danger)
            : colors.secondaryText;
            
        return (
            <TouchableOpacity 
                style={[styles.quizCard, { backgroundColor: colors.card, borderColor: isAttempted ? scoreColor + '88' : colors.border }]}
                onPress={() => handleQuizPress(item.id)}
            >
                <View style={styles.textContainer}>
                    <Text style={[styles.quizTitle, { color: colors.text }]} numberOfLines={2}>
                        {item.title}
                    </Text>
                    <Text style={[styles.quizSource, { color: colors.secondaryText }]}>
                        {sourceText}
                    </Text>
                </View>
                
                <View style={styles.detailsContainer}>
                    <View style={styles.scoreBox}>
                        <MaterialIcons 
                            name={isAttempted ? "emoji-events" : "schedule"} 
                            size={18} 
                            color={scoreColor} 
                            style={{ marginRight: 5 }}
                        />
                        <Text style={[styles.questionCount, { color: scoreColor }]}>
                            {scoreDisplay}
                        </Text>
                    </View>
                    <Text style={[styles.questionCount, { color: colors.secondaryText, marginTop: 5 }]}>
                        {item.questions.length} Questions
                    </Text>
                </View>
                <MaterialIcons name="arrow-forward-ios" size={18} color={colors.secondaryText} style={{marginLeft: 10}} />
            </TouchableOpacity>
        );
    };

    if (loading) {
        return (
            <View style={[styles.statusContainer, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={[styles.statusText, { color: colors.secondaryText }]}>
                    Loading quizzes...
                </Text>
            </View>
        );
    }
    
    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
            <Stack.Screen 
                options={{ 
                    title: 'Your Quizzes',
                    headerRight: () => (
                        <TouchableOpacity onPress={handleGeneratePress} style={styles.headerButton}>
                            <MaterialIcons name="auto-fix-high" size={24} color={colors.primary} />
                            <Text style={{ color: colors.primary, fontSize: 14, marginLeft: 5 }}>
                                AI Generate
                            </Text>
                        </TouchableOpacity>
                    ),
                }} 
            />
            
            <FlatList
                data={quizzes}
                keyExtractor={item => item.id}
                renderItem={renderQuizItem}
                contentContainerStyle={quizzes.length === 0 ? styles.emptyContainer : styles.listContent}
                ListEmptyComponent={() => (
                    <View style={[styles.emptyContent, { height: height * 0.75 }]}>
                        <MaterialIcons name="school" size={60} color={colors.secondaryText} />
                        <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
                            No quizzes found.
                        </Text>
                        <Text style={[styles.emptySubText, { color: colors.secondaryText }]}>
                            Tap the **AI Generate** button above to create a custom quiz from any of your flashcard decks.
                        </Text>
                        <TouchableOpacity onPress={handleGeneratePress} style={[styles.generateButton, { backgroundColor: colors.primary }]}>
                            <MaterialIcons name="add" size={24} color="#fff" />
                            <Text style={styles.generateButtonText}>Start Generating</Text>
                        </TouchableOpacity>
                    </View>
                )}
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: { flex: 1 },
    statusContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    statusText: {
        marginTop: 10,
        fontSize: 16,
    },
    listContent: {
        padding: 10,
    },
    quizCard: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 15,
        borderRadius: 12,
        borderWidth: 1,
        marginBottom: 10,
        shadowOpacity: 0.1,
        shadowRadius: 5,
        elevation: 3,
    },
    textContainer: {
        flex: 1,
        marginRight: 10,
    },
    quizTitle: {
        fontSize: 18,
        fontWeight: '700',
        marginBottom: 5,
    },
    quizSource: {
        fontSize: 14,
        fontWeight: '400',
    },
    detailsContainer: {
        alignItems: 'flex-end',
    },
    scoreBox: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
        marginBottom: 4,
    },
    questionCount: {
        fontSize: 14,
        fontWeight: '600',
    },
    headerButton: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 5,
        marginRight: 5,
    },
    emptyContainer: {
        flexGrow: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    emptyContent: {
        alignItems: 'center',
        padding: 40,
        maxWidth: 400,
        justifyContent: 'center', 
    },
    emptyText: {
        fontSize: 20,
        fontWeight: 'bold',
        marginTop: 20,
        textAlign: 'center',
    },
    emptySubText: {
        fontSize: 15,
        marginTop: 10,
        marginBottom: 30,
        textAlign: 'center',
    },
    generateButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 20,
        borderRadius: 10,
    },
    generateButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold',
        marginLeft: 8,
    },
});