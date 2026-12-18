import React from 'react';
import { Lock, Clock, LogIn, UserPlus, Eye, Plus, FolderOpen, X } from 'lucide-react';
import { useCanvasStore } from '../../store/canvasStore';

export const MeetingLimitBanner: React.FC = () => {
  const isEditLocked = useCanvasStore((s) => s.isEditLocked);
  const canEditBoard = useCanvasStore((s) => s.canEditBoard);
  const isTimerLocked = useCanvasStore((s) => s.isTimerLocked);
  const authUser = useCanvasStore((s) => s.authUser);
  const roomNotice = useCanvasStore((s) => s.roomNotice);
  const navigateTo = useCanvasStore((s) => s.navigateTo);
  const createOwnBoard = useCanvasStore((s) => s.createOwnBoard);
  const setIsWorkspacesModalOpen = useCanvasStore((s) => s.setIsWorkspacesModalOpen);
  const setRoomNotice = useCanvasStore((s) => s.setRoomNotice);

  if (roomNotice) {
    return (
      <div className="meeting-lock-banner glass-panel" role="status">
        <div className="meeting-lock-banner-text">
          <Lock size={14} style={{ color: '#f59e0b', flexShrink: 0 }} />
          <span>{roomNotice}</span>
        </div>
        <button
          type="button"
          className="meeting-lock-login-btn"
          onClick={() => setRoomNotice(null)}
          aria-label="Dismiss notice"
        >
          <X size={13} />
          <span>Dismiss</span>
        </button>
      </div>
    );
  }

  if (!isEditLocked) return null;

  if (!canEditBoard) {
    return (
      <div className="meeting-lock-banner glass-panel" role="status">
        <div className="meeting-lock-banner-text">
          <Eye size={14} style={{ color: '#f59e0b', flexShrink: 0 }} />
          <span>
            <strong>View-Only Mode</strong> — Only the workspace host can allow you to edit
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {authUser && (
            <button
              type="button"
              className="meeting-lock-login-btn"
              onClick={() => setIsWorkspacesModalOpen(true)}
            >
              <FolderOpen size={13} />
              <span>My Workspaces</span>
            </button>
          )}
          <button
            type="button"
            className="meeting-lock-login-btn"
            onClick={() => createOwnBoard()}
          >
            <Plus size={13} />
            <span>New My Board</span>
          </button>
        </div>
      </div>
    );
  }

  if (!isTimerLocked) return null;

  return (
    <div className="meeting-lock-banner glass-panel" role="status">
      <div className="meeting-lock-banner-text">
        <Lock size={14} style={{ color: '#f87171', flexShrink: 0 }} />
        <span>
          <strong>1-Hour Free Meeting Limit Completed</strong> — Read-only viewing enabled
        </span>
      </div>

      <button
        type="button"
        className="meeting-lock-login-btn"
        onClick={() => navigateTo('login')}
      >
        <LogIn size={13} />
        <span>Log In to Continue</span>
      </button>
    </div>
  );
};

export const MeetingLimitModal: React.FC = () => {
  const {
    isMeetingLimitModalOpen,
    setIsMeetingLimitModalOpen,
    isTimerLocked,
    authUser,
    navigateTo,
  } = useCanvasStore();

  if (!isMeetingLimitModalOpen || !isTimerLocked || authUser) return null;

  return (
    <div className="modal-overlay" onClick={() => setIsMeetingLimitModalOpen(false)}>
      <div
        className="modal-content limit-modal-content"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Hero Icon */}
        <div className="limit-modal-hero">
          <div className="limit-modal-icon-ring">
            <Clock size={26} style={{ color: '#f59e0b' }} />
          </div>
          <span className="limit-modal-badge">
            <Lock size={11} /> Free Session Limit Reached
          </span>
        </div>

        <h3 className="limit-modal-title">1-Hour Meeting Timer Completed</h3>
        <p className="limit-modal-desc">
          Your 1-hour free guest collaboration session has ended. All shapes, notes, and diagrams
          remain safely preserved in <strong>read-only mode</strong>. Log in to resume editing
          immediately with unlimited session time.
        </p>

        <div className="limit-modal-actions">
          <button
            type="button"
            className="auth-submit-btn"
            onClick={() => {
              setIsMeetingLimitModalOpen(false);
              navigateTo('login');
            }}
          >
            <LogIn size={16} />
            <span>Log In to Continue Editing</span>
          </button>

          <button
            type="button"
            className="limit-secondary-btn"
            onClick={() => {
              setIsMeetingLimitModalOpen(false);
              navigateTo('register');
            }}
          >
            <UserPlus size={15} />
            <span>Create Free Account</span>
          </button>

          <button
            type="button"
            className="limit-view-only-btn"
            onClick={() => setIsMeetingLimitModalOpen(false)}
          >
            <Eye size={14} />
            <span>Continue Viewing Board (Read-Only)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
