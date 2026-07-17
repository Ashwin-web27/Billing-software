import { useEffect, useState, useTransition } from "react";
import { Plus, Search, Edit2, Trash2, X, AlertCircle } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";

import {
  listUsers,
  createUser,
  updateUser,
  deleteUser,
} from "../auth/api";
import type { CompanyUser } from "../auth/types";
import { AuthButton } from "../auth/components/AuthButton";

const userSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters").optional().or(z.literal("")),
  role: z.string().min(2, "Role must be at least 2 characters"),
});

type UserFormValues = z.infer<typeof userSchema>;

const FEATURES = [
  { id: "dashboard", label: "Dashboard Metrics" },
  { id: "customers", label: "Manage Customers" },
  { id: "vendors", label: "Manage Vendors" },
  { id: "products", label: "Manage Products" },
  { id: "settings", label: "Manage Settings & Taxes" },
];

export function UsersPage() {
  const [users, setUsers] = useState<CompanyUser[]>([]);
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [isPending, startTransition] = useTransition();

  // Modal States
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<CompanyUser | null>(null);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<UserFormValues>({
    resolver: zodResolver(userSchema),
    defaultValues: {
      role: "staff",
    },
  });

  const fetchUsers = async () => {
    setLoading(true);
    setError(undefined);
    try {
      const res = await listUsers();
      setUsers(res.data);
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to load users");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const openAddModal = () => {
    setEditingUser(null);
    setSelectedPermissions(["dashboard", "customers", "vendors", "products", "settings"]); // default all on new user
    reset({
      name: "",
      email: "",
      password: "",
      role: "staff",
    });
    setModalOpen(true);
  };

  const openEditModal = (u: CompanyUser) => {
    setEditingUser(u);
    setSelectedPermissions(u.permissions);
    reset({
      name: u.name,
      email: u.email,
      password: "", // password is optional on edit
      role: u.role,
    });
    setModalOpen(true);
  };

  const handleTogglePermission = (featureId: string) => {
    setSelectedPermissions((prev) =>
      prev.includes(featureId)
        ? prev.filter((id) => id !== featureId)
        : [...prev, featureId]
    );
  };

  const onSubmit = async (values: UserFormValues) => {
    setError(undefined);
    try {
      if (editingUser) {
        await updateUser(editingUser.id, {
          role: values.role,
          permissions: selectedPermissions,
        });
      } else {
        if (!values.password) {
          setError("Password is required for new users");
          return;
        }
        await createUser({
          name: values.name,
          email: values.email,
          role: values.role,
          permissions: selectedPermissions,
          password: values.password,
        });
      }
      setModalOpen(false);
      fetchUsers();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to save user");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to remove this user from the company?")) return;
    try {
      await deleteUser(id);
      fetchUsers();
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || "Failed to delete user");
    }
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
    <div>
      <div className="page-header">
        <h1 className="page-title">User Management</h1>
        <AuthButton type="button" onClick={openAddModal} style={{ width: "auto" }}>
          <Plus size={16} /> Add User
        </AuthButton>
      </div>

      <div className="search-row">
        <div className="search-wrapper">
          <span className="search-icon">
            <Search size={16} />
          </span>
          <input
            type="text"
            placeholder="Search by name, email, or role..."
            value={search}
            onChange={(e) => startTransition(() => setSearch(e.target.value))}
          />
        </div>
      </div>

      {error && (
        <div className="form-error-banner" style={{ marginBottom: 20 }}>
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Custom Permissions / Features</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading || isPending ? (
              <tr>
                <td colSpan={5} style={{ textAlign: "center", padding: 24, color: "var(--muted)" }}>
                  Loading users...
                </td>
              </tr>
            ) : filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ textAlign: "center", padding: 24, color: "var(--muted)" }}>
                  No users found. Click "Add User" to onboard additional members.
                </td>
              </tr>
            ) : (
              filteredUsers.map((u) => (
                <tr key={u.id}>
                  <td style={{ fontWeight: 600, color: "var(--text)" }}>{u.name}</td>
                  <td>{u.email}</td>
                  <td>
                    <span
                      style={{
                        fontSize: "0.75rem",
                        fontWeight: "600",
                        textTransform: "uppercase",
                        padding: "4px 8px",
                        borderRadius: "12px",
                        backgroundColor:
                          u.role === "admin"
                            ? "#FEF2F2"
                            : u.role === "manager"
                            ? "#F0FDF4"
                            : u.role === "accountant"
                            ? "#EFF6FF"
                            : "#F8FAFC",
                        color:
                          u.role === "admin"
                            ? "#EF4444"
                            : u.role === "manager"
                            ? "#22C55E"
                            : u.role === "accountant"
                            ? "#3B82F6"
                            : "#64748B",
                      }}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                      {u.role === "admin" ? (
                        <span style={{ fontSize: "0.8rem", color: "var(--primary)", fontWeight: "600" }}>
                          Full Access (All Features)
                        </span>
                      ) : u.permissions.length === 0 ? (
                        <span style={{ fontSize: "0.8rem", color: "var(--muted)", fontStyle: "italic" }}>
                          No access features
                        </span>
                      ) : (
                        u.permissions.map((p) => (
                          <span
                            key={p}
                            style={{
                              fontSize: "0.7rem",
                              backgroundColor: "#F1F5F9",
                              color: "#475569",
                              padding: "2px 6px",
                              borderRadius: "4px",
                              fontWeight: "500",
                            }}
                          >
                            {FEATURES.find((f) => f.id === p)?.label || p}
                          </span>
                        ))
                      )}
                    </div>
                  </td>
                  <td>
                    <div className="action-buttons">
                      <button className="btn-action" onClick={() => openEditModal(u)} aria-label="Edit">
                        <Edit2 size={14} />
                      </button>
                      <button className="btn-action delete" onClick={() => handleDelete(u.id)} aria-label="Delete">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <div className="modal-header">
              <h3>{editingUser ? "Edit User Permissions" : "Add New User"}</h3>
              <button className="modal-close" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit(onSubmit)}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Full Name</label>
                  <div className="input-wrapper">
                    <input
                      {...register("name")}
                      placeholder="e.g. John Doe"
                      disabled={!!editingUser}
                    />
                  </div>
                  {errors.name && <p className="form-error-text">{errors.name.message}</p>}
                </div>

                <div className="form-group">
                  <label>Email Address</label>
                  <div className="input-wrapper">
                    <input
                      type="email"
                      {...register("email")}
                      placeholder="e.g. john@company.com"
                      disabled={!!editingUser}
                    />
                  </div>
                  {errors.email && <p className="form-error-text">{errors.email.message}</p>}
                </div>

                {!editingUser && (
                  <div className="form-group">
                    <label>Initial Password</label>
                    <div className="input-wrapper">
                      <input
                        type="password"
                        {...register("password")}
                        placeholder="Must be at least 6 characters"
                      />
                    </div>
                    {errors.password && <p className="form-error-text">{errors.password.message}</p>}
                  </div>
                )}

                <div className="form-group">
                  <label>Role</label>
                  <div className="input-wrapper">
                    <input
                      type="text"
                      {...register("role")}
                      placeholder="e.g. Manager, Accountant, Clerk..."
                    />
                  </div>
                  {errors.role && <p className="form-error-text">{errors.role.message}</p>}
                </div>

                <div className="form-group" style={{ marginTop: "20px" }}>
                  <label style={{ fontWeight: "600", marginBottom: "8px", display: "block" }}>Custom Feature Permissions</label>
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {FEATURES.map((feature) => (
                      <label
                        key={feature.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          fontSize: "0.9rem",
                          color: "var(--text)",
                          cursor: "pointer",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={selectedPermissions.includes(feature.id)}
                          onChange={() => handleTogglePermission(feature.id)}
                          style={{ width: "16px", height: "16px" }}
                        />
                        {feature.label}
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <AuthButton type="button" variant="secondary" onClick={() => setModalOpen(false)} style={{ width: "auto" }}>
                  Cancel
                </AuthButton>
                <AuthButton type="submit" loading={isSubmitting} style={{ width: "auto" }}>
                  {editingUser ? "Save Permissions" : "Add User"}
                </AuthButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
