
import { useEffect, useState } from "react";
import {
  LayoutDashboard, Users, CalendarDays, Wallet,
  BriefcaseBusiness, UserRound, FileSpreadsheet,
  Settings, Moon, Sun, LogOut, Plus, Download,
  FileText, Database, RefreshCw
} from "lucide-react";

import {
  ResponsiveContainer, BarChart, Bar,
  XAxis, YAxis, Tooltip, CartesianGrid
} from "recharts";

import api from "./api";

const menus = [
  ["Dashboard", LayoutDashboard],
  ["Clients", Users],
  ["Appointments", CalendarDays],
  ["Services", BriefcaseBusiness],
  ["Employees", UserRound],
  ["Finance", Wallet],
  ["Reports", FileSpreadsheet],
  ["Settings", Settings]
];

export default function App() {
  const [token, setToken] = useState(
    localStorage.getItem("beautyflow_token")
  );
  const [user, setUser] = useState(null);
  const [page, setPage] = useState("Dashboard");
  const [theme, setTheme] = useState(
    localStorage.getItem("beautyflow_theme") || "light"
  );

  const [data, setData] = useState({
    dashboard: {},
    clients: [],
    appointments: [],
    services: [],
    employees: [],
    finance: {}
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    setError("");

    try {
      const [d, c, a, s, e, f] = await Promise.all([
        api.get("/dashboard"),
        api.get("/clients"),
        api.get("/appointments"),
        api.get("/services"),
        api.get("/employees"),
        api.get("/finance")
      ]);

      setData({
        dashboard: d.data,
        clients: c.data,
        appointments: a.data,
        services: s.data,
        employees: e.data,
        finance: f.data
      });
    } catch (err) {
      setError(
        err.response?.data?.detail || "Unable to load data"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("beautyflow_theme", theme);
  }, [theme]);

  useEffect(() => {
    if (token) load();
  }, [token]);

  async function login(username, password) {
    try {
      const response = await api.post("/auth/login", {
        username, password
      });

      localStorage.setItem(
        "beautyflow_token",
        response.data.access_token
      );

      setToken(response.data.access_token);
      setUser(response.data.user);
    } catch {
      setError("Incorrect username or password");
    }
  }

  function logout() {
    localStorage.removeItem("beautyflow_token");
    setToken(null);
    setUser(null);
  }

  async function addClient() {
    const name = prompt("Client name");
    if (!name?.trim()) return;

    try {
      await api.post("/clients", { name: name.trim() });
      await load();
    } catch (err) {
      alert(err.response?.data?.detail || "Error");
    }
  }

  async function downloadFile(endpoint, filename) {
    try {
      const response = await api.get(endpoint, {
        responseType: "blob"
      });

      const url = URL.createObjectURL(response.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();

      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      alert("Export failed");
    }
  }

  if (!token) {
    return (
      <Login
        onLogin={login}
        error={error}
      />
    );
  }

  const d = data.dashboard;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">B</div>
          <div>
            <strong>BeautyFlow</strong>
            <small>CRM PLATFORM</small>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>

        {menus.map(([name, Icon]) => (
          <button
            key={name}
            className={`nav-item ${page === name ? "selected" : ""}`}
            onClick={() => setPage(name)}
          >
            <Icon size={18} />
            {name}
          </button>
        ))}

        <div className="sidebar-bottom">
          <small>{user?.username || "CRM User"}</small>
          <button className="nav-item" onClick={logout}>
            <LogOut size={18} /> Logout
          </button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <h1>{page}</h1>
            <p>Business management workspace</p>
          </div>

          <div className="top-actions">
            <button
              className="icon-btn"
              onClick={() => setTheme(
                theme === "light" ? "dark" : "light"
              )}
              title="Change theme"
            >
              {theme === "light" ? <Moon /> : <Sun />}
            </button>

            <button className="icon-btn" onClick={load}>
              <RefreshCw size={18} />
            </button>
          </div>
        </header>

        {error && <div className="error">{error}</div>}

        {loading && <div className="loading">Updating...</div>}

        {page === "Dashboard" && (
          <>
            <section className="metrics">
              <Metric
                title="Total clients"
                value={d.clients ?? 0}
                icon={<Users />}
              />
              <Metric
                title="Appointments today"
                value={d.appointments_today ?? 0}
                icon={<CalendarDays />}
              />
              <Metric
                title="Monthly revenue"
                value={`€${d.revenue ?? 0}`}
                icon={<Wallet />}
              />
              <Metric
                title="Monthly profit"
                value={`€${data.finance.profit ?? 0}`}
                icon={<BriefcaseBusiness />}
              />
            </section>

            <section className="panel">
              <h3>Popular services</h3>

              <div className="chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={d.top_services || []}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis dataKey="name" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar
                      dataKey="count"
                      fill="#8270dc"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </>
        )}

        {page === "Clients" && (
          <section className="panel">
            <PanelHeader
              title="Client database"
              action="Add client"
              onClick={addClient}
            />
            <Table
              columns={["ID", "Name", "Phone", "Email", "Points"]}
              rows={data.clients.map(c => [
                c.id, c.name, c.phone || "-",
                c.email || "-", c.points
              ])}
            />
            <button onClick={() =>
              downloadFile("/excel/export", "beautyflow.xlsx")
            }>
              <Download size={16} /> Export Excel
            </button>
          </section>
        )}

        {page === "Appointments" && (
          <section className="panel">
            <h3>Appointments</h3>
            <Table
              columns={[
                "ID", "Client", "Employee",
                "Service", "Date", "Status", "Price"
              ]}
              rows={data.appointments.map(a => [
                a.id, a.client_id, a.employee_id,
                a.service_id, a.appointment_date,
                a.status, `€${a.price}`
              ])}
            />
          </section>
        )}

        {page === "Services" && (
          <section className="panel">
            <h3>Services</h3>
            <Table
              columns={["ID", "Service", "Price", "Duration"]}
              rows={data.services.map(s => [
                s.id, s.name, `€${s.price}`, `${s.duration} min`
              ])}
            />
          </section>
        )}

        {page === "Employees" && (
          <section className="panel">
            <h3>Employees</h3>
            <Table
              columns={["ID", "Name", "Position", "Active"]}
              rows={data.employees.map(e => [
                e.id, e.name, e.position,
                e.active ? "Yes" : "No"
              ])}
            />
          </section>
        )}

        {page === "Finance" && (
          <section className="metrics">
            <Metric title="Revenue" value={`€${data.finance.revenue ?? 0}`} />
            <Metric title="Expenses" value={`€${data.finance.expenses ?? 0}`} />
            <Metric title="Profit" value={`€${data.finance.profit ?? 0}`} />
          </section>
        )}

        {page === "Reports" && (
          <section className="panel">
            <h3>Reports center</h3>
            <button onClick={() =>
              downloadFile("/excel/export", "beautyflow.xlsx")
            }>
              <Download size={16} /> Excel report
            </button>
            <button onClick={() =>
              downloadFile("/reports/monthly.pdf", "monthly-report.pdf")
            }>
              <FileText size={16} /> PDF report
            </button>
          </section>
        )}

        {page === "Settings" && (
          <section className="panel">
            <h3>System settings</h3>
            <p>Current role: {user?.role || "User"}</p>
            <p>Theme: {theme}</p>
            <p>Database: Local SQLite</p>
            {user?.role === "admin" && (
              <button onClick={async () => {
                await api.post("/backup");
                alert("Backup completed");
              }}>
                <Database size={16} /> Create backup
              </button>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

function Login({ onLogin, error }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={e => {
        e.preventDefault();
        onLogin(username, password);
      }}>
        <h1>BeautyFlow</h1>
        <p>Sign in to your workspace</p>
        <input
          placeholder="Username"
          value={username}
          onChange={e => setUsername(e.target.value)}
        />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={e => setPassword(e.target.value)}
        />
        {error && <p className="error">{error}</p>}
        <button className="primary" type="submit">
          Sign in
        </button>
      </form>
    </div>
  );
}

function Metric({ title, value, icon }) {
  return (
    <div className="metric">
      <div className="metric-icon">{icon}</div>
      <p>{title}</p>
      <h2>{value}</h2>
    </div>
  );
}

function PanelHeader({ title, action, onClick }) {
  return (
    <div className="panel-header">
      <h3>{title}</h3>
      <button className="primary" onClick={onClick}>
        <Plus size={16} /> {action}
      </button>
    </div>
  );
}

function Table({ columns, rows }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>{columns.map(c => <th key={c}>{c}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((value, j) => (
                <td key={j}>{String(value ?? "-")}</td>
              ))}
            </tr>
          ))}
          {!rows.length && (
            <tr>
              <td colSpan={columns.length}>No records found</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

