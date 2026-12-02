import { Pressable } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  useReducedMotion,
} from "react-native-reanimated";
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
export default function MotionPressable({ children, style, onPressIn, onPressOut, ...props }) {
  const scale = useSharedValue(1);
  const reduceMotion = useReducedMotion();
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <AnimatedPressable
      {...props}
      style={[style, motion]}
      accessibilityRole={props.accessibilityRole || "button"}
      onPressIn={(event) => {
        if (!reduceMotion) scale.set(withSpring(0.98, { damping: 20, stiffness: 350 }));
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        scale.set(withSpring(1, { damping: 20, stiffness: 350 }));
        onPressOut?.(event);
      }}
    >
      {children}
    </AnimatedPressable>
  );
}
