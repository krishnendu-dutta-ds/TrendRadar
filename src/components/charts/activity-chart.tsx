"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { ActivityPoint } from "@/lib/trend-analysis";

export function ActivityChart({ data }: { data: ActivityPoint[] }) {
  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="activityTotal" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366f1" stopOpacity={0.28} />
              <stop offset="100%" stopColor="#6366f1" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="activityRising" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity={0.22} />
              <stop offset="100%" stopColor="#10b981" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#94a3b8" }} tickLine={false} axisLine={false} />
          <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip
            contentStyle={{
              borderRadius: 12,
              border: "1px solid #e2e8f0",
              fontSize: 12,
              boxShadow: "0 8px 24px -12px rgba(15,23,42,0.2)",
            }}
          />
          <Legend wrapperStyle={{ fontSize: 11, color: "#64748b" }} iconType="circle" iconSize={7} />
          <Area
            type="monotone"
            dataKey="total"
            name="Keywords observed"
            stroke="#6366f1"
            strokeWidth={2}
            fill="url(#activityTotal)"
          />
          <Area
            type="monotone"
            dataKey="rising"
            name="Rising / accelerating"
            stroke="#10b981"
            strokeWidth={2}
            fill="url(#activityRising)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
