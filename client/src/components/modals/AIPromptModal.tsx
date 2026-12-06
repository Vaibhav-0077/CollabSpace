import React, { useState } from 'react';
import { Sparkles, X, ArrowRight, Wand2, AlertCircle, Loader2 } from 'lucide-react';
import { useCanvasStore } from '../../store/canvasStore';

interface AIPromptModalProps {
  onGenerateDiagram: (prompt: string) => Promise<void> | void;
}

const PRESET_EXAMPLES = [
  'Full-stack architecture with React frontend, Node.js Express API, Redis cache, and MongoDB',
  'Python FastAPI ML pipeline with Kafka queue, PyTorch inference, and PostgreSQL',
  'User onboarding decision flowchart with email verification, 2FA check, and error retry',
  'Microservices system behind NGINX and Cloudflare with Docker and Kubernetes',
];

export const AIPromptModal: React.FC<AIPromptModalProps> = ({ onGenerateDiagram }) => {
  const { isAIModalOpen, setIsAIModalOpen } = useCanvasStore();
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isAIModalOpen) return null;

  const handleClose = () => {
    if (isGenerating) return;
    setError(null);
    setIsAIModalOpen(false);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed || isGenerating) return;

    setError(null);
    setIsGenerating(true);
    try {
      await onGenerateDiagram(trimmed);
      setIsAIModalOpen(false);
      setPrompt('');
    } catch (err: any) {
      setError(err?.message || 'Failed to generate diagram. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={handleClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ padding: '6px', borderRadius: '8px', background: 'rgba(192, 132, 252, 0.15)', color: '#c084fc' }}>
              <Sparkles size={18} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h3 style={{ fontSize: '16px', fontWeight: 700 }}>AI Diagram Generator</h3>
                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    padding: '2px 7px',
                    borderRadius: '9999px',
                    background: 'rgba(99, 102, 241, 0.16)',
                    color: '#a5b4fc',
                  }}
                >
                  Gemini AI
                </span>
              </div>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                Generate architectures, tech stacks &amp; flowcharts from any prompt
              </p>
            </div>
          </div>
          <button
            type="button"
            className="dock-tool-btn"
            style={{ width: '28px', height: '28px' }}
            onClick={handleClose}
            disabled={isGenerating}
          >
            <X size={16} />
          </button>
        </div>

        {/* Prompt Input Form */}
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '12px' }}>
            <textarea
              rows={3}
              value={prompt}
              disabled={isGenerating}
              onChange={(e) => {
                setPrompt(e.target.value);
                if (error) setError(null);
              }}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault();
                  void handleSubmit();
                }
              }}
              placeholder="Describe your diagram (e.g. 'React + Node.js + MongoDB auth system with Redis caching')..."
              style={{
                width: '100%',
                padding: '12px',
                borderRadius: '8px',
                background: 'var(--bg-canvas)',
                border: '1px solid var(--border-medium)',
                fontSize: '13px',
                color: 'var(--text-primary)',
                resize: 'none',
              }}
              autoFocus
            />
          </div>

          {error && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 10px',
                marginBottom: '12px',
                borderRadius: '8px',
                background: 'rgba(239, 68, 68, 0.14)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                color: '#f87171',
                fontSize: '12px',
              }}
            >
              <AlertCircle size={14} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          {/* Quick Preset Pills */}
          <div style={{ marginBottom: '18px' }}>
            <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
              Suggested Examples:
            </span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {PRESET_EXAMPLES.map((ex, i) => (
                <button
                  key={i}
                  type="button"
                  disabled={isGenerating}
                  onClick={() => {
                    setPrompt(ex);
                    setError(null);
                  }}
                  style={{
                    padding: '6px 10px',
                    borderRadius: '6px',
                    background: 'var(--bg-hover)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: '12px',
                    textAlign: 'left',
                    color: 'var(--text-secondary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ex}</span>
                  <ArrowRight size={12} style={{ opacity: 0.5, flexShrink: 0, marginLeft: '6px' }} />
                </button>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button
              type="button"
              className="dock-tool-btn"
              style={{ width: 'auto', padding: '8px 14px', borderRadius: '8px', fontSize: '13px' }}
              onClick={handleClose}
              disabled={isGenerating}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isGenerating || !prompt.trim()}
              style={{
                padding: '8px 18px',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)',
                color: '#fff',
                fontWeight: 600,
                fontSize: '13px',
                gap: '6px',
                boxShadow: '0 4px 14px var(--accent-glow)',
                opacity: isGenerating || !prompt.trim() ? 0.6 : 1,
              }}
            >
              {isGenerating ? <Loader2 size={15} className="spin" /> : <Wand2 size={15} />}
              <span>{isGenerating ? 'Generating with Gemini...' : 'Generate Diagram'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
