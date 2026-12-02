import s from "@/theme/authStyles";
import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Link, useRouter } from "expo-router";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeInDown, ReduceMotion } from "react-native-reanimated";
import { useApi } from "@/hooks/useApi";
import { useToken } from "@/context/TokenContext";
import { colors } from "@/theme/tokens";
import InputField from "./InputField";
import Button from "./Button";
import MotionPressable from "./MotionPressable";
export default function AuthScreen({ register = false }) {
  const { width } = useWindowDimensions(),
    wide = width >= 850;
  const [loading, setLoading] = useState(false),
    [showPassword, setShowPassword] = useState(false),
    [error, setError] = useState("");
  const api = useApi(),
    router = useRouter(),
    { setToken } = useToken();
  const { control, handleSubmit } = useForm({
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
  });
  const password = useWatch({ control, name: "password" });
  const showcase =
    process.env.EXPO_PUBLIC_SHOWCASE_MODE === "true" &&
    process.env.EXPO_PUBLIC_DEMO_MODE !== "true";
  useEffect(() => {
    if (showcase) router.replace("/welcome");
  }, [showcase, router]);
  const submit = async (data) => {
    setLoading(true);
    setError("");
    try {
      if (register) {
        await api.post("/api/users/register", {
          name: data.name,
          email: data.email,
          password: data.password,
        });
        router.replace("/login");
      } else {
        const res = await api.post("/api/users/login", {
          email: data.email,
          password: data.password,
        });
        await setToken(res.data.token);
        router.replace(process.env.EXPO_PUBLIC_DEMO_MODE === "true" ? "/home" : "/marketplace");
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "We could not connect. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };
  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={s.flex}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[s.page, wide && s.wide]}
        >
          {wide ? (
            <View style={s.visual}>
              <Image
                source={require("@/assets/images/preview-image.jpg")}
                style={s.photo}
                contentFit="cover"
              />
              <View style={s.photoShade} />
              <View style={s.photoBrand}>
                <Feather name="home" size={25} color="white" />
                <Text style={s.whiteBrand}>Real Estate.</Text>
              </View>
              <View style={s.photoCopy}>
                <Text style={s.photoEyebrow}>YOUR NEXT CHAPTER</Text>
                <Text style={s.photoTitle}>A place for the life{"\n"}you want to live.</Text>
                <Text style={s.photoText}>
                  Explore homes, projects, and neighborhoods. Find the space that feels like yours.
                </Text>
              </View>
            </View>
          ) : null}
          <Animated.View
            entering={FadeInDown.duration(400).reduceMotion(ReduceMotion.System)}
            style={[s.form, wide && s.formWide]}
          >
            <View style={s.smallBrand}>
              <View style={s.brandIcon}>
                <Feather name="home" size={22} color="white" />
              </View>
              <Text style={s.brand}>Real Estate.</Text>
            </View>
            <Text style={s.eyebrow}>
              {register ? "MAKE YOURSELF AT HOME" : "GOOD TO SEE YOU AGAIN"}
            </Text>
            <Text accessibilityRole="header" style={s.heading}>
              {register ? "Your next chapter\nstarts here." : "Welcome back."}
            </Text>
            {showcase ? (
              <Link href="/welcome" style={s.link}>
                Explore properties
              </Link>
            ) : null}
            <Text style={s.description}>
              {register
                ? "Create an account to explore the places and possibilities ahead."
                : "Sign in to discover a place you’ll love coming home to."}
            </Text>
            {register ? (
              <Controller
                control={control}
                name="name"
                rules={{
                  required: "Please enter your name.",
                  validate: (v) => !!v.trim() || "Please enter your name.",
                }}
                render={({ field }) => (
                  <InputField
                    label="Full name"
                    placeholder="Enter your full name"
                    value={field.value}
                    onChangeText={field.onChange}
                    icon={<Feather name="user" size={18} color={colors.muted} />}
                  />
                )}
              />
            ) : null}
            <Controller
              control={control}
              name="email"
              rules={{
                required: "Please enter your email.",
                pattern: {
                  value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                  message: "Please enter a valid email.",
                },
              }}
              render={({ field }) => (
                <InputField
                  label="Email address"
                  placeholder="Enter your email"
                  keyboardType="email-address"
                  value={field.value}
                  onChangeText={field.onChange}
                  icon={<Feather name="mail" size={18} color={colors.muted} />}
                />
              )}
            />
            <Controller
              control={control}
              name="password"
              rules={{
                required: "Please enter your password.",
                ...(register
                  ? { minLength: { value: 8, message: "Use at least 8 characters." } }
                  : {}),
              }}
              render={({ field }) => (
                <InputField
                  label="Password"
                  placeholder="Enter your password"
                  secureTextEntry={!showPassword}
                  value={field.value}
                  onChangeText={field.onChange}
                  icon={<Feather name="lock" size={18} color={colors.muted} />}
                  suffixIcon={
                    <MotionPressable
                      onPress={() => setShowPassword(!showPassword)}
                      accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                      style={s.eye}
                    >
                      <Feather
                        name={showPassword ? "eye-off" : "eye"}
                        size={18}
                        color={colors.muted}
                      />
                    </MotionPressable>
                  }
                />
              )}
            />
            {register ? (
              <Controller
                control={control}
                name="confirmPassword"
                rules={{ validate: (value) => value === password || "Passwords must match." }}
                render={({ field }) => (
                  <InputField
                    label="Confirm password"
                    placeholder="Confirm your password"
                    secureTextEntry={!showPassword}
                    value={field.value}
                    onChangeText={field.onChange}
                    icon={<Feather name="lock" size={18} color={colors.muted} />}
                  />
                )}
              />
            ) : null}
            {error ? (
              <Text accessibilityRole="alert" style={s.error}>
                {error}
              </Text>
            ) : null}
            {process.env.EXPO_PUBLIC_DEMO_MODE === "true" ? (
              <MotionPressable style={s.demo} onPress={() => setToken("preview-demo")}>
                <Text style={s.link}>Browse properties</Text>
              </MotionPressable>
            ) : null}
            <View style={s.submit}>
              <Button
                text={register ? "Create account" : "Sign in"}
                loading={loading}
                onPressEvent={handleSubmit(submit, (errors) =>
                  setError(Object.values(errors)[0]?.message || "Please check your details."),
                )}
              />
            </View>
            {!register ? (
              <Link href="/account" style={s.link}>
                Forgot your password?
              </Link>
            ) : null}
            <Text style={s.switchText}>
              {register ? "Already found us? " : "New around here? "}
              <Link href={register ? "/login" : "/register"} style={s.link}>
                {register ? "Sign in" : "Create an account"}
              </Link>
            </Text>
            <View style={s.trust}>
              <Feather name="lock" size={13} color={colors.muted} />
              <Text style={s.trustText}>
                Find properties and manage your agency work in one place.
              </Text>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
