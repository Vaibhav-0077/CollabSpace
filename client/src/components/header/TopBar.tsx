import React, { useState, useEffect, useRef } from 'react';
import { 
  Share2, 
  Download, 
  Upload,
  Sun, 
  Moon,
  FileImage,
  FileCode,
  Copy,
  Check,
  Eye,
  PencilLine,
  Clock,
  Lock,
  LogIn,
  LogOut,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  ChevronDown,
  ExternalLink,
  Grid,
  FolderOpen,
  Presentation,
  Trash2
} from 'lucide-react';
import { useCanvasStore } from '../../store/canvasStore';
import { socketService } from '../../services/socketService';

interface TopBarProps {
  onExportPNG: () => void;
  onExportSVG: () => void;
  onExportJSON: () => void;
  onImportJSONFile: (file: File) => void;
  onCopyImage: () => Promise<boolean>;
  onStartPresentation: () => void;
  centerContent?: React.ReactNode;
}

export const TopBar: React.FC<TopBarProps> = ({ 
  onExportPNG,
  onExportSVG,
  onExportJSON,
  onImportJSONFile,
  onCopyImage,
  onStartPresentation,
  centerContent,
}) => {
  const [openMenu, setOpenMenu] = useState<'account' | 'export' | 'settings' | 'collaborators' | null>(null);
  const [copiedSuccess, setCopiedSuccess] = useState(false);

  const toggleMenu = (menu: 'account' | 'export' | 'settings' | 'collaborators') => {
    setOpenMenu((prev) => (prev === menu ? null : menu));
  };

  useEffect(() => {
    if (!openMenu) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      if (!target || !target.closest('[data-header-menu]')) {
        setOpenMenu(null);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  const handleCopy = async () => {
    const success = await onCopyImage();
    if (success) {
      setCopiedSuccess(true);
      setTimeout(() => setCopiedSuccess(false), 2000);
    }
  };

  const { 
    boardTitle, 
    setBoardTitle, 
    theme, 
    setTheme, 
    userColor,
    collaborators,
    mySocketId,
    isConnected,
    setIsShareModalOpen,
    followingSocketId,
    setFollowingSocketId,
    roughMode,
    toggleRoughMode,
    showGrid,
    toggleGrid,
    authUser,
    logout,
    navigateTo,
    createOwnBoard,
    remainingSeconds,
    isTimerLocked,
    isRoomHost,
    isEditLocked,
    setIsMeetingLimitModalOpen,
    setIsWorkspacesModalOpen,
  } = useCanvasStore();

  const renameTimeoutRef = useRef<number | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (renameTimeoutRef.current !== null) {
        window.clearTimeout(renameTimeoutRef.current);
      }
    };
  }, []);

  const commitBoardRename = (nextTitle: string) => {
    if (renameTimeoutRef.current !== null) {
      window.clearTimeout(renameTimeoutRef.current);
      renameTimeoutRef.current = null;
    }
    socketService.emitBoardRename(nextTitle);
  };

  const formatTimer = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const otherCollaborators =
    isConnected && mySocketId
      ? Object.values(collaborators).filter((c) => c.socketId !== mySocketId)
      : [];

  return (
    <header className="top-bar">
      {/* Left: Brand Identity, Editable Title & Connection Status */}
      <div className="top-bar-interactive top-bar-left">
        <button
          type="button"
          className="brand-badge"
          onClick={() => {
            setOpenMenu(null);
            if (!isRoomHost) {
              createOwnBoard();
            } else if (authUser) {
              setIsWorkspacesModalOpen(true);
            } else {
              createOwnBoard();
            }
          }}
          style={{ background: 'transparent', border: 'none', padding: 0, cursor: 'pointer' }}
          title={authUser ? 'Open My Workspaces / Start a New Board' : 'Start Your Own New Board'}
        >
          <div className="brand-full-logo-wrap">
            <img
              src="/collabspace-logo-full.png"
              alt="CollabSpace — Brainstorm, Sketch, Collaborate"
              className="brand-full-logo-img"
            />
          </div>
        </button>

        <div className="dock-divider" style={{ height: '16px' }} />

        {authUser && (
          <button
            type="button"
            className="dock-tool-btn topbar-icon-btn"
            onClick={() => {
              setOpenMenu(null);
              setIsWorkspacesModalOpen(true);
            }}
            title="My Saved Workspaces (collabspaceDB)"
            aria-label="My Saved Workspaces"
          >
            <FolderOpen size={15} />
          </button>
        )}

        <input
          type="text"
          className="board-title-input"
          value={boardTitle}
          readOnly={isEditLocked}
          onChange={(e) => {
            if (isEditLocked) return;
            const nextTitle = e.target.value;
            setBoardTitle(nextTitle);
            if (renameTimeoutRef.current !== null) {
              window.clearTimeout(renameTimeoutRef.current);
            }
            renameTimeoutRef.current = window.setTimeout(() => {
              socketService.emitBoardRename(nextTitle);
              renameTimeoutRef.current = null;
            }, 500);
          }}
          onBlur={() => {
            if (!isEditLocked) commitBoardRename(boardTitle);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !isEditLocked) {
              commitBoardRename(boardTitle);
              (e.currentTarget as HTMLInputElement).blur();
            }
          }}
          title={isEditLocked ? 'Board title locked (Read-Only)' : 'Click to rename board'}
        />

        {/* Live Multiplayer Status Indicator */}
        <div
          className="live-status-pill"
          style={{
            background: isConnected ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
            color: isConnected ? '#10b981' : '#ef4444',
          }}
          title={isConnected ? 'Connected to real-time sync server' : 'Disconnected from server'}
        >
          <span className={`status-dot ${isConnected ? 'live' : 'offline'}`} />
          <span className="live-status-label">{isConnected ? 'Live' : 'Offline'}</span>
        </div>
      </div>

      {/* Middle: Primary Drawing & Shapes Dock */}
      {centerContent && (
        <div className="top-bar-center">{centerContent}</div>
      )}

      {/* Right: Session Timer, Account, Share, Export & Canvas Preferences */}
      <div className="top-bar-interactive top-bar-right">
        {/* Remote Collaborator Avatars (max 2 icons + remaining count pill) */}
        {otherCollaborators.length > 0 && (
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', marginRight: '4px' }} data-header-menu>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              {otherCollaborators.slice(0, 2).map((collab) => {
                const isFollowing = followingSocketId === collab.socketId;
                return (
                  <button
                    type="button"
                    key={collab.socketId}
                    onClick={() => {
                      if (isFollowing) {
                        setFollowingSocketId(null);
                      } else {
                        setFollowingSocketId(collab.socketId);
                      }
                    }}
                    className={`collab-avatar-btn ${isFollowing ? 'is-following' : ''}`}
                    title={`${collab.nickname} (${collab.canEdit ? 'Can Edit' : 'View Only'}) — ${
                      isFollowing ? 'Stop following' : 'Click to follow view'
                    }`}
                    style={{
                      width: '26px',
                      height: '26px',
                      borderRadius: '50%',
                      backgroundColor: collab.color || '#8b5cf6',
                      color: '#ffffff',
                      fontSize: '11px',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      border: isFollowing ? '2px solid #ec4899' : '2px solid var(--bg-surface-solid)',
                      marginLeft: '-6px',
                      cursor: 'pointer',
                      position: 'relative',
                      padding: 0,
                      outline: 'none',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {collab.nickname.charAt(0).toUpperCase()}
                    {isFollowing && (
                      <span
                        style={{
                          position: 'absolute',
                          bottom: '-3px',
                          right: '-3px',
                          width: '12px',
                          height: '12px',
                          borderRadius: '50%',
                          backgroundColor: '#ec4899',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          border: '1px solid #ffffff',
                        }}
                      >
                        <Eye size={7} color="#ffffff" strokeWidth={3} />
                      </span>
                    )}
                  </button>
                );
              })}
              {otherCollaborators.length > 2 && (
                <button
                  type="button"
                  onClick={() => toggleMenu('collaborators')}
                  title={`${otherCollaborators.length} collaborators connected — Click to view all`}
                  style={{
                    width: '26px',
                    height: '26px',
                    borderRadius: '50%',
                    backgroundColor: openMenu === 'collaborators' ? 'var(--accent-primary)' : 'var(--bg-hover)',
                    color: openMenu === 'collaborators' ? '#ffffff' : 'var(--text-primary)',
                    fontSize: '10.5px',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: '2px solid var(--bg-surface-solid)',
                    marginLeft: '-6px',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  +{otherCollaborators.length - 2}
                </button>
              )}
            </div>

            {openMenu === 'collaborators' && (
              <div
                className="export-dropdown-menu glass-panel"
                style={{ minWidth: '255px', right: 0, left: 'auto' }}
                role="menu"
              >
                <div className="export-menu-header">
                  Active Collaborators ({otherCollaborators.length})
                </div>
                {otherCollaborators.map((collab) => {
                  const isFollowing = followingSocketId === collab.socketId;
                  return (
                    <div
                      key={collab.socketId}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        padding: '6px 10px',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setFollowingSocketId(isFollowing ? null : collab.socketId)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          background: 'transparent',
                          border: 'none',
                          padding: 0,
                          color: 'var(--text-primary)',
                          cursor: 'pointer',
                          flex: 1,
                          minWidth: 0,
                          textAlign: 'left',
                        }}
                        title={isFollowing ? 'Stop following' : 'Click to follow cursor/view'}
                      >
                        <span
                          style={{
                            width: '22px',
                            height: '22px',
                            borderRadius: '50%',
                            backgroundColor: collab.color || '#8b5cf6',
                            color: '#ffffff',
                            fontSize: '10px',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {collab.nickname.charAt(0).toUpperCase()}
                        </span>
                        <span
                          style={{
                            fontSize: '12px',
                            fontWeight: 600,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {collab.nickname}
                        </span>
                      </button>

                      {isRoomHost && !collab.isHost ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
                          <button
                            type="button"
                            onClick={() =>
                              socketService.emitSetCollaboratorPermission(
                                collab.socketId,
                                !collab.canEdit
                              )
                            }
                            style={{
                              fontSize: '10.5px',
                              fontWeight: 700,
                              padding: '3px 8px',
                              borderRadius: '9999px',
                              border: '1px solid var(--border-medium)',
                              background: collab.canEdit
                                ? 'rgba(16, 185, 129, 0.16)'
                                : 'rgba(245, 158, 11, 0.14)',
                              color: collab.canEdit ? '#10b981' : '#d97706',
                              cursor: 'pointer',
                              flexShrink: 0,
                            }}
                          >
                            {collab.canEdit ? 'Can Edit' : 'View Only'}
                          </button>

                          <button
                            type="button"
                            onClick={() => socketService.emitRemoveCollaborator(collab.socketId)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              width: '22px',
                              height: '22px',
                              borderRadius: '50%',
                              border: '1px solid rgba(239, 68, 68, 0.32)',
                              background: 'rgba(239, 68, 68, 0.1)',
                              color: '#ef4444',
                              cursor: 'pointer',
                              flexShrink: 0,
                            }}
                            title={`Remove ${collab.nickname} from board`}
                            aria-label={`Remove ${collab.nickname}`}
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      ) : (
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 600,
                            color: collab.canEdit ? '#10b981' : 'var(--text-muted)',
                            flexShrink: 0,
                          }}
                        >
                          {collab.isHost ? 'Host' : collab.canEdit ? 'Can Edit' : 'View Only'}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 1-Hour Meeting Timer / Authenticated Status Pill */}
        {authUser ? (
          <div style={{ position: 'relative' }} data-header-menu>
            <button
              type="button"
              className={`topbar-account-btn ${openMenu === 'account' ? 'active' : ''}`}
              onClick={() => toggleMenu('account')}
              aria-expanded={openMenu === 'account'}
              aria-haspopup="menu"
              title={`${authUser.name} (${authUser.email}) — Unlimited editing`}
            >
              <span
                className="topbar-account-avatar"
                style={{ backgroundColor: userColor }}
              >
                {authUser.name.charAt(0).toUpperCase()}
              </span>
              <span className="topbar-account-name">{authUser.name}</span>
              <ChevronDown
                size={13}
                className={`topbar-chevron ${openMenu === 'account' ? 'rotated' : ''}`}
              />
            </button>

            {openMenu === 'account' && (
              <div className="export-dropdown-menu glass-panel topbar-account-menu" role="menu">
                <div className="topbar-account-header">
                  <div className="topbar-account-identity">
                    <span className="export-item-title">{authUser.name}</span>
                    <span className="export-item-desc">{authUser.email}</span>
                  </div>
                  <span className="meeting-timer-pill unlocked topbar-account-status">
                    <ShieldCheck size={12} />
                    <span>{authUser.role === 'admin' ? 'Admin' : 'Unlimited'}</span>
                  </span>
                </div>

                <div className="export-menu-divider" />

                {authUser.role === 'admin' && (
                  <button
                    type="button"
                    className="export-menu-item"
                    role="menuitem"
                    onClick={() => {
                      setOpenMenu(null);
                      navigateTo('admin');
                    }}
                  >
                    <Shield size={15} style={{ color: '#6366f1', flexShrink: 0 }} />
                    <div className="export-item-text">
                      <span className="export-item-title">Admin Panel</span>
                      <span className="export-item-desc">Users, boards &amp; system overview</span>
                    </div>
                  </button>
                )}

                <button
                  type="button"
                  className="export-menu-item"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenu(null);
                    setIsWorkspacesModalOpen(true);
                  }}
                >
                  <FolderOpen size={15} style={{ color: '#818cf8', flexShrink: 0 }} />
                  <div className="export-item-text">
                    <span className="export-item-title">My Workspaces</span>
                    <span className="export-item-desc">Open, create &amp; manage boards</span>
                  </div>
                </button>

                <button
                  type="button"
                  className="export-menu-item topbar-danger-item"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenu(null);
                    logout();
                  }}
                >
                  <LogOut size={15} style={{ flexShrink: 0 }} />
                  <div className="export-item-text">
                    <span className="export-item-title">Sign Out</span>
                    <span className="export-item-desc">Switch back to guest session</span>
                  </div>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="topbar-account-group">
            <button
              type="button"
              className={`meeting-timer-pill ${
                isTimerLocked
                  ? 'expired'
                  : remainingSeconds <= 300
                  ? 'warning'
                  : ''
              }`}
              onClick={() =>
                isTimerLocked ? setIsMeetingLimitModalOpen(true) : navigateTo('login')
              }
              title={
                isTimerLocked
                  ? '1-hour free limit completed — Click to Log In and continue editing'
                  : 'Free guest session timer (1 hour max) — Log In anytime for unlimited access'
              }
            >
              {isTimerLocked ? <Lock size={12} /> : <Clock size={12} />}
              <span>{isTimerLocked ? '00:00 Locked' : formatTimer(remainingSeconds)}</span>
            </button>

            <button
              type="button"
              className="topbar-login-btn"
              onClick={() => navigateTo('login')}
              title="Log In or Create Free Account"
            >
              <LogIn size={13} />
              <span>Login</span>
            </button>
          </div>
        )}

        <div className="dock-divider" style={{ height: '20px' }} />

        {/* Collaboration: Present, Share & Export */}
        <button
          type="button"
          className="topbar-present-btn"
          onClick={onStartPresentation}
          title="Start Slide Presentation Mode"
        >
          <Presentation size={14} />
          <span>Present</span>
        </button>

        <button
          type="button"
          className="topbar-share-btn"
          onClick={() => setIsShareModalOpen(true)}
          title="Share Board Invite Link"
        >
          <Share2 size={14} />
          <span>Share</span>
          {otherCollaborators.length > 0 && (
            <span className="topbar-share-count">{otherCollaborators.length + 1}</span>
          )}
        </button>

        {/* Export Dropdown Menu */}
        <div style={{ position: 'relative' }} data-header-menu>
          <button
            type="button"
            className={`dock-tool-btn topbar-icon-btn ${openMenu === 'export' ? 'active' : ''}`}
            onClick={() => toggleMenu('export')}
            aria-expanded={openMenu === 'export'}
            aria-haspopup="menu"
            title="Export & Open JSON"
          >
            <Download size={15} />
          </button>

          <input
            ref={jsonInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) {
                onImportJSONFile(file);
              }
            }}
          />

          {openMenu === 'export' && (
            <div className="export-dropdown-menu glass-panel" role="menu">
              <div className="export-menu-header">Save &amp; Open</div>

              <button
                type="button"
                className="export-menu-item"
                role="menuitem"
                onClick={() => {
                  onExportPNG();
                  setOpenMenu(null);
                }}
              >
                <FileImage size={15} style={{ color: '#818cf8', flexShrink: 0 }} />
                <div className="export-item-text">
                  <span className="export-item-title">PNG Image</span>
                  <span className="export-item-desc">2x Retina raster (standard)</span>
                </div>
              </button>

              <button
                type="button"
                className="export-menu-item"
                role="menuitem"
                onClick={() => {
                  onExportSVG();
                  setOpenMenu(null);
                }}
              >
                <FileCode size={15} style={{ color: '#38bdf8', flexShrink: 0 }} />
                <div className="export-item-text">
                  <span className="export-item-title">Vector SVG</span>
                  <span className="export-item-desc">Infinite zoom vector graphic</span>
                </div>
              </button>

              <button
                type="button"
                className="export-menu-item"
                role="menuitem"
                onClick={handleCopy}
              >
                {copiedSuccess ? (
                  <Check size={15} style={{ color: '#10b981', flexShrink: 0 }} />
                ) : (
                  <Copy size={15} style={{ color: '#f59e0b', flexShrink: 0 }} />
                )}
                <div className="export-item-text">
                  <span className="export-item-title">
                    {copiedSuccess ? 'Copied to Clipboard!' : 'Copy to Clipboard'}
                  </span>
                  <span className="export-item-desc">Paste directly into docs & chat</span>
                </div>
              </button>

              <div className="export-menu-divider" />

              <button
                type="button"
                className="export-menu-item"
                role="menuitem"
                onClick={() => {
                  onExportJSON();
                  setOpenMenu(null);
                }}
              >
                <Download size={15} style={{ color: '#ec4899', flexShrink: 0 }} />
                <div className="export-item-text">
                  <span className="export-item-title">Project JSON</span>
                  <span className="export-item-desc">Save editable .json file to PC</span>
                </div>
              </button>

              <button
                type="button"
                className={`export-menu-item ${isEditLocked ? 'dock-tool-locked' : ''}`}
                role="menuitem"
                disabled={isEditLocked}
                onClick={() => {
                  setOpenMenu(null);
                  jsonInputRef.current?.click();
                }}
              >
                <Upload size={15} style={{ color: '#10b981', flexShrink: 0 }} />
                <div className="export-item-text">
                  <span className="export-item-title">Open Project JSON</span>
                  <span className="export-item-desc">
                    {isEditLocked ? 'View-only mode' : 'Load saved .json file from PC'}
                  </span>
                </div>
              </button>
            </div>
          )}
        </div>

        {/* Workspace Settings & Links Dropdown */}
        <div style={{ position: 'relative' }} data-header-menu>
          <button
            type="button"
            className={`dock-tool-btn topbar-icon-btn ${openMenu === 'settings' ? 'active' : ''}`}
            onClick={() => toggleMenu('settings')}
            aria-expanded={openMenu === 'settings'}
            aria-haspopup="menu"
            title="Workspace Preferences & Links"
            style={{ position: 'relative' }}
          >
            <SlidersHorizontal size={15} />
            {roughMode && <span className="settings-active-dot" aria-hidden="true" />}
          </button>

          {openMenu === 'settings' && (
            <div className="export-dropdown-menu glass-panel topbar-settings-menu" role="menu">
              <div className="export-menu-header">Workspace Settings</div>

              <button
                type="button"
                className="export-menu-item topbar-setting-row"
                role="menuitemcheckbox"
                aria-checked={roughMode}
                onClick={toggleRoughMode}
              >
                <PencilLine
                  size={15}
                  style={{ color: roughMode ? '#f59e0b' : 'var(--text-secondary)', flexShrink: 0 }}
                />
                <div className="export-item-text">
                  <span className="export-item-title">Sketchy Style</span>
                  <span className="export-item-desc">
                    {roughMode ? 'Rough.js hand-drawn strokes' : 'Crisp architect geometry'}
                  </span>
                </div>
                <span className={`topbar-switch ${roughMode ? 'on' : ''}`}>
                  <span className="topbar-switch-thumb" />
                </span>
              </button>

              <div className="topbar-theme-picker" role="group" aria-label="Appearance Mode">
                <div className="topbar-theme-header">
                  <span className="export-item-title">Appearance</span>
                  <span className="export-item-desc">Choose Light or Dark canvas</span>
                </div>
                <div className="topbar-theme-options">
                  <button
                    type="button"
                    className={`topbar-theme-opt ${theme === 'light' ? 'active' : ''}`}
                    aria-pressed={theme === 'light'}
                    onClick={() => setTheme('light')}
                  >
                    <Sun size={14} style={{ color: theme === 'light' ? '#f59e0b' : 'currentColor' }} />
                    <span>Light Mode</span>
                  </button>
                  <button
                    type="button"
                    className={`topbar-theme-opt ${theme === 'dark' ? 'active' : ''}`}
                    aria-pressed={theme === 'dark'}
                    onClick={() => setTheme('dark')}
                  >
                    <Moon size={14} style={{ color: theme === 'dark' ? '#818cf8' : 'currentColor' }} />
                    <span>Dark Mode</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                className="export-menu-item topbar-setting-row"
                role="menuitemcheckbox"
                aria-checked={showGrid}
                onClick={toggleGrid}
              >
                <Grid
                  size={15}
                  style={{ color: showGrid ? '#10b981' : 'var(--text-secondary)', flexShrink: 0 }}
                />
                <div className="export-item-text">
                  <span className="export-item-title">Dot Grid</span>
                  <span className="export-item-desc">
                    {showGrid ? 'Alignment dots visible' : 'Blank canvas background'}
                  </span>
                </div>
                <span className={`topbar-switch ${showGrid ? 'on' : ''}`}>
                  <span className="topbar-switch-thumb" />
                </span>
              </button>

              <div className="export-menu-divider" />

              <a
                href="https://github.com/Vaibhav-0077/CollabSpace"
                target="_blank"
                rel="noopener noreferrer"
                className="export-menu-item"
                role="menuitem"
                onClick={() => setOpenMenu(null)}
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  style={{ color: 'var(--text-secondary)', flexShrink: 0 }}
                >
                  <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
                </svg>
                <div className="export-item-text">
                  <span className="export-item-title">GitHub Repository</span>
                  <span className="export-item-desc">Source code & releases</span>
                </div>
                <ExternalLink size={13} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
              </a>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
