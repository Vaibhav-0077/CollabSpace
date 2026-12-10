import React, { useRef, useState, useEffect } from 'react';
import { 
  MousePointer2, 
  Hand, 
  Square, 
  Circle as CircleIcon, 
  Diamond as DiamondIcon, 
  StickyNote, 
  Pencil, 
  Eraser,
  Type, 
  MoveRight, 
  Frame,
  Image as ImageIcon,
  Flame,
  Sparkles, 
  LayoutGrid,
  LayoutTemplate,
  Shapes,
  Plus,
  ChevronDown,
  Undo2, 
  Redo2 
} from 'lucide-react';
import { useCanvasStore } from '../../store/canvasStore';
import type { ToolType } from '../../types/canvas';

interface FloatingDockProps {
  onAddRectangle?: () => void;
  onAddCircle?: () => void;
  onAddDiamond?: () => void;
  onAddStickyNote?: () => void;
  onAddText?: () => void;
  onAddArrow?: () => void;
  onUploadImage?: (dataUrl: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onTidyUp?: () => void;
}

export const FloatingDock: React.FC<FloatingDockProps> = ({
  onUploadImage,
  onUndo,
  onRedo,
  onTidyUp,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);

  const { 
    activeTool, 
    setActiveTool, 
    canUndo, 
    canRedo, 
    setIsAIModalOpen,
    setIsTemplatesModalOpen,
    isShapesPanelOpen,
    toggleShapesPanel,
    isEditLocked,
    isTimerLocked,
    setIsMeetingLimitModalOpen,
  } = useCanvasStore();

  useEffect(() => {
    if (!isMoreMenuOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setIsMoreMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMoreMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMoreMenuOpen]);

  const handleToolSelect = (tool: ToolType) => {
    if (isEditLocked && tool !== 'hand' && tool !== 'select') {
      if (isTimerLocked) setIsMeetingLimitModalOpen(true);
      return;
    }
    setActiveTool(tool);
  };

  const handleImageUploadClick = () => {
    setIsMoreMenuOpen(false);
    if (isEditLocked) {
      if (isTimerLocked) setIsMeetingLimitModalOpen(true);
      return;
    }
    fileInputRef.current?.click();
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onUploadImage) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) onUploadImage(dataUrl);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className={`floating-dock-container glass-panel ${isMoreMenuOpen ? 'has-open-menu' : ''}`}>
      {/* Selection & Pan */}
      <button
        type="button"
        className={`dock-tool-btn ${activeTool === 'select' ? 'active' : ''}`}
        onClick={() => setActiveTool('select')}
        aria-label="Select Tool"
      >
        <MousePointer2 size={16} />
        <span className="tool-tooltip">Select <kbd>V</kbd></span>
      </button>

      <button
        type="button"
        className={`dock-tool-btn ${activeTool === 'hand' ? 'active' : ''}`}
        onClick={() => setActiveTool('hand')}
        aria-label="Hand / Pan Tool"
      >
        <Hand size={16} />
        <span className="tool-tooltip">Pan Canvas <kbd>H / Space</kbd></span>
      </button>

      <div className="dock-divider" />

      {/* Primitive Shapes */}
      <button
        type="button"
        className={`dock-tool-btn ${activeTool === 'rectangle' ? 'active' : ''} ${isEditLocked ? 'dock-tool-locked' : ''}`}
        onClick={() => handleToolSelect('rectangle')}
        aria-label="Rectangle"
      >
        <Square size={16} />
        <span className="tool-tooltip">Rectangle <kbd>R</kbd></span>
      </button>

      <button
        type="button"
        className={`dock-tool-btn ${activeTool === 'circle' ? 'active' : ''} ${isEditLocked ? 'dock-tool-locked' : ''}`}
        onClick={() => handleToolSelect('circle')}
        aria-label="Circle"
      >
        <CircleIcon size={16} />
        <span className="tool-tooltip">Circle <kbd>O</kbd></span>
      </button>

      <button
        type="button"
        className={`dock-tool-btn ${activeTool === 'diamond' ? 'active' : ''} ${isEditLocked ? 'dock-tool-locked' : ''}`}
        onClick={() => handleToolSelect('diamond')}
        aria-label="Diamond"
      >
        <DiamondIcon size={16} />
        <span className="tool-tooltip">Decision Node <kbd>D</kbd></span>
      </button>

      {/* Draw.io More Shapes Library Toggle */}
      <button
        type="button"
        className={`dock-tool-btn ${isShapesPanelOpen ? 'active' : ''} ${isEditLocked ? 'dock-tool-locked' : ''}`}
        onClick={() => {
          if (isEditLocked) {
            if (isTimerLocked) setIsMeetingLimitModalOpen(true);
            return;
          }
          toggleShapesPanel();
        }}
        aria-label="More Shapes (Draw.io Library)"
        style={{ color: isShapesPanelOpen ? '#ffffff' : '#f59e0b' }}
      >
        <Shapes size={16} />
        <span className="tool-tooltip">More Shapes (Draw.io)</span>
      </button>

      <button
        type="button"
        className={`dock-tool-btn ${activeTool === 'sticky' ? 'active' : ''} ${isEditLocked ? 'dock-tool-locked' : ''}`}
        onClick={() => handleToolSelect('sticky')}
        aria-label="Sticky Note"
      >
        <StickyNote size={16} />
        <span className="tool-tooltip">Sticky Note <kbd>S</kbd></span>
      </button>

      <button
        type="button"
        className={`dock-tool-btn ${activeTool === 'pencil' ? 'active' : ''} ${isEditLocked ? 'dock-tool-locked' : ''}`}
        onClick={() => handleToolSelect('pencil')}
        aria-label="Draw Pencil"
      >
        <Pencil size={16} />
        <span className="tool-tooltip">Draw Pen <kbd>P</kbd></span>
      </button>

      <button
        type="button"
        className={`dock-tool-btn ${activeTool === 'eraser' ? 'active' : ''} ${isEditLocked ? 'dock-tool-locked' : ''}`}
        onClick={() => handleToolSelect('eraser')}
        aria-label="Eraser Tool"
      >
        <Eraser size={16} />
        <span className="tool-tooltip">Eraser <kbd>E</kbd></span>
      </button>

      <button
        type="button"
        className={`dock-tool-btn ${activeTool === 'text' ? 'active' : ''} ${isEditLocked ? 'dock-tool-locked' : ''}`}
        onClick={() => handleToolSelect('text')}
        aria-label="Text"
      >
        <Type size={16} />
        <span className="tool-tooltip">Text <kbd>T</kbd></span>
      </button>

      <button
        type="button"
        className={`dock-tool-btn ${activeTool === 'arrow' ? 'active' : ''} ${isEditLocked ? 'dock-tool-locked' : ''}`}
        onClick={() => handleToolSelect('arrow')}
        aria-label="Arrow"
      >
        <MoveRight size={16} />
        <span className="tool-tooltip">Magnetic Connector <kbd>A</kbd></span>
      </button>

      <button
        type="button"
        className={`dock-tool-btn ${activeTool === 'frame' ? 'active' : ''} ${isEditLocked ? 'dock-tool-locked' : ''}`}
        onClick={() => handleToolSelect('frame')}
        aria-label="Slide Frame"
      >
        <Frame size={16} />
        <span className="tool-tooltip">Slide Frame <kbd>F</kbd></span>
      </button>

      <input
        type="file"
        ref={fileInputRef}
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleFileSelected}
      />

      {/* Live Laser Pointer Tool */}
      <button
        type="button"
        className={`dock-tool-btn ${activeTool === 'laser' ? 'active' : ''}`}
        onClick={() => setActiveTool('laser')}
        aria-label="Laser Pointer"
        style={{ color: activeTool === 'laser' ? '#ef4444' : undefined }}
      >
        <Flame size={16} />
        <span className="tool-tooltip">Laser Pointer <kbd>L</kbd></span>
      </button>

      <div className="dock-divider" />

      {/* Insert Image, Tidy Up Layout & Templates Dropdown */}
      <div style={{ position: 'relative' }} ref={moreMenuRef}>
        <button
          type="button"
          className={`dock-tool-btn dock-more-btn ${isMoreMenuOpen ? 'active' : ''}`}
          onClick={() => setIsMoreMenuOpen((prev) => !prev)}
          aria-expanded={isMoreMenuOpen}
          aria-haspopup="menu"
          aria-label="More Tools (Image, Tidy Up, Templates)"
        >
          <Plus size={15} />
          <ChevronDown
            size={11}
            className={`topbar-chevron ${isMoreMenuOpen ? 'rotated' : ''}`}
            style={{ color: isMoreMenuOpen ? '#ffffff' : undefined }}
          />
          {!isMoreMenuOpen && (
            <span className="tool-tooltip">Insert &amp; Layout Tools</span>
          )}
        </button>

        {isMoreMenuOpen && (
          <div className="export-dropdown-menu glass-panel dock-dropdown-menu" role="menu">
            <div className="export-menu-header">Canvas Tools</div>

            <button
              type="button"
              className={`export-menu-item ${isEditLocked ? 'dock-tool-locked' : ''}`}
              role="menuitem"
              onClick={handleImageUploadClick}
            >
              <ImageIcon size={15} style={{ color: '#f59e0b', flexShrink: 0 }} />
              <div className="export-item-text" style={{ flex: 1 }}>
                <span className="export-item-title">Insert Image</span>
                <span className="export-item-desc">Upload PNG, JPG or SVG</span>
              </div>
              <kbd className="dock-menu-kbd">Ctrl+V</kbd>
            </button>

            {onTidyUp && (
              <button
                type="button"
                className={`export-menu-item ${isEditLocked ? 'dock-tool-locked' : ''}`}
                role="menuitem"
                onClick={() => {
                  setIsMoreMenuOpen(false);
                  if (isEditLocked) {
                    if (isTimerLocked) setIsMeetingLimitModalOpen(true);
                    return;
                  }
                  onTidyUp();
                }}
              >
                <LayoutGrid size={15} style={{ color: '#38bdf8', flexShrink: 0 }} />
                <div className="export-item-text">
                  <span className="export-item-title">Tidy Up Layout</span>
                  <span className="export-item-desc">Auto-align &amp; space elements</span>
                </div>
              </button>
            )}

            <div className="export-menu-divider" />

            <button
              type="button"
              className={`export-menu-item ${isEditLocked ? 'dock-tool-locked' : ''}`}
              role="menuitem"
              onClick={() => {
                setIsMoreMenuOpen(false);
                if (isEditLocked) {
                  if (isTimerLocked) setIsMeetingLimitModalOpen(true);
                  return;
                }
                setIsTemplatesModalOpen(true);
              }}
            >
              <LayoutTemplate size={15} style={{ color: '#818cf8', flexShrink: 0 }} />
              <div className="export-item-text">
                <span className="export-item-title">Templates</span>
                <span className="export-item-desc">Cloud, Flowchart &amp; Sprint starters</span>
              </div>
            </button>
          </div>
        )}
      </div>

      {/* AI Superpower */}
      <button
        type="button"
        className={`dock-tool-btn ${isEditLocked ? 'dock-tool-locked' : ''}`}
        style={{ color: '#c084fc' }}
        onClick={() => {
          if (isEditLocked) {
            if (isTimerLocked) setIsMeetingLimitModalOpen(true);
            return;
          }
          setIsAIModalOpen(true);
        }}
        aria-label="AI Diagram Generator"
      >
        <Sparkles size={16} />
        <span className="tool-tooltip">AI Diagram <kbd>⌘K</kbd></span>
      </button>

      <div className="dock-divider" />

      {/* History */}
      <button
        type="button"
        className={`dock-tool-btn ${isEditLocked ? 'dock-tool-locked' : ''}`}
        onClick={onUndo}
        disabled={!canUndo || isEditLocked}
        style={{ opacity: canUndo && !isEditLocked ? 1 : 0.4 }}
        aria-label="Undo"
      >
        <Undo2 size={16} />
        <span className="tool-tooltip">Undo <kbd>⌘Z</kbd></span>
      </button>

      <button
        type="button"
        className={`dock-tool-btn ${isEditLocked ? 'dock-tool-locked' : ''}`}
        onClick={onRedo}
        disabled={!canRedo || isEditLocked}
        style={{ opacity: canRedo && !isEditLocked ? 1 : 0.4 }}
        aria-label="Redo"
      >
        <Redo2 size={16} />
        <span className="tool-tooltip">Redo <kbd>⌘Y</kbd></span>
      </button>
    </div>
  );
};
