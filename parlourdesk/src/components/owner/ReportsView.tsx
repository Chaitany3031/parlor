import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from 'recharts';
import { Download } from 'lucide-react';
import { Client, Salon, SalonPayment } from '../../types';
import { downloadCSV, formatDateDDMMYYYY, formatINR } from '../../lib/format';

const PIE_COLORS = ['#F2A7C3', '#E8C67D', '#34D399'];

export function ReportsView({
  salon,
  clients,
  payments,
}: {
  salon: Salon;
  clients: Client[];
  payments: SalonPayment[];
}) {
  const now = new Date();
  const totalRevenue = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const months = Array.from({ length: 6 }).map((_, idx) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - idx), 1);
    const label = d.toLocaleString('en-IN', { month: 'short' });
    const income = payments
      .filter((p) => {
        const pd = new Date(p.paid_at);
        return pd.getMonth() === d.getMonth() && pd.getFullYear() === d.getFullYear();
      })
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const newClients = clients.filter((c) => {
      const cd = new Date(c.created_at || c.start_date);
      return cd.getMonth() === d.getMonth() && cd.getFullYear() === d.getFullYear();
    }).length;
    return { month: label, income, newClients };
  });

  const modeSplit = (['UPI', 'Cash', 'Card'] as const).map((mode) => ({
    name: mode,
    value: payments.filter((p) => p.mode === mode).reduce((sum, p) => sum + Number(p.amount || 0), 0),
  }));

  function exportCSV() {
    const clientMap = new Map(clients.map((c) => [c.id, c.name]));
    downloadCSV(
      `${salon.salon_code}-payments-report.csv`,
      ['Receipt No', 'Client', 'Plan', 'Amount (INR)', 'Mode', 'Date', 'Valid Till'],
      payments.map((p) => [
        p.receipt_no,
        clientMap.get(p.client_id) || 'Client',
        p.plan,
        p.amount,
        p.mode,
        formatDateDDMMYYYY(p.paid_at),
        formatDateDDMMYYYY(p.valid_till),
      ])
    );
  }

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Income Reports</h1>
          <p className="text-xs text-white/55">Total recorded revenue: <strong className="text-emerald-300">{formatINR(totalRevenue)}</strong></p>
        </div>
        <button
          onClick={exportCSV}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-xs font-bold text-white hover:bg-white/10 transition"
        >
          <Download className="h-4 w-4 text-[#E8C67D]" /> Export Payments CSV
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="glass-card rounded-3xl p-5 lg:col-span-2">
          <h2 className="text-sm font-bold text-white">Income by Month (₹)</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={months}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="month" stroke="rgba(255,255,255,0.45)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="rgba(255,255,255,0.45)" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1B151E', border: '1px solid rgba(242,167,195,0.25)', borderRadius: '12px', color: '#fff' }}
                  formatter={(v: number) => [formatINR(v), 'Income']}
                />
                <Bar dataKey="income" fill="#F2A7C3" radius={[8, 8, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card rounded-3xl p-5">
          <h2 className="text-sm font-bold text-white">Payment Mode Split</h2>
          <div className="mt-4 h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={modeSplit} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={4}>
                  {modeSplit.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#1B151E', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '12px', color: '#fff' }}
                  formatter={(v: number) => [formatINR(v), 'Collected']}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1.5 text-xs">
            {modeSplit.map((m, idx) => (
              <div key={m.name} className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-white/75">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: PIE_COLORS[idx] }} />
                  {m.name}
                </span>
                <span className="font-bold text-white">{formatINR(m.value)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="glass-card rounded-3xl p-5">
        <h2 className="text-sm font-bold text-white">New Clients per Month</h2>
        <div className="mt-4 h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={months}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="month" stroke="rgba(255,255,255,0.45)" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} stroke="rgba(255,255,255,0.45)" fontSize={11} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{ backgroundColor: '#1B151E', border: '1px solid rgba(232,198,125,0.3)', borderRadius: '12px', color: '#fff' }}
              />
              <Line type="monotone" dataKey="newClients" stroke="#E8C67D" strokeWidth={3} dot={{ r: 4, fill: '#E8C67D' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
