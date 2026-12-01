"use client";

import { Area, AreaChart, ResponsiveContainer, Tooltip, YAxis } from "recharts";

export function TrendSparkline({
  data,
}: {
  data: { at: string; rank: number; approxTraffic: number | null; rankIndex: number }[];
}) {
  if (data.length < 2) {
    return (
      <div className="grid h-[120px] place-items-center rounded-lg border border-dashed border-border text-[11px] text-slate-400">
        Waiting for more observations
      </div>
    );
  }

  return (
    <div className="h-[120px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
          <defs>
            <linearGradient id="spark" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366f1" stopOpacity={0.3} />
              <stop offset="100%" stopColor="#6366f1" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <YAxis domain={[0, 100]} hide />
          <Tooltip
            contentStyle={{ borderRadius: 10, border: "1px solid #e2e8f0", fontSize: 11 }}
            labelFormatter={(_, payload) => {
              const point = payload?.[0]?.payload as { at?: string } | undefined;
              return point?.at ? new Date(point.at).toLocaleString() : "";
            }}
          />
          <Area
            type="monotone"
            dataKey="rankIndex"
            name="Rank index"
            stroke="#6366f1"
            strokeWidth={2}
            fill="url(#spark)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
