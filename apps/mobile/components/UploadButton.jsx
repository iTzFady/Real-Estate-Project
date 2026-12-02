import { Entypo, Feather } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { ActivityIndicator, Image, Pressable, Platform, StyleSheet, View } from "react-native";
import Toast from "react-native-toast-message";

export default function UploadButton({ value, onChange }) {
  const [loading, setLoading] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  async function pickImage() {
    try {
      setLoading(true);
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        alert("Please Accept Permissions");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: "images",
        allowsEditing: true,
        quality: 0.8,
      });
      if (!result.canceled) {
        const image = result.assets[0];
        setPreviewImage(image.uri);
        let file;

        const uri = image.uri;
        const type = image.mimeType || "image/jpeg";
        const name = image.fileName || `photo.${type.split("/")[1]}`;
        if (Platform.OS === "web") {
          file = image.file || new File([await (await fetch(uri)).blob()], name, { type });
        } else {
          file = { uri, name, type };
        }

        onChange(file);
      }
    } catch (err) {
      console.log(err);
      Toast.show({
        type: "error",
        text1: "Mission Failed",
        text2: "Unexpected error occured while uploading the image",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={{ padding: 20 }}>
      <Pressable style={styles.imageButton} onPress={pickImage}>
        <Image source={{ uri: previewImage }} style={styles.image} />
        <View style={styles.overlay} />

        {loading ? (
          <ActivityIndicator
            style={{ marginVertical: "auto", paddingVertical: "auto" }}
            size="small"
            color="white"
          />
        ) : value ? (
          <Feather name="edit" size={24} color="white" />
        ) : (
          <Entypo name="plus" size={24} color="white" />
        )}
      </Pressable>
    </View>
  );
}
const styles = StyleSheet.create({
  imageButton: {
    width: "100%",
    height: 250,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    borderWidth: 1,
    alignSelf: "center",
  },
  image: {
    position: "absolute",
    width: "100%",
    height: "100%",
    borderRadius: 20,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: 20,
  },
});
