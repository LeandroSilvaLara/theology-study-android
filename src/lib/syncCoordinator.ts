/**
 * Plano Teológico 4.5 — SyncCoordinator
 *
 * Centraliza todos os disparos de sincronização (login inicial, alterações locais com debounce,
 * reconexão de rede, botão manual, retry com backoff exponencial e múltiplas abas):
 * - Single-flight mutex por usuário (impede requisições sobrepostas).
 * - Coalescência de gatilhos pendentes em no máximo 1 execução subsequente.
 * - Cancelamento seguro por geração (epoch) ao desconectar ou trocar de conta Google.
 * - Agendamento preciso pelo menor `nextRetryAt` futuro (elimina loops infinitos).
 * - Coordenação entre abas via Web Locks API + BroadcastChannel (com fallback seguro).
 */

export type SyncTriggerReason =
  | 'initial_login'
  | 'mutation'
  | 'reconnect'
  | 'manual'
  | 'retry_backoff'
  | 'cross_tab_refresh';

export interface SyncCoordinatorRunContext {
  userId: string;
  reason: SyncTriggerReason;
  resetBackoff: boolean;
  isCancelled: () => boolean;
}

export interface SyncCoordinatorRunOutcome {
  status: 'synced' | 'partial' | 'error' | 'offline' | 'cancelled';
  nextRetryAt: string | null;
}

export type SyncExecutorFn<T extends SyncCoordinatorRunOutcome = SyncCoordinatorRunOutcome> = (
  ctx: SyncCoordinatorRunContext,
) => Promise<T>;

export interface SyncCoordinatorOptions {
  debounceMs?: number;
  maxRetryDelayMs?: number;
  minRetryDelayMs?: number;
  channelName?: string;
  onCrossTabSynced?: (userId: string) => void;
}

const DEFAULT_CHANNEL_NAME = 'plano-teologico-sync-v45';

export class SyncCoordinator<T extends SyncCoordinatorRunOutcome = SyncCoordinatorRunOutcome> {
  private activeUserId: string | null = null;
  private epoch = 0;
  private inFlightPromise: Promise<T | null> | null = null;
  private queuedTrigger: { reason: SyncTriggerReason; resetBackoff: boolean } | null = null;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private channel: BroadcastChannel | null = null;
  private readonly debounceMs: number;
  private readonly minRetryDelayMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly onCrossTabSynced?: (userId: string) => void;

  constructor(
    private readonly executor: SyncExecutorFn<T>,
    options?: SyncCoordinatorOptions,
  ) {
    this.debounceMs = options?.debounceMs ?? 2000;
    this.minRetryDelayMs = options?.minRetryDelayMs ?? 1500;
    this.maxRetryDelayMs = options?.maxRetryDelayMs ?? 30 * 60 * 1000;
    this.onCrossTabSynced = options?.onCrossTabSynced;

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.channel = new BroadcastChannel(options?.channelName ?? DEFAULT_CHANNEL_NAME);
        this.channel.onmessage = (event: MessageEvent) => {
          const data = event.data as { type?: string; userId?: string } | null;
          if (data?.type === 'sync_completed' && data.userId && data.userId === this.activeUserId) {
            this.onCrossTabSynced?.(data.userId);
          }
        };
      } catch {
        this.channel = null;
      }
    }
  }

  /**
   * Atualiza o usuário autenticado ativo. Caso o usuário saia ou troque de conta,
   * incrementa o epoch e cancela timers pendentes para impedir qualquer gravação cruzada.
   */
  setActiveUser(userId: string | null): void {
    if (this.activeUserId === userId) return;
    this.activeUserId = userId;
    this.epoch += 1;
    this.queuedTrigger = null;
    this.clearTimers();
  }

  isRunning(): boolean {
    return this.inFlightPromise !== null;
  }

  getActiveUserId(): string | null {
    return this.activeUserId;
  }

  clearTimers(): void {
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (this.retryTimer !== null) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }

  dispose(): void {
    this.epoch += 1;
    this.activeUserId = null;
    this.queuedTrigger = null;
    this.clearTimers();
    try {
      this.channel?.close();
    } catch {
      // Ignore close errors
    }
    this.channel = null;
  }

  /**
   * Agenda sincronização após mutação local com debounce para agrupar edições rápidas.
   */
  scheduleMutationSync(userId: string): void {
    if (!userId || userId !== this.activeUserId) return;
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
    }
    const capturedEpoch = this.epoch;
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      if (this.epoch !== capturedEpoch || this.activeUserId !== userId) return;
      void this.trigger(userId, 'mutation', { resetBackoff: false });
    }, this.debounceMs);
  }

  /**
   * Agenda exatamente uma tentativa futura respeitando o `nextRetryAt` do backoff exponencial,
   * impedindo loops infinitos quando existem itens pendentes aguardando retry.
   */
  scheduleRetryFor(userId: string, nextRetryAtIso: string | null): void {
    if (this.retryTimer !== null) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    if (!userId || userId !== this.activeUserId || !nextRetryAtIso) return;
    const targetMs = Date.parse(nextRetryAtIso);
    if (!Number.isFinite(targetMs)) return;

    const rawDelay = targetMs - Date.now();
    const delayMs = Math.min(this.maxRetryDelayMs, Math.max(this.minRetryDelayMs, rawDelay + 150));
    const capturedEpoch = this.epoch;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      if (this.epoch !== capturedEpoch || this.activeUserId !== userId) return;
      void this.trigger(userId, 'retry_backoff', { resetBackoff: false });
    }, delayMs);
  }

  /**
   * Executa sincronização sob proteção single-flight + Web Lock entre abas.
   * Se já houver uma execução em andamento para o mesmo usuário, enfileira no máximo 1 nova rodada.
   */
  async trigger(
    userId: string,
    reason: SyncTriggerReason,
    options?: { resetBackoff?: boolean },
  ): Promise<T | null> {
    if (!userId || userId !== this.activeUserId) {
      return null;
    }
    const resetBackoff = Boolean(options?.resetBackoff);

    if (reason === 'manual' && this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }

    if (this.inFlightPromise) {
      this.queuedTrigger = {
        reason: reason === 'manual' ? 'manual' : this.queuedTrigger?.reason ?? reason,
        resetBackoff: resetBackoff || Boolean(this.queuedTrigger?.resetBackoff),
      };
      return this.inFlightPromise;
    }

    const capturedEpoch = this.epoch;
    const run = this.executeSingleFlight(userId, reason, resetBackoff, capturedEpoch);
    this.inFlightPromise = run;

    try {
      const result = await run;
      return result;
    } finally {
      if (this.inFlightPromise === run) {
        this.inFlightPromise = null;
      }
      const next = this.queuedTrigger;
      this.queuedTrigger = null;
      if (next && this.epoch === capturedEpoch && this.activeUserId === userId) {
        void this.trigger(userId, next.reason, { resetBackoff: next.resetBackoff });
      }
    }
  }

  private async executeSingleFlight(
    userId: string,
    reason: SyncTriggerReason,
    resetBackoff: boolean,
    capturedEpoch: number,
  ): Promise<T | null> {
    const isCancelled = () => this.epoch !== capturedEpoch || this.activeUserId !== userId;
    const invoke = async (): Promise<T | null> => {
      if (isCancelled()) return null;
      const outcome = await this.executor({ userId, reason, resetBackoff, isCancelled });
      if (isCancelled()) return null;

      if (outcome.nextRetryAt) {
        this.scheduleRetryFor(userId, outcome.nextRetryAt);
      } else if (this.retryTimer !== null) {
        clearTimeout(this.retryTimer);
        this.retryTimer = null;
      }

      if (outcome.status === 'synced' || outcome.status === 'partial') {
        try {
          this.channel?.postMessage({ type: 'sync_completed', userId, status: outcome.status });
        } catch {
          // Ignore BroadcastChannel errors
        }
      }

      return outcome;
    };

    const locks = typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
    if (locks && typeof locks.request === 'function') {
      try {
        return await locks.request(`plano-teologico-sync:${userId}`, async () => invoke());
      } catch {
        return invoke();
      }
    }
    return invoke();
  }
}
