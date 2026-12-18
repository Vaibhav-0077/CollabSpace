import React, { useState } from 'react';
import { X, Copy, Check, Users, Shield, Eye, Pencil, Trash2 } from 'lucide-react';
import { useCanvasStore } from '../../store/canvasStore';
import { socketService } from '../../services/socketService';

export const ShareModal: React.FC = () => {
  const {
    isShareModalOpen,
    setIsShareModalOpen,
    boardId,
    nickname,
    setNickname,
    collaborators,
    mySocketId,
    isRoomHost,
    canEditBoard,
    userColor,
  } = useCanvasStore();

  const [copied, setCopied] = useState(false);
  const shareUrl = `${window.location.origin}/b/${boardId}`;

  if (!isShareModalOpen) return null;

  const otherCollaborators = Object.values(collaborators).filter(
    (c) => c.socketId !== mySocketId
  );

  const handleCopy = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="modal-overlay" onClick={() => setIsShareModalOpen(false)}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        {/* Modal Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ padding: '6px', borderRadius: '8px', background: 'var(--bg-active)', color: 'var(--accent-light)' }}>
              <Users size={18} />
            </div>
            <h3 style={{ fontSize: '16px', fontWeight: 700 }}>Share Board</h3>
          </div>
          <button
            type="button"
            className="dock-tool-btn"
            style={{ width: '28px', height: '28px' }}
            onClick={() => setIsShareModalOpen(false)}
          >
            <X size={16} />
          </button>
        </div>

        {/* Info Banner */}
        <div style={{ padding: '10px 14px', borderRadius: '8px', background: 'var(--bg-hover)', border: '1px solid var(--border-subtle)', marginBottom: '16px', fontSize: '13px', color: 'var(--text-secondary)', display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
          <Shield size={16} style={{ color: '#10b981', flexShrink: 0, marginTop: '2px' }} />
          <span>
            {isRoomHost ? (
              <>
                <strong>Protected Workspace:</strong> Invited collaborators join in{' '}
                <strong>View-Only</strong> mode by default. Only you can allow someone to edit below.
              </>
            ) : (
              <>
                <strong>Shared Board:</strong> Invited users join in{' '}
                <strong>View-Only</strong> mode by default until the host grants edit access.
              </>
            )}
          </span>
        </div>

        {/* Link Input & Copy Button */}
        <div style={{ marginBottom: '16px' }}>
          <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
            Board Invite Link
          </label>
          <div style={{ display: 'flex', gap: '8px' }}>
            <input
              type="text"
              readOnly
              value={shareUrl}
              style={{
                flex: 1,
                padding: '8px 12px',
                borderRadius: '8px',
                background: 'var(--bg-canvas)',
                border: '1px solid var(--border-subtle)',
                fontSize: '13px',
                color: 'var(--text-primary)',
              }}
            />
            <button
              type="button"
              onClick={handleCopy}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                background: copied ? '#10b981' : 'var(--accent-primary)',
                color: '#fff',
                fontWeight: 600,
                fontSize: '13px',
                gap: '6px',
              }}
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              <span>{copied ? 'Copied!' : 'Copy'}</span>
            </button>
          </div>
        </div>

        {/* Connected Collaborators & Access Controls */}
        <div style={{ marginBottom: '16px' }}>
          <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '8px' }}>
            People With Access ({otherCollaborators.length + 1})
          </label>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              maxHeight: '170px',
              overflowY: 'auto',
              padding: '8px',
              borderRadius: '8px',
              background: 'var(--bg-canvas)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            {/* Current User Row */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 6px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                <span
                  style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '50%',
                    backgroundColor: userColor || '#6366f1',
                    color: '#ffffff',
                    fontSize: '11px',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {nickname.charAt(0).toUpperCase()}
                </span>
                <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  {nickname} (You)
                </span>
              </div>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  padding: '3px 9px',
                  borderRadius: '9999px',
                  background: isRoomHost ? 'var(--bg-active)' : canEditBoard ? 'rgba(16, 185, 129, 0.14)' : 'rgba(245, 158, 11, 0.14)',
                  color: isRoomHost ? 'var(--accent-primary)' : canEditBoard ? '#10b981' : '#d97706',
                }}
              >
                {isRoomHost ? 'Host (Owner)' : canEditBoard ? 'Can Edit' : 'View Only'}
              </span>
            </div>

            {otherCollaborators.length === 0 ? (
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', padding: '6px', textAlign: 'center' }}>
                No collaborators connected yet. Share the link above to invite others.
              </div>
            ) : (
              otherCollaborators.map((collab) => (
                <div
                  key={collab.socketId}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    padding: '4px 6px',
                    borderTop: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <span
                      style={{
                        width: '24px',
                        height: '24px',
                        borderRadius: '50%',
                        backgroundColor: collab.color || '#8b5cf6',
                        color: '#ffffff',
                        fontSize: '11px',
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
                        fontSize: '13px',
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {collab.nickname}
                    </span>
                  </div>

                  {isRoomHost && !collab.isHost ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                      <button
                        type="button"
                        onClick={() =>
                          socketService.emitSetCollaboratorPermission(
                            collab.socketId,
                            !collab.canEdit
                          )
                        }
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          fontSize: '11.5px',
                          fontWeight: 700,
                          padding: '4px 10px',
                          borderRadius: '9999px',
                          border: '1px solid var(--border-medium)',
                          background: collab.canEdit
                            ? 'rgba(16, 185, 129, 0.14)'
                            : 'rgba(245, 158, 11, 0.12)',
                          color: collab.canEdit ? '#10b981' : '#d97706',
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                        title={
                          collab.canEdit
                            ? 'Click to restrict back to View-Only'
                            : 'Click to allow this collaborator to edit'
                        }
                      >
                        {collab.canEdit ? <Pencil size={11} /> : <Eye size={11} />}
                        <span>{collab.canEdit ? 'Can Edit' : 'View Only — Allow Edit'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => socketService.emitRemoveCollaborator(collab.socketId)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '26px',
                          height: '26px',
                          borderRadius: '50%',
                          border: '1px solid rgba(239, 68, 68, 0.35)',
                          background: 'rgba(239, 68, 68, 0.1)',
                          color: '#ef4444',
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                        title={`Remove ${collab.nickname} from board`}
                        aria-label={`Remove ${collab.nickname}`}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ) : (
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        padding: '3px 9px',
                        borderRadius: '9999px',
                        background: collab.isHost
                          ? 'var(--bg-active)'
                          : collab.canEdit
                          ? 'rgba(16, 185, 129, 0.12)'
                          : 'rgba(245, 158, 11, 0.12)',
                        color: collab.isHost
                          ? 'var(--accent-primary)'
                          : collab.canEdit
                          ? '#10b981'
                          : '#d97706',
                      }}
                    >
                      {collab.isHost ? 'Host' : collab.canEdit ? 'Can Edit' : 'View Only'}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Nickname Editor */}
        <div style={{ marginBottom: '8px' }}>
          <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
            Your Display Nickname
          </label>
          <input
            type="text"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="e.g. Alex"
            style={{
              width: '100%',
              padding: '8px 12px',
              borderRadius: '8px',
              background: 'var(--bg-canvas)',
              border: '1px solid var(--border-subtle)',
              fontSize: '13px',
              color: 'var(--text-primary)',
            }}
          />
        </div>
      </div>
    </div>
  );
};
