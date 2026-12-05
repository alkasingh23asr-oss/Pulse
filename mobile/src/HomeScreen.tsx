import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";
import { ApiError, api, errorMessage, type CallState } from "./api";
import { Button, styles, useSingleAction } from "./ui";

type Props = {
  token: string;
  onCallStarted: (call: CallState) => void;
  onLogout: () => void;
};

export function HomeScreen({ token, onCallStarted, onLogout }: Props) {
  const [balance, setBalance] = useState<number>();
  const [error, setError] = useState("");
  const { busy, run } = useSingleAction();

  const handleError = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) onLogout();
      else setError(errorMessage(e));
    },
    [onLogout],
  );

  const refresh = useCallback(async () => {
    try {
      setBalance((await api.wallet(token)).balance);
      setError("");
    } catch (e) {
      handleError(e);
    }
  }, [token, handleError]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const topUp = () =>
    run(async () => {
      setError("");
      try {
        setBalance((await api.topUp(token, 5)).balance);
      } catch (e) {
        handleError(e);
      }
    });

  // useSingleAction blocks double taps here; the server blocks them too.
  const startCall = () =>
    run(async () => {
      setError("");
      try {
        onCallStarted(await api.startCall(token, "asha"));
      } catch (e) {
        handleError(e);
      }
    });

  return (
    <View style={styles.screen}>
      <Text style={styles.text}>Wallet balance</Text>
      <Text style={styles.big}>{balance === undefined ? "…" : `₹${balance}`}</Text>
      <Button title="Top up ₹5" onPress={topUp} disabled={busy} />
      <Button title="Call Asha (₹1 per minute)" onPress={startCall} disabled={busy} />
      <Button title="Refresh balance" onPress={refresh} disabled={busy} />
      <Button title="Log out" onPress={onLogout} disabled={busy} danger />
      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}
