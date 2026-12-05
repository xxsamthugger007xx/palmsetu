import React from 'react';
import { StyleSheet, TextInput as RNTextInput } from 'react-native';
import { typography } from '../theme/tokens';

/** The app's text field: React Native's TextInput in Inter, matching components/Text (the bare one would use the phone's font). */
export function TextInput({ style, ...rest }: React.ComponentProps<typeof RNTextInput>) {
  const weight = String(StyleSheet.flatten(style)?.fontWeight ?? '400');
  const fontFamily = weight === '600' || weight === '700' || weight === 'bold'
    ? typography.fontFamily.semibold
    : weight === '500' ? typography.fontFamily.medium : typography.fontFamily.regular;
  return <RNTextInput {...rest} style={[{ fontFamily }, style]} />;
}
