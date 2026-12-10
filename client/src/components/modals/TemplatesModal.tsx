import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  LayoutTemplate,
  ArrowRight,
  Cloud,
  GitBranch,
  Target,
  Workflow,
  Database,
  UserCheck,
  Columns3,
  Grid2x2,
  Network,
} from 'lucide-react';
import { useCanvasStore } from '../../store/canvasStore';
import { TEMPLATE_LIST, type TemplateId } from '../../utils/templates';

interface TemplatesModalProps {
  onSelectTemplate: (templateId: TemplateId) => void;
}

const TemplateSchematicPreview: React.FC<{ id: TemplateId }> = ({ id }) => {
  switch (id) {
    case 'cloud-architecture':
      return (
        <svg viewBox="0 0 220 96" className="template-preview-svg" aria-hidden="true">
          <line x1="36" y1="48" x2="184" y2="48" stroke="#818cf8" strokeWidth="2" strokeDasharray="3 2" />
          <rect x="8" y="34" width="32" height="28" rx="5" fill="#e0e7ff" stroke="#6366f1" strokeWidth="1.6" />
          <rect x="51" y="34" width="32" height="28" rx="5" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.6" />
          <rect x="94" y="34" width="32" height="28" rx="5" fill="#fed7aa" stroke="#f59e0b" strokeWidth="1.6" />
          <rect x="137" y="34" width="32" height="28" rx="5" fill="#e9d5ff" stroke="#8b5cf6" strokeWidth="1.6" />
          <rect x="180" y="34" width="32" height="28" rx="5" fill="#bbf7d0" stroke="#10b981" strokeWidth="1.6" />
        </svg>
      );
    case 'microservices-cicd':
      return (
        <svg viewBox="0 0 220 96" className="template-preview-svg" aria-hidden="true">
          <line x1="48" y1="46" x2="108" y2="46" stroke="#06b6d4" strokeWidth="1.8" />
          <rect x="12" y="32" width="38" height="26" rx="5" fill="#e0e7ff" stroke="#6366f1" strokeWidth="1.5" />
          <rect x="64" y="32" width="38" height="26" rx="5" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.5" />
          <polygon points="130,28 150,45 130,62 110,45" fill="#fed7aa" stroke="#f59e0b" strokeWidth="1.5" />
          <path d="M142 36 Q158 20 172 22" fill="none" stroke="#10b981" strokeWidth="1.5" />
          <rect x="170" y="10" width="40" height="24" rx="4" fill="#e9d5ff" stroke="#8b5cf6" strokeWidth="1.5" />
          <rect x="170" y="54" width="40" height="24" rx="4" fill="#bbf7d0" stroke="#10b981" strokeWidth="1.5" />
          <line x1="190" y1="34" x2="190" y2="54" stroke="#8b5cf6" strokeWidth="1.5" />
          <line x1="130" y1="62" x2="130" y2="74" stroke="#ec4899" strokeWidth="1.5" />
          <rect x="108" y="72" width="44" height="16" rx="4" fill="#fbcfe8" stroke="#ec4899" strokeWidth="1.4" />
        </svg>
      );
    case 'erd-database-schema':
      return (
        <svg viewBox="0 0 220 96" className="template-preview-svg" aria-hidden="true">
          <line x1="68" y1="26" x2="122" y2="26" stroke="#6366f1" strokeWidth="1.5" />
          <line x1="150" y1="42" x2="86" y2="58" stroke="#8b5cf6" strokeWidth="1.5" />
          <line x1="150" y1="42" x2="176" y2="58" stroke="#10b981" strokeWidth="1.5" />
          <rect x="18" y="10" width="54" height="32" rx="4" fill="#e0e7ff" stroke="#6366f1" strokeWidth="1.5" />
          <rect x="122" y="10" width="56" height="32" rx="4" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.5" />
          <rect x="44" y="56" width="58" height="32" rx="4" fill="#e9d5ff" stroke="#8b5cf6" strokeWidth="1.5" />
          <rect x="142" y="56" width="58" height="32" rx="4" fill="#bbf7d0" stroke="#10b981" strokeWidth="1.5" />
        </svg>
      );
    case 'decision-flowchart':
      return (
        <svg viewBox="0 0 220 96" className="template-preview-svg" aria-hidden="true">
          <rect x="86" y="6" width="48" height="16" rx="8" fill="#bbf7d0" stroke="#10b981" strokeWidth="1.5" />
          <line x1="110" y1="22" x2="110" y2="30" stroke="#64748b" strokeWidth="1.5" />
          <polygon points="110,30 138,46 110,62 82,46" fill="#fed7aa" stroke="#f59e0b" strokeWidth="1.6" />
          <path d="M82 46 Q50 46 46 60" fill="none" stroke="#10b981" strokeWidth="1.5" />
          <path d="M138 46 Q170 46 174 60" fill="none" stroke="#ec4899" strokeWidth="1.5" />
          <rect x="20" y="58" width="52" height="18" rx="4" fill="#dcfce7" stroke="#10b981" strokeWidth="1.5" />
          <rect x="148" y="58" width="52" height="18" rx="4" fill="#fbcfe8" stroke="#ec4899" strokeWidth="1.5" />
          <rect x="86" y="76" width="48" height="15" rx="7.5" fill="#e0e7ff" stroke="#6366f1" strokeWidth="1.5" />
        </svg>
      );
    case 'user-onboarding-flow':
      return (
        <svg viewBox="0 0 220 96" className="template-preview-svg" aria-hidden="true">
          <line x1="42" y1="36" x2="178" y2="36" stroke="#818cf8" strokeWidth="1.6" />
          <rect x="10" y="24" width="36" height="24" rx="5" fill="#e0e7ff" stroke="#6366f1" strokeWidth="1.5" />
          <polygon points="86,18 106,36 86,54 66,36" fill="#fed7aa" stroke="#f59e0b" strokeWidth="1.5" />
          <rect x="124" y="24" width="38" height="24" rx="5" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.5" />
          <rect x="174" y="24" width="36" height="24" rx="5" fill="#bbf7d0" stroke="#10b981" strokeWidth="1.5" />
          <line x1="86" y1="54" x2="86" y2="66" stroke="#ec4899" strokeWidth="1.5" />
          <rect x="64" y="66" width="44" height="18" rx="4" fill="#fbcfe8" stroke="#ec4899" strokeWidth="1.4" />
        </svg>
      );
    case 'kanban-board':
      return (
        <svg viewBox="0 0 220 96" className="template-preview-svg" aria-hidden="true">
          <rect x="12" y="10" width="60" height="76" rx="6" fill="rgba(59, 130, 246, 0.1)" stroke="#3b82f6" strokeWidth="1.2" strokeDasharray="3 2" />
          <rect x="18" y="16" width="48" height="11" rx="4" fill="#bae6fd" />
          <rect x="19" y="33" width="46" height="20" rx="3" fill="#bae6fd" />
          <rect x="19" y="58" width="46" height="20" rx="3" fill="#fef08a" />
          <rect x="80" y="10" width="60" height="76" rx="6" fill="rgba(245, 158, 11, 0.1)" stroke="#f59e0b" strokeWidth="1.2" strokeDasharray="3 2" />
          <rect x="86" y="16" width="48" height="11" rx="4" fill="#fed7aa" />
          <rect x="87" y="33" width="46" height="20" rx="3" fill="#fed7aa" />
          <rect x="87" y="58" width="46" height="20" rx="3" fill="#e9d5ff" />
          <rect x="148" y="10" width="60" height="76" rx="6" fill="rgba(16, 185, 129, 0.1)" stroke="#10b981" strokeWidth="1.2" strokeDasharray="3 2" />
          <rect x="154" y="16" width="48" height="11" rx="4" fill="#bbf7d0" />
          <rect x="155" y="33" width="46" height="20" rx="3" fill="#bbf7d0" />
          <rect x="155" y="58" width="46" height="20" rx="3" fill="#fbcfe8" />
        </svg>
      );
    case 'swot-analysis':
      return (
        <svg viewBox="0 0 220 96" className="template-preview-svg" aria-hidden="true">
          <rect x="16" y="8" width="88" height="36" rx="5" fill="rgba(16, 185, 129, 0.12)" stroke="#10b981" strokeWidth="1.2" strokeDasharray="3 2" />
          <rect x="116" y="8" width="88" height="36" rx="5" fill="rgba(245, 158, 11, 0.12)" stroke="#f59e0b" strokeWidth="1.2" strokeDasharray="3 2" />
          <rect x="16" y="52" width="88" height="36" rx="5" fill="rgba(59, 130, 246, 0.12)" stroke="#3b82f6" strokeWidth="1.2" strokeDasharray="3 2" />
          <rect x="116" y="52" width="88" height="36" rx="5" fill="rgba(239, 68, 68, 0.12)" stroke="#ef4444" strokeWidth="1.2" strokeDasharray="3 2" />
          <rect x="24" y="14" width="32" height="14" rx="3" fill="#bbf7d0" />
          <rect x="124" y="14" width="32" height="14" rx="3" fill="#fed7aa" />
          <rect x="24" y="58" width="32" height="14" rx="3" fill="#bae6fd" />
          <rect x="124" y="58" width="32" height="14" rx="3" fill="#fbcfe8" />
        </svg>
      );
    case 'mind-map':
      return (
        <svg viewBox="0 0 220 96" className="template-preview-svg" aria-hidden="true">
          <path d="M90 48 Q70 24 52 24" fill="none" stroke="#0284c7" strokeWidth="1.5" />
          <path d="M130 48 Q150 24 168 24" fill="none" stroke="#10b981" strokeWidth="1.5" />
          <path d="M90 48 Q70 72 52 72" fill="none" stroke="#f59e0b" strokeWidth="1.5" />
          <path d="M130 48 Q150 72 168 72" fill="none" stroke="#ec4899" strokeWidth="1.5" />
          <rect x="82" y="34" width="56" height="28" rx="14" fill="#e0e7ff" stroke="#6366f1" strokeWidth="1.6" />
          <rect x="14" y="14" width="44" height="20" rx="6" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.4" />
          <rect x="162" y="14" width="44" height="20" rx="6" fill="#bbf7d0" stroke="#10b981" strokeWidth="1.4" />
          <rect x="14" y="62" width="44" height="20" rx="6" fill="#fed7aa" stroke="#f59e0b" strokeWidth="1.4" />
          <rect x="162" y="62" width="44" height="20" rx="6" fill="#fbcfe8" stroke="#ec4899" strokeWidth="1.4" />
        </svg>
      );
    case 'sprint-retrospective':
    default:
      return (
        <svg viewBox="0 0 220 96" className="template-preview-svg" aria-hidden="true">
          <rect x="12" y="10" width="60" height="76" rx="6" fill="rgba(16, 185, 129, 0.1)" stroke="#10b981" strokeWidth="1.2" strokeDasharray="3 2" />
          <rect x="18" y="16" width="48" height="11" rx="4" fill="#bbf7d0" />
          <rect x="19" y="33" width="46" height="20" rx="3" fill="#bbf7d0" />
          <rect x="19" y="58" width="46" height="20" rx="3" fill="#fef08a" />
          <rect x="80" y="10" width="60" height="76" rx="6" fill="rgba(239, 68, 68, 0.1)" stroke="#ef4444" strokeWidth="1.2" strokeDasharray="3 2" />
          <rect x="86" y="16" width="48" height="11" rx="4" fill="#fbcfe8" />
          <rect x="87" y="33" width="46" height="20" rx="3" fill="#fbcfe8" />
          <rect x="87" y="58" width="46" height="20" rx="3" fill="#fed7aa" />
          <rect x="148" y="10" width="60" height="76" rx="6" fill="rgba(99, 102, 241, 0.1)" stroke="#6366f1" strokeWidth="1.2" strokeDasharray="3 2" />
          <rect x="154" y="16" width="48" height="11" rx="4" fill="#bae6fd" />
          <rect x="155" y="33" width="46" height="20" rx="3" fill="#bae6fd" />
          <rect x="155" y="58" width="46" height="20" rx="3" fill="#e9d5ff" />
        </svg>
      );
  }
};

const getCategoryIcon = (id: TemplateId) => {
  switch (id) {
    case 'cloud-architecture':
      return <Cloud size={15} />;
    case 'microservices-cicd':
      return <Workflow size={15} />;
    case 'erd-database-schema':
      return <Database size={15} />;
    case 'decision-flowchart':
      return <GitBranch size={15} />;
    case 'user-onboarding-flow':
      return <UserCheck size={15} />;
    case 'kanban-board':
      return <Columns3 size={15} />;
    case 'sprint-retrospective':
      return <Target size={15} />;
    case 'swot-analysis':
      return <Grid2x2 size={15} />;
    case 'mind-map':
      return <Network size={15} />;
  }
};

export const TemplatesModal: React.FC<TemplatesModalProps> = ({ onSelectTemplate }) => {
  const { isTemplatesModalOpen, setIsTemplatesModalOpen } = useCanvasStore();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(TEMPLATE_LIST.map((t) => t.category)))],
    []
  );

  const visibleTemplates = useMemo(
    () =>
      selectedCategory === 'All'
        ? TEMPLATE_LIST
        : TEMPLATE_LIST.filter((t) => t.category === selectedCategory),
    [selectedCategory]
  );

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
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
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
                Pre-built Template Library ({TEMPLATE_LIST.length})
              </h3>
              <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                Double-click or press Enter on any card after inserting to edit its text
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

        {/* Category Filter Tabs */}
        <div className="templates-filter-bar" role="tablist" aria-label="Template categories">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={selectedCategory === cat}
              className={`templates-filter-pill ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Templates Grid */}
        <div className="templates-grid">
          {visibleTemplates.map((tpl) => (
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
