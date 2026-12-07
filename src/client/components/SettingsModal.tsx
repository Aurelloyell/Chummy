import React, { useEffect, useState } from 'react';
import { AppSettings } from '../../shared/types';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  onClose: () => void;
  onSave: (patch: Partial<AppSettings>) => Promise<void>;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  onClose,
  onSave
}) => {
  const [autoDetectEnabled, setAutoDetectEnabled] = useState(settings.autoDetectEnabled);
  const [pollIntervalSeconds, setPollIntervalSeconds] = useState(settings.pollIntervalSeconds);
  const [autoSelectOnLive, setAutoSelectOnLive] = useState(settings.autoSelectOnLive);
  const [autoDeselectOnOffline, setAutoDeselectOnOffline] = useState(settings.autoDeselectOnOffline);
  const [maxBufferMessages, setMaxBufferMessages] = useState(settings.maxBufferMessages);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAutoDetectEnabled(settings.autoDetectEnabled);
    setPollIntervalSeconds(settings.pollIntervalSeconds);
    setAutoSelectOnLive(settings.autoSelectOnLive);
    setAutoDeselectOnOffline(settings.autoDeselectOnOffline);
    setMaxBufferMessages(settings.maxBufferMessages);
  }, [open, settings]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        autoDetectEnabled,
        pollIntervalSeconds,
        autoSelectOnLive,
        autoDeselectOnOffline,
        maxBufferMessages
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form className="modal-panel" onSubmit={handleSave}>
        <div className="modal-header">
          <h2 id="settings-modal-title">Auto-Detect &amp; Chat Settings</h2>
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </div>

        <label className="setting-row">
          <div>
            <div>Auto-detect live channels</div>
            <div className="setting-desc">
              Periodically check enabled YouTube and Twitch channels for live broadcasts.
            </div>
          </div>
          <input
            type="checkbox"
            checked={autoDetectEnabled}
            onChange={(e) => setAutoDetectEnabled(e.target.checked)}
          />
        </label>

        <label className="setting-row">
          <div>
            <div>Auto-select channel when it goes live</div>
            <div className="setting-desc">
              Automatically include a channel in combined chat and OBS overlay on live start.
            </div>
          </div>
          <input
            type="checkbox"
            checked={autoSelectOnLive}
            onChange={(e) => setAutoSelectOnLive(e.target.checked)}
          />
        </label>

        <label className="setting-row">
          <div>
            <div>Auto-deselect when stream goes offline</div>
            <div className="setting-desc">
              Keep disabled to preserve manual selection of offline channels.
            </div>
          </div>
          <input
            type="checkbox"
            checked={autoDeselectOnOffline}
            onChange={(e) => setAutoDeselectOnOffline(e.target.checked)}
          />
        </label>

        <label className="setting-row">
          <div>
            <div>Live check interval (seconds)</div>
            <div className="setting-desc">10 to 300 seconds between automatic scans.</div>
          </div>
          <input
            className="input"
            style={{ width: '90px' }}
            type="number"
            min={10}
            max={300}
            value={pollIntervalSeconds}
            onChange={(e) => setPollIntervalSeconds(Number(e.target.value) || 20)}
          />
        </label>

        <label className="setting-row" style={{ borderBottom: 0 }}>
          <div>
            <div>Chat message buffer</div>
            <div className="setting-desc">50 to 1000 recent messages kept in memory.</div>
          </div>
          <input
            className="input"
            style={{ width: '90px' }}
            type="number"
            min={50}
            max={1000}
            value={maxBufferMessages}
            onChange={(e) => setMaxBufferMessages(Number(e.target.value) || 300)}
          />
        </label>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
};
