import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ApiError } from "../api/client";
import { homeForRole } from "../types";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();

  // Default login shown when page first opens
  const [email, setEmail] = useState("k.owusu@company.com");
  const [password, setPassword] = useState("password123");

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    setError(null);
    setSubmitting(true);

    try {
      const user = await login(email, password);
      navigate(homeForRole(user.role));
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Something went wrong"
      );
    } finally {
      setSubmitting(false);
    }
  }

  function quickFill(role: "specialist" | "submitter") {
    setError(null);
    setShowPassword(false);

    if (role === "specialist") {
      setEmail("k.owusu@company.com");
      setPassword("password123");
    } else {
      setEmail("a.boateng@company.com");
      setPassword("okKk6bB0vp4P");
    }
  }

  return (
    <div className="flex h-screen items-center justify-center bg-[#0c0d0f] px-4">
      <div className="w-full max-w-[380px] rounded-2xl bg-white p-8 shadow-2xl">

        {/* Logo / heading */}
        <div className="mb-6 flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0c0d0f] text-white">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
            >
              <path
                d="M5 13l4 4L19 7"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <div>
            <div className="text-[15px] font-bold leading-tight">
              Payroll Validation
            </div>

            <div className="text-[12px] text-[#8a8a8a]">
              Sign in to continue
            </div>
          </div>
        </div>

        {/* Login form */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-4"
        >
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
              Work email
            </label>

            <input
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
              Password
            </label>

            <div className="relative">
              <input
                className="input pr-11"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />

              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 flex items-center justify-center px-3 text-[#8a8a8a] transition hover:text-[#111]"
                aria-label={showPassword ? "Hide password" : "Show password"}
                title={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  // Eye off
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M3 3l18 18" />
                    <path d="M10.6 10.6a2 2 0 002.8 2.8" />
                    <path d="M9.9 4.2A10.7 10.7 0 0112 4c5 0 9 4 10 8a10.8 10.8 0 01-2.2 4.1" />
                    <path d="M6.6 6.6A10.6 10.6 0 002 12c1 4 5 8 10 8a10.7 10.7 0 005.4-1.5" />
                  </svg>
                ) : (
                  // Eye
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M2 12s4-8 10-8 10 8 10 8-4 8-10 8S2 12 2 12z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-md bg-[#fdecec] px-3 py-2 text-[12px] text-[#b91c1c]">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-dark w-full py-2.5"
            disabled={submitting}
          >
            {submitting ? "Signing in…" : "Sign in"}
          </button>
        </form>

        {/* Demo account buttons */}
        <div className="mt-5 rounded-md border border-dashed border-[#d8d8d8] bg-[#fafafa] p-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => quickFill("specialist")}
              className="btn btn-outline flex-1 py-1.5 text-[11px]"
            >
              Specialist
            </button>

            <button
              type="button"
              onClick={() => quickFill("submitter")}
              className="btn btn-outline flex-1 py-1.5 text-[11px]"
            >
              Submitter
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}