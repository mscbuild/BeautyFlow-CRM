import React, { useEffect, useState, useCallback } from "react";

import {
  LayoutDashboard,
  Users,
  CalendarDays,
  Wallet,
  BriefcaseBusiness,
  UserRound,
  FileSpreadsheet,
  Settings,
  Moon,
  Sun,
  LogOut,
  Plus,
  Download,
  FileText,
  Database,
  RefreshCw,
  AlertCircle,
  TrendingUp
} from "lucide-react";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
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
  const [loginLoading, setLoginLoading] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("beautyflow_theme", theme);
  }, [theme]);

  function logout() {
    localStorage.removeItem("beautyflow_token");

    setToken(null);
    setUser(null);

    setData({
      dashboard: {},
      clients: [],
      appointments: [],
      services: [],
      employees: [],
      finance: {}
    });

    setPage("Dashboard");
    setError("");
  }

  const load = useCallback(async () => {
    if (!token) return;

    setLoading(true);
    setError("");

    const requests = [
      api.get("/dashboard"),
      api.get("/clients"),
      api.get("/appointments"),
      api.get("/services"),
      api.get("/employees"),
      api.get("/finance")
    ];

    try {
      const results = await Promise.allSettled(requests);

      const getData = (index, fallback) => {
        const result = results[index];

        if (result.status === "fulfilled") {
          return result.value.data;
        }

        console.error("API error:", result.reason);
        return fallback;
      };

      const unauthorized = results.some(result =>
        result.status === "rejected" &&
        result.reason?.response?.status === 401
      );

      if (unauthorized) {
        logout();
        setError("Session expired. Please sign in again.");
        return;
      }

      const dashboard = getData(0, {});
      const clients = getData(1, []);
      const appointments = getData(2, []);
      const services = getData(3, []);
      const employees = getData(4, []);
      const finance = getData(5, {});

      setData({
        dashboard,
        clients: Array.isArray(clients) ? clients : [],
        appointments: Array.isArray(appointments) ? appointments : [],
        services: Array.isArray(services) ? services : [],
        employees: Array.isArray(employees) ? employees : [],
        finance: finance || {}
      });

      if (results.some(r => r.status === "rejected")) {
        setError("Some modules could not load. Check backend API.");
      }

    } catch (err) {
      console.error("Loading error:", err);
      setError("Unable to load CRM data.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  async function login(username, password) {
    setError("");
    setLoginLoading(true);

    try {
      const response = await api.post("/auth/login", {
        username: username.trim(),
        password
      });

      const accessToken = response.data.access_token;

      if (!accessToken) {
        throw new Error("Access token not received");
      }

      localStorage.setItem("beautyflow_token", accessToken);

      setUser(response.data.user || null);
      setToken(accessToken);

    } catch (err) {
      console.error("Login error:", err);

      setError(
        err.response?.data?.detail ||
        "Login failed. Check username and password."
      );
    } finally {
      setLoginLoading(false);
    }
  }

  useEffect(() => {
    if (token) load();
  }, [token, load]);

  async function addClient() {
    const name = prompt("Client name:");

    if (!name?.trim()) return;

    const phone = prompt("Phone number (optional):") || "";
    const email = prompt("Email (optional):") || "";

    try {
      await api.post("/clients", {
        name: name.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null
      });

      alert("Client successfully added!");
      await load();

    } catch (err) {
      console.error(err);

      alert(
        err.response?.data?.detail ||
        "Unable to add client."
      );
    }
  }
    async function downloadFile(endpoint, filename) {
    try {
      const response = await api.get(endpoint, {
        responseType: "blob"
      });

      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");

      link.href = url;
      link.download = filename;

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);

    } catch (err) {
      console.error("Export error:", err);

      alert(
        err.response?.data?.detail ||
        "Export failed."
      );
    }
  }

  async function createBackup() {
    try {
      await api.post("/backup");
      alert("Backup completed successfully!");
    } catch (err) {
      console.error(err);

      alert(
        err.response?.data?.detail ||
        "Backup failed."
      );
    }
  }

  if (!token) {
    return (
      <Login
        onLogin={login}
        error={error}
        loading={loginLoading}
      />
    );
  }

  const d = data.dashboard || {};
  const finance = data.finance || {};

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
            <LogOut size={18} />
            Logout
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
              {theme === "light"
                ? <Moon size={18} />
                : <Sun size={18} />
              }
            </button>

            <button
              className="icon-btn"
              onClick={load}
              disabled={loading}
              title="Refresh data"
            >
              <RefreshCw size={18} />
            </button>

          </div>
        </header>

        {error && (
          <div className="error">
            <AlertCircle size={16} />
            {error}
          </div>
        )}

        {loading && (
          <div className="loading">
            Updating CRM data...
          </div>
        )}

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
                value={`€${finance.profit ?? 0}`}
                icon={<TrendingUp />}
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
                c.id,
                c.name,
                c.phone || "-",
                c.email || "-",
                c.points ?? 0
              ])}
            />

            <button
              onClick={() => downloadFile(
                "/excel/export",
                "beautyflow.xlsx"
              )}
            >
              <Download size={16} />
              Export Excel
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
                a.id,
                a.client_id,
                a.employee_id,
                a.service_id,
                a.appointment_date,
                a.status,
                `€${a.price ?? 0}`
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
                s.id,
                s.name,
                `€${s.price ?? 0}`,
                `${s.duration ?? 0} min`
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
                e.id,
                e.name,
                e.position || "-",
                e.active ? "Yes" : "No"
              ])}
            />
          </section>
        )}

        {page === "Finance" && (
          <>
            <section className="metrics">

              <Metric
                title="Revenue"
                value={`€${finance.revenue ?? 0}`}
                icon={<TrendingUp />}
              />

              <Metric
                title="Expenses"
                value={`€${finance.expenses ?? 0}`}
                icon={<Wallet />}
              />

              <Metric
                title="Profit"
                value={`€${finance.profit ?? 0}`}
                icon={<BriefcaseBusiness />}
              />

            </section>

            <section className="panel">
              <h3>Financial overview</h3>

              <p>Revenue: €{finance.revenue ?? 0}</p>
              <p>Expenses: €{finance.expenses ?? 0}</p>
              <p>Profit: €{finance.profit ?? 0}</p>
            </section>
          </>
        )}

        {page === "Reports" && (
          <section className="panel">
            <h3>Reports center</h3>

            <p>Download business reports.</p>

            <button
              onClick={() => downloadFile(
                "/excel/export",
                "beautyflow.xlsx"
              )}
            >
              <Download size={16} />
              Excel report
            </button>

            <button
              onClick={() => downloadFile(
                "/reports/monthly.pdf",
                "monthly-report.pdf"
              )}
            >
              <FileText size={16} />
              PDF report
            </button>
          </section>
        )}

        {page === "Settings" && (
          <section className="panel">
            <h3>System settings</h3>

            <p>Current user: {user?.username || "User"}</p>
            <p>Role: {user?.role || "User"}</p>
            <p>Theme: {theme}</p>
            <p>Database: Local SQLite</p>

            {user?.role === "admin" && (
              <button onClick={createBackup}>
                <Database size={16} />
                Create backup
              </button>
            )}
          </section>
        )}

      </main>
    </div>
  );
}
// ========================================
// LOGIN COMPONENT
// ========================================

function Login({ onLogin, error, loading }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();

    if (!username.trim() || !password) {
      return;
    }

    await onLogin(username, password);
  }

  return (
    <div className="login-page">

      <form
        className="login-card"
        onSubmit={handleSubmit}
      >

        <h1>BeautyFlow</h1>

        <p>Welcome to your business workspace</p>

        <input
          type="text"
          placeholder="Username"
          autoComplete="username"
          value={username}
          onChange={e => setUsername(e.target.value)}
          required
        />

        <input
          type="password"
          placeholder="Password"
          autoComplete="current-password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          required
        />

        {error && (
          <p className="error">{error}</p>
        )}

        <button
          className="primary"
          type="submit"
          disabled={loading}
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>

      </form>
    </div>
  );
}

// ========================================
// METRIC COMPONENT
// ========================================

function Metric({ title, value, icon }) {
  return (
    <div className="metric">

      <div className="metric-icon">
        {icon}
      </div>

      <p>{title}</p>

      <h2>{value}</h2>

    </div>
  );
}

// ========================================
// PANEL HEADER
// ========================================

function PanelHeader({ title, action, onClick }) {
  return (
    <div className="panel-header">

      <h3>{title}</h3>

      <button
        className="primary"
        onClick={onClick}
      >
        <Plus size={16} />
        {action}
      </button>

    </div>
  );
}

// ========================================
// TABLE COMPONENT
// ========================================

function Table({ columns, rows }) {
  return (
    <div className="table-scroll">

      <table>

        <thead>
          <tr>
            {columns.map(column => (
              <th key={column}>{column}</th>
            ))}
          </tr>
        </thead>

        <tbody>

          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((value, j) => (
                <td key={j}>
                  {String(value ?? "-")}
                </td>
              ))}
            </tr>
          ))}

          {!rows.length && (
            <tr>
              <td colSpan={columns.length}>
                No records found
              </td>
            </tr>
          )}

        </tbody>

      </table>

    </div>
  );
}
