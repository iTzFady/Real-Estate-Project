import { useToken } from "@/context/TokenContext";
import { useApi } from "@/hooks/useApi";
import { fonts } from "@/theme/fonts";
import { Entypo, FontAwesome5, FontAwesome6, MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Animated,
  Dimensions,
  Modal,
  Pressable,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Toast from "react-native-toast-message";
const { width } = Dimensions.get("window");
export default function SideDrawer({ show, setShow }) {
  const slideAnim = useState(() => new Animated.Value(width))[0];
  const router = useRouter();

  const { token, removeToken } = useToken();
  const api = useApi();
  useEffect(() => {
    if (show) {
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: Platform.OS !== "web",
        speed: 8,
        bounciness: 3,
      }).start();
    } else {
      Animated.spring(slideAnim, {
        toValue: -width,
        useNativeDriver: Platform.OS !== "web",
        speed: 8,
        bounciness: 3,
      }).start();
    }
  }, [show, slideAnim]);

  const handleClose = useCallback(() => {
    Animated.timing(slideAnim, {
      toValue: -width,
      duration: 300,
      useNativeDriver: Platform.OS !== "web",
    }).start(() => setShow(false));
  }, [slideAnim, setShow]);
  const handleLogout = useCallback(async () => {
    Alert.alert(
      "Confirmation",
      "Are you sure you want to sign out?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Confirm",
          onPress: async () => {
            try {
              await api.post("/api/users/logout");
            } catch (_err) {
              Toast.show({
                type: "error",
                text1: "Signed out locally",
                text2: "Server sign-out failed. Reconnect to revoke this session.",
              });
            } finally {
              if (await removeToken(token)) router.replace("/login");
            }
          },
        },
      ],
      { cancelable: false },
    );
  }, [api, token, removeToken, router]);

  return (
    <Modal
      visible={show}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <Pressable style={styles.backdrop} onPress={handleClose} />

      <Animated.View style={[styles.modalContent, { transform: [{ translateX: slideAnim }] }]}>
        <View style={styles.topContainer}>
          <TouchableOpacity onPress={handleClose}>
            <MaterialIcons name="close" size={20} color="black" />
          </TouchableOpacity>
          <Text style={styles.topText}>Side Menu</Text>
        </View>
        <ScrollView style={styles.buttonsContainer}>
          <Pressable
            style={styles.button}
            onPress={() => {
              router.push("/projects");
              setShow(false);
            }}
          >
            <FontAwesome6 name="building-circle-check" size={20} color="black" />
            <Text style={styles.buttonText}>Projects</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              router.push("/developers");
              setShow(false);
            }}
            style={styles.button}
          >
            <FontAwesome5 name="building" size={20} color="black" />
            <Text style={styles.buttonText}>Developers</Text>
          </Pressable>

          <Pressable
            style={styles.button}
            onPress={() => {
              router.push("/zones");
              setShow(false);
            }}
          >
            <Entypo name="map" size={20} color="black" />
            <Text style={styles.buttonText}>Zones</Text>
          </Pressable>
        </ScrollView>
        <Pressable onPress={handleLogout} style={styles.button}>
          <MaterialIcons name="logout" size={20} color="black" />
          <Text style={styles.buttonText}>Sign out</Text>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  modalContent: {
    position: "absolute",
    left: 0,
    top: 0,
    width: "70%",
    height: "100%",
    padding: 10,
    backgroundColor: "#fff",
    borderTopLeftRadius: 10,
    borderBottomLeftRadius: 10,
    justifyContent: "center",
  },
  topContainer: {
    paddingVertical: 20,
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
  },
  topText: {
    fontFamily: fonts.bold,
  },
  buttonsContainer: {
    flex: 1,
  },
  button: {
    width: "100%",
    flexDirection: "row",
    height: 50,
    backgroundColor: "rgba(0, 0, 0, 0.15)",
    marginVertical: 5,
    borderRadius: 5,
    gap: 10,
    alignItems: "center",
    paddingHorizontal: 20,
  },
  buttonText: {
    fontFamily: fonts.regular,
    fontSize: 18,
  },
});
