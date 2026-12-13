import React, { useEffect, useState } from 'react';
import { AvatarDisplayMode, ChatMessage } from '../../shared/types';

interface ChatAvatarProps {
  message: ChatMessage;
  displayMode?: AvatarDisplayMode;
  className?: string;
}

export const ChatAvatar: React.FC<ChatAvatarProps> = ({
  message,
  displayMode = 'image',
  className = 'chat-avatar'
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [message.authorAvatar]);

  if (displayMode === 'image' && message.authorAvatar && !failed) {
    return (
      <img
        className={className}
        src={message.authorAvatar}
        alt=""
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }

  const initial = (message.author.replace(/^@/, '').trim().slice(0, 1) || '?').toUpperCase();
  return (
    <span
      className={`${className} chat-avatar-fallback`}
      style={{ background: message.authorColor || message.channelColor }}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
};
