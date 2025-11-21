import PlatformDatePicker from './DateTimePicker.native'; // Import the native version first

// We export the imported component.
// On web, React Native will automatically swap the import above 
// with './DateTimePicker.web' during compilation.
export default PlatformDatePicker;