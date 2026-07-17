import type { ReactNode } from "react";
import { BookOpen, Check } from "lucide-react";

const features = [
  "GST Ready",
  "Inventory Management",
  "Multi Company Support",
  "Customer Ledger",
  "Secure Authentication",
  "Cloud Based",
  "Fast & Reliable",
];

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="auth-layout">
      <aside className="auth-left">
        <div className="brand-logo">
          <div className="brand-logo-icon">
            <BookOpen strokeWidth={2.5} />
          </div>
          <span className="brand-logo-text">Ledgerly</span>
        </div>

        <h2>Run your business smarter.</h2>
        <p className="tagline">
          Manage invoices, inventory, customers, GST, vendors, and reports
          — from one powerful platform.
        </p>

        <ul className="feature-list">
          {features.map((f) => (
            <li key={f}>
              <span className="feature-check">
                <Check />
              </span>
              {f}
            </li>
          ))}
        </ul>

        <div className="auth-illustration">
          <svg viewBox="0 0 400 220" fill="none" xmlns="http://www.w3.org/2000/svg">
            {/* Dashboard / Analytics illustration */}
            {/* Monitor */}
            <rect x="80" y="20" width="240" height="150" rx="12" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5"/>
            <rect x="80" y="20" width="240" height="20" rx="12" fill="rgba(255,255,255,0.08)"/>
            <circle cx="96" cy="30" r="3" fill="rgba(255,255,255,0.4)"/>
            <circle cx="108" cy="30" r="3" fill="rgba(255,255,255,0.3)"/>
            <circle cx="120" cy="30" r="3" fill="rgba(255,255,255,0.2)"/>
            {/* Chart bars */}
            <rect x="105" y="130" width="22" height="25" rx="3" fill="rgba(255,255,255,0.35)"/>
            <rect x="135" y="110" width="22" height="45" rx="3" fill="rgba(255,255,255,0.45)"/>
            <rect x="165" y="90" width="22" height="65" rx="3" fill="rgba(255,255,255,0.55)"/>
            <rect x="195" y="100" width="22" height="55" rx="3" fill="rgba(255,255,255,0.4)"/>
            <rect x="225" y="75" width="22" height="80" rx="3" fill="rgba(255,255,255,0.6)"/>
            <rect x="255" y="85" width="22" height="70" rx="3" fill="rgba(255,255,255,0.5)"/>
            {/* Line chart overlay */}
            <polyline points="116,125 146,105 176,82 206,95 236,68 266,78"
              fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            <circle cx="116" cy="125" r="3" fill="white" opacity="0.9"/>
            <circle cx="146" cy="105" r="3" fill="white" opacity="0.9"/>
            <circle cx="176" cy="82" r="3" fill="white" opacity="0.9"/>
            <circle cx="206" cy="95" r="3" fill="white" opacity="0.9"/>
            <circle cx="236" cy="68" r="3" fill="white" opacity="0.9"/>
            <circle cx="266" cy="78" r="3" fill="white" opacity="0.9"/>
            {/* Stat cards */}
            <rect x="100" y="50" width="78" height="28" rx="5" fill="rgba(255,255,255,0.15)"/>
            <rect x="108" y="57" width="40" height="5" rx="2" fill="rgba(255,255,255,0.5)"/>
            <rect x="108" y="66" width="25" height="4" rx="2" fill="rgba(255,255,255,0.3)"/>
            <rect x="190" y="50" width="78" height="28" rx="5" fill="rgba(255,255,255,0.15)"/>
            <rect x="198" y="57" width="40" height="5" rx="2" fill="rgba(255,255,255,0.5)"/>
            <rect x="198" y="66" width="25" height="4" rx="2" fill="rgba(255,255,255,0.3)"/>
            {/* Monitor stand */}
            <rect x="185" y="170" width="30" height="8" rx="2" fill="rgba(255,255,255,0.2)"/>
            <rect x="170" y="178" width="60" height="6" rx="3" fill="rgba(255,255,255,0.15)"/>
            {/* Side elements — invoice */}
            <rect x="20" y="70" width="45" height="58" rx="6" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.2)" strokeWidth="1"/>
            <rect x="28" y="80" width="20" height="3" rx="1" fill="rgba(255,255,255,0.3)"/>
            <rect x="28" y="87" width="28" height="3" rx="1" fill="rgba(255,255,255,0.2)"/>
            <rect x="28" y="94" width="15" height="3" rx="1" fill="rgba(255,255,255,0.2)"/>
            <rect x="28" y="109" width="25" height="8" rx="2" fill="rgba(255,255,255,0.25)"/>
            {/* Side elements — box */}
            <rect x="340" y="90" width="40" height="40" rx="6" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.2)" strokeWidth="1"/>
            <line x1="340" y1="103" x2="380" y2="103" stroke="rgba(255,255,255,0.15)" strokeWidth="1"/>
            <line x1="360" y1="90" x2="360" y2="130" stroke="rgba(255,255,255,0.15)" strokeWidth="1"/>
            {/* Floating coins */}
            <circle cx="48" cy="150" r="12" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.25)" strokeWidth="1"/>
            <text x="48" y="154" textAnchor="middle" fill="rgba(255,255,255,0.5)" fontSize="10" fontWeight="bold">₹</text>
            <circle cx="355" cy="60" r="10" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.2)" strokeWidth="1"/>
            <text x="355" y="64" textAnchor="middle" fill="rgba(255,255,255,0.4)" fontSize="9" fontWeight="bold">₹</text>
          </svg>
        </div>
      </aside>

      <section className="auth-right">
        <div className="auth-form-container">
          {children}
        </div>
      </section>
    </main>
  );
}

/* Re-export AuthCard and Field for backward compatibility (VerifyEmailPage imports these from RegisterPage) */
export function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <AuthLayout>
      <div className="auth-form-card">
        <h1>{title}</h1>
        <p className="subtitle">{subtitle}</p>
        {children}
      </div>
    </AuthLayout>
  );
}

export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <div className="form-group">
      <label>{label}</label>
      <div className={`input-wrapper ${error ? "input-error" : ""}`}>
        {children}
      </div>
      {error && (
        <p className="form-error-text" role="alert">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          {error}
        </p>
      )}
    </div>
  );
}
