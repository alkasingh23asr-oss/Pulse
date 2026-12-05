// In-call screen. Every number shown here comes from the server.
import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";
import { ApiError, api, errorMessage, type CallState } from "./api";
import { Button, styles, useSingleAction } from "./ui";

const REFRESH_MS = 1000; // how often the screen asks for the latest numbers

const END_MESSAGES = {
  caller_hung_up: "You ended the call.",
  balance_exhausted: "Your balance ran out.",
  connection_lost: "The connection was lost.",
};

type Props = {
  token: string;
  initial: CallState;
  onClose: () => void;
  onLogout: () => void;
};

export function CallScreen({ token, initial, onClose, onLogout }: Props) {
  const [state, setState] = useState(initial);
  const [error, setError] = useState("");
  const { busy, run } = useSingleAction();

  const { id, status } = state.call;
  const ended = status === "ended";
  const heartbeatMs = initial.heartbeat_interval_seconds * 1000;

  // A late reply must never turn an ended call back into an active one.
  const update = useCallback((next: CallState) => {
    setState((current) => (current.call.status === "ended" ? current : next));
    setError("");
  }, []);

  const handleError = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) onLogout();
      else if (e instanceof ApiError && e.status === 404) onClose(); // server restarted
      else setError(errorMessage(e));
    },
    [onClose, onLogout],
  );

  // While the call is active: send heartbeats and refresh the display.
  useEffect(() => {
    if (ended) return;
    const send = (action: typeof api.heartbeat) => action(token, id).then(update, handleError);

    send(api.heartbeat);
    const heartbeat = setInterval(() => send(api.heartbeat), heartbeatMs);
    const refresh = setInterval(() => send(api.getCall), REFRESH_MS);

    return () => {
      clearInterval(heartbeat);
      clearInterval(refresh);
    };
  }, [ended, token, id, heartbeatMs, update, handleError]);

  const hangUp = () =>
    run(async () => {
      try {
        update(await api.endCall(token, id));
      } catch (e) {
        handleError(e);
      }
    });

  const seconds = state.call.elapsed_seconds;
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>{state.call.listener.name}</Text>
      <Text style={styles.text}>{ended ? "Call ended" : "Connected"}</Text>
      <Text style={styles.big}>{clock}</Text>
      <Text style={styles.text}>Charged: ₹{state.call.charged}</Text>
      <Text style={styles.text}>Remaining balance: ₹{state.balance}</Text>

      {ended ? (
        <>
          <Text style={styles.text}>
            {state.call.end_reason && END_MESSAGES[state.call.end_reason]}
          </Text>
          <Button title="Done" onPress={onClose} />
        </>
      ) : (
        <Button title="End call" onPress={hangUp} disabled={busy} danger />
      )}
      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}
