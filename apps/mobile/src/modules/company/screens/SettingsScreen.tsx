import React, { useEffect, useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
} from "react-native";
import { AlertCircle, Menu } from "lucide-react-native";
import { getCompanyProfile, updateCompanyProfile } from "../../auth/api";

interface SettingsScreenProps {
  onOpenMenu?: () => void;
}

export function SettingsScreen({ onOpenMenu }: SettingsScreenProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState<string>();

  // Profile Form States
  const [legalName, setLegalName] = useState("");
  const [gstin, setGstin] = useState("");
  const [state, setState] = useState("");
  const [address, setAddress] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankAccountNo, setBankAccountNo] = useState("");
  const [bankIfsc, setBankIfsc] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError(undefined);
    try {
      const profile = await getCompanyProfile();
      setLegalName(profile.legalName);
      setGstin(profile.gstin || "");
      setState(profile.state);
      setAddress(profile.address || "");
      setLogoUrl(profile.logoUrl || "");
      setBankName(profile.bankName || "");
      setBankAccountNo(profile.bankAccountNo || "");
      setBankIfsc(profile.bankIfsc || "");
    } catch (err: any) {
      setError("Failed to load settings data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveProfile = async () => {
    if (!legalName || !state || !address) {
      setError("Please fill in all profile fields");
      return;
    }
    setSavingProfile(true);
    setError(undefined);
    setSuccess(undefined);
    try {
      await updateCompanyProfile({
        legalName,
        gstin: gstin || null,
        state,
        address: address || null,
        logoUrl: logoUrl || null,
        bankName: bankName || null,
        bankAccountNo: bankAccountNo || null,
        bankIfsc: bankIfsc || null,
      });
      setSuccess("Profile updated successfully!");
      setTimeout(() => setSuccess(undefined), 3000);
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to update profile");
    } finally {
      setSavingProfile(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Loading settings...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          {onOpenMenu && (
            <TouchableOpacity onPress={onOpenMenu} style={{ marginRight: 12, padding: 4 }}>
              <Menu color="#0F172A" size={24} />
            </TouchableOpacity>
          )}
          <Text style={styles.title}>Company Settings</Text>
        </View>
      </View>

      <FlatList
        data={[{ key: "content" }]}
        renderItem={() => (
          <View style={styles.content}>
            {error && (
              <View style={[styles.errorBanner, { marginBottom: 12 }]}>
                <AlertCircle color="#EF4444" size={18} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {success && (
              <View style={[styles.errorBanner, { backgroundColor: "#ECFDF5", borderColor: "#A7F3D0", marginBottom: 12 }]}>
                <AlertCircle color="#10B981" size={18} />
                <Text style={[styles.errorText, { color: "#065F46" }]}>{success}</Text>
              </View>
            )}

            {/* Profile Form */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionHeader}>Business Profile</Text>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Legal Name *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Acme Corporation"
                  value={legalName}
                  onChangeText={setLegalName}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>GSTIN (Optional)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="22AAAAA0000A1Z5"
                  value={gstin}
                  onChangeText={setGstin}
                  maxLength={15}
                  autoCapitalize="characters"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>State *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Maharashtra"
                  value={state}
                  onChangeText={setState}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Registered Address *</Text>
                <TextInput
                  style={[styles.input, { height: 60 }]}
                  placeholder="Full company address for invoices"
                  value={address}
                  onChangeText={setAddress}
                  multiline
                />
              </View>

              <Text style={[styles.sectionHeader, { marginTop: 24, borderTopWidth: 1, borderTopColor: "#F1F5F9", paddingTop: 16 }]}>
                Invoice Customization
              </Text>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Logo Image URL (Optional)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="https://example.com/logo.png"
                  value={logoUrl}
                  onChangeText={setLogoUrl}
                  autoCapitalize="none"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Bank Name (Optional)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. State Bank of India"
                  value={bankName}
                  onChangeText={setBankName}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Bank Account Number (Optional)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. 1234567890"
                  value={bankAccountNo}
                  onChangeText={setBankAccountNo}
                  keyboardType="numeric"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Bank IFSC Code (Optional)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. SBIN0001234"
                  value={bankIfsc}
                  onChangeText={setBankIfsc}
                  autoCapitalize="characters"
                />
              </View>

              <TouchableOpacity
                style={styles.saveButton}
                onPress={handleSaveProfile}
                disabled={savingProfile}
              >
                {savingProfile ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text style={styles.saveButtonText}>Save Profile</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}
        keyExtractor={(item) => item.key}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F8FAFC",
  },
  loadingText: {
    marginTop: 8,
    color: "#64748B",
    fontSize: 14,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    backgroundColor: "white",
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: "#0F172A",
  },
  content: {
    padding: 16,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEF2F2",
    borderColor: "#FCA5A5",
    borderWidth: 1,
    padding: 10,
    borderRadius: 8,
    gap: 8,
  },
  errorText: {
    color: "#B91C1C",
    fontSize: 13,
    fontWeight: "500",
    flex: 1,
  },
  sectionCard: {
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
    paddingBottom: 24,
  },
  sectionHeader: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 14,
  },
  inputGroup: {
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 4,
  },
  input: {
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    borderRadius: 6,
    height: 40,
    paddingHorizontal: 10,
    fontSize: 14,
    color: "#0F172A",
  },
  saveButton: {
    backgroundColor: "#2563EB",
    height: 44,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
  },
  saveButtonText: {
    color: "white",
    fontSize: 15,
    fontWeight: "600",
  },
});
