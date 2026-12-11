import { useRef, useCallback, useEffect, useState } from 'react';
import { useFabricCanvas } from './hooks/useFabricCanvas';
import { useCanvasStore } from './store/canvasStore';
import { fetchMeRequest } from './services/authService';
import { TopBar } from './components/header/TopBar';
import { FloatingDock } from './components/toolbar/FloatingDock';
import { ShapesPanel } from './components/toolbar/ShapesPanel';
import { ContextualToolbar } from './components/toolbar/ContextualToolbar';
import { CanvasControls } from './components/canvas/CanvasControls';
import { CanvasScrollbars } from './components/canvas/CanvasScrollbars';
import { CanvasMinimap } from './components/canvas/CanvasMinimap';
import { CanvasChat } from './components/canvas/CanvasChat';
import { RemoteCursors } from './components/collaboration/RemoteCursors';
import { LaserOverlay } from './components/collaboration/LaserOverlay';
import { FollowBanner } from './components/collaboration/FollowBanner';
import { QuickStartCard } from './components/modals/QuickStartCard';
import { ShareModal } from './components/modals/ShareModal';
import { AIPromptModal } from './components/modals/AIPromptModal';
import { TemplatesModal } from './components/modals/TemplatesModal';
import { WorkspacesModal } from './components/modals/WorkspacesModal';
import { MeetingLimitModal, MeetingLimitBanner } from './components/modals/MeetingLimitModal';
import { ImportJSONModal } from './components/modals/ImportJSONModal';
import { PresenterBar } from './components/presentation/PresenterBar';
import { AuthPages } from './components/auth/AuthPages';
import { AdminPage } from './components/admin/AdminPage';
import { generateDiagramFromPrompt, compileAndInjectDiagram } from './services/aiCompiler';

function BoardWorkspace({ visible }: { visible: boolean }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const showGrid = useCanvasStore((state) => state.showGrid);
  const zoom = useCanvasStore((state) => state.zoom);
  const isEditLocked = useCanvasStore((state) => state.isEditLocked);
  const isTimerLocked = useCanvasStore((state) => state.isTimerLocked);
  const isPresenting = useCanvasStore((state) => state.isPresenting);
  const setIsMeetingLimitModalOpen = useCanvasStore((state) => state.setIsMeetingLimitModalOpen);

  const {
    canvasRef,
    canvasVpt,
    addRectangle,
    addCircle,
    addDiamond,
    addDrawioShape,
    addStickyNote,
    addText,
    addArrow,
    changeSelectedFill,
    changeSelectedStroke,
    changeSelectedStrokeWidth,
    changeSelectedStrokeStyle,
    changeSelectedFontSize,
    changeSelectedFontFamily,
    changeSelectedTextAlign,
    changeSelectedArrowCurvature,
    changeSelectedArrowhead,
    renameSelectedFrame,
    editSelectedText,
    deleteSelected,
    duplicateSelected,
    groupSelected,
    ungroupSelected,
    toggleSelectedRough,
    zoomIn,
    zoomOut,
    resetZoom,
    fitToContent,
    panBy,
    setViewportPos,
    undo,
    redo,
    exportPNG,
    exportSVG,
    exportJSON,
    importJSONObjects,
    openJSONFile,
    copyCanvasToClipboard,
    addImageFromURL,
    tidyUp,
    applyTemplate,
    syncAddedObjects,
    startPresentation,
    stopPresentation,
    animateToSlide,
    nextSlide,
    prevSlide,
    setBroadcastPresenting,
  } = useFabricCanvas(containerRef);

  const handleGenerateAIDiagram = useCallback(
    async (prompt: string) => {
      if (isEditLocked) {
        if (isTimerLocked) setIsMeetingLimitModalOpen(true);
        return;
      }
      if (!canvasRef.current) return;
      const { topology } = await generateDiagramFromPrompt(prompt);
      const created = compileAndInjectDiagram(canvasRef.current, topology);
      syncAddedObjects(created);
      requestAnimationFrame(() => fitToContent(1));
    },
    [canvasRef, fitToContent, isEditLocked, isTimerLocked, setIsMeetingLimitModalOpen, syncAddedObjects]
  );

  // Dynamic grid style synchronized with viewport panning
  const gridBackground = showGrid
    ? {
        backgroundImage: `radial-gradient(var(--grid-dot) 1.5px, transparent 1.5px)`,
        backgroundSize: `${Math.max(16, 24 * zoom)}px ${Math.max(16, 24 * zoom)}px`,
        backgroundPosition: `${canvasVpt ? canvasVpt[4] : 0}px ${canvasVpt ? canvasVpt[5] : 0}px`,
      }
    : {};

  return (
    <main
      style={{
        position: 'relative',
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        display: visible ? 'block' : 'none',
        ...gridBackground,
      }}
    >
      {/* Top Header Bar with Centered Tools Dock (Hidden during Presentation Mode) */}
      {!isPresenting && (
        <TopBar
          onExportPNG={exportPNG}
          onExportSVG={exportSVG}
          onExportJSON={exportJSON}
          onImportJSONFile={openJSONFile}
          onCopyImage={copyCanvasToClipboard}
          onStartPresentation={() => startPresentation(0)}
          centerContent={
            <FloatingDock
              onAddRectangle={addRectangle}
              onAddCircle={addCircle}
              onAddDiamond={addDiamond}
              onAddStickyNote={addStickyNote}
              onAddText={addText}
              onAddArrow={addArrow}
              onUploadImage={addImageFromURL}
              onUndo={undo}
              onRedo={redo}
              onTidyUp={tidyUp}
            />
          }
        />
      )}

      {/* Read-Only Lock Notice Banner (shown after 1-hour limit) */}
      {!isPresenting && <MeetingLimitBanner />}

      {/* "Follow Me" Presenter Mode Floating Banner */}
      <FollowBanner />

      {/* Canvas Viewport Container */}
      <div
        ref={containerRef}
        className="canvas-container-wrapper"
        tabIndex={0}
      />

      {/* Live Multiplayer Remote Cursors Overlay */}
      <RemoteCursors canvasVpt={canvasVpt} zoom={zoom} />

      {/* Real-Time Glowing Laser Pointer & Spotlight Overlay */}
      <LaserOverlay canvasVpt={canvasVpt} zoom={zoom} />

      {/* Disappearing Beginner Guide on Blank Canvas */}
      {!isPresenting && <QuickStartCard onSelectTemplate={applyTemplate} />}

      {/* Floating Contextual Toolbar above Selected Object */}
      {!isPresenting && (
        <ContextualToolbar
          onChangeFill={changeSelectedFill}
          onChangeStroke={changeSelectedStroke}
          onChangeStrokeWidth={changeSelectedStrokeWidth}
          onChangeStrokeStyle={changeSelectedStrokeStyle}
          onChangeFontSize={changeSelectedFontSize}
          onChangeFontFamily={changeSelectedFontFamily}
          onChangeTextAlign={changeSelectedTextAlign}
          onChangeArrowCurvature={changeSelectedArrowCurvature}
          onChangeArrowhead={changeSelectedArrowhead}
          onRenameFrame={renameSelectedFrame}
          onPresentFromFrame={(frameId) => startPresentation(frameId)}
          onEditText={editSelectedText}
          onDuplicate={duplicateSelected}
          onDelete={deleteSelected}
          onGroup={groupSelected}
          onUngroup={ungroupSelected}
          onTidyUp={tidyUp}
          onToggleRough={toggleSelectedRough}
        />
      )}

      {/* Interactive Page Scrollbars */}
      {!isPresenting && (
        <CanvasScrollbars
          canvasRef={canvasRef}
          canvasVpt={canvasVpt}
          zoom={zoom}
          onPanBy={panBy}
          onSetViewportPos={setViewportPos}
        />
      )}

      {/* Bottom-Right Interactive Chat & Canvas Minimap Stack */}
      {!isPresenting && (
        <div className="bottom-right-dock">
          <CanvasChat />
          <CanvasMinimap
            canvasRef={canvasRef}
            canvasVpt={canvasVpt}
            zoom={zoom}
            onPanTo={setViewportPos}
            onPanBy={panBy}
          />
        </div>
      )}

      {/* Bottom Viewport Zoom Controls */}
      {!isPresenting && (
        <CanvasControls
          onZoomIn={zoomIn}
          onZoomOut={zoomOut}
          onResetZoom={resetZoom}
          onFitToContent={() => fitToContent(2)}
        />
      )}

      {/* Presenter Control Bar (Active in Presentation Mode) */}
      <PresenterBar
        onPrevSlide={prevSlide}
        onNextSlide={nextSlide}
        onGoToSlide={animateToSlide}
        onToggleBroadcast={setBroadcastPresenting}
        onExit={stopPresentation}
      />

      {/* Modals & Sidebars */}
      {!isPresenting && (
        <>
          <ShapesPanel onInsertShape={addDrawioShape} />
          <ShareModal />
          <AIPromptModal onGenerateDiagram={handleGenerateAIDiagram} />
          <TemplatesModal onSelectTemplate={applyTemplate} />
          <WorkspacesModal />
          <MeetingLimitModal />
          <ImportJSONModal onConfirmImport={importJSONObjects} />
        </>
      )}
    </main>
  );
}

export function App() {
  const authRoute = useCanvasStore((state) => state.authRoute);
  const authToken = useCanvasStore((state) => state.authToken);
  const tickMeetingTimer = useCanvasStore((state) => state.tickMeetingTimer);
  const syncRouteFromLocation = useCanvasStore((state) => state.syncRouteFromLocation);
  const updateAuthUser = useCanvasStore((state) => state.updateAuthUser);
  const logout = useCanvasStore((state) => state.logout);

  const [hasEnteredBoard, setHasEnteredBoard] = useState(authRoute === 'board');

  useEffect(() => {
    if (authRoute === 'board') {
      setHasEnteredBoard(true);
    }
  }, [authRoute]);

  // Keep 1-hour free meeting countdown accurate every second
  useEffect(() => {
    tickMeetingTimer();
    const interval = window.setInterval(() => {
      tickMeetingTimer();
    }, 1000);
    return () => window.clearInterval(interval);
  }, [tickMeetingTimer]);

  // Support Browser Back/Forward across /b/:id, /login, /register
  useEffect(() => {
    window.addEventListener('popstate', syncRouteFromLocation);
    return () => window.removeEventListener('popstate', syncRouteFromLocation);
  }, [syncRouteFromLocation]);

  // Verify persisted session token once on app load
  useEffect(() => {
    if (!authToken) return;
    fetchMeRequest(authToken)
      .then(({ user }) => {
        if (user) {
          updateAuthUser(user);
        }
      })
      .catch((err) => {
        if (err?.message?.includes('401') || err?.message?.includes('Unauthorized')) {
          logout();
        }
      });
  }, [authToken, updateAuthUser, logout]);

  return (
    <>
      {(authRoute === 'login' || authRoute === 'register') && <AuthPages />}
      {authRoute === 'admin' && <AdminPage />}
      {(hasEnteredBoard || authRoute === 'board') && (
        <BoardWorkspace visible={authRoute === 'board'} />
      )}
    </>
  );
}

export default App;
