import React, { useLayoutEffect, useRef, useState } from 'react';
import { Trash2, Copy, LayoutGrid, AlignLeft, AlignCenter, AlignRight, Boxes, Ungroup, PencilLine, Play, Type } from 'lucide-react';
import { useCanvasStore } from '../../store/canvasStore';
import { PASTEL_COLORS, STROKE_COLORS } from '../../types/canvas';

interface ContextualToolbarProps {
  onChangeFill: (color: string) => void;
  onChangeStroke: (color: string) => void;
  onChangeStrokeWidth: (width: number) => void;
  onChangeStrokeStyle: (style: 'solid' | 'dashed' | 'dotted') => void;
  onChangeFontSize: (size: number) => void;
  onChangeFontFamily: (family: string) => void;
  onChangeTextAlign: (align: 'left' | 'center' | 'right') => void;
  onChangeArrowCurvature?: (isCurved: boolean, curvature?: number) => void;
  onChangeArrowhead?: (style: 'end' | 'both' | 'none') => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onGroup?: () => void;
  onUngroup?: () => void;
  onTidyUp?: () => void;
  onToggleRough?: () => void;
  onRenameFrame?: (title: string) => void;
  onPresentFromFrame?: (frameId: string) => void;
  onEditText?: () => void;
}

export const ContextualToolbar: React.FC<ContextualToolbarProps> = ({
  onChangeFill,
  onChangeStroke,
  onChangeStrokeWidth,
  onChangeStrokeStyle,
  onChangeFontSize,
  onChangeFontFamily,
  onChangeTextAlign,
  onChangeArrowCurvature,
  onChangeArrowhead,
  onDuplicate,
  onDelete,
  onGroup,
  onUngroup,
  onTidyUp,
  onToggleRough,
  onRenameFrame,
  onPresentFromFrame,
  onEditText,
}) => {
  const selectedObject = useCanvasStore((state) => state.selectedObject);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [boxSize, setBoxSize] = useState({ width: 520, height: 92 });

  const selId = selectedObject?.id;
  const selType = selectedObject?.type;
  const selConn = selectedObject?.isConnector;
  const selGroup = selectedObject?.isGroup;
  const selMulti = selectedObject?.isMultiple;

  useLayoutEffect(() => {
    if (!toolbarRef.current) return;
    const rect = toolbarRef.current.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      setBoxSize((prev) =>
        Math.abs(prev.width - rect.width) > 2 || Math.abs(prev.height - rect.height) > 2
          ? { width: rect.width, height: rect.height }
          : prev
      );
    }
  }, [selId, selType, selConn, selGroup, selMulti]);

  if (!selectedObject) return null;

  const isTextbox = selectedObject.type === 'textbox' || selectedObject.type === 'i-text';
  const isGroup = selectedObject.type === 'group';
  const isConnector = !!selectedObject.isConnector;
  const isFrame = !!selectedObject.isFrame;
  const hasShape = (!isTextbox || isGroup) && !isConnector && !isFrame;
  const hasText = isTextbox || isGroup || selectedObject.fontSize !== undefined;

  // Compute collision-free position: above rotate handle by default, flipping below near top header
  const headerClearance = window.innerWidth <= 1180 ? 132 : 84;
  const aboveGap = isConnector ? 20 : 46;
  const aboveTop = selectedObject.top - aboveGap - boxSize.height;
  const belowTop = selectedObject.top + (selectedObject.height || 0) + 18;
  const maxBottomTop = Math.max(headerClearance, window.innerHeight - boxSize.height - 16);

  let topPos = aboveTop;
  if (aboveTop < headerClearance) {
    topPos =
      belowTop + boxSize.height <= window.innerHeight - 16
        ? belowTop
        : Math.min(maxBottomTop, headerClearance + 6);
  }

  const halfW = boxSize.width / 2 + 12;
  const leftPos =
    window.innerWidth <= halfW * 2
      ? window.innerWidth / 2
      : Math.max(halfW, Math.min(window.innerWidth - halfW, selectedObject.left));

  // Active stroke style detector
  const getStrokeStyle = (dash?: number[] | null): 'solid' | 'dashed' | 'dotted' => {
    if (!dash || dash.length === 0) return 'solid';
    if (dash[0] <= 4) return 'dotted';
    return 'dashed';
  };
  const currentStrokeStyle = getStrokeStyle(selectedObject.strokeDashArray);

  // Active stroke width detector
  const currentStrokeWidth = selectedObject.strokeWidth ?? 2;

  // Active font family detector
  const currentFontFamily = (selectedObject.fontFamily || '').toLowerCase();
  const isCasual = currentFontFamily.includes('caveat') || currentFontFamily.includes('cursive');
  const isMono = currentFontFamily.includes('mono');
  const isSans = !isCasual && !isMono;

  // Active font size detector
  const currentFontSize = selectedObject.fontSize ?? 18;

  // Active text align detector
  const currentTextAlign = selectedObject.textAlign || 'left';

  return (
    <div
      ref={toolbarRef}
      className="contextual-toolbar glass-panel"
      style={{
        left: `${leftPos}px`,
        top: `${topPos}px`,
        transform: 'translateX(-50%)',
      }}
    >
      {/* ROW 1: Colors & Actions */}
      <div className="contextual-row">
        {/* Fill Colors (if standard shape, not line/arrow) */}
        {hasShape && (
          <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
            {PASTEL_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                className={`color-swatch-btn ${selectedObject.fill === c.value ? 'selected' : ''}`}
                style={
                  c.value === 'transparent'
                    ? {
                        background:
                          'linear-gradient(135deg, transparent calc(50% - 1.5px), #ef4444 calc(50% - 1px), #ef4444 calc(50% + 1px), transparent calc(50% + 1.5px))',
                        border: '1.5px solid var(--border-medium)',
                      }
                    : { backgroundColor: c.value }
                }
                onClick={() => onChangeFill(c.value)}
                title={`Fill: ${c.label}`}
              />
            ))}
          </div>
        )}

        {/* Text Colors (if textbox only) */}
        {isTextbox && (
          <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
            {STROKE_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                className={`color-swatch-btn ${selectedObject.fill === c.value ? 'selected' : ''}`}
                style={{
                  backgroundColor: c.value,
                  width: '20px',
                  height: '20px',
                  border: c.value === '#ffffff' ? '1px solid var(--border-medium)' : undefined,
                }}
                onClick={() => onChangeFill(c.value)}
                title={`Text Color: ${c.label}`}
              />
            ))}
          </div>
        )}

        {/* Slide Frame Title Input */}
        {isFrame && onRenameFrame && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span className="contextual-label">Slide</span>
            <input
              type="text"
              className="contextual-frame-input"
              value={selectedObject.frameTitle ?? ''}
              maxLength={60}
              placeholder="Slide title..."
              onChange={(e) => onRenameFrame(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  (e.currentTarget as HTMLInputElement).blur();
                }
              }}
            />
            <div className="dock-divider" style={{ height: '18px' }} />
          </div>
        )}

        {/* Stroke Colors (if shape, connector, or slide frame) */}
        {(hasShape || isConnector || isFrame) && (
          <>
            {hasShape && <div className="dock-divider" style={{ height: '18px' }} />}
            <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
              {STROKE_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  className={`color-swatch-btn ${selectedObject.stroke === c.value ? 'selected' : ''}`}
                  style={{
                    backgroundColor: c.value,
                    width: '18px',
                    height: '18px',
                    border: c.value === '#ffffff' ? '1px solid var(--border-medium)' : undefined,
                  }}
                  onClick={() => onChangeStroke(c.value)}
                  title={`Stroke: ${c.label}`}
                />
              ))}
            </div>
          </>
        )}

        <div className="dock-divider" style={{ height: '18px' }} />

        {/* Action Buttons: Tidy-Up, Duplicate, Delete */}
        <div style={{ display: 'flex', gap: '2px', alignItems: 'center' }}>
          {hasText && !isFrame && onEditText && (
            <button
              type="button"
              className="dock-tool-btn"
              style={{
                width: 'auto',
                padding: '0 8px',
                height: '28px',
                gap: '4px',
                color: 'var(--accent-primary)',
                fontSize: '11.5px',
                fontWeight: 600,
              }}
              onClick={onEditText}
              title="Edit Text Label (or Double-Click / Press Enter)"
            >
              <Type size={13} />
              <span>Edit Text</span>
            </button>
          )}

          {isFrame && selectedObject.id && onPresentFromFrame && (
            <button
              type="button"
              className="dock-tool-btn"
              style={{ width: 'auto', padding: '0 8px', height: '28px', gap: '4px', color: '#10b981', fontSize: '11.5px', fontWeight: 600 }}
              onClick={() => onPresentFromFrame(selectedObject.id!)}
              title="Start Presentation from this Slide"
            >
              <Play size={12} />
              <span>Present</span>
            </button>
          )}

          {onTidyUp && !isConnector && !isFrame && (
            <button
              type="button"
              className="dock-tool-btn"
              style={{ width: '28px', height: '28px', color: 'var(--accent-light)' }}
              onClick={onTidyUp}
              title="Tidy Up & Auto-Align"
            >
              <LayoutGrid size={14} />
            </button>
          )}

          {onToggleRough && !isFrame && (
            <button
              type="button"
              className={`dock-tool-btn ${selectedObject.isRough ? 'active' : ''}`}
              style={{
                width: '28px',
                height: '28px',
                color: selectedObject.isRough ? '#f59e0b' : 'var(--text-secondary)',
                backgroundColor: selectedObject.isRough ? 'rgba(245, 158, 11, 0.15)' : undefined,
              }}
              onClick={onToggleRough}
              title={selectedObject.isRough ? 'Switch to Crisp / Architect Style' : 'Switch to Hand-Drawn / Sketchy Style (Rough.js)'}
            >
              <PencilLine size={14} />
            </button>
          )}

          {(selectedObject.isMultiple || selectedObject.type === 'activeselection' || selectedObject.canGroup) && onGroup && (
            <button
              type="button"
              className="dock-tool-btn"
              style={{ width: '28px', height: '28px', color: '#818cf8' }}
              onClick={onGroup}
              title="Group Objects (Ctrl+G)"
            >
              <Boxes size={14} />
            </button>
          )}

          {((selectedObject.isGroup && !selectedObject.isSticky) || selectedObject.canUngroup) && onUngroup && (
            <button
              type="button"
              className="dock-tool-btn"
              style={{ width: '28px', height: '28px', color: '#c084fc' }}
              onClick={onUngroup}
              title="Ungroup (Ctrl+Shift+G)"
            >
              <Ungroup size={14} />
            </button>
          )}

          <button
            type="button"
            className="dock-tool-btn"
            style={{ width: '28px', height: '28px' }}
            onClick={onDuplicate}
            title="Duplicate (Ctrl+D)"
          >
            <Copy size={14} />
          </button>

          <button
            type="button"
            className="dock-tool-btn"
            style={{ width: '28px', height: '28px', color: '#f87171' }}
            onClick={onDelete}
            title="Delete (Backspace)"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* ROW 2: Stroke Width & Style, Arrow Curvature & Head, OR Text Font Style, Size & Align */}
      <div className="contextual-row" style={{ paddingTop: '2px' }}>
        {/* 1. Stroke Width (Thin, Medium, Bold) for Shapes & Connectors */}
        {(hasShape || isConnector) && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span className="contextual-label">Stroke</span>
            <div className="segmented-group">
              <button
                type="button"
                className={`segmented-btn ${currentStrokeWidth <= 1.5 ? 'active' : ''}`}
                onClick={() => onChangeStrokeWidth(1)}
                title="Thin (1px)"
              >
                <span className="stroke-preview-line line-thin" />
                <span>1px</span>
              </button>
              <button
                type="button"
                className={`segmented-btn ${currentStrokeWidth > 1.5 && currentStrokeWidth < 3.5 ? 'active' : ''}`}
                onClick={() => onChangeStrokeWidth(2)}
                title="Medium (2px)"
              >
                <span className="stroke-preview-line line-medium" />
                <span>2px</span>
              </button>
              <button
                type="button"
                className={`segmented-btn ${currentStrokeWidth >= 3.5 ? 'active' : ''}`}
                onClick={() => onChangeStrokeWidth(4)}
                title="Bold (4px)"
              >
                <span className="stroke-preview-line line-bold" />
                <span>4px</span>
              </button>
            </div>
          </div>
        )}

        {/* 2. Stroke Style (Solid, Dashed, Dotted) */}
        {(hasShape || isConnector) && (
          <>
            <div className="dock-divider" style={{ height: '16px' }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span className="contextual-label">Style</span>
              <div className="segmented-group">
                <button
                  type="button"
                  className={`segmented-btn ${currentStrokeStyle === 'solid' ? 'active' : ''}`}
                  onClick={() => onChangeStrokeStyle('solid')}
                  title="Solid Line"
                >
                  <span className="stroke-style-preview style-solid" />
                  <span>Solid</span>
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${currentStrokeStyle === 'dashed' ? 'active' : ''}`}
                  onClick={() => onChangeStrokeStyle('dashed')}
                  title="Dashed Line"
                >
                  <span className="stroke-style-preview style-dashed" />
                  <span>Dashed</span>
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${currentStrokeStyle === 'dotted' ? 'active' : ''}`}
                  onClick={() => onChangeStrokeStyle('dotted')}
                  title="Dotted Line"
                >
                  <span className="stroke-style-preview style-dotted" />
                  <span>Dotted</span>
                </button>
              </div>
            </div>
          </>
        )}

        {/* 3. Arrow Shape Curvature (Straight vs Curved) */}
        {isConnector && onChangeArrowCurvature && (
          <>
            <div className="dock-divider" style={{ height: '16px' }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span className="contextual-label">Arrow</span>
              <div className="segmented-group">
                <button
                  type="button"
                  className={`segmented-btn ${!selectedObject.isCurved ? 'active' : ''}`}
                  onClick={() => onChangeArrowCurvature(false, 0)}
                  title="Straight Arrow"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="4" y1="12" x2="20" y2="12" />
                    <polyline points="14 6 20 12 14 18" />
                  </svg>
                  <span>Straight</span>
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${selectedObject.isCurved ? 'active' : ''}`}
                  onClick={() => onChangeArrowCurvature(true, 50)}
                  title="Curved Arrow (as in image)"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 18 Q 12 4, 20 12" />
                    <polyline points="15 6 20 12 15 17" />
                  </svg>
                  <span>Curved</span>
                </button>
              </div>
            </div>
          </>
        )}

        {/* 4. Arrow Head Style (End, Both, None) */}
        {isConnector && onChangeArrowhead && (
          <>
            <div className="dock-divider" style={{ height: '16px' }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span className="contextual-label">Head</span>
              <div className="segmented-group">
                <button
                  type="button"
                  className={`segmented-btn ${selectedObject.arrowhead !== 'both' && selectedObject.arrowhead !== 'none' ? 'active' : ''}`}
                  onClick={() => onChangeArrowhead('end')}
                  title="Single Arrowhead"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="3" y1="12" x2="21" y2="12" />
                    <polyline points="15 6 21 12 15 18" />
                  </svg>
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${selectedObject.arrowhead === 'both' ? 'active' : ''}`}
                  onClick={() => onChangeArrowhead('both')}
                  title="Two-way Arrowhead"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 6 3 12 9 18" />
                    <line x1="3" y1="12" x2="21" y2="12" />
                    <polyline points="15 6 21 12 15 18" />
                  </svg>
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${selectedObject.arrowhead === 'none' ? 'active' : ''}`}
                  onClick={() => onChangeArrowhead('none')}
                  title="Plain Line"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="3" y1="12" x2="21" y2="12" />
                  </svg>
                </button>
              </div>
            </div>
          </>
        )}

        {/* Divider between shape and text options if sticky note */}
        {hasShape && hasText && (
          <div className="dock-divider" style={{ height: '16px' }} />
        )}

        {/* 1. Font Style (Sans, Casual/Handwritten, Monospace) */}
        {hasText && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span className="contextual-label">Font</span>
            <div className="segmented-group">
              <button
                type="button"
                className={`segmented-btn font-preview-sans ${isSans ? 'active' : ''}`}
                onClick={() => onChangeFontFamily("'Plus Jakarta Sans', sans-serif")}
                title="Sans-Serif Font (Modern Clean)"
              >
                Sans
              </button>
              <button
                type="button"
                className={`segmented-btn font-preview-casual ${isCasual ? 'active' : ''}`}
                onClick={() => onChangeFontFamily("'Caveat', cursive")}
                title="Casual Handwriting Font (Excalidraw Style)"
              >
                Casual
              </button>
              <button
                type="button"
                className={`segmented-btn font-preview-mono ${isMono ? 'active' : ''}`}
                onClick={() => onChangeFontFamily("'JetBrains Mono', monospace")}
                title="Monospace Code Font"
              >
                Mono
              </button>
            </div>
          </div>
        )}

        {/* 2. Font Size (S, M, L, XL) */}
        {hasText && (
          <>
            <div className="dock-divider" style={{ height: '16px' }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span className="contextual-label">Size</span>
              <div className="segmented-group">
                <button
                  type="button"
                  className={`segmented-btn ${currentFontSize <= 15 ? 'active' : ''}`}
                  onClick={() => onChangeFontSize(14)}
                  title="Small (14px)"
                >
                  S
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${currentFontSize > 15 && currentFontSize <= 22 ? 'active' : ''}`}
                  onClick={() => onChangeFontSize(18)}
                  title="Medium (18px)"
                >
                  M
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${currentFontSize > 22 && currentFontSize <= 30 ? 'active' : ''}`}
                  onClick={() => onChangeFontSize(26)}
                  title="Large (26px)"
                >
                  L
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${currentFontSize > 30 ? 'active' : ''}`}
                  onClick={() => onChangeFontSize(36)}
                  title="Extra Large (36px)"
                >
                  XL
                </button>
              </div>
            </div>
          </>
        )}

        {/* 3. Text Align (Left, Center, Right) */}
        {hasText && (
          <>
            <div className="dock-divider" style={{ height: '16px' }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span className="contextual-label">Align</span>
              <div className="segmented-group">
                <button
                  type="button"
                  className={`segmented-btn ${currentTextAlign === 'left' ? 'active' : ''}`}
                  onClick={() => onChangeTextAlign('left')}
                  title="Align Left"
                >
                  <AlignLeft size={13} />
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${currentTextAlign === 'center' ? 'active' : ''}`}
                  onClick={() => onChangeTextAlign('center')}
                  title="Align Center"
                >
                  <AlignCenter size={13} />
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${currentTextAlign === 'right' ? 'active' : ''}`}
                  onClick={() => onChangeTextAlign('right')}
                  title="Align Right"
                >
                  <AlignRight size={13} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
