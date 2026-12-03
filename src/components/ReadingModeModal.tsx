import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Highlighter,
  Trash2,
} from 'lucide-react';
import {
  TheologyBadge,
  TheologyButton,
  TheologyDivider,
  TheologyIconButton,
  TheologyOutlinedButton,
  TheologyReadingToolbar,
  TheologyTextField,
} from '../design-system/components';
import type { ThemeMode } from '../design-system/tokens';
import type { TextHighlight } from '../lib/db';

export interface ReadingModeItem {
  type: 'lesson' | 'devotional';
  id: string;
  dateLabel: string;
  eyebrow: string;
  title: string;
  scripture: string;
  sections: Array<{ label: string; body: string }>;
  completed: boolean;
  note: string;
}

export function ReadingModeModal({
  item,
  themeMode,
  fontScale,
  lineHeight,
  isFavorite,
  highlights,
  hasPrev,
  hasNext,
  onClose,
  onPrev,
  onNext,
  onThemeChange,
  onFontScaleChange,
  onLineHeightChange,
  onToggleComplete,
  onToggleFavorite,
  onSaveNote,
  onAddHighlight,
  onRemoveHighlight,
}: {
  item: ReadingModeItem | null;
  themeMode: ThemeMode;
  fontScale: number;
  lineHeight: number;
  isFavorite: boolean;
  highlights: TextHighlight[];
  hasPrev: boolean;
  hasNext: boolean;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onThemeChange: (mode: ThemeMode) => void;
  onFontScaleChange: (s: number) => void;
  onLineHeightChange: (lh: number) => void;
  onToggleComplete: () => void;
  onToggleFavorite: () => void;
  onSaveNote: (note: string) => void;
  onAddHighlight: (excerpt: string, color: TextHighlight['color'], note: string) => void;
  onRemoveHighlight: (id: string) => void;
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [scrollPct, setScrollPct] = useState(0);
  const [noteDraft, setNoteDraft] = useState('');
  const [hlExcerpt, setHlExcerpt] = useState('');
  const [hlNote, setHlNote] = useState('');
  const [hlColor, setHlColor] = useState<TextHighlight['color']>('gold');
  const [showHlForm, setShowHlForm] = useState(false);

  useEffect(() => {
    if (!item) return;
    setNoteDraft(item.note);
    setScrollPct(0);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  if (!item) return null;

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    setScrollPct(max <= 0 ? 100 : Math.min(100, Math.round((el.scrollTop / max) * 100)));
  };

  const colorMap: Record<TextHighlight['color'], string> = {
    gold: 'var(--ds-hl-gold)',
    ocean: 'var(--ds-hl-ocean)',
    green: 'var(--ds-hl-green)',
    rose: 'var(--ds-hl-rose)',
  };

  return (
    <div className="ds-reader-modal" role="dialog" aria-modal="true" aria-label={`Modo de leitura: ${item.title}`}>
      <div className="ds-reader-toolbar">
        <div className="th-row" style={{ gap: 8 }}>
          <TheologyOutlinedButton size="sm" icon={<ArrowLeft size={15} />} onClick={onClose}>
            Sair da leitura
          </TheologyOutlinedButton>
          <span className="t-label-md tabular-nums ds-desktop-only" style={{ color: 'var(--ds-text-muted)' }}>
            Leitura · {scrollPct}%
          </span>
        </div>

        <TheologyReadingToolbar
          fontScale={fontScale}
          onFontScaleChange={onFontScaleChange}
          lineHeight={lineHeight}
          onLineHeightChange={onLineHeightChange}
          themeMode={themeMode}
          onThemeChange={onThemeChange}
        />

        <div className="th-row" style={{ gap: 6 }}>
          <TheologyIconButton label="Atividade anterior" bordered disabled={!hasPrev} onClick={onPrev}>
            <ChevronLeft size={16} />
          </TheologyIconButton>
          <TheologyIconButton label="Próxima atividade" bordered disabled={!hasNext} onClick={onNext}>
            <ChevronRight size={16} />
          </TheologyIconButton>
          <TheologyIconButton
            label={isFavorite ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
            bordered
            active={isFavorite}
            onClick={onToggleFavorite}
          >
            {isFavorite ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
          </TheologyIconButton>
          <TheologyButton
            size="sm"
            variant={item.completed ? 'secondary' : 'primary'}
            icon={<CheckCircle2 size={15} />}
            onClick={onToggleComplete}
          >
            {item.completed ? 'Concluído' : 'Marcar concluído'}
          </TheologyButton>
        </div>
      </div>

      {/* Reading progress bar */}
      <div style={{ height: 3, background: 'var(--ds-border-subtle)', width: '100%' }}>
        <div style={{ height: '100%', width: `${scrollPct}%`, background: 'var(--ds-gold)', transition: 'width 120ms linear' }} />
      </div>

      <div className="ds-reader-body" ref={scrollRef} onScroll={handleScroll}>
        <article className="ds-reader-article th-stack-lg">
          <header className="th-stack-xs">
            <span className="th-eyebrow">{item.eyebrow} · {item.dateLabel}</span>
            <h1 className="t-display-sm">{item.title}</h1>
            {item.scripture && (
              <p className="t-title-lg font-serif" style={{ color: 'var(--ds-gold-text)' }}>
                {item.scripture}
              </p>
            )}
          </header>

          <TheologyDivider />

          <div className="th-stack-lg ds-reader-prose">
            {item.sections.filter(s => s.body && s.body !== '—').map(sec => (
              <section key={sec.label} className="th-stack-xs">
                <h2 className="t-label-md" style={{ color: 'var(--ds-text-muted)', fontFamily: 'var(--ds-font-sans)' }}>
                  {sec.label}
                </h2>
                <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{sec.body}</p>
              </section>
            ))}
          </div>

          <TheologyDivider />

          {/* Destaques salvos */}
          <section className="th-stack-sm">
            <div className="th-between">
              <h2 className="t-title-md">Destaques e trechos marcados ({highlights.length})</h2>
              <TheologyOutlinedButton
                size="sm"
                icon={<Highlighter size={14} />}
                onClick={() => setShowHlForm(v => !v)}
              >
                {showHlForm ? 'Cancelar' : 'Novo destaque'}
              </TheologyOutlinedButton>
            </div>

            {showHlForm && (
              <div className="th-card th-card-compact th-stack-sm">
                <TheologyTextField
                  label="Trecho para destacar"
                  value={hlExcerpt}
                  onChange={setHlExcerpt}
                  placeholder="Copie ou escreva o trecho principal da leitura…"
                  multiline
                  rows={2}
                />
                <TheologyTextField
                  label="Comentário breve (opcional)"
                  value={hlNote}
                  onChange={setHlNote}
                  placeholder="Aplicação ou observação exegética…"
                />
                <div className="th-between" style={{ flexWrap: 'wrap' }}>
                  <div className="th-row" style={{ gap: 6 }}>
                    {(['gold', 'ocean', 'green', 'rose'] as const).map(c => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setHlColor(c)}
                        aria-label={`Cor de destaque ${c}`}
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: 6,
                          background: colorMap[c],
                          border: hlColor === c ? '2px solid var(--ds-primary)' : '1px solid var(--ds-border)',
                        }}
                      />
                    ))}
                  </div>
                  <TheologyButton
                    size="sm"
                    disabled={!hlExcerpt.trim()}
                    onClick={() => {
                      onAddHighlight(hlExcerpt.trim(), hlColor, hlNote.trim());
                      setHlExcerpt('');
                      setHlNote('');
                      setShowHlForm(false);
                    }}
                  >
                    Salvar destaque
                  </TheologyButton>
                </div>
              </div>
            )}

            {highlights.length > 0 && (
              <div className="th-stack-xs">
                {highlights.map(h => (
                  <div
                    key={h.id}
                    className="ds-highlight-box th-between"
                    style={{ background: colorMap[h.color], alignItems: 'flex-start' }}
                  >
                    <div className="th-stack-xs" style={{ gap: 4 }}>
                      <p className="t-body-md font-serif" style={{ margin: 0 }}>“{h.excerpt}”</p>
                      {h.note && <span className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>{h.note}</span>}
                    </div>
                    <TheologyIconButton label="Remover destaque" onClick={() => onRemoveHighlight(h.id)}>
                      <Trash2 size={15} />
                    </TheologyIconButton>
                  </div>
                ))}
              </div>
            )}
          </section>

          <TheologyDivider />

          {/* Anotação associada */}
          <section className="th-stack-sm">
            <div className="th-between">
              <h2 className="t-title-md">Anotações desta leitura</h2>
              <TheologyBadge tone="neutral">Salvo localmente</TheologyBadge>
            </div>
            <TheologyTextField
              label="Suas observações, aplicações ou dúvidas"
              value={noteDraft}
              onChange={setNoteDraft}
              multiline
              rows={4}
              placeholder="Escreva suas reflexões acadêmicas ou devocionais…"
            />
            <div>
              <TheologyButton size="sm" onClick={() => onSaveNote(noteDraft)}>
                Salvar anotação
              </TheologyButton>
            </div>
          </section>
        </article>
      </div>
    </div>
  );
}
