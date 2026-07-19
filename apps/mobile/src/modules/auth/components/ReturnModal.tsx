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
import { RefreshCw, X } from "lucide-react-native";
import { createInvoiceReturn, listInvoiceReturns, type Invoice } from "../api";

interface ReturnModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: Invoice;
  onSuccess: () => void;
}

export function ReturnModal({ isOpen, onClose, invoice, onSuccess }: ReturnModalProps) {
  const [returnType, setReturnType] = useState<"saleable" | "defective">("saleable");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  
  const [returnQuantities, setReturnQuantities] = useState<Record<string, number>>({});
  const [maxQuantities, setMaxQuantities] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!isOpen) return;

    const fetchHistory = async () => {
      setLoading(true);
      setError(undefined);
      try {
        const history = await listInvoiceReturns(invoice.id);
        const returnedMap: Record<string, number> = {};
        for (const ret of history) {
          for (const item of ret.items) {
            returnedMap[item.productId] = (returnedMap[item.productId] || 0) + item.quantity;
          }
        }

        const maxMap: Record<string, number> = {};
        const initialQtys: Record<string, number> = {};
        for (const item of invoice.items) {
          const alreadyRet = returnedMap[item.productId] || 0;
          const maxAvail = Math.max(0, item.quantity - alreadyRet);
          maxMap[item.productId] = maxAvail;
          initialQtys[item.productId] = 0;
        }
        setMaxQuantities(maxMap);
        setReturnQuantities(initialQtys);
      } catch {
        setError("Failed to load return history.");
      } finally {
        setLoading(false);
      }
    };

    fetchHistory();
    setNotes("");
  }, [invoice, isOpen]);

  const handleQtyChange = (productId: string, val: string) => {
    const qty = parseFloat(val);
    const maxVal = maxQuantities[productId] || 0;
    
    setReturnQuantities(prev => ({
      ...prev,
      [productId]: isNaN(qty) ? 0 : Math.min(maxVal, Math.max(0, qty))
    }));
  };

  const handleSubmit = async () => {
    const itemsToSend = Object.entries(returnQuantities)
      .filter(([_, qty]) => qty > 0)
      .map(([productId, qty]) => ({
        productId,
        quantity: qty
      }));

    if (itemsToSend.length === 0) {
      setError("Please specify return quantities for at least one item.");
      return;
    }

    setLoading(true);
    setError(undefined);

    try {
      await createInvoiceReturn({
        invoiceId: invoice.id,
        returnDate: new Date().toISOString(),
        returnType,
        items: itemsToSend,
        notes: notes.trim() || undefined
      });

      Alert.alert("Success", "Invoice return logged successfully.");
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to process return.");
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
              <RefreshCw size={18} color="#E11D48" style={{ marginRight: 8 }} />
              <Text style={styles.modalTitle}>Record Return</Text>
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

            <Text style={styles.label}>Return Type</Text>
            <View style={styles.typeSelector}>
              <TouchableOpacity
                onPress={() => setReturnType("saleable")}
                style={[styles.typeBtn, returnType === "saleable" && styles.typeBtnActive]}
                disabled={loading}
              >
                <Text style={[styles.typeText, returnType === "saleable" && styles.typeTextActive]}>Saleable</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setReturnType("defective")}
                style={[styles.typeBtn, returnType === "defective" && styles.typeBtnActive]}
                disabled={loading}
              >
                <Text style={[styles.typeText, returnType === "defective" && styles.typeTextActive]}>Defective</Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.label, { marginTop: 12 }]}>Invoice Items</Text>
            {invoice.items.map((item) => {
              const maxAvail = maxQuantities[item.productId] ?? item.quantity;
              const qty = returnQuantities[item.productId] ?? 0;

              return (
                <View key={item.id} style={styles.itemRow}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.itemName}>{item.productName || "Product"}</Text>
                    <Text style={styles.itemMeta}>Sold: {item.quantity} | Max Return: {maxAvail}</Text>
                  </View>
                  <TextInput
                    style={styles.qtyInput}
                    value={qty ? qty.toString() : ""}
                    onChangeText={(val) => handleQtyChange(item.productId, val)}
                    keyboardType="numeric"
                    placeholder="0"
                    editable={!loading && maxAvail > 0}
                  />
                </View>
              );
            })}

            <Text style={[styles.label, { marginTop: 12 }]}>Notes</Text>
            <TextInput
              style={[styles.input, { height: 60, textAlignVertical: "top", paddingVertical: 8 }]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Reason for return..."
              multiline
              editable={!loading}
            />
            <View style={{ height: 20 }} />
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
              style={[styles.btn, styles.btnPri, { backgroundColor: "#E11D48" }]}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.btnPriText}>Submit</Text>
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
  typeSelector: {
    flexDirection: "row",
    gap: 8,
    marginVertical: 4,
  },
  typeBtn: {
    flex: 1,
    height: 36,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F8FAFC",
  },
  typeBtnActive: {
    backgroundColor: "#FFE4E6",
    borderColor: "#E11D48",
  },
  typeText: {
    fontSize: 13,
    color: "#475569",
    fontWeight: "600",
  },
  typeTextActive: {
    color: "#E11D48",
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#475569",
    marginBottom: 6,
  },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: "#F1F5F9",
  },
  itemName: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1E293B",
  },
  itemMeta: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 2,
  },
  qtyInput: {
    width: 60,
    height: 32,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 4,
    textAlign: "right",
    paddingHorizontal: 6,
    fontSize: 13,
    color: "#0F172A",
    backgroundColor: "#F8FAFC",
  },
  input: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 6,
    paddingHorizontal: 10,
    fontSize: 14,
    color: "#0F172A",
    backgroundColor: "#F8FAFC",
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
    minWidth: 80,
  },
  btnPriText: {
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: 13,
  },
});
