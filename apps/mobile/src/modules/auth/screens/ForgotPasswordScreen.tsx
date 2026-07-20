import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { BookOpen, Mail, Lock, AlertCircle, ArrowLeft, ArrowRight, Key } from "lucide-react-native";
import { forgotPassword, resetPassword, getApiFailure } from "../api";

export function ForgotPasswordScreen({ navigation }: any) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [emailMasked, setEmailMasked] = useState("");
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (!countdown) return;
    const timer = setInterval(() => {
      setCountdown((sec) => Math.max(0, sec - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const handleRequestCode = async () => {
    if (!email) {
      setError("Please enter your email address");
      return;
    }
    setError(undefined);
    setLoading(true);
    try {
      const res = await forgotPassword(email);
      setEmailMasked(res.emailMasked);
      setNotice("Password reset code sent to your email");
      setStep(2);
      setCountdown(60);
    } catch (err: any) {
      setError(getApiFailure(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (otp.length !== 6) {
      setError("Please enter the 6-digit OTP code");
      return;
    }
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    setError(undefined);
    setLoading(true);
    try {
      await resetPassword({
        email,
        otp,
        newPassword,
      });
      setStep(3);
    } catch (err: any) {
      setError(getApiFailure(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    setError(undefined);
    setNotice(undefined);
    try {
      await forgotPassword(email);
      setNotice("A fresh password reset code has been sent");
      setCountdown(60);
    } catch (err: any) {
      setError(getApiFailure(err));
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.logoContainer}>
            <View style={styles.logoIcon}>
              <BookOpen color="white" size={24} strokeWidth={2.5} />
            </View>
            <Text style={styles.logoText}>Ledgerly</Text>
          </View>

          {step === 1 && (
            <View style={styles.formContainer}>
              <Text style={styles.title}>Forgot Password</Text>
              <Text style={styles.subtitle}>
                Enter your email address and we'll send you a 6-digit code to reset your password.
              </Text>

              {error && (
                <View style={styles.errorBanner}>
                  <AlertCircle color="#EF4444" size={18} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Email Address</Text>
                <View style={styles.inputWrapper}>
                  <Mail color="#94A3B8" size={18} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="you@company.com"
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    editable={!loading}
                  />
                </View>
              </View>

              <TouchableOpacity
                style={styles.button}
                onPress={handleRequestCode}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text style={styles.buttonText}>Send Reset Code</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.backLinkBtn}
                onPress={() => navigation.navigate("Login")}
              >
                <ArrowLeft color="#2563EB" size={16} style={{ marginRight: 6 }} />
                <Text style={styles.backLinkText}>Back to Sign In</Text>
              </TouchableOpacity>
            </View>
          )}

          {step === 2 && (
            <View style={styles.formContainer}>
              <Text style={styles.title}>Reset Password</Text>
              <Text style={styles.subtitle}>
                Enter the code sent to {emailMasked} and your new password.
              </Text>

              {notice && (
                <View style={[styles.errorBanner, { backgroundColor: "#ECFDF5", borderColor: "#A7F3D0" }]}>
                  <AlertCircle color="#10B981" size={18} />
                  <Text style={[styles.errorText, { color: "#065F46" }]}>{notice}</Text>
                </View>
              )}

              {error && (
                <View style={styles.errorBanner}>
                  <AlertCircle color="#EF4444" size={18} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              <View style={styles.inputGroup}>
                <Text style={styles.label}>6-Digit Verification Code</Text>
                <View style={styles.inputWrapper}>
                  <Key color="#94A3B8" size={18} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { letterSpacing: 8, fontSize: 18, fontWeight: "600" }]}
                    placeholder="000000"
                    value={otp}
                    onChangeText={setOtp}
                    keyboardType="number-pad"
                    maxLength={6}
                    editable={!loading}
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>New Password</Text>
                <View style={styles.inputWrapper}>
                  <Lock color="#94A3B8" size={18} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="At least 8 characters"
                    value={newPassword}
                    onChangeText={setNewPassword}
                    secureTextEntry
                    editable={!loading}
                  />
                </View>
              </View>

              <TouchableOpacity
                style={styles.button}
                onPress={handleResetPassword}
                disabled={loading || otp.length !== 6 || newPassword.length < 8}
              >
                {loading ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text style={styles.buttonText}>Reset Password</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.resendBtn}
                disabled={countdown > 0}
                onPress={handleResendCode}
              >
                <Text style={[styles.resendText, countdown > 0 && { color: "#94A3B8" }]}>
                  {countdown ? `Resend in ${countdown}s` : "Resend Code"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.backLinkBtn}
                onPress={() => setStep(1)}
              >
                <ArrowLeft color="#2563EB" size={16} style={{ marginRight: 6 }} />
                <Text style={styles.backLinkText}>Use a different email</Text>
              </TouchableOpacity>
            </View>
          )}

          {step === 3 && (
            <View style={styles.formContainer}>
              <View style={styles.successIconWrapper}>
                <View style={styles.successIconBadge}>
                  <CheckIcon color="#16A34A" size={32} strokeWidth={2.5} />
                </View>
              </View>
              <Text style={styles.title}>Password Reset Successful</Text>
              <Text style={styles.subtitle}>
                Your password has been changed successfully. You can now log in with your new password.
              </Text>

              <TouchableOpacity
                style={styles.button}
                onPress={() => navigation.navigate("Login")}
              >
                <Text style={styles.buttonText}>Go to Sign In</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// Simple custom inline CheckIcon since verify/success check isn't in standard Lucide React Native package
function CheckIcon({ color, size, strokeWidth }: any) {
  return (
    <View style={{ transform: [{ rotate: "45deg" }], width: size * 0.5, height: size, borderRightWidth: strokeWidth || 2, borderBottomWidth: strokeWidth || 2, borderColor: color, marginBottom: size * 0.2 }} />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingVertical: 40,
  },
  formContainer: {
    paddingHorizontal: 24,
  },
  logoContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 32,
    justifyContent: "center",
  },
  logoIcon: {
    width: 40,
    height: 40,
    backgroundColor: "#2563EB",
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  logoText: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 6,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    color: "#64748B",
    marginBottom: 24,
    textAlign: "center",
    lineHeight: 20,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF2F2",
    borderColor: "#FCA5A5",
    borderWidth: 1,
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    gap: 8,
  },
  errorText: {
    color: "#B91C1C",
    fontSize: 13,
    fontWeight: "500",
    flex: 1,
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 48,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    color: "#0F172A",
    fontSize: 15,
  },
  button: {
    backgroundColor: "#2563EB",
    borderRadius: 8,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
    shadowColor: "#2563EB",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 2,
  },
  buttonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
  backLinkBtn: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 24,
  },
  backLinkText: {
    color: "#2563EB",
    fontSize: 14,
    fontWeight: "600",
  },
  resendBtn: {
    alignItems: "center",
    marginTop: 16,
  },
  resendText: {
    color: "#2563EB",
    fontSize: 14,
    fontWeight: "600",
  },
  successIconWrapper: {
    alignItems: "center",
    marginBottom: 20,
  },
  successIconBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#DCFCE7",
    alignItems: "center",
    justifyContent: "center",
  },
});
