import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { Ticket } from '../types';
import { Printer, Check, Clipboard, Calendar, Clock, MapPin, User, Mail, Tag } from 'lucide-react';

interface TicketItemProps {
  ticket: Ticket;
  key?: any;
}

export default function TicketItem({ ticket }: TicketItemProps) {
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // Generate QR Code data URL using 'qrcode' Node/browser package
    QRCode.toDataURL(ticket.qr_code_token, {
      width: 280,
      margin: 1.5,
      color: {
        dark: '#1e293b', // Deep slate slate-800
        light: '#ffffff'
      }
    })
      .then((url) => {
        setQrCodeDataUrl(url);
      })
      .catch((err) => {
        console.error('Failed to render QR Code', err);
      });
  }, [ticket.qr_code_token]);

  const copyTokenToClipboard = () => {
    navigator.clipboard.writeText(ticket.qr_code_token);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    // Open print window specifically for this single ticket
    const printContent = document.getElementById(`ticket-card-${ticket.id}`);
    if (!printContent) return;
    
    const originalContent = document.body.innerHTML;
    const printWindow = window.open('', '_blank', 'width=800,height=900');
    
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head>
            <title>Ticket - ${ticket.event_name}</title>
            <script src="https://cdn.tailwindcss.com"></script>
            <style>
              body { font-family: system-ui, -apple-system, sans-serif; background-color: #f8fafc; padding: 2rem; }
              @media print {
                body { background: white; padding: 0; }
                .no-print { display: none !important; }
                .ticket-border { border: 2px dashed #cbd5e1 !important; border-radius: 12px; }
              }
            </style>
          </head>
          <body>
            <div class="max-w-md mx-auto bg-white border-2 border-dashed border-slate-300 rounded-3xl p-6 shadow-sm ticket-border">
              <!-- Ticket content copy -->
              ${printContent.innerHTML}
            </div>
            <div class="no-print text-center mt-6">
              <button onclick="window.print()" class="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 px-6 rounded-xl shadow-md transition-all">
                Print / Save of PDF
              </button>
            </div>
          </body>
        </html>
      `);
      printWindow.document.close();
    }
  };

  return (
    <div className="bento-card !p-0 overflow-hidden relative">
      {/* Visual rip-punches for retro concert ticket aesthetic */}
      <div className="absolute left-[-10px] top-1/2 -translate-y-1/2 w-5 h-10 bg-slate-100 border-r border-slate-200 rounded-r-full hidden md:block"></div>
      <div className="absolute right-[-10px] top-1/2 -translate-y-1/2 w-5 h-10 bg-slate-100 border-l border-slate-200 rounded-l-full hidden md:block"></div>

      {/* Printable Core ID Card Frame */}
      <div id={`ticket-card-${ticket.id}`} className="flex flex-col">
        {/* Combined Details & QR Code layout - Dual Bento columns */}
        <div className="flex flex-col md:flex-row items-stretch">
          
          {/* LEFT PANEL: Passport metadata */}
          <div className="w-full md:w-2/3 p-5 md:p-6 bg-white border-b md:border-b-0 md:border-r border-dashed border-slate-200 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${ticket.is_validated ? 'bg-slate-100 text-slate-500' : 'bg-emerald-100 text-emerald-800'}`}>
                  {ticket.is_validated ? 'Validated' : 'Active Pass'}
                </span>
                <span className="text-[10px] font-mono text-slate-400">
                  TID: {ticket.id.substring(4, 12).toUpperCase()}
                </span>
              </div>
              <h4 className="text-base font-extrabold text-slate-900 tracking-tight leading-snug">
                {ticket.event_name}
              </h4>
            </div>

            {/* Fields Grid */}
            <div className="grid grid-cols-2 gap-3.5 text-xs text-slate-600 font-sans">
              <div>
                <span className="text-[9px] uppercase text-slate-400 font-bold block font-mono">Date • Time</span>
                <span className="font-semibold text-slate-800">{new Date(ticket.event_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} • {ticket.event_time}</span>
              </div>

              <div>
                <span className="text-[9px] uppercase text-slate-400 font-bold block font-mono">Tier & Rank</span>
                <span className="font-bold text-slate-950 block truncate">{ticket.tier_name}</span>
              </div>

              <div className="col-span-2">
                <span className="text-[9px] uppercase text-slate-400 font-bold block font-mono">Venue Location</span>
                <span className="font-semibold text-slate-800 truncate block">{ticket.event_venue}</span>
              </div>

              <div className="col-span-2 border-t border-slate-100 pt-2">
                <span className="text-[9px] uppercase text-slate-400 font-bold block font-mono">Attendee Profile</span>
                <span className="font-semibold text-slate-800">{ticket.purchaser_name}</span>
              </div>
            </div>

            {ticket.is_validated && (
              <div className="p-2 bg-emerald-50/50 border border-emerald-100/50 rounded-xl space-y-0.5 text-[11px]">
                <span className="text-[8px] uppercase text-emerald-600 block font-bold font-mono">Check-In Logged</span>
                <span className="block font-medium text-slate-800">
                  Time: {new Date(ticket.validated_at!).toLocaleTimeString()}
                </span>
              </div>
            )}
          </div>

          {/* RIGHT PANEL: High contrast QR container */}
          <div className="w-full md:w-1/3 bg-indigo-50/50 flex flex-col items-center justify-center p-5 min-h-[160px] shrink-0">
            <div className="w-36 h-36 bg-white p-2 rounded-xl shadow-xs border border-indigo-100/50 flex items-center justify-center">
              {qrCodeDataUrl ? (
                <img
                  src={qrCodeDataUrl}
                  alt="Ticket QR Code"
                  className="w-full h-full object-contain"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-full h-full bg-slate-100 rounded-lg flex items-center justify-center text-[10px] text-slate-400 font-mono">
                  Loading QR...
                </div>
              )}
            </div>
            <span className="text-[9px] font-mono text-indigo-400 tracking-wider mt-2.5">SCAN AT GATEWAY</span>
          </div>

        </div>
      </div>

      {/* Interactive Controls Bar for downloading/saving */}
      <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
        {/* Display hashed QR Token details with a copy button */}
        <div className="flex items-center gap-1.5 max-w-full overflow-hidden">
          <input
            type="text"
            readOnly
            value={ticket.qr_code_token}
            className="text-[9px] font-mono bg-white border border-slate-200 rounded-md px-2 py-1 text-slate-500 select-all truncate w-32"
          />
          <button
            onClick={copyTokenToClipboard}
            className="p-1 border border-slate-250 hover:bg-white bg-slate-100 rounded-md text-slate-400 hover:text-slate-600 transition-colors shrink-0 cursor-pointer"
            title="Copy QR Data Token"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Clipboard className="w-3 h-3" />}
          </button>
        </div>

        {/* Trigger Print / PDF Action */}
        <button
          onClick={handlePrint}
          className="px-3.5 py-1 bg-white border border-slate-250 hover:border-slate-300 rounded-xl text-[11px] font-bold text-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
        >
          <Printer className="w-3 h-3 text-indigo-650" />
          Print Pass
        </button>
      </div>
    </div>

  );
}
