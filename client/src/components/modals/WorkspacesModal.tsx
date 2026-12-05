import React, { useEffect, useState } from 'react';
import {
  X,
  FolderOpen,
  Plus,
  Trash2,
  Pencil,
  Check,
  Database,
  Clock,
  Layers,
  ArrowUpRight,
  Loader2,
} from 'lucide-react';
import { useCanvasStore } from '../../store/canvasStore';
import {
  fetchWorkspacesRequest,
  createWorkspaceRequest,
  renameWorkspaceRequest,
  deleteWorkspaceRequest,
  type WorkspaceSummary,
} from '../../services/workspaceService';

function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

export const WorkspacesModal: React.FC = () => {
  const {
    isWorkspacesModalOpen,
    setIsWorkspacesModalOpen,
    authToken,
    authUser,
    boardId,
    switchBoard,
    setBoardTitle,
    navigateTo,
  } = useCanvasStore();

  const [boards, setBoards] = useState<WorkspaceSummary[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const [editingBoardId, setEditingBoardId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!isWorkspacesModalOpen || !authToken) return;
    let cancelled = false;

    const load = async () => {
      try {
        const list = await fetchWorkspacesRequest(authToken);
        if (!cancelled) {
          setBoards(list);
          setError(null);
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(err?.message || 'Failed to load workspaces.');
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void Promise.resolve().then(() => {
      if (cancelled) return;
      setIsLoading(true);
      setError(null);
      void load();
    });

    return () => {
      cancelled = true;
    };
  }, [isWorkspacesModalOpen, authToken]);

  useEffect(() => {
    if (!isWorkspacesModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsWorkspacesModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isWorkspacesModalOpen, setIsWorkspacesModalOpen]);

  if (!isWorkspacesModalOpen) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || isCreating) return;
    setIsCreating(true);
    setError(null);
    try {
      const created = await createWorkspaceRequest(authToken, newTitle.trim() || undefined);
      setNewTitle('');
      setBoards((prev) => [created, ...prev]);
      switchBoard(created.boardId, created.title);
    } catch (err: any) {
      setError(err?.message || 'Failed to create workspace.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleCommitRename = async (targetId: string) => {
    if (!authToken || !editingTitle.trim()) {
      setEditingBoardId(null);
      return;
    }
    try {
      const updated = await renameWorkspaceRequest(authToken, targetId, editingTitle.trim());
      setBoards((prev) =>
        prev.map((b) => (b.boardId === targetId ? { ...b, title: updated.title, updatedAt: updated.updatedAt } : b))
      );
      if (targetId === boardId) {
        setBoardTitle(updated.title);
      }
      setEditingBoardId(null);
    } catch (err: any) {
      setError(err?.message || 'Failed to rename workspace.');
    }
  };

  const handleDelete = async (targetId: string) => {
    if (!authToken) return;
    try {
      await deleteWorkspaceRequest(authToken, targetId);
      setBoards((prev) => prev.filter((b) => b.boardId !== targetId));
      setConfirmDeleteId(null);
    } catch (err: any) {
      setError(err?.message || 'Failed to delete workspace.');
    }
  };

  return (
    <div
      className="modal-overlay"
      onClick={() => setIsWorkspacesModalOpen(false)}
    >
      <div
        className="modal-content workspaces-modal glass-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="workspaces-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className="workspaces-icon-badge">
              <FolderOpen size={18} />
            </div>
            <div>
              <h2 className="workspaces-modal-title">My Workspaces</h2>
              <p className="workspaces-modal-subtitle">
                Saved diagrams for {authUser?.name || 'your account'} in <code>collabspaceDB</code>
              </p>
            </div>
          </div>

          <button
            type="button"
            className="dock-tool-btn"
            onClick={() => setIsWorkspacesModalOpen(false)}
            aria-label="Close Workspaces"
          >
            <X size={16} />
          </button>
        </div>

        {!authUser ? (
          <div className="workspaces-empty-state">
            <Database size={28} style={{ color: 'var(--accent-light)', opacity: 0.9 }} />
            <p>Sign in to save, rename, and revisit your diagrams across devices.</p>
            <button
              type="button"
              className="topbar-login-btn"
              onClick={() => {
                setIsWorkspacesModalOpen(false);
                navigateTo('login');
              }}
            >
              Sign In to Continue
            </button>
          </div>
        ) : (
          <>
            <form className="workspaces-create-bar" onSubmit={handleCreate}>
              <input
                type="text"
                className="workspaces-create-input"
                placeholder="New workspace name (e.g. Payments Architecture)..."
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                maxLength={80}
              />
              <button
                type="submit"
                className="workspaces-create-btn"
                disabled={isCreating}
              >
                {isCreating ? <Loader2 size={14} className="spin" /> : <Plus size={14} />}
                <span>New Diagram</span>
              </button>
            </form>

            {error && <div className="workspaces-error-banner">{error}</div>}

            <div className="workspaces-list">
              {isLoading ? (
                <div className="workspaces-empty-state">
                  <Loader2 size={22} className="spin" />
                  <span>Loading your saved diagrams...</span>
                </div>
              ) : boards.length === 0 ? (
                <div className="workspaces-empty-state">
                  <Layers size={26} style={{ color: 'var(--text-muted)' }} />
                  <p>No saved diagrams yet. Draw on this canvas or click New Diagram above!</p>
                </div>
              ) : (
                boards.map((b) => {
                  const isActive = b.boardId === boardId;
                  const isEditing = editingBoardId === b.boardId;
                  const isConfirmingDelete = confirmDeleteId === b.boardId;

                  return (
                    <div
                      key={b.boardId}
                      className={`workspace-card ${isActive ? 'is-active' : ''}`}
                    >
                      <div className="workspace-card-main">
                        {isEditing ? (
                          <div className="workspace-rename-row">
                            <input
                              type="text"
                              className="workspace-rename-input"
                              value={editingTitle}
                              autoFocus
                              maxLength={80}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') void handleCommitRename(b.boardId);
                                if (e.key === 'Escape') setEditingBoardId(null);
                              }}
                            />
                            <button
                              type="button"
                              className="workspace-action-btn confirm"
                              onClick={() => void handleCommitRename(b.boardId)}
                              title="Save title"
                            >
                              <Check size={14} />
                            </button>
                          </div>
                        ) : (
                          <div className="workspace-card-title-row">
                            <button
                              type="button"
                              className="workspace-card-title"
                              onClick={() => switchBoard(b.boardId, b.title)}
                              title={`Open ${b.title}`}
                            >
                              {b.title}
                            </button>
                            {isActive && <span className="workspace-active-pill">Current</span>}
                            {!b.isOwner && <span className="workspace-shared-pill">Shared</span>}
                          </div>
                        )}

                        <div className="workspace-card-meta">
                          <span>
                            <Layers size={11} /> {b.objectCount} {b.objectCount === 1 ? 'object' : 'objects'}
                          </span>
                          <span>
                            <Clock size={11} /> {formatRelativeTime(b.updatedAt)}
                          </span>
                        </div>
                      </div>

                      <div className="workspace-card-actions">
                        {!isActive && (
                          <button
                            type="button"
                            className="workspace-open-btn"
                            onClick={() => switchBoard(b.boardId, b.title)}
                            title="Open Workspace"
                          >
                            <span>Open</span>
                            <ArrowUpRight size={13} />
                          </button>
                        )}

                        {b.isOwner && !isEditing && (
                          <button
                            type="button"
                            className="workspace-action-btn"
                            onClick={() => {
                              setEditingBoardId(b.boardId);
                              setEditingTitle(b.title);
                              setConfirmDeleteId(null);
                            }}
                            title="Rename Workspace"
                          >
                            <Pencil size={13} />
                          </button>
                        )}

                        {b.isOwner && (
                          isConfirmingDelete ? (
                            <button
                              type="button"
                              className="workspace-action-btn danger confirm"
                              onClick={() => void handleDelete(b.boardId)}
                              title="Confirm delete workspace"
                            >
                              Delete?
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="workspace-action-btn danger"
                              onClick={() => setConfirmDeleteId(b.boardId)}
                              title="Delete Workspace"
                            >
                              <Trash2 size={13} />
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
