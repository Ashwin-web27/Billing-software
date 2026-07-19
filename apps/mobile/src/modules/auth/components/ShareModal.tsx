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
} from "react-native";
import { Mail, MessageSquare, Send, X } from "lucide-react-native";
import { sendNotification } from "../api";

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  channel: "email" | "whatsapp";
  defaultRecipient: string;
  documentType: string;
  documentId: string;
  onSuccess?: () => void;
}

export function ShareModal({
  isOpen,
  onClose,
  channel,
  defaultRecipient,
  documentType,
  documentId,
  onSuccess,
}: ShareModalProps) {
  const [recipient, setRecipient] = useState(defaultRecipient);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    setRecipient(defaultRecipient);
    setError(undefined);
  }, [defaultRecipient, isOpen]);

  const handleSubmit = async () => {
    if (!recipient.trim()) {
      setError(`Please enter a valid ${channel === "email" ? "email" : "phone number"}`);
      return;
    }

    if (channel === "email") {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(recipient.trim())) {
        setError("Please enter a valid email address.");
        return;
      }
    } else {
      const cleaned = recipient.replace(/\D/g, "");
      if (cleaned.length < 8) {
        setError("Please enter a valid phone number with country code.");
        return;
      }
    }

    setSubmitting(true);
    setError(undefined);

    try {
      await sendNotification({
        channel,
        recipient: recipient.trim(),
        document_type: documentType,
        document_id: documentId,
      });
      
      Alert.alert(
        "Success",
        `${documentType.replace("_", " ").toUpperCase()} dispatch queued successfully via ${channel === "email" ? "Email" : "WhatsApp"}.`
      );
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || `Failed to send via ${channel}.`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={isOpen} animationType="fade" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <View style={styles.headerTitleContainer}>
              {channel === "email" ? (
                <Mail size={18} color="#2563EB" style={{ marginRight: 8 }} />
              ) : (
                <MessageSquare size={18} color="#22C55E" style={{ marginRight: 8 }} />
              )}
              <Text style={styles.modalTitle}>
                Share via {channel === "email" ? "Email" : "WhatsApp"}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} disabled={submitting}>
              <X size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          <View style={styles.modalBody}>
            {error && (
              <View style={styles.errorAlert}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <Text style={styles.label}>
              {channel === "email" ? "Recipient Email Address" : "Recipient Phone Number"}
            </Text>
            <TextInput
              style={styles.input}
              value={recipient}
              onChangeText={setRecipient}
              placeholder={channel === "email" ? "customer@example.com" : "919175708031 (with country code)"}
              keyboardType={channel === "email" ? "email-address" : "phone-pad"}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!submitting}
              autoFocus
            />
            <Text style={styles.tipText}>
              {channel === "email"
                ? "Pre-fills registered customer email if available."
                : "Enter country code without spaces (e.g. 919175708031)."}
            </Text>
          </View>

          <View style={styles.modalFooter}>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.btn, styles.btnSec]}
              disabled={submitting}
            >
              <Text style={styles.btnSecText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleSubmit}
              style={[styles.btn, styles.btnPri]}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Send size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text style={styles.btnPriText}>Send</Text>
                </>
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
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#475569",
    marginBottom: 6,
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
  tipText: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 6,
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
    flexDirection: "row",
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
