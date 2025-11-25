import { memo } from "react";
import { View } from "react-native";

function Separator({ margin }) {
  return (
    <View
      style={{
        backgroundColor: "#75757579",
        marginBlock: 5,
        marginHorizontal: "auto",
        height: 1.5,
        width: "100%",
      }}
    />
  );
}
export default memo(Separator);
