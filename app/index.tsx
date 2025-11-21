
import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, ActivityIndicator , Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons, FontAwesome } from '@expo/vector-icons';
import { FIREBASE_AUTH, FIREBASE_DB } from '../constants/firebaseConfig';
import { 
    collection, 
    query, 
    where, 
    orderBy, 
    limit, 
    getDocs,
    doc,        
    updateDoc     
} from 'firebase/firestore';
import { router } from 'expo-router';
import { signOut } from 'firebase/auth';
import { useTheme, ThemeColors } from '@/context/ThemeContext'; 




// --- TYPE DEFINITIONS ---

export type TaskItem = {
    id: string;
    title: string;
    deadline: Date;
    priority: 'High' | 'Medium' | 'Low';
    isCompleted: boolean;
};

export type ActivityItem = {
    id: string;
    type: 'Task' | 'Note' | 'Flashcard'; 
    title: string;
    timestamp: Date; 
    icon: keyof typeof MaterialIcons.glyphMap; 
    color: string; 
};

// --- HELPER FUNCTIONS ---

const formatDate = (date: Date): string => {
    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
    });
};

const getPriorityColor = (priority: TaskItem['priority']): string => {
    switch (priority) {
        case 'High': return '#e74c3c'; // Red
        case 'Medium': return '#f39c12'; // Orange
        case 'Low': return '#2ecc71'; // Green
        default: return '#7f8c8d';
    }
};

// --- COMPONENTS ---

// 1. Header Component (Themed & Functional)
const Header = () => {
    const { colors } = useTheme(); // No need for theme/toggleTheme here anymore
    const user = FIREBASE_AUTH.currentUser;
    const displayName = user?.displayName?.split(' ')[0] || 'User';

    const handleLogout = async () => {
        try {
            await signOut(FIREBASE_AUTH);
            router.replace('/login');
        } catch (error) {
            console.error("Error signing out:", error);
            alert("Logout failed. Please try again.");
        }
    };

    // Handler to navigate to the new profile screen
    const handleProfilePress = () => {
        router.push('/profile'); // Navigates to app/(tabs)/profile.tsx
    };

    return (
        <View style={styles.header}>
            <Text style={[styles.greetingText, { color: colors.text }]}>Hello, {displayName}!</Text>
            <View style={styles.headerActions}>
                
                {/* ★ PROFILE BUTTON (Links to Profile.tsx) ★ */}
                <TouchableOpacity style={styles.profileButton} onPress={handleProfilePress}>
                    <MaterialIcons 
                        name="account-circle" 
                        size={28} 
                        color={colors.primary} 
                    />
                </TouchableOpacity>

                <TouchableOpacity style={styles.profileButton} onPress={handleLogout}>
                    <MaterialIcons name="logout" size={24} color={colors.danger} />
                </TouchableOpacity>
            </View>
        </View>
    );
};

// 2. Upcoming Tasks Section (Themed)
const UpcomingTasksSection = ({ tasks, loading, onComplete, colors }: { 
    tasks: TaskItem[], 
    loading: boolean, 
    onComplete: (taskId: string) => void,
    colors: ThemeColors // ★ FIX: Use ThemeColors type
}) => {
    if (loading) {
        return (
            <View style={[styles.card, { backgroundColor: colors.card }]}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={[styles.emptyStateText, { color: colors.secondaryText }]}>Loading tasks...</Text>
            </View>
        );
    }

    return (
        <View style={[styles.card, { backgroundColor: colors.card }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Upcoming Tasks</Text>
            {tasks.length === 0 ? (
                <View style={styles.emptyState}>
                    <Text style={[styles.emptyStateText, { color: colors.secondaryText }]}>You are all caught up!</Text>
                    <Text style={[styles.emptyStateSubText, { color: colors.secondaryText }]}>No upcoming tasks found.</Text>
                </View>
            ) : (
                tasks.map(task => (
                    <View key={task.id} style={styles.taskItem}>
                        <View style={[styles.priorityMarker, { backgroundColor: getPriorityColor(task.priority) }]} />
                        <View style={styles.taskText}>
                            <Text style={[styles.taskTitle, { color: colors.text }]}>{task.title}</Text>
                            <Text style={[styles.taskSubtitle, { color: colors.secondaryText }]}>
                                Due: {formatDate(task.deadline)} • Priority: {task.priority}
                            </Text>
                        </View>
                        <TouchableOpacity 
                            style={styles.completeButton} 
                            onPress={() => onComplete(task.id)}
                        >
                            <MaterialIcons name="done" size={24} color={colors.primary} />
                        </TouchableOpacity>
                    </View>
                ))
            )}
        </View>
    );
};

// 3. Recent Activity Section (Themed)
const RecentActivitySection = ({ activity, loading, colors }: { 
    activity: ActivityItem[], 
    loading: boolean,
    colors: ThemeColors // ★ FIX: Use ThemeColors type
}) => {
    if (loading) {
        return (
            <View style={[styles.card, { backgroundColor: colors.card }]}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={[styles.emptyStateText, { color: colors.secondaryText }]}>Loading activity...</Text>
            </View>
        );
    }

    if (activity.length === 0) {
        return (
            <View style={[styles.card, { backgroundColor: colors.card }]}>
                <Text style={[styles.cardTitle, { color: colors.text }]}>Recent Activity</Text>
                <View style={styles.emptyState}>
                    <Text style={[styles.emptyStateText, { color: colors.secondaryText }]}>No recent activity yet.</Text>
                    <Text style={[styles.emptyStateSubText, { color: colors.secondaryText }]}>Complete a task or create a note!</Text>
                </View>
            </View>
        );
    }

    return (
        <View style={[styles.card, { backgroundColor: colors.card }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Recent Activity</Text>
            {activity.map((item) => (
                <View key={item.id} style={styles.activityItem}>
                    <View style={[styles.activityIconContainer, { backgroundColor: item.color }]}>
                        <MaterialIcons name={item.icon} size={20} color="#fff" />
                    </View>
                    <View style={styles.activityText}>
                        <Text style={[styles.activityTitle, { color: colors.text }]}>{item.title}</Text>
                        <Text style={[styles.activitySubtitle, { color: colors.secondaryText }]}>
                            {item.type} completed • {formatDate(item.timestamp)}
                        </Text>
                    </View>
                </View>
            ))}
        </View>
    );
};


// --- MAIN HOME SCREEN COMPONENT ---

const HomeScreen = () => {
    const { colors } = useTheme(); 
    const user = FIREBASE_AUTH.currentUser;
    const [upcomingTasks, setUpcomingTasks] = useState<TaskItem[]>([]);
    const [loadingTasks, setLoadingTasks] = useState(true);
    const [recentActivity, setRecentActivity] = useState<ActivityItem[]>([]);
    const [loadingActivity, setLoadingActivity] = useState(true);

    // Function to fetch Upcoming Tasks
    const fetchTasks = async () => {
        if (!user) {
            setLoadingTasks(false);
            return;
        }

        try {
            const tasksRef = collection(FIREBASE_DB, 'tasks');
            
            const q = query(
                tasksRef,
                where('userId', '==', user.uid),
                where('isCompleted', '==', false),
                orderBy('deadline', 'asc'),
                limit(3)
            );

            const snapshot = await getDocs(q);
            const tasksList = snapshot.docs.map(doc => {
                const data = doc.data();
                return {
                    id: doc.id,
                    title: data.title,
                    deadline: data.deadline.toDate(),
                    priority: data.priority,
                    isCompleted: data.isCompleted,
                } as TaskItem;
            });
            setUpcomingTasks(tasksList);

        } catch (error) {
            console.error("Error fetching tasks:", error);
        } finally {
            setLoadingTasks(false);
        }
    };

    // Function to fetch Recent Activity
    const fetchRecentActivity = async () => {
        if (!user) {
            setLoadingActivity(false);
            return;
        }

        try {
            const tasksRef = collection(FIREBASE_DB, 'tasks');
            
            const completedTasksQuery = query(
                tasksRef,
                where('userId', '==', user.uid),
                where('isCompleted', '==', true), 
                orderBy('completionDate', 'desc'),
                limit(3)
            );

            const tasksSnapshot = await getDocs(completedTasksQuery);
            
            const taskActivities: ActivityItem[] = tasksSnapshot.docs.map(doc => {
                const data = doc.data();
                const timestamp = data.completionDate ? data.completionDate.toDate() : new Date();

                return {
                    id: doc.id,
                    type: 'Task',
                    title: data.title,
                    timestamp: timestamp, 
                    icon: 'check-circle', 
                    color: '#2ecc71',
                };
            });
            
            setRecentActivity(taskActivities);
            
        } catch (error) {
            console.error("Error fetching recent activity:", error);
        } finally {
            setLoadingActivity(false);
        }
    };


    // Function to handle task completion
    const completeTask = async (taskId: string) => {
        try {
            const taskDocRef = doc(FIREBASE_DB, 'tasks', taskId);
            
            await updateDoc(taskDocRef, {
                isCompleted: true,
                completionDate: new Date(), 
            });

            // Refresh the UI by re-running both fetch functions
            fetchTasks(); 
            fetchRecentActivity(); 

        } catch (error) {
            console.error("Error completing task:", error);
            alert("Failed to complete task. Check your network or Firebase Security Rules.");
        }
    };


    // useEffect to run both queries when the user state is available
    useEffect(() => {
        fetchTasks();
        fetchRecentActivity();
    }, [user]); 

    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
            <ScrollView style={styles.container}>
                <Header />
                
                <UpcomingTasksSection 
                    tasks={upcomingTasks} 
                    loading={loadingTasks} 
                    onComplete={completeTask} 
                    colors={colors} 
                />
                
                <RecentActivitySection 
                    activity={recentActivity} 
                    loading={loadingActivity} 
                    colors={colors} 
                />
                
                {/* Placeholder for other sections (Themed) */}
                <View style={[styles.card, { backgroundColor: colors.card }]}>
                    <Text style={[styles.cardTitle, { color: colors.text }]}>Study Tools</Text>
                    <Text style={[styles.emptyStateText, { color: colors.secondaryText }]}>Notes, Flashcards, and Quiz sections go here.</Text>
                </View>

            </ScrollView>
        </SafeAreaView>
    );
};

export default HomeScreen;

// --- STYLING ---

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        // Background color handled by theme context
    },
    container: {
        flex: 1,
        padding: 20,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    greetingText: {
        fontSize: 24,
        fontWeight: 'bold',
        // color handled by theme context
    },
    headerActions: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    profileButton: {
        padding: 5,
        marginLeft: 10,
    },
    card: {
        // Background color handled by theme context
        borderRadius: 12,
        padding: 15,
        marginBottom: 20,
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.1,
                shadowRadius: 4,
            },
            android: {
                elevation: 3,
            },
            web: {
                // Use CSS box-shadow format on Web
                boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
            }
        }),
    },
    
    cardTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 10,
        // color handled by theme context
    },
    emptyState: {
        paddingVertical: 10,
        alignItems: 'center',
    },
    emptyStateText: {
        fontSize: 16,
        // color handled by theme context
        fontWeight: '500',
    },
    emptyStateSubText: {
        fontSize: 14,
        // color handled by theme context
        marginTop: 5,
    },
    // Task Item Styles
    taskItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#ecf0f1', // Use a light divider color
    },
    priorityMarker: {
        width: 6,
        height: '100%',
        marginRight: 10,
        borderRadius: 3,
    },
    taskText: {
        flex: 1,
        paddingRight: 10,
    },
    taskTitle: {
        fontSize: 16,
        fontWeight: '600',
        // color handled by theme context
    },
    taskSubtitle: {
        fontSize: 12,
        // color handled by theme context
        marginTop: 2,
    },
    completeButton: {
        padding: 5,
        marginLeft: 10,
    },
    // Activity Item Styles
    activityItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#ecf0f1', // Use a light divider color
    },
    activityIconContainer: {
        width: 36,
        height: 36,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 10,
    },
    activityText: {
        flex: 1,
    },
    activityTitle: {
        fontSize: 16,
        fontWeight: '600',
        // color handled by theme context
    },
    activitySubtitle: {
        fontSize: 12,
        // color handled by theme context
        marginTop: 2,
    },
});  