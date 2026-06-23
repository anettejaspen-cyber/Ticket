import React, { useState } from 'react';
import { User } from '../types';

interface LoginFormProps {
  onSuccess: (user: User, token: string) => void;
}

export default function LoginForm({ onSuccess }: LoginFormProps) {
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'customer' | 'worker'>('customer');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Quick seed account pre-fill helper
  const handlePreFill = (type: 'customer' | 'worker') => {
    if (type === 'customer') {
      setEmail('customer@tickets.com');
      setPassword('password');
      setRole('customer');
      setName('Jane Doe');
    } else {
      setEmail('worker@tickets.com');
      setPassword('password');
      setRole('worker');
      setName('Marcus Gatekeeper');
    }
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const url = isRegister ? '/api/auth/register' : '/api/auth/login';
    const payload = isRegister 
      ? { name, email, password, role } 
      : { email, password };

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      onSuccess(data.user, data.token);
    } catch (err: any) {
      setError(err.message || 'Connecting to server failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="login-container" className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden p-8 mx-auto mt-12 transition-all duration-300">
      <div className="text-center mb-6">
        <h2 id="login-title" className="text-2xl font-bold text-slate-800 tracking-tight">
          {isRegister ? 'Create Gate Ledger Account' : 'Sign In to Portal'}
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          {isRegister ? 'Register your secure ticket profile' : 'Access tickets or scan credentials'}
        </p>
      </div>

      {error && (
        <div id="login-error" className="mb-4 p-3 bg-rose-50 border-l-4 border-rose-500 text-rose-700 text-xs rounded-r-md">
          {error}
        </div>
      )}

      {/* Quick Test Accounts Trigger Panel */}
      <div className="mb-6 p-4 bg-slate-50 border border-slate-100 rounded-xl">
        <span className="text-xs font-semibold uppercase text-slate-400 tracking-wider block mb-2">
          Sanity Check Testing accounts
        </span>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            id="btn-prefill-customer"
            onClick={() => handlePreFill('customer')}
            className="px-3 py-1.5 text-xs text-left bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-lg shadow-sm transition-colors cursor-pointer"
          >
            <span className="font-semibold block text-indigo-600">👤 Customer Account</span>
            <span className="text-[10px] text-slate-400">customer@tickets.com</span>
          </button>
          
          <button
            type="button"
            id="btn-prefill-worker"
            onClick={() => handlePreFill('worker')}
            className="px-3 py-1.5 text-xs text-left bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-lg shadow-sm transition-colors cursor-pointer"
          >
            <span className="font-semibold block text-emerald-600">🛡️ Gate Worker</span>
            <span className="text-[10px] text-slate-400">worker@tickets.com</span>
          </button>
        </div>
      </div>

      <form id="login-form" onSubmit={handleSubmit} className="space-y-4">
        {isRegister && (
          <div>
            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">Full Name</label>
            <input
              type="text"
              id="reg-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jane Doe"
              className="w-full px-4 py-2 text-sm bg-slate-50 border border-slate-200 focus:bg-white focus:border-indigo-500 focus:outline-none rounded-xl transition-all"
            />
          </div>
        )}

        <div>
          <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">Email Address</label>
          <input
            type="email"
            id="login-email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="email@example.com"
            className="w-full px-4 py-2 text-sm bg-slate-50 border border-slate-200 focus:bg-white focus:border-indigo-500 focus:outline-none rounded-xl transition-all"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">Password</label>
          <input
            type="password"
            id="login-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full px-4 py-2 text-sm bg-slate-50 border border-slate-200 focus:bg-white focus:border-indigo-500 focus:outline-none rounded-xl transition-all"
          />
        </div>

        {isRegister && (
          <div>
            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-2">Portal Access Role</label>
            <div className="grid grid-cols-2 gap-4">
              <label className={`flex items-center justify-center p-3 border rounded-xl cursor-pointer transition-all ${role === 'customer' ? 'border-indigo-600 bg-indigo-50/40 text-indigo-700 ring-2 ring-indigo-600/20' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                <input
                  type="radio"
                  name="role"
                  value="customer"
                  checked={role === 'customer'}
                  onChange={() => setRole('customer')}
                  className="sr-only"
                />
                <span className="text-xs font-medium">Customer (Buy Tickets)</span>
              </label>

              <label className={`flex items-center justify-center p-3 border rounded-xl cursor-pointer transition-all ${role === 'worker' ? 'border-emerald-600 bg-emerald-50/40 text-emerald-700 ring-2 ring-emerald-600/20' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                <input
                  type="radio"
                  name="role"
                  value="worker"
                  checked={role === 'worker'}
                  onChange={() => setRole('worker')}
                  className="sr-only"
                />
                <span className="text-xs font-medium">Gate Worker (Scan QRs)</span>
              </label>
            </div>
          </div>
        )}

        <button
          type="submit"
          id="btn-login-submit"
          disabled={loading}
          className={`w-full py-2.5 font-semibold text-white tracking-wide rounded-xl shadow-md transition-all cursor-pointer ${
            loading 
              ? 'bg-slate-400 cursor-not-allowed' 
              : isRegister 
                ? 'bg-indigo-600 hover:bg-indigo-700 hover:shadow-indigo-500/20' 
                : 'bg-emerald-600 hover:bg-emerald-700 hover:shadow-emerald-500/20'
          }`}
        >
          {loading ? 'Processing JWT Session...' : isRegister ? 'Register Account' : 'Authenticate Credentials'}
        </button>
      </form>

      <div className="mt-6 text-center border-t border-slate-100 pt-4">
        <button
          type="button"
          id="btn-toggle-auth-mode"
          onClick={() => {
            setIsRegister(!isRegister);
            setError(null);
          }}
          className="text-xs font-medium text-indigo-600 hover:text-indigo-800 transition-colors cursor-pointer"
        >
          {isRegister ? 'Already have an account? Sign In' : "Don't have an account? Register Access"}
        </button>
      </div>
    </div>
  );
}
