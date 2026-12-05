// Decides which screen to show: login, home or call.
import { StatusBar } from "expo-status-bar";
import { useCallback, useState } from "react";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import type { CallState } from "./src/api";
import { CallScreen } from "./src/CallScreen";
import { HomeScreen } from "./src/HomeScreen";
import { LoginScreen } from "./src/LoginScreen";

export default function App() {
  const [token, setToken] = useState<string>();
  const [call, setCall] = useState<CallState>();

  const closeCall = useCallback(() => setCall(undefined), []);
  const logout = useCallback(() => {
    setCall(undefined);
    setToken(undefined);
  }, []);

  function screen() {
    if (!token) return <LoginScreen onLogin={setToken} />;
    if (call) {
      return <CallScreen token={token} initial={call} onClose={closeCall} onLogout={logout} />;
    }
    return <HomeScreen token={token} onCallStarted={setCall} onLogout={logout} />;
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: "#fff" }}>
        {screen()}
        <StatusBar style="dark" />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
