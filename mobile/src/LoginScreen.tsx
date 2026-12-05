import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { api, errorMessage } from "./api";
import { Button, styles, useSingleAction } from "./ui";

export function LoginScreen({ onLogin }: { onLogin: (token: string) => void }) {
  const [phone, setPhone] = useState("+910000000001");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string>();
  const [codeSent, setCodeSent] = useState(false);
  const [error, setError] = useState("");
  const { busy, run } = useSingleAction();

  const sendCode = () =>
    run(async () => {
      setError("");
      try {
        const result = await api.requestOtp(phone.trim());
        setDevCode(result.dev_code);
        setCode("");
        setCodeSent(true);
      } catch (e) {
        setError(errorMessage(e));
      }
    });

  const verify = () =>
    run(async () => {
      setError("");
      try {
        const result = await api.verifyOtp(phone.trim(), code.trim());
        onLogin(result.token);
      } catch (e) {
        setError(errorMessage(e));
      }
    });

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Pulse</Text>
      <TextInput
        style={styles.input}
        value={phone}
        onChangeText={(value) => {
          setPhone(value);
          setCodeSent(false);
        }}
        keyboardType="phone-pad"
        placeholder="Phone number"
      />
      {codeSent && (
        <>
          {devCode && <Text style={styles.text}>Mock SMS code: {devCode}</Text>}
          <TextInput
            style={styles.input}
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            maxLength={6}
            placeholder="6-digit code"
          />
          <Button title="Log in" onPress={verify} disabled={busy || code.length !== 6} />
        </>
      )}
      <Button title={codeSent ? "Resend code" : "Send code"} onPress={sendCode} disabled={busy} />
      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}
