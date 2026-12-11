import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  Database,
  Eye,
  LayoutGrid,
  Loader2,
  LogIn,
  MessageSquare,
  Moon,
  RefreshCw,
  Search,
  Server,
  Shield,
  ShieldAlert,
  Sparkles,
  Sun,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useCanvasStore } from '../../store/canvasStore';
import {
  deleteAdminBoardRequest,
  deleteAdminMessageRequest,
  deleteAdminUserRequest,
  fetchAdminBoardDetailsRequest,
  fetchAdminBoardsRequest,
  fetchAdminOverviewRequest,
  fetchAdminUsersRequest,
  updateAdminUserRequest,
  type AdminBoardDetails,
  type AdminBoardItem,
  type AdminOverviewResponse,
  type AdminUserItem,
} from '../../services/adminService';

type AdminTab = 'overview' | 'users' | 'boards';

function formatRelativeTime(ts?: number): string {
  if (!ts) return '—';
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

function formatUptime(totalSec: number): string {
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export const AdminPage: React.FC = () => {
  const {
    authRoute,
    authToken,
    authUser,
    theme,
    toggleTheme,
    showGrid,
    navigateTo,
    switchBoard,
    logout,
  } = useCanvasStore();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [boards, setBoards] = useState<AdminBoardItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'all' | 'admins' | 'users' | 'suspended'>('all');
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  const [boardSearch, setBoardSearch] = useState('');
  const [liveOnly, setLiveOnly] = useState(false);
  const [confirmDeleteBoardId, setConfirmDeleteBoardId] = useState<string | null>(null);

  const [inspectedBoard, setInspectedBoard] = useState<AdminBoardDetails | null>(null);
  const [isInspectLoading, setIsInspectLoading] = useState(false);

  const isAdmin = Boolean(authToken && authUser?.role === 'admin');

  const loadAllAdminData = useCallback(async () => {
    if (!authToken || authUser?.role !== 'admin') return;
    setIsLoading(true);
    setError(null);
    try {
      const [ov, userList, boardList] = await Promise.all([
        fetchAdminOverviewRequest(authToken),
        fetchAdminUsersRequest(authToken),
        fetchAdminBoardsRequest(authToken),
      ]);
      setOverview(ov);
      setUsers(userList);
      setBoards(boardList);
    } catch (err: any) {
      setError(err?.message || 'Failed to load admin console data.');
    } finally {
      setIsLoading(false);
    }
  }, [authToken, authUser?.role]);

  useEffect(() => {
    if (authRoute !== 'admin' || !isAdmin) return;
    void Promise.resolve().then(() => loadAllAdminData());
  }, [authRoute, isAdmin, loadAllAdminData]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userFilter === 'admins' && u.role !== 'admin') return false;
      if (userFilter === 'users' && u.role !== 'user') return false;
      if (userFilter === 'suspended' && !u.isSuspended) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, userFilter]);

  const filteredBoards = useMemo(() => {
    const q = boardSearch.trim().toLowerCase();
    return boards.filter((b) => {
      if (liveOnly && b.onlineCount === 0) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.boardId.toLowerCase().includes(q) ||
        (b.ownerName || '').toLowerCase().includes(q) ||
        (b.ownerEmail || '').toLowerCase().includes(q)
      );
    });
  }, [boards, boardSearch, liveOnly]);

  if (authRoute !== 'admin') return null;

  const handleToggleUserRole = async (target: AdminUserItem) => {
    if (!authToken) return;
    const nextRole = target.role === 'admin' ? 'user' : 'admin';
    try {
      const updated = await updateAdminUserRequest(authToken, target.id, { role: nextRole });
      setUsers((prev) =>
        prev.map((u) => (u.id === target.id ? { ...u, role: updated.role || nextRole } : u))
      );
      void loadAllAdminData();
    } catch (err: any) {
      setError(err?.message || 'Unable to change user role.');
    }
  };

  const handleToggleSuspend = async (target: AdminUserItem) => {
    if (!authToken) return;
    const nextSuspended = !target.isSuspended;
    try {
      const updated = await updateAdminUserRequest(authToken, target.id, {
        isSuspended: nextSuspended,
      });
      setUsers((prev) =>
        prev.map((u) =>
          u.id === target.id ? { ...u, isSuspended: Boolean(updated.isSuspended) } : u
        )
      );
      void loadAllAdminData();
    } catch (err: any) {
      setError(err?.message || 'Unable to update user status.');
    }
  };

  const handleDeleteUser = async (targetId: string) => {
    if (!authToken) return;
    try {
      await deleteAdminUserRequest(authToken, targetId);
      setUsers((prev) => prev.filter((u) => u.id !== targetId));
      setConfirmDeleteUserId(null);
      void loadAllAdminData();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete user.');
    }
  };

  const handleInspectBoard = async (roomId: string) => {
    if (!authToken) return;
    setIsInspectLoading(true);
    setError(null);
    try {
      const details = await fetchAdminBoardDetailsRequest(authToken, roomId);
      setInspectedBoard(details);
    } catch (err: any) {
      setError(err?.message || 'Failed to inspect room details.');
    } finally {
      setIsInspectLoading(false);
    }
  };

  const handleDeleteBoard = async (roomId: string) => {
    if (!authToken) return;
    try {
      await deleteAdminBoardRequest(authToken, roomId);
      setBoards((prev) => prev.filter((b) => b.boardId !== roomId));
      setConfirmDeleteBoardId(null);
      if (inspectedBoard?.boardId === roomId) {
        setInspectedBoard(null);
      }
      void loadAllAdminData();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete board.');
    }
  };

  const handleDeleteMessage = async (roomId: string, messageId: string) => {
    if (!authToken) return;
    try {
      await deleteAdminMessageRequest(authToken, roomId, messageId);
      setInspectedBoard((prev) =>
        prev
          ? {
              ...prev,
              messages: prev.messages.filter((m) => m.id !== messageId),
            }
          : null
      );
      setBoards((prev) =>
        prev.map((b) =>
          b.boardId === roomId
            ? { ...b, messageCount: Math.max(0, b.messageCount - 1) }
            : b
        )
      );
    } catch (err: any) {
      setError(err?.message || 'Failed to delete chat message.');
    }
  };

  const bgGrid = showGrid
    ? {
        backgroundImage: `radial-gradient(var(--grid-dot) 1.5px, transparent 1.5px)`,
        backgroundSize: '24px 24px',
      }
    : {};

  return (
    <div className="admin-page-shell" style={bgGrid}>
      {/* Sticky Top Header */}
      <header className="admin-top-header glass-panel">
        <div className="admin-header-left">
          <button
            type="button"
            className="auth-back-btn glass-panel"
            onClick={() => navigateTo('board')}
          >
            <ArrowLeft size={15} />
            <span>Back to Board</span>
          </button>

          <div className="admin-brand-pill">
            <Shield size={16} style={{ color: '#6366f1' }} />
            <span>CollabSpace Admin</span>
          </div>
        </div>

        <div className="admin-header-right">
          {isAdmin && (
            <button
              type="button"
              className="admin-refresh-btn"
              onClick={() => void loadAllAdminData()}
              disabled={isLoading}
              title="Refresh admin statistics"
            >
              <RefreshCw size={14} className={isLoading ? 'spin' : ''} />
              <span>Refresh</span>
            </button>
          )}

          <button
            type="button"
            className="dock-tool-btn glass-panel"
            style={{ width: '36px', height: '36px' }}
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          {authUser && (
            <button
              type="button"
              className="admin-signout-btn"
              onClick={() => {
                logout();
                navigateTo('board');
              }}
            >
              Sign Out
            </button>
          )}
        </div>
      </header>

      {/* Main Content Body */}
      <div className="admin-container">
        {!authUser ? (
          <div className="admin-guard-card glass-panel">
            <div className="admin-guard-icon">
              <Shield size={28} style={{ color: '#6366f1' }} />
            </div>
            <h2>Administrator Sign-In Required</h2>
            <p>Sign in with an administrator account to access platform metrics, user controls, and board moderation.</p>
            <button
              type="button"
              className="topbar-login-btn"
              onClick={() => navigateTo('login')}
            >
              <LogIn size={14} />
              <span>Go to Sign In</span>
            </button>
          </div>
        ) : !isAdmin ? (
          <div className="admin-guard-card glass-panel">
            <div className="admin-guard-icon danger">
              <ShieldAlert size={28} style={{ color: '#ef4444' }} />
            </div>
            <h2>403 — Admin Access Required</h2>
            <p>
              Signed in as <strong>{authUser.email}</strong>. This account has standard user permissions and cannot access the CollabSpace Admin Panel.
            </p>
            <button
              type="button"
              className="topbar-login-btn"
              onClick={() => navigateTo('board')}
            >
              <ArrowLeft size={14} />
              <span>Return to Whiteboard</span>
            </button>
          </div>
        ) : (
          <>
            {/* Navigation Tabs */}
            <div className="admin-tabs-bar glass-panel">
              <button
                type="button"
                className={`admin-tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
                onClick={() => setActiveTab('overview')}
              >
                <Activity size={15} />
                <span>Overview &amp; System</span>
              </button>
              <button
                type="button"
                className={`admin-tab-btn ${activeTab === 'users' ? 'active' : ''}`}
                onClick={() => setActiveTab('users')}
              >
                <Users size={15} />
                <span>Users ({users.length})</span>
              </button>
              <button
                type="button"
                className={`admin-tab-btn ${activeTab === 'boards' ? 'active' : ''}`}
                onClick={() => setActiveTab('boards')}
              >
                <LayoutGrid size={15} />
                <span>Boards &amp; Live Rooms ({boards.length})</span>
              </button>
            </div>

            {error && (
              <div className="admin-error-banner" role="alert">
                <AlertCircle size={15} />
                <span>{error}</span>
                <button type="button" onClick={() => setError(null)} aria-label="Dismiss error">
                  <X size={14} />
                </button>
              </div>
            )}

            {/* TAB 1: OVERVIEW */}
            {activeTab === 'overview' && (
              <div className="admin-section-stack">
                <div className="admin-kpi-grid">
                  <div className="admin-kpi-card glass-panel">
                    <div className="admin-kpi-head">
                      <span>Total Users</span>
                      <Users size={16} style={{ color: '#6366f1' }} />
                    </div>
                    <div className="admin-kpi-val">{overview?.counts.users ?? users.length}</div>
                    <div className="admin-kpi-sub">
                      {overview?.counts.admins ?? 1} admin · {overview?.counts.suspendedUsers ?? 0} suspended
                    </div>
                  </div>

                  <div className="admin-kpi-card glass-panel">
                    <div className="admin-kpi-head">
                      <span>Total Workspaces</span>
                      <LayoutGrid size={16} style={{ color: '#0ea5e9' }} />
                    </div>
                    <div className="admin-kpi-val">{overview?.counts.boards ?? boards.length}</div>
                    <div className="admin-kpi-sub">Persisted &amp; active rooms</div>
                  </div>

                  <div className="admin-kpi-card glass-panel">
                    <div className="admin-kpi-head">
                      <span>Live Rooms Online</span>
                      <Activity size={16} style={{ color: '#10b981' }} />
                    </div>
                    <div className="admin-kpi-val">{overview?.counts.liveRooms ?? 0}</div>
                    <div className="admin-kpi-sub">
                      {overview?.counts.liveUsers ?? 0} active connected sockets
                    </div>
                  </div>

                  <div className="admin-kpi-card glass-panel">
                    <div className="admin-kpi-head">
                      <span>Canvas &amp; Chat Data</span>
                      <MessageSquare size={16} style={{ color: '#f59e0b' }} />
                    </div>
                    <div className="admin-kpi-val">{overview?.counts.objects ?? 0}</div>
                    <div className="admin-kpi-sub">
                      Shapes · {overview?.counts.messages ?? 0} chat messages
                    </div>
                  </div>
                </div>

                {/* System Health Panel */}
                <div className="admin-health-panel glass-panel">
                  <div className="admin-panel-title-row">
                    <Server size={16} style={{ color: '#6366f1' }} />
                    <h3>Infrastructure &amp; Service Health</h3>
                  </div>

                  <div className="admin-health-grid">
                    <div className="admin-health-item">
                      <div className="admin-health-label">
                        <Database size={14} />
                        <span>MongoDB Storage ({overview?.system.database.dbName || 'collabspaceDB'})</span>
                      </div>
                      <span
                        className={`admin-status-pill ${
                          overview?.system.database.connected ? 'ok' : 'warn'
                        }`}
                      >
                        {overview?.system.database.connected ? 'Connected' : 'Fallback Mode'}
                      </span>
                      <p className="admin-health-note">{overview?.system.database.message || 'Checking...'}</p>
                    </div>

                    <div className="admin-health-item">
                      <div className="admin-health-label">
                        <Sparkles size={14} />
                        <span>Google Gemini AI Engine</span>
                      </div>
                      <span
                        className={`admin-status-pill ${
                          overview?.system.ai.configured ? 'ok' : 'warn'
                        }`}
                      >
                        {overview?.system.ai.configured ? 'API Key Configured' : 'Offline Local Fallback'}
                      </span>
                      <p className="admin-health-note">
                        Multi-model failover cascade with automatic local topology fallback
                      </p>
                    </div>

                    <div className="admin-health-item">
                      <div className="admin-health-label">
                        <CheckCircle2 size={14} />
                        <span>Server Runtime &amp; Policies</span>
                      </div>
                      <span className="admin-status-pill ok">
                        Uptime {formatUptime(overview?.system.uptimeSeconds ?? 0)}
                      </span>
                      <p className="admin-health-note">
                        Guest free window: {overview?.system.freeGuestLimitMinutes ?? 60} min · Default invite mode: View Only
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: USERS */}
            {activeTab === 'users' && (
              <div className="admin-card-panel glass-panel">
                <div className="admin-filter-bar">
                  <div className="admin-search-wrap">
                    <Search size={14} />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search by name, email, or userId..."
                    />
                  </div>

                  <div className="admin-pill-filters">
                    {(['all', 'admins', 'users', 'suspended'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        className={`admin-filter-pill ${userFilter === f ? 'active' : ''}`}
                        onClick={() => setUserFilter(f)}
                      >
                        {f === 'all' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Role</th>
                        <th>Status</th>
                        <th>Owned Boards</th>
                        <th>Joined</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="admin-empty-cell">
                            {isLoading ? 'Loading users...' : 'No matching users found.'}
                          </td>
                        </tr>
                      ) : (
                        filteredUsers.map((u) => {
                          const isSelf = u.id === authUser.id;
                          const isConfirming = confirmDeleteUserId === u.id;
                          return (
                            <tr key={u.id}>
                              <td>
                                <div className="admin-user-cell">
                                  <span className="admin-user-avatar">
                                    {u.name.charAt(0).toUpperCase()}
                                  </span>
                                  <div>
                                    <div className="admin-cell-primary">
                                      {u.name} {isSelf && <span className="admin-self-tag">You</span>}
                                    </div>
                                    <div className="admin-cell-sub">{u.email}</div>
                                  </div>
                                </div>
                              </td>
                              <td>
                                <span
                                  className={`admin-role-badge ${u.role === 'admin' ? 'admin' : 'user'}`}
                                >
                                  {u.role === 'admin' ? 'Admin' : 'User'}
                                </span>
                              </td>
                              <td>
                                <span
                                  className={`admin-status-pill ${u.isSuspended ? 'danger' : 'ok'}`}
                                >
                                  {u.isSuspended ? 'Suspended' : 'Active'}
                                </span>
                              </td>
                              <td>{u.ownedBoardsCount}</td>
                              <td>{formatRelativeTime(u.createdAt)}</td>
                              <td>
                                <div className="admin-row-actions">
                                  <button
                                    type="button"
                                    className="admin-action-btn"
                                    disabled={isSelf}
                                    onClick={() => void handleToggleUserRole(u)}
                                    title={u.role === 'admin' ? 'Demote to User' : 'Promote to Admin'}
                                  >
                                    <Shield size={13} />
                                    <span>{u.role === 'admin' ? 'Set User' : 'Make Admin'}</span>
                                  </button>

                                  <button
                                    type="button"
                                    className="admin-action-btn"
                                    disabled={isSelf}
                                    onClick={() => void handleToggleSuspend(u)}
                                    title={u.isSuspended ? 'Restore Account' : 'Suspend Account'}
                                  >
                                    {u.isSuspended ? <UserCheck size={13} /> : <Ban size={13} />}
                                    <span>{u.isSuspended ? 'Activate' : 'Suspend'}</span>
                                  </button>

                                  {isConfirming ? (
                                    <>
                                      <button
                                        type="button"
                                        className="admin-action-btn danger"
                                        onClick={() => void handleDeleteUser(u.id)}
                                      >
                                        Confirm
                                      </button>
                                      <button
                                        type="button"
                                        className="admin-action-btn"
                                        onClick={() => setConfirmDeleteUserId(null)}
                                      >
                                        Cancel
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      className="admin-action-btn danger"
                                      disabled={isSelf}
                                      onClick={() => setConfirmDeleteUserId(u.id)}
                                      title="Delete User"
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 3: BOARDS & MODERATION */}
            {activeTab === 'boards' && (
              <div className="admin-card-panel glass-panel">
                <div className="admin-filter-bar">
                  <div className="admin-search-wrap">
                    <Search size={14} />
                    <input
                      type="text"
                      value={boardSearch}
                      onChange={(e) => setBoardSearch(e.target.value)}
                      placeholder="Search board title, roomId, or owner..."
                    />
                  </div>

                  <button
                    type="button"
                    className={`admin-filter-pill ${liveOnly ? 'active' : ''}`}
                    onClick={() => setLiveOnly((v) => !v)}
                  >
                    Live Rooms Only
                  </button>
                </div>

                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Workspace / Room ID</th>
                        <th>Owner</th>
                        <th>Live Users</th>
                        <th>Elements / Chat</th>
                        <th>Updated</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBoards.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="admin-empty-cell">
                            {isLoading ? 'Loading boards...' : 'No boards match your filters.'}
                          </td>
                        </tr>
                      ) : (
                        filteredBoards.map((b) => {
                          const isConfirming = confirmDeleteBoardId === b.boardId;
                          return (
                            <tr key={b.boardId}>
                              <td>
                                <div className="admin-cell-primary">{b.title}</div>
                                <div className="admin-cell-sub">
                                  <code>{b.boardId}</code> · {b.source}
                                </div>
                              </td>
                              <td>
                                {b.ownerEmail ? (
                                  <div>
                                    <div className="admin-cell-primary">{b.ownerName}</div>
                                    <div className="admin-cell-sub">{b.ownerEmail}</div>
                                  </div>
                                ) : (
                                  <span className="admin-cell-sub">Guest Session Room</span>
                                )}
                              </td>
                              <td>
                                {b.onlineCount > 0 ? (
                                  <span className="admin-status-pill ok">
                                    {b.onlineCount} online {b.isPresenting ? '· Live Slide' : ''}
                                  </span>
                                ) : (
                                  <span className="admin-cell-sub">Idle</span>
                                )}
                              </td>
                              <td>
                                {b.objectCount} shapes · {b.messageCount} msgs
                              </td>
                              <td>{formatRelativeTime(b.updatedAt)}</td>
                              <td>
                                <div className="admin-row-actions">
                                  <button
                                    type="button"
                                    className="admin-action-btn"
                                    onClick={() => switchBoard(b.boardId, b.title)}
                                    title="Open Whiteboard"
                                  >
                                    <ArrowUpRight size={13} />
                                    <span>Open</span>
                                  </button>

                                  <button
                                    type="button"
                                    className="admin-action-btn"
                                    onClick={() => void handleInspectBoard(b.boardId)}
                                    title="Inspect Live Users & Chat"
                                  >
                                    <Eye size={13} />
                                    <span>Inspect</span>
                                  </button>

                                  {isConfirming ? (
                                    <>
                                      <button
                                        type="button"
                                        className="admin-action-btn danger"
                                        onClick={() => void handleDeleteBoard(b.boardId)}
                                      >
                                        Confirm
                                      </button>
                                      <button
                                        type="button"
                                        className="admin-action-btn"
                                        onClick={() => setConfirmDeleteBoardId(null)}
                                      >
                                        Cancel
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      className="admin-action-btn danger"
                                      onClick={() => setConfirmDeleteBoardId(b.boardId)}
                                      title="Delete Workspace"
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Room / Chat Moderation Inspector Modal */}
      {(inspectedBoard || isInspectLoading) && (
        <div className="modal-overlay" onClick={() => setInspectedBoard(null)}>
          <div
            className="modal-content admin-inspect-modal glass-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="workspaces-modal-header">
              <div>
                <h3 className="workspaces-modal-title">
                  {inspectedBoard ? inspectedBoard.title : 'Loading room details...'}
                </h3>
                {inspectedBoard && (
                  <p className="workspaces-modal-subtitle">
                    Room <code>{inspectedBoard.boardId}</code> · {inspectedBoard.objectCount} objects
                  </p>
                )}
              </div>
              <button
                type="button"
                className="dock-tool-btn"
                onClick={() => setInspectedBoard(null)}
              >
                <X size={16} />
              </button>
            </div>

            {isInspectLoading ? (
              <div className="workspaces-empty-state">
                <Loader2 size={22} className="spin" />
                <span>Inspecting live room state...</span>
              </div>
            ) : (
              inspectedBoard && (
                <div className="admin-inspect-body">
                  <div>
                    <h4 className="admin-inspect-heading">
                      Connected Participants ({inspectedBoard.onlineUsers.length})
                    </h4>
                    {inspectedBoard.onlineUsers.length === 0 ? (
                      <p className="admin-cell-sub">No active users right now.</p>
                    ) : (
                      <div className="admin-presence-chips">
                        {inspectedBoard.onlineUsers.map((u) => (
                          <span key={u.socketId} className="admin-presence-chip">
                            <span
                              className="chat-author-dot"
                              style={{ backgroundColor: u.color }}
                            />
                            <span>{u.nickname}</span>
                            <span className="admin-cell-sub">
                              ({u.isHost ? 'Host' : u.canEdit ? 'Editor' : 'Viewer'})
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="admin-inspect-heading">
                      Project Chat History ({inspectedBoard.messages.length})
                    </h4>
                    {inspectedBoard.messages.length === 0 ? (
                      <p className="admin-cell-sub">No chat messages in this workspace.</p>
                    ) : (
                      <div className="admin-chat-mod-list">
                        {inspectedBoard.messages.map((m) => (
                          <div key={m.id} className="admin-chat-mod-item">
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div className="admin-cell-primary" style={{ fontSize: 12 }}>
                                {m.nickname}{' '}
                                <span className="admin-cell-sub">
                                  · {formatRelativeTime(m.timestamp)}
                                </span>
                              </div>
                              {m.text && <div className="admin-chat-mod-text">{m.text}</div>}
                              {m.imageUrl && (
                                <span className="admin-cell-sub">[Image Attachment]</span>
                              )}
                            </div>
                            <button
                              type="button"
                              className="admin-action-btn danger"
                              onClick={() => void handleDeleteMessage(inspectedBoard.boardId, m.id)}
                              title="Delete message permanently"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
};
