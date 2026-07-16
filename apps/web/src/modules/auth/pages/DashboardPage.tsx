import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import type { FormEvent } from "react";

import { createCompany, listCompanies, logout, switchCompany, toApiFailure } from "../api";
import { useAuthStore } from "../store";

export function DashboardPage() {
  const session = useAuthStore((state) => state.session);
  const setSession = useAuthStore((state) => state.setSession);
  const setActiveCompany = useAuthStore((state) => state.setActiveCompany);
  const clearSession = useAuthStore((state) => state.clearSession);
  const navigate = useNavigate();
  const [message, setMessage] = useState<string>();
  const [adding, setAdding] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [companyState, setCompanyState] = useState("");
  const [companyGstin, setCompanyGstin] = useState("");

  useEffect(() => {
    if (!session) return;
    listCompanies(session.accessToken).then((companies) => {
      const activeCompany = companies.find((company) => company.company_id === session.activeCompany.company_id) ?? companies[0];
      if (activeCompany) setSession({ ...session, companies, activeCompany });
    }).catch((error) => setMessage(toApiFailure(error).message));
  }, []); // The request is only needed on entry; switching updates the store directly.

  if (!session) return <Navigate to="/login" replace />;

  const selectCompany = async (companyId: string) => {
    if (companyId === session.activeCompany.company_id) return;
    setMessage(undefined);
    try {
      const result = await switchCompany(session.accessToken, companyId);
      setActiveCompany(result.accessToken, result.company);
      setMessage(`Switched to ${result.company.company_name}.`);
    } catch (error) { setMessage(toApiFailure(error).message); }
  };
  const addBusiness = async (event: FormEvent) => {
    event.preventDefault(); setMessage(undefined);
    try {
      const company = await createCompany(session.accessToken, { company_name: companyName, company_state: companyState, company_gstin: companyGstin || undefined });
      const companies = [...session.companies, company];
      setSession({ ...session, companies }); setAdding(false); setCompanyName(""); setCompanyState(""); setCompanyGstin("");
      await selectCompany(company.company_id);
    } catch (error) { setMessage(toApiFailure(error).message); }
  };
  const signOut = async () => { try { await logout(session.accessToken); } finally { clearSession(); navigate("/login", { replace: true }); } };

  return <main className="dashboard-shell"><header className="dashboard-header"><div><p className="brand">Ledgerly</p><h1>{session.activeCompany.company_name}</h1><p className="subtitle">Signed in as {session.user.name} - {session.activeCompany.role}</p></div><button className="secondary" onClick={signOut}>Sign out</button></header>
    <section className="dashboard-card"><h2>Business switcher</h2><p className="subtitle">Your data is always scoped to the selected business.</p>
      <div className="company-list">{session.companies.map((company) => <button key={company.company_id} className={company.company_id === session.activeCompany.company_id ? "company selected" : "company"} onClick={() => selectCompany(company.company_id)}><span>{company.company_name}</span><small>{company.role}</small></button>)}</div>
      <button className="secondary" onClick={() => setAdding((value) => !value)}>{adding ? "Cancel" : "Add another business"}</button>
      {adding && <form className="add-company" onSubmit={addBusiness}><label>Business name<input required value={companyName} onChange={(event) => setCompanyName(event.target.value)} /></label><label>Business state<input required value={companyState} onChange={(event) => setCompanyState(event.target.value)} /></label><label>GSTIN (optional)<input maxLength={15} value={companyGstin} onChange={(event) => setCompanyGstin(event.target.value)} /></label><button className="primary">Create and switch</button></form>}
      {message && <p className="form-notice" role="status">{message}</p>}
    </section>
  </main>;
}
