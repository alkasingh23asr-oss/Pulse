// Small shared pieces of the screens.
import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";

// Runs one action at a time. A second tap is ignored until the first finishes.
export function useSingleAction() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await action();
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return { busy, run };
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
};

export function Button({ title, onPress, disabled, danger }: ButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.button, danger && styles.danger, disabled && styles.disabled]}
    >
      <Text style={styles.buttonText}>{title}</Text>
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, padding: 24, justifyContent: "center", gap: 14, backgroundColor: "#fff" },
  title: { fontSize: 32, fontWeight: "700", textAlign: "center" },
  big: { fontSize: 52, fontWeight: "700", textAlign: "center" },
  text: { fontSize: 16, textAlign: "center", color: "#444" },
  error: { fontSize: 15, textAlign: "center", color: "#c62828" },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 10, padding: 14, fontSize: 18 },
  button: { backgroundColor: "#4f46e5", borderRadius: 10, padding: 16, alignItems: "center" },
  danger: { backgroundColor: "#c62828" },
  disabled: { opacity: 0.5 },
  buttonText: { color: "#fff", fontSize: 17, fontWeight: "600" },
});
