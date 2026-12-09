import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";

import {
  getCompanyProfile,
  updateCompanyProfile,
  type CompanyProfile,
} from "../auth/api";
import { AuthButton } from "../auth/components/AuthButton";

const profileSchema = z.object({
  legalName: z.string().min(2, "Legal name must be at least 2 characters"),
  gstin: z.string().length(15, "GSTIN must be exactly 15 characters").optional().or(z.literal("")),
  state: z.string().min(2, "State is required"),
  address: z.string().min(2, "Address is required").optional().or(z.literal("")),
  logoUrl: z.string().optional().or(z.literal("")),
  bankName: z.string().optional().or(z.literal("")),
  bankAccountNo: z.string().optional().or(z.literal("")),
  bankIfsc: z.string().optional().or(z.literal("")),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export function CompanyPage() {
  const [profile, setProfile] = useState<CompanyProfile | null>(null);
  const [profileError, setProfileError] = useState<string>();
  const [profileSuccess, setProfileSuccess] = useState<string>();
  const [loading, setLoading] = useState(true);



  const {
    register: registerProfile,
    handleSubmit: handleProfileSubmit,
    setValue: setProfileValue,
    formState: { errors: profileErrors, isSubmitting: profileSubmitting },
  } = useForm({
    resolver: zodResolver(profileSchema),
  });

  const loadData = async () => {
    setLoading(true);
    setProfileError(undefined);
    try {
      const profData = await getCompanyProfile();
      setProfile(profData);

      // Populate form
      setProfileValue("legalName", profData.legalName);
      setProfileValue("gstin", profData.gstin || "");
      setProfileValue("state", profData.state);
      setProfileValue("address", profData.address || "");
      setProfileValue("logoUrl", profData.logoUrl || "");
      setProfileValue("bankName", profData.bankName || "");
      setProfileValue("bankAccountNo", profData.bankAccountNo || "");
      setProfileValue("bankIfsc", profData.bankIfsc || "");
    } catch (err: any) {
      setProfileError("Failed to load settings data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const onProfileSubmit = async (values: ProfileFormValues) => {
    setProfileError(undefined);
    setProfileSuccess(undefined);
    try {
      const updated = await updateCompanyProfile({
        legalName: values.legalName,
        gstin: values.gstin || null,
        state: values.state,
        address: values.address || null,
        logoUrl: values.logoUrl || null,
        bankName: values.bankName || null,
        bankAccountNo: values.bankAccountNo || null,
        bankIfsc: values.bankIfsc || null,
      });
      setProfile(updated);
      setProfileSuccess("Company profile updated successfully!");
    } catch (err: any) {
      setProfileError(err.response?.data?.detail?.message || "Failed to update profile");
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: 48 }}>
        <span className="btn-spinner" style={{ borderColor: "var(--primary)" }} /> Loading settings...
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Company Settings</h1>
      </div>

      <div style={{ maxWidth: 600 }}>
        <section className="settings-column">
          <div className="add-business-form" style={{ background: "white", padding: 24, margin: 0 }}>
            <h2 style={{ fontSize: "1.1rem", fontWeight: 700, margin: "0 0 16px" }}>Business Profile</h2>
            
            {profileError && (
              <div className="form-error-banner" style={{ marginBottom: 16 }}>
                <AlertCircle />
                <span>{profileError}</span>
              </div>
            )}

            {profileSuccess && (
              <div className="form-success-banner" style={{ marginBottom: 16 }}>
                <CheckCircle2 />
                <span>{profileSuccess}</span>
              </div>
            )}

            <form onSubmit={handleProfileSubmit(onProfileSubmit)}>
              <div className="form-group">
                <label>Business / Legal Name</label>
                <div className="input-wrapper">
                  <input {...registerProfile("legalName")} placeholder="Acme Corporation" />
                </div>
                {profileErrors.legalName && <p className="form-error-text">{profileErrors.legalName.message}</p>}
              </div>

              <div className="form-group">
                <label>GSTIN (Optional)</label>
                <div className="input-wrapper">
                  <input {...registerProfile("gstin")} placeholder="22AAAAA0000A1Z5" maxLength={15} />
                </div>
                {profileErrors.gstin && <p className="form-error-text">{profileErrors.gstin.message}</p>}
              </div>

              <div className="form-group">
                <label>Business State</label>
                <div className="input-wrapper">
                  <input {...registerProfile("state")} placeholder="e.g. Maharashtra" />
                </div>
                {profileErrors.state && <p className="form-error-text">{profileErrors.state.message}</p>}
              </div>

              <div className="form-group">
                <label>Registered Address</label>
                <div className="input-wrapper">
                  <input {...registerProfile("address")} placeholder="Full company address for invoices" />
                </div>
                {profileErrors.address && <p className="form-error-text">{profileErrors.address.message}</p>}
              </div>

              <h3 style={{ fontSize: "0.95rem", fontWeight: 700, margin: "24px 0 12px", borderBottom: "1px solid var(--border)", paddingBottom: 6 }}>
                Invoice Customization (Logo & Bank Details)
              </h3>

              <div className="form-group">
                <label>Logo Image URL (Optional)</label>
                <div className="input-wrapper">
                  <input {...registerProfile("logoUrl")} placeholder="https://example.com/logo.png" />
                </div>
                {profileErrors.logoUrl && <p className="form-error-text">{profileErrors.logoUrl.message}</p>}
              </div>

              <div className="form-group">
                <label>Bank Name (Optional)</label>
                <div className="input-wrapper">
                  <input {...registerProfile("bankName")} placeholder="e.g. State Bank of India" />
                </div>
                {profileErrors.bankName && <p className="form-error-text">{profileErrors.bankName.message}</p>}
              </div>

              <div className="form-group">
                <label>Bank Account Number (Optional)</label>
                <div className="input-wrapper">
                  <input {...registerProfile("bankAccountNo")} placeholder="e.g. 1234567890" />
                </div>
                {profileErrors.bankAccountNo && <p className="form-error-text">{profileErrors.bankAccountNo.message}</p>}
              </div>

              <div className="form-group">
                <label>Bank IFSC Code (Optional)</label>
                <div className="input-wrapper">
                  <input {...registerProfile("bankIfsc")} placeholder="e.g. SBIN0001234" />
                </div>
                {profileErrors.bankIfsc && <p className="form-error-text">{profileErrors.bankIfsc.message}</p>}
              </div>

              <div style={{ marginTop: 24 }}>
                <AuthButton type="submit" loading={profileSubmitting}>
                  Save Profile Settings
                </AuthButton>
              </div>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
