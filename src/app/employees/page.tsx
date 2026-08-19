"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, ensureSeeded } from "@/lib/client";
import { DEPARTMENTS, SENIORITIES, type Employee } from "@/lib/types";
import { PageHeader, ScoreBar } from "@/components/ui";

type Response = { total: number; page: number; pageSize: number; items: Employee[] };

export default function EmployeesPage() {
  const [data, setData] = useState<Response | null>(null);
  const [q, setQ] = useState("");
  const [department, setDepartment] = useState("");
  const [seniority, setSeniority] = useState("");
  const [source, setSource] = useState("");
  const [page, setPage] = useState(1);

  async function load(nextPage = page) {
    const params = new URLSearchParams({
      q,
      department,
      seniority,
      source,
      page: String(nextPage),
      pageSize: "20",
    });
    setData(await api<Response>(`/api/employees?${params}`));
  }

  useEffect(() => {
    (async () => {
      await ensureSeeded();
      await load(1);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <PageHeader
        kicker="Workforce"
        title="Employee directory"
        subtitle="Search and filter the analysed population. The five CVs you provided are tagged as known CVs. Demo profiles fill departmental volume so bank-wide views remain realistic while you ingest the remaining workforce."
      />

      <div className="mb-5 grid grid-cols-4 gap-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, title, email…"
          className="border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-gold"
        />
        <select value={department} onChange={(e) => setDepartment(e.target.value)} className="border border-line bg-surface px-3 py-2 text-sm">
          <option value="">All departments</option>
          {DEPARTMENTS.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
        <select value={seniority} onChange={(e) => setSeniority(e.target.value)} className="border border-line bg-surface px-3 py-2 text-sm">
          <option value="">All bands</option>
          {SENIORITIES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <button
          onClick={() => {
            setPage(1);
            load(1);
          }}
          className="border border-gold bg-gold/10 text-sm text-gold"
        >
          Apply filters
        </button>
      </div>
      <div className="mb-4 flex gap-2 text-[12px]">
        {[
          ["", "All sources"],
          ["known-cv", "Submitted CVs"],
          ["upload", "New uploads"],
          ["demo", "Modelled workforce"],
        ].map(([value, label]) => (
          <button
            key={value}
            onClick={() => setSource(value)}
            className={`border px-3 py-1 ${source === value ? "border-gold text-gold" : "border-line text-muted"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="panel overflow-hidden">
        <table className="w-full text-left text-[13px]">
          <thead className="bg-surface-2 text-[11px] uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-3 font-normal">Employee</th>
              <th className="px-4 py-3 font-normal">Role</th>
              <th className="px-4 py-3 font-normal">Department</th>
              <th className="px-4 py-3 font-normal">Band</th>
              <th className="px-4 py-3 font-normal">Readiness</th>
              <th className="px-4 py-3 font-normal">Source</th>
            </tr>
          </thead>
          <tbody>
            {data?.items.map((emp) => (
              <tr key={emp.id} className="border-t border-line/70 hover:bg-surface-2/60">
                <td className="px-4 py-3">
                  <Link href={`/employees/${emp.id}`} className="text-ink hover:text-gold">
                    {emp.name}
                  </Link>
                  <div className="text-[11px] text-muted">{emp.location}</div>
                </td>
                <td className="px-4 py-3">{emp.currentTitle}</td>
                <td className="px-4 py-3 text-muted">{emp.department}</td>
                <td className="px-4 py-3">{emp.seniority}</td>
                <td className="px-4 py-3 w-48">
                  <div className="mb-1">{emp.analysis.readinessScore}%</div>
                  <ScoreBar value={emp.analysis.readinessScore} />
                </td>
                <td className="px-4 py-3 text-muted">{emp.source}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex items-center justify-between border-t border-line px-4 py-3 text-[12px] text-muted">
          <span>{data?.total ?? 0} matching profiles</span>
          <div className="flex gap-2">
            <button
              className="border border-line px-2 py-1"
              onClick={() => {
                const next = Math.max(1, page - 1);
                setPage(next);
                load(next);
              }}
            >
              Previous
            </button>
            <button
              className="border border-line px-2 py-1"
              onClick={() => {
                const next = page + 1;
                setPage(next);
                load(next);
              }}
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
