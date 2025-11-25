import { shadow } from "@/theme/styles";
import Entypo from "@expo/vector-icons/Entypo";
import { memo } from "react";
import { StyleSheet, TouchableOpacity } from "react-native";
function FloatingButton({ onPressEvent }) {
  return (
    <TouchableOpacity style={styles.container} onPress={onPressEvent}>
      <Entypo name="plus" size={24} color="white" />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "blue",
    position: "absolute",
    justifyContent: "center",
    alignItems: "center",
    bottom: 15,
    right: 15,
    ...shadow,
  },
});
export default memo(FloatingButton);
