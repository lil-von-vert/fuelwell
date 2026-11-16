'use client';
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const axis = { stroke: 'rgb(var(--line))', tickLine: false, axisLine: false } as const;
export const C = { brand: 'rgb(var(--brand))', water: 'rgb(var(--water))', move: 'rgb(var(--move))', score: 'rgb(var(--score))', warn: 'rgb(var(--warn))', faint: 'rgb(var(--faint))', line: 'rgb(var(--line))' };

export function BarSeries({ data, x, y, color = C.brand, height = 200, goal, fmt, yWidth = 36 }: { data: Record<string, unknown>[]; x: string; y: string; color?: string; height?: number; goal?: number; fmt?: (v: number) => string; yWidth?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeDasharray="3 3" />
        <XAxis dataKey={x} {...axis} interval="preserveStartEnd" minTickGap={8} />
        <YAxis {...axis} width={yWidth} tickFormatter={fmt as (v: number) => string} />
        <Tooltip cursor={{ fill: 'rgb(var(--subtle))' }} formatter={(v: number) => [fmt ? fmt(v) : v, '']} separator="" />
        {goal ? <ReferenceLine y={goal} stroke={C.faint} strokeDasharray="4 4" /> : null}
        <Bar dataKey={y} fill={color} radius={[6, 6, 0, 0]} maxBarSize={32} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function LineSeries({ data, x, lines, height = 200, domain, fmt }: { data: Record<string, unknown>[]; x: string; lines: { key: string; color: string; name?: string }[]; height?: number; domain?: [number, number]; fmt?: (v: number) => string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeDasharray="3 3" />
        <XAxis dataKey={x} {...axis} interval="preserveStartEnd" minTickGap={10} />
        <YAxis {...axis} width={36} domain={domain ?? ['auto', 'auto']} tickFormatter={fmt as (v: number) => string} />
        <Tooltip formatter={(v: number, n: string) => [fmt ? fmt(v) : v, n]} />
        {lines.map((l) => <Line key={l.key} type="monotone" dataKey={l.key} name={l.name ?? l.key} stroke={l.color} strokeWidth={2.5} dot={{ r: 2.5 }} connectNulls activeDot={{ r: 5 }} />)}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function Donut({ data, height = 200 }: { data: { name: string; value: number; color: string }[]; height?: number }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative h-[180px] w-[180px] shrink-0">
        <ResponsiveContainer width="100%" height={height > 180 ? 180 : height}>
          <PieChart>
            <Pie data={data.filter((d) => d.value > 0)} dataKey="value" innerRadius={55} outerRadius={85} paddingAngle={2} stroke="none">
              {data.filter((d) => d.value > 0).map((d) => <Cell key={d.name} fill={d.color} />)}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><span className="text-2xl font-semibold tabular">{total}</span><span className="text-[11px] text-muted">total</span></div>
      </div>
      <ul className="grid w-full grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
        {data.map((d) => <li key={d.name} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} /><span className="flex-1 text-muted">{d.name}</span><span className="tabular">{d.value}</span></li>)}
      </ul>
    </div>
  );
}
