import React, { useState, useMemo } from 'react';
import { X, Search, ChevronDown, ChevronRight, Shapes } from 'lucide-react';
import { useCanvasStore } from '../../store/canvasStore';
import {
  DRAWIO_SHAPES,
  SHAPE_CATEGORIES,
  type DrawioShapeId,
  type ShapeCategory,
} from '../../utils/shapeLibrary';
import { TECH_ICON_BY_ID, type TechShapeId } from '../../utils/techIcons';

interface ShapesPanelProps {
  onInsertShape: (shapeId: DrawioShapeId) => void;
}

const ShapeThumbnail: React.FC<{ id: DrawioShapeId }> = ({ id }) => {
  const techSpec = (TECH_ICON_BY_ID as Record<string, (typeof TECH_ICON_BY_ID)[TechShapeId] | undefined>)[id];
  if (techSpec) {
    return (
      <svg viewBox="0 0 24 24" className="shape-thumb-svg" aria-hidden="true">
        <path
          d={techSpec.path}
          fill={techSpec.darkMono ? 'currentColor' : `#${techSpec.hex}`}
        />
      </svg>
    );
  }

  const s = 'currentColor';
  const fill = 'var(--bg-active)';

  switch (id) {
    case 'user-actor':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <circle cx="18" cy="8" r="4.5" fill={fill} stroke={s} strokeWidth="1.8" />
          <path d="M18 12.5 V23 M9 16.5 H27 M18 23 L11.5 32 M18 23 L24.5 32" stroke={s} strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </svg>
      );
    case 'user-profile':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <circle cx="18" cy="11" r="5" fill={fill} stroke={s} strokeWidth="1.8" />
          <path d="M7.5 30 C7.5 20.5 28.5 20.5 28.5 30 Z" fill={fill} stroke={s} strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'user-team':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <circle cx="10.5" cy="12" r="3.4" fill={fill} stroke={s} strokeWidth="1.5" />
          <path d="M4.5 26 C4.5 19.5 16.5 19.5 16.5 26 Z" fill={fill} stroke={s} strokeWidth="1.5" />
          <circle cx="25.5" cy="12" r="3.4" fill={fill} stroke={s} strokeWidth="1.5" />
          <path d="M19.5 26 C19.5 19.5 31.5 19.5 31.5 26 Z" fill={fill} stroke={s} strokeWidth="1.5" />
          <circle cx="18" cy="14" r="4.2" fill={fill} stroke={s} strokeWidth="1.7" />
          <path d="M10.5 30 C10.5 22 25.5 22 25.5 30 Z" fill={fill} stroke={s} strokeWidth="1.7" />
        </svg>
      );
    case 'user-admin':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <path d="M18 5 L30 9.5 V18.5 C30 25 23.5 29 18 31 C12.5 29 6 25 6 18.5 V9.5 Z" fill={fill} stroke={s} strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'diamond':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <polygon points="18,5 32,18 18,31 4,18" fill={fill} stroke={s} strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'process':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <rect x="4" y="9" width="28" height="18" rx="3.5" fill={fill} stroke={s} strokeWidth="1.8" />
        </svg>
      );
    case 'terminator':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <rect x="4" y="11" width="28" height="14" rx="7" fill={fill} stroke={s} strokeWidth="1.8" />
        </svg>
      );
    case 'parallelogram':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <polygon points="10,9 32,9 26,27 4,27" fill={fill} stroke={s} strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'hexagon':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <polygon points="10,7 26,7 32,18 26,29 10,29 4,18" fill={fill} stroke={s} strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'triangle':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <polygon points="18,6 31,29 5,29" fill={fill} stroke={s} strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'document':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <path d="M6 7 H30 V26 Q24 22 18 26 T6 26 Z" fill={fill} stroke={s} strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'callout':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <path d="M7 7 H29 A2 2 0 0 1 31 9 V22 A2 2 0 0 1 29 24 H17 L11 30 L12.5 24 H7 A2 2 0 0 1 5 22 V9 A2 2 0 0 1 7 7 Z" fill={fill} stroke={s} strokeWidth="1.7" strokeLinejoin="round" />
        </svg>
      );
    case 'block-arrow':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <polygon points="4,13 20,13 20,7 32,18 20,29 20,23 4,23" fill={fill} stroke={s} strokeWidth="1.7" strokeLinejoin="round" />
        </svg>
      );
    case 'star':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <polygon points="18,4 22,13 32,14 24.5,21 26.5,31 18,26 9.5,31 11.5,21 4,14 14,13" fill={fill} stroke={s} strokeWidth="1.7" strokeLinejoin="round" />
        </svg>
      );
    case 'cloud':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <path d="M10 26 C5 26 4 19 8 16 C7 10 14 7 19 11 C22 7 30 9 29 15 C33 17 32 26 27 26 Z" fill={fill} stroke={s} strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'database':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <ellipse cx="18" cy="10" rx="11" ry="4" fill={fill} stroke={s} strokeWidth="1.7" />
          <path d="M7 10 V25 C7 29.5 29 29.5 29 25 V10" fill="none" stroke={s} strokeWidth="1.7" />
        </svg>
      );
    case 'server':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <rect x="7" y="5" width="22" height="26" rx="2.5" fill={fill} stroke={s} strokeWidth="1.7" />
          <line x1="7" y1="13.5" x2="29" y2="13.5" stroke={s} strokeWidth="1.5" />
          <line x1="7" y1="22.5" x2="29" y2="22.5" stroke={s} strokeWidth="1.5" />
          <circle cx="11.5" cy="9.2" r="1.2" fill={s} />
          <circle cx="11.5" cy="18" r="1.2" fill={s} />
          <circle cx="11.5" cy="26.8" r="1.2" fill={s} />
        </svg>
      );
    case 'queue':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <path d="M8 11 H26 C31 11 31 25 26 25 H8 C3 25 3 11 8 11 Z" fill={fill} stroke={s} strokeWidth="1.7" />
          <path d="M26 11 C21.5 11 21.5 25 26 25" fill="none" stroke={s} strokeWidth="1.6" />
        </svg>
      );
    case 'browser':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <rect x="4" y="7" width="28" height="22" rx="3" fill={fill} stroke={s} strokeWidth="1.7" />
          <line x1="4" y1="13" x2="32" y2="13" stroke={s} strokeWidth="1.4" />
          <circle cx="8" cy="10" r="1" fill="#ef4444" />
          <circle cx="11.5" cy="10" r="1" fill="#f59e0b" />
          <circle cx="15" cy="10" r="1" fill="#10b981" />
        </svg>
      );
    case 'mobile':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <rect x="10" y="4" width="16" height="28" rx="3.5" fill={fill} stroke={s} strokeWidth="1.7" />
          <line x1="15" y1="7.5" x2="21" y2="7.5" stroke={s} strokeWidth="1.4" strokeLinecap="round" />
          <line x1="15" y1="28" x2="21" y2="28" stroke={s} strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'arrow-right':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <line x1="5" y1="18" x2="29" y2="18" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <polygon points="31,18 23,13 23,23" fill={s} />
        </svg>
      );
    case 'arrow-left':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <line x1="31" y1="18" x2="7" y2="18" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <polygon points="5,18 13,13 13,23" fill={s} />
        </svg>
      );
    case 'arrow-up':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <line x1="18" y1="31" x2="18" y2="7" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <polygon points="18,5 13,13 23,13" fill={s} />
        </svg>
      );
    case 'arrow-down':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <line x1="18" y1="5" x2="18" y2="29" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <polygon points="18,31 13,23 23,23" fill={s} />
        </svg>
      );
    case 'arrow-both':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <line x1="7" y1="18" x2="29" y2="18" stroke={s} strokeWidth="2" />
          <polygon points="4,18 11,13.5 11,22.5" fill={s} />
          <polygon points="32,18 25,13.5 25,22.5" fill={s} />
        </svg>
      );
    case 'arrow-curved':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <path d="M 6 24 Q 18 7 29 22" fill="none" stroke={s} strokeWidth="2" strokeLinecap="round" />
          <polygon points="31,24 23.5,21.5 28.5,16" fill={s} />
        </svg>
      );
    case 'arrow-dashed':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <line x1="5" y1="18" x2="27" y2="18" stroke={s} strokeWidth="2" strokeDasharray="3.5 2.5" />
          <polygon points="31,18 23,13 23,23" fill={s} />
        </svg>
      );
    case 'arrow-double-dashed':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <line x1="8" y1="18" x2="28" y2="18" stroke={s} strokeWidth="2" strokeDasharray="3.5 2.5" />
          <polygon points="4,18 11,13.5 11,22.5" fill={s} />
          <polygon points="32,18 25,13.5 25,22.5" fill={s} />
        </svg>
      );
    case 'block-arrow-left':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <polygon points="32,13 16,13 16,7 4,18 16,29 16,23 32,23" fill={fill} stroke={s} strokeWidth="1.7" strokeLinejoin="round" />
        </svg>
      );
    case 'block-arrow-up':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <polygon points="18,4 29,16 23,16 23,32 13,32 13,16 7,16" fill={fill} stroke={s} strokeWidth="1.7" strokeLinejoin="round" />
        </svg>
      );
    case 'block-arrow-down':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <polygon points="13,4 23,4 23,20 29,20 18,32 7,20 13,20" fill={fill} stroke={s} strokeWidth="1.7" strokeLinejoin="round" />
        </svg>
      );
    case 'block-arrow-double':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <polygon points="3,18 11,9 11,14 25,14 25,9 33,18 25,27 25,22 11,22 11,27" fill={fill} stroke={s} strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case 'chevron-arrow':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <polygon points="5,8 24,8 32,18 24,28 5,28 13,18" fill={fill} stroke={s} strokeWidth="1.7" strokeLinejoin="round" />
        </svg>
      );
    case 'bent-arrow':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <polygon points="6,30 6,11 22,11 22,6 31,14 22,22 22,17 12,17 12,30" fill={fill} stroke={s} strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case 'u-turn-arrow':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <path d="M6 29 V17 A10 10 0 0 1 26 17 V21 H31 L24 29 L17 21 H21 V17 A5 5 0 0 0 11 17 V29 Z" fill={fill} stroke={s} strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case 'container':
      return (
        <svg viewBox="0 0 36 36" className="shape-thumb-svg" aria-hidden="true">
          <rect x="4" y="7" width="28" height="22" rx="3" fill="none" stroke={s} strokeWidth="1.7" strokeDasharray="3.5 2.5" />
        </svg>
      );
  }
};

export const ShapesPanel: React.FC<ShapesPanelProps> = ({ onInsertShape }) => {
  const { isShapesPanelOpen, setIsShapesPanelOpen, isEditLocked } = useCanvasStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedCats, setCollapsedCats] = useState<Record<string, boolean>>({});

  const filteredShapes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return DRAWIO_SHAPES;
    return DRAWIO_SHAPES.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.keywords.some((kw) => kw.includes(q))
    );
  }, [searchQuery]);

  if (!isShapesPanelOpen || isEditLocked) return null;

  const toggleCategory = (cat: ShapeCategory) => {
    setCollapsedCats((prev) => ({ ...prev, [cat]: !prev[cat] }));
  };

  return (
    <aside className="shapes-panel glass-panel" aria-label="Draw.io Shapes Library">
      {/* Header */}
      <div className="shapes-panel-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Shapes size={15} style={{ color: '#818cf8' }} />
          <span className="shapes-panel-title">Shapes Library</span>
        </div>
        <button
          type="button"
          className="dock-tool-btn"
          style={{ width: '24px', height: '24px' }}
          onClick={() => setIsShapesPanelOpen(false)}
          title="Close Shapes Panel"
        >
          <X size={14} />
        </button>
      </div>

      {/* Search Box */}
      <div className="shapes-search-wrapper">
        <Search size={13} className="shapes-search-icon" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search (Arrow, DB, React, Node)..."
          className="shapes-search-input"
        />
        {searchQuery && (
          <button
            type="button"
            className="shapes-search-clear"
            onClick={() => setSearchQuery('')}
            title="Clear search"
          >
            <X size={12} />
          </button>
        )}
      </div>

      {/* Scrollable Categories */}
      <div className="shapes-scroll-area">
        {SHAPE_CATEGORIES.map((category) => {
          const items = filteredShapes.filter((s) => s.category === category);
          if (items.length === 0) return null;
          const isCollapsed = !searchQuery && !!collapsedCats[category];

          return (
            <div key={category} className="shapes-category-block">
              <button
                type="button"
                className="shapes-category-header"
                onClick={() => toggleCategory(category)}
              >
                {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                <span>{category}</span>
                <span className="shapes-category-count">{items.length}</span>
              </button>

              {!isCollapsed && (
                <div className="shapes-grid">
                  {items.map((shape) => (
                    <button
                      key={shape.id}
                      type="button"
                      draggable
                      className="shape-tile"
                      onClick={() => onInsertShape(shape.id)}
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/collabspace-shape', shape.id);
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      title={`Click or drag to add ${shape.name}`}
                    >
                      <ShapeThumbnail id={shape.id} />
                      <span className="shape-tile-label">{shape.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {filteredShapes.length === 0 && (
          <div className="shapes-empty-state">No shapes match "{searchQuery}"</div>
        )}
      </div>

      <div className="shapes-panel-footer">
        Click or drag any shape onto the canvas
      </div>
    </aside>
  );
};
