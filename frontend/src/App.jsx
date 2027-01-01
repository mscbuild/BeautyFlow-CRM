import { useEffect, useState } from "react";
import api from "./api";
import {
  LayoutDashboard, Users, CalendarDays,
  Wallet, FileSpreadsheet, Plus, Download
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar,
  XAxis, Tooltip, CartesianGrid
} from "recharts";
import "./styles.css";

export default function App() {
  const [page, setPage] = useState("Dashboard");
  const [dashboard, setDashboard] = useState({});
  const [clients, setClients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [services, setServices] = useState([]);

  async function loadData() {
    const [d, c, a, s] = await Promise.all([
      api.get("/dashboard"),
      api.get("/clients"),
      api.get("/appointments"),
      api.get("/services")
    ]);

    setDashboard(d.data);
    setClients(c.data);
    setAppointments(a.data);
    setServices(s.data);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function addClient() {
    const name = prompt("Client name:");
    if (!name?.trim()) return;

    await api.post("/clients", { name });
    loadData();
  }

  async function exportExcel() {
    const response = await api.get("/excel/export", {
      responseType: "blob"
    });

    const url = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = "clients.xlsx";
    link.click();
    URL.revokeObjectURL(url);
  }

  const menu = [
    ["Dashboard", LayoutDashboard],
    ["Clients", Users],
    ["Appointments", CalendarDays],
    ["Services", FileSpreadsheet],
    ["Finance", Wallet]
  ];

  return (
    <div className="app">
      <aside className="sidebar">
        <h2>BeautyFlow</h2>
        <p className="subtitle">CRM MANAGEMENT</p>

        {menu.map(([name, Icon]) => (
          <button
            key={name}
            className={page === name ? "active" : ""}
            onClick={() => setPage(name)}
          >
            <Icon size={18} />
            {name}
          </button>
        ))}
      </aside>

      <main className="content">
        <header>
          <div>
            <h1>{page}</h1>
            <p>BeautyFlow business management</p>
          </div>
          <button className="primary" onClick={addClient}>
            <Plus size={17} /> Add client
          </button>
        </header>

        {page === "Dashboard" && (
          <>
            <section className="cards">
              <Metric title="Revenue" value={
                `€${dashboard.revenue ?? 0}`
              } />
              <Metric title="Clients" value={
                dashboard.clients ?? 0
              } />
              <Metric title="Appointments today" value={
                dashboard.appointments_today ?? 0
              } />
              <Metric title="Profit" value={
                `€${dashboard.profit ?? 0}`
              } />
            </section>

            <section className="panel">
              <h3>Business overview</h3>
              <p>
                Monthly revenue: €{dashboard.revenue ?? 0}
              </p>
              <p>
                Monthly expenses: €{dashboard.expenses ?? 0}
              </p>
              <p>
                Monthly profit: €{dashboard.profit ?? 0}
              </p>
            </section>
          </>
        )}

        {page === "Clients" && (
          <section className="panel">
            <div className="panel-header">
              <h3>Client database</h3>
              <button onClick={exportExcel}>
                <Download size={16} /> Export Excel
              </button>
            </div>

            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Email</th>
                </tr>
              </thead>
              <tbody>
                {clients.map(c => (
                  <tr key={c.id}>
                    <td>{c.id}</td>
                    <td>{c.name}</td>
                    <td>{c.phone || "-"}</td>
                    <td>{c.email || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {page === "Appointments" && (
          <section className="panel">
            <h3>Appointments</h3>
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Client ID</th>
                  <th>Service ID</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Price</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map(a => (
                  <tr key={a.id}>
                    <td>{a.id}</td>
                    <td>{a.client_id}</td>
                    <td>{a.service_id}</td>
                    <td>{a.appointment_date}</td>
                    <td>{a.status}</td>
                    <td>€{a.price}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {page === "Services" && (
          <section className="panel">
            <h3>Services and prices</h3>
            <table>
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Price</th>
                  <th>Duration</th>
                </tr>
              </thead>
              <tbody>
                {services.map(s => (
                  <tr key={s.id}>
                    <td>{s.name}</td>
                    <td>€{s.price}</td>
                    <td>{s.duration} min</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {page === "Finance" && (
          <section className="panel">
            <h3>Financial overview</h3>
            <h2>€{dashboard.revenue ?? 0}</h2>
            <p>Revenue this month</p>
            <h2>€{dashboard.expenses ?? 0}</h2>
            <p>Expenses this month</p>
            <h2>€{dashboard.profit ?? 0}</h2>
            <p>Net operating result</p>
          </section>
        )}
      </main>
    </div>
  );
}

function Metric({ title, value }) {
  return (
    <div className="metric">
      <p>{title}</p>
      <h2>{value}</h2>
    </div>
  );
}
