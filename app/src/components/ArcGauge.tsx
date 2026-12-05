import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { color } from '../theme/tokens';
import { Text } from './Text';

// A 270-degree sweep (speedometer style), open at the bottom, same radial
// SVG-circle technique as ProgressRing.tsx rather than a new drawing
// approach - only the arc length and start rotation differ.
const ARC_DEGREES = 270;
const START_ROTATION = 135; // leaves a 90deg gap centered at the bottom

type Props = {
  size?: number;
  strokeWidth?: number;
  /** Real obtained score - never a decorative/fake value. */
  value: number;
  max: number;
  trackColor?: string;
  /** Overrides the automatic success/warning/danger-by-ratio color. */
  progressColor?: string;
  /** Centered label under the value, e.g. "Guna Milan". */
  label?: string;
  valueTextVariant?: 'title' | 'display';
};

/** Color communicates real standing at a glance: >=70% of max is treated as
 * strong, >=50% as middling, below that as weak - the same traditional
 * "below half" cutoff Vedic Guna Milan readings use for the 36-point scale,
 * generalized to any max so Bhava/Graha Milan's 30-point gauges use the
 * same bands. */
function colorForRatio(ratio: number): string {
  if (ratio >= 0.7) return color.success;
  if (ratio >= 0.5) return color.gold;
  return color.danger;
}

/**
 * Reusable circular "instrument" gauge for a real X/Y score - the arc
 * equivalent of ProgressRing (which is a full circle), built on the same
 * react-native-svg Circle/strokeDasharray technique.
 */
export function ArcGauge({
  size = 140,
  strokeWidth = 12,
  value,
  max,
  trackColor,
  progressColor,
  label,
  valueTextVariant = 'title',
}: Props) {
  const r = size / 2;
  const radius = r - strokeWidth / 2;
  const circumference = 2 * Math.PI * radius;
  const arcLength = circumference * (ARC_DEGREES / 360);
  const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const resolvedColor = progressColor ?? colorForRatio(ratio);
  const dashOffset = arcLength * (1 - ratio);

  return (
    <View style={styles.wrap}>
      <Svg width={size} height={size}>
        <G rotation={START_ROTATION} originX={r} originY={r}>
          <Circle
            cx={r}
            cy={r}
            r={radius}
            stroke={trackColor ?? color.border}
            strokeWidth={strokeWidth}
            fill="none"
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeLinecap="round"
          />
          <Circle
            cx={r}
            cy={r}
            r={radius}
            stroke={resolvedColor}
            strokeWidth={strokeWidth}
            fill="none"
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
          />
        </G>
      </Svg>
      <View style={[styles.center, { top: size * 0.12 }]} pointerEvents="none">
        <Text variant={valueTextVariant} weight="semibold" style={{ fontVariant: ['tabular-nums'] }}>
          {value}
          <Text variant="bodySm" tone="secondary">/{max}</Text>
        </Text>
        {label ? <Text variant="caption" tone="muted" style={{ marginTop: 2, textAlign: 'center' }}>{label}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  center: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
