import { Image } from 'expo-image';
import { type PropsWithChildren, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { SpotMark, type SunSpot } from '@/components/sun-gallery';
import { dayTime } from '@/lib/format';
import type { Frame, Source } from '@/lib/frames';
import { colors, space, type } from '@/theme';

const MAX = 6;

function Round({ label, title, onPress }: { label: string; title: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.raised, opacity: pressed ? 0.6 : 0.9 })}>
      <Text style={{ color: colors.text, fontSize: 17, fontWeight: '600' }}>{title}</Text>
    </Pressable>
  );
}

/** The big picture: zoom with a pinch or the buttons, drag to look around, double-click to reset. */
export function Stage({
  frame, source, spot, width, height, onPainted, children,
}: PropsWithChildren<{ frame: Frame | null; source: Source; spot?: SunSpot | null; width: number; height: number; onPainted: () => void }>) {
  const size = Math.min(width, height);
  const zoom = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const z0 = useSharedValue(1);
  const x0 = useSharedValue(0);
  const y0 = useSharedValue(0);
  const [bad, setBad] = useState('');

  const limit = (v: number, z: number, room: number) => {
    'worklet';
    const m = Math.max(0, (size * z - room) / 2);
    return Math.min(Math.max(v, -m), m);
  };
  const zoomTo = (z: number) => {
    const to = Math.min(Math.max(z, 1), MAX);
    const k = to / zoom.get();
    x.set(withTiming(limit(x.get() * k, to, width)));
    y.set(withTiming(limit(y.get() * k, to, height)));
    zoom.set(withTiming(to));
  };

  const pan = Gesture.Pan()
    .onStart(() => {
      x0.set(x.get());
      y0.set(y.get());
    })
    .onUpdate((e) => {
      x.set(limit(x0.get() + e.translationX, zoom.get(), width));
      y.set(limit(y0.get() + e.translationY, zoom.get(), height));
    });
  const pinch = Gesture.Pinch()
    .onStart(() => {
      z0.set(zoom.get());
    })
    .onUpdate((e) => {
      const to = Math.min(Math.max(z0.get() * e.scale, 1), MAX);
      const k = to / zoom.get();
      zoom.set(to);
      x.set(limit(x.get() * k, to, width));
      y.set(limit(y.get() * k, to, height));
    });
  const twice = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      const to = zoom.get() > 1.05 ? 1 : 2.5;
      zoom.set(withTiming(to));
      x.set(withTiming(0));
      y.set(withTiming(0));
    });
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: zoom.get() }] }));

  return (
    <View style={{ width, height, backgroundColor: '#000', borderRadius: 16, borderCurve: 'continuous', overflow: 'hidden' }}>
      <GestureDetector gesture={Gesture.Simultaneous(pan, pinch, twice)}>
        <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
          {frame && (
            <Animated.View style={[{ width: size, height: size }, moved]}>
              <View style={{ width: size, height: size, overflow: 'hidden' }}>
                <Image
                  source={frame.url}
                  accessibilityLabel={`${source.name}, ${dayTime(frame.time)} UTC. ${source.note}`}
                  style={{ width: size, height: size, transform: [{ scale: source.crop }] }}
                  contentFit="contain"
                  // Decode at full size, so zooming in shows more detail.
                  allowDownscaling={false}
                  cachePolicy="disk"
                  onDisplay={() => {
                    setBad('');
                    onPainted();
                  }}
                  onError={() => {
                    setBad(frame.url);
                    onPainted();
                  }}
                />
              </View>
              {spot && frame.image && <SpotMark image={frame.image} spot={spot} size={size} />}
            </Animated.View>
          )}
        </View>
      </GestureDetector>
      {frame && bad === frame.url && (
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={type.body}>This picture didn’t load.</Text>
        </View>
      )}
      {children}
      <View style={{ position: 'absolute', right: space.m, top: space.m, gap: space.s }}>
        <Round label="Zoom in" title="+" onPress={() => zoomTo(zoom.get() * 1.6)} />
        <Round label="Zoom out" title="−" onPress={() => zoomTo(zoom.get() / 1.6)} />
      </View>
    </View>
  );
}
