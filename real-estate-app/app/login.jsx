import Button from "@/components/Button";
import InputField from "@/components/InputField";
import { useToken } from "@/context/TokenContext";
import { useUser } from "@/context/UserContext";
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
export default function Login() {
  const router = useRouter();
  const api = useApi();
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: {
      email: "",
      password: "",
    },
  });
  const { setToken } = useToken();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { updateUser } = useUser();

  const onSubmit = (data) => {
    setLoading(true);
    api
      .post("/api/users/login", data)
      .then(async (res) => {
        if (res.data.code === "LOGIN_SUCCESSFUL") {
          await setToken(res.data.token);
          updateUser(res.data.user);
          Toast.show({
            type: "success",
            text1: "Mission Successful",
            text2: "Login Successful",
          });
          router.replace("/");
        }
      })
      .catch((err) => {
        const code = err.response?.data.code;
        if (code === "INVALID_CREDENTIALS") {
          Toast.show({
            type: "error",
            text1: "Error occured",
            text2: "Wrong email or password",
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
      <View style={styles.titles}>
        <FontAwesome6 name="house-user" size={48} color="#137FEC" />
        <Text style={styles.h1}>Welcome Back</Text>
        <Text style={styles.h2}>Log in to your account to continue</Text>
        <ScrollView style={{ width: "100%", gap: 10 }}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
          >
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
              rules={{ required: "Please write your password", minLength: 6 }}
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
          </KeyboardAvoidingView>
          <View style={styles.buttonContainer}>
            <Button
              text="Login"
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
                    text2:
                      firstError.message || "Please check the required fields",
                  });
                }
              })}
              loading={loading}
            />
          </View>
          <View
            style={{
              flexDirection: "row",
              marginHorizontal: "auto",
            }}
          >
            <Text>Don&apos;t have an account? </Text>
            <Link style={styles.registerLink} href="/register">
              Sign Up
            </Link>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    justifyContent: "center",
  },
  titles: {
    width: "100%",
    alignItems: "center",
    gap: 20,
  },
  h1: { fontSize: 30, fontFamily: fonts.bold },
  h2: { fontSize: 16, fontFamily: fonts.regular },
  buttonContainer: {
    marginHorizontal: "auto",
    paddingHorizontal: 20,
    width: "100%",
    padding: 20,
  },
  registerLink: { color: "#137FEC", fontFamily: fonts.bold },
});
