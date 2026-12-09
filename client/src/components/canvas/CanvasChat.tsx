import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronDown,
  ImagePlus,
  MessageSquare,
  Pencil,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useCanvasStore, type ChatMessage } from '../../store/canvasStore';
import { socketService } from '../../services/socketService';

const MAX_IMAGE_FILE_BYTES = 3 * 1024 * 1024;
const ALLOWED_IMAGE_MIME = /^image\/(png|jpe?g|gif|webp|bmp|avif)$/i;

export const CanvasChat: React.FC = () => {
  const isOpen = useCanvasStore((state) => state.isChatOpen);
  const setIsOpen = useCanvasStore((state) => state.setIsChatOpen);
  const messages = useCanvasStore((state) => state.chatMessages);
  const unreadCount = useCanvasStore((state) => state.unreadChatCount);
  const isConnected = useCanvasStore((state) => state.isConnected);
  const mySocketId = useCanvasStore((state) => state.mySocketId);
  const myClientId = useCanvasStore((state) => state.clientId);
  const collaborators = useCanvasStore((state) => state.collaborators);

  const [draft, setDraft] = useState('');
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  useEffect(() => {
    if (!lightboxUrl) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxUrl(null);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [lightboxUrl]);

  const isOwnMessage = (msg: ChatMessage): boolean =>
    Boolean(
      (myClientId && msg.clientId && msg.clientId === myClientId) ||
        (mySocketId && msg.socketId === mySocketId)
    );

  const handleImageSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_IMAGE_MIME.test(file.type)) {
      setErrorMsg('Please select a PNG, JPG, GIF, WebP, BMP, or AVIF image.');
      return;
    }

    if (file.size > MAX_IMAGE_FILE_BYTES) {
      setErrorMsg('Please choose an image smaller than 3 MB.');
      return;
    }

    setErrorMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPendingImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSendMessage = (e: FormEvent) => {
    e.preventDefault();
    const cleanText = draft.trim();
    if ((!cleanText && !pendingImage) || !isConnected) return;
    socketService.emitChatMessage(cleanText, pendingImage || undefined);
    setDraft('');
    setPendingImage(null);
    setErrorMsg(null);
  };

  const startEdit = (msg: ChatMessage) => {
    setEditingId(msg.id);
    setEditDraft(msg.text);
  };

  const saveEdit = (id: string) => {
    const clean = editDraft.trim();
    if (!clean) return;
    socketService.emitEditMessage(id, clean);
    setEditingId(null);
    setEditDraft('');
  };

  const deleteMessage = (id: string) => {
    socketService.emitDeleteMessage(id);
  };

  const onlineCount = Math.max(1, Object.keys(collaborators).length);

  if (!isOpen) {
    return (
      <button
        type="button"
        className="chat-pill-btn minimap-pill-btn glass-panel"
        onClick={() => setIsOpen(true)}
        title="Open Project Chat"
      >
        <MessageSquare size={15} />
        <span>Chat</span>
        {unreadCount > 0 && <span className="chat-unread-badge">{unreadCount}</span>}
      </button>
    );
  }

  return (
    <>
      <aside className="chat-drawer glass-panel" aria-label="Project live chat">
        <div className="minimap-header chat-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <MessageSquare size={14} style={{ color: 'var(--accent-light)' }} />
            <span className="minimap-title">Chat</span>
            <span className="chat-online-badge">{onlineCount} online</span>
          </div>
          <button
            type="button"
            className="minimap-icon-btn"
            onClick={() => setIsOpen(false)}
            title="Minimize Chat"
          >
            <ChevronDown size={14} />
          </button>
        </div>

        <div className="chat-messages">
          {messages.length === 0 ? (
            <p className="chat-empty-state">
              No messages yet. Say hello or share a project screenshot!
            </p>
          ) : (
            messages.map((m) => {
              const mine = isOwnMessage(m);
              const isEditing = editingId === m.id;

              return (
                <div key={m.id} className={`chat-msg ${mine ? 'mine' : 'other'}`}>
                  {!mine && (
                    <div className="chat-msg-author">
                      <span
                        className="chat-author-dot"
                        style={{ backgroundColor: m.color || '#6366f1' }}
                      />
                      <strong>{m.nickname}</strong>
                    </div>
                  )}

                  {isEditing ? (
                    <div className="chat-edit-box">
                      <input
                        className="chat-edit-input"
                        value={editDraft}
                        maxLength={500}
                        autoFocus
                        onChange={(e) => setEditDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            saveEdit(m.id);
                          } else if (e.key === 'Escape') {
                            e.stopPropagation();
                            setEditingId(null);
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="chat-action-btn"
                        onClick={() => saveEdit(m.id)}
                        title="Save edit"
                      >
                        <Check size={12} />
                      </button>
                      <button
                        type="button"
                        className="chat-action-btn"
                        onClick={() => setEditingId(null)}
                        title="Cancel edit"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ) : (
                    <div className="chat-bubble-row">
                      {mine && (
                        <div className="chat-msg-actions">
                          {m.text && (
                            <button
                              type="button"
                              className="chat-action-btn"
                              onClick={() => startEdit(m)}
                              title="Edit message"
                            >
                              <Pencil size={11} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="chat-action-btn danger"
                            onClick={() => deleteMessage(m.id)}
                            title="Delete message"
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      )}

                      <div className="chat-bubble">
                        {m.imageUrl && (
                          <img
                            src={m.imageUrl}
                            alt="Shared in project chat"
                            className="chat-shared-img"
                            onClick={() => setLightboxUrl(m.imageUrl!)}
                          />
                        )}
                        {m.text && <span>{m.text}</span>}
                      </div>
                    </div>
                  )}

                  <span className="chat-msg-time">
                    {m.edited && <em style={{ marginRight: 5 }}>(edited)</em>}
                    {new Date(m.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        {errorMsg && (
          <div className="chat-error-strip">
            <span>{errorMsg}</span>
            <button
              type="button"
              className="chat-action-btn"
              onClick={() => setErrorMsg(null)}
              title="Dismiss"
            >
              <X size={12} />
            </button>
          </div>
        )}

        {pendingImage && (
          <div className="chat-preview-strip">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <img src={pendingImage} alt="Preview" className="chat-preview-thumb" />
              <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                Image attached
              </span>
            </div>
            <button
              type="button"
              className="chat-action-btn"
              onClick={() => setPendingImage(null)}
              title="Remove image"
            >
              <X size={12} />
            </button>
          </div>
        )}

        <form className="chat-input-bar" onSubmit={handleSendMessage}>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp,image/bmp,image/avif"
            style={{ display: 'none' }}
            onChange={handleImageSelect}
          />
          <button
            type="button"
            className="chat-img-btn"
            disabled={!isConnected}
            onClick={() => fileInputRef.current?.click()}
            title="Share image"
          >
            <ImagePlus size={15} />
          </button>
          <input
            className="chat-input"
            value={draft}
            maxLength={500}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={isConnected ? 'Message team...' : 'Connecting...'}
            disabled={!isConnected}
          />
          <button
            type="submit"
            className="chat-send-btn"
            disabled={!isConnected || (!draft.trim() && !pendingImage)}
            title="Send message"
          >
            <Send size={14} />
          </button>
        </form>
      </aside>

      {lightboxUrl &&
        createPortal(
          <div className="chat-lightbox-backdrop" onClick={() => setLightboxUrl(null)}>
            <button
              type="button"
              className="chat-lightbox-close"
              onClick={() => setLightboxUrl(null)}
              aria-label="Close preview"
            >
              <X size={18} />
            </button>
            <img
              src={lightboxUrl}
              alt="Full chat attachment preview"
              onClick={(e) => e.stopPropagation()}
            />
          </div>,
          document.body
        )}
    </>
  );
};
