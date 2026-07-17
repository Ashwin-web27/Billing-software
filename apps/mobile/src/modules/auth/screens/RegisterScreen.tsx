import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { User, Mail, Phone, Lock, Building2, MapPin, AlertCircle, ArrowRight, ArrowLeft } from "lucide-react-native";
import { register as registerApi, verifyEmail, resendOtp, getApiFailure } from "../api";
import { useAuthStore } from "../store";

export function RegisterScreen({ navigation }: any) {
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  // Step 0 - Personal
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  // Step 1 - Business
  const [companyName, setCompanyName] = useState("");
  const [companyState, setCompanyState] = useState("");
  const [companyGstin, setCompanyGstin] = useState("");

  // Step 3 - OTP Verification
  const [otp, setOtp] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState<string>();
  const [otpNotice, setOtpNotice] = useState<string>();
  const [pendingUser, setPendingUser] = useState<{ userId: string; emailMasked: string } | null>(null);

  const setSession = useAuthStore((state) => state.setSession);

  const validatePersonal = () => {
    if (!name || !email || !password) {
      setError("Please fill in all required fields");
      return false;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return false;
    }
    setError(undefined);
    return true;
  };

  const validateBusiness = () => {
    if (!companyName || !companyState) {
      setError("Please fill in all required fields");
      return false;
    }
    setError(undefined);
    return true;
  };

  const handleRegister = async () => {
    setLoading(true);
    setError(undefined);
    try {
      const result = await registerApi({
        owner_name: name,
        email,
        phone: phone || null,
        password,
        company_name: companyName,
        company_state: companyState,
        company_gstin: companyGstin || null,
      });
      setPendingUser(result);
      setStep(3);
    } catch (err: any) {
      setError(getApiFailure(err));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!pendingUser || otp.length !== 6) return;
    setOtpLoading(true);
    setOtpError(undefined);
    try {
      const session = await verifyEmail(pendingUser.userId, otp);
      setSession(session);
    } catch (err: any) {
      setOtpError(getApiFailure(err));
    } finally {
      setOtpLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!pendingUser) return;
    setOtpError(undefined);
    setOtpNotice(undefined);
    try {
      await resendOtp(pendingUser.userId);
      setOtpNotice("OTP code resent successfully.");
    } catch (err: any) {
      setOtpError(getApiFailure(err));
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Step Indicator */}
          <View style={styles.stepIndicator}>
            {["Personal", "Business", "Review", "Verify"].map((label, idx) => (
              <View key={label} style={styles.stepItem}>
                {idx > 0 && <View style={[styles.stepLine, step >= idx && styles.stepLineActive]} />}
                <View style={[styles.stepDot, step === idx && styles.stepDotActive, step > idx && styles.stepDotCompleted]}>
                  <Text style={[styles.stepDotText, step >= idx && styles.stepDotTextActive]}>
                    {idx + 1}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          {error && (
            <View style={styles.errorBanner}>
              <AlertCircle color="#EF4444" size={18} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {step === 0 && (
            <View>
              <Text style={styles.title}>Create Account</Text>
              <Text style={styles.subtitle}>Start with your personal information.</Text>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Your Name *</Text>
                <View style={styles.inputWrapper}>
                  <User color="#94A3B8" size={18} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="John Doe"
                    value={name}
                    onChangeText={setName}
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Email Address *</Text>
                <View style={styles.inputWrapper}>
                  <Mail color="#94A3B8" size={18} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="you@company.com"
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Phone Number (Optional)</Text>
                <View style={styles.inputWrapper}>
                  <Phone color="#94A3B8" size={18} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="+91 98765 43210"
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Password *</Text>
                <View style={styles.inputWrapper}>
                  <Lock color="#94A3B8" size={18} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="Min. 8 characters"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                  />
                </View>
              </View>

              <TouchableOpacity
                style={styles.btnNext}
                onPress={() => validatePersonal() && setStep(1)}
              >
                <Text style={styles.btnText}>Continue</Text>
                <ArrowRight color="white" size={18} />
              </TouchableOpacity>
            </View>
          )}

          {step === 1 && (
            <View>
              <Text style={styles.title}>Business Details</Text>
              <Text style={styles.subtitle}>Tell us about your first company.</Text>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Business Name *</Text>
                <View style={styles.inputWrapper}>
                  <Building2 color="#94A3B8" size={18} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="Acme Corp"
                    value={companyName}
                    onChangeText={setCompanyName}
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Business State *</Text>
                <View style={styles.inputWrapper}>
                  <MapPin color="#94A3B8" size={18} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. Maharashtra"
                    value={companyState}
                    onChangeText={setCompanyState}
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>GSTIN (Optional)</Text>
                <View style={styles.inputWrapper}>
                  <Building2 color="#94A3B8" size={18} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="22AAAAA0000A1Z5"
                    value={companyGstin}
                    onChangeText={setCompanyGstin}
                    maxLength={15}
                    autoCapitalize="characters"
                  />
                </View>
              </View>

              <View style={styles.btnRow}>
                <TouchableOpacity style={styles.btnBack} onPress={() => setStep(0)}>
                  <ArrowLeft color="#475569" size={18} />
                  <Text style={styles.btnBackText}>Back</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.btnNextHalf}
                  onPress={() => validateBusiness() && setStep(2)}
                >
                  <Text style={styles.btnText}>Continue</Text>
                  <ArrowRight color="white" size={18} />
                </TouchableOpacity>
              </View>
            </View>
          )}

          {step === 2 && (
            <View>
              <Text style={styles.title}>Review & Confirm</Text>
              <Text style={styles.subtitle}>Verify your details before creating account.</Text>

              <View style={styles.reviewCard}>
                <Text style={styles.reviewSectionTitle}>Personal Info</Text>
                <View style={styles.reviewRow}>
                  <Text style={styles.reviewLabel}>Name</Text>
                  <Text style={styles.reviewVal}>{name}</Text>
                </View>
                <View style={styles.reviewRow}>
                  <Text style={styles.reviewLabel}>Email</Text>
                  <Text style={styles.reviewVal}>{email}</Text>
                </View>
                {phone && (
                  <View style={styles.reviewRow}>
                    <Text style={styles.reviewLabel}>Phone</Text>
                    <Text style={styles.reviewVal}>{phone}</Text>
                  </View>
                )}

                <Text style={[styles.reviewSectionTitle, { marginTop: 16 }]}>Business Info</Text>
                <View style={styles.reviewRow}>
                  <Text style={styles.reviewLabel}>Company</Text>
                  <Text style={styles.reviewVal}>{companyName}</Text>
                </View>
                <View style={styles.reviewRow}>
                  <Text style={styles.reviewLabel}>State</Text>
                  <Text style={styles.reviewVal}>{companyState}</Text>
                </View>
                {companyGstin && (
                  <View style={styles.reviewRow}>
                    <Text style={styles.reviewLabel}>GSTIN</Text>
                    <Text style={styles.reviewVal}>{companyGstin}</Text>
                  </View>
                )}
              </View>

              <View style={styles.btnRow}>
                <TouchableOpacity style={styles.btnBack} onPress={() => setStep(1)}>
                  <ArrowLeft color="#475569" size={18} />
                  <Text style={styles.btnBackText}>Back</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.btnNextHalf}
                  onPress={handleRegister}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="white" />
                  ) : (
                    <>
                      <Text style={styles.btnText}>Register</Text>
                      <ArrowRight color="white" size={18} />
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}

          {step === 3 && pendingUser && (
            <View>
              <Text style={styles.title}>Verify Email</Text>
              <Text style={styles.subtitle}>Enter the 6-digit OTP code sent to {pendingUser.emailMasked}</Text>

              {otpError && (
                <View style={[styles.errorBanner, { marginBottom: 16 }]}>
                  <AlertCircle color="#EF4444" size={18} />
                  <Text style={styles.errorText}>{otpError}</Text>
                </View>
              )}

              {otpNotice && (
                <View style={[styles.errorBanner, { backgroundColor: "#ECFDF5", borderColor: "#A7F3D0", marginBottom: 16 }]}>
                  <AlertCircle color="#10B981" size={18} />
                  <Text style={[styles.errorText, { color: "#065F46" }]}>{otpNotice}</Text>
                </View>
              )}

              <View style={styles.inputGroup}>
                <Text style={styles.label}>OTP Verification Code</Text>
                <View style={styles.inputWrapper}>
                  <TextInput
                    style={[styles.input, { letterSpacing: 8, fontSize: 20, textAlign: "center" }]}
                    placeholder="000000"
                    keyboardType="number-pad"
                    maxLength={6}
                    value={otp}
                    onChangeText={setOtp}
                  />
                </View>
              </View>

              <TouchableOpacity
                style={styles.btnNext}
                onPress={handleVerifyOtp}
                disabled={otpLoading || otp.length !== 6}
              >
                {otpLoading ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text style={styles.btnText}>Verify & Continue</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity style={styles.resendBtn} onPress={handleResendOtp}>
                <Text style={styles.resendText}>Resend Code</Text>
              </TouchableOpacity>
            </View>
          )}

          {step < 3 && (
            <View style={styles.footer}>
              <Text style={styles.footerText}>Already registered? </Text>
              <TouchableOpacity onPress={() => navigation.navigate("Login")}>
                <Text style={styles.linkText}>Sign in</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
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
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  stepIndicator: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 28,
  },
  stepItem: {
    flexDirection: "row",
    alignItems: "center",
  },
  stepDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
  },
  stepDotActive: {
    backgroundColor: "#2563EB",
  },
  stepDotCompleted: {
    backgroundColor: "#10B981",
  },
  stepDotText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#64748B",
  },
  stepDotTextActive: {
    color: "white",
  },
  stepLine: {
    width: 32,
    height: 2,
    backgroundColor: "#E2E8F0",
  },
  stepLineActive: {
    backgroundColor: "#2563EB",
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 4,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 13,
    color: "#64748B",
    marginBottom: 20,
    textAlign: "center",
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
    marginBottom: 14,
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
    borderWidth: 1.5,
    borderRadius: 8,
    height: 44,
    paddingHorizontal: 12,
  },
  inputIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: "#0F172A",
  },
  btnNext: {
    backgroundColor: "#2563EB",
    height: 44,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 6,
    marginTop: 12,
  },
  btnNextHalf: {
    flex: 1.5,
    backgroundColor: "#2563EB",
    height: 44,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 6,
  },
  btnBack: {
    flex: 1,
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 6,
    backgroundColor: "white",
  },
  btnBackText: {
    color: "#475569",
    fontWeight: "600",
  },
  btnText: {
    color: "white",
    fontSize: 15,
    fontWeight: "600",
  },
  btnRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 12,
  },
  reviewCard: {
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
  },
  reviewSectionTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#64748B",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  reviewRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#F1F5F9",
  },
  reviewLabel: {
    color: "#64748B",
    fontSize: 13,
  },
  reviewVal: {
    color: "#0F172A",
    fontWeight: "600",
    fontSize: 13,
  },
  resendBtn: {
    alignItems: "center",
    marginTop: 16,
    padding: 8,
  },
  resendText: {
    color: "#2563EB",
    fontWeight: "600",
    fontSize: 14,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 20,
  },
  footerText: {
    color: "#64748B",
    fontSize: 14,
  },
  linkText: {
    color: "#2563EB",
    fontSize: 14,
    fontWeight: "600",
  },
});
