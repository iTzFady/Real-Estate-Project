import CatalogSelect from "@/components/CatalogSelect";
import Button from "@/components/Button";
import InputField from "@/components/InputField";
import UploadButton from "@/components/UploadButton";
import { useApi } from "@/hooks/useApi";

import { fonts } from "@/theme/fonts";
import { Entypo } from "@expo/vector-icons";
import { useRouter } from "expo-router";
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
export default function NewProject() {
  const [loading, setLoading] = useState(false);

  const router = useRouter();
  const { control, handleSubmit } = useForm({
    mode: "onBlur",
    defaultValues: {
      name: "",
      description: "",
      developer: "",
      zone: "",
    },
  });
  const api = useApi();

  const onSubmit = async (data) => {
    const formData = new FormData();
    formData.append("name", data.name);
    formData.append("description", data.description);
    formData.append("developer", data.developer);
    formData.append("zone", data.zone);
    formData.append("image", data.image);
    setLoading(true);
    await api
      .post("/api/project/create", formData, {
        timeout: 30000,
      })
      .then((res) => {
        Toast.show({
          type: "success",
          text1: "Mission Successful",
          text2: "Project added successfully",
        });
        router.back();
      })
      .catch((err) => {
        Toast.show({
          type: "error",
          text1: "Error occured",
          text2:
            err?.response?.data?.message || err?.response?.data?.error || "Something went wrong",
        });
      })
      .finally(() => setLoading(false));
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topStyle}>
        <Text style={styles.topText}>Create new project</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Entypo name="chevron-left" size={24} color="black" />
        </TouchableOpacity>
      </View>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.formContainer}
      >
        <ScrollView contentContainerStyle={{ paddingVertical: 15, paddingHorizontal: 20 }}>
          <Controller
            control={control}
            name="image"
            rules={{ required: "Image is required" }}
            render={({ field: { onChange, value } }) => (
              <UploadButton onChange={onChange} value={value} />
            )}
          />
          <Controller
            control={control}
            name="name"
            rules={{ required: "Name is required" }}
            render={({ field: { onChange, value } }) => (
              <InputField label="Name" onChangeText={onChange} value={value} />
            )}
          />

          <Controller
            control={control}
            name="description"
            rules={{ required: "Description is required" }}
            render={({ field: { onChange, value } }) => (
              <InputField label="Description" onChangeText={onChange} value={value} />
            )}
          />

          <Controller
            control={control}
            name="developer"
            rules={{ required: "Developer is required" }}
            render={({ field: { onChange, value } }) => (
              <CatalogSelect
                kind="developer"
                label="Developer"
                value={value}
                onSelect={(item) => onChange(item._id)}
              />
            )}
          />
          <Controller
            control={control}
            name="zone"
            rules={{ required: "Zone is required" }}
            render={({ field: { onChange, value } }) => (
              <CatalogSelect
                kind="zone"
                label="Zone"
                value={value}
                onSelect={(item) => onChange(item._id)}
              />
            )}
          />
        </ScrollView>
      </KeyboardAvoidingView>
      <View style={styles.buttonContainer}>
        <Button
          text="Submit"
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
                text2: firstError.message || "Please check the required fields",
              });
            }
          })}
          loading={loading}
        />
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  topStyle: {
    flexDirection: "row",
    alignItems: "center",
    height: 80,
  },
  formContainer: {
    width: "100%",
    flex: 1,
  },
  topText: {
    marginHorizontal: "auto",
    fontFamily: fonts.bold,
  },
  backButton: {
    position: "absolute",
    left: 5,
    marginLeft: 20,
  },

  dropdownContainer: {
    height: 45,
    flexDirection: "column",
    paddingHorizontal: 20,
    marginVertical: 25,
  },
  dropdownLabel: {
    fontSize: 16,
    fontFamily: fonts.medium,
  },
  dropdown: {
    backgroundColor: "#fff",
    borderRadius: 10,
    height: 45,
    borderWidth: 1,
  },
  dropdownSelectText: {
    color: "#000",
    fontSize: 20,
  },
  dropdownPlaceholder: {
    color: "#999",
    marginLeft: 8,
    fontSize: 20,
  },
  dropdownItemContainer: {
    flexDirection: "row",
    alignItems: "center",
    margin: 10,
  },
  dropdownItem: {
    color: "#333",
    fontSize: 20,
    marginRight: 15,
  },
  dropdownItemIcon: {
    padding: 10,
  },
  buttonContainer: {
    marginHorizontal: "auto",
    paddingHorizontal: 20,
    width: "100%",
    padding: 20,
  },
});
