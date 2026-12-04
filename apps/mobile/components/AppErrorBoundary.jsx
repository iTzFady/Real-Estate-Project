import { Platform } from "react-native";
import RecoveryScreen from "./RecoveryScreen";

export default function AppErrorBoundary({ retry }) {
  const web = Platform.OS === "web";
  return (
    <RecoveryScreen
      code="Oops."
      title="Let’s get you back on track."
      message="We couldn’t open this screen. Check your connection and try again."
      action={web ? "Reload the app" : "Try again"}
      onAction={() => {
        // A reload also clears rejected lazy route imports cached by the browser.
        if (web)
          window.location.assign("/app");
        else retry();
      }}
    />
  );
}
