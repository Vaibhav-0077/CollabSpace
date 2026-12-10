import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Flame,
  Maximize2,
  Minimize2,
  Presentation,
  Radio,
  X,
} from 'lucide-react';
import { useCanvasStore } from '../../store/canvasStore';

interface PresenterBarProps {
  onPrevSlide: () => void;
  onNextSlide: () => void;
  onGoToSlide: (index: number) => void;
  onToggleBroadcast: (enabled: boolean) => void;
  onExit: () => void;
}

export const PresenterBar: React.FC<PresenterBarProps> = ({
  onPrevSlide,
  onNextSlide,
  onGoToSlide,
  onToggleBroadcast,
  onExit,
}) => {
  const isPresenting = useCanvasStore((state) => state.isPresenting);
  const currentSlideIndex = useCanvasStore((state) => state.currentSlideIndex);
  const slides = useCanvasStore((state) => state.presentationSlides);
  const activeTool = useCanvasStore((state) => state.activeTool);
  const setActiveTool = useCanvasStore((state) => state.setActiveTool);
  const isBroadcastPresenting = useCanvasStore((state) => state.isBroadcastPresenting);

  const [isSlideMenuOpen, setIsSlideMenuOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(Boolean(document.fullscreenElement));
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  useEffect(() => {
    if (!isSlideMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsSlideMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isSlideMenuOpen]);

  if (!isPresenting) return null;

  const totalSlides = Math.max(1, slides.length);
  const safeIndex = Math.max(0, Math.min(totalSlides - 1, currentSlideIndex));
  const currentSlide = slides[safeIndex];
  const isLaser = activeTool === 'laser';

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    }
  };

  return (
    <div className="presenter-bar-wrapper" role="region" aria-label="Presentation controls">
      <div className="presenter-bar glass-panel">
        <button
          type="button"
          className="dock-tool-btn presenter-nav-btn"
          disabled={safeIndex <= 0}
          onClick={onPrevSlide}
          title="Previous Slide (Left Arrow)"
          aria-label="Previous Slide"
        >
          <ChevronLeft size={16} />
        </button>

        {/* Slide Index & Jump Menu */}
        <div style={{ position: 'relative' }} ref={menuRef}>
          <button
            type="button"
            className="presenter-slide-pill"
            onClick={() => setIsSlideMenuOpen((prev) => !prev)}
            title="Jump to slide"
          >
            <Presentation size={14} style={{ color: 'var(--accent-light)', flexShrink: 0 }} />
            <span className="presenter-slide-counter">
              {safeIndex + 1} / {totalSlides}
            </span>
            {currentSlide && (
              <span className="presenter-slide-name">{currentSlide.title}</span>
            )}
            <ChevronUp
              size={13}
              style={{
                transform: isSlideMenuOpen ? 'rotate(180deg)' : 'none',
                transition: 'transform 0.15s ease',
              }}
            />
          </button>

          {isSlideMenuOpen && (
            <div className="presenter-slide-menu glass-panel" role="menu">
              <div className="export-menu-header">
                Slides ({totalSlides})
              </div>
              {slides.map((slide) => {
                const isActive = slide.index === safeIndex;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    className={`export-menu-item ${isActive ? 'presenter-slide-item-active' : ''}`}
                    role="menuitem"
                    onClick={() => {
                      onGoToSlide(slide.index);
                      setIsSlideMenuOpen(false);
                    }}
                  >
                    <span className="presenter-menu-num">{slide.index + 1}</span>
                    <div className="export-item-text">
                      <span className="export-item-title">{slide.title}</span>
                      <span className="export-item-desc">
                        {slide.isFallback ? 'Whole board bounds' : 'Slide frame'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          className="dock-tool-btn presenter-nav-btn"
          disabled={safeIndex >= totalSlides - 1}
          onClick={onNextSlide}
          title="Next Slide (Right Arrow / Space)"
          aria-label="Next Slide"
        >
          <ChevronRight size={16} />
        </button>

        <div className="dock-divider" style={{ height: '18px' }} />

        {/* Laser Pointer Toggle */}
        <button
          type="button"
          className={`dock-tool-btn ${isLaser ? 'active' : ''}`}
          style={{ color: isLaser ? '#ffffff' : '#ef4444' }}
          onClick={() => setActiveTool(isLaser ? 'hand' : 'laser')}
          title="Toggle Laser Pointer (L)"
          aria-label="Toggle Laser Pointer"
        >
          <Flame size={15} />
        </button>

        {/* Broadcast Live Follow Toggle */}
        <button
          type="button"
          className={`presenter-live-btn ${isBroadcastPresenting ? 'is-live' : ''}`}
          onClick={() => onToggleBroadcast(!isBroadcastPresenting)}
          title={
            isBroadcastPresenting
              ? 'Broadcasting your view live to collaborators — Click to present privately'
              : 'Private presentation — Click to broadcast live to collaborators'
          }
        >
          <Radio size={13} />
          <span>{isBroadcastPresenting ? 'Live Sync' : 'Private'}</span>
        </button>

        {/* Browser Fullscreen Toggle */}
        <button
          type="button"
          className="dock-tool-btn"
          onClick={toggleFullscreen}
          title={isFullscreen ? 'Exit Fullscreen' : 'Enter Browser Fullscreen'}
          aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
        >
          {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </button>

        <div className="dock-divider" style={{ height: '18px' }} />

        {/* Exit Presentation */}
        <button
          type="button"
          className="presenter-exit-btn"
          onClick={onExit}
          title="Exit Presentation Mode (Esc)"
        >
          <X size={14} />
          <span>Exit</span>
        </button>
      </div>
    </div>
  );
};
