import React, { useEffect, useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  FlatList,
  Modal,
  ActivityIndicator,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Plus, X, AlertCircle, Menu } from "lucide-react-native";
import { listTaxRates, createTaxRate, updateTaxRate, type TaxRate } from "../../auth/api";

interface TaxConfigScreenProps {
  onOpenMenu?: () => void;
}

export function TaxConfigScreen({ onOpenMenu }: TaxConfigScreenProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();

  // Tax Rates States
  const [taxRates, setTaxRates] = useState<TaxRate[]>([]);
  const [taxModalOpen, setTaxModalOpen] = useState(false);
  const [taxName, setTaxName] = useState("");
  const [taxRate, setTaxRate] = useState("");
  const [savingTax, setSavingTax] = useState(false);
  const [taxError, setTaxError] = useState<string>();

  const loadData = async () => {
    setLoading(true);
    setError(undefined);
    try {
      const rates = await listTaxRates();
      setTaxRates(rates);
    } catch (err: any) {
      setError("Failed to load tax rates");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddTaxSlab = async () => {
    if (!taxName || !taxRate) {
      setTaxError("Required fields missing");
      return;
    }
    setSavingTax(true);
    setTaxError(undefined);
    try {
      await createTaxRate({
        name: taxName,
        rate: parseFloat(taxRate) || 0,
      });
      setTaxModalOpen(false);
      setTaxName("");
      setTaxRate("");
      // Reload rates
      const rates = await listTaxRates();
      setTaxRates(rates);
    } catch (err: any) {
      setTaxError(err.response?.data?.detail?.message || "Failed to save tax slab");
    } finally {
      setSavingTax(false);
    }
  };

  const handleToggleTaxSlab = async (rate: TaxRate) => {
    try {
      await updateTaxRate(rate.id, {
        name: rate.name,
        rate: rate.rate,
        is_active: !rate.isActive,
      });
      const rates = await listTaxRates();
      setTaxRates(rates);
    } catch (err: any) {
      Alert.alert("Error", "Failed to update tax slab status");
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Loading tax rates...</Text>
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
          <Text style={styles.title}>Tax Configuration</Text>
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

            {/* GST Slabs List */}
            <View style={styles.sectionCard}>
              <View style={styles.gstHeader}>
                <Text style={styles.sectionHeader}>GST Tax Rates</Text>
                <TouchableOpacity style={styles.addSlabBtn} onPress={() => setTaxModalOpen(true)}>
                  <Plus color="#2563EB" size={16} />
                  <Text style={styles.addSlabBtnText}>Add Slab</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.description}>
                Configure GST rates slabs below. These slabs will be available in products configuration.
              </Text>

              {taxRates.length === 0 ? (
                <Text style={styles.emptyText}>No GST rates configured.</Text>
              ) : (
                taxRates.map((rate) => (
                  <View key={rate.id} style={[styles.taxRow, !rate.isActive && { opacity: 0.6 }]}>
                    <View>
                      <Text style={styles.taxName}>{rate.name}</Text>
                      <Text style={styles.taxRate}>{rate.rate}%</Text>
                    </View>
                    <TouchableOpacity
                      style={[styles.statusToggle, rate.isActive ? styles.statusActive : styles.statusDisabled]}
                      onPress={() => handleToggleTaxSlab(rate)}
                    >
                      <Text style={[styles.statusText, rate.isActive ? styles.statusTextActive : styles.statusTextDisabled]}>
                        {rate.isActive ? "Active" : "Disabled"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </View>
          </View>
        )}
        keyExtractor={(item) => item.key}
      />

      <Modal visible={taxModalOpen} animationType="slide">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Add Custom Tax Slab</Text>
            <TouchableOpacity onPress={() => setTaxModalOpen(false)}>
              <X color="#0F172A" size={24} />
            </TouchableOpacity>
          </View>
          <View style={styles.modalBody}>
            {taxError && (
              <View style={[styles.errorBanner, { marginBottom: 12 }]}>
                <AlertCircle color="#EF4444" size={18} />
                <Text style={styles.errorText}>{taxError}</Text>
              </View>
            )}

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Tax Slab Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. GST 18%, Exempt"
                value={taxName}
                onChangeText={setTaxName}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Tax Percentage (%) *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 18.00"
                keyboardType="numeric"
                value={taxRate}
                onChangeText={setTaxRate}
              />
            </View>

            <TouchableOpacity
              style={styles.saveButton}
              onPress={handleAddTaxSlab}
              disabled={savingTax}
            >
              {savingTax ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={styles.saveButtonText}>Create Tax Slab</Text>
              )}
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>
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
  },
  sectionHeader: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },
  description: {
    fontSize: 13,
    color: "#64748B",
    marginBottom: 16,
    marginTop: 4,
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
  gstHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  addSlabBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  addSlabBtnText: {
    color: "#2563EB",
    fontWeight: "600",
    fontSize: 13,
  },
  taxRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E2E8F0",
  },
  taxName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#0F172A",
  },
  taxRate: {
    fontSize: 13,
    color: "#64748B",
    marginTop: 2,
  },
  statusToggle: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
  },
  statusActive: {
    backgroundColor: "#ECFDF5",
  },
  statusDisabled: {
    backgroundColor: "#F1F5F9",
  },
  statusText: {
    fontSize: 11,
    fontWeight: "600",
  },
  statusTextActive: {
    color: "#065F46",
  },
  statusTextDisabled: {
    color: "#64748B",
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "white",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
  },
  modalBody: {
    padding: 16,
  },
  emptyText: {
    textAlign: "center",
    color: "#64748B",
    paddingVertical: 16,
    fontSize: 14,
  },
});
