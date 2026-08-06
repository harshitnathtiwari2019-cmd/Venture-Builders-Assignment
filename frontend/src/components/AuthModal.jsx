import { useState } from "react";

export default function AuthModal({ apiBase, onSuccess, onClose }) {
  const [mode, setMode] = useState("login"); // "login" | "register"
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    targetCountries: "",
    interestedFields: "",
    maxBudgetUsd: "",
    preferredIntake: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const endpoint = mode === "login" ? "/auth/login" : "/auth/register";
    const body =
      mode === "login"
        ? { email: form.email, password: form.password }
        : {
            fullName: form.fullName,
            email: form.email,
            password: form.password,
            targetCountries: form.targetCountries
              ? form.targetCountries.split(",").map((s) => s.trim())
              : [],
            interestedFields: form.interestedFields
              ? form.interestedFields.split(",").map((s) => s.trim())
              : [],
            maxBudgetUsd: form.maxBudgetUsd ? Number(form.maxBudgetUsd) : 0,
            preferredIntake: form.preferredIntake || "",
          };

    try {
      const res = await fetch(`${apiBase}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();

      if (!data.success) {
        setError(data.message || "Something went wrong.");
      } else {
        onSuccess({ token: data.data.token, user: data.data.user });
      }
    } catch {
      setError("Network error. Make sure the backend is running.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{mode === "login" ? "Sign in" : "Create account"}</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          {mode === "register" && (
            <label>
              Full name
              <input
                name="fullName"
                value={form.fullName}
                onChange={handleChange}
                placeholder="Aarav Malhotra"
                required
              />
            </label>
          )}

          <label>
            Email
            <input
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              placeholder="you@example.com"
              required
            />
          </label>

          <label>
            Password
            <input
              name="password"
              type="password"
              value={form.password}
              onChange={handleChange}
              placeholder="Min 8 characters"
              required
            />
          </label>

          {mode === "register" && (
            <>
              <label>
                Target countries <span className="hint">(comma-separated, e.g. Canada, UK)</span>
                <input
                  name="targetCountries"
                  value={form.targetCountries}
                  onChange={handleChange}
                  placeholder="Canada, Australia"
                />
              </label>
              <label>
                Fields of interest <span className="hint">(comma-separated)</span>
                <input
                  name="interestedFields"
                  value={form.interestedFields}
                  onChange={handleChange}
                  placeholder="Computer Science, Data Science"
                />
              </label>
              <label>
                Max budget (USD)
                <input
                  name="maxBudgetUsd"
                  type="number"
                  value={form.maxBudgetUsd}
                  onChange={handleChange}
                  placeholder="25000"
                />
              </label>
              <label>
                Preferred intake
                <input
                  name="preferredIntake"
                  value={form.preferredIntake}
                  onChange={handleChange}
                  placeholder="September"
                />
              </label>
            </>
          )}

          {error && <p className="form-error">{error}</p>}

          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? "Please wait…" : mode === "login" ? "Sign in" : "Register"}
          </button>
        </form>

        <p className="modal-switch">
          {mode === "login" ? (
            <>
              No account?{" "}
              <button onClick={() => { setMode("register"); setError(""); }}>
                Register
              </button>
            </>
          ) : (
            <>
              Already registered?{" "}
              <button onClick={() => { setMode("login"); setError(""); }}>
                Sign in
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
