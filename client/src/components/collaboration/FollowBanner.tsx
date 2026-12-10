import React from 'react';
import { Eye, Presentation, X } from 'lucide-react';
import { useCanvasStore } from '../../store/canvasStore';

interface FollowBannerProps {
  onStop?: () => void;
}

export const FollowBanner: React.FC<FollowBannerProps> = ({ onStop }) => {
  const followingSocketId = useCanvasStore((state) => state.followingSocketId);
  const setFollowingSocketId = useCanvasStore((state) => state.setFollowingSocketId);
  const collaborators = useCanvasStore((state) => state.collaborators);
  const mySocketId = useCanvasStore((state) => state.mySocketId);
  const activePresentation = useCanvasStore((state) => state.activePresentation);

  const isFollowingSomeone = Boolean(followingSocketId);
  const remotePresenting =
    activePresentation && activePresentation.presenterSocketId !== mySocketId
      ? activePresentation
      : null;

  if (!isFollowingSomeone && !remotePresenting) return null;

  if (!isFollowingSomeone && remotePresenting) {
    return (
      <div className="follow-banner glass-panel">
        <div className="follow-banner-user">
          <div className="follow-avatar-bubble" style={{ backgroundColor: '#6366f1' }}>
            <Presentation size={13} />
          </div>
          <div className="follow-banner-info">
            <div className="follow-banner-heading">
              <span>
                <strong>{remotePresenting.presenterName}</strong> is presenting (Slide{' '}
                {remotePresenting.slideIndex + 1})
              </span>
            </div>
            <span className="follow-banner-subtitle">Click Follow to track presenter view</span>
          </div>
        </div>
        <button
          type="button"
          className="follow-stop-btn"
          style={{ color: '#6366f1' }}
          onClick={() => setFollowingSocketId(remotePresenting.presenterSocketId)}
        >
          <Eye size={14} />
          <span>Follow</span>
        </button>
      </div>
    );
  }

  const targetUser = followingSocketId ? collaborators[followingSocketId] : undefined;
  const userName =
    targetUser?.nickname ||
    (remotePresenting && remotePresenting.presenterSocketId === followingSocketId
      ? remotePresenting.presenterName
      : 'Collaborator');
  const userColor = targetUser?.color || '#ec4899';
  const isWatchingPresentation =
    Boolean(remotePresenting && remotePresenting.presenterSocketId === followingSocketId);

  const handleStop = () => {
    if (onStop) {
      onStop();
    } else {
      setFollowingSocketId(null);
    }
  };

  return (
    <div className="follow-banner glass-panel">
      <div className="follow-banner-user">
        <div
          className="follow-avatar-bubble"
          style={{ backgroundColor: userColor }}
        >
          {userName.charAt(0).toUpperCase()}
        </div>

        <div className="follow-banner-info">
          <div className="follow-banner-heading">
            {isWatchingPresentation ? (
              <Presentation size={14} className="follow-eye-icon" />
            ) : (
              <Eye size={14} className="follow-eye-icon" />
            )}
            <span>
              {isWatchingPresentation ? (
                <>
                  Watching <strong>{userName}</strong> · Slide {remotePresenting!.slideIndex + 1}
                </>
              ) : (
                <>
                  Following <strong>{userName}</strong>
                </>
              )}
            </span>
          </div>
          <span className="follow-banner-subtitle">
            Camera locked to presenter • Move canvas or press <kbd>Esc</kbd> to exit
          </span>
        </div>
      </div>

      <button
        type="button"
        className="follow-stop-btn"
        onClick={handleStop}
        title="Stop following (Esc)"
      >
        <X size={14} />
        <span>Stop</span>
      </button>
    </div>
  );
};

