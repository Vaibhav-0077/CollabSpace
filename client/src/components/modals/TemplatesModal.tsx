import React, { useEffect } from 'react';
import { X, LayoutTemplate, ArrowRight, Cloud, GitBranch, Target } from 'lucide-react';
import { useCanvasStore } from '../../store/canvasStore';
import { TEMPLATE_LIST, type TemplateId } from '../../utils/templates';

interface TemplatesModalProps {
  onSelectTemplate: (templateId: TemplateId) => void;
}

const TemplateSchematicPreview: React.FC<{ id: TemplateId }> = ({ id }) => {
  if (id === 'cloud-architecture') {
    return (
      <svg viewBox="0 0 220 96" className="template-preview-svg" aria-hidden="true">
        {/* Horizontal connector path */}
        <line x1="36" y1="48" x2="184" y2="48" stroke="#818cf8" strokeWidth="2" strokeDasharray="3 2" />
        {/* 5 Architecture Nodes */}
        <rect x="8" y="34" width="32" height="28" rx="5" fill="#e0e7ff" stroke="#6366f1" strokeWidth="1.6" />
        <rect x="51" y="34" width="32" height="28" rx="5" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.6" />
        <rect x="94" y="34" width="32" height="28" rx="5" fill="#fed7aa" stroke="#f59e0b" strokeWidth="1.6" />
        <rect x="137" y="34" width="32" height="28" rx="5" fill="#e9d5ff" stroke="#8b5cf6" strokeWidth="1.6" />
        <rect x="180" y="34" width="32" height="28" rx="5" fill="#bbf7d0" stroke="#10b981" strokeWidth="1.6" />
        {/* Mini labels */}
        <line x1="14" y1="45" x2="34" y2="45" stroke="#4f46e5" strokeWidth="2" strokeLinecap="round" />
        <line x1="14" y1="51" x2="28" y2="51" stroke="#6366f1" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="57" y1="45" x2="77" y2="45" stroke="#0369a1" strokeWidth="2" strokeLinecap="round" />
        <line x1="100" y1="45" x2="120" y2="45" stroke="#b45309" strokeWidth="2" strokeLinecap="round" />
        <line x1="143" y1="45" x2="163" y2="45" stroke="#6d28d9" strokeWidth="2" strokeLinecap="round" />
        <line x1="186" y1="45" x2="206" y2="45" stroke="#047857" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (id === 'decision-flowchart') {
    return (
      <svg viewBox="0 0 220 96" className="template-preview-svg" aria-hidden="true">
        {/* Start pill */}
        <rect x="86" y="6" width="48" height="16" rx="8" fill="#bbf7d0" stroke="#10b981" strokeWidth="1.5" />
        <line x1="110" y1="22" x2="110" y2="30" stroke="#64748b" strokeWidth="1.5" />
        {/* Condition Diamond */}
        <polygon points="110,30 138,46 110,62 82,46" fill="#fed7aa" stroke="#f59e0b" strokeWidth="1.6" />
        {/* Yes / No Branches */}
        <path d="M82 46 Q50 46 46 60" fill="none" stroke="#10b981" strokeWidth="1.5" />
        <path d="M138 46 Q170 46 174 60" fill="none" stroke="#ec4899" strokeWidth="1.5" />
        <rect x="20" y="58" width="52" height="18" rx="4" fill="#dcfce7" stroke="#10b981" strokeWidth="1.5" />
        <rect x="148" y="58" width="52" height="18" rx="4" fill="#fbcfe8" stroke="#ec4899" strokeWidth="1.5" />
        {/* Converge to End */}
        <path d="M46 76 Q54 88 86 86" fill="none" stroke="#10b981" strokeWidth="1.5" />
        <path d="M174 76 Q166 88 134 86" fill="none" stroke="#ec4899" strokeWidth="1.5" />
        <rect x="86" y="76" width="48" height="15" rx="7.5" fill="#e0e7ff" stroke="#6366f1" strokeWidth="1.5" />
      </svg>
    );
  }

  // Agile Sprint Retrospective
  return (
    <svg viewBox="0 0 220 96" className="template-preview-svg" aria-hidden="true">
      {/* Column 1 */}
      <rect x="12" y="10" width="60" height="76" rx="6" fill="rgba(16, 185, 129, 0.1)" stroke="#10b981" strokeWidth="1.2" strokeDasharray="3 2" />
      <rect x="18" y="16" width="48" height="11" rx="4" fill="#bbf7d0" />
      <rect x="19" y="33" width="46" height="20" rx="3" fill="#bbf7d0" />
      <rect x="19" y="58" width="46" height="20" rx="3" fill="#fef08a" />

      {/* Column 2 */}
      <rect x="80" y="10" width="60" height="76" rx="6" fill="rgba(239, 68, 68, 0.1)" stroke="#ef4444" strokeWidth="1.2" strokeDasharray="3 2" />
      <rect x="86" y="16" width="48" height="11" rx="4" fill="#fbcfe8" />
      <rect x="87" y="33" width="46" height="20" rx="3" fill="#fbcfe8" />
      <rect x="87" y="58" width="46" height="20" rx="3" fill="#fed7aa" />

      {/* Column 3 */}
      <rect x="148" y="10" width="60" height="76" rx="6" fill="rgba(99, 102, 241, 0.1)" stroke="#6366f1" strokeWidth="1.2" strokeDasharray="3 2" />
      <rect x="154" y="16" width="48" height="11" rx="4" fill="#bae6fd" />
      <rect x="155" y="33" width="46" height="20" rx="3" fill="#bae6fd" />
      <rect x="155" y="58" width="46" height="20" rx="3" fill="#e9d5ff" />
    </svg>
  );
};

const getCategoryIcon = (id: TemplateId) => {
  switch (id) {
    case 'cloud-architecture':
      return <Cloud size={15} />;
    case 'decision-flowchart':
      return <GitBranch size={15} />;
    case 'sprint-retrospective':
      return <Target size={15} />;
  }
};

export const TemplatesModal: React.FC<TemplatesModalProps> = ({ onSelectTemplate }) => {
  const { isTemplatesModalOpen, setIsTemplatesModalOpen } = useCanvasStore();

  useEffect(() => {
    if (!isTemplatesModalOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsTemplatesModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isTemplatesModalOpen, setIsTemplatesModalOpen]);

  if (!isTemplatesModalOpen) return null;

  const handleChoose = (id: TemplateId) => {
    onSelectTemplate(id);
    setIsTemplatesModalOpen(false);
  };

  return (
    <div className="modal-overlay" onClick={() => setIsTemplatesModalOpen(false)}>
      <div
        className="modal-content templates-modal-content"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                padding: '8px',
                borderRadius: '10px',
                background: 'rgba(99, 102, 241, 0.14)',
                color: '#818cf8',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <LayoutTemplate size={19} />
            </div>
            <div>
              <h3 style={{ fontSize: '17px', fontWeight: 700, letterSpacing: '-0.2px' }}>
                Pre-built Template Library
              </h3>
              <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                1-click architecture, flowchart, and team retrospective starters
              </p>
            </div>
          </div>

          <button
            type="button"
            className="dock-tool-btn"
            style={{ width: '30px', height: '30px' }}
            onClick={() => setIsTemplatesModalOpen(false)}
            aria-label="Close Templates Modal"
          >
            <X size={16} />
          </button>
        </div>

        {/* Templates Grid */}
        <div className="templates-grid">
          {TEMPLATE_LIST.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              className="template-card"
              onClick={() => handleChoose(tpl.id)}
            >
              {/* Visual Preview Box */}
              <div className="template-preview-box">
                <TemplateSchematicPreview id={tpl.id} />
                <span
                  className="template-category-badge"
                  style={{
                    color: tpl.accentColor,
                    borderColor: `${tpl.accentColor}40`,
                    backgroundColor: `${tpl.accentColor}15`,
                  }}
                >
                  {getCategoryIcon(tpl.id)}
                  <span>{tpl.category}</span>
                </span>
              </div>

              {/* Card Body */}
              <div className="template-card-body">
                <div className="template-card-title">{tpl.title}</div>
                <div className="template-card-subtitle">{tpl.subtitle}</div>
                <p className="template-card-desc">{tpl.description}</p>

                <div className="template-card-footer">
                  <div className="template-tags">
                    {tpl.tags.map((tag) => (
                      <span key={tag} className="template-tag-pill">
                        {tag}
                      </span>
                    ))}
                  </div>
                  <span className="template-use-cta">
                    Use <ArrowRight size={13} />
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
