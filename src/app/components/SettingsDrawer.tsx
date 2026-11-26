import React, { useState } from "react";
import type { ModelMetrics, ModelRate, MonitorPreferences, TimeRange } from "../../server/types";

interface SettingsDrawerProps {
  preferences: MonitorPreferences;
  models: ModelMetrics[];
  saving: boolean;
  onSave: (patch: Partial<MonitorPreferences>) => Promise<void>;
  onClose: () => void;
}

/**
 * Persistent settings drawer backed by `${PLUGIN_DATA}/preferences.json`.
 * Changes are persisted eagerly via `app_save_preferences`.
 */
export function SettingsDrawer({
  preferences,
  models,
  saving,
  onSave,
  onClose,
}: SettingsDrawerProps) {
  const [dailyMillions, setDailyMillions] = useState<string>(
    preferences.dailyTokenBudget ? String(preferences.dailyTokenBudget / 1_000_000) : "",
  );
  const [weeklyMillions, setWeeklyMillions] = useState<string>(
    preferences.weeklyTokenBudget ? String(preferences.weeklyTokenBudget / 1_000_000) : "",
  );
  const [editingModelId, setEditingModelId] = useState<string | null>(null);
  const [rateDraft, setRateDraft] = useState<ModelRate>({
    inputPerMillion: 1.25,
    cacheReadPerMillion: 0.31,
    outputPerMillion: 10.0,
  });

  const handleSaveBudgets = async () => {
    const parseBudget = (raw: string): number | null => {
      const trimmed = raw.trim();
      if (!trimmed) return null;
      const val = Number(trimmed);
      return Number.isFinite(val) && val > 0 ? Math.round(val * 1_000_000) : null;
    };
    await onSave({
      dailyTokenBudget: parseBudget(dailyMillions),
      weeklyTokenBudget: parseBudget(weeklyMillions),
    });
  };

  const startEditRate = (model: ModelMetrics) => {
    setEditingModelId(model.modelId);
    setRateDraft({ ...model.rate });
  };

  const commitRate = async (modelId: string) => {
    const nextRates = {
      ...preferences.customModelRates,
      [modelId]: {
        inputPerMillion: Math.max(0, Number(rateDraft.inputPerMillion) || 0),
        cacheReadPerMillion: Math.max(0, Number(rateDraft.cacheReadPerMillion) || 0),
        outputPerMillion: Math.max(0, Number(rateDraft.outputPerMillion) || 0),
      },
    };
    await onSave({ customModelRates: nextRates });
    setEditingModelId(null);
  };

  const resetRate = async (modelId: string) => {
    const nextRates = { ...preferences.customModelRates };
    delete nextRates[modelId];
    await onSave({ customModelRates: nextRates });
    setEditingModelId(null);
  };

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()} aria-label="Monitor Settings">
        <div className="drawer-header">
          <div>
            <div className="drawer-eyebrow">Preferences</div>
            <h2 className="drawer-title">Monitor Settings</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close settings">
            ✕
          </button>
        </div>

        <div className="drawer-body">
          <div className="settings-section">
            <h3>General</h3>

            <label className="setting-row">
              <div>
                <div className="setting-label">Default Time Window</div>
                <div className="setting-desc">Applied when opened from sidebar or side pane.</div>
              </div>
              <select
                className="select"
                disabled={saving}
                value={preferences.defaultRange}
                onChange={(e) => void onSave({ defaultRange: e.target.value as TimeRange })}
              >
                <option value="24h">Last 24 hours</option>
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
                <option value="all">All time</option>
              </select>
            </label>

            <label className="setting-row">
              <div>
                <div className="setting-label">Auto-Refresh Interval</div>
                <div className="setting-desc">Periodically poll incremental transcript updates.</div>
              </div>
              <select
                className="select"
                disabled={saving}
                value={preferences.autoRefreshSeconds}
                onChange={(e) =>
                  void onSave({
                    autoRefreshSeconds: Number(e.target.value) as 0 | 10 | 30,
                  })
                }
              >
                <option value={0}>Off (Manual)</option>
                <option value={10}>Every 10s</option>
                <option value={30}>Every 30s</option>
              </select>
            </label>

            <label className="setting-row">
              <div>
                <div className="setting-label">Show Estimated Cost (USD)</div>
                <div className="setting-desc">Display configurable cost estimates alongside token metrics.</div>
              </div>
              <input
                type="checkbox"
                className="toggle-checkbox"
                disabled={saving}
                checked={preferences.showEstimatedCost}
                onChange={(e) => void onSave({ showEstimatedCost: e.target.checked })}
              />
            </label>
          </div>

          <div className="settings-section">
            <h3>Token Budgets (Millions)</h3>
            <div className="budget-inputs">
              <label className="field-stack">
                <span>Daily Budget (M tokens)</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  placeholder="e.g. 50"
                  className="text-input"
                  value={dailyMillions}
                  onChange={(e) => setDailyMillions(e.target.value)}
                />
              </label>
              <label className="field-stack">
                <span>Weekly Budget (M tokens)</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  placeholder="e.g. 300"
                  className="text-input"
                  value={weeklyMillions}
                  onChange={(e) => setWeeklyMillions(e.target.value)}
                />
              </label>
            </div>
            <button
              type="button"
              className="btn primary"
              disabled={saving}
              onClick={() => void handleSaveBudgets()}
            >
              {saving ? "Saving..." : "Apply Budgets"}
            </button>
          </div>

          <div className="settings-section">
            <h3>Model Rate Overrides ($ / 1M Tokens)</h3>
            <p className="setting-desc">
              Rates are stored locally in plugin data and used only for optional cost estimation.
            </p>
            <div className="rate-list">
              {models.map((m) => {
                const isEditing = editingModelId === m.modelId;
                return (
                  <div key={m.modelId} className="rate-card">
                    <div className="rate-card-head">
                      <div>
                        <div className="rate-model-name">{m.displayName}</div>
                        <div className="mono-sub">{m.modelId}</div>
                      </div>
                      {!isEditing && (
                        <button
                          type="button"
                          className="btn ghost sm"
                          onClick={() => startEditRate(m)}
                        >
                          {m.isCustomRate ? "Edit Custom" : "Customize"}
                        </button>
                      )}
                    </div>

                    {isEditing ? (
                      <div className="rate-editor">
                        <div className="rate-grid">
                          <label className="field-stack">
                            <span>Input</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              className="text-input"
                              value={rateDraft.inputPerMillion}
                              onChange={(e) =>
                                setRateDraft((d) => ({ ...d, inputPerMillion: Number(e.target.value) }))
                              }
                            />
                          </label>
                          <label className="field-stack">
                            <span>Cache Read</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              className="text-input"
                              value={rateDraft.cacheReadPerMillion}
                              onChange={(e) =>
                                setRateDraft((d) => ({
                                  ...d,
                                  cacheReadPerMillion: Number(e.target.value),
                                }))
                              }
                            />
                          </label>
                          <label className="field-stack">
                            <span>Output</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              className="text-input"
                              value={rateDraft.outputPerMillion}
                              onChange={(e) =>
                                setRateDraft((d) => ({
                                  ...d,
                                  outputPerMillion: Number(e.target.value),
                                }))
                              }
                            />
                          </label>
                        </div>
                        <div className="rate-actions">
                          <button
                            type="button"
                            className="btn primary sm"
                            disabled={saving}
                            onClick={() => void commitRate(m.modelId)}
                          >
                            Save
                          </button>
                          {m.isCustomRate && (
                            <button
                              type="button"
                              className="btn ghost sm"
                              disabled={saving}
                              onClick={() => void resetRate(m.modelId)}
                            >
                              Reset Default
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn ghost sm"
                            onClick={() => setEditingModelId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="rate-summary mono-num">
                        In ${m.rate.inputPerMillion} • Cache ${m.rate.cacheReadPerMillion} • Out $
                        {m.rate.outputPerMillion}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
