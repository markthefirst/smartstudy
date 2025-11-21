// app/(tabs)/quiz/quiz_player.tsx
import { MaterialIcons } from '@expo/vector-icons';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import {
    doc,
    getDoc
} from 'firebase/firestore';
import React, { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
    FIREBASE_AUTH,
    FIREBASE_DB
} from '../constants/firebaseConfig';
import { useTheme } from '@/context/ThemeContext';

// --- TYPE DEFINITIONS ---
interface QuizQuestion {
    question: string;
    options: string[]; 
    correctAnswer: string; 
}

interface Quiz {
    id: string;
    title: string;
    questions: QuizQuestion[];
    userId: string;
}

// --- CONSTANTS ---
const ANIMATION_DURATION = 300; // ms for color change feedback

// --- MAIN COMPONENT ---

export default function QuizPlayerScreen() {
    const { colors } = useTheme();
    const user = FIREBASE_AUTH.currentUser;
    const { quizId, quizTitle } = useLocalSearchParams<{ quizId: string, quizTitle: string }>(); 

    const [quiz, setQuiz] = useState<Quiz | null>(null);
    const [loading, setLoading] = useState(true);
    
    // Quiz State
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0); 
    const [isQuizFinished, setIsQuizFinished] = useState(false);
    const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
    const [score, setScore] = useState(0);
    const [feedbackColor, setFeedbackColor] = useState<string | null>(null);

    // Fetch the full quiz details from Firestore
    useEffect(() => {
        if (!quizId || !user) {
            Alert.alert("Error", "Missing quiz ID or user not authenticated.");
            router.back();
            return;
        }

        const fetchQuiz = async () => {
            try {
                const quizRef = doc(FIREBASE_DB, 'quizzes', quizId);
                const docSnap = await getDoc(quizRef);

                if (!docSnap.exists() || docSnap.data().userId !== user.uid) {
                    Alert.alert("Error", "Quiz not found or access denied.");
                    router.back();
                    return;
                }
                
                setQuiz({
                    id: docSnap.id,
                    ...docSnap.data(),
                    questions: docSnap.data().questions || [],
                } as Quiz);

            } catch (error) {
                console.error("Error fetching quiz for player:", error);
                Alert.alert("Error", "Failed to load quiz details.");
                router.back();
            } finally {
                setLoading(false);
            }
        };

        fetchQuiz();
    }, [quizId, user]);

    // Handle user selecting an option
    const handleAnswerSelect = useCallback((option: string) => {
        if (selectedAnswer !== null) return; // Prevent multiple clicks

        setSelectedAnswer(option);
        const currentQuestion = quiz?.questions[currentQuestionIndex];

        if (currentQuestion) {
            const isCorrect = option === currentQuestion.correctAnswer;
            
            // Provide immediate feedback
            setFeedbackColor(isCorrect ? colors.success : colors.danger);

            if (isCorrect) {
                setScore(s => s + 1);
            }

            // Wait a moment before moving to the next question
            setTimeout(() => {
                setFeedbackColor(null);
                setSelectedAnswer(null);
                
                if (currentQuestionIndex < quiz.questions.length - 1) {
                    setCurrentQuestionIndex(i => i + 1);
                } else {
                    setIsQuizFinished(true);
                }
            }, ANIMATION_DURATION * 3); 
        }
    }, [currentQuestionIndex, quiz, selectedAnswer, colors]);

    // Render Logic Helpers
    const currentQuestion = quiz?.questions[currentQuestionIndex];
    const totalQuestions = quiz?.questions.length || 0;

    const getOptionStyle = useCallback((option: string) => {
        if (selectedAnswer === null) {
            return { backgroundColor: colors.card, borderColor: colors.border };
        }

        const isCorrectOption = option === currentQuestion?.correctAnswer;
        const isSelectedOption = option === selectedAnswer;

        // Correct answer selected/unselected
        if (isCorrectOption) {
            return { backgroundColor: colors.success + '1A', borderColor: colors.success };
        }
        
        // Incorrect answer selected
        if (isSelectedOption && !isCorrectOption) {
            return { backgroundColor: colors.danger + '1A', borderColor: colors.danger };
        }
        
        // Unselected, incorrect options fade out slightly
        return { backgroundColor: colors.card, borderColor: colors.border };

    }, [selectedAnswer, currentQuestion, colors]);

    // --- RENDER SECTIONS ---

    if (loading) {
        return (
            <View style={[styles.statusContainer, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={[styles.statusText, { color: colors.secondaryText }]}>
                    Loading quiz details...
                </Text>
            </View>
        );
    }

    if (!quiz || quiz.questions.length === 0) {
        return (
            <View style={[styles.statusContainer, { backgroundColor: colors.background }]}>
                <MaterialIcons name="sentiment-dissatisfied" size={40} color={colors.secondaryText} />
                <Text style={[styles.statusText, { color: colors.secondaryText, marginTop: 10 }]}>
                    This quiz is empty or could not be loaded.
                </Text>
            </View>
        );
    }
    
    // --- RESULTS SCREEN ---

    if (isQuizFinished) {
        const percentage = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;
        const isPassing = percentage >= 70; // Arbitrary pass mark
        const resultText = isPassing ? "Great job!" : "Keep studying!";
        const resultColor = isPassing ? colors.success : colors.danger;

        return (
            <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
                <Stack.Screen options={{ title: 'Quiz Results' }} />
                <View style={[styles.statusContainer, { padding: 30 }]}>
                    <MaterialIcons 
                        name={isPassing ? "check-circle" : "cancel"} 
                        size={80} 
                        color={resultColor} 
                    />
                    <Text style={[styles.resultsTitle, { color: resultColor }]}>{resultText}</Text>
                    <Text style={[styles.resultsScore, { color: colors.text }]}>
                        You scored: {score} / {totalQuestions}
                    </Text>
                    <Text style={[styles.resultsPercentage, { color: resultColor }]}>
                        {percentage}%
                    </Text>
                    
                    <TouchableOpacity 
                        style={[styles.finishButton, { backgroundColor: colors.primary, marginTop: 40 }]}
                        onPress={() => router.back()}
                    >
                        <MaterialIcons name="arrow-back" size={24} color="#fff" />
                        <Text style={styles.finishButtonText}>Back to Quizzes</Text>
                    </TouchableOpacity>

                    {/* TODO: Add a detailed review mode here later */}
                    <Text style={[styles.reviewHint, { color: colors.secondaryText }]}>
                        (Future feature: Review incorrect answers)
                    </Text>
                </View>
            </SafeAreaView>
        );
    }

    // --- QUIZ PLAYER SCREEN ---

    const currentQ = quiz.questions[currentQuestionIndex];

    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
            <Stack.Screen 
                options={{ 
                    title: quizTitle || 'Quiz Player',
                    headerBackVisible: selectedAnswer === null // Disable back while answering
                }} 
            />
            
            <ScrollView contentContainerStyle={styles.scrollContent}>
                
                {/* Progress Header */}
                <View style={styles.progressHeader}>
                    <Text style={[styles.progressText, { color: colors.primary }]}>
                        Question {currentQuestionIndex + 1} of {totalQuestions}
                    </Text>
                    <Text style={[styles.scoreText, { color: colors.secondaryText }]}>
                        Score: {score}
                    </Text>
                </View>

                {/* Question Card */}
                <View style={[styles.questionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <Text style={[styles.questionText, { color: colors.text }]}>
                        {currentQ.question}
                    </Text>
                </View>

                {/* Options */}
                <View style={styles.optionsContainer}>
                    {currentQ.options.map((option, index) => (
                        <TouchableOpacity
                            key={index}
                            style={[
                                styles.optionButton, 
                                getOptionStyle(option), 
                                { 
                                    opacity: selectedAnswer !== null && option !== selectedAnswer && option !== currentQ.correctAnswer ? 0.5 : 1
                                }
                            ]}
                            onPress={() => handleAnswerSelect(option)}
                            disabled={selectedAnswer !== null}
                        >
                            <Text style={[styles.optionText, { color: colors.text }]}>
                                {option}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* Floating Feedback Indicator */}
                {feedbackColor && (
                    <View style={[styles.feedbackIndicator, { backgroundColor: feedbackColor }]}>
                        <MaterialIcons 
                            name={feedbackColor === colors.success ? "check" : "close"} 
                            size={32} 
                            color="#fff" 
                        />
                    </View>
                )}

            </ScrollView>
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
    scrollContent: {
        padding: 20,
    },
    progressHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 15,
        alignItems: 'center',
    },
    progressText: {
        fontSize: 16,
        fontWeight: '700',
    },
    scoreText: {
        fontSize: 16,
        fontWeight: '500',
    },
    questionCard: {
        padding: 20,
        borderRadius: 15,
        borderWidth: 1,
        marginBottom: 30,
        minHeight: 120,
        justifyContent: 'center',
        shadowOpacity: 0.1,
        shadowRadius: 5,
        elevation: 3,
    },
    questionText: {
        fontSize: 19,
        fontWeight: '600',
        lineHeight: 28,
    },
    optionsContainer: {
        // Gap will be available in later React Native versions, using margin for now
    },
    optionButton: {
        padding: 15,
        borderRadius: 10,
        borderWidth: 2,
        marginBottom: 12,
        flexDirection: 'row',
        alignItems: 'center',
    },
    optionText: {
        fontSize: 17,
        fontWeight: '500',
        flexShrink: 1,
    },
    feedbackIndicator: {
        position: 'absolute',
        bottom: 50,
        right: 20,
        width: 60,
        height: 60,
        borderRadius: 30,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
        elevation: 8,
    },
    
    // Results Screen Styles
    resultsTitle: {
        fontSize: 28,
        fontWeight: '900',
        marginTop: 20,
        marginBottom: 10,
    },
    resultsScore: {
        fontSize: 20,
        fontWeight: '600',
        marginBottom: 5,
    },
    resultsPercentage: {
        fontSize: 48,
        fontWeight: '900',
    },
    finishButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 14,
        paddingHorizontal: 25,
        borderRadius: 12,
        shadowOpacity: 0.2,
        shadowRadius: 5,
        elevation: 5,
    },
    finishButtonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
        marginLeft: 10,
    },
    reviewHint: {
        marginTop: 15,
        fontSize: 12,
    }
});
