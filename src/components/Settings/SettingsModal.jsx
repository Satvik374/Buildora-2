import { useState, useEffect } from 'react';
import { X, Key, Globe, Cpu, Save, Check, Zap, Loader2, AlertCircle, CheckCircle } from 'lucide-react';
import { getSettings, saveSettings, testConnection } from '../../utils/api';
import './Settings.css';

const PRESETS = [
  {
    name: 'Custom Configuration',
    baseUrl: '',
    apiKey: '',
    modelId: ''
  },
  {
    name: 'Evomap',
    baseUrl: 'https://api.evomap.ai/v1',
    apiKey: '',
    modelId: 'evomap-deepseek-v4-flash'
  }
];

export default function SettingsModal({ onClose }) {
  const [selectedPreset, setSelectedPreset] = useState('Custom Configuration');
  const [baseUrl, setBaseUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [modelId, setModelId] = useState('');
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null); // { success, message/error }
  const [hasStoredApiKey, setHasStoredApiKey] = useState(false);
  const [codingBoost, setCodingBoost] = useState(true);
  const [codingBoostLevel, setCodingBoostLevel] = useState('balanced');

  useEffect(() => {
    getSettings().then(data => {
      setBaseUrl(data.baseUrl || '');
      setApiKey('');
      setModelId(data.modelId || '');
      setHasStoredApiKey(Boolean(data.apiKey));
      setCodingBoost(data.codingBoost?.enabled !== false);
      setCodingBoostLevel(data.codingBoost?.level || 'balanced');
      
      // Determine if active settings match a preset
      const matched = PRESETS.find(p => p.name !== 'Custom Configuration' && p.baseUrl === data.baseUrl && p.modelId === data.modelId);
      if (matched) {
        setSelectedPreset(matched.name);
      }
      
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    const settings = { baseUrl, modelId, codingBoost, codingBoostLevel };
    if (apiKey) settings.apiKey = apiKey;
    await saveSettings(settings);
    setSaved(true);
    setTimeout(() => { setSaved(false); onClose(); }, 1200);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const settings = { baseUrl, modelId };
      if (apiKey) settings.apiKey = apiKey;
      const result = await testConnection(settings);
      setTestResult(result);
    } catch {
      setTestResult({ success: false, error: 'Failed to reach server' });
    }
    setTesting(false);
  };

  const handlePresetChange = (name) => {
    setSelectedPreset(name);
    const preset = PRESETS.find(p => p.name === name);
    if (preset && name !== 'Custom Configuration') {
      setBaseUrl(preset.baseUrl);
      setApiKey(preset.apiKey);
      setModelId(preset.modelId);
    }
    setTestResult(null);
  };

  const canTest = baseUrl && modelId && (apiKey || hasStoredApiKey);

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal glass-strong animate-fade-in">
        <div className="modal-header">
          <h2 className="modal-title">
            <Cpu size={20} />
            AI Configuration
          </h2>
          <button className="modal-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {loading ? (
            <div className="modal-loading">Loading settings...</div>
          ) : (
            <>
              {/* Preset Selector */}
              <div className="settings-field">
                <label className="settings-label">
                  <Cpu size={14} />
                  Choose Preset Provider
                </label>
                <select
                  className="input select-preset"
                  value={selectedPreset}
                  onChange={(e) => handlePresetChange(e.target.value)}
                >
                  {PRESETS.map(p => (
                    <option key={p.name} value={p.name}>{p.name}</option>
                  ))}
                </select>
              </div>

              <div className="settings-field">
                <label className="settings-label">
                  <Globe size={14} />
                  Base URL
                </label>
                <input
                  type="url"
                  className="input"
                  placeholder="https://api.example.com/v1"
                  value={baseUrl}
                  onChange={(e) => {
                    setBaseUrl(e.target.value);
                    setSelectedPreset('Custom Configuration');
                    setTestResult(null);
                  }}
                />
                <span className="settings-hint">The API endpoint for chat completions</span>
              </div>

              <div className="settings-field">
                <label className="settings-label">
                  <Key size={14} />
                  API Key
                </label>
                <input
                  type="password"
                  className="input"
                  placeholder={hasStoredApiKey ? 'Saved key will be kept' : 'sk-...'}
                  value={apiKey}
                  onChange={(e) => {
                    setApiKey(e.target.value);
                    setSelectedPreset('Custom Configuration');
                    setTestResult(null);
                  }}
                />
                <span className="settings-hint">Your API authentication key</span>
              </div>

              <div className="settings-field">
                <label className="settings-label">
                  <Cpu size={14} />
                  Model ID
                </label>
                <input
                  type="text"
                  className="input"
                  placeholder="gpt-4, claude-3-opus, etc."
                  value={modelId}
                  onChange={(e) => {
                    setModelId(e.target.value);
                    setSelectedPreset('Custom Configuration');
                    setTestResult(null);
                  }}
                />
                <span className="settings-hint">The model to use for AI generation</span>
              </div>

              <div className="settings-boost-panel">
                <label className="settings-boost-toggle">
                  <input
                    type="checkbox"
                    checked={codingBoost}
                    onChange={(e) => setCodingBoost(e.target.checked)}
                  />
                  <span className="settings-boost-switch" />
                  <span>
                    <strong>Auto-improve weak coding models</strong>
                    <small>Injects premium coding workflow, repo context, self-review, and verification rules.</small>
                  </span>
                </label>

                <div className="settings-field">
                  <label className="settings-label">
                    <Zap size={14} />
                    Booster Strength
                  </label>
                  <select
                    className="input select-preset"
                    value={codingBoostLevel}
                    onChange={(e) => setCodingBoostLevel(e.target.value)}
                    disabled={!codingBoost}
                  >
                    <option value="balanced">Balanced</option>
                    <option value="strict">Strict</option>
                    <option value="ultra">Ultra</option>
                  </select>
                  <span className="settings-hint">Strict mode pushes weaker models to inspect files and run checks before final answers.</span>
                </div>
              </div>

              {/* Test Result */}
              {testResult && (
                <div className={`settings-test-result ${testResult.success ? 'success' : 'error'}`}>
                  {testResult.success ? (
                    <>
                      <CheckCircle size={16} />
                      <div>
                        <strong>Connection successful!</strong>
                        <span>{testResult.message}</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <AlertCircle size={16} />
                      <div>
                        <strong>Connection failed</strong>
                        <span>{testResult.error}</span>
                      </div>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn" onClick={onClose}>Cancel</button>
          <button
            className={`btn btn-test ${testing ? 'testing' : ''}`}
            onClick={handleTest}
            disabled={testing || !canTest}
          >
            {testing ? (
              <><Loader2 size={16} className="chat-spinner" /> Testing...</>
            ) : (
              <><Zap size={16} /> Test Connection</>
            )}
          </button>
          <button className={`btn btn-primary ${saved ? 'btn-success' : ''}`} onClick={handleSave}>
            {saved ? <><Check size={16} /> Saved!</> : <><Save size={16} /> Save</>}
          </button>
        </div>
      </div>
    </div>
  );
}
