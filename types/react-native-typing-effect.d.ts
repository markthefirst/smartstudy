declare module 'react-native-typing-effect' {
  import React from 'react';
  import { TextStyle } from 'react-native';

  interface TypingTextProps {
    text: string;
    speed?: number;
    textStyle?: TextStyle;
    blinkCursor?: boolean;
  }

  const TypingText: React.FC<TypingTextProps>;
  export default TypingText;
}
