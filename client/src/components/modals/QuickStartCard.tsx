import React from 'react';
import { MousePointer2, StickyNote, Share2, Cloud, GitBranch, Target, LayoutTemplate } from 'lucide-react';
import { useCanvasStore } from '../../store/canvasStore';
import type { TemplateId } from '../../utils/templates';

interface QuickStartCardProps {
  onSelectTemplate?: (id: TemplateId) => void;
}

export const QuickStartCard: React.FC<QuickStartCardProps> = ({ onSelectTemplate }) => {
  const hasObjects = useCanvasStore((state) => state.hasObjects);
  const setIsTemplatesModalOpen = useCanvasStore((state) => state.setIsTemplatesModalOpen);
  const isEditLocked = useCanvasStore((state) => state.isEditLocked);
  const isTimerLocked = useCanvasStore((state) => state.isTimerLocked);
  const setIsMeetingLimitModalOpen = useCanvasStore((state) => state.setIsMeetingLimitModalOpen);

  if (hasObjects) return null;

  const handleTemplateClick = (id: TemplateId) => {
    if (isEditLocked) {
      if (isTimerLocked) setIsMeetingLimitModalOpen(true);
      return;
    }
    onSelectTemplate?.(id);
  };

  return (
    <div className="quick-start-card glass-panel">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginBottom: '6px' }}>
        <img
          src="/collabspace-icon.png"
          alt="CollabSpace"
          className="quick-start-logo-img"
        />
        <h2 className="quick-start-title" style={{ marginBottom: 0 }}>Welcome to CollabSpace</h2>
      </div>
      <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
        Your infinite collaborative canvas. Zero login required.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', textAlign: 'left', background: 'var(--bg-hover)', padding: '14px 18px', borderRadius: '10px', border: '1px solid var(--border-subtle)' }}>
        <div className="quick-start-step">
          <MousePointer2 size={15} style={{ color: 'var(--accent-light)', flexShrink: 0 }} />
          <span><strong>1. Click a shape</strong> or tool on the top dock above</span>
        </div>
        <div className="quick-start-step">
          <StickyNote size={15} style={{ color: '#fef08a', flexShrink: 0 }} />
          <span><strong>2. Double-click</strong> or press <kbd style={{ padding: '1px 5px', borderRadius: '4px', background: 'var(--bg-surface-solid)', fontSize: '11px' }}>S</kbd> to add sticky notes</span>
        </div>
        <div className="quick-start-step">
          <Share2 size={15} style={{ color: '#10b981', flexShrink: 0 }} />
          <span><strong>3. Copy link</strong> from top bar to invite anyone in real time</span>
        </div>
      </div>

      {/* 1-Click Starter Templates */}
      {onSelectTemplate && (
        <div className="quick-start-templates">
          <div className="quick-start-templates-header">
            <span>Or start fast with a template:</span>
            <button
              type="button"
              className="quick-start-browse-btn"
              onClick={() =>
                isEditLocked
                  ? isTimerLocked && setIsMeetingLimitModalOpen(true)
                  : setIsTemplatesModalOpen(true)
              }
            >
              <LayoutTemplate size={12} />
              <span>Preview All</span>
            </button>
          </div>
          <div className="quick-start-template-pills">
            <button
              type="button"
              className="quick-start-tpl-btn"
              onClick={() => handleTemplateClick('cloud-architecture')}
            >
              <Cloud size={13} style={{ color: '#6366f1' }} />
              <span>Cloud Architecture</span>
            </button>
            <button
              type="button"
              className="quick-start-tpl-btn"
              onClick={() => handleTemplateClick('decision-flowchart')}
            >
              <GitBranch size={13} style={{ color: '#f59e0b' }} />
              <span>Decision Flowchart</span>
            </button>
            <button
              type="button"
              className="quick-start-tpl-btn"
              onClick={() => handleTemplateClick('sprint-retrospective')}
            >
              <Target size={13} style={{ color: '#10b981' }} />
              <span>Sprint Retro</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
