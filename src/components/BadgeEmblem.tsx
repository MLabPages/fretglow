import React from 'react';
import { Crown, Flame, Guitar, Layers, Radio, Zap } from 'lucide-react';
import { BadgeIconKey } from '../state/progressStore';

export const BadgeEmblem: React.FC<{ icon: BadgeIconKey; size?: number }> = ({
  icon,
  size = 18,
}) => {
  switch (icon) {
    case 'guitar':
      return <Guitar size={size} strokeWidth={2.2} />;
    case 'flame':
      return <Flame size={size} strokeWidth={2.2} />;
    case 'crown':
      return <Crown size={size} strokeWidth={2.2} />;
    case 'layers':
      return <Layers size={size} strokeWidth={2.2} />;
    case 'zap':
      return <Zap size={size} strokeWidth={2.2} />;
    case 'radio':
      return <Radio size={size} strokeWidth={2.2} />;
  }
};
