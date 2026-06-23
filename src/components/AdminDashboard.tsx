import React, { useState, useEffect } from 'react';
import { DashboardStats, Event, TicketTier } from '../types';
import { AreaChart, DollarSign, Users, Ticket as TicketIcon, Calendar, MapPin, Plus, ShieldAlert, CheckCircle, RefreshCcw, Activity } from 'lucide-react';

interface AdminDashboardProps {
  token: string;
  onEventCreated?: () => void;
}

export default function AdminDashboard({ token, onEventCreated }: AdminDashboardProps) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Create Event Form state
  const [showForm, setShowForm] = useState(false);
  const [eventName, setEventName] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [eventTime, setEventTime] = useState('');
  const [eventVenue, setEventVenue] = useState('');
  const [eventDesc, setEventDesc] = useState('');
  const [eventCapacity, setEventCapacity] = useState('200');
  const [eventImageUrl, setEventImageUrl] = useState('');
  
  // Custom Tiers array
  const [tiers, setTiers] = useState<Omit<TicketTier, 'id' | 'sold'>[]>([
    { name: 'General Admission', price: 45.00, total: 150 },
    { name: 'VIP Priority Pass', price: 120.00, total: 50 }
  ]);

  // Status logs filter
  const [logFilter, setLogFilter] = useState<'all' | 'success' | 'already_scanned' | 'invalid_ticket'>('all');

  const fetchStats = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/dashboard/stats', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to download metrics');
      }
      setStats(data);
    } catch (err: any) {
      setError(err.message || 'Metrics download connection error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    // Auto refresh every 10 seconds for real-time check-in stats monitoring!
    const interval = setInterval(fetchStats, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Sum of tier totals must equal or not exceed overall event capacity
    const sumTiers = tiers.reduce((acc, t) => acc + Number(t.total), 0);
    if (sumTiers > Number(eventCapacity)) {
      setError(`Sum of ticket tier capacity (${sumTiers}) cannot exceed total event capacity (${eventCapacity}).`);
      return;
    }

    try {
      const response = await fetch('/api/events', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: eventName,
          description: eventDesc,
          date: eventDate,
          time: eventTime,
          venue: eventVenue,
          total_capacity: Number(eventCapacity),
          ticket_tiers: tiers,
          image_url: eventImageUrl || undefined
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Creating event failed.');
      }

      // Reset form on success
      setShowForm(false);
      setEventName('');
      setEventDate('');
      setEventTime('');
      setEventVenue('');
      setEventDesc('');
      setEventCapacity('200');
      setEventImageUrl('');
      setTiers([
        { name: 'General Admission', price: 45.00, total: 150 },
        { name: 'VIP Priority Pass', price: 120.00, total: 50 }
      ]);

      fetchStats();
      if (onEventCreated) onEventCreated();
    } catch (err: any) {
      setError(err.message || 'Connecting to server failed');
    }
  };

  const handleTierChange = (index: number, field: 'name' | 'price' | 'total', value: string | number) => {
    const updated = [...tiers];
    updated[index] = {
      ...updated[index],
      [field]: field === 'name' ? value : Number(value)
    };
    setTiers(updated);
  };

  const addTierField = () => {
    setTiers([...tiers, { name: 'New Tier Name', price: 20, total: 50 }]);
  };

  const removeTierField = (idx: number) => {
    if (tiers.length <= 1) return;
    setTiers(tiers.filter((_, i) => i !== idx));
  };

  const filteredScans = stats?.recentScans.filter(s => {
    if (logFilter === 'all') return true;
    return s.status === logFilter;
  }) || [];

  return (
    <div className="space-y-6">
      
      {/* Metrics Banner */}
      {error && (
        <div className="p-3 bg-rose-50 border-l-4 border-rose-500 text-rose-700 text-xs rounded-r-md">
          {error}
        </div>
      )}

      {/* Stats Dashboard grid (Bento cards) */}
      {loading && !stats ? (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 animate-pulse">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-28 bg-slate-150 border border-slate-200 rounded-2xl"></div>
          ))}
        </div>
      ) : stats ? (
        <div id="stats-bento-grid" className="grid grid-cols-1 md:grid-cols-4 gap-5">
          
          {/* Card 1: Revenue - Styled as premium Dark Bento Card */}
          <div className="bento-card bg-slate-900 text-white !border-none shadow-md flex items-center justify-between">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 font-mono">Total Live Revenue</span>
              <h2 className="text-2xl font-black text-white tracking-tight mt-1 font-mono">
                ${stats.totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </h2>
              <span className="text-[10px] text-emerald-400 font-medium block mt-1">✓ Complete Purchases</span>
            </div>
            <div className="w-11 h-11 bg-slate-800 text-indigo-400 rounded-xl flex items-center justify-center border border-slate-700">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>

          {/* Card 2: Tickets Booked */}
          <div className="bento-card flex items-center justify-between bg-white text-slate-900 shadow-sm">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 font-mono">Tickets Issued</span>
              <h2 className="text-2xl font-black text-slate-950 tracking-tight mt-1 font-mono">
                {stats.totalTicketsSold}
              </h2>
              <span className="text-[10px] text-indigo-600 font-bold block mt-1">
                {((stats.totalTicketsSold / Math.max(1, stats.totalCapacity)) * 100).toFixed(0)}% sold of cap
              </span>
            </div>
            <div className="w-11 h-11 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center border border-indigo-100">
              <TicketIcon className="w-5 h-5" />
            </div>
          </div>

          {/* Card 3: Check-ins metrics */}
          <div className="bento-card flex items-center justify-between col-span-1 md:col-span-2 bg-white text-slate-900 shadow-sm">
            <div className="flex-1 pr-4">
              <div className="flex justify-between items-center">
                <span className="text-[10px] uppercase font-bold text-slate-400 font-mono">Venue Check-In Flow</span>
                <span className="text-xs font-bold text-slate-950 font-mono">
                  {stats.checkedInCount} / {stats.totalTicketsSold}
                </span>
              </div>
              
              {/* Check-in Progress scale bar */}
              <div className="w-full bg-slate-100 rounded-full h-2 mt-2 overflow-hidden shadow-inner flex">
                <div 
                  className="bg-emerald-500 h-full transition-all duration-500 rounded-full" 
                  style={{ width: `${(stats.checkedInCount / Math.max(1, stats.totalTicketsSold)) * 105}%` }}
                ></div>
              </div>

              <div className="flex items-center justify-between text-[10px] text-slate-500 mt-2">
                <span>{stats.totalTicketsSold - stats.checkedInCount} unchecked passes remaining</span>
                <span className="text-emerald-600 font-bold">
                  {((stats.checkedInCount / Math.max(1, stats.totalTicketsSold)) * 100).toFixed(0)}% check-in rate
                </span>
              </div>
            </div>
            
            <div className="w-11 h-11 bg-slate-50 text-slate-600 rounded-xl flex items-center justify-center shrink-0 border border-slate-100">
              <Users className="w-5 h-5 text-emerald-600" />
            </div>
          </div>

        </div>
      ) : null}

      {/* Main Panel Division */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* LEFT COLUMN: Create Event card & Control Panel */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bento-card bg-white text-slate-900 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900 tracking-tight">Event Management</h3>
            <p className="text-xs text-slate-400">Click below to create dynamic additional events with tier settings and launch checkout validations.</p>
            
            {!showForm ? (
              <button
                onClick={() => setShowForm(true)}
                className="w-full py-2 bg-indigo-600 hover:bg-slate-950 text-white font-bold rounded-xl text-xs tracking-wider uppercase flex items-center justify-center gap-1.5 transition-all shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Register New Event
              </button>
            ) : (
              <button
                onClick={() => setShowForm(false)}
                className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs tracking-wider uppercase cursor-pointer"
              >
                Hide Registration Form
              </button>
            )}
          </div>

          {showForm && (
            <div id="event-builder-card" className="bento-card bg-white text-slate-900 shadow-lg animate-fade-in space-y-4">
              <div className="border-b border-slate-100 pb-2">
                <h4 className="text-xs font-bold text-slate-900">Event Creator Ledger</h4>
              </div>

              <form onSubmit={handleCreateEvent} className="space-y-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Event Name</label>
                  <input
                    type="text"
                    required
                    value={eventName}
                    onChange={(e) => setEventName(e.target.value)}
                    placeholder="E.g. EDM Acoustic Night"
                    className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 focus:bg-white focus:border-indigo-500 focus:outline-none rounded-xl"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Date</label>
                    <input
                      type="date"
                      required
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 focus:bg-white focus:border-indigo-500 focus:outline-none rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Time</label>
                    <input
                      type="time"
                      required
                      value={eventTime}
                      onChange={(e) => setEventTime(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 focus:bg-white focus:border-indigo-500 focus:outline-none rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Venue Name</label>
                  <input
                    type="text"
                    required
                    value={eventVenue}
                    onChange={(e) => setEventVenue(e.target.value)}
                    placeholder="Main Stage, Sunrise Meadows"
                    className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 focus:bg-white focus:border-indigo-500 focus:outline-none rounded-xl"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Total Capacity</label>
                    <input
                      type="number"
                      required
                      value={eventCapacity}
                      onChange={(e) => setEventCapacity(e.target.value)}
                      placeholder="200"
                      className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 focus:bg-white focus:border-indigo-500 focus:outline-none rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Cover Image URl</label>
                    <input
                      type="url"
                      value={eventImageUrl}
                      onChange={(e) => setEventImageUrl(e.target.value)}
                      placeholder="Https://..."
                      className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 focus:bg-white focus:border-indigo-500 focus:outline-none rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Description</label>
                  <textarea
                    value={eventDesc}
                    onChange={(e) => setEventDesc(e.target.value)}
                    placeholder="Short description of the event guidelines"
                    rows={2}
                    className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 focus:bg-white focus:border-indigo-500 focus:outline-none rounded-xl"
                  />
                </div>

                {/* Ticket Tiers Sub-list */}
                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Ticket Price Tiers</span>
                    <button
                      type="button"
                      onClick={addTierField}
                      className="text-[10px] text-indigo-600 hover:text-indigo-800 font-extrabold cursor-pointer"
                    >
                      + Add Tier
                    </button>
                  </div>

                  <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                    {tiers.map((t, idx) => (
                      <div key={idx} className="flex gap-1.5 items-center bg-slate-50 p-2 border border-slate-100 rounded-lg">
                        <input
                          type="text"
                          required
                          value={t.name}
                          onChange={(e) => handleTierChange(idx, 'name', e.target.value)}
                          placeholder="General"
                          className="flex-1 px-2 py-1 text-[10px] bg-white border border-slate-200 rounded"
                        />
                        <input
                          type="number"
                          required
                          value={t.price}
                          onChange={(e) => handleTierChange(idx, 'price', e.target.value)}
                          placeholder="Price"
                          className="w-12 px-1.5 py-1 text-[10px] bg-white border border-slate-200 rounded"
                        />
                        <input
                          type="number"
                          required
                          value={t.total}
                          maxLength={5}
                          onChange={(e) => handleTierChange(idx, 'total', e.target.value)}
                          placeholder="Cap"
                          className="w-12 px-1.5 py-1 text-[10px] bg-white border border-slate-200 rounded"
                        />
                        {tiers.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeTierField(idx)}
                            className="text-slate-400 hover:text-rose-500 font-semibold text-xs px-1 cursor-pointer"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs tracking-wide shadow transition-all cursor-pointer"
                >
                  Publish and Issue Tiers
                </button>
              </form>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Real-Time Gate Scan Logs & Ledger (Fidelity Audit) */}
        <div className="lg:col-span-8">
          <div className="bento-card bg-white text-slate-900 shadow-sm space-y-4 h-full flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Activity className="w-5 h-5 text-indigo-500 shrink-0" />
                  <div>
                    <h3 className="text-base font-bold text-slate-800 tracking-tight">Gate Validation Audit log</h3>
                    <p className="text-xs text-slate-400 mt-0.5">Live monitoring check-ins, pass-back rejections, and void signatures.</p>
                  </div>
                </div>

                <button
                  onClick={fetchStats}
                  className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-50 border border-slate-100 rounded-lg cursor-pointer transition-colors"
                  title="Force check logs"
                >
                  <RefreshCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Status Filtering bar */}
              <div className="flex gap-2 flex-wrap mt-3.5">
                {[
                  { value: 'all', label: 'All Scan Logs' },
                  { value: 'success', label: '✓ Success Admissions' },
                  { value: 'already_scanned', label: '⚠ Passbacks / Re-Scans' },
                  { value: 'invalid_ticket', label: '🗙 Invalid Tokens' }
                ].map((tab) => (
                  <button
                    key={tab.value}
                    onClick={() => setLogFilter(tab.value as any)}
                    className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border cursor-pointer transition-colors ${logFilter === tab.value ? 'bg-slate-900 border-slate-900 text-white' : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'}`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Filtered logs list */}
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider text-[9px]">
                      <th className="py-2.5 px-2">TimeStamp</th>
                      <th className="py-2.5 px-2">Operator / Staff</th>
                      <th className="py-2.5 px-2">Reference Token</th>
                      <th className="py-2.5 px-2">Gateway Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredScans.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-slate-400">
                          No logging packets match current filters.
                        </td>
                      </tr>
                    ) : (
                      filteredScans.map((s) => (
                        <tr key={s.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                          <td className="py-3 px-2 font-mono text-[10px] text-slate-500">
                            {new Date(s.scanned_at).toLocaleTimeString()}
                          </td>
                          <td className="py-3 px-2">
                            <span className="font-semibold text-slate-700 block">{s.worker_name}</span>
                            <span className="font-mono text-[9px] text-slate-400">ID: {s.worker_id.substring(5, 11).toUpperCase()}</span>
                          </td>
                          <td className="py-3 px-2 font-mono text-[10px] text-slate-400 max-w-xs truncate">
                            {s.qr_code_token}
                          </td>
                          <td className="py-3 px-2">
                            {s.status === 'success' ? (
                              <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 border border-emerald-100 px-2 py-0.5 rounded-full font-bold uppercase text-[9px] tracking-wide">
                                <CheckCircle className="w-3 h-3 text-emerald-600" />
                                Success
                              </span>
                            ) : s.status === 'already_scanned' ? (
                              <span className="inline-flex items-center gap-1 bg-rose-50 text-rose-800 border border-rose-100 px-2 py-0.5 rounded-full font-bold uppercase text-[9px] tracking-wide animate-pulse">
                                <ShieldAlert className="w-3 h-3 text-rose-600" />
                                Re-Scan Blocked
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-800 border border-amber-100 px-2 py-0.5 rounded-full font-bold uppercase text-[9px] tracking-wide">
                                <ShieldAlert className="w-3 h-3 text-amber-600" />
                                Invalid Key
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 text-[10px] text-slate-400 flex items-center justify-between">
              <span>Gateways monitor refreshes every 10 seconds.</span>
              <span className="font-mono">{stats?.recentScans.length || 0} scan queries in audit log database.</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
