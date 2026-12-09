import React, { useEffect, useState } from 'react';
import { AlertCircle, FileJson, Layers, Replace, X } from 'lucide-react';
import { useCanvasStore } from '../../store/canvasStore';

interface ImportJSONModalProps {
  onConfirmImport: (objects: Record<string, any>[], mode: 'replace' | 'merge') => Promise<number>;
}

export const ImportJSONModal: React.FC<ImportJSONModalProps> = ({ onConfirmImport }) => {
  const pendingJsonImport = useCanvasStore((state) => state.pendingJsonImport);
  const setPendingJsonImport = useCanvasStore((state) => state.setPendingJsonImport);
  const [isApplying, setIsApplying] = useState(false);

  useEffect(() => {
    if (!pendingJsonImport) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isApplying) {
        setPendingJsonImport(null);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [pendingJsonImport, isApplying, setPendingJsonImport]);

  if (!pendingJsonImport) return null;

  const handleImport = async (mode: 'replace' | 'merge') => {
    if (!pendingJsonImport.objects || isApplying) return;
    setIsApplying(true);
    try {
      await onConfirmImport(pendingJsonImport.objects, mode);
      setPendingJsonImport(null);
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <div
      className="modal-overlay"
      onClick={() => {
        if (!isApplying) setPendingJsonImport(null);
      }}
    >
      <div
        className="modal-content"
        style={{ maxWidth: '460px' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                padding: '7px',
                borderRadius: '8px',
                background: pendingJsonImport.error
                  ? 'rgba(239, 68, 68, 0.14)'
                  : 'var(--bg-active)',
                color: pendingJsonImport.error ? '#ef4444' : 'var(--accent-light)',
              }}
            >
              {pendingJsonImport.error ? <AlertCircle size={18} /> : <FileJson size={18} />}
            </div>
            <div>
              <h3 style={{ fontSize: '16px', fontWeight: 700 }}>
                {pendingJsonImport.error ? 'Cannot Open File' : 'Open Saved Project JSON'}
              </h3>
              <p
                style={{
                  fontSize: '12px',
                  color: 'var(--text-muted)',
                  wordBreak: 'break-all',
                }}
              >
                {pendingJsonImport.fileName}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="dock-tool-btn"
            style={{ width: '28px', height: '28px' }}
            disabled={isApplying}
            onClick={() => setPendingJsonImport(null)}
          >
            <X size={16} />
          </button>
        </div>

        {pendingJsonImport.error ? (
          <>
            <div
              style={{
                padding: '12px 14px',
                borderRadius: '8px',
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.28)',
                color: '#ef4444',
                fontSize: '13px',
                marginBottom: '18px',
              }}
            >
              {pendingJsonImport.error}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="dock-tool-btn"
                style={{ width: 'auto', padding: '8px 16px', borderRadius: '8px', fontSize: '13px' }}
                onClick={() => setPendingJsonImport(null)}
              >
                Close
              </button>
            </div>
          </>
        ) : (
          <>
            <div
              style={{
                padding: '12px 14px',
                borderRadius: '8px',
                background: 'var(--bg-hover)',
                border: '1px solid var(--border-subtle)',
                fontSize: '13px',
                color: 'var(--text-secondary)',
                marginBottom: '18px',
                lineHeight: 1.5,
              }}
            >
              Found <strong>{pendingJsonImport.objects?.length || 0}</strong> elements in this file.
              This board already has objects on it—choose whether to add them to your current
              board or replace it:
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <button
                type="button"
                disabled={isApplying}
                onClick={() => void handleImport('merge')}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: '9px',
                  background: 'var(--bg-surface-solid)',
                  border: '1px solid var(--border-medium)',
                  color: 'var(--text-primary)',
                  fontSize: '13px',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  cursor: isApplying ? 'not-allowed' : 'pointer',
                }}
              >
                <Layers size={15} style={{ color: 'var(--accent-light)' }} />
                <span>Add to Current Board</span>
              </button>

              <button
                type="button"
                disabled={isApplying}
                onClick={() => void handleImport('replace')}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: '9px',
                  background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
                  border: 'none',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 14px var(--accent-glow)',
                  cursor: isApplying ? 'not-allowed' : 'pointer',
                }}
              >
                <Replace size={15} />
                <span>Replace Current Board</span>
              </button>

              <button
                type="button"
                disabled={isApplying}
                className="dock-tool-btn"
                style={{
                  width: '100%',
                  padding: '8px 14px',
                  borderRadius: '9px',
                  fontSize: '13px',
                  marginTop: '2px',
                }}
                onClick={() => setPendingJsonImport(null)}
              >
                Cancel
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
