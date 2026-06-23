import React, { useState, useEffect } from 'react';
import { User, Event, Ticket } from './types';
import LoginForm from './components/LoginForm';
import EventCard from './components/EventCard';
import TicketItem from './components/TicketItem';
import WorkerScanner from './components/WorkerScanner';
import AdminDashboard from './components/AdminDashboard';
import { Ticket as TicketIcon, Calendar, Users, LogOut, ShieldCheck, ShoppingBag, Eye, Heart, Sparkles, ArrowRight, Home, Info, Share2, Clipboard, Globe } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [myTickets, setMyTickets] = useState<Ticket[]>([]);
  
  // Navigation tabs: 'explore' | 'tickets' | 'scan' | 'admin'
  const [activeTab, setActiveTab] = useState<'explore' | 'tickets' | 'scan' | 'admin'>('explore');
  const [loading, setLoading] = useState(true);
  const [errorVisible, setErrorVisible] = useState<string | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [invitedEventId, setInvitedEventId] = useState<string | null>(null);

  // Parse URL on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const evId = params.get('event') || params.get('eventId');
    if (evId) {
      setInvitedEventId(evId);
      setActiveTab('explore');
    }
  }, []);

  // Load session from storage on start
  useEffect(() => {
    const savedToken = localStorage.getItem('gate_ledger_token');
    const savedUser = localStorage.getItem('gate_ledger_user');
    
    if (savedToken && savedUser) {
      setToken(savedToken);
      setUser(JSON.parse(savedUser));
    }
    setLoading(false);
  }, []);

  // Fetch events list
  const fetchEvents = async () => {
    try {
      const response = await fetch('/api/events');
      if (response.ok) {
        const data = await response.json();
        setEvents(data);
      }
    } catch (e) {
      console.error('Failed to load events', e);
    }
  };

  // Fetch user tickets list
  const fetchMyTickets = async () => {
    if (!token) return;
    try {
      const response = await fetch('/api/tickets/user', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setMyTickets(data);
      }
    } catch (e) {
      console.error('Failed to load tickets', e);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  useEffect(() => {
    if (user) {
      fetchMyTickets();
      // Set default tab based on role, unless invited to an event
      if (user.role === 'worker' && !invitedEventId) {
        setActiveTab('scan');
      } else {
        setActiveTab('explore');
      }
    } else {
      setMyTickets([]);
      setActiveTab('explore');
    }
  }, [user, token, invitedEventId]);

  const handleLoginSuccess = (newUser: User, sessionToken: string) => {
    setUser(newUser);
    setToken(sessionToken);
    localStorage.setItem('gate_ledger_token', sessionToken);
    localStorage.setItem('gate_ledger_user', JSON.stringify(newUser));
    setShowAuthModal(false);
  };

  const handleLogout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('gate_ledger_token');
    localStorage.removeItem('gate_ledger_user');
    setActiveTab('explore');
  };

  const handlePurchaseTicket = async (eventId: string, tierId: string) => {
    if (!token) {
      setShowAuthModal(true);
      throw new Error('Please sign in first to purchase a ticket.');
    }

    const response = await fetch('/api/tickets/purchase', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ event_id: eventId, tier_id: tierId })
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Server rejected purchase request.');
    }

    // Refresh tickets and events
    await fetchMyTickets();
    await fetchEvents();
  };

  if (loading) {
    return (
      <div id="loader-screen" className="min-h-screen bg-slate-100 flex flex-col items-center justify-center font-sans">
        <div className="w-12 h-12 rounded-full border-4 border-slate-250 border-t-indigo-600 animate-spin"></div>
        <p className="text-xs text-slate-500 font-semibold tracking-wider uppercase mt-4">Initializing Ticketing System...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 font-sans flex flex-col pb-16">
      
      {/* Decorative top header line */}
      <div className="h-1 bg-gradient-to-r from-indigo-600 via-emerald-500 to-amber-500 w-full" />

      {/* Main Navigation Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          
          {/* Logo Brand */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-900 flex items-center justify-center text-white font-black hover:rotate-6 transition-all duration-300">
              🎟
            </div>
            <div>
              <h1 id="app-logo-text" className="text-md font-extrabold text-slate-900 tracking-tight leading-none">
                Gatekeeper Ledger
              </h1>
              <span className="text-[10px] text-slate-400 font-mono">Secure Validation System</span>
            </div>
          </div>

          {/* Action Tabs Navigation */}
          <nav className="hidden md:flex items-center gap-2">
            <button
              onClick={() => setActiveTab('explore')}
              className={`px-4 py-2 rounded-xl text-xs font-bold tracking-wider uppercase transition-all cursor-pointer ${activeTab === 'explore' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'}`}
            >
              Event Directory
            </button>
            
            {user && (
              <>
                <button
                  onClick={() => setActiveTab('tickets')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold tracking-wider uppercase transition-all cursor-pointer ${activeTab === 'tickets' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'}`}
                >
                  My Passes ({myTickets.length})
                </button>

                {user.role === 'worker' && (
                  <>
                    <button
                      onClick={() => setActiveTab('scan')}
                      className={`px-4 py-2 rounded-xl text-xs font-bold tracking-wider uppercase transition-all cursor-pointer ${activeTab === 'scan' ? 'bg-emerald-50 text-emerald-800 border-b-2 border-emerald-500' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'}`}
                    >
                      🛡️ Scanning Gate
                    </button>
                    <button
                      onClick={() => setActiveTab('admin')}
                      className={`px-4 py-2 rounded-xl text-xs font-bold tracking-wider uppercase transition-all cursor-pointer ${activeTab === 'admin' ? 'bg-slate-100 text-slate-800' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'}`}
                    >
                      ⚙️ Dashboard Stats
                    </button>
                  </>
                )}
              </>
            )}
          </nav>

          {/* User Profile / Access Section */}
          <div className="flex items-center gap-3">
            {user ? (
              <div className="flex items-center gap-3">
                <div className="text-right hidden sm:block">
                  <span className="text-xs font-semibold text-slate-800 block truncate max-w-[120px]">{user.name}</span>
                  <span className="text-[9px] uppercase font-bold px-1.5 bg-slate-100 text-slate-500 rounded-md py-0.5 border border-slate-200">
                    {user.role === 'worker' ? 'Gate Crew' : 'Attendee'}
                  </span>
                </div>
                <button
                  onClick={handleLogout}
                  id="btn-logout"
                  className="p-2 border border-slate-200 hover:bg-rose-50 hover:text-rose-600 rounded-xl transition-colors cursor-pointer"
                  title="Sign Out Session"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowAuthModal(true)}
                id="btn-trigger-signup"
                className="px-4.5 py-2 bg-slate-900 hover:bg-indigo-600 text-white font-bold rounded-xl text-xs uppercase tracking-wider transition-all shadow-md cursor-pointer"
              >
                Sign In / Join
              </button>
            )}
          </div>

        </div>
      </header>

      {/* Mobile Sticky Tab switcher bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 py-2.5 px-4 z-40 flex items-center justify-around shadow-lg">
        <button
          onClick={() => setActiveTab('explore')}
          className={`flex flex-col items-center gap-1 cursor-pointer transition-colors ${activeTab === 'explore' ? 'text-indigo-600' : 'text-slate-400'}`}
        >
          <Calendar className="w-4 h-4" />
          <span className="text-[9px] font-bold uppercase">Explore</span>
        </button>

        {user && (
          <button
            onClick={() => setActiveTab('tickets')}
            className={`flex flex-col items-center gap-1 cursor-pointer transition-colors ${activeTab === 'tickets' ? 'text-indigo-600' : 'text-slate-400'}`}
          >
            <TicketIcon className="w-4 h-4" />
            <span className="text-[9px] font-bold uppercase">Passes</span>
          </button>
        )}

        {user && user.role === 'worker' && (
          <>
            <button
              onClick={() => setActiveTab('scan')}
              className={`flex flex-col items-center gap-1 cursor-pointer transition-colors ${activeTab === 'scan' ? 'text-emerald-600 animate-pulse' : 'text-slate-400'}`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span className="text-[9px] font-bold uppercase">Scan</span>
            </button>
            <button
              onClick={() => setActiveTab('admin')}
              className={`flex flex-col items-center gap-1 cursor-pointer transition-colors ${activeTab === 'admin' ? 'text-slate-900' : 'text-slate-400'}`}
            >
              <Users className="w-4 h-4" />
              <span className="text-[9px] font-bold uppercase">Metrics</span>
            </button>
          </>
        )}
      </div>

      {/* Main Core Content Stage */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 flex-1 w-full">
        
        {/* TAB 1: BUYING PORTAL FEED (Default View) */}
        {activeTab === 'explore' && (() => {
          const invitedEvent = events.find(e => e.id === invitedEventId);
          
          if (invitedEventId) {
            return (
              <div className="space-y-6">
                <div className="bg-indigo-600 rounded-3xl p-6 text-white shadow-md relative overflow-hidden">
                  <div className="absolute right-0 top-0 opacity-10 pointer-events-none transform translate-x-10 -translate-y-10">
                    <Sparkles className="w-56 h-56" />
                  </div>
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-white/20 text-white uppercase tracking-wider inline-flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-amber-300" />
                        Direct Invitation Portal
                      </span>
                      <h2 className="text-xl md:text-2xl font-black tracking-tight mt-1">You've been invited to join this event!</h2>
                      <p className="text-xs text-indigo-100 max-w-xl">This is a private invitation link. Select your tier, claim your entry ticket, and access your secure gate pass instantly.</p>
                    </div>
                    <button
                      onClick={() => {
                        setInvitedEventId(null);
                        const newUrl = window.location.pathname;
                        window.history.pushState({}, '', newUrl);
                      }}
                      className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white/90 hover:text-white rounded-xl text-xs font-bold uppercase tracking-wider shrink-0 transition-colors cursor-pointer flex items-center gap-1.5 border border-white/15"
                    >
                      <Home className="w-3.5 h-3.5" />
                      Browse All Events
                    </button>
                  </div>
                </div>

                {invitedEvent ? (
                  <div className="space-y-4">
                    <EventCard
                      key={invitedEvent.id}
                      event={invitedEvent}
                      isLoggedIn={!!user}
                      onPurchase={handlePurchaseTicket}
                      onTriggerAuth={() => setShowAuthModal(true)}
                    />
                  </div>
                ) : (
                  <div className="bento-card p-12 text-center max-w-md mx-auto space-y-4 bg-white border border-slate-200 rounded-3xl">
                    <div className="w-12 h-12 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center mx-auto">
                      <Info className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-800">Event Not Found</h3>
                      <p className="text-xs text-slate-500 mt-1">This invitation link may be invalid or the event was removed. Please confirm the link with your host or organizer.</p>
                    </div>
                    <button
                      onClick={() => {
                        setInvitedEventId(null);
                        const newUrl = window.location.pathname;
                        window.history.pushState({}, '', newUrl);
                      }}
                      className="px-5 py-2.5 bg-indigo-600 hover:bg-slate-900 text-white text-xs font-bold rounded-xl uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      View Active Events
                    </button>
                  </div>
                )}
              </div>
            );
          }

          // Otherwise show normal list (only user created events exist because the seed events were removed)
          return (
            <div className="space-y-6">
              <div className="border-b border-slate-200 pb-3 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2 animate-fade-in">
                    <ShoppingBag className="w-6 h-6 text-indigo-600 shrink-0" />
                    Ledger Events
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">View and join events registered on this private gatekeeper network.</p>
                </div>
                {user?.role === 'worker' && (
                  <button
                    onClick={() => setActiveTab('admin')}
                    className="px-4 py-2 bg-indigo-600 hover:bg-slate-900 text-white text-xs font-bold rounded-xl uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    Register New Event
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {events.length > 0 ? (
                <div id="events-grid" className="grid grid-cols-1 gap-6">
                  {events.map((event) => (
                    <EventCard
                      key={event.id}
                      event={event}
                      isLoggedIn={!!user}
                      onPurchase={handlePurchaseTicket}
                      onTriggerAuth={() => setShowAuthModal(true)}
                    />
                  ))}
                </div>
              ) : (
                <div id="empty-ledger-state" className="bento-card p-12 text-center max-w-lg mx-auto space-y-5 bg-white border border-slate-200 rounded-3xl">
                  <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center mx-auto border border-indigo-100">
                    <Globe className="w-6 h-6 animate-pulse" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-lg font-black text-slate-900 tracking-tight">Active Private Network</h3>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                      No events are currently published in the ledger directory. 
                      This is a secure, invite-only node where you can join events directly using their direct invitation URLs.
                    </p>
                  </div>

                  {user ? (
                    user.role === 'worker' ? (
                      <div className="space-y-3 pt-2">
                        <span className="text-[10px] uppercase font-bold text-slate-400 font-mono block">Organizers Center</span>
                        <button
                          onClick={() => setActiveTab('admin')}
                          className="px-5 py-2.5 bg-indigo-600 hover:bg-slate-900 text-white text-xs font-bold rounded-xl uppercase tracking-wider transition-colors cursor-pointer inline-flex items-center gap-2"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          Create Your First Event
                        </button>
                      </div>
                    ) : (
                      <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 text-left space-y-1 max-w-md mx-auto">
                        <span className="text-[10px] uppercase font-bold text-slate-400 font-mono block">Looking to join?</span>
                        <p className="text-[11px] text-slate-500 leading-normal">
                          Please ask the organizer for their event's direct invitation link. Visited links will automatically activate the portal.
                        </p>
                      </div>
                    )
                  ) : (
                    <div className="space-y-3 pt-2">
                      <button
                        onClick={() => setShowAuthModal(true)}
                        className="px-5 py-2.5 bg-slate-900 hover:bg-slate-950 text-white text-xs font-bold rounded-xl uppercase tracking-wider transition-all cursor-pointer inline-flex items-center gap-1.5"
                      >
                        Sign In / Register
                      </button>
                      <p className="text-[10px] text-slate-400 font-mono">Sign in to claim tickets or configure worker keys.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {/* TAB 2: MY TICKETS DRAWER */}
        {activeTab === 'tickets' && (
          <div className="space-y-6">
            <div className="border-b border-slate-200 pb-3">
              <h2 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                <TicketIcon className="w-6 h-6 text-indigo-600 shrink-0" />
                Your Purchased Passes ({myTickets.length})
              </h2>
              <p className="text-xs text-slate-400 mt-1">These are your digital entry cards. They can be verified at the gate by scanning or via the worker terminal.</p>
            </div>

            {myTickets.length === 0 ? (
              <div className="p-12 text-center max-w-sm mx-auto bg-white border border-slate-200 rounded-3xl space-y-4">
                <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-400">
                  ⚠️
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-700">No active tickets booked</h4>
                  <p className="text-xs text-slate-400 mt-1">You haven't bought any event tickets yet under this account profile.</p>
                </div>
                <button
                  onClick={() => setActiveTab('explore')}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs cursor-pointer"
                >
                  Browse Directory Now
                </button>
              </div>
            ) : (
              <div id="tickets-drawer" className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {myTickets.map((ticket) => (
                  <TicketItem key={ticket.id} ticket={ticket} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: WORKER validate CAM scanner (Staff Role) */}
        {activeTab === 'scan' && user && user.role === 'worker' && (
          <div className="space-y-6">
            <div className="border-b border-slate-200 pb-3">
              <h2 className="text-2xl font-black text-slate-800 tracking-tight">
                🛡️ Venue Gate Verification
              </h2>
              <p className="text-xs text-slate-400 mt-1">Verify cryptographically signed customer ticket QR codes in real time. Prevents entry fraud and ticket pass-backs.</p>
            </div>

            <WorkerScanner 
              token={token!}
              workerId={user.id}
              workerName={user.name}
              onScanCompleted={fetchMyTickets}
            />
          </div>
        )}

        {/* TAB 4: ORGANIZER INSIGHTS DASHBOARD */}
        {activeTab === 'admin' && user && user.role === 'worker' && (
          <div className="space-y-6">
            <div className="border-b border-slate-200 pb-3">
              <h2 className="text-2xl font-black text-slate-800 tracking-tight">
                ⚙️ Gate Analytics Board
              </h2>
              <p className="text-xs text-slate-400 mt-1">View real-time event analytics, check-in flow metrics, and complete logs auditing of all attempts.</p>
            </div>

            <AdminDashboard 
              token={token!}
              onEventCreated={fetchEvents}
            />
          </div>
        )}

      </main>

      {/* LIGHTBOX AUTHENTICATION MODAL POPUP */}
      {showAuthModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="relative w-full max-w-md">
            {/* Close button */}
            <button
              onClick={() => setShowAuthModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 font-bold p-1 border rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              ✕
            </button>
            <LoginForm onSuccess={handleLoginSuccess} />
          </div>
        </div>
      )}

      {/* Premium Footer */}
      <footer className="mt-auto border-t border-slate-200 py-6 text-center text-xs text-slate-400">
        <p className="flex items-center justify-center gap-1">
          Made for Gatekeeper Operations and Audit, secured by cryptographic hash signatures. 🛡️
        </p>
      </footer>

    </div>
  );
}
