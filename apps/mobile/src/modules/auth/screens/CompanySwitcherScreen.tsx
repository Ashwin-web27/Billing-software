import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Alert,
} from "react-native";
import { Building2, Plus, X, AlertCircle, LogOut, Menu } from "lucide-react-native";
import { createCompany, switchCompany, logout, getApiFailure } from "../api";
import { useAuthStore } from "../store";

export function CompanySwitcherScreen({
  onOpenMenu,
  onSwitchComplete,
}: {
  onOpenMenu?: () => void;
  onSwitchComplete?: () => void;
}) {
  const session = useAuthStore((state) => state.session);
  const setSession = useAuthStore((state) => state.setSession);
  const setActiveCompany = useAuthStore((state) => state.setActiveCompany);
  const clearSession = useAuthStore((state) => state.clearSession);

  const [adding, setAdding] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [companyState, setCompanyState] = useState("");
  const [companyGstin, setCompanyGstin] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const [switchingId, setSwitchingId] = useState<string | null>(null);

  if (!session) return null;

  const handleSwitch = async (id: string) => {
    if (id === session.activeCompany?.company_id) {
      if (onSwitchComplete) onSwitchComplete();
      return;
    }
    setSwitchingId(id);
    setError(undefined);
    try {
      const result = await switchCompany(id);
      setActiveCompany(result.accessToken, result.company);
      if (onSwitchComplete) onSwitchComplete();
    } catch (err: any) {
      setError(getApiFailure(err));
    } finally {
      setSwitchingId(null);
    }
  };

  const handleCreate = async () => {
    if (!companyName || !companyState) {
      setError("Please fill in required fields");
      return;
    }
    setSaving(true);
    setError(undefined);
    try {
      const company = await createCompany({
        company_name: companyName,
        company_state: companyState,
        company_gstin: companyGstin || undefined,
      });
      const companies = [...(session.companies || []), company];
      setSession({ ...session, companies });

      setAdding(false);
      setCompanyName("");
      setCompanyState("");
      setCompanyGstin("");

      // Switch to the newly created company
      await handleSwitch(company.company_id);
    } catch (err: any) {
      setError(getApiFailure(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: async () => {
          try {
            await logout();
          } finally {
            clearSession();
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={[{ key: "header" }, { key: "list" }, { key: "actions" }]}
        renderItem={({ item }) => {
          if (item.key === "header") {
            return (
              <View style={styles.header}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  {onOpenMenu && (
                    <TouchableOpacity onPress={onOpenMenu} style={{ marginRight: 12, padding: 4 }}>
                      <Menu color="#0F172A" size={24} />
                    </TouchableOpacity>
                  )}
                  <View>
                    <Text style={styles.welcome}>Welcome back,</Text>
                    <Text style={styles.userName}>{session.user?.name}</Text>
                  </View>
                </View>
                <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
                  <LogOut color="#EF4444" size={18} />
                </TouchableOpacity>
              </View>
            );
          }

          if (item.key === "list") {
            return (
              <View style={styles.section}>
                <Text style={styles.activeLabel}>Active Business</Text>
                {session.activeCompany ? (
                  <View style={styles.activeCard}>
                    <View>
                      <Text style={styles.activeCardName}>{session.activeCompany.company_name}</Text>
                      {session.activeCompany.gstin && (
                        <Text style={styles.activeCardGst}>GST: {session.activeCompany.gstin}</Text>
                      )}
                    </View>
                    <Text style={styles.activeCardRole}>{session.activeCompany.role}</Text>
                  </View>
                ) : (
                  <View style={[styles.activeCard, { backgroundColor: "#64748B" }]}>
                    <Text style={styles.activeCardName}>No active business selected</Text>
                  </View>
                )}

                <Text style={[styles.activeLabel, { marginTop: 20 }]}>Select Business</Text>
                {(session.companies || []).map((c) => (
                  <TouchableOpacity
                    key={c.company_id}
                    style={[
                      styles.card,
                      c.company_id === session.activeCompany?.company_id && styles.cardSelected,
                    ]}
                    onPress={() => handleSwitch(c.company_id)}
                    disabled={switchingId !== null}
                  >
                    <View>
                      <Text style={styles.cardName}>{c.company_name}</Text>
                      <Text style={styles.cardRole}>{c.role}</Text>
                    </View>
                    {switchingId === c.company_id ? (
                      <ActivityIndicator size="small" color="#2563EB" />
                    ) : c.company_id === session.activeCompany?.company_id ? (
                      <Text style={styles.activeIndicator}>Active</Text>
                    ) : null}
                  </TouchableOpacity>
                ))}
              </View>
            );
          }

          return (
            <View style={styles.section}>
              {error && (
                <View style={[styles.errorBanner, { marginBottom: 12 }]}>
                  <AlertCircle color="#EF4444" size={18} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              <TouchableOpacity
                style={styles.toggleBtn}
                onPress={() => setAdding((a) => !a)}
              >
                {adding ? (
                  <>
                    <X color="#64748B" size={16} />
                    <Text style={styles.toggleBtnText}>Cancel</Text>
                  </>
                ) : (
                  <>
                    <Plus color="#2563EB" size={16} />
                    <Text style={[styles.toggleBtnText, { color: "#2563EB" }]}>Add Another Business</Text>
                  </>
                )}
              </TouchableOpacity>

              {adding && (
                <View style={styles.form}>
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Business Name *</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Company name"
                      value={companyName}
                      onChangeText={setCompanyName}
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Business State *</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="e.g. Maharashtra"
                      value={companyState}
                      onChangeText={setCompanyState}
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>GSTIN (Optional)</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="22AAAAA0000A1Z5"
                      value={companyGstin}
                      onChangeText={setCompanyGstin}
                      maxLength={15}
                      autoCapitalize="characters"
                    />
                  </View>

                  <TouchableOpacity
                    style={styles.saveButton}
                    onPress={handleCreate}
                    disabled={saving}
                  >
                    {saving ? (
                      <ActivityIndicator color="white" />
                    ) : (
                      <Text style={styles.saveButtonText}>Create & Switch</Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        }}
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
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    backgroundColor: "white",
  },
  welcome: {
    fontSize: 12,
    color: "#64748B",
  },
  userName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
    marginTop: 2,
  },
  signOutBtn: {
    padding: 8,
    borderRadius: 8,
    borderColor: "#FEE2E2",
    borderWidth: 1.5,
    backgroundColor: "#FEF2F2",
  },
  section: {
    padding: 16,
  },
  activeLabel: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
    color: "#64748B",
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  activeCard: {
    backgroundColor: "#2563EB",
    borderRadius: 8,
    padding: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  activeCardName: {
    color: "white",
    fontSize: 16,
    fontWeight: "700",
  },
  activeCardGst: {
    color: "#EFF6FF",
    fontSize: 12,
    marginTop: 4,
  },
  activeCardRole: {
    color: "#2563EB",
    backgroundColor: "white",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "capitalize",
  },
  card: {
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    borderRadius: 8,
    padding: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  cardSelected: {
    borderColor: "#2563EB",
    backgroundColor: "#EFF6FF",
  },
  cardName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#0F172A",
  },
  cardRole: {
    fontSize: 12,
    color: "#64748B",
    textTransform: "capitalize",
    marginTop: 2,
  },
  activeIndicator: {
    fontSize: 12,
    fontWeight: "600",
    color: "#2563EB",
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
  toggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    borderRadius: 8,
    height: 40,
    backgroundColor: "white",
    gap: 6,
  },
  toggleBtnText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#475569",
  },
  form: {
    marginTop: 12,
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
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
    marginTop: 8,
  },
  saveButtonText: {
    color: "white",
    fontSize: 15,
    fontWeight: "600",
  },
});
