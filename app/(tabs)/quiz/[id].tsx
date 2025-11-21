import { FIREBASE_DB } from '@/constants/firebaseConfig';
import { useTheme } from '@/context/ThemeContext';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { deleteDoc, doc, getDoc, updateDoc } from 'firebase/firestore';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// --- TYPE DEFINITIONS ---
interface QuizQuestion {
    question: string;
    options: string[]; 
    correctAnswer: string; 
}

interface QuizData {
    title: string;
    questions: QuizQuestion[];
    setTitle: string;
    attempts?: number;
}

// --- MAIN COMPONENT ---
export default function QuizPlayerScreen() {
    const { colors } = useTheme();
    const navigation = useNavigation();
    const { id } = useLocalSearchParams();
    const quizId = typeof id === 'string' ? id : null;

    // --- State ---
    const [quiz, setQuiz] = useState<QuizData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
    const [userAnswers, setUserAnswers] = useState<string[]>([]); // Stores the selected answer for each question
    const [isQuizFinished, setIsQuizFinished] = useState(false);
    const [showResults, setShowResults] = useState(false);
    const [showOnlyIncorrect, setShowOnlyIncorrect] = useState(false);
    const [shuffledOptions, setShuffledOptions] = useState<string[]>([]);

    // Simple Fisher-Yates shuffle function
    const shuffleArray = (array: string[]) => {
        const newArray = [...array];
        for (let i = newArray.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
        }
        return newArray;
    };
    
    // --- Data Fetching ---
    useEffect(() => {
        if (!quizId) {
            setError("Invalid Quiz ID.");
            setLoading(false);
            return;
        }

        const fetchQuiz = async () => {
            try {
                const docRef = doc(FIREBASE_DB, 'quizzes', quizId);
                const docSnap = await getDoc(docRef);

                if (docSnap.exists()) {
                    const data = docSnap.data() as QuizData;
                    setQuiz(data);
                    // Initialize userAnswers array with nulls
                    setUserAnswers(new Array(data.questions.length).fill(null)); 
                    // Shuffle options for the first question
                    if (data.questions.length > 0) {
                        setShuffledOptions(shuffleArray(data.questions[0].options));
                    }
                } else {
                    setError("Quiz not found.");
                }
            } catch (err) {
                console.error("Error fetching quiz:", err);
                setError("Failed to load quiz data.");
            } finally {
                setLoading(false);
            }
        };

        fetchQuiz();
    }, [quizId]);

    // Update shuffled options when the question index changes
    useEffect(() => {
        if (quiz && quiz.questions.length > 0 && currentQuestionIndex < quiz.questions.length) {
            setShuffledOptions(shuffleArray(quiz.questions[currentQuestionIndex].options));
        }
    }, [currentQuestionIndex, quiz]);

    // --- Quiz Logic ---
    
    // Calculates the score when the quiz is finished
    const score = useMemo(() => {
        if (!quiz) return 0;
        let correctCount = 0;
        quiz.questions.forEach((q, index) => {
            if (userAnswers[index] === q.correctAnswer) {
                correctCount++;
            }
        });
        return correctCount;
    }, [quiz, userAnswers]);

    // Handles option selection
    const handleSelectAnswer = (selectedAnswer: string) => {
        if (isQuizFinished) return;
        
        const newAnswers = [...userAnswers];
        newAnswers[currentQuestionIndex] = selectedAnswer;
        setUserAnswers(newAnswers);
    };

    // Advances to the next question
    const handleNext = () => {
        if (currentQuestionIndex < quiz!.questions.length - 1) {
            setCurrentQuestionIndex(prev => prev + 1);
        } else {
            setIsQuizFinished(true);
        }
    };
    
    // Handles the final submission and updates Firestore
    const handleSubmitQuiz = useCallback(async () => {
        if (!quiz || !quizId) return;

        // 1. Show results locally
        setShowResults(true);
        
        // 2. Update Firestore stats
        try {
            const docRef = doc(FIREBASE_DB, 'quizzes', quizId);
            const totalQuestions = quiz.questions.length;
            const finalScore = score;
            const percentage = (finalScore / totalQuestions) * 100;

            await updateDoc(docRef, {
                attempts: (quiz.attempts || 0) + 1,
                lastScore: finalScore,
                lastAttemptAt: new Date(),
                lastScorePercentage: parseFloat(percentage.toFixed(1)),
            });
            
        } catch (e) {
            console.error("Failed to update quiz stats:", e);
            Alert.alert("Stats Error", "Failed to save your quiz score to the database.");
        }
    }, [quiz, quizId, score]);

    // Delete quiz function
    const handleDeleteQuiz = useCallback(async () => {
        if (!quizId) return;

        Alert.alert(
            "Delete Quiz",
            "Are you sure you want to permanently delete this quiz?",
            [
                {
                    text: "Cancel",
                    style: "cancel",
                },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            const docRef = doc(FIREBASE_DB, 'quizzes', quizId);
                            await deleteDoc(docRef);
                            Alert.alert("Deleted", "Quiz successfully deleted.");
                            router.push('/(tabs)/quiz');
                        } catch (error) {
                            console.error("Error deleting quiz:", error);
                            Alert.alert("Error", "Failed to delete quiz.");
                        }
                    },
                },
            ]
        );
    }, [quizId]);

    // --- Header Configuration ---
    useEffect(() => {
        const title = quiz ? (showResults ? 'Quiz Results' : quiz.title) : 'Loading Quiz...';
        const total = quiz ? quiz.questions.length : 0;
        const current = currentQuestionIndex + 1;
        const progressText = quiz && !showResults ? `Question ${current} of ${total}` : '';

        navigation.setOptions({
            headerTitle: title,
            headerRight: () => (
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    {showResults && (
                        <TouchableOpacity onPress={handleDeleteQuiz} style={{ marginRight: 15 }}>
                            <MaterialIcons name="delete" size={24} color={colors.danger} />
                        </TouchableOpacity>
                    )}
                    <Text style={{ marginRight: 15, color: colors.secondaryText, fontWeight: '500' }}>
                        {progressText}
                    </Text>
                </View>
            ),
            headerLeft: () => (
                <TouchableOpacity onPress={() => router.back()} style={{ marginLeft: 10 }}>
                    <MaterialIcons name="close" size={24} color={colors.text} />
                </TouchableOpacity>
            )
        });
    }, [colors, navigation, quiz, currentQuestionIndex, showResults, handleDeleteQuiz]);

    // --- Loading and Error Views ---
    if (loading) {
        return (
            <SafeAreaView style={[styles.centeredContainer, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={{ color: colors.secondaryText, marginTop: 10 }}>Loading AI-Generated Quiz...</Text>
            </SafeAreaView>
        );
    }

    if (error || !quiz) {
        return (
            <SafeAreaView style={[styles.centeredContainer, { backgroundColor: colors.background }]}>
                <MaterialIcons name="error-outline" size={40} color={colors.danger} />
                <Text style={[styles.errorText, { color: colors.text, marginTop: 10 }]}>
                    {error || "Could not load quiz data."}
                </Text>
                <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 20 }}>
                     <Text style={{ color: colors.primary, fontSize: 16 }}>Go Back</Text>
                </TouchableOpacity>
            </SafeAreaView>
        );
    }
    
    // --- Results View ---
    if (showResults) {
        const total = quiz.questions.length;
        const percentage = total > 0 ? ((score / total) * 100).toFixed(1) : 0;
        const passed = parseFloat(percentage.toString()) >= 70; // Simple pass/fail threshold

        return (
            <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
                <ScrollView contentContainerStyle={styles.scrollContent}>
                    <View style={[styles.resultsCard, { backgroundColor: colors.card, borderColor: passed ? colors.success : colors.danger }]}>
                        <MaterialIcons 
                            name={passed ? "check-circle" : "sentiment-dissatisfied"} 
                            size={70} 
                            color={passed ? colors.success : colors.danger} 
                        />
                        <Text style={[styles.resultsTitle, { color: colors.text }]}>Quiz Complete!</Text>
                        <Text style={[styles.resultsScore, { color: colors.primary }]}>{score} / {total}</Text>
                        <Text style={[styles.resultsPercentage, { color: colors.text }]}>Score: {percentage}%</Text>
                        
                        <TouchableOpacity 
                            style={[styles.actionButton, { backgroundColor: colors.primary, marginTop: 20 }]}
                            onPress={() => router.push('/(tabs)/quiz')}
                        >
                            <Text style={styles.actionButtonText}>Back to Quizzes</Text>
                        </TouchableOpacity>
                        
                        {score < total && (
                            <TouchableOpacity 
                                style={[styles.actionButton, { backgroundColor: colors.secondary, marginTop: 10 }]}
                                onPress={() => {
                                    setCurrentQuestionIndex(0);
                                    setUserAnswers(new Array(total).fill(null));
                                    setIsQuizFinished(false);
                                    setShowResults(false);
                                }}
                            >
                                <Text style={styles.actionButtonText}>Retake Quiz</Text>
                            </TouchableOpacity>
                        )}
                    </View>

                    <View style={styles.reviewFilterContainer}>
                        <Text style={[styles.reviewTitle, { color: colors.text }]}>Review Your Answers</Text>
                        <TouchableOpacity 
                            style={[styles.filterButton, { backgroundColor: showOnlyIncorrect ? colors.danger : colors.secondary }]}
                            onPress={() => setShowOnlyIncorrect(!showOnlyIncorrect)}
                        >
                            <MaterialIcons 
                                name={showOnlyIncorrect ? "filter-list-off" : "filter-list"} 
                                size={20} 
                                color="#fff" 
                            />
                            <Text style={styles.filterButtonText}>
                                {showOnlyIncorrect ? "Show All" : "Incorrect Only"}
                            </Text>
                        </TouchableOpacity>
                    </View>
                    
                    {/* Review Loop */}
                    {quiz.questions.map((q, qIndex) => {
                        const isCorrect = userAnswers[qIndex] === q.correctAnswer;
                        
                        // Filter logic: skip correct answers if showing only incorrect
                        if (showOnlyIncorrect && isCorrect) {
                            return null;
                        }
                        
                        const userAnswer = userAnswers[qIndex];
                        return (
                            <View key={qIndex} style={[styles.reviewItem, { 
                                borderColor: isCorrect ? colors.success : colors.danger,
                                backgroundColor: isCorrect ? colors.success + '11' : colors.danger + '11'
                            }]}>
                                <View style={styles.reviewHeader}>
                                    <Text style={[styles.reviewQuestion, { color: colors.text }]}>
                                        {qIndex + 1}. {q.question}
                                    </Text>
                                    <MaterialIcons 
                                        name={isCorrect ? "check-circle" : "cancel"} 
                                        size={24} 
                                        color={isCorrect ? colors.success : colors.danger} 
                                    />
                                </View>
                                <Text style={[styles.reviewAnswer, { color: isCorrect ? colors.success : colors.danger, fontWeight: 'bold' }]}>
                                    Your Answer: {userAnswer || 'Skipped'}
                                </Text>
                                {!isCorrect && (
                                    <Text style={[styles.reviewCorrectAnswer, { color: colors.success, fontWeight: '600' }]}>
                                        ✓ Correct Answer: {q.correctAnswer}
                                    </Text>
                                )}
                            </View>
                        );
                    })}
                    
                    {showOnlyIncorrect && score === total && (
                        <Text style={[styles.noIncorrectText, { color: colors.secondaryText }]}>
                            Perfect score! No incorrect answers to review.
                        </Text>
                    )}
                </ScrollView>
            </SafeAreaView>
        );
    }

    // --- Active Quiz View ---
    const currentQuestion = quiz.questions[currentQuestionIndex];
    const selectedAnswer = userAnswers[currentQuestionIndex];
    const isLastQuestion = currentQuestionIndex === quiz.questions.length - 1;

    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
            <ScrollView contentContainerStyle={styles.scrollContent}>
                
                {/* Question Prompt */}
                <View style={[styles.questionCard, { backgroundColor: colors.primary + '11', borderColor: colors.primary }]}>
                    <Text style={[styles.questionText, { color: colors.text }]}>
                        {currentQuestionIndex + 1}. {currentQuestion.question}
                    </Text>
                </View>
                
                {/* Options */}
                <View style={styles.optionsContainer}>
                    {shuffledOptions.map((option, index) => {
                        const isSelected = selectedAnswer === option;
                        return (
                            <TouchableOpacity
                                key={index}
                                style={[
                                    styles.optionButton,
                                    { borderColor: isSelected ? colors.primary : colors.border },
                                    isSelected && { backgroundColor: colors.primary + '22' }
                                ]}
                                onPress={() => handleSelectAnswer(option)}
                            >
                                <Text style={[styles.optionText, { color: colors.text }]}>
                                    {String.fromCharCode(65 + index)}. {option}
                                </Text>
                                {isSelected && <MaterialIcons name="check-circle" size={20} color={colors.primary} style={styles.optionIcon} />}
                            </TouchableOpacity>
                        );
                    })}
                </View>
                
                {/* Navigation Buttons */}
                <View style={styles.navigationContainer}>
                    <TouchableOpacity
                        style={[
                            styles.actionButton, 
                            { 
                                backgroundColor: !selectedAnswer ? colors.secondaryText : colors.primary,
                                flex: 1,
                            }
                        ]}
                        onPress={isLastQuestion ? handleSubmitQuiz : handleNext}
                        disabled={!selectedAnswer}
                    >
                        <MaterialIcons 
                            name={isLastQuestion ? "cloud-upload" : "arrow-forward"} 
                            size={24} 
                            color="#fff" 
                        />
                        <Text style={styles.actionButtonText}>
                            {isLastQuestion ? "Submit Quiz" : "Next Question"}
                        </Text>
                    </TouchableOpacity>
                </View>

            </ScrollView>
        </SafeAreaView>
    );
}

// --- STYLING ---
const styles = StyleSheet.create({
    safeArea: { flex: 1 },
    centeredContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 },
    scrollContent: { padding: 20 },
    errorText: { textAlign: 'center', fontSize: 16 },

    // Active Quiz Styles
    questionCard: {
        padding: 20,
        borderRadius: 15,
        borderWidth: 1,
        marginBottom: 25,
    },
    questionText: {
        fontSize: 18,
        fontWeight: '600',
    },
    optionsContainer: {
        marginBottom: 30,
    },
    optionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 15,
        borderRadius: 12,
        borderWidth: 2,
        marginBottom: 10,
    },
    optionText: {
        flex: 1,
        fontSize: 16,
        fontWeight: '500',
    },
    optionIcon: {
        marginLeft: 10,
    },
    navigationContainer: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
    },
    actionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 15,
        borderRadius: 12,
        shadowOpacity: 0.2,
        shadowRadius: 5,
        elevation: 5,
        minWidth: 180,
    },
    actionButtonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
        marginLeft: 8,
    },
    
    // Results Styles
    resultsCard: {
        padding: 30,
        borderRadius: 20,
        borderWidth: 2,
        alignItems: 'center',
        marginBottom: 30,
    },
    resultsTitle: {
        fontSize: 24,
        fontWeight: 'bold',
        marginTop: 15,
    },
    resultsScore: {
        fontSize: 36,
        fontWeight: '900',
        marginVertical: 10,
    },
    resultsPercentage: {
        fontSize: 18,
        marginBottom: 20,
    },
    reviewTitle: {
        fontSize: 20,
        fontWeight: '700',
        marginBottom: 15,
        paddingLeft: 5,
        flex: 1,
    },
    reviewFilterContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 15,
    },
    filterButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 15,
        paddingVertical: 8,
        borderRadius: 8,
        gap: 5,
    },
    filterButtonText: {
        color: '#fff',
        fontSize: 14,
        fontWeight: '600',
    },
    reviewItem: {
        padding: 15,
        borderRadius: 12,
        borderLeftWidth: 5,
        marginBottom: 15,
    },
    reviewHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 5,
    },
    reviewQuestion: {
        fontSize: 15,
        fontWeight: '600',
        marginBottom: 5,
        flex: 1,
        paddingRight: 10,
    },
    reviewAnswer: {
        fontSize: 14,
        marginTop: 5,
    },
    reviewCorrectAnswer: {
        fontSize: 14,
        marginTop: 5,
        fontStyle: 'italic',
    },
    noIncorrectText: {
        textAlign: 'center',
        fontSize: 16,
        fontStyle: 'italic',
        marginTop: 20,
        padding: 20,
    },
});