import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Home, ScanLine, Compass, Leaf, User, Heart, LucideIcon } from 'lucide-react-native';
import { Text } from './Text';
import { color, radius, spacing } from '../theme/tokens';
import { MainTabParamList } from '../navigation/types';

const TAB_ICON: Record<keyof MainTabParamList, LucideIcon> = {
  Home: Home,
  PalmScan: ScanLine,
  Discover: Compass,
  Wellness: Leaf,
  Match: Heart,
  Profile: User,
};

/** A tab's icon+label - purely the content. The active-state capsule
 * itself is a single element that SLIDES between tabs (see `Indicator`
 * below), not something each icon owns and fades in/out independently. */
function NavLabel({ focused, label, Icon }: { focused: boolean; label: string; Icon: LucideIcon }) {
  return (
    <View style={styles.labelColumn}>
      <Icon size={18} color={focused ? color.onPrimary : color.textMuted} strokeWidth={focused ? 2.25 : 1.75} />
      {/* Six tabs share a phone's width: one line each, never wrapping out of the bar. */}
      <Text
        variant="caption"
        weight={focused ? 'semibold' : 'regular'}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.85}
        maxFontSizeMultiplier={1.15}
        style={{ color: focused ? color.onPrimary : color.textMuted, marginTop: 2, fontSize: 11, lineHeight: 15 }}
      >
        {label}
      </Text>
    </View>
  );
}

type TabLayout = { x: number; width: number };

/**
 * The one floating capsule highlight, slid (translateX) and resized
 * (width) to whichever tab is currently active - the actual fix for "it
 * should float when I slide to other tabs": previously each tab rendered
 * its OWN capsule that independently faded in/out in place, which reads
 * as a highlight appearing/disappearing rather than one continuous shape
 * gliding across the bar. Also lifts slightly (translateY) while moving,
 * matching the reference's "floats up" look.
 */
function Indicator({ layout }: { layout: TabLayout | null }) {
  const [translateX] = useState(() => new Animated.Value(0));
  const [width] = useState(() => new Animated.Value(0));
  const [lift] = useState(() => new Animated.Value(0));
  const hasPositioned = useRef(false);

  useEffect(() => {
    if (!layout) return;
    const firstPlacement = !hasPositioned.current;
    hasPositioned.current = true;
    if (firstPlacement) {
      // Snap into place on the very first measurement (app launch) -
      // nothing to slide FROM yet, so animating would just be a pointless
      // grow-from-zero on mount.
      translateX.setValue(layout.x);
      width.setValue(layout.width);
      return;
    }
    // All three share useNativeDriver: false - `width` can never be
    // native-driven (it isn't a transform), and RN requires every animated
    // style property on the SAME view to use one consistent driver, not a
    // mix. `translateX`/`translateY` lose native-driver smoothness here,
    // but a mismatched driver crashes instead of just running non-native,
    // so correctness wins over that last bit of performance.
    //
    // Explicit timing (not spring) - a fast-converging spring between two
    // adjacent tabs can resolve in under ~80ms, which reads as a snap/jump
    // rather than a visible glide. A fixed 260ms eased timing guarantees
    // the bubble is always genuinely seen travelling across the distance,
    // regardless of how close together the two tabs are.
    Animated.parallel([
      Animated.timing(translateX, { toValue: layout.x, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
      Animated.timing(width, { toValue: layout.width, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
      Animated.sequence([
        Animated.timing(lift, { toValue: 1, duration: 130, easing: Easing.out(Easing.quad), useNativeDriver: false }),
        Animated.timing(lift, { toValue: 0, duration: 180, easing: Easing.in(Easing.quad), useNativeDriver: false }),
      ]),
    ]).start();
  }, [layout, translateX, width, lift]);

  if (!layout) return null;
  const translateY = lift.interpolate({ inputRange: [0, 1], outputRange: [0, -6] });

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.indicatorWrap, { width, transform: [{ translateX }, { translateY }] }]}
    >
      {/* Soft neon glow, contained within the capsule's own bounds (the
       * BlurView parent clips anything beyond it anyway) - a faint, larger,
       * blurred-looking halo sitting just behind the gradient fill, not a
       * second independent background layer. */}
      <View pointerEvents="none" style={styles.indicatorGlow} />
      <LinearGradient
        colors={[color.primary, color.primaryDeep]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.indicatorFill}
      />
    </Animated.View>
  );
}

/**
 * Palm Setu's floating glass-capsule bottom navigation bar - a fully
 * custom `tabBar` render (not just restyled tabBarStyle/tabBarIcon
 * options), so the capsule shape and the sliding active-indicator are all
 * under direct control. It renders generically off whatever tabs
 * MainTabs defines (Home / Palm Scan / Discover / Wellness / Match /
 * Profile, as of the Palm Setu Marriage Compatibility tab) via TAB_ICON
 * below, rather than hardcoding a fixed set - adding a tab is just a new
 * TAB_ICON entry plus the Tabs.Screen in RootNavigator.tsx.
 *
 * Rendered once by the root navigator OUTSIDE every screen's own
 * ScrollView (see RootNavigator.tsx - MainTabs' `tabBar` prop), absolutely
 * positioned relative to the screen rather than any scrollable content -
 * so it never moves, flickers, or re-mounts as a screen scrolls under it.
 *
 * Regression this fixes: an earlier version additionally rendered a large
 * separate LinearGradient "ambient glow" panel behind the capsule (meant
 * to look like a soft blur halo) PLUS a solid semi-opaque backgroundColor
 * on the capsule itself. Together these read as two stacked background
 * layers - a big translucent oval sitting behind a smaller solid pill -
 * instead of one real piece of glass. Fixed by removing that separate
 * panel entirely and using an actual native BlurView (real backdrop blur
 * of whatever screen content is underneath, not a fake painted-on
 * gradient) as the capsule's own only background.
 */
export function BottomNavBar({ state, descriptors, navigation, insets }: BottomTabBarProps) {
  // One measured {x, width} per tab, captured via each tab button's own
  // onLayout - the Indicator above reads whichever entry matches the
  // currently active route and slides to it.
  const [layouts, setLayouts] = useState<Record<string, TabLayout>>({});
  const activeRouteKey = state.routes[state.index].key;

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: insets.bottom + spacing.sm }]}>
      {/* The shadow lives on this plain (non-clipping) wrapper - a view with
       * `overflow: 'hidden'` (required below, to clip the blur to the pill
       * shape) cannot also cast its own shadow on iOS, so the two are kept
       * on separate layers. Restrained on purpose (low opacity, modest
       * radius) - a soft lift, not a second glowing panel. */}
      <View style={styles.shadowWrapper}>
        <BlurView intensity={42} tint="dark" blurMethod="dimezisBlurViewSdk31Plus" style={styles.capsule}>
          {/* A faint purple tint OVER the blur (not instead of it) - real
           * backdrop blur alone reads clear/grey; this is what makes the
           * glass read as "dark purple/navy" per the design brief while the
           * content underneath still genuinely shows through, blurred. */}
          <View pointerEvents="none" style={styles.tint} />
          <Indicator layout={layouts[activeRouteKey] ?? null} />
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const focused = state.index === index;
            const label = (options.title ?? route.name) as string;
            const Icon = TAB_ICON[route.name as keyof MainTabParamList];

            const onPress = () => {
              const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
            };

            const onLayout = (e: LayoutChangeEvent) => {
              const { x, width } = e.nativeEvent.layout;
              setLayouts((prev) => {
                const existing = prev[route.key];
                if (existing && existing.x === x && existing.width === width) return prev;
                return { ...prev, [route.key]: { x, width } };
              });
            };

            return (
              <Pressable
                key={route.key}
                accessibilityRole="button"
                accessibilityState={focused ? { selected: true } : {}}
                accessibilityLabel={options.tabBarAccessibilityLabel}
                onPress={onPress}
                onLayout={onLayout}
                hitSlop={6}
                style={styles.tabButton}
              >
                <NavLabel focused={focused} label={label} Icon={Icon} />
              </Pressable>
            );
          })}
        </BlurView>
      </View>
    </View>
  );
}

const BAR_HEIGHT = 64;

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: spacing.sm,
    right: spacing.sm,
  },
  shadowWrapper: {
    borderRadius: radius.pill,
    shadowColor: color.accent,
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  capsule: {
    flexDirection: 'row',
    height: BAR_HEIGHT,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(160, 178, 230, 0.24)',
    overflow: 'hidden',
  },
  tint: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(17, 23, 41, 0.55)',
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  labelColumn: {
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
  },
  indicatorWrap: {
    position: 'absolute',
    top: 8,
    bottom: 8,
  },
  indicatorGlow: {
    position: 'absolute',
    left: -3,
    right: -3,
    top: -3,
    bottom: -3,
    borderRadius: radius.pill,
    backgroundColor: color.primary,
    opacity: 0.35,
  },
  indicatorFill: {
    flex: 1,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
});
