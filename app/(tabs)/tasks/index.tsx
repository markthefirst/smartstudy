// D:\New folder (3)\smartstudy\app\(tabs)\tasks\index.tsx
import { FIREBASE_AUTH, FIREBASE_DB } from '@/constants/firebaseConfig';
import { useTheme } from '@/context/ThemeContext';
import { MaterialIcons } from '@expo/vector-icons';
import { format, isPast, isThisWeek, isToday, isTomorrow } from 'date-fns';
import { router, useNavigation } from 'expo-router';
import { collection, doc, onSnapshot, orderBy, query, updateDoc, where } from 'firebase/firestore';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// --- TYPE DEFINITIONS ---
type TaskItem = {
    id: string;
    title: string;
    description?: string;
    deadline: Date | null;
    priority: 'High' | 'Medium' | 'Low';
    isCompleted: boolean;
    category?: string;
};

type FilterType = 'all' | 'active' | 'completed' | 'today' | 'week' | 'overdue';
type SortType = 'deadline' | 'priority' | 'created';

// --- HELPER FUNCTIONS ---
const getPriorityColor = (priority: TaskItem['priority']): string => {
    switch (priority) {
        case 'High': return '#e74c3c';
        case 'Medium': return '#f39c12';
        case 'Low': return '#2ecc71';
        default: return '#7f8c8d';
    }
};

const getPriorityValue = (priority: TaskItem['priority']): number => {
    switch (priority) {
        case 'High': return 3;
        case 'Medium': return 2;
        case 'Low': return 1;
        default: return 0;
    }
};

const getDeadlineLabel = (deadline: Date | null): { text: string; color: string; urgent: boolean } => {
    if (!deadline) return { text: 'No Deadline', color: '#7f8c8d', urgent: false };
    
    if (isPast(deadline) && !isToday(deadline)) {
        return { text: 'Overdue', color: '#e74c3c', urgent: true };
    }
    if (isToday(deadline)) {
        return { text: 'Today', color: '#e67e22', urgent: true };
    }
    if (isTomorrow(deadline)) {
        return { text: 'Tomorrow', color: '#f39c12', urgent: false };
    }
    if (isThisWeek(deadline)) {
        return { text: format(deadline, 'EEE'), color: '#3498db', urgent: false };
    }
    
    return { text: format(deadline, 'MMM dd'), color: '#95a5a6', urgent: false };
};

// --- COMPONENTS ---

// Task List Item Component with enhanced features
const TaskItemComponent = ({ item, colors, onToggle }: { item: TaskItem, colors: any, onToggle: (id: string) => void }) => {
    const deadlineInfo = getDeadlineLabel(item.deadline);
    const priorityColor = getPriorityColor(item.priority);
    const textStyle = item.isCompleted ? styles.completedText : { color: colors.text };

    return (
        <TouchableOpacity 
            style={[
                styles.taskItem, 
                { 
                    backgroundColor: colors.card, 
                    borderColor: colors.border,
                    borderLeftWidth: 4,
                    borderLeftColor: item.isCompleted ? colors.secondaryText : priorityColor
                }
            ]}
            onPress={() => router.push(`/tasks/${item.id}` as any)}
            onLongPress={() => onToggle(item.id)}
        >
            {/* Checkbox */}
            <TouchableOpacity 
                style={styles.checkbox}
                onPress={() => onToggle(item.id)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
                <MaterialIcons 
                    name={item.isCompleted ? "check-circle" : "radio-button-unchecked"} 
                    size={24} 
                    color={item.isCompleted ? colors.success : colors.secondaryText} 
                />
            </TouchableOpacity>

            <View style={styles.content}>
                <Text style={[styles.taskTitle, textStyle]} numberOfLines={1}>
                    {item.title}
                </Text>
                
                <View style={styles.infoRow}>
                    {deadlineInfo.urgent && (
                        <MaterialIcons 
                            name="warning" 
                            size={14} 
                            color={deadlineInfo.color} 
                            style={{ marginRight: 4 }}
                        />
                    )}
                    <MaterialIcons 
                        name="access-time" 
                        size={14} 
                        color={deadlineInfo.color} 
                    />
                    <Text style={[styles.deadlineText, { color: deadlineInfo.color, marginLeft: 5 }]}>
                        {deadlineInfo.text}
                    </Text>
                    
                    {item.category && (
                        <>
                            <MaterialIcons 
                                name="label" 
                                size={14} 
                                color={colors.secondaryText} 
                                style={{ marginLeft: 10 }}
                            />
                            <Text style={[styles.categoryText, { color: colors.secondaryText, marginLeft: 3 }]}>
                                {item.category}
                            </Text>
                        </>
                    )}
                </View>
            </View>

            <View style={[styles.priorityIndicator, { backgroundColor: priorityColor }]} />
        </TouchableOpacity>
    );
};

// Filter Chip Component
const FilterChip = ({ 
    label, 
    isActive, 
    onPress, 
    icon, 
    colors,
    count 
}: { 
    label: string; 
    isActive: boolean; 
    onPress: () => void; 
    icon: string;
    colors: any;
    count?: number;
}) => (
    <TouchableOpacity
        style={[
            styles.filterChip,
            {
                backgroundColor: isActive ? colors.primary : colors.card,
                borderColor: isActive ? colors.primary : colors.border,
            }
        ]}
        onPress={onPress}
    >
        <MaterialIcons 
            name={icon as any} 
            size={16} 
            color={isActive ? '#fff' : colors.text} 
        />
        <Text style={[styles.filterChipText, { color: isActive ? '#fff' : colors.text }]}>
            {label}
        </Text>
        {count !== undefined && count > 0 && (
            <View style={[styles.countBadge, { backgroundColor: isActive ? '#fff' : colors.primary }]}>
                <Text style={[styles.countText, { color: isActive ? colors.primary : '#fff' }]}>
                    {count}
                </Text>
            </View>
        )}
    </TouchableOpacity>
);

// --- MAIN SCREEN COMPONENT ---

const TasksIndexScreen = () => {
    const { colors } = useTheme();
    const navigation = useNavigation();
    const user = FIREBASE_AUTH.currentUser;

    const [tasks, setTasks] = useState<TaskItem[]>([]);
    const [filteredTasks, setFilteredTasks] = useState<TaskItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [activeFilter, setActiveFilter] = useState<FilterType>('all');
    const [sortBy, setSortBy] = useState<SortType>('deadline');

    // --- Header Configuration with Sort Menu ---
    useLayoutEffect(() => {
        navigation.setOptions({
            headerTitle: "My Tasks",
            headerRight: () => (
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <TouchableOpacity 
                        onPress={() => {
                            Alert.alert(
                                "Sort By",
                                "Choose sorting method",
                                [
                                    { text: "Deadline", onPress: () => setSortBy('deadline') },
                                    { text: "Priority", onPress: () => setSortBy('priority') },
                                    { text: "Created Date", onPress: () => setSortBy('created') },
                                    { text: "Cancel", style: "cancel" }
                                ]
                            );
                        }} 
                        style={{ marginRight: 15 }}
                    >
                        <MaterialIcons name="sort" size={24} color={colors.primary} />
                    </TouchableOpacity>
                    <TouchableOpacity 
                        onPress={() => router.push('/tasks/create' as any)} 
                        style={{ marginRight: 15 }}
                    >
                        <MaterialIcons name="add" size={26} color={colors.primary} />
                    </TouchableOpacity>
                </View>
            ),
        });
    }, [colors, navigation, sortBy]);

    // --- Data Fetching (Real-time Listener) ---
    useEffect(() => {
        if (!user) {
            setError("User not authenticated. Please log in.");
            setLoading(false);
            return;
        }

        const q = query(
            collection(FIREBASE_DB, 'tasks'),
            where("userId", "==", user.uid),
            orderBy('createdAt', 'desc')
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            try {
                const fetchedTasks: TaskItem[] = snapshot.docs.map(doc => {
                    const data = doc.data();
                    const firestoreDeadline = data.dueDate?.toDate() || data.deadline?.toDate();
                    const isValidDate = firestoreDeadline instanceof Date && !isNaN(firestoreDeadline.getTime());

                    return {
                        id: doc.id,
                        title: data.title || 'Untitled Task',
                        description: data.description || '',
                        deadline: isValidDate ? firestoreDeadline : null,
                        priority: data.priority || 'Medium',
                        isCompleted: data.isCompleted || false,
                        category: data.category || '',
                    };
                });
                setTasks(fetchedTasks);
                setError(null);
            } catch (err) {
                console.error("Error processing snapshot:", err);
                setError("Failed to load tasks. Check Firebase connection.");
            } finally {
                setLoading(false);
            }
        }, (dbError) => {
            console.error("Firebase Snapshot Error:", dbError);
            setError("Real-time connection error. Data may be out of date.");
            setLoading(false);
        });

        return () => unsubscribe();
    }, [user]);

    // --- Filter and Sort Tasks ---
    useEffect(() => {
        let filtered = [...tasks];

        // Apply filters
        switch (activeFilter) {
            case 'active':
                filtered = filtered.filter(t => !t.isCompleted);
                break;
            case 'completed':
                filtered = filtered.filter(t => t.isCompleted);
                break;
            case 'today':
                filtered = filtered.filter(t => t.deadline && isToday(t.deadline));
                break;
            case 'week':
                filtered = filtered.filter(t => t.deadline && isThisWeek(t.deadline));
                break;
            case 'overdue':
                filtered = filtered.filter(t => t.deadline && isPast(t.deadline) && !isToday(t.deadline) && !t.isCompleted);
                break;
        }

        // Apply sorting
        filtered.sort((a, b) => {
            if (sortBy === 'priority') {
                return getPriorityValue(b.priority) - getPriorityValue(a.priority);
            } else if (sortBy === 'deadline') {
                if (!a.deadline) return 1;
                if (!b.deadline) return -1;
                return a.deadline.getTime() - b.deadline.getTime();
            }
            return 0; // 'created' - already sorted by createdAt from query
        });

        setFilteredTasks(filtered);
    }, [tasks, activeFilter, sortBy]);

    // --- Toggle Task Completion ---
    const handleToggleTask = async (taskId: string) => {
        try {
            const task = tasks.find(t => t.id === taskId);
            if (!task) return;

            await updateDoc(doc(FIREBASE_DB, 'tasks', taskId), {
                isCompleted: !task.isCompleted
            });
        } catch (error) {
            console.error("Error toggling task:", error);
            Alert.alert("Error", "Failed to update task status.");
        }
    };

    // --- Get counts for filter badges ---
    const getFilterCounts = () => ({
        all: tasks.length,
        active: tasks.filter(t => !t.isCompleted).length,
        completed: tasks.filter(t => t.isCompleted).length,
        today: tasks.filter(t => t.deadline && isToday(t.deadline)).length,
        week: tasks.filter(t => t.deadline && isThisWeek(t.deadline)).length,
        overdue: tasks.filter(t => t.deadline && isPast(t.deadline) && !isToday(t.deadline) && !t.isCompleted).length,
    });

    const counts = getFilterCounts();
    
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
                <Text style={{ color: colors.danger, fontSize: 16 }}>Error: {error}</Text>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
            {/* Filter Bar */}
            <View style={[styles.filterBar, { backgroundColor: colors.background, borderBottomColor: colors.border }]}>
                <FlatList
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    data={[
                        { key: 'all', label: 'All', icon: 'list', count: counts.all },
                        { key: 'active', label: 'Active', icon: 'radio-button-unchecked', count: counts.active },
                        { key: 'completed', label: 'Done', icon: 'check-circle', count: counts.completed },
                        { key: 'today', label: 'Today', icon: 'today', count: counts.today },
                        { key: 'week', label: 'This Week', icon: 'date-range', count: counts.week },
                        { key: 'overdue', label: 'Overdue', icon: 'warning', count: counts.overdue },
                    ]}
                    keyExtractor={(item) => item.key}
                    renderItem={({ item }) => (
                        <FilterChip
                            label={item.label}
                            isActive={activeFilter === item.key}
                            onPress={() => setActiveFilter(item.key as FilterType)}
                            icon={item.icon}
                            colors={colors}
                            count={item.count}
                        />
                    )}
                    contentContainerStyle={styles.filterContent}
                />
            </View>

            <FlatList
                data={filteredTasks}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => <TaskItemComponent item={item} colors={colors} onToggle={handleToggleTask} />}
                contentContainerStyle={filteredTasks.length === 0 ? styles.emptyContainer : styles.listContent}
                ListEmptyComponent={() => (
                    <View style={styles.emptyContainer}>
                        <MaterialIcons 
                            name={activeFilter === 'completed' ? 'inbox' : 'event-available'} 
                            size={60} 
                            color={colors.secondaryText} 
                        />
                        <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
                            {activeFilter === 'all' && "No tasks yet. Tap '+' to create one!"}
                            {activeFilter === 'active' && "No active tasks. Great job!"}
                            {activeFilter === 'completed' && "No completed tasks yet."}
                            {activeFilter === 'today' && "No tasks due today."}
                            {activeFilter === 'week' && "No tasks due this week."}
                            {activeFilter === 'overdue' && "No overdue tasks. You're on track!"}
                        </Text>
                    </View>
                )}
            />
        </SafeAreaView>
    );
};

export default TasksIndexScreen;

// --- STYLING ---

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
    },
    centeredContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    filterBar: {
        borderBottomWidth: 1,
        paddingVertical: 10,
    },
    filterContent: {
        paddingHorizontal: 10,
    },
    filterChip: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 20,
        borderWidth: 1,
        marginHorizontal: 4,
        gap: 4,
    },
    filterChipText: {
        fontSize: 13,
        fontWeight: '600',
    },
    countBadge: {
        minWidth: 20,
        height: 20,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: 4,
        paddingHorizontal: 6,
    },
    countText: {
        fontSize: 11,
        fontWeight: 'bold',
    },
    listContent: {
        padding: 10,
    },
    emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingTop: 50,
        paddingHorizontal: 30,
    },
    emptyText: {
        fontSize: 16,
        marginTop: 15,
        textAlign: 'center',
    },
    taskItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 15,
        borderRadius: 12,
        marginBottom: 10,
        borderWidth: 1,
        shadowOpacity: 0.1,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 2 },
        elevation: 2,
    },
    checkbox: {
        marginRight: 12,
    },
    content: {
        flex: 1,
    },
    taskTitle: {
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 4,
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
    },
    deadlineText: {
        fontSize: 13,
        fontWeight: '500',
    },
    categoryText: {
        fontSize: 12,
    },
    priorityIndicator: {
        width: 6,
        height: 6,
        borderRadius: 3,
        marginLeft: 8,
    },
    completedText: {
        textDecorationLine: 'line-through',
        opacity: 0.5,
    }
});