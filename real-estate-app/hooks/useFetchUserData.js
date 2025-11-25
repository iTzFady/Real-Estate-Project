import { useToken } from "@/context/TokenContext";
import { useUser } from "@/context/UserContext";
import NetInfo from "@react-native-community/netinfo";

import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, BackHandler } from "react-native";
import Toast from "react-native-toast-message";
import { useApi } from "./useApi";
export const useFetchUserData = () => {
  const { removeToken } = useToken();
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(false);
  const { updateUser } = useUser();

  const api = useApi();
  const router = useRouter();
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      const netState = await NetInfo.fetch();
      if (!netState.isConnected) {
        Alert.alert(
          "No internet avaliable",
          "Please check your internet connection and try again",
          [{ text: "Ok", onPress: () => BackHandler.exitApp() }]
        );
        return;
      }

      Promise.all([
        api.get("/api/users/verify"),
        api.get("/api/users/profile"),
        api.get("/api/unit/list"),
      ])
        .then(([valid, profile, units]) => {
          setUnits(units.data);
          updateUser(profile.data);
        })
        .catch((err) => {
          const code = err.response?.data.code;
          if (code === "INVALID_TOKEN") {
            Toast.show({
              type: "error",
              text1: "Session Expired",
              text2: "Please re-enter your credientials again",
            });
            removeToken();
            router.replace("/login");
          } else {
            Toast.show({
              type: "error",
              text1: "Error Occured",
              text2: "Unexpected error happened, Please try again later",
            });
          }
        })
        .finally(() => setLoading(false));
    };
    fetchData();
  }, [api, router, updateUser, removeToken]);
  return { units, loading, setUnits };
};
