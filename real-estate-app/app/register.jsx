import Button from "@/components/Button";
import InputField from "@/components/InputField";
import { useApi } from "@/hooks/useApi";
import { fonts } from "@/theme/fonts";
import { Entypo, Feather, FontAwesome6 } from "@expo/vector-icons";
import { Link, useRouter } from "expo-router";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
export default function Register() {
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const router = useRouter();
  const api = useApi();
  const onSubmit = (data) => {
    if (data.password !== data.confirmPassword) {
      Toast.show({
        text1: "Error occured",
        text2: "Password and confirm password must be the same.",
      });
      return;
    }
    const payload = data;
    delete payload.confirmPassword;

    setLoading(true);
    api
      .post("/api/users/register", payload)
      .then(async (res) => {
        if (res.data.code === "USER_REGISTERED") {
          Toast.show({
            type: "success",
            text1: "Mission Successful",
            text2: "Registration Successful",
          });
          router.replace("/login");
        }
      })
      .catch((err) => {
        const code = err.response?.data.code;
        if (code === "EMAIL_ALREADY_USED") {
          Toast.show({
            type: "error",
            text1: "Error occured",
            text2: "Email already in use",
          });
        } else {
          Toast.show({
            type: "error",
            text1: "Unexpected error happened",
            text2: "Please try again later",
          });
        }
      })
      .finally(() => setLoading(false));
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 100 : 0}
      >
        <ScrollView
          style={{ width: "100%", gap: 5 }}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            flexGrow: 1,
            paddingVertical: 20,
            justifyContent: "center",
          }}
        >
          <View style={styles.titles}>
            <FontAwesome6 name="house-user" size={48} color="#137FEC" />
            <Text style={styles.h1}>Create Your Account</Text>
            <Text style={styles.h2}>Find your next property with us.</Text>
          </View>

          <Controller
            control={control}
            name="name"
            rules={{
              required: "Name is required",
            }}
            render={({ field: { onChange, value } }) => (
              <InputField
                label="Full Name"
                icon={<Feather name="user" size={24} color="gray" />}
                placeholder="Enter your full name"
                onChangeText={onChange}
                value={value}
              />
            )}
          />
          <Controller
            control={control}
            name="email"
            rules={{
              required: "Email is required",
              pattern: {
                value: /\S+@\S+\.\S+/,
                message: "Please Enter a valid email",
              },
            }}
            render={({ field: { onChange, value } }) => (
              <InputField
                label="Email"
                icon={<Feather name="mail" size={24} color="gray" />}
                placeholder="Enter your email"
                keyboardType="email-address"
                onChangeText={onChange}
                value={value}
              />
            )}
          />
          <Controller
            control={control}
            name="password"
            rules={{
              required: "Please write your password",
              minLength: {
                value: 6,
                message: "Password must be at least 6 chars",
              },
            }}
            render={({ field: { onChange, value } }) => (
              <InputField
                label="Password"
                icon={<Feather name="lock" size={24} color="gray" />}
                secureTextEntry={!showPassword}
                suffixIcon={
                  <TouchableOpacity
                    onPress={() => setShowPassword((prevState) => !prevState)}
                  >
                    <Entypo
                      name={showPassword ? "eye-with-line" : "eye"}
                      size={24}
                      color="black"
                    />
                  </TouchableOpacity>
                }
                placeholder="Enter your password"
                onChangeText={onChange}
                value={value}
              />
            )}
          />
          <Controller
            control={control}
            name="confirmPassword"
            rules={{ required: "Please confirm your password", minLength: 6 }}
            render={({ field: { onChange, value } }) => (
              <InputField
                label="Confirm Password"
                icon={<Feather name="lock" size={24} color="gray" />}
                secureTextEntry={!showConfirmPassword}
                suffixIcon={
                  <TouchableOpacity
                    onPress={() =>
                      setShowConfirmPassword((prevState) => !prevState)
                    }
                  >
                    <Entypo
                      name={showConfirmPassword ? "eye-with-line" : "eye"}
                      size={24}
                      color="black"
                    />
                  </TouchableOpacity>
                }
                placeholder="Confirm your password"
                onChangeText={onChange}
                value={value}
              />
            )}
          />
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={styles.buttonContainer}>
        <Button
          text="Sign Up"
          style={{
            backgroundColor: "#137FEC",
            borderRadius: 12,
            height: 45,
            marginBottom: 15,
          }}
          color="#fff"
          fontSize={18}
          onPressEvent={handleSubmit(onSubmit, (errors) => {
            const firstError = Object.values(errors)[0];
            if (firstError) {
              Toast.show({
                type: "error",
                text1: "Error occured",
                text2: firstError.message || "يرجى التحقق من الحقول المطلوبة",
              });
            }
          })}
          loading={loading}
        />
        <View
          style={{
            flexDirection: "row",
            marginHorizontal: "auto",
            gap: 5,
          }}
        >
          <Text>Already have an account?</Text>
          <Link style={styles.loginLink} href="/login">
            Log In
          </Link>
        </View>
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  titles: {
    alignItems: "center",
    gap: 20,
  },
  h1: { fontSize: 30, fontFamily: fonts.bold },
  h2: { fontSize: 16, fontFamily: fonts.regular },
  buttonContainer: {
    padding: 20,
    width: "100%",
  },
  loginLink: { color: "#137FEC", fontFamily: fonts.bold },
});
