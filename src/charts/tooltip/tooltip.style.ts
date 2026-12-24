import { PositionDirection, PositionStyle } from './tooltip.types';

/**
 * TooltipPositions defines the CSS transform and arrow styles for each tooltip alignment direction.
 */
export const TooltipPositions: {
  [key in PositionDirection]: PositionStyle;
} = {
  [PositionDirection.CenterTop]: {
    arrow: { top: '0', left: '50%', transform: 'translate(-50%, -5px) rotate(-45deg)' },
    transform: 'translate(-50%, 6px)',
  },
  [PositionDirection.RightTop]: {
    arrow: {
      top: '0',
      left: '100%',
      transform: 'translate(-18px, -5px) rotate(-45deg)',
    },
    transform: 'translate(calc(-100% + 12px), 6px)',
  },
  [PositionDirection.RightCenter]: {
    arrow: { top: '50%', left: '100%', transform: 'translate(-7px, -50%) rotate(45deg)' },
    transform: 'translate(calc(-100% - 6px), -50%)',
  },
  [PositionDirection.RightBottom]: {
    arrow: { top: '100%', left: '100%', transform: 'translate(-18px, -7px)rotate(135deg)' },
    transform: 'translate(calc(-100% + 12px), calc(-100% - 6px))',
  },
  [PositionDirection.CenterBottom]: {
    arrow: { top: '100%', left: '50%', transform: 'translate(-50%, -7px) rotate(135deg)' },
    transform: 'translate(-50%, calc(-100% - 6px))',
  },
  [PositionDirection.LeftBottom]: {
    arrow: { top: '100%', left: '0', transform: 'translate(6px, -7px) rotate(135deg)' },
    transform: 'translate(-12px, calc(-100% - 6px))',
  },
  [PositionDirection.LeftCenter]: {
    arrow: { top: '50%', transform: 'translate(-5px, -50%) rotate(225deg)' },
    transform: 'translate(6px, -50%)',
  },
  [PositionDirection.LeftTop]: {
    arrow: { top: '0', left: '0', transform: 'translate(50%, -5px) rotate(-45deg)' },
    transform: 'translate(-12px, 6px)',
  },
  [PositionDirection.CenterCenter]: {
    transform: 'translate(-50%, -50%)',
  },
};
