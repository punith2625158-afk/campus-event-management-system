import { useState, useEffect } from "react";
import axios from "axios";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

/* ── helpers ── */
let sessionToken = null;
const token = () => sessionToken;
const authH = () => ({ headers: { Authorization: `Bearer ${token()}` } });

const CAT_COLOR = {
  Technical: { bg: "#E6F1FB", color: "#185FA5" },
  Cultural:  { bg: "#FBEAF0", color: "#993556" },
  Workshop:  { bg: "#EAF3DE", color: "#3B6D11" },
  Sports:    { bg: "#FAEEDA", color: "#854F0B" },
};
const STA_COLOR = {
  Pending:  { bg: "#FAEEDA", color: "#854F0B" },
  Approved: { bg: "#EAF3DE", color: "#3B6D11" },
  Rejected: { bg: "#FCEBEB", color: "#A32D2D" },
};

function Badge({ label, type }) {
  const map  = type === "status" ? STA_COLOR : CAT_COLOR;
  const c    = map[label] || { bg: "#eee", color: "#555" };
  return (
    <span style={{ background: c.bg, color: c.color, borderRadius: 6,
      padding: "2px 10px", fontSize: 12, fontWeight: 600 }}>
      {label}
    </span>
  );
}

function Toast({ msg, onDone }) {
  useEffect(() => { const t = setTimeout(onDone, 3000); return () => clearTimeout(t); }, []);
  return (
    <div style={{ position: "fixed", bottom: 28, right: 28,
      background: "#111", color: "#fff", borderRadius: 10,
      padding: "12px 20px", fontSize: 14, fontWeight: 500, zIndex: 9999 }}>
      {msg}
    </div>
  );
}

/* ══════════════ LOGIN ══════════════ */
function LoginPage({ onLogin }) {
  const [id, setId]   = useState("");
  const [pw, setPw]   = useState("");
  const [err, setErr] = useState("");
  const [register, setRegister] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    setBusy(true); setErr("");
    try {
      if (register) await axios.post(`${API}/auth/register`, { registerId: id, name, password: pw });
      const res = await axios.post(`${API}/auth/login`, { registerId: id, password: pw });
      sessionToken = res.data.token;
      onLogin({ role: res.data.role, name: res.data.name, registerId: res.data.registerId });
    } catch (e) {
      setErr(e.response?.data?.msg || "Request failed");
    } finally { setBusy(false); }
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center",
      justifyContent: "center", background: "#f5f5f3" }}>
      <div style={{ background: "#fff", borderRadius: 16, padding: "40px 36px",
        width: 360, border: "1px solid #e5e5e3", boxShadow: "0 2px 20px rgba(0,0,0,0.07)" }}>
        <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 6 }}>Campus Events</h2>
        <p style={{ fontSize: 14, color: "#888", marginBottom: 28 }}>{register ? "Create your student account" : "Sign in to continue"}</p>

        {err && <p style={{ color: "#A32D2D", fontSize: 13, marginBottom: 12,
          background: "#FCEBEB", padding: "8px 12px", borderRadius: 8 }}>{err}</p>}

        <label style={lbl}>Register No / Admin ID</label>
        <input style={inp} value={id} onChange={e => setId(e.target.value)}
          placeholder="Student or admin ID" />

        {register && <><label style={lbl} htmlFor="student-name">Name</label><input id="student-name" style={inp} value={name} onChange={e => setName(e.target.value)} /></>}
        <label style={lbl}>Password</label>
        <input style={inp} type="password" value={pw} onChange={e => setPw(e.target.value)}
          placeholder="Password" onKeyDown={e => e.key === "Enter" && submit()} />

        <button disabled={busy} onClick={submit} style={primaryBtn}>{busy ? "Please wait" : register ? "Create account" : "Login"}</button>
        <button style={{...outlineBtn,marginTop:12,width:"100%"}} onClick={() => {setRegister(!register);setErr("");}}>{register ? "Back to login" : "Register as a student"}</button>

        
      </div>
    </div>
  );
}

/* ══════════════ STUDENT DASHBOARD ══════════════ */
function StudentDashboard({ user, onLogout }) {
  const [tab, setTab]     = useState("events");
  const [events, setEvts] = useState([]);
  const [myRegs, setRegs] = useState([]);
  const [search, setSrch] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => { fetchEvents(); fetchMyRegs(); }, []);

  const fetchEvents  = async () => {
    const res = await axios.get(`${API}/events`, authH());
    setEvts(res.data);
  };
  const fetchMyRegs  = async () => {
    const res = await axios.get(`${API}/registrations/my`, authH());
    setRegs(res.data);
  };

  const apply = async (event) => {
    try {
      await axios.post(`${API}/registrations`,
        { eventId: event._id, eventTitle: event.title }, authH());
      setToast(`Applied for ${event.title}!`);
      fetchMyRegs();
    } catch (e) {
      setToast(e.response?.data?.msg || "Error applying");
    }
  };

  const registeredIds = new Set(myRegs.map(r => r.eventId));
  const filtered = events.filter(e =>
    e.title.toLowerCase().includes(search.toLowerCase()) ||
    e.category.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div style={{ minHeight: "100vh", background: "#f5f5f3" }}>
      {/* Navbar */}
      <div style={navbar}>
        <span style={{ fontWeight: 700, fontSize: 16 }}>Campus Events</span>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <span style={{ fontSize: 13, color: "#666" }}>👋 {user.name}</span>
          <button onClick={onLogout} style={outlineBtn}>Logout</button>
        </div>
      </div>

      <div style={{ maxWidth: 900, margin: "0 auto", padding: "28px 20px" }}>
        {/* Tabs */}
        <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
          {["events", "my-registrations"].map(t => (
            <button key={t} onClick={() => setTab(t)}
              style={{ ...tabBtn, ...(tab === t ? tabActive : {}) }}>
              {t === "events" ? "All Events" : "My Registrations"}
            </button>
          ))}
        </div>

        {/* Events Tab */}
        {tab === "events" && (
          <>
            <input style={{ ...inp, marginBottom: 20, maxWidth: 320 }}
              placeholder="Search events..." value={search}
              onChange={e => setSrch(e.target.value)} />

            <div style={{ display: "grid", gap: 14 }}>
              {filtered.map(ev => (
                <div key={ev._id} style={card}>
                  <div style={{ display: "flex", justifyContent: "space-between",
                    alignItems: "flex-start", flexWrap: "wrap", gap: 8 }}>
                    <div>
                      <p style={{ fontWeight: 600, fontSize: 16, marginBottom: 4 }}>{ev.title}</p>
                      <p style={{ fontSize: 13, color: "#777", marginBottom: 8 }}>{ev.description}</p>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <Badge label={ev.category} />
                        <span style={metaTag}>📅 {ev.date}</span>
                        <span style={metaTag}>📍 {ev.venue}</span>
                        <span style={metaTag}>🪑 {ev.remainingSeats ?? ev.seats} of {ev.seats} seats left</span>
                      </div>
                    </div>
                    {registeredIds.has(ev._id) ? (
                      <span style={{ fontSize: 13, color: "#3B6D11", background: "#EAF3DE",
                        padding: "6px 14px", borderRadius: 8, fontWeight: 600 }}>✓ Applied</span>
                    ) : (
                      <button onClick={() => apply(ev)} style={primaryBtn}>Apply</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* My Registrations Tab */}
        {tab === "my-registrations" && (
          <div style={{ display: "grid", gap: 14 }}>
            {myRegs.length === 0 && (
              <p style={{ color: "#999", textAlign: "center", marginTop: 40 }}>No registrations yet.</p>
            )}
            {myRegs.map(r => (
              <div key={r._id} style={card}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <p style={{ fontWeight: 600, fontSize: 15 }}>{r.eventTitle}</p>
                    <p style={{ fontSize: 12, color: "#aaa", marginTop: 4 }}>
                      Applied on {new Date(r.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div><Badge label={r.status} type="status" />{r.attendedAt && <p>Attendance recorded</p>}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {toast && <Toast msg={toast} onDone={() => setToast("")} />}
    </div>
  );
}

/* ══════════════ ADMIN DASHBOARD ══════════════ */
function AdminDashboard({ user, onLogout }) {
  const [tab, setTab]     = useState("registrations");
  const [regs, setRegs]   = useState([]);
  const [events, setEvts] = useState([]);
  const [toast, setToast] = useState("");
  const [newEv, setNewEv] = useState({ title: "", category: "Technical", date: "", venue: "", seats: "", description: "" });

  useEffect(() => { fetchAll(); fetchEvents(); }, []);

  const fetchAll    = async () => {
    const res = await axios.get(`${API}/registrations/all`, authH());
    setRegs(res.data);
  };
  const fetchEvents = async () => {
    const res = await axios.get(`${API}/events`, authH());
    setEvts(res.data);
  };

  const updateStatus = async (id, status) => {
    try { await axios.patch(`${API}/registrations/${id}`, { status }, authH()); setToast(`Marked as ${status}`); await Promise.all([fetchAll(),fetchEvents()]); } catch(e) { setToast(e.response?.data?.msg || "Decision failed"); }
  };

  const createEvent = async () => {
    try {
      await axios.post(`${API}/events`, { ...newEv, seats: Number(newEv.seats) }, authH());
      setToast("Event created!");
      setNewEv({ title: "", category: "Technical", date: "", venue: "", seats: "", description: "" });
      fetchEvents();
    } catch (e) {
      setToast(e.response?.data?.msg || "Error");
    }
  };

  const deleteEvent = async (id) => {
    try { await axios.delete(`${API}/events/${id}`, authH()); setToast("Event deleted"); await fetchEvents(); } catch(e) { setToast(e.response?.data?.msg || "Deletion failed"); }
  };

  const checkIn = async (id) => {
    try { const res=await axios.post(`${API}/registrations/${id}/check-in`,{},authH()); setToast(res.data.changed ? "Attendance recorded" : "Already checked in"); await fetchAll(); }
    catch(e){setToast(e.response?.data?.msg || "Check-in failed");}
  };
  const pending  = regs.filter(r => r.status === "Pending").length;
  const approved = regs.filter(r => r.status === "Approved").length;

  return (
    <div style={{ minHeight: "100vh", background: "#f5f5f3" }}>
      {/* Navbar */}
      <div style={navbar}>
        <span style={{ fontWeight: 700, fontSize: 16 }}>Campus Events — Admin</span>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <span style={{ fontSize: 13, color: "#666" }}>👑 {user.name}</span>
          <button onClick={onLogout} style={outlineBtn}>Logout</button>
        </div>
      </div>

      <div style={{ maxWidth: 960, margin: "0 auto", padding: "28px 20px" }}>
        {/* Stats */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 14, marginBottom: 28 }}>
          {[
            { label: "Total Registrations", val: regs.length },
            { label: "Pending",             val: pending    },
            { label: "Approved",            val: approved   },
            { label: "Checked in", val: regs.filter(r => r.status === "Approved" && r.attendedAt).length },
          ].map(s => (
            <div key={s.label} style={{ background: "#fff", borderRadius: 12,
              padding: "18px 20px", border: "1px solid #e5e5e3" }}>
              <p style={{ fontSize: 12, color: "#999", marginBottom: 6 }}>{s.label}</p>
              <p style={{ fontSize: 28, fontWeight: 700 }}>{s.val}</p>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
          {["registrations", "events", "add-event"].map(t => (
            <button key={t} onClick={() => setTab(t)}
              style={{ ...tabBtn, ...(tab === t ? tabActive : {}) }}>
              {t === "registrations" ? "Registrations" : t === "events" ? "Manage Events" : "Add Event"}
            </button>
          ))}
        </div>

        {/* Registrations Tab */}
        {tab === "registrations" && (
          <div style={{ background: "#fff", borderRadius: 14, border: "1px solid #e5e5e3", overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
              <thead>
                <tr style={{ background: "#fafaf8" }}>
                  {["Student ID", "Name", "Event", "Status", "Actions"].map(h => (
                    <th key={h} style={{ padding: "12px 16px", textAlign: "left",
                      fontWeight: 600, borderBottom: "1px solid #e5e5e3", fontSize: 13 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {regs.map(r => (
                  <tr key={r._id} style={{ borderBottom: "1px solid #f0f0ee" }}>
                    <td style={td}>{r.userId}</td>
                    <td style={td}>{r.userName}</td>
                    <td style={td}>{r.eventTitle}</td>
                    <td style={td}><Badge label={r.status} type="status" /></td>
                    <td style={td}>
                      {r.status === "Pending" && (
                        <div style={{ display: "flex", gap: 8 }}>
                          <button onClick={() => updateStatus(r._id, "Approved")}
                            style={{ ...smallBtn, background: "#EAF3DE", color: "#3B6D11" }}>✓ Approve</button>
                          <button onClick={() => updateStatus(r._id, "Rejected")}
                            style={{ ...smallBtn, background: "#FCEBEB", color: "#A32D2D" }}>✗ Reject</button>
                        </div>
                      )}
                      {r.status === "Approved" && (r.attendedAt ? <span title={r.attendedBy}>Checked in · {new Date(r.attendedAt).toLocaleString()}</span> : <button onClick={() => checkIn(r._id)} style={{...smallBtn,background:"#EAF3DE",color:"#3B6D11"}}>Check in</button>)}
                      {r.status === "Rejected" && <span style={{ color: "#bbb", fontSize: 12 }}>Done</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {regs.length === 0 && <p style={{ padding: 24, color: "#999", textAlign: "center" }}>No registrations yet.</p>}
          </div>
        )}

        {/* Manage Events Tab */}
        {tab === "events" && (
          <div style={{ background: "#fff", borderRadius: 14, border: "1px solid #e5e5e3", overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
              <thead>
                <tr style={{ background: "#fafaf8" }}>
                  {["Title", "Category", "Date", "Venue", "Seats", "Action"].map(h => (
                    <th key={h} style={{ padding: "12px 16px", textAlign: "left",
                      fontWeight: 600, borderBottom: "1px solid #e5e5e3", fontSize: 13 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {events.map(ev => (
                  <tr key={ev._id} style={{ borderBottom: "1px solid #f0f0ee" }}>
                    <td style={td}>{ev.title}</td>
                    <td style={td}><Badge label={ev.category} /></td>
                    <td style={td}>{ev.date}</td>
                    <td style={td}>{ev.venue}</td>
                    <td style={td}>{ev.seats}</td>
                    <td style={td}>
                      <button onClick={() => deleteEvent(ev._id)}
                        style={{ ...smallBtn, background: "#FCEBEB", color: "#A32D2D" }}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Add Event Tab */}
        {tab === "add-event" && (
          <div style={{ background: "#fff", borderRadius: 14, border: "1px solid #e5e5e3", padding: 28, maxWidth: 500 }}>
            {[
              { label: "Event Title", key: "title", type: "text" },
              { label: "Date", key: "date", type: "date" },
              { label: "Venue", key: "venue", type: "text" },
              { label: "Seats", key: "seats", type: "number" },
              { label: "Description", key: "description", type: "text" },
            ].map(f => (
              <div key={f.key}>
                <label style={lbl}>{f.label}</label>
                <input style={inp} type={f.type} value={newEv[f.key]}
                  onChange={e => setNewEv({ ...newEv, [f.key]: e.target.value })} />
              </div>
            ))}

            <label style={lbl}>Category</label>
            <select style={inp} value={newEv.category}
              onChange={e => setNewEv({ ...newEv, category: e.target.value })}>
              {["Technical", "Cultural", "Workshop", "Sports"].map(c => <option key={c}>{c}</option>)}
            </select>

            <button onClick={createEvent} style={{ ...primaryBtn, marginTop: 8 }}>Create Event</button>
          </div>
        )}
      </div>
      {toast && <Toast msg={toast} onDone={() => setToast("")} />}
    </div>
  );
}

/* ══════════════ STYLES ══════════════ */
const navbar = {
  background: "#fff", borderBottom: "1px solid #e5e5e3",
  padding: "14px 28px", display: "flex",
  justifyContent: "space-between", alignItems: "center",
  position: "sticky", top: 0, zIndex: 100,
};
const lbl       = { display: "block", fontSize: 13, fontWeight: 600, color: "#555", marginBottom: 6, marginTop: 16 };
const inp       = { width: "100%", padding: "9px 12px", borderRadius: 8, border: "1px solid #ddd", fontSize: 14, outline: "none" };
const primaryBtn = { width: "100%", padding: "11px", background: "#111", color: "#fff", border: "none", borderRadius: 9, fontSize: 14, fontWeight: 600, marginTop: 14 };
const outlineBtn = { padding: "7px 14px", background: "transparent", border: "1px solid #ddd", borderRadius: 8, fontSize: 13, color: "#555" };
const tabBtn    = { padding: "8px 16px", borderRadius: 8, border: "1px solid #ddd", background: "#fff", fontSize: 13, color: "#555" };
const tabActive = { background: "#111", color: "#fff", border: "1px solid #111" };
const card      = { background: "#fff", borderRadius: 12, padding: "18px 20px", border: "1px solid #e5e5e3" };
const metaTag   = { fontSize: 12, color: "#777", background: "#f5f5f3", padding: "3px 8px", borderRadius: 6 };
const smallBtn  = { padding: "5px 12px", borderRadius: 7, border: "none", fontSize: 12, fontWeight: 600 };
const td        = { padding: "12px 16px", verticalAlign: "middle" };

/* ══════════════ ROOT APP ══════════════ */
export default function App() {
  const [user, setUser] = useState(null);

  const handleLogin = (userData) => setUser(userData);
  const handleLogout = () => {
    sessionToken = null;
    setUser(null);
  };

  if (!user) return <LoginPage onLogin={handleLogin} />;
  if (user.role === "admin") return <AdminDashboard user={user} onLogout={handleLogout} />;
  return <StudentDashboard user={user} onLogout={handleLogout} />;
}