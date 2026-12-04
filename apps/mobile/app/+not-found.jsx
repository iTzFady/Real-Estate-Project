import { useRouter } from "expo-router";
import RecoveryScreen from "@/components/RecoveryScreen";

export default function NotFoundScreen() {
  const router = useRouter();
  return (
    <RecoveryScreen
      code="404"
      title="This address has no home."
      message="The page may have moved, or the link may be incomplete. Return to the app to find your next place."
      action="Return to the app"
      onAction={() => router.replace("/")}
    />
  );
}
