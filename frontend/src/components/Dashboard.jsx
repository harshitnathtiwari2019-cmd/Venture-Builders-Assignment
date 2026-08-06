import { useEffect, useState } from "react";

export default function Dashboard({ user, token, apiBase, onLogout }) {
  const [tab, setTab] = useState("recommendations"); // recommendations | programs | applications
  const [recommendations, setRecommendations] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [programFilters, setProgramFilters] = useState({
    country: "",
    field: "",
    degreeLevel: "",
    maxTuition: "",
  });

  const authHeaders = { Authorization: `Bearer ${token}` };

  async function fetchRecommendations() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${apiBase}/recommendations/me`, { headers: authHeaders });
      const data = await res.json();
      if (data.success) setRecommendations(data.data.recommendations || []);
      else setError(data.message);
    } catch {
      setError("Failed to load recommendations.");
    } finally {
      setLoading(false);
    }
  }

  async function fetchPrograms() {
    setLoading(true);
    setError("");
    const params = new URLSearchParams();
    if (programFilters.country) params.set("country", programFilters.country);
    if (programFilters.field) params.set("field", programFilters.field);
    if (programFilters.degreeLevel) params.set("degreeLevel", programFilters.degreeLevel);
    if (programFilters.maxTuition) params.set("maxTuition", programFilters.maxTuition);

    try {
      const res = await fetch(`${apiBase}/programs?${params}`);
      const data = await res.json();
      if (data.success) setPrograms(data.data || []);
      else setError(data.message);
    } catch {
      setError("Failed to load programs.");
    } finally {
      setLoading(false);
    }
  }

  async function fetchApplications() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${apiBase}/applications`, { headers: authHeaders });
      const data = await res.json();
      if (data.success) setApplications(data.data || []);
      else setError(data.message);
    } catch {
      setError("Failed to load applications.");
    } finally {
      setLoading(false);
    }
  }

  async function applyToProgram(programId, intake) {
    try {
      const res = await fetch(`${apiBase}/applications`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ programId, intake }),
      });
      const data = await res.json();
      if (data.success) {
        alert("Application created successfully!");
        fetchApplications();
        setTab("applications");
      } else {
        alert(data.message);
      }
    } catch {
      alert("Failed to apply.");
    }
  }

  async function updateStatus(applicationId, status) {
    try {
      const res = await fetch(`${apiBase}/applications/${applicationId}/status`, {
        method: "PATCH",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (data.success) fetchApplications();
      else alert(data.message);
    } catch {
      alert("Failed to update status.");
    }
  }

  useEffect(() => {
    if (tab === "recommendations") fetchRecommendations();
    else if (tab === "programs") fetchPrograms();
    else if (tab === "applications") fetchApplications();
  }, [tab]);

  const statusColors = {
    draft: "#888",
    submitted: "#2196f3",
    "under-review": "#ff9800",
    "offer-received": "#4caf50",
    "visa-processing": "#9c27b0",
    enrolled: "#1d7a65",
    rejected: "#f44336",
  };

  return (
    <div className="page-shell">
      <nav className="dash-nav">
        <div className="dash-brand">
          <span className="eyebrow">Waygood</span>
          <span className="dash-user">Hello, {user.fullName.split(" ")[0]} 👋</span>
        </div>
        <div className="dash-tabs">
          {["recommendations", "programs", "applications"].map((t) => (
            <button
              key={t}
              className={`tab-btn ${tab === t ? "active" : ""}`}
              onClick={() => setTab(t)}
            >
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
        <button className="btn-outline" onClick={onLogout}>
          Logout
        </button>
      </nav>

      {error && <p className="form-error" style={{ margin: "16px 0" }}>{error}</p>}

      {loading && <p className="loading-text">Loading…</p>}

      {/* ── Recommendations ── */}
      {tab === "recommendations" && !loading && (
        <section className="section">
          <div className="section-heading">
            <p className="eyebrow">Personalised for you</p>
            <h2>Program Recommendations</h2>
          </div>
          {recommendations.length === 0 ? (
            <p className="muted-text">No recommendations yet. Complete your profile to get matched programs.</p>
          ) : (
            <div className="card-grid">
              {recommendations.map((rec) => (
                <article key={rec._id} className="info-card rec-card">
                  <div className="rec-score">{rec.matchScore}% match</div>
                  <h3>{rec.title}</h3>
                  <p className="rec-meta">
                    {rec.universityName} · {rec.country} · {rec.degreeLevel}
                  </p>
                  <p className="rec-meta">
                    ${rec.tuitionFeeUsd?.toLocaleString()} / year · IELTS {rec.minimumIelts}+
                  </p>
                  <div className="rec-reasons">
                    {rec.scoreBreakdown &&
                      Object.entries(rec.scoreBreakdown)
                        .filter(([, v]) => v > 0)
                        .map(([k, v]) => (
                          <span key={k} className="badge">
                            {k} +{v}
                          </span>
                        ))}
                  </div>
                  <button
                    className="btn-primary btn-sm"
                    onClick={() => {
                      const intake = prompt(
                        `Available intakes: ${rec.intakes?.join(", ")}\nEnter your preferred intake:`
                      );
                      if (intake) applyToProgram(rec._id, intake);
                    }}
                  >
                    Apply
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ── Programs ── */}
      {tab === "programs" && !loading && (
        <section className="section">
          <div className="section-heading">
            <p className="eyebrow">Browse</p>
            <h2>All Programs</h2>
          </div>
          <div className="filter-bar">
            {[
              { name: "country", placeholder: "Country (e.g. Canada)" },
              { name: "field", placeholder: "Field (e.g. Computer Science)" },
              { name: "degreeLevel", placeholder: "Level (master/bachelor)" },
              { name: "maxTuition", placeholder: "Max tuition (USD)" },
            ].map(({ name, placeholder }) => (
              <input
                key={name}
                value={programFilters[name]}
                placeholder={placeholder}
                onChange={(e) =>
                  setProgramFilters((p) => ({ ...p, [name]: e.target.value }))
                }
              />
            ))}
            <button className="btn-primary btn-sm" onClick={fetchPrograms}>
              Search
            </button>
          </div>
          {programs.length === 0 ? (
            <p className="muted-text">No programs found for those filters.</p>
          ) : (
            <div className="card-grid">
              {programs.map((p) => (
                <article key={p._id} className="info-card">
                  <h3>{p.title}</h3>
                  <p className="rec-meta">
                    {p.universityName} · {p.country}
                  </p>
                  <p className="rec-meta">
                    {p.degreeLevel} · ${p.tuitionFeeUsd?.toLocaleString()} / yr
                  </p>
                  <p className="rec-meta">
                    Intakes: {p.intakes?.join(", ")} · IELTS {p.minimumIelts}+
                    {p.scholarshipAvailable ? " · 🎓 Scholarship" : ""}
                  </p>
                  <button
                    className="btn-primary btn-sm"
                    style={{ marginTop: "12px" }}
                    onClick={() => {
                      const intake = prompt(
                        `Available: ${p.intakes?.join(", ")}\nEnter intake:`
                      );
                      if (intake) applyToProgram(p._id, intake);
                    }}
                  >
                    Apply
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ── Applications ── */}
      {tab === "applications" && !loading && (
        <section className="section">
          <div className="section-heading">
            <p className="eyebrow">My journey</p>
            <h2>Applications</h2>
          </div>
          {applications.length === 0 ? (
            <p className="muted-text">No applications yet. Browse programs or check your recommendations.</p>
          ) : (
            <div className="app-list">
              {applications.map((app) => (
                <article key={app._id} className="info-card app-card">
                  <div className="app-header">
                    <div>
                      <h3>{app.program?.title}</h3>
                      <p className="rec-meta">
                        {app.university?.name} · {app.destinationCountry} · {app.intake}
                      </p>
                    </div>
                    <span
                      className="status-badge"
                      style={{ backgroundColor: statusColors[app.status] || "#888" }}
                    >
                      {app.status}
                    </span>
                  </div>
                  <div className="timeline">
                    {app.timeline?.map((t, i) => (
                      <div key={i} className="timeline-item">
                        <span className="timeline-dot" />
                        <span>
                          <strong>{t.status}</strong> — {t.note}
                        </span>
                      </div>
                    ))}
                  </div>
                  {app.status === "draft" && (
                    <button
                      className="btn-primary btn-sm"
                      onClick={() => updateStatus(app._id, "submitted")}
                    >
                      Submit Application
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
