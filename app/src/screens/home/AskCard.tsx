import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { Send, Sparkles } from 'lucide-react-native';
import { Text } from '../../components/Text';
import { Card } from '../../components/Card';
import { IconBadge } from '../../components/IconBadge';
import { color, featureTint, radius, spacing } from '../../theme/tokens';
import { RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

function useAsk() {
  const navigation = useNavigation<Nav>();
  // The question is sent straight away - the user already chose to ask it.
  return (question: string) => {
    const q = question.trim();
    if (q) navigation.navigate('AssistantChat', { prefillMessage: q, autoSend: true });
  };
}

/** The "Ask about..." bar at the top of Home: type a question, send, and the AI chat opens and answers it. */
export function AskBar() {
  const { t } = useTranslation();
  const ask = useAsk();
  const [text, setText] = useState('');
  const canSend = text.trim().length > 0;
  const submit = () => { ask(text); setText(''); };
  return (
    <View style={styles.bar}>
      <TextInput
        value={text}
        onChangeText={setText}
        onSubmitEditing={submit}
        returnKeyType="send"
        placeholder={t('home.ask.placeholder')}
        placeholderTextColor="#8A8FA8"
        style={styles.input}
        accessibilityLabel={t('home.ask.placeholder')}
      />
      <Pressable
        onPress={submit}
        disabled={!canSend}
        accessibilityRole="button"
        accessibilityLabel={t('home.ask.send')}
        style={[styles.send, !canSend && { opacity: 0.45 }]}
      >
        <LinearGradient colors={['#7C5CFF', '#C04BD6']} style={StyleSheet.absoluteFill} />
        <Send size={16} color="#fff" />
      </Pressable>
    </View>
  );
}

/** A few ready-made questions; tapping one opens the AI chat and asks it. */
export function QuestionsForYouCard() {
  const { t } = useTranslation();
  const ask = useAsk();
  return (
    <Card elevated tint={featureTint.tarot}>
      <View style={styles.head}>
        <IconBadge icon={Sparkles} tint={featureTint.tarot} size={36} />
        <Text variant="subtitle" weight="semibold" style={{ marginLeft: spacing.sm }}>{t('home.ask.title')}</Text>
      </View>
      {(['q1', 'q2', 'q3'] as const).map((k) => (
        <Pressable key={k} onPress={() => ask(t(`home.ask.${k}`))} accessibilityRole="button" style={styles.row}>
          <Text variant="bodySm" style={{ flex: 1 }}>{t(`home.ask.${k}`)}</Text>
          <View style={styles.arrow}><Send size={14} color={color.accent} /></View>
        </Pressable>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.96)', borderRadius: radius.pill,
    paddingLeft: spacing.md, paddingRight: 6, height: 50, marginBottom: spacing.md,
  },
  input: { flex: 1, fontSize: 15, color: '#1B1E33', paddingVertical: 0, outlineStyle: 'none' as any },
  send: { width: 38, height: 38, borderRadius: 19, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  row: {
    flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm, paddingVertical: spacing.sm, paddingHorizontal: spacing.md,
    borderRadius: radius.lg, backgroundColor: 'rgba(120,110,230,0.14)', borderWidth: 1, borderColor: 'rgba(190,205,255,0.10)',
  },
  arrow: {
    width: 32, height: 32, borderRadius: 16, marginLeft: spacing.sm, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: color.accentBorder,
  },
});
