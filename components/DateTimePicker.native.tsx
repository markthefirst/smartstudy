import React, { useState } from 'react';
import { 
    View, 
    Text, 
    Platform, 
    TouchableOpacity, 
    StyleSheet, 
    Button 
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { MaterialIcons } from '@expo/vector-icons';

// Define the component props
interface DateTimePickerProps {
  label: string;
  date: Date;
  onChange: (newDate: Date) => void;
}

const PlatformDatePicker: React.FC<DateTimePickerProps> = ({ label, date, onChange }) => {
  const [show, setShow] = useState(false);

  const handleDateChange = (event: any, selectedDate?: Date) => {
    const currentDate = selectedDate || date;
    
    // Hide the picker instantly on Android, keep it open on iOS
    setShow(Platform.OS === 'ios'); 
    
    if (selectedDate) {
      onChange(currentDate);
    }
  };

  const showPicker = () => {
    setShow(true);
  };

  const formatDate = (d: Date) => {
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      
      {/* Button to trigger the date picker */}
      <TouchableOpacity onPress={showPicker} style={styles.inputContainer}>
        <Text style={styles.inputText}>{formatDate(date)}</Text>
        <MaterialIcons name="calendar-today" size={20} color="#3498db" />
      </TouchableOpacity>

      {/* Show the picker conditionally */}
      {(show || Platform.OS === 'ios') && (
        <DateTimePicker
          testID="dateTimePicker"
          value={date}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'} // Use spinner on iOS for better UX
          onChange={handleDateChange}
          minimumDate={new Date()} // Prevent picking dates in the past
        />
      )}
      
      {/* On iOS, we need an extra "Done" button since the picker is always visible */}
      {Platform.OS === 'ios' && show && (
        <View style={{ marginTop: 10 }}>
            <Button title="Done" onPress={() => setShow(false)} />
        </View>
      )}

    </View>
  );
};

export default PlatformDatePicker;

const styles = StyleSheet.create({
  container: {
    marginBottom: 20,
  },
  label: { 
    fontSize: 16, 
    fontWeight: '500', 
    marginTop: 5, 
    marginBottom: 5, 
    color: '#34495e',
  },
  inputContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#bdc3c7',
    borderRadius: 8,
    padding: 10,
  },
  inputText: {
    fontSize: 16,
    color: '#34495e',
  },
});