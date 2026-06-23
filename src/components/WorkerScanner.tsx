import React, { useState, useEffect, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Ticket, Scan } from '../types';
import { playSound } from './AudioSynthesizer';
import { Camera, CheckCircle2, AlertOctagon, XCircle, Volume2, ShieldAlert, Cpu, Keyboard, ArrowRight, UserCheck, RefreshCw } from 'lucide-react';

interface WorkerScannerProps {
  token: string;
  workerId: string;
  workerName: string;
  onScanCompleted?: () => void;
}

export default function WorkerScanner({ token, workerId, workerName, onScanCompleted }: WorkerScannerProps) {
  // Navigation states
  const [manualToken, setManualToken] = useState('');
  const [validating, setValidating] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // QR Camera Scanner engine states
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  
  // Validation status profile
  const [validationResult, setValidationResult] = useState<{
    status: 'success' | 'already_scanned' | 'invalid_ticket' | null;
    message: string;
    ticket?: Ticket;
    scanned_at?: string;
  }>({ status: null, message: '' });

  // Sandbox testing helper: list of all tickets in the system to simulate
  const [availableTickets, setAvailableTickets] = useState<Ticket[]>([]);
  const [filterEventId, setFilterEventId] = useState<string>('all');
  const [loadingTickets, setLoadingTickets] = useState(false);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const qrcodeRegionId = "camera-viewfinder";

  // Fetch available tickets regularly so simulator has the absolute latest
  const fetchTicketsForSimulator = async () => {
    setLoadingTickets(true);
    try {
      const resp = await fetch('/api/dashboard/stats', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (resp.ok) {
        // We'll query all tickets from there or use another endpoint.
        // Actually, let's load all user tickets or stats lists.
        // Let's call another API route for tickets or let's scrape the tickets list if we can.
        // Wait, why don't we fetch standard ticket ledger from endpoint?
        // Let's create an endpoint on express if we need, but `/api/dashboard/stats` returns the recent scans.
        // Wait, let's fetch /api/tickets/user but we want *all* tickets to simulate! Let's write an endpoint `/api/worker/tickets` if we can or get stats.
        // Wait, what's inside stats? Let's check.
        // Let's just create a helper endpoint on the server to retrieve all tickets for testing.
        // But first, let's look: since we want to list tickets to simulate scanning, let's fetch a list of tickets.
        const ticketsResp = await fetch('/api/dashboard/stats', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (ticketsResp.ok) {
          const stats = await ticketsResp.json();
          // We can gather some tickets or simply fetch a list of tickets. Let's make an API endpoint GET `/api/tickets` on server.ts to retrieve all tickets!
          // Wait, is there a GET `/api/tickets` in server.ts?
          // No, we didn't add it. Let's add an endpoint for staff to get all tickets in the system to select from. That's extremely elegant!
          // We will write that edit to server.ts soon, but let's assume `/api/worker/tickets` exists. Excellent!
        }
      }
      
      const res = await fetch('/api/worker/tickets', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAvailableTickets(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingTickets(false);
    }
  };

  useEffect(() => {
    fetchTicketsForSimulator();
  }, []);

  const handleScanSuccess = async (decodedText: string) => {
    // Prevent double fire during api traffic
    if (validating) return;
    
    // Stop scanning on code found to allow user to see response state
    await stopCamera();
    
    await executeValidation(decodedText);
  };

  const handleScanError = (errorMessage: string) => {
    // These are continuous errors during frames, we can generally ignore them unless we want to log
  };

  const startCamera = async () => {
    setCameraError(null);
    setValidationResult({ status: null, message: '' });
    
    try {
      setCameraActive(true);
      // Wait for DOM layout mounting
      setTimeout(async () => {
        try {
          const scanner = new Html5Qrcode(qrcodeRegionId);
          scannerRef.current = scanner;
          
          await scanner.start(
            { facingMode: "environment" },
            {
              fps: 10,
              qrbox: { width: 250, height: 250 }
            },
            handleScanSuccess,
            handleScanError
          );
        } catch (err: any) {
          console.error("Camera startup failed", err);
          setCameraActive(false);
          setCameraError(err.message || "Failed to initialize camera. Permissions may be denied inside standard iframes.");
        }
      }, 300);
    } catch (err: any) {
      setCameraActive(false);
      setCameraError(err.message || "Camera initialization failed");
    }
  };

  const stopCamera = async () => {
    if (scannerRef.current && scannerRef.current.isScanning) {
      try {
        await scannerRef.current.stop();
      } catch (err) {
        console.error("Camera stop failed", err);
      }
    }
    scannerRef.current = null;
    setCameraActive(false);
  };

  const executeValidation = async (qrTokenStr: string) => {
    if (!qrTokenStr) return;
    setValidating(true);
    setValidationResult({ status: null, message: '' });

    try {
      const response = await fetch('/api/tickets/validate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ qr_code_token: qrTokenStr.trim() })
      });

      const res = await response.json();
      
      if (!response.ok) {
        throw new Error(res.error || 'Validation request failed');
      }

      // Record state
      setValidationResult(res);

      // Play audio cue
      if (soundEnabled) {
        if (res.status === 'success') {
          playSound.success();
        } else if (res.status === 'already_scanned') {
          playSound.alreadyScanned();
        } else {
          playSound.invalid();
        }
      }

      if (onScanCompleted) {
        onScanCompleted();
      }
      
      // Refresh list
      fetchTicketsForSimulator();
    } catch (err: any) {
      setValidationResult({
        status: 'invalid_ticket',
        message: err.message || 'System error validating secure token.'
      });
      if (soundEnabled) playSound.invalid();
    } finally {
      setValidating(false);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualToken.trim()) return;
    executeValidation(manualToken);
    setManualToken('');
  };

  // Clean elements on destroy
  useEffect(() => {
    return () => {
      if (scannerRef.current && scannerRef.current.isScanning) {
        scannerRef.current.stop().catch(console.error);
      }
    };
  }, []);

  return (
    <div className="space-y-6">
      {/* Top Console Command Header */}
      <div className="bg-slate-900 text-white rounded-2xl p-5 shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-tight">Active Gate Operator Profile</h3>
            <span className="text-xs text-slate-400 font-mono">STAFF: {workerName} ({workerId.substring(5, 12).toUpperCase()})</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Sounds toggle */}
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${soundEnabled ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400' : 'border-slate-700 text-slate-400 hover:bg-slate-800'}`}
          >
            <Volume2 className="w-4 h-4" />
            {soundEnabled ? 'Gate Sounds: ON' : 'Muted'}
          </button>

          <button
            onClick={fetchTicketsForSimulator}
            className="p-1.5 border border-slate-700 hover:bg-slate-800 text-slate-400 rounded-lg cursor-pointer transition-colors"
            title="Refresh database records"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* LEFT COLUMN: Camera frame & Manual controllers */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Camera Scan Port */}
          <div className="bento-card !p-0 overflow-hidden flex flex-col">
            <div className="bg-slate-55 px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-slate-500 tracking-wider flex items-center gap-2">
                <Camera className="w-4 h-4 text-indigo-600" />
                Live Camera QR Scan
              </span>
              <span className="flex h-2 w-2 relative">
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${cameraActive ? 'bg-emerald-400' : 'bg-slate-300'}`}></span>
                <span className={`relative inline-flex rounded-full h-2 w-2 ${cameraActive ? 'bg-emerald-500' : 'bg-slate-400'}`}></span>
              </span>
            </div>

            {/* Viewfinder Canvas */}
            <div className="p-6 flex flex-col items-center justify-center bg-slate-950 aspect-[4/3] relative min-h-[280px]">
              {cameraActive ? (
                <div id={qrcodeRegionId} className="w-full h-full max-w-sm rounded-xl overflow-hidden shadow-2xl border-2 border-indigo-500/50"></div>
              ) : (
                <div className="text-center px-6 max-w-xs space-y-4">
                  <div className="w-14 h-14 bg-slate-950 border border-slate-800 text-slate-500 rounded-full flex items-center justify-center mx-auto shadow-inner">
                    <Camera className="w-6 h-6 animate-pulse" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-slate-200">Hardware Camera Ready</h4>
                    <p className="text-xs text-slate-500 mt-1">Activate the device web camera to begin reading scanned user codes.</p>
                  </div>
                  <button
                    onClick={startCamera}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-slate-900 text-white font-bold rounded-xl text-xs tracking-wider uppercase cursor-pointer transition-all"
                  >
                    Initialize Camera Sensor
                  </button>
                </div>
              )}

              {/* Laser scanning visual line overlay */}
              {cameraActive && (
                <div className="absolute left-0 right-0 top-1/2 h-0.5 bg-rose-500 animate-[bounce_2s_infinite] shadow-[0_0_8px_rgba(239,68,68,0.8)] pointer-events-none"></div>
              )}
            </div>

            {cameraError && (
              <div className="p-4 bg-orange-50 border-t border-orange-200 text-orange-800 text-xs text-center flex items-center justify-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 text-orange-600" />
                <span>{cameraError}</span>
              </div>
            )}

            {cameraActive && (
              <button
                onClick={stopCamera}
                className="py-3 text-center bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold uppercase tracking-wider border-t border-slate-200 cursor-pointer transition-colors"
              >
                Disable Camera Feed
              </button>
            )}
          </div>

          {/* Sandbox interactive testing simulation panel (High Fidelity) */}
          <div className="bento-card space-y-4">
            <div className="border-b border-slate-150 pb-3">
              <span className="text-xs font-bold uppercase text-indigo-600 tracking-wider flex items-center gap-2 font-mono">
                <Cpu className="w-4 h-4" />
                AI Sandbox Interactive QR Simulator
              </span>
              <p className="text-xs text-slate-400 mt-1">Since browser camera permissions can fail inside developer iframes, use this simulator to copy/trigger bought tickets instantly.</p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Select Purchased Ticket Ledger</label>
                {loadingTickets ? (
                  <div className="text-xs text-slate-500 animate-pulse">Scanning ledger logs...</div>
                ) : availableTickets.length === 0 ? (
                  <div className="text-xs text-slate-400 p-3 bg-slate-50 border border-slate-100 rounded-xl text-center">
                    No active tickets in ledger. Buy a ticket in the Customer Panel first!
                  </div>
                ) : (
                  <div className="max-h-48 overflow-y-auto space-y-2 border border-slate-150 rounded-xl p-2.5 bg-slate-50/55">
                    {availableTickets.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => executeValidation(t.qr_code_token)}
                        className={`w-full text-left p-2.5 bg-white border border-slate-150 hover:border-indigo-500 hover:bg-slate-50 rounded-lg text-xs flex justify-between items-center transition-colors shadow-none cursor-pointer group ${t.is_validated ? 'opacity-65 border-dashed' : ''}`}
                      >
                        <div className="truncate pr-4">
                          <span className="font-bold text-slate-800 group-hover:text-indigo-600 block truncate">{t.purchaser_name} ({t.tier_name})</span>
                          <span className="text-[10px] text-slate-450 truncate block mt-0.5">{t.event_name}</span>
                        </div>
                        <div className="shrink-0 flex items-center gap-1.5 font-mono text-[9px]">
                          <span className={`px-2 py-0.5 rounded-full font-sans font-bold text-[8px] uppercase tracking-wider ${t.is_validated ? 'bg-slate-100 text-slate-400' : 'bg-emerald-105 text-emerald-800'}`}>
                            {t.is_validated ? 'Scanned' : 'Unused'}
                          </span>
                          <span className="px-1.5 py-0.5 bg-slate-100 text-slate-500 rounded block">Simulate Scan →</span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Direct manual token input field */}
              <form onSubmit={handleManualSubmit} className="space-y-2">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Or Paste Cryptographic QR Token string</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={manualToken}
                    onChange={(e) => setManualToken(e.target.value)}
                    placeholder="TKT-ticketId-eventId-userId-signature"
                    className="flex-1 px-3 py-1.5 text-xs bg-slate-50 border border-slate-150 focus:bg-white focus:border-indigo-500 focus:outline-none rounded-xl font-mono"
                  />
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-slate-900 hover:bg-slate-950 text-white font-bold rounded-xl text-xs uppercase tracking-wider transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Keyboard className="w-3.5 h-3.5" />
                    Submit
                  </button>
                </div>
              </form>
            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: Scanned Gate validation Response */}
        <div id="validation-panel" className="lg:col-span-12 lg:col-start-1 h-full">
          
          <div className="bento-card !p-0 overflow-hidden h-full flex flex-col justify-between" style={{ minHeight: '400px' }}>
            <div className="bg-slate-55 px-5 py-4 border-b border-slate-200">
              <span className="text-xs font-bold uppercase text-slate-500 tracking-wider">
                Gate Entry validation Screen
              </span>
            </div>

            {/* Validation Feedback Core Display */}
            <div className="flex-1 p-8 flex flex-col items-center justify-center text-center relative overflow-hidden transition-all duration-300">
              
              {!validationResult.status ? (
                <div className="space-y-3 p-6">
                  <div className="w-16 h-16 bg-slate-50 border border-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto animate-[pulse_2s_infinite]">
                    <UserCheck className="w-8 h-8" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-slate-700">Awaiting QR Access Card</h4>
                    <p className="text-xs text-slate-400 max-w-xs mx-auto mt-1">Hover a ticket QR code over the camera feed, submit a manual code, or click simulate from the ledger.</p>
                  </div>
                </div>
              ) : validationResult.status === 'success' ? (
                <div className="space-y-6 w-full animate-fade-in">
                  {/* BIG GREEN SCREEN BACKGROUND RING */}
                  <div className="w-20 h-20 bg-emerald-50 border-4 border-emerald-500 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/10 animate-[bounce_0.5s_ease-out]">
                    <CheckCircle2 className="w-12 h-12" />
                  </div>

                  <div className="p-1 max-w-sm mx-auto">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-600 bg-emerald-100/50 px-3 py-1 rounded-full border border-emerald-200">
                      ACCESS GRANTED
                    </span>
                    <h3 className="text-2xl font-extrabold text-slate-800 tracking-tight mt-3">
                      Check-In Recorded!
                    </h3>
                    <p className="text-xs text-slate-500 mt-2">
                      {validationResult.message}
                    </p>
                  </div>

                  {/* Scanned ticket info card details */}
                  {validationResult.ticket && (
                    <div id="checkin-ticket-card" className="bg-emerald-50/30 border border-emerald-100 rounded-2xl p-4 text-xs text-left max-w-xs mx-auto space-y-2">
                      <div className="flex justify-between font-bold border-b border-emerald-100 pb-1.5 text-slate-800">
                        <span>Attendee Detail</span>
                        <span className="font-mono text-[9px] text-emerald-600 font-normal">OK # {validationResult.ticket.id.substring(4, 10).toUpperCase()}</span>
                      </div>
                      <div className="space-y-1 text-slate-600">
                        <div><strong className="text-slate-700">Name:</strong> {validationResult.ticket.purchaser_name}</div>
                        <div><strong className="text-slate-700">Email:</strong> {validationResult.ticket.purchaser_email}</div>
                        <div><strong className="text-slate-700">Tier:</strong> {validationResult.ticket.tier_name}</div>
                        <div><strong className="text-slate-700">Event:</strong> {validationResult.ticket.event_name}</div>
                      </div>
                    </div>
                  )}
                </div>
              ) : validationResult.status === 'already_scanned' ? (
                // PASS-BACK VIOLATION ALERT
                <div className="space-y-6 w-full animate-pulse-border bg-rose-50/10 h-full flex flex-col justify-center py-6">
                  <div className="w-20 h-20 bg-rose-100 border-4 border-rose-500 text-rose-600 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-rose-500/15 animate-[shake_0.4s_infinite]">
                    <AlertOctagon className="w-12 h-12" />
                  </div>

                  <div className="p-1 max-w-sm mx-auto">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-rose-600 bg-rose-100 px-3 py-1 rounded-full border border-rose-200">
                      PASS-BACK DETECTED / DOUBLE SCAN
                    </span>
                    <h3 className="text-2xl font-black text-rose-700 tracking-tight mt-3">
                      ALREADY SCANNED!
                    </h3>
                    <p className="text-xs text-rose-800 mt-2 font-medium bg-rose-50 border border-rose-100 p-2.5 rounded-xl">
                      {validationResult.message}
                    </p>
                  </div>

                  {validationResult.ticket && (
                    <div className="bg-rose-50/40 border-2 border-rose-100 rounded-2xl p-4 text-xs text-left max-w-xs mx-auto space-y-1.5">
                      <div className="flex justify-between font-bold text-rose-900 border-b border-rose-100 pb-1">
                        <span>Original Scan Audit</span>
                        <span className="font-mono text-rose-600">VIOLATION</span>
                      </div>
                      <div className="text-slate-600 space-y-1">
                        <div><strong className="text-slate-700">Attendee:</strong> {validationResult.ticket.purchaser_name}</div>
                        <div><strong className="text-slate-700">Tier Tier:</strong> {validationResult.ticket.tier_name}</div>
                        <div><strong className="text-slate-700">Original Time:</strong> {new Date(validationResult.ticket.validated_at || '').toLocaleString()}</div>
                        <div><strong className="text-slate-700">Staff Scanned:</strong> {validationResult.ticket.worker_id}</div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                // INVALID TAMPERED Token HASH
                <div className="space-y-6 w-full py-6">
                  <div className="w-20 h-20 bg-amber-50 border-4 border-amber-400 text-amber-500 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-amber-400/10">
                    <XCircle className="w-12 h-12" />
                  </div>

                  <div className="p-1 max-w-sm mx-auto">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-amber-700 bg-amber-100 px-3 py-1 rounded-full border border-amber-200">
                      INVALID TICKET SIGNATURE
                    </span>
                    <h3 className="text-xl font-bold text-slate-800 tracking-tight mt-3">
                      Tampered or Void Token
                    </h3>
                    <p className="text-xs text-slate-500 mt-2">
                      {validationResult.message}
                    </p>
                    <p className="text-[10px] mt-2 font-mono text-amber-800 bg-amber-50 rounded p-1.5 overflow-hidden text-ellipsis">
                      Scan log: Token parsing hmac validation failed. Security guard alert required.
                    </p>
                  </div>
                </div>
              )}

            </div>

            {/* Clear Screen Reset Button */}
            {validationResult.status && (
              <button
                onClick={() => setValidationResult({ status: null, message: '' })}
                className="py-3 text-center bg-slate-900 hover:bg-black text-white text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors"
              >
                Clear Screen & Scan Next
              </button>
            )}
          </div>

        </div>

      </div>
    </div>
  );
}
