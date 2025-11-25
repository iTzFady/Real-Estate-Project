import Button from "@/components/Button";
import InputField from "@/components/InputField";
import UploadButton from "@/components/UploadButton";
import { useApi } from "@/hooks/useApi";
import { Dropdown } from "react-native-element-dropdown";

import { fonts } from "@/theme/fonts";
import { centerContainer } from "@/theme/styles";
import { Entypo } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  ActivityIndicator,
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
export default function NewUnit() {
  const [loading, setLoading] = useState(false);
  const [zones, setZones] = useState(null);
  const [developers, setDevelopers] = useState(null);
  const [projects, setProjects] = useState(null);

  const router = useRouter();
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    mode: "onBlur",
    defaultValues: {
      title: "",
      description: "",
      developer: "",
      project: "",
      zone: "",
      latitude: "",
      longitude: "",
    },
  });
  const api = useApi();

  const onSubmit = async (data) => {
    const formData = new FormData();
    formData.append("title", data.title);
    formData.append("description", data.description);
    formData.append("price", data.price);
    formData.append("developer", data.developer);
    formData.append("project", data.project);
    formData.append("zone", data.zone);
    formData.append("latitude", data.latitude);
    formData.append("longitude", data.longitude);
    formData.append("image", data.image);
    setLoading(true);
    await api
      .post("/api/unit/create", formData, {
        timeout: 0,
        headers: {
          "Content-Type": "multipart/form-data",
        },
      })
      .then((res) => {
        Toast.show({
          type: "success",
          text1: "Mission Successful",
          text2: "Unit added successfully",
        });
        router.back();
      })
      .catch((err) => {
        Toast.show({
          type: "error",
          text1: "Error occured",
          text2: err?.response?.data?.error || "Something went wrong",
        });
      })
      .finally(() => setLoading(false));
  };

  const fetchDevelopers = useCallback(() => {
    api
      .get("/api/developer/list")
      .then((res) => setDevelopers(res.data))
      .catch((err) => console.error(err));
  }, []);
  const fetchProjects = useCallback(() => {
    api
      .get("/api/project/list")
      .then((res) => setProjects(res.data))
      .catch((err) => console.error(err));
  });
  const fetchZones = useCallback(() => {
    api
      .get("/api/zone/list")
      .then((res) => setZones(res.data))
      .catch((err) => console.error(err));
  });

  useEffect(() => {
    fetchZones();
    fetchProjects();
    fetchDevelopers();
  }, []);

  if (!zones || !developers || !projects) {
    return <ActivityIndicator size="large" style={centerContainer} />;
  }
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topStyle}>
        <Text style={styles.topText}>Create new unit</Text>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Entypo name="chevron-left" size={24} color="black" />
        </TouchableOpacity>
      </View>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.formContainer}
      >
        <ScrollView contentContainerStyle={{ paddingVertical: 15 }}>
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
            name="title"
            rules={{ required: "Title is required" }}
            render={({ field: { onChange, value } }) => (
              <InputField label="Title" onChangeText={onChange} value={value} />
            )}
          />

          <Controller
            control={control}
            name="description"
            rules={{ required: "Description is required" }}
            render={({ field: { onChange, value } }) => (
              <InputField
                label="Description"
                onChangeText={onChange}
                value={value}
              />
            )}
          />

          <Controller
            control={control}
            name="price"
            rules={{
              required: "Price is required",
              pattern: {
                value: /^\d+(\.\d+)?$/,
                message: "Invalid price format",
              },
            }}
            render={({ field: { onChange, value } }) => (
              <InputField label="Price" onChangeText={onChange} value={value} />
            )}
          />
          <Controller
            control={control}
            name="latitude"
            rules={{
              required: "latitude is required",
              pattern: {
                value: /^\d+(\.\d+)?$/,
                message: "Invalid latitude format",
              },
            }}
            render={({ field: { onChange, value } }) => (
              <InputField
                label="latitude"
                onChangeText={onChange}
                value={value}
              />
            )}
          />
          <Controller
            control={control}
            name="longitude"
            rules={{
              required: "longitude is required",
              pattern: {
                value: /^\d+(\.\d+)?$/,
                message: "Invalid longitude format",
              },
            }}
            render={({ field: { onChange, value } }) => (
              <InputField
                label="longitude"
                onChangeText={onChange}
                value={value}
              />
            )}
          />
          <Controller
            control={control}
            name="developer"
            rules={{ required: "Developer is required" }}
            render={({ field: { onChange, value } }) => (
              <View style={styles.dropdownContainer}>
                <Text style={styles.dropdownLabel}>Developer</Text>
                <Dropdown
                  style={styles.dropdown}
                  mode="modal"
                  data={developers}
                  placeholderStyle={styles.dropdownPlaceholder}
                  selectedTextStyle={styles.dropdownSelectText}
                  itemTextStyle={styles.dropdownItem}
                  maxHeight={250}
                  labelField="name"
                  valueField="_id"
                  placeholder="Choose developer"
                  value={value}
                  onChange={(item) => onChange(item._id)}
                  activeColor="#e0f7fa"
                />
              </View>
            )}
          />
          <Controller
            control={control}
            name="project"
            rules={{ required: "Project is required" }}
            render={({ field: { onChange, value } }) => (
              <View style={styles.dropdownContainer}>
                <Text style={styles.dropdownLabel}>Project</Text>
                <Dropdown
                  style={styles.dropdown}
                  mode="modal"
                  data={projects}
                  placeholderStyle={styles.dropdownPlaceholder}
                  selectedTextStyle={styles.dropdownSelectText}
                  itemTextStyle={styles.dropdownItem}
                  maxHeight={250}
                  labelField="name"
                  valueField="_id"
                  placeholder="Choose Project"
                  value={value}
                  onChange={(item) => onChange(item._id)}
                  activeColor="#e0f7fa"
                />
              </View>
            )}
          />
          <Controller
            control={control}
            name="zone"
            rules={{ required: "Zone is required" }}
            render={({ field: { onChange, value } }) => (
              <View style={styles.dropdownContainer}>
                <Text style={styles.dropdownLabel}>Zone</Text>
                <Dropdown
                  style={styles.dropdown}
                  mode="modal"
                  data={zones}
                  placeholderStyle={styles.dropdownPlaceholder}
                  selectedTextStyle={styles.dropdownSelectText}
                  itemTextStyle={styles.dropdownItem}
                  maxHeight={250}
                  labelField="name"
                  valueField="_id"
                  placeholder="Choose Zone"
                  value={value}
                  onChange={(item) => onChange(item._id)}
                  activeColor="#e0f7fa"
                />
              </View>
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
