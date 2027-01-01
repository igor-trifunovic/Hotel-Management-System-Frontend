import { useEffect, useState, type FormEvent } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { apiFetch } from "../services/api";

type Role = "USER" | "RECEPTIONIST" | "MANAGER";
type Account = {
  id: number;
  name: string;
  email: string;
  role: Role;
  disabled: boolean;
  editable: boolean;
};
type Overview = {
  rooms: number;
  bookedTonight: number;
  arrivals: number;
  departures: number;
  monthlyBookingValue: number;
};

export default function Management() {
  const { hotelId, hotelIds } = useOutletContext<{ hotelId?: number; hotelIds: number[] }>();
  const [, setParams] = useSearchParams();
  if (hotelId && !hotelIds.includes(hotelId)) {
    return <p role="alert">You do not manage this hotel.</p>;
  }
  const selected = hotelId ?? hotelIds[0];
  return (
    <div className="ops-page">
      <label className="ops-scope-form">Hotel
        <select value={selected} onChange={event => setParams({ hotelId: event.target.value })}>
          {hotelIds.map(id => <option key={id} value={id}>Hotel #{id}</option>)}
        </select>
      </label>
      <HotelManagement key={selected} hotelId={selected} />
    </div>
  );
}

function HotelManagement({ hotelId }: { hotelId: number }) {
  const base = `/api/staff/hotels/${hotelId}`;
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [overview, setOverview] = useState<Overview>();
  const [revision, setRevision] = useState(0);
  const [editing, setEditing] = useState<Account>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const options = { auth: true, signal: controller.signal };
    Promise.all([
      apiFetch<Account[]>(base + "/accounts", options),
      apiFetch<Overview>(base + "/overview", options),
    ]).then(([people, metrics]) => {
      if (!controller.signal.aborted) {
        setAccounts(people);
        setOverview(metrics);
      }
    }).catch(() => {
      if (!controller.signal.aborted) {
        setAccounts([]);
        setOverview(undefined);
        setError("Cannot load this hotel's management data.");
      }
    });
    return () => controller.abort();
  }, [base, revision]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const name = String(values.get("name")).trim();
    const role = String(values.get("role"));
    const disabled = values.has("disabled");
    if (editing && (role !== editing.role || disabled !== editing.disabled)) {
      if (!window.confirm(`Apply this access change to ${editing.email} across all linked hotels?`)) return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (editing) {
        await apiFetch(base + "/accounts/" + editing.id, {
          auth: true, method: "PUT", body: { name, role, disabled },
        });
        setNotice("Account updated.");
      } else {
        await apiFetch(base + "/accounts", { auth: true, body: { name, role, email: values.get("email") } });
        setNotice("A password setup link was sent to the new account.");
      }
      form.reset();
      setEditing(undefined);
      setRevision(value => value + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save this account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="ops-page">
      <div className="ops-page-heading">
        <div><h1>Hotel management</h1><p>Hotel #{hotelId}</p></div>
      </div>
      {overview && (
        <section className="ops-metrics" aria-label="Hotel performance">
          <article className="ops-metric"><span>Rooms booked tonight</span>
            <strong>{overview.bookedTonight} / {overview.rooms}</strong></article>
          <article className="ops-metric"><span>Arrivals today</span><strong>{overview.arrivals}</strong></article>
          <article className="ops-metric"><span>Departures today</span><strong>{overview.departures}</strong></article>
          <article className="ops-metric"><span>Booking value · arrivals this month</span>
            <strong>{overview.monthlyBookingValue.toLocaleString("en", { style: "currency", currency: "EUR" })}</strong>
          </article>
        </section>
      )}
      <section className="ops-panel">
        <div className="ops-section-heading"><h2>Accounts</h2></div>
        <p>Access changes apply to the entire account. Your own account and accounts outside your scope are read-only.</p>
        <div className="ops-table-wrap">
          <table className="ops-table">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>{accounts.map(account => (
              <tr key={account.id}>
                <th scope="row">{account.name}</th><td>{account.email}</td><td>{account.role}</td>
                <td>{account.disabled ? "Deactivated" : "Active"}</td>
                <td>{account.editable && (
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busy}
                    aria-label={`Edit ${account.email}`} onClick={() => {
                      setEditing(account);
                      setNotice("");
                      setError("");
                      requestAnimationFrame(() => document.getElementById("account-name")?.focus());
                    }}>Edit</button>
                )}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>
      <section className="ops-panel">
        <div className="ops-section-heading"><h2>{editing ? `Edit ${editing.email}` : "Invite an account"}</h2></div>
        {error && <p className="ops-error" role="alert">{error}</p>}
        {notice && <p className="ops-notice" role="status">{notice}</p>}
        <form key={editing?.id ?? "new"} onSubmit={submit}>
          <fieldset className="reception-fields" disabled={busy || !overview}>
            <div className="form-group">
              <label htmlFor="account-name">Name</label>
              <input id="account-name" name="name" defaultValue={editing?.name} required maxLength={100} />
            </div>
            {!editing && <div className="form-group">
              <label htmlFor="account-email">Email</label>
              <input id="account-email" name="email" type="email" maxLength={150} required />
            </div>}
            <div className="form-group">
              <label htmlFor="account-role">Role</label>
              <select id="account-role" name="role" defaultValue={editing?.role ?? "USER"}>
                <option value="USER">User</option>
                <option value="RECEPTIONIST">Receptionist</option>
                <option value="MANAGER">Manager</option>
              </select>
            </div>
            {editing && <label><input type="checkbox" name="disabled" defaultChecked={editing.disabled} /> Deactivate globally</label>}
            <button type="submit" className="btn btn-primary">{editing ? "Save changes" : "Send invitation"}</button>
            {editing && <button type="button" className="btn btn-secondary" onClick={() => setEditing(undefined)}>Cancel</button>}
          </fieldset>
        </form>
      </section>
    </main>
  );
}
