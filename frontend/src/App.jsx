import { useEffect, useState } from "react";
import InfoCard from "./components/InfoCard.jsx";
import SignalStrip from "./components/SignalStrip.jsx";
import SpotlightList from "./components/SpotlightList.jsx";
import AuthModal from "./components/AuthModal.jsx";
import Dashboard from "./components/Dashboard.jsx";
import { productSignals, featureCards } from "./data/sampleData.js";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:4000/api";

export default function App() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem("wg_token"));
  const [showAuth, setShowAuth] = useState(false);
  const [universities, setUniversities] = useState([]);
  const [loadingUniversities, setLoadingUniversities] = useState(true);

  // Restore session
  useEffect(() => {
    if (!token) return;
    fetch(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.success) setUser(data.data);
        else {
          localStorage.removeItem("wg_token");
          setToken(null);
        }
      })
      .catch(() => {
        localStorage.removeItem("wg_token");
        setToken(null);
      });
  }, [token]);

  // Fetch popular universities for the landing strip
  useEffect(() => {
    fetch(`${API_BASE}/universities/popular`)
      .then((r) => r.json())
      .then((data) => {
        if (data.success) setUniversities(data.data);
      })
      .catch(() => {})
      .finally(() => setLoadingUniversities(false));
  }, []);

  function handleAuthSuccess({ token: newToken, user: newUser }) {
    localStorage.setItem("wg_token", newToken);
    setToken(newToken);
    setUser(newUser);
    setShowAuth(false);
  }

  function handleLogout() {
    localStorage.removeItem("wg_token");
    setToken(null);
    setUser(null);
  }

  const universitySpotlights = universities.map((u) => ({
    name: u.name,
    country: u.country,
    summary: `${u.city} · ${u.partnerType}${u.qsRanking ? ` · QS #${u.qsRanking}` : ""}${
      u.scholarshipAvailable ? " · Scholarship available" : ""
    }`,
  }));

  if (user && token) {
    return <Dashboard user={user} token={token} apiBase={API_BASE} onLogout={handleLogout} />;
  }

  return (
    <main className="page-shell">
      {showAuth && (
        <AuthModal
          apiBase={API_BASE}
          onSuccess={handleAuthSuccess}
          onClose={() => setShowAuth(false)}
        />
      )}

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Waygood Study Abroad Platform</p>
          <h1>Your journey abroad starts here.</h1>
          <p className="hero-text">
            Discover universities, compare programs, get personalised recommendations,
            and track your applications — all in one place.
          </p>
          <button className="btn-primary" onClick={() => setShowAuth(true)}>
            Get Started
          </button>
        </div>
        <div className="hero-panel">
          <p className="panel-label">What you can do</p>
          <ul>
            <li>Discover &amp; filter universities by country, field and budget</li>
            <li>Get AI-style matched program recommendations</li>
            <li>Apply to programs and track your application status</li>
            <li>Receive counselor support throughout your journey</li>
          </ul>
        </div>
      </section>

      <SignalStrip items={productSignals} />

      <section className="section">
        <div className="section-heading">
          <p className="eyebrow">Platform features</p>
          <h2>Built for the complete study-abroad journey</h2>
        </div>
        <div className="card-grid">
          {featureCards.map((card) => (
            <InfoCard key={card.title} title={card.title} body={card.body} />
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-heading">
          <p className="eyebrow">Featured universities</p>
          <h2>Popular destinations on the platform</h2>
        </div>
        {loadingUniversities ? (
          <p className="loading-text">Loading universities…</p>
        ) : (
          <SpotlightList items={universitySpotlights} />
        )}
      </section>

      <section className="section closing-note">
        <p className="eyebrow">Ready to start?</p>
        <h2>Create an account to unlock personalised recommendations.</h2>
        <p>
          Tell us about your budget, preferred countries, and field of study —
          and we'll surface the most relevant programs for you.
        </p>
        <button className="btn-primary" style={{ marginTop: "16px" }} onClick={() => setShowAuth(true)}>
          Register free
        </button>
      </section>
    </main>
  );
}
