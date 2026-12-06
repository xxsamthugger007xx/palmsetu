import React, { ComponentRef, RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { Animated, LayoutChangeEvent, PanResponder, Platform, Pressable, StyleSheet, View } from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Home, ScanLine, Compass, Leaf, User, ScrollText, LucideIcon } from 'lucide-react-native';
import { Text } from './Text';
import { color, radius, spacing } from '../theme/tokens';
import { MainTabParamList } from '../navigation/types';
import { tap, tick } from '../services/haptics';

const TAB_ICON: Record<keyof MainTabParamList, LucideIcon> = {
  Home: Home,
  PalmScan: ScanLine,
  Discover: Compass,
  Reports: ScrollText,
  Wellness: Leaf,
  Profile: User,
};

/** A tab's icon+label. `lit` is the tab under the capsule (or under the finger while sliding): it grows and lifts. */
function NavLabel({ lit, label, Icon }: { lit: boolean; label: string; Icon: LucideIcon }) {
  const [pop] = useState(() => new Animated.Value(lit ? 1 : 0));
  useEffect(() => {
    Animated.spring(pop, { toValue: lit ? 1 : 0, speed: 24, bounciness: 12, useNativeDriver: true }).start();
  }, [lit, pop]);
  return (
    <Animated.View
      style={[styles.labelColumn, {
        transform: [
          { translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [0, -1] }) },
          { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) },
        ],
      }]}
    >
      <Icon size={18} color={lit ? color.onPrimary : color.textSecondary} strokeWidth={lit ? 2.25 : 1.75} />
      {/* Six tabs share a phone's width: one line each, never wrapping out of the bar. */}
      <Text
        variant="caption"
        weight={lit ? 'semibold' : 'regular'}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.85}
        maxFontSizeMultiplier={1.15}
        style={{ color: lit ? color.onPrimary : color.textSecondary, marginTop: 2, fontSize: 11, lineHeight: 15 }}
      >
        {label}
      </Text>
    </Animated.View>
  );
}

type TabLayout = { x: number; width: number };

/** How far a finger must travel sideways before a press becomes a slide (so ordinary taps stay taps). */
const SLIDE_SLOP = 6;

type Props = BottomTabBarProps & {
  /** The current screen's BlurTargetView: Android can only blur what it is explicitly pointed at. */
  blurTarget?: RefObject<ComponentRef<typeof View> | null>;
};

/**
 * Palm Setu's floating glass-capsule bottom bar. One highlight capsule glides between tabs; press and slide
 * left or right and it follows your finger, ticking as it passes each tab, and opens the one you let go on.
 *
 * Rendered by the tab navigator outside every screen's ScrollView (RootNavigator's `tabBar`), so it never
 * moves or re-mounts as content scrolls underneath.
 */
export function BottomNavBar({ state, descriptors, navigation, insets, blurTarget }: Props) {
  const [layouts, setLayouts] = useState<Record<string, TabLayout>>({});
  const [hovered, setHovered] = useState<number | null>(null); // tab under the finger while sliding
  const [x] = useState(() => new Animated.Value(0));
  const [width] = useState(() => new Animated.Value(0));
  const [grab] = useState(() => new Animated.Value(0)); // 1 while the capsule is being held
  const positioned = useRef(false);
  const capsuleRef = useRef<ComponentRef<typeof View>>(null);
  const capsuleLeft = useRef(0);
  const hoveredRef = useRef<number | null>(null);
  const activeLayout = layouts[state.routes[state.index].key] ?? null;

  // The gesture handlers are created once, so they read the latest props and measurements from here.
  const latest = useRef({ state, navigation, layouts });
  latest.current = { state, navigation, layouts };

  // All three values are JS-driven: `width` cannot use the native driver and one view cannot mix drivers.
  const glideTo = useCallback((layout: TabLayout) => {
    Animated.parallel([
      Animated.spring(x, { toValue: layout.x, speed: 16, bounciness: 9, useNativeDriver: false }),
      Animated.spring(width, { toValue: layout.width, speed: 16, bounciness: 4, useNativeDriver: false }),
    ]).start();
  }, [x, width]);

  useEffect(() => {
    if (!activeLayout) return;
    if (!positioned.current) { // first measurement: nothing to slide from
      positioned.current = true;
      x.setValue(activeLayout.x);
      width.setValue(activeLayout.width);
      return;
    }
    glideTo(activeLayout);
  }, [activeLayout, glideTo, x, width]);

  const open = (index: number) => {
    const { state: st, navigation: nav } = latest.current;
    const route = st.routes[index];
    const event = nav.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (st.index !== index && !event.defaultPrevented) nav.navigate(route.name);
  };

  const [pan] = useState(() => {
    const layoutAt = (i: number) => latest.current.layouts[latest.current.state.routes[i].key];
    const follow = (pageX: number) => {
      const { state: st } = latest.current;
      const finger = pageX - capsuleLeft.current;
      let nearest = st.index;
      let best = Infinity;
      let min = Infinity;
      let max = -Infinity;
      st.routes.forEach((_, i) => {
        const l = layoutAt(i);
        if (!l) return;
        const distance = Math.abs(l.x + l.width / 2 - finger);
        if (distance < best) { best = distance; nearest = i; }
        min = Math.min(min, l.x);
        max = Math.max(max, l.x);
      });
      const l = layoutAt(nearest);
      if (!l) return;
      x.setValue(Math.max(min, Math.min(max, finger - l.width / 2)));
      width.setValue(l.width);
      if (hoveredRef.current !== nearest) {
        if (hoveredRef.current !== null) tick();
        hoveredRef.current = nearest;
        setHovered(nearest);
      }
    };
    const release = (commit: boolean) => {
      const target = hoveredRef.current;
      hoveredRef.current = null;
      setHovered(null);
      Animated.spring(grab, { toValue: 0, speed: 20, bounciness: 10, useNativeDriver: false }).start();
      const index = commit && target !== null ? target : latest.current.state.index;
      const l = layoutAt(index);
      if (l) glideTo(l);
      if (commit && target !== null) { tap(); open(target); }
    };
    return PanResponder.create({
      // Capture only once the finger really moves sideways; until then the tab's own Pressable handles it.
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > SLIDE_SLOP && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: (e, g) => {
        tick();
        Animated.spring(grab, { toValue: 1, speed: 30, bounciness: 8, useNativeDriver: false }).start();
        follow(g.moveX || e.nativeEvent.pageX);
      },
      onPanResponderMove: (_, g) => follow(g.moveX),
      onPanResponderRelease: () => release(true),
      onPanResponderTerminate: () => release(false),
      onPanResponderTerminationRequest: () => false,
    });
  });

  const measureCapsule = () => capsuleRef.current?.measureInWindow((left) => { capsuleLeft.current = left; });
  const lit = hovered ?? state.index;

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: insets.bottom + spacing.sm }]}>
      {/* The shadow lives on this non-clipping wrapper; the clipped blur view cannot cast its own on iOS. */}
      <View style={styles.shadowWrapper}>
        <View ref={capsuleRef} onLayout={measureCapsule} onTouchStart={measureCapsule} {...pan.panHandlers}>
          <BlurView
            // A new screen has a new blur target, so remount rather than keep sampling the old one.
            key={state.routes[state.index].key}
            blurTarget={blurTarget}
            intensity={60}
            tint="dark"
            blurMethod="dimezisBlurViewSdk31Plus"
            style={styles.capsule}
          >
            <View pointerEvents="none" style={styles.tint} />
            {/* Light catching the top of the glass. */}
            <LinearGradient
              pointerEvents="none"
              colors={['rgba(255,255,255,0.16)', 'rgba(255,255,255,0.03)', 'rgba(255,255,255,0)']}
              style={styles.sheen}
            />
            {activeLayout && (
              <Animated.View pointerEvents="none" style={[styles.indicatorWrap, { width, transform: [{ translateX: x }] }]}>
                <Animated.View
                  style={[styles.indicator, { transform: [{ scale: grab.interpolate({ inputRange: [0, 1], outputRange: [1, 1.14] }) }] }]}
                >
                  <LinearGradient
                    colors={[color.primary, color.primaryDeep]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.indicatorFill}
                  />
                  {/* Glossy top half, so the highlight reads as a drop of glass. */}
                  <LinearGradient
                    colors={['rgba(255,255,255,0.34)', 'rgba(255,255,255,0)']}
                    style={styles.indicatorGloss}
                  />
                </Animated.View>
              </Animated.View>
            )}
            {state.routes.map((route, index) => {
              const { options } = descriptors[route.key];
              const label = (options.title ?? route.name) as string;
              const Icon = TAB_ICON[route.name as keyof MainTabParamList];

              const onLayout = (e: LayoutChangeEvent) => {
                const { x: left, width: w } = e.nativeEvent.layout;
                setLayouts((prev) => {
                  const existing = prev[route.key];
                  if (existing && existing.x === left && existing.width === w) return prev;
                  return { ...prev, [route.key]: { x: left, width: w } };
                });
              };

              return (
                <Pressable
                  key={route.key}
                  accessibilityRole="button"
                  accessibilityState={state.index === index ? { selected: true } : {}}
                  accessibilityLabel={options.tabBarAccessibilityLabel}
                  onPress={() => { tick(); open(index); }}
                  onLayout={onLayout}
                  hitSlop={6}
                  style={styles.tabButton}
                >
                  <NavLabel lit={lit === index} label={label} Icon={Icon} />
                </Pressable>
              );
            })}
          </BlurView>
        </View>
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
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  capsule: {
    flexDirection: 'row',
    height: BAR_HEIGHT,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    overflow: 'hidden',
  },
  tint: {
    ...StyleSheet.absoluteFill,
    // See-through enough to read as glass, dark enough to keep labels legible without blur (older Android).
    backgroundColor: Platform.OS === 'android' && Number(Platform.Version) < 31 ? 'rgba(17, 23, 41, 0.92)' : 'rgba(30, 40, 70, 0.42)',
  },
  sheen: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: BAR_HEIGHT / 2,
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
    left: 0,
    top: 7,
    bottom: 7,
  },
  indicator: {
    flex: 1,
    borderRadius: radius.pill,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  indicatorFill: {
    ...StyleSheet.absoluteFill,
    opacity: 0.88,
  },
  indicatorGloss: {
    position: 'absolute',
    left: 6,
    right: 6,
    top: 1,
    height: 20,
    borderRadius: radius.pill,
  },
});
