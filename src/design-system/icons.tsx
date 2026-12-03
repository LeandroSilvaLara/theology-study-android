import React from 'react';
import {
  Bell,
  BookMarked,
  BookOpen,
  Bookmark,
  Brain,
  CalendarDays,
  ChartNoAxesCombined,
  ChartPie,
  ClipboardCheck,
  Cloud,
  Flame,
  GraduationCap,
  House,
  Landmark,
  Languages,
  Layers,
  LibraryBig,
  Mic,
  NotebookPen,
  Scale,
  ScrollText,
  Settings,
  ShieldCheck,
  Target,
  Timer,
  Trophy,
} from 'lucide-react';
import { getDisciplineVisual, type SemanticTone } from './tokens';

/**
 * Design System 4.0 — Sistema Centralizado de Iconografia Semântica (Lucide).
 * Mapeia os 18 ícones oficiais de módulos e ícones individuais das disciplinas.
 */
export const MODULE_ICONS = {
  home: House,
  lessons: GraduationCap,
  devotional: BookOpen,
  library: LibraryBig,
  calendar: CalendarDays,
  progress: ChartNoAxesCombined,
  analytics: ChartPie,
  pomodoro: Timer,
  flashcards: Layers,
  quizzes: Brain,
  notes: NotebookPen,
  assignments: ClipboardCheck,
  achievements: Trophy,
  goals: Target,
  streak: Flame,
  favorites: Bookmark,
  sync: Cloud,
  settings: Settings,
  notifications: Bell,
  indexes: BookMarked,
} as const;

export type ModuleIconKey = keyof typeof MODULE_ICONS;

export function ModuleIcon({
  name,
  size = 18,
  strokeWidth = 1.85,
  className = '',
}: {
  name: ModuleIconKey;
  size?: number;
  strokeWidth?: number;
  className?: string;
}) {
  const Icon = MODULE_ICONS[name];
  return <Icon size={size} strokeWidth={strokeWidth} className={className} aria-hidden="true" />;
}

export function DisciplineIcon({
  discipline,
  size = 18,
  strokeWidth = 1.85,
}: {
  discipline: string;
  size?: number;
  strokeWidth?: number;
}) {
  const spec = getDisciplineVisual(discipline);
  const props = { size, strokeWidth, 'aria-hidden': true as const };
  switch (spec.iconKey) {
    case 'book':
      return <BookOpen {...props} />;
    case 'shield':
      return <ShieldCheck {...props} />;
    case 'landmark':
      return <Landmark {...props} />;
    case 'scale':
      return <Scale {...props} />;
    case 'languages':
      return <Languages {...props} />;
    case 'scroll':
      return <ScrollText {...props} />;
    case 'mic':
      return <Mic {...props} />;
    default:
      return <GraduationCap {...props} />;
  }
}

export function SemanticIconBox({
  tone = 'blue',
  size = 'md',
  children,
}: {
  tone?: SemanticTone;
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
}) {
  return (
    <span className={`ds-icon-box tone-${tone} size-${size}`} aria-hidden="true">
      {children}
    </span>
  );
}
