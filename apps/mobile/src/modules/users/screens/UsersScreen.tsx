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
  Switch,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Plus, Search, Edit2, Trash2, X, AlertCircle, Menu } from "lucide-react-native";
import { listUsers, createUser, updateUser, deleteUser, type CompanyUser, getApiFailure } from "../../auth/api";

const FEATURES = [
  { id: "dashboard", label: "Dashboard" },
  { id: "customers", label: "Customers" },
  { id: "khata", label: "Khata Ledger" },
  { id: "quotations", label: "Quotations" },
  { id: "invoices", label: "Invoices" },
  { id: "eway_bill", label: "E-Way Bills" },
  { id: "reports", label: "Reports" },
  { id: "gst_reports", label: "GST Reports" },
  { id: "vendors", label: "Vendors" },
  { id: "purchase_orders", label: "Purchase Orders" },
  { id: "expenses", label: "Expenses" },
  { id: "products", label: "Products" },
  { id: "production", label: "Production" },
  { id: "barcode", label: "Barcodes" },
  { id: "inventory", label: "Inventory" },
  { id: "taxes", label: "Tax Config" },
  { id: "settings", label: "Settings" },
];

export function UsersScreen({ onOpenMenu }: { onOpenMenu?: () => void }) {
  const [users, setUsers] = useState<CompanyUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string>();

  // Form States
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<CompanyUser | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("staff");
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    setError(undefined);
    try {
      const res = await listUsers();
      setUsers(res.data);
    } catch (err: any) {
      setError(getApiFailure(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleOpenAdd = () => {
    setEditingUser(null);
    setName("");
    setEmail("");
    setPassword("");
    setRole("staff");
    setSelectedPermissions(FEATURES.map((f) => f.id));
    setError(undefined);
    setModalOpen(true);
  };

  const handleOpenEdit = (u: CompanyUser) => {
    setEditingUser(u);
    setName(u.name);
    setEmail(u.email);
    setPassword("");
    setRole(u.role);
    setSelectedPermissions(u.permissions);
    setError(undefined);
    setModalOpen(true);
  };

  const handleTogglePermission = (featureId: string) => {
    setSelectedPermissions((prev) =>
      prev.includes(featureId)
        ? prev.filter((id) => id !== featureId)
        : [...prev, featureId]
    );
  };

  const handleSave = async () => {
    if (!editingUser && (!name || !email || !password)) {
      setError("Please fill in all required fields");
      return;
    }
    setSaving(true);
    setError(undefined);
    try {
      if (editingUser) {
        await updateUser(editingUser.id, {
          role,
          permissions: selectedPermissions,
        });
      } else {
        await createUser({
          name,
          email,
          password,
          role,
          permissions: selectedPermissions,
        });
      }
      setModalOpen(false);
      fetchUsers();
    } catch (err: any) {
      setError(getApiFailure(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string) => {
    Alert.alert(
      "Remove User",
      "Are you sure you want to remove this user from the company?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteUser(id);
              fetchUsers();
            } catch (err: any) {
              Alert.alert("Error", getApiFailure(err));
            }
          },
        },
      ]
    );
  };

  const filteredUsers = users.filter((u) => {
    const q = search.toLowerCase();
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    );
  });

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {onOpenMenu && (
            <TouchableOpacity onPress={onOpenMenu} style={styles.menuButton}>
              <Menu color="#0F172A" size={24} />
            </TouchableOpacity>
          )}
          <Text style={styles.title}>Users</Text>
        </View>
        <TouchableOpacity style={styles.addButton} onPress={handleOpenAdd}>
          <Plus color="white" size={16} />
          <Text style={styles.addButtonText}>Add User</Text>
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View style={styles.searchWrapper}>
        <Search color="#64748B" size={16} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name or email..."
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {error && (
        <View style={styles.errorBanner}>
          <AlertCircle color="#EF4444" size={18} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* User list */}
      <FlatList
        data={filteredUsers}
        keyExtractor={(item) => item.id}
        refreshing={loading}
        onRefresh={fetchUsers}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardMain}>
              <Text style={styles.cardName}>{item.name}</Text>
              <Text style={styles.cardEmail}>{item.email}</Text>
              
              <View style={styles.badgeRow}>
                <View
                  style={[
                    styles.roleBadge,
                    item.role.toLowerCase() === "admin"
                      ? styles.badgeAdmin
                      : item.role.toLowerCase() === "manager"
                      ? styles.badgeManager
                      : item.role.toLowerCase() === "accountant"
                      ? styles.badgeAccountant
                      : styles.badgeStaff,
                  ]}
                >
                  <Text
                    style={[
                      styles.roleText,
                      item.role.toLowerCase() === "admin"
                        ? styles.textAdmin
                        : item.role.toLowerCase() === "manager"
                        ? styles.textManager
                        : item.role.toLowerCase() === "accountant"
                        ? styles.textAccountant
                        : styles.textStaff,
                    ]}
                  >
                    {item.role.toUpperCase()}
                  </Text>
                </View>
              </View>

              <Text style={styles.permissionsLabel}>Permissions:</Text>
              <View style={styles.permissionsContainer}>
                {item.role.toLowerCase() === "admin" ? (
                  <Text style={styles.allAccessText}>Full Access (All Features)</Text>
                ) : item.permissions.length === 0 ? (
                  <Text style={styles.noAccessText}>No features enabled</Text>
                ) : (
                  item.permissions.map((p) => (
                    <View key={p} style={styles.permissionBadge}>
                      <Text style={styles.permissionBadgeText}>
                        {FEATURES.find((f) => f.id === p)?.label || p}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            </View>

            <View style={styles.cardRight}>
              <View style={styles.cardActions}>
                <TouchableOpacity style={styles.actionBtn} onPress={() => handleOpenEdit(item)}>
                  <Edit2 color="#64748B" size={14} />
                </TouchableOpacity>
                <TouchableOpacity style={[styles.actionBtn, styles.deleteBtn]} onPress={() => handleDelete(item.id)}>
                  <Trash2 color="#EF4444" size={14} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No users found.</Text>
            </View>
          ) : null
        }
      />

      {/* Add/Edit Modal */}
      <Modal visible={modalOpen} animationType="slide">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{editingUser ? "Edit Permissions" : "Add User"}</Text>
            <TouchableOpacity onPress={() => setModalOpen(false)}>
              <X color="#0F172A" size={24} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.modalBody}>
            {error && (
              <View style={[styles.errorBanner, { marginBottom: 16 }]}>
                <AlertCircle color="#EF4444" size={18} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Full Name</Text>
              <TextInput
                style={[styles.input, editingUser && styles.disabledInput]}
                placeholder="e.g. John Doe"
                value={name}
                onChangeText={setName}
                editable={!editingUser}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Email Address</Text>
              <TextInput
                style={[styles.input, editingUser && styles.disabledInput]}
                placeholder="john@company.com"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
                editable={!editingUser}
              />
            </View>

            {!editingUser && (
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Initial Password</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Min 6 characters"
                  secureTextEntry
                  value={password}
                  onChangeText={setPassword}
                />
              </View>
            )}

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Role</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Manager, Accountant, Clerk..."
                value={role}
                onChangeText={setRole}
              />
            </View>

            <View style={[styles.inputGroup, { marginTop: 16 }]}>
              <Text style={styles.label}>Custom Feature Permissions</Text>
              {FEATURES.map((feature) => (
                <View key={feature.id} style={styles.permissionToggleRow}>
                  <Text style={styles.permissionToggleLabel}>{feature.label}</Text>
                  <Switch
                    value={selectedPermissions.includes(feature.id)}
                    onValueChange={() => handleTogglePermission(feature.id)}
                    trackColor={{ false: "#CBD5E1", true: "#93C5FD" }}
                    thumbColor={selectedPermissions.includes(feature.id) ? "#2563EB" : "#F4F3F4"}
                  />
                </View>
              ))}
            </View>

            <TouchableOpacity style={styles.saveButton} onPress={handleSave} disabled={saving}>
              {saving ? <ActivityIndicator color="white" /> : <Text style={styles.saveButtonText}>Save User</Text>}
            </TouchableOpacity>
          </ScrollView>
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
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
  },
  menuButton: {
    padding: 4,
    marginRight: 4,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: "#0F172A",
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2563EB",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    gap: 4,
  },
  addButtonText: {
    color: "white",
    fontWeight: "600",
    fontSize: 13,
  },
  searchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1,
    borderRadius: 8,
    marginHorizontal: 16,
    marginBottom: 12,
    paddingHorizontal: 12,
    height: 40,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: "#0F172A",
    height: "100%",
  },
  errorBanner: {
    flexDirection: "row",
    backgroundColor: "#FEF2F2",
    borderColor: "#FEE2E2",
    borderWidth: 1,
    padding: 10,
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 6,
    alignItems: "center",
    gap: 8,
  },
  errorText: {
    color: "#EF4444",
    fontSize: 13,
    fontWeight: "500",
    flex: 1,
  },
  card: {
    backgroundColor: "white",
    borderColor: "#E2E8F0",
    borderWidth: 1,
    borderRadius: 8,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  cardMain: {
    flex: 1,
  },
  cardName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },
  cardEmail: {
    fontSize: 13,
    color: "#64748B",
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: "row",
    marginTop: 6,
    marginBottom: 8,
  },
  roleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  roleText: {
    fontSize: 10,
    fontWeight: "700",
  },
  badgeAdmin: { backgroundColor: "#FEF2F2" },
  textAdmin: { color: "#EF4444" },
  badgeManager: { backgroundColor: "#F0FDF4" },
  textManager: { color: "#22C55E" },
  badgeAccountant: { backgroundColor: "#EFF6FF" },
  textAccountant: { color: "#3B82F6" },
  badgeStaff: { backgroundColor: "#F8FAFC" },
  textStaff: { color: "#64748B" },
  permissionsLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#64748B",
    marginTop: 4,
    marginBottom: 4,
  },
  permissionsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
  },
  allAccessText: {
    fontSize: 12,
    color: "#2563EB",
    fontWeight: "600",
  },
  noAccessText: {
    fontSize: 12,
    color: "#94A3B8",
    fontStyle: "italic",
  },
  permissionBadge: {
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  permissionBadgeText: {
    fontSize: 10,
    color: "#475569",
    fontWeight: "500",
  },
  cardRight: {
    justifyContent: "flex-start",
    alignItems: "flex-end",
    marginLeft: 12,
  },
  cardActions: {
    flexDirection: "row",
    gap: 8,
  },
  actionBtn: {
    padding: 6,
    borderColor: "#E2E8F0",
    borderWidth: 1,
    borderRadius: 4,
    backgroundColor: "#F8FAFC",
  },
  deleteBtn: {
    borderColor: "#FEE2E2",
    backgroundColor: "#FEF2F2",
  },
  emptyContainer: {
    padding: 32,
    alignItems: "center",
  },
  emptyText: {
    fontSize: 14,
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
    borderBottomColor: "#E2E8F0",
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
  },
  modalBody: {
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
  disabledInput: {
    backgroundColor: "#F1F5F9",
    color: "#64748B",
    borderColor: "#E2E8F0",
  },
  selectWrapper: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
    marginTop: 4,
  },
  selectOption: {
    borderColor: "#E2E8F0",
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: "white",
  },
  selectOptionActive: {
    borderColor: "#2563EB",
    backgroundColor: "#EFF6FF",
  },
  selectText: {
    color: "#475569",
    fontWeight: "600",
    fontSize: 12,
  },
  selectTextActive: {
    color: "#2563EB",
  },
  permissionToggleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  permissionToggleLabel: {
    fontSize: 14,
    color: "#475569",
  },
  saveButton: {
    backgroundColor: "#2563EB",
    height: 44,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
    marginBottom: 32,
  },
  saveButtonText: {
    color: "white",
    fontSize: 15,
    fontWeight: "600",
  },
});
