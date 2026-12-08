import { useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Award,
  Bookmark,
  Check,
  CheckCircle2,
  Cloud,
  CloudOff,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Layers,
  Lock,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  TheologyAccountCard,
  TheologyAchievementCard,
  TheologyBadge,
  TheologyButton,
  TheologyCard,
  TheologyChart,
  TheologyCircularProgress,
  TheologyDivider,
  TheologyEmptyState,
  TheologyErrorState,
  TheologyIconButton,
  TheologyOutlinedButton,
  TheologyProgressIndicator,
  TheologyReadingToolbar,
  TheologySearchBar,
  TheologySectionHeader,
  TheologyTextField,
  TheologyThemeSelector,
} from '../design-system/components';
import {
  books,
  devotionals,
  disciplines,
  formatDate,
  indexes,
  lessonCount,
  methodSources,
  modelSections,
  sourceInfo,
  todayISO,
  weeklyGrid,
} from '../lib/plan';
import type {
  AcademicPlanRecord,
  DevotionalJournalEntry,
  FavoriteItem,
  OutboxAuditSummary,
  ProgressRecord,
  TextHighlight,
  TheologicalNote,
  UserWebPreferences,
} from '../lib/db';
import type { UnifiedLessonItem } from '../lib/planEngine';
import type { AnalyticsSnapshot } from '../lib/studyEngines';
import { buildSanitizedSyncDiagnosticReport } from '../lib/bookSyncNormalizer';
import {
  APP_VERSION,
  BUILD_ID,
  cloudConfigSource,
  cloudConfigured,
  detectRuntimeEnvironmentLabel,
  getSanitizedCurrentAppUrl,
  type AuthenticatedGoogleUser,
  type CloudSyncVisualState,
  type SyncBatchProgressEvent,
  type SyncExecutionResult,
} from '../lib/supabase';

const MONTH_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

export function NotesPage({
  notes,
  availableDisciplines = disciplines,
  initialDraft,
  onSaveNote,
  onDeleteNote,
  onConvertToFlashcard,
}: {
  notes: TheologicalNote[];
  availableDisciplines?: string[];
  initialDraft?: { discipline: string; title: string; scripture: string } | null;
  onSaveNote: (note: Omit<TheologicalNote, 'id' | 'scope' | 'updatedAt'>, existingId?: string) => Promise<void>;
  onDeleteNote: (id: string) => Promise<void>;
  onConvertToFlashcard: (note: TheologicalNote) => Promise<void>;
}) {
  const disciplineOptions = availableDisciplines.length > 0 ? availableDisciplines : ['Geral'];
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState(initialDraft?.title ?? '');
  const [discipline, setDiscipline] = useState(initialDraft?.discipline ?? disciplineOptions[0] ?? 'Geral');
  const [scriptureRef, setScriptureRef] = useState(initialDraft?.scripture ?? '');
  const [tagsRaw, setTagsRaw] = useState('');
  const [content, setContent] = useState('');

  const filtered = notes.filter(n => {
    const q = search.trim().toLowerCase();
    return !q || [n.title, n.content, n.discipline, n.scriptureRef, n.tags.join(' ')].join(' ').toLowerCase().includes(q);
  });

  const resetForm = () => {
    setEditingId(undefined);
    setTitle('');
    setScriptureRef('');
    setTagsRaw('');
    setContent('');
  };

  return (
    <div className="th-stack-lg">
      <TheologySectionHeader
        eyebrow="Espaço pessoal"
        title="Caderno teológico"
        description="Anotações estruturadas por disciplina, referência bíblica e etiquetas — com conversão direta para Flashcard SM-2."
      />

      <div className="ds-grid-split" style={{ alignItems: 'start' }}>
        <TheologyCard>
          <h3 className="t-headline-sm" style={{ marginBottom: 14 }}>
            {editingId ? 'Editar anotação' : 'Nova anotação teológica'}
          </h3>
          <div className="th-stack-sm">
            <TheologyTextField label="Título" value={title} onChange={setTitle} placeholder="Ex.: Estrutura argumentativa de Romanos 8" />
            <div className="ds-grid-2">
              <div className="th-field">
                <label className="th-field-label" htmlFor="note-disc">Disciplina</label>
                <select id="note-disc" className="th-select" value={discipline} onChange={e => setDiscipline(e.target.value)}>
                  {disciplineOptions.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <TheologyTextField label="Referência bíblica" value={scriptureRef} onChange={setScriptureRef} placeholder="Ex.: Rm 8:1-17" />
            </div>
            <TheologyTextField label="Etiquetas (separadas por vírgula)" value={tagsRaw} onChange={setTagsRaw} placeholder="exegese, graça, pneumatologia" />
            <TheologyTextField label="Conteúdo" value={content} onChange={setContent} multiline rows={5} placeholder="Escreva suas sínteses, citações e aplicações…" />
            <div className="th-row">
              <TheologyButton
                icon={<Plus size={15} />}
                disabled={!title.trim() || !content.trim()}
                onClick={async () => {
                  await onSaveNote(
                    {
                      title: title.trim(),
                      content: content.trim(),
                      discipline,
                      scriptureRef: scriptureRef.trim(),
                      tags: tagsRaw.split(',').map(t => t.trim()).filter(Boolean),
                      favorite: false,
                    },
                    editingId,
                  );
                  resetForm();
                }}
              >
                {editingId ? 'Atualizar anotação' : 'Salvar anotação'}
              </TheologyButton>
              {editingId && <TheologyOutlinedButton onClick={resetForm}>Cancelar</TheologyOutlinedButton>}
            </div>
          </div>
        </TheologyCard>

        <div className="th-stack-sm">
          <TheologySearchBar value={search} onChange={setSearch} placeholder="Buscar nas suas anotações…" />
          {filtered.length === 0 ? (
            <TheologyEmptyState
              title="Caderno ainda vazio"
              description="Registre sua primeira anotação teológica ao lado para organizar estudos e criar flashcards."
            />
          ) : (
            filtered.map(n => (
              <TheologyCard key={n.id} compact>
                <div className="th-between" style={{ alignItems: 'flex-start' }}>
                  <div className="th-stack-xs" style={{ flex: 1 }}>
                    <div className="th-meta-line">
                      <span style={{ color: 'var(--ds-gold-text)', fontWeight: 600 }}>{n.discipline}</span>
                      {n.scriptureRef && (
                        <>
                          <span className="th-meta-sep">·</span>
                          <span>{n.scriptureRef}</span>
                        </>
                      )}
                      <span className="th-meta-sep">·</span>
                      <span className="tabular-nums">{formatDate(n.updatedAt.slice(0, 10))}</span>
                    </div>
                    <h4 className="t-title-md">{n.title}</h4>
                    <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)', whiteSpace: 'pre-wrap' }}>{n.content}</p>
                    {n.tags.length > 0 && (
                      <div className="th-meta-line" style={{ fontSize: '0.75rem', color: 'var(--ds-text-muted)' }}>
                        {n.tags.map(t => `#${t}`).join('  ')}
                      </div>
                    )}
                  </div>
                  <div className="th-row" style={{ gap: 4 }}>
                    <TheologyOutlinedButton
                      size="sm"
                      icon={<Layers size={13} />}
                      onClick={() => void onConvertToFlashcard(n)}
                    >
                      Flashcard
                    </TheologyOutlinedButton>
                    <TheologyOutlinedButton
                      size="sm"
                      onClick={() => {
                        setEditingId(n.id);
                        setTitle(n.title);
                        setDiscipline(n.discipline);
                        setScriptureRef(n.scriptureRef);
                        setTagsRaw(n.tags.join(', '));
                        setContent(n.content);
                      }}
                    >
                      Editar
                    </TheologyOutlinedButton>
                    <TheologyIconButton label={`Excluir anotação ${n.title}`} onClick={() => void onDeleteNote(n.id)}>
                      <Trash2 size={15} />
                    </TheologyIconButton>
                  </div>
                </div>
              </TheologyCard>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function JournalPage({
  entries,
  onSaveEntry,
  onDeleteEntry,
}: {
  entries: DevotionalJournalEntry[];
  onSaveEntry: (entry: Omit<DevotionalJournalEntry, 'id' | 'scope' | 'updatedAt'>) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
}) {
  const [date, setDate] = useState(todayISO());
  const [scripture, setScripture] = useState('');
  const [reflection, setReflection] = useState('');
  const [prayer, setPrayer] = useState('');
  const [gratitude, setGratitude] = useState('');

  return (
    <div className="th-stack-lg">
      <TheologySectionHeader
        eyebrow="Privacidade preservada"
        title="Diário devocional e oração"
        description="Registros espirituais armazenados localmente por padrão. Nunca são sincronizados sem seu consentimento explícito."
        action={<TheologyBadge tone="success" icon={<Lock size={12} />}>Local por padrão</TheologyBadge>}
      />

      <div className="ds-grid-split" style={{ alignItems: 'start' }}>
        <TheologyCard>
          <h3 className="t-headline-sm" style={{ marginBottom: 14 }}>Novo registro devocional</h3>
          <div className="th-stack-sm">
            <div className="ds-grid-2">
              <TheologyTextField label="Data" type="date" value={date} onChange={setDate} />
              <TheologyTextField label="Passagem lida" value={scripture} onChange={setScripture} placeholder="Ex.: Salmo 23" />
            </div>
            <TheologyTextField label="Meditação / reflexão" value={reflection} onChange={setReflection} multiline rows={3} placeholder="O que o texto revelou hoje?" />
            <TheologyTextField label="Oração" value={prayer} onChange={setPrayer} multiline rows={3} placeholder="Pedidos, confissão e súplicas…" />
            <TheologyTextField label="Gratidão" value={gratitude} onChange={setGratitude} placeholder="Motivo de ação de graças hoje…" />
            <TheologyButton
              icon={<Plus size={15} />}
              disabled={!reflection.trim() && !prayer.trim()}
              onClick={async () => {
                await onSaveEntry({
                  date,
                  scripture: scripture.trim(),
                  reflection: reflection.trim(),
                  prayer: prayer.trim(),
                  gratitude: gratitude.trim(),
                  privateOnly: true,
                });
                setScripture('');
                setReflection('');
                setPrayer('');
                setGratitude('');
              }}
            >
              Salvar no diário
            </TheologyButton>
          </div>
        </TheologyCard>

        <div className="th-stack-sm">
          {entries.length === 0 ? (
            <TheologyEmptyState
              title="Seu diário devocional está pronto"
              description="Anote suas meditações e orações diárias com privacidade garantida neste aparelho."
            />
          ) : (
            entries.map(e => (
              <TheologyCard key={e.id} compact>
                <div className="th-between" style={{ alignItems: 'flex-start' }}>
                  <div className="th-stack-xs" style={{ flex: 1 }}>
                    <span className="t-label-md tabular-nums" style={{ color: 'var(--ds-gold-text)' }}>
                      {formatDate(e.date)} {e.scripture ? `· ${e.scripture}` : ''}
                    </span>
                    {e.reflection && <p className="t-body-md font-serif" style={{ margin: 0 }}>{e.reflection}</p>}
                    {e.prayer && (
                      <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>
                        <strong>Oração:</strong> {e.prayer}
                      </p>
                    )}
                    {e.gratitude && (
                      <p className="t-body-sm" style={{ color: 'var(--ds-success)' }}>
                        <strong>Gratidão:</strong> {e.gratitude}
                      </p>
                    )}
                  </div>
                  <TheologyIconButton label="Excluir registro do diário" onClick={() => void onDeleteEntry(e.id)}>
                    <Trash2 size={15} />
                  </TheologyIconButton>
                </div>
              </TheologyCard>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function FavoritesPage({
  favorites,
  highlights,
  onRemoveFavorite,
  onRemoveHighlight,
  onOpenLessonReader,
  onOpenDevotionalReader,
}: {
  favorites: FavoriteItem[];
  highlights: TextHighlight[];
  onRemoveFavorite: (item: FavoriteItem) => void;
  onRemoveHighlight: (id: string) => void;
  onOpenLessonReader: (id: string) => void;
  onOpenDevotionalReader: (id: string) => void;
}) {
  return (
    <div className="th-stack-lg">
      <TheologySectionHeader
        eyebrow="Curadoria pessoal"
        title="Favoritos e destaques"
        description="Acesse rapidamente aulas, livros, devocionais marcados e trechos destacados durante o modo leitura."
      />

      <div className="ds-grid-2" style={{ alignItems: 'start' }}>
        <TheologyCard>
          <h3 className="t-headline-sm" style={{ marginBottom: 12 }}>Favoritos ({favorites.length})</h3>
          {favorites.length === 0 ? (
            <TheologyEmptyState
              title="Nenhum item favoritado"
              description="Use o ícone de marcador em aulas, livros ou no modo de leitura para salvar itens aqui."
            />
          ) : (
            <div className="th-stack-xs">
              {favorites.map(f => (
                <div key={f.key} className="th-between" style={{ padding: '10px 0', borderBottom: '1px solid var(--ds-border-subtle)' }}>
                  <div style={{ minWidth: 0 }}>
                    <span className="t-label-sm" style={{ color: 'var(--ds-gold-text)' }}>{f.kind.toUpperCase()}</span>
                    <strong className="t-title-sm" style={{ display: 'block' }}>{f.title}</strong>
                    <span className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>{f.subtitle}</span>
                  </div>
                  <div className="th-row" style={{ gap: 6 }}>
                    {f.kind === 'lesson' && (
                      <TheologyOutlinedButton size="sm" onClick={() => onOpenLessonReader(f.targetId)}>Ler</TheologyOutlinedButton>
                    )}
                    {f.kind === 'devotional' && (
                      <TheologyOutlinedButton size="sm" onClick={() => onOpenDevotionalReader(f.targetId)}>Ler</TheologyOutlinedButton>
                    )}
                    <TheologyIconButton label={`Remover favorito ${f.title}`} onClick={() => onRemoveFavorite(f)}>
                      <Bookmark size={15} />
                    </TheologyIconButton>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TheologyCard>

        <TheologyCard>
          <h3 className="t-headline-sm" style={{ marginBottom: 12 }}>Destaques de leitura ({highlights.length})</h3>
          {highlights.length === 0 ? (
            <TheologyEmptyState
              title="Nenhum trecho destacado"
              description="No Modo de Leitura, adicione destaques em ouro, azul, verde ou rosa para revisões futuras."
            />
          ) : (
            <div className="th-stack-sm">
              {highlights.map(h => (
                <div key={h.id} className="ds-highlight-box th-between" style={{ background: `var(--ds-hl-${h.color})`, margin: 0 }}>
                  <div>
                    <p className="t-body-md font-serif" style={{ margin: 0 }}>“{h.excerpt}”</p>
                    {h.note && <span className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>{h.note}</span>}
                  </div>
                  <TheologyIconButton label="Excluir destaque" onClick={() => onRemoveHighlight(h.id)}>
                    <Trash2 size={15} />
                  </TheologyIconButton>
                </div>
              ))}
            </div>
          )}
        </TheologyCard>
      </div>
    </div>
  );
}

export function ProgressPage({
  activePlan,
  planLessons,
  analytics,
  prefs,
  records,
  onUpdateGoal,
}: {
  activePlan: AcademicPlanRecord;
  planLessons: UnifiedLessonItem[];
  analytics: AnalyticsSnapshot;
  prefs: UserWebPreferences;
  records: Record<string, ProgressRecord>;
  onUpdateGoal: (hours: number, lessonsPerWeek: number) => Promise<void>;
}) {
  const [hoursGoal, setHoursGoal] = useState(String(prefs.weeklyHoursGoal));
  const [lessonsGoal, setLessonsGoal] = useState(String(prefs.weeklyLessonsGoal));

  const monthlyData = MONTH_SHORT.map((label, i) => {
    const m = String(i + 1).padStart(2, '0');
    const monthLessons = planLessons.filter(l => l.date.slice(5, 7) === m);
    const done = monthLessons.filter(l => records[`lesson:${l.id}`]?.payload.status === 'Sim').length;
    return { label, value: done, max: monthLessons.length };
  });

  return (
    <div className="th-stack-lg">
      <TheologySectionHeader
        eyebrow={`ANALYTICS ACADÊMICO REAL · ${activePlan.title.toUpperCase()}`}
        title="Metas, conquistas e progresso"
        description="Todos os indicadores refletem exclusivamente suas atividades registradas neste plano — sem projeções artificiais ou números simulados."
      />

      <div className="ds-grid-3">
        <TheologyCard>
          <div className="th-row" style={{ justifyContent: 'space-around' }}>
            <TheologyCircularProgress percent={analytics.annualPercent} label="Aulas" valueLabel={`${analytics.annualPercent}%`} />
            <TheologyCircularProgress percent={analytics.devotionalPercent} label="Devocional" valueLabel={`${analytics.devotionalPercent}%`} tone="gold" />
          </div>
        </TheologyCard>

        <TheologyCard>
          <h3 className="t-title-md" style={{ marginBottom: 10 }}>Resumo consolidado</h3>
          <div className="th-stack-xs">
            <div className="th-between"><span className="t-body-sm">Horas em foco</span><strong className="tabular-nums">{analytics.totalStudyHours}h</strong></div>
            <div className="th-between"><span className="t-body-sm">Sequência ativa</span><strong className="tabular-nums">{analytics.studyStreakDays} dia(s)</strong></div>
            <div className="th-between"><span className="t-body-sm">Entregas concluídas</span><strong className="tabular-nums">{analytics.completedAssignments}/{analytics.totalAssignments}</strong></div>
            <div className="th-between"><span className="t-body-sm">Média em simulados</span><strong className="tabular-nums">{analytics.averageQuizScore !== null ? `${analytics.averageQuizScore}%` : '—'}</strong></div>
          </div>
        </TheologyCard>

        <TheologyCard>
          <h3 className="t-title-md" style={{ marginBottom: 10 }}>Metas semanais</h3>
          <div className="th-stack-xs">
            <TheologyTextField label="Horas por semana" type="number" value={hoursGoal} onChange={setHoursGoal} />
            <TheologyTextField label="Aulas por semana" type="number" value={lessonsGoal} onChange={setLessonsGoal} />
            <TheologyButton
              size="sm"
              onClick={() => void onUpdateGoal(Math.max(1, Number(hoursGoal) || 7.5), Math.max(1, Number(lessonsGoal) || 5))}
            >
              Salvar metas
            </TheologyButton>
          </div>
        </TheologyCard>
      </div>

      <TheologyCard>
        <TheologySectionHeader eyebrow={`Evolução ${activePlan.year}`} title="Distribuição mensal de encontros" />
        <TheologyChart data={monthlyData} />
      </TheologyCard>

      <TheologyCard>
        <TheologySectionHeader eyebrow="Marcos de constância" title="Conquistas pessoais" />
        <div className="ds-grid-2">
          {analytics.achievements.map(a => (
            <TheologyAchievementCard key={a.id} item={a} />
          ))}
        </div>
      </TheologyCard>

      <TheologyCard compact>
        <span className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
          Declaração pessoal: os indicadores acima constituem registro particular de autoacompanhamento e não representam certificação acadêmica formal de instituição de ensino.
        </span>
      </TheologyCard>
    </div>
  );
}

export function AchievementsPage({ analytics }: { analytics: AnalyticsSnapshot }) {
  const unlockedCount = analytics.achievements.filter(a => a.unlocked).length;
  const totalCount = analytics.achievements.length;
  const pct = totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0;

  return (
    <div className="th-stack-lg" data-testid="achievements-page-v4">
      <TheologySectionHeader
        eyebrow="GAMIFICAÇÃO VISUAL & MARCOS REAIS"
        title="Conquistas de formação"
        description="Emblemas vetoriais desbloqueados automaticamente conforme você avança nas aulas, devocionais, obras bibliográficas, entregas e horas de foco."
        action={
          <TheologyBadge tone="gold" icon={<Award size={13} />}>
            {unlockedCount}/{totalCount} desbloqueadas ({pct}%)
          </TheologyBadge>
        }
      />

      <div className="ds-grid-2">
        {analytics.achievements.map(item => (
          <TheologyAchievementCard key={item.id} item={item} />
        ))}
      </div>

      <TheologyCard compact>
        <span className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
          Nota de transparência: as conquistas acima representam marcos motivacionais pessoais baseados exclusivamente no seu histórico real local, sem constituir diploma ou certificação acadêmica oficial.
        </span>
      </TheologyCard>
    </div>
  );
}

export function PreferencesPage({
  prefs,
  authUser,
  authLoading,
  authError,
  onSignInGoogle,
  onSwitchGoogleAccount,
  onSignOutGoogle,
  onSavePrefs,
  onOpenGallery,
}: {
  prefs: UserWebPreferences;
  authUser: AuthenticatedGoogleUser | null;
  authLoading: boolean;
  authError: string;
  onSignInGoogle: () => void;
  onSwitchGoogleAccount: () => void;
  onSignOutGoogle: () => void;
  onSavePrefs: (patch: Partial<UserWebPreferences>) => Promise<void>;
  onOpenGallery?: () => void;
}) {
  const [name, setName] = useState(prefs.displayName);

  return (
    <div className="th-stack-lg">
      <TheologySectionHeader
        eyebrow="Personalização, conta e acessibilidade"
        title="Preferências do estudante"
        description="Conecte sua conta Google real para sincronizar entre dispositivos, ajuste seu nome de exibição independente e personalize tema e leitura."
      />

      <TheologyAccountCard
        user={authUser}
        displayName={prefs.displayName}
        cloudConfigured={cloudConfigured}
        authLoading={authLoading}
        authError={authError}
        onSignInGoogle={onSignInGoogle}
        onSwitchAccount={onSwitchGoogleAccount}
        onSignOut={onSignOutGoogle}
      />

      <div className="ds-grid-2">
        <TheologyCard>
          <h3 className="t-headline-sm" style={{ marginBottom: 14 }}>Nome de exibição no app</h3>
          <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)', marginBottom: 12 }}>
            Este nome é usado apenas nas saudações do painel e pode ser diferente do nome da sua conta Google.
          </p>
          <div className="th-stack-sm">
            <TheologyTextField
              label="Como deseja ser chamado na saudação?"
              value={name}
              onChange={setName}
              placeholder="Seu nome"
            />
            <TheologyButton size="sm" onClick={() => void onSavePrefs({ displayName: name.trim(), onboardingCompleted: true })}>
              Salvar nome de exibição
            </TheologyButton>
          </div>
        </TheologyCard>

        <TheologyCard>
          <h3 className="t-headline-sm" style={{ marginBottom: 14 }}>Tema e Leitura Editorial</h3>
          <div className="th-stack-md">
            <div>
              <span className="t-label-md" style={{ display: 'block', marginBottom: 8 }}>Aparência geral</span>
              <TheologyThemeSelector value={prefs.themeMode} onChange={themeMode => void onSavePrefs({ themeMode })} />
            </div>
            <TheologyReadingToolbar
              fontScale={prefs.readingFontScale}
              onFontScaleChange={readingFontScale => void onSavePrefs({ readingFontScale })}
              lineHeight={prefs.readingLineHeight}
              onLineHeightChange={readingLineHeight => void onSavePrefs({ readingLineHeight })}
              themeMode={prefs.themeMode}
              onThemeChange={themeMode => void onSavePrefs({ themeMode })}
            />
          </div>
        </TheologyCard>
      </div>

      {import.meta.env.DEV && onOpenGallery && (
        <TheologyCard compact>
          <div className="th-between" style={{ flexWrap: 'wrap' }}>
            <div>
              <strong className="t-title-sm">Design System 4.1 — Galeria de Componentes (Somente Desenvolvimento)</strong>
              <p className="t-body-sm" style={{ color: 'var(--ds-text-muted)' }}>
                Disponível apenas em modo dev local; automaticamente oculta em builds de produção.
              </p>
            </div>
            <TheologyOutlinedButton size="sm" icon={<Sparkles size={14} />} onClick={onOpenGallery}>
              Abrir galeria
            </TheologyOutlinedButton>
          </div>
        </TheologyCard>
      )}
    </div>
  );
}

export function MethodPage() {
  return (
    <div className="th-stack-lg">
      <TheologySectionHeader
        eyebrow="Fundamentação pedagógica"
        title="Método, grade semanal e fontes"
        description="Diretrizes oficiais que estruturam a sequência de estudos teológicos ao longo de 2027."
      />

      <div className="ds-grid-2">
        {methodSources.map((m, idx) => (
          <TheologyCard key={idx} compact>
            <div className="th-between" style={{ marginBottom: 6 }}>
              <span className="th-eyebrow">{String(m['Bloco'] ?? '')}</span>
              <span className="font-serif t-headline-sm" style={{ color: 'var(--ds-border)' }}>
                {String(idx + 1).padStart(2, '0')}
              </span>
            </div>
            <h3 className="t-title-md" style={{ marginBottom: 6 }}>{String(m['Princípio ou sequência'] ?? '')}</h3>
            <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>{String(m['Aplicação no plano 2027'] ?? '')}</p>
            {m['Fonte / URL'] && (
              <a
                href={String(m['Fonte / URL'])}
                target="_blank"
                rel="noreferrer"
                className="t-body-sm"
                style={{ color: 'var(--ds-ocean)', display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 8 }}
              >
                Consultar fonte <ArrowUpRight size={13} />
              </a>
            )}
          </TheologyCard>
        ))}
      </div>

      <TheologyCard>
        <TheologySectionHeader eyebrow="Rotina semanal" title="Distribuição das disciplinas" />
        <div className="th-stack-xs">
          {weeklyGrid.map((w, i) => (
            <div key={i} className="th-between" style={{ padding: '10px 0', borderBottom: i < weeklyGrid.length - 1 ? '1px solid var(--ds-border-subtle)' : 'none' }}>
              <div>
                <strong className="t-title-sm">{String(w['Dia'] ?? '')} — {String(w['Matéria'] ?? '')}</strong>
                <span className="t-body-sm" style={{ display: 'block', color: 'var(--ds-text-muted)' }}>
                  {String(w['Horário'] ?? '')} · {String(w['Período'] ?? '')}
                </span>
              </div>
              <TheologyBadge tone="neutral">{String(w['Aulas no ano'] ?? '')}</TheologyBadge>
            </div>
          ))}
        </div>
      </TheologyCard>

      <TheologyCard>
        <TheologySectionHeader eyebrow="Fichas e rubricas" title="Modelos de trabalho" />
        <div className="ds-grid-2">
          {modelSections.map((s, idx) => (
            <TheologyCard key={idx} compact>
              <h4 className="t-title-md" style={{ marginBottom: 8 }}>{s.title}</h4>
              <div className="th-stack-xs">
                {s.rows.map((r, j) => (
                  <div key={j}>
                    <strong className="t-label-lg">{r.label}</strong>
                    {r.description && <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>{r.description}</p>}
                  </div>
                ))}
              </div>
            </TheologyCard>
          ))}
        </div>
      </TheologyCard>
    </div>
  );
}

export function BackupPage({
  onExportJson,
  onExportCsv,
  onExportMarkdown,
  onRestoreJson,
  restoreError,
}: {
  onExportJson: () => Promise<void>;
  onExportCsv: () => void;
  onExportMarkdown: () => void;
  onRestoreJson: (file?: File) => Promise<void>;
  restoreError: string;
}) {
  return (
    <div className="th-stack-lg">
      <TheologySectionHeader
        eyebrow="Portabilidade e segurança"
        title="Backup, restauração e exportação"
        description="Exporte todo o seu progresso em JSON para restauração completa, ou gere planilhas CSV e relatórios Markdown."
      />

      {restoreError && <TheologyErrorState title="Falha na validação do backup" message={restoreError} />}

      <div className="ds-grid-2">
        <TheologyCard>
          <h3 className="t-headline-sm" style={{ marginBottom: 8 }}>Exportação de dados</h3>
          <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)', marginBottom: 16 }}>
            Inclui aulas, devocionais, entregas, caderno teológico, diário devocional, sessões Pomodoro e flashcards.
          </p>
          <div className="th-stack-xs">
            <TheologyButton fullWidth icon={<Download size={15} />} onClick={() => void onExportJson()}>
              Exportar backup completo (.json)
            </TheologyButton>
            <TheologyOutlinedButton fullWidth icon={<FileSpreadsheet size={15} />} onClick={onExportCsv}>
              Exportar progresso das aulas (.csv)
            </TheologyOutlinedButton>
            <TheologyOutlinedButton fullWidth icon={<FileText size={15} />} onClick={onExportMarkdown}>
              Exportar relatório e caderno (.md)
            </TheologyOutlinedButton>
          </div>
        </TheologyCard>

        <TheologyCard>
          <h3 className="t-headline-sm" style={{ marginBottom: 8 }}>Restaurar backup JSON</h3>
          <p className="t-body-sm" style={{ color: 'var(--ds-text-secondary)', marginBottom: 16 }}>
            Todos os arquivos passam por validação pré-voo de formato, notas (0–10) e datas ISO antes de gravar no armazenamento local.
          </p>
          <label className="th-btn th-btn-outlined th-btn-full" style={{ position: 'relative', overflow: 'hidden' }}>
            <Upload size={15} />
            <span>Selecionar arquivo .json</span>
            <input
              type="file"
              accept="application/json"
              style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}
              onChange={e => {
                void onRestoreJson(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        </TheologyCard>
      </div>
    </div>
  );
}

export function SyncSettingsPage({
  authUser,
  authError,
  syncState,
  syncMessage,
  syncProgressInfo,
  pendingOutboxCount,
  lastSyncReport,
  outboxAudit,
  busy,
  prefs,
  onSignInGoogle,
  onSwitchGoogleAccount,
  onSignOutGoogle,
  onOpenSyncDialog,
  performSync,
  onRetrySync,
  onExportBackup,
  onRestoreBackup,
  deleteAccount,
  onSavePrefs,
}: {
  authUser: AuthenticatedGoogleUser | null;
  authError?: string;
  syncState: CloudSyncVisualState;
  syncMessage: string;
  syncProgressInfo?: SyncBatchProgressEvent | null;
  pendingOutboxCount: number;
  lastSyncReport?: SyncExecutionResult | null;
  outboxAudit?: OutboxAuditSummary | null;
  busy: boolean;
  prefs: UserWebPreferences;
  onSignInGoogle: () => void;
  onSwitchGoogleAccount: () => void;
  onSignOutGoogle: () => void;
  onOpenSyncDialog: () => void;
  performSync: () => Promise<void>;
  onRetrySync?: () => Promise<void>;
  onExportBackup?: () => void;
  onRestoreBackup?: (file?: File) => void;
  deleteAccount: () => Promise<void>;
  onSavePrefs: (patch: Partial<UserWebPreferences>) => Promise<void>;
}) {
  const [reportCopied, setReportCopied] = useState(false);
  const badgeTone =
    syncState === 'synced'
      ? 'success'
      : syncState === 'partial' || syncState === 'pending' || syncState === 'offline' || syncState === 'unconfigured'
        ? 'warning'
        : syncState === 'error'
          ? 'error'
          : authUser
            ? 'info'
            : 'neutral';

  const badgeLabel =
    syncState === 'synced'
      ? 'Tudo atualizado'
      : syncState === 'partial'
        ? 'Sincronização parcial'
        : syncState === 'syncing'
          ? 'Sincronizando…'
          : syncState === 'pending'
            ? `${pendingOutboxCount} pendente(s)`
            : syncState === 'error'
              ? 'Erro de sincronização'
              : syncState === 'offline'
                ? 'Sem internet'
                : authUser
                  ? 'Conectado'
                  : cloudConfigured
                    ? 'Modo local'
                    : 'Servidor pendente';

  const erroredCount = Math.max(lastSyncReport?.failedCount ?? 0, outboxAudit?.erroredCount ?? 0);
  const privateLocalCount = outboxAudit?.privateLocalOnlyCount ?? lastSyncReport?.privateLocalOnlyCount ?? 0;

  return (
    <div className="th-stack-lg">
      <TheologySectionHeader
        eyebrow="OFFLINE-FIRST · GOOGLE AUTH + SUPABASE CLOUD"
        title="Dados, conta Google e sincronização"
        description="O aplicativo funciona 100% offline. Conecte sua conta Google via Supabase Auth para sincronizar planos acadêmicos, disciplinas, biblioteca pessoal e progresso entre dispositivos."
        action={
          <TheologyButton size="sm" icon={<Cloud size={15} />} onClick={onOpenSyncDialog}>
            Central de sincronização
          </TheologyButton>
        }
      />

      <TheologyAccountCard
        user={authUser}
        displayName={prefs.displayName}
        cloudConfigured={cloudConfigured}
        authLoading={busy}
        authError={authError || (syncState === 'error' ? syncMessage : '')}
        onSignInGoogle={onSignInGoogle}
        onSwitchAccount={onSwitchGoogleAccount}
        onSignOut={onSignOutGoogle}
      />

      <div className="ds-grid-2" style={{ alignItems: 'start' }}>
        <TheologyCard>
          <div className="th-between" style={{ marginBottom: 14 }}>
            <div className="th-row">
              {cloudConfigured ? (
                <Cloud size={19} style={{ color: 'var(--ds-success)' }} />
              ) : (
                <CloudOff size={19} style={{ color: 'var(--ds-warning-text)' }} />
              )}
              <h3 className="t-headline-sm">Fila Outbox e Nuvem</h3>
            </div>
            <TheologyBadge tone={badgeTone}>{badgeLabel}</TheologyBadge>
          </div>

          <div className="th-stack-sm">
            <div className="th-between">
              <span className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>Alterações pendentes elegíveis</span>
              <strong className="t-title-sm tabular-nums">{pendingOutboxCount}</strong>
            </div>
            <div className="th-between">
              <span className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>Última sincronização completa</span>
              <strong className="t-body-sm tabular-nums">
                {prefs.lastSyncedAt ? new Date(prefs.lastSyncedAt).toLocaleString('pt-BR') : 'Nenhuma ainda'}
              </strong>
            </div>
            <div className="th-between">
              <span className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>Biblioteca sincronizada / pendente</span>
              <strong className="t-body-sm tabular-nums">
                {outboxAudit?.booksSyncedCount ?? 0} sincronizado(s) · {outboxAudit?.booksPendingCount ?? 0} pendente(s)
              </strong>
            </div>
            <div className="th-between">
              <span className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>Privados apenas no dispositivo</span>
              <strong className="t-body-sm tabular-nums">{privateLocalCount}</strong>
            </div>
            {erroredCount > 0 && (
              <div className="th-between">
                <span className="t-body-sm" style={{ color: 'var(--ds-error)' }}>Itens com erro</span>
                <strong className="t-body-sm tabular-nums" style={{ color: 'var(--ds-error)' }}>
                  {erroredCount}
                </strong>
              </div>
            )}
            {(lastSyncReport?.recoveredCount ?? 0) > 0 && (
              <div className="th-between">
                <span className="t-body-sm" style={{ color: 'var(--ds-success)' }}>Registros recuperados da Outbox</span>
                <strong className="t-body-sm tabular-nums" style={{ color: 'var(--ds-success)' }}>
                  {lastSyncReport?.recoveredCount}
                </strong>
              </div>
            )}
            {lastSyncReport?.schemaProbe && (
              <div className="th-between">
                <span className="t-body-sm" style={{ color: 'var(--ds-text-secondary)' }}>Coluna public.books.book_format</span>
                <strong
                  className="t-body-sm"
                  style={{ color: lastSyncReport.schemaProbe.available ? 'var(--ds-success)' : 'var(--ds-error)' }}
                >
                  {lastSyncReport.schemaProbe.available
                    ? 'Disponível (API autenticada)'
                    : `Indisponível (${lastSyncReport.schemaProbe.code ?? 'erro'})`}
                </strong>
              </div>
            )}

            {syncState === 'syncing' && syncProgressInfo && syncProgressInfo.total > 0 && (
              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: 'var(--ds-academic-subtle)',
                  border: '1px solid var(--ds-border)',
                }}
                className="th-stack-xs"
              >
                <span className="t-body-sm">{syncProgressInfo.message}</span>
                <div style={{ height: 5, borderRadius: 999, background: 'var(--ds-border-subtle)', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: `${Math.min(100, Math.round((syncProgressInfo.processed / syncProgressInfo.total) * 100))}%`,
                      background: 'var(--ds-academic)',
                    }}
                  />
                </div>
              </div>
            )}

            {erroredCount > 0 && (outboxAudit?.errorGroups?.length ?? 0) > 0 && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'var(--ds-error-subtle)',
                  border: '1px solid var(--ds-border-subtle)',
                }}
                className="th-stack-xs"
              >
                <div className="th-between" style={{ gap: 6, flexWrap: 'wrap' }}>
                  <strong className="t-label-md" style={{ color: 'var(--ds-error)' }}>
                    Detalhes dos erros ({outboxAudit?.errorGroups[0]?.table} · {outboxAudit?.errorGroups[0]?.code ?? 'N/A'})
                  </strong>
                  <TheologyOutlinedButton
                    size="sm"
                    data-testid="settings-copy-sync-report-btn"
                    icon={reportCopied ? <Check size={13} /> : <Copy size={13} />}
                    onClick={async () => {
                      const json = buildSanitizedSyncDiagnosticReport({
                        appVersion: APP_VERSION,
                        buildId: BUILD_ID,
                        environmentLabel: detectRuntimeEnvironmentLabel(),
                        currentUrl: getSanitizedCurrentAppUrl() || 'N/A',
                        cloudConfigSource,
                        isOnline: typeof navigator === 'undefined' ? true : navigator.onLine,
                        isAuthenticated: Boolean(authUser),
                        syncState,
                        lastSyncedAt: prefs.lastSyncedAt,
                        pendingEligible: outboxAudit?.eligibleNowCount ?? 0,
                        awaitingRetry: outboxAudit?.awaitingRetryCount ?? 0,
                        erroredCount,
                        permanentErrorCount: outboxAudit?.permanentErrorCount ?? 0,
                        booksPendingCount: outboxAudit?.booksPendingCount ?? 0,
                        booksSyncedCount: outboxAudit?.booksSyncedCount ?? 0,
                        booksErroredCount: outboxAudit?.booksErroredCount ?? 0,
                        recoveredCount: lastSyncReport?.recoveredCount ?? 0,
                        booksSchemaProbe: lastSyncReport?.schemaProbe ?? null,
                        byEntityType: (outboxAudit?.byEntityType ?? {}) as Record<string, number | undefined>,
                        errorGroups: outboxAudit?.errorGroups ?? [],
                      });
                      try {
                        await navigator.clipboard?.writeText(json);
                        setReportCopied(true);
                        window.setTimeout(() => setReportCopied(false), 2600);
                      } catch {
                        setReportCopied(false);
                      }
                    }}
                  >
                    {reportCopied ? 'Relatório copiado' : 'Copiar relatório técnico'}
                  </TheologyOutlinedButton>
                </div>
                <p className="t-body-sm" style={{ color: 'var(--ds-error)', wordBreak: 'break-word' }}>
                  {outboxAudit?.errorGroups[0]?.count} registro(s): {outboxAudit?.errorGroups[0]?.message}
                </p>
              </div>
            )}

            {authUser && (
              <>
                <TheologyButton fullWidth loading={busy} icon={<RefreshCw size={15} />} onClick={() => void performSync()}>
                  Sincronizar agora
                </TheologyButton>
                {(syncState === 'partial' || syncState === 'error' || erroredCount > 0) && onRetrySync && (
                  <TheologyOutlinedButton fullWidth disabled={busy} icon={<RefreshCw size={15} />} onClick={() => void onRetrySync()}>
                    Tentar novamente agora
                  </TheologyOutlinedButton>
                )}
                <TheologyButton fullWidth variant="danger" disabled={busy} icon={<X size={15} />} onClick={() => void deleteAccount()}>
                  Excluir conta e dados sincronizados
                </TheologyButton>
              </>
            )}

            {(onExportBackup || onRestoreBackup) && (
              <div className="th-row-wrap" style={{ gap: 8, paddingTop: 4 }}>
                {onExportBackup && (
                  <TheologyOutlinedButton size="sm" icon={<Download size={14} />} onClick={onExportBackup}>
                    Exportar backup
                  </TheologyOutlinedButton>
                )}
                {onRestoreBackup && (
                  <label className="th-btn th-btn-outlined th-btn-sm" style={{ cursor: 'pointer', gap: 6 }}>
                    <Upload size={14} aria-hidden="true" />
                    <span>Restaurar backup</span>
                    <input
                      type="file"
                      accept="application/json,.json"
                      style={{ display: 'none' }}
                      onChange={e => {
                        onRestoreBackup(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                )}
              </div>
            )}

            {syncMessage && (
              <p
                className="t-body-sm"
                style={{
                  marginTop: 4,
                  color:
                    syncState === 'error'
                      ? 'var(--ds-error)'
                      : syncState === 'partial'
                        ? 'var(--ds-assessment)'
                        : 'var(--ds-success)',
                }}
              >
                {syncMessage}
              </p>
            )}
          </div>
        </TheologyCard>

        <TheologyCard>
          <div className="th-row" style={{ marginBottom: 14 }}>
            <ShieldCheck size={19} style={{ color: 'var(--ds-ocean)' }} />
            <h3 className="t-headline-sm">Privacidade e transparência</h3>
          </div>
          <div className="th-stack-sm">
            <label className="th-between" style={{ cursor: 'pointer' }}>
              <span className="t-body-sm">Sincronização automática ao recuperar conexão</span>
              <input
                type="checkbox"
                checked={prefs.autoSync}
                onChange={e => void onSavePrefs({ autoSync: e.target.checked })}
              />
            </label>
            <label className="th-between" style={{ cursor: 'pointer' }}>
              <span className="t-body-sm">Permitir sincronização do Caderno Teológico (opt-in)</span>
              <input
                type="checkbox"
                checked={prefs.allowPrivateNotesSync}
                onChange={e => void onSavePrefs({ allowPrivateNotesSync: e.target.checked })}
              />
            </label>
            <label className="th-between" style={{ cursor: 'pointer' }}>
              <span className="t-body-sm">Permitir sincronização do Diário Devocional (opt-in)</span>
              <input
                type="checkbox"
                checked={prefs.allowJournalSync}
                onChange={e => void onSavePrefs({ allowJournalSync: e.target.checked })}
              />
            </label>
            <TheologyDivider />
            <div className="ds-grid-2">
              <div style={{ minWidth: 0 }}><span className="t-label-md" style={{ color: 'var(--ds-text-muted)' }}>Fonte oficial 2027</span><strong className="t-body-sm" style={{ display: 'block', overflowWrap: 'anywhere' }}>{sourceInfo.file}</strong></div>
              <div style={{ minWidth: 0 }}><span className="t-label-md" style={{ color: 'var(--ds-text-muted)' }}>Integridade oficial</span><strong className="t-body-sm tabular-nums" style={{ display: 'block' }}>{lessonCount} aulas · {devotionals.length} devocionais · {books.length} livros · {indexes.length} índices</strong></div>
            </div>
            <div className="th-row-wrap" style={{ marginTop: 8 }}>
              <a href="/politica-de-privacidade.html" target="_blank" rel="noreferrer" className="t-body-sm" style={{ color: 'var(--ds-ocean)' }}>
                Política de privacidade <ArrowUpRight size={12} />
              </a>
              <a href="/solicitar-exclusao.html" target="_blank" rel="noreferrer" className="t-body-sm" style={{ color: 'var(--ds-ocean)' }}>
                Solicitar exclusão <ArrowUpRight size={12} />
              </a>
            </div>
          </div>
        </TheologyCard>
      </div>
    </div>
  );
}

export { CheckCircle2, LogIn, LogOut, TheologyProgressIndicator, type FormEvent };
