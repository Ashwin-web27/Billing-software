import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  Modal,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
} from "react-native";
import { CreditCard, DollarSign, X } from "lucide-react-native";
import { recordPayment, type Invoice } from "../api";

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: Invoice;
  outstanding: number;
  onSuccess: () => void;
}

export function PaymentModal({
  isOpen,
  onClose,
  invoice,
  outstanding,
  onSuccess,
}: PaymentModalProps) {
  const [amount, setAmount] = useState(outstanding.toString());
  const [method, setMethod] = useState("cash");
  const [reference, setReference] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    setAmount(outstanding.toString());
    setReference("");
    setError(undefined);
  }, [outstanding, isOpen]);

  const handleSubmit = async () => {
    const payVal = parseFloat(amount);
    if (isNaN(payVal) || payVal <= 0) {
      setError("Please enter a valid amount greater than zero.");
      return;
    }

    setLoading(true);
    setError(undefined);

    try {
      await recordPayment({
        invoiceId: invoice.id,
        amount: payVal,
        paymentDate: new Date().toISOString(),
        paymentMethod: method,
        referenceNo: reference.trim() || undefined,
      });
      
      Alert.alert("Success", "Payment recorded successfully.");
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to record payment.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={isOpen} animationType="fade" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <View style={styles.headerTitleContainer}>
              <CreditCard size={18} color="#2563EB" style={{ marginRight: 8 }} />
              <Text style={styles.modalTitle}>Record Payment</Text>
            </View>
            <TouchableOpacity onPress={onClose} disabled={loading}>
              <X size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalBody}>
            {error && (
              <View style={styles.errorAlert}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <View style={styles.amountCard}>
              <Text style={styles.amountLabel}>Outstanding Balance</Text>
              <Text style={styles.amountValue}>₹{outstanding.toLocaleString()}</Text>
            </View>

            <Text style={styles.label}>Payment Amount (₹)</Text>
            <TextInput
              style={styles.input}
              value={amount}
              onChangeText={setAmount}
              keyboardType="numeric"
              placeholder="0.00"
              editable={!loading}
            />

            {parseFloat(amount) > outstanding && (
              <Text style={styles.overpaymentTip}>
                Overpayment of ₹{(parseFloat(amount) - outstanding).toFixed(2)} will generate an Overpayment Credit Note.
              </Text>
            )}

            <Text style={styles.label}>Payment Method</Text>
            <View style={styles.methodsContainer}>
              {["cash", "upi", "bank_transfer", "cheque"].map((m) => (
                <TouchableOpacity
                  key={m}
                  onPress={() => setMethod(m)}
                  style={[
                    styles.methodBtn,
                    method === m && styles.methodBtnActive,
                  ]}
                  disabled={loading}
                >
                  <Text
                    style={[
                      styles.methodText,
                      method === m && styles.methodTextActive,
                    ]}
                  >
                    {m.replace("_", " ").toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Reference Number (Optional)</Text>
            <TextInput
              style={styles.input}
              value={reference}
              onChangeText={setReference}
              placeholder="e.g. Transaction ID, Cheque No"
              autoCapitalize="none"
              editable={!loading}
            />
          </ScrollView>

          <View style={styles.modalFooter}>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.btn, styles.btnSec]}
              disabled={loading}
            >
              <Text style={styles.btnSecText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleSubmit}
              style={[styles.btn, styles.btnPri]}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.btnPriText}>Record</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.4)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    width: "100%",
    maxWidth: 380,
    maxHeight: "80%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 5,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderColor: "#F1F5F9",
  },
  headerTitleContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
  },
  modalBody: {
    padding: 16,
  },
  errorAlert: {
    backgroundColor: "#FEF2F2",
    borderColor: "#FCA5A5",
    borderWidth: 1,
    borderRadius: 6,
    padding: 10,
    marginBottom: 12,
  },
  errorText: {
    color: "#DC2626",
    fontSize: 13,
  },
  amountCard: {
    backgroundColor: "#F8FAFC",
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    alignItems: "center",
    borderColor: "#E2E8F0",
    borderWidth: 1,
  },
  amountLabel: {
    fontSize: 11,
    color: "#64748B",
    fontWeight: "600",
    textTransform: "uppercase",
  },
  amountValue: {
    fontSize: 18,
    fontWeight: "800",
    color: "#2563EB",
    marginTop: 4,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#475569",
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    height: 40,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 6,
    paddingHorizontal: 10,
    fontSize: 14,
    color: "#0F172A",
    backgroundColor: "#F8FAFC",
  },
  overpaymentTip: {
    fontSize: 11,
    color: "#D97706",
    marginTop: 4,
  },
  methodsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginVertical: 6,
  },
  methodBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#FFFFFF",
  },
  methodBtnActive: {
    backgroundColor: "#EFF6FF",
    borderColor: "#2563EB",
  },
  methodText: {
    fontSize: 11,
    color: "#475569",
    fontWeight: "600",
  },
  methodTextActive: {
    color: "#2563EB",
  },
  modalFooter: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderColor: "#F1F5F9",
    gap: 8,
  },
  btn: {
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  btnSec: {
    backgroundColor: "#F1F5F9",
  },
  btnSecText: {
    color: "#475569",
    fontWeight: "600",
    fontSize: 13,
  },
  btnPri: {
    backgroundColor: "#2563EB",
    minWidth: 80,
  },
  btnPriText: {
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: 13,
  },
});
