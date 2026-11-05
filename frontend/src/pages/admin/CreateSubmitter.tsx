import { useEffect, useState } from "react";
import { Shell } from "../../components/Shell";
import { api, ApiError } from "../../api/client";
import type {
  Department,
  Submitter,
  CreateSubmitterResult,
} from "../../types";

type AccountRole = "submitter" | "specialist";

export default function CreateSubmitter() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [submitters, setSubmitters] = useState<Submitter[]>([]);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AccountRole>("submitter");
  const [departmentId, setDepartmentId] = useState<number | "">("");

  const [error, setError] = useState<string | null>(null);
  const [credentials, setCredentials] =
    useState<CreateSubmitterResult | null>(null);

  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function load() {
    try {
      const [depts, subs] = await Promise.all([
        api.get<Department[]>("/admin/departments"),
        api.get<Submitter[]>("/admin/submitters"),
      ]);

      setDepartments(depts);
      setSubmitters(subs);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load account information"
      );
    }
  }

  useEffect(() => {
    load();
  }, []);

  function handleRoleChange(newRole: AccountRole) {
    setRole(newRole);

    // Specialists are not tied to one department
    if (newRole === "specialist") {
      setDepartmentId("");
    }

    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    setError(null);
    setCredentials(null);
    setCopied(false);

    if (!name.trim()) {
      setError("Enter a full name.");
      return;
    }

    if (!email.trim()) {
      setError("Enter a work email.");
      return;
    }

    if (role === "submitter" && departmentId === "") {
      setError("Choose a department.");
      return;
    }

    setSubmitting(true);

    try {
      let res: CreateSubmitterResult;

      if (role === "specialist") {
        res = await api.post<CreateSubmitterResult>(
          "/admin/specialists",
          {
            name: name.trim(),
            email: email.trim(),
          }
        );
      } else {
        res = await api.post<CreateSubmitterResult>(
          "/admin/submitters",
          {
            name: name.trim(),
            email: email.trim(),
            department_id: departmentId,
          }
        );
      }

      setCredentials(res);

      setName("");
      setEmail("");
      setDepartmentId("");

      await load();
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

  async function copyCredentials() {
    if (!credentials) return;

    const text =
      `Email: ${credentials.email}\n` +
      `Temporary password: ${credentials.temporary_password}`;

    try {
      await navigator.clipboard.writeText(text);

      setCopied(true);

      setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      // Credentials remain visible if clipboard access is unavailable.
    }
  }

  return (
    <Shell title="Create account" navItems={navItems()}>
      {/* PAGE HEADING */}

      <div className="mb-6">
        <h1 className="text-[22px] font-bold tracking-tight">
          Create account
        </h1>

        <p className="mt-1 text-[13px] text-[#8a8a8a]">
          Create a payroll submitter or payroll specialist account.
          A temporary password will be generated and shown once.
        </p>
      </div>

      {/* CREATED ACCOUNT CREDENTIALS */}

      {credentials && (
        <div className="mb-6 rounded-lg border border-[#f6dfae] bg-[#fdf7ec] px-5 py-4">
          <div className="mb-2 flex items-center justify-between gap-4">
            <div className="text-[13px] font-semibold text-[#8a6416]">
              {role === "specialist"
                ? "Specialist created — shown once"
                : "Submitter created — shown once"}
            </div>

            <div className="text-[11px] text-[#8a6416]">
              {credentials.email_sent
                ? "Also emailed to the user."
                : "Not emailed — copy and share manually."}
            </div>
          </div>

          <p className="mb-3 text-[12px] text-[#8a6416]">
            This password cannot be shown again after you leave this
            page. Copy it now.
          </p>

          <div className="mb-3 flex flex-col gap-1.5 rounded-md border border-[#f0dca0] bg-white px-3 py-2.5 font-mono text-[12.5px]">
            <div>
              <span className="text-[#8a8a8a]">
                Email:{" "}
              </span>

              <span className="font-semibold text-[#111]">
                {credentials.email}
              </span>
            </div>

            <div>
              <span className="text-[#8a8a8a]">
                Temporary password:{" "}
              </span>

              <span className="font-semibold text-[#111]">
                {credentials.temporary_password}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={copyCredentials}
            className="btn btn-dark px-3 py-1.5 text-[11px]"
          >
            {copied ? "Copied ✓" : "Copy credentials"}
          </button>
        </div>
      )}

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-[380px_1fr]">

        {/* CREATE ACCOUNT FORM */}

        <form
          onSubmit={handleSubmit}
          className="card flex flex-col gap-4 px-5 py-5"
        >
          {/* FULL NAME */}

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
              Full name
            </label>

            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ama Mensah"
              required
            />
          </div>

          {/* WORK EMAIL */}

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
              Work email
            </label>

            <input
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              required
            />
          </div>

          {/* ACCOUNT TYPE */}

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
              Account type
            </label>

            <select
              className="input"
              value={role}
              onChange={(e) =>
                handleRoleChange(
                  e.target.value as AccountRole
                )
              }
            >
              <option value="submitter">
                Department Submitter
              </option>

              <option value="specialist">
                Payroll Specialist
              </option>
            </select>
          </div>

          {/* DEPARTMENT - ONLY FOR SUBMITTERS */}

          {role === "submitter" && (
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                Department
              </label>

              <select
                className="input"
                value={departmentId}
                onChange={(e) =>
                  setDepartmentId(
                    e.target.value
                      ? Number(e.target.value)
                      : ""
                  )
                }
                required
              >
                <option value="">
                  Select a department…
                </option>

                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* SPECIALIST INFORMATION */}

          {role === "specialist" && (
            <div className="rounded-md bg-[#f5f5f5] px-3 py-2.5 text-[12px] leading-relaxed text-[#666]">
              Payroll Specialists can review submissions across
              departments and are not assigned to one department.
            </div>
          )}

          {/* ERROR */}

          {error && (
            <div className="rounded-md bg-[#fdecec] px-3 py-2 text-[12px] text-[#b91c1c]">
              {error}
            </div>
          )}

          {/* CREATE BUTTON */}

          <button
            type="submit"
            className="btn btn-dark w-full py-2.5"
            disabled={submitting}
          >
            {submitting
              ? "Creating…"
              : role === "specialist"
                ? "Create specialist"
                : "Create submitter"}
          </button>
        </form>

        {/* EXISTING SUBMITTERS */}

        <div className="card overflow-hidden">
          <div className="border-b border-[#eeeeee] px-5 py-4">
            <h2 className="text-[14px] font-semibold">
              Department submitters
            </h2>

            <p className="mt-0.5 text-[11px] text-[#8a8a8a]">
              Existing submitter accounts and their departments.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="table-clean">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Department</th>
                </tr>
              </thead>

              <tbody>
                {submitters.map((s) => (
                  <tr key={s.id}>
                    <td className="font-medium">
                      {s.name}
                    </td>

                    <td className="text-[#8a8a8a]">
                      {s.email}
                    </td>

                    <td>
                      {s.department || "—"}
                    </td>
                  </tr>
                ))}

                {submitters.length === 0 && (
                  <tr>
                    <td
                      colSpan={3}
                      className="text-[#8a8a8a]"
                    >
                      No submitters created yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Shell>
  );
}

function navItems() {
  return [
    {
      label: "Create account",
      to: "/admin",
    },
  ];
}