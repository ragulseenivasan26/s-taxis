import React, { useState } from 'react';
import { Star, X } from 'lucide-react';
import { RATING_TAGS } from '../data/kovilpatti';
import { useTaxiStore } from '../store/useTaxiStore';
import { Booking } from '../types/taxi';
import { formatRupees } from '../utils/fare';

interface RatingModalProps {
  booking: Booking;
  onClose: () => void;
}

export const RatingModal: React.FC<RatingModalProps> = ({ booking, onClose }) => {
  const { submitRating } = useTaxiStore();
  const [rating, setRating] = useState<number>(5);
  const [hovered, setHovered] = useState<number | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>(['On Time Pickup', 'Smooth Driving']);
  const [comment, setComment] = useState('');

  const displayScore = hovered ?? rating;
  const moodLabels: Record<number, string> = {
    1: 'Poor experience',
    2: 'Needs improvement',
    3: 'Good trip',
    4: 'Great ride!',
    5: 'Superb S-TAXI experience!',
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitRating(booking.id, rating, selectedTags, comment);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <span className="badge badge-yellow">TRIP COMPLETED • {booking.id}</span>
            <h3 style={{ fontSize: 20, marginTop: 8 }}>Rate your ride</h3>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div
          style={{
            marginTop: 14,
            padding: 14,
            borderRadius: 14,
            background: 'var(--staxi-surface-muted)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: 14.5 }}>
              {booking.driver_name || 'Muthu Kumar S.'}
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--staxi-text-muted)' }}>
              {booking.vehicle_number || 'TN 69 AB 1234'} • {booking.vehicle_type.toUpperCase()}
            </div>
          </div>
          <div className="tabular font-display" style={{ fontWeight: 800, fontSize: 18 }}>
            {formatRupees(booking.paid_amount ?? booking.estimated_fare)}
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ textAlign: 'center', marginTop: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = star <= displayScore;
                return (
                  <button
                    key={star}
                    type="button"
                    onMouseEnter={() => setHovered(star)}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => setRating(star)}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      padding: 4,
                      transform: filled ? 'scale(1.08)' : 'scale(1)',
                      transition: 'transform 0.14s ease',
                    }}
                  >
                    <Star
                      size={36}
                      fill={filled ? '#F5C518' : 'none'}
                      color={filled ? '#F59E0B' : '#D1D5DB'}
                      strokeWidth={1.8}
                    />
                  </button>
                );
              })}
            </div>
            <div
              className="font-display"
              style={{
                marginTop: 8,
                fontWeight: 700,
                fontSize: 14,
                color: 'var(--staxi-text)',
              }}
            >
              {moodLabels[displayScore]}
            </div>
          </div>

          <div style={{ marginTop: 18 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>
              What stood out?
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {RATING_TAGS.map((tag) => {
                const active = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 999,
                      fontSize: 12.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: active
                        ? '1.5px solid var(--staxi-black)'
                        : '1.5px solid var(--staxi-border)',
                      background: active ? 'var(--staxi-yellow-soft)' : '#FFFFFF',
                      color: 'var(--staxi-text)',
                    }}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ marginTop: 16 }}>
            <label style={{ fontSize: 12.5, fontWeight: 700, display: 'block', marginBottom: 6 }}>
              Feedback comment (optional)
            </label>
            <textarea
              className="input"
              rows={3}
              placeholder="Share anything helpful for S-TAXI & future passengers..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
            <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={onClose}>
              Later
            </button>
            <button type="submit" className="btn btn-primary" style={{ flex: 2 }}>
              Submit Rating
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
