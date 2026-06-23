import React, { useState } from 'react';
import { Event, TicketTier } from '../types';
import { Calendar, MapPin, Clock, Ticket as TicketIcon, Share2, Check } from 'lucide-react';

interface EventCardProps {
  event: Event;
  isLoggedIn: boolean;
  onPurchase: (eventId: string, tierId: string) => Promise<void>;
  onTriggerAuth: () => void;
  key?: any;
}

export default function EventCard({ event, isLoggedIn, onPurchase, onTriggerAuth }: EventCardProps) {
  const [selectedTierId, setSelectedTierId] = useState<string>(event.ticket_tiers[0]?.id || '');
  const [booking, setBooking] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const selectedTier = event.ticket_tiers.find(t => t.id === selectedTierId);

  const handleCopyLink = () => {
    const link = `${window.location.origin}?event=${event.id}`;
    navigator.clipboard.writeText(link);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCheckout = async () => {
    if (!isLoggedIn) {
      onTriggerAuth();
      return;
    }
    if (!selectedTierId) return;

    setBooking(true);
    setSuccessMsg(null);
    setErrorMsg(null);

    try {
      await onPurchase(event.id, selectedTierId);
      setSuccessMsg('Ticket purchased successfully! View your ticket QR code below.');
      // Auto dismiss success after 5 seconds
      setTimeout(() => setSuccessMsg(null), 6000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Checkout failed. Please try again.');
    } finally {
      setBooking(false);
    }
  };

  const isSoldOut = event.available_capacity <= 0;

  return (
    <div id={`event-card-${event.id}`} className="bento-card !p-0 overflow-hidden flex flex-col md:flex-row h-full">
      {/* Event Banner Image */}
      <div className="w-full md:w-2/5 h-48 md:h-auto relative overflow-hidden bg-slate-100">
        <img
          src={event.image_url}
          alt={event.name}
          className="w-full h-full object-cover transform hover:scale-105 transition-transform duration-500"
          referrerPolicy="no-referrer"
        />
        {isSoldOut && (
          <span className="absolute top-4 left-4 bg-slate-900 text-white text-[10px] font-bold px-3 py-1.5 rounded-full shadow-md uppercase tracking-wider">
            Sold Out
          </span>
        )}
      </div>

      {/* Event Details and Tiers Selector */}
      <div className="w-full md:w-3/5 p-6 flex flex-col justify-between">
        <div>
          <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-widest block mb-1">LIVE EVENT</span>
          <h3 className="text-xl font-bold text-slate-900 tracking-tight mb-2">
            {event.name}
          </h3>
          <p className="text-xs text-slate-500 line-clamp-2 mb-4">
            {event.description}
          </p>

          {/* Quick Metrics Grid */}
          <div className="grid grid-cols-2 gap-3 mb-5 border-y border-slate-100 py-3 text-xs text-slate-600 font-sans">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-indigo-500 shrink-0" />
              <span>{new Date(event.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-500 shrink-0" />
              <span>{event.time}</span>
            </div>
            <div className="flex items-center gap-2 col-span-2">
              <MapPin className="w-4 h-4 text-indigo-500 shrink-0" />
              <span className="truncate">{event.venue}</span>
            </div>
          </div>

          {/* Tier Selection Radio Buttons */}
          <div className="mb-5">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2 font-mono">
              Select Ticket Tier
            </span>
            <div className="space-y-2">
              {event.ticket_tiers.map((tier) => {
                const tierSoldOut = tier.sold >= tier.total;
                return (
                  <label
                    key={tier.id}
                    className={`flex items-center justify-between p-3 border rounded-xl cursor-pointer transition-all ${
                      tierSoldOut 
                        ? 'opacity-40 cursor-not-allowed bg-slate-50/50' 
                        : selectedTierId === tier.id 
                          ? 'border-indigo-600 bg-indigo-50/40 shadow-xs' 
                          : 'border-slate-100 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name={`tier-${event.id}`}
                        value={tier.id}
                        disabled={tierSoldOut}
                        checked={selectedTierId === tier.id}
                        onChange={() => setSelectedTierId(tier.id)}
                        className="text-indigo-600 focus:ring-indigo-500 h-4 w-4"
                      />
                      <div>
                        <span className="text-xs font-bold text-slate-900 block">
                          {tier.name}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {tier.total - tier.sold} remaining / {tier.total}
                        </span>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-slate-950 font-mono">
                      ${tier.price.toFixed(2)}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* Feedback Messages & Checkout Trigger */}
        <div className="mt-4 border-t border-slate-100 pt-4">
          {errorMsg && (
            <div className="mb-3 p-2 bg-rose-50 text-rose-700 text-xs rounded-lg border border-rose-100">
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div className="mb-3 p-2.5 bg-emerald-50 text-emerald-800 text-xs rounded-lg border border-emerald-100 font-medium">
              {successMsg}
            </div>
          )}

          <div className="flex items-center justify-between gap-4">
            <div className="text-left">
              <span className="text-[9px] uppercase text-slate-400 font-bold block font-mono">Grand Total</span>
              <span className="text-lg font-extrabold text-slate-950 font-mono">
                ${selectedTier ? selectedTier.price.toFixed(2) : '0.00'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="px-3 py-2 border border-slate-200 hover:bg-slate-50 hover:text-indigo-600 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 text-[10px] text-slate-500 font-bold uppercase tracking-wider"
                title="Copy Invitation Link"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Invite</span>
                  </>
                )}
              </button>

              <button
                onClick={handleCheckout}
                disabled={isSoldOut || booking || !selectedTierId}
                id={`btn-purchase-${event.id}`}
                className={`px-5 py-2 rounded-xl font-bold text-xs uppercase tracking-wider shadow-sm transition-all flex items-center gap-2 cursor-pointer ${
                  isSoldOut || !selectedTierId
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
                    : booking
                      ? 'bg-slate-400 text-white cursor-wait shadow-none'
                      : 'bg-indigo-600 hover:bg-slate-900 text-white hover:shadow-indigo-500/10'
                }`}
              >
                <TicketIcon className="w-4 h-4" />
                {booking ? 'Reserving...' : isSoldOut ? 'Sold Out' : isLoggedIn ? 'Instant Purchase' : 'Join / Buy'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
