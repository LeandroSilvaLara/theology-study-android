import test from 'node:test';
import assert from 'node:assert/strict';
import { SyncCoordinator, type SyncCoordinatorRunContext, type SyncCoordinatorRunOutcome } from './syncCoordinator';

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

test('SyncCoordinator enforces single-flight mutex and coalesces concurrent triggers into at most 1 follow-up run', async () => {
  let concurrent = 0;
  let maxConcurrent = 0;
  const calls: Array<{ reason: string; resetBackoff: boolean }> = [];

  const coordinator = new SyncCoordinator<SyncCoordinatorRunOutcome>(
    async (ctx: SyncCoordinatorRunContext) => {
      concurrent += 1;
      maxConcurrent = Math.max(maxConcurrent, concurrent);
      calls.push({ reason: ctx.reason, resetBackoff: ctx.resetBackoff });
      await sleep(30);
      concurrent -= 1;
      return { status: 'synced', nextRetryAt: null };
    },
    { debounceMs: 15, minRetryDelayMs: 20 },
  );

  coordinator.setActiveUser('user-1');

  await Promise.all([
    coordinator.trigger('user-1', 'initial_login'),
    coordinator.trigger('user-1', 'mutation'),
    coordinator.trigger('user-1', 'reconnect'),
    coordinator.trigger('user-1', 'manual', { resetBackoff: true }),
    coordinator.trigger('user-1', 'mutation'),
  ]);

  // Wait for coalesced follow-up run to finish
  await sleep(60);
  coordinator.dispose();

  assert.equal(maxConcurrent, 1, 'SyncCoordinator must never run overlapping syncs');
  assert.equal(calls.length, 2, '5 overlapping triggers must coalesce into 1 active + 1 follow-up run');
  assert.equal(calls[0].reason, 'initial_login');
  assert.equal(calls[1].reason, 'manual');
  assert.equal(calls[1].resetBackoff, true);
});

test('SyncCoordinator debounces rapid local mutations into a single sync execution', async () => {
  let runCount = 0;
  const coordinator = new SyncCoordinator<SyncCoordinatorRunOutcome>(
    async () => {
      runCount += 1;
      return { status: 'synced', nextRetryAt: null };
    },
    { debounceMs: 35, minRetryDelayMs: 20 },
  );

  coordinator.setActiveUser('user-2');
  coordinator.scheduleMutationSync('user-2');
  await sleep(10);
  coordinator.scheduleMutationSync('user-2');
  await sleep(10);
  coordinator.scheduleMutationSync('user-2');

  await sleep(75);
  coordinator.dispose();

  assert.equal(runCount, 1, 'Rapid consecutive mutations must collapse into 1 debounced sync');
});

test('SyncCoordinator schedules exact nextRetryAt backoff timer without infinite loop', async () => {
  let attempts = 0;
  const coordinator = new SyncCoordinator<SyncCoordinatorRunOutcome>(
    async () => {
      attempts += 1;
      if (attempts === 1) {
        return {
          status: 'partial',
          nextRetryAt: new Date(Date.now() + 25).toISOString(),
        };
      }
      return { status: 'synced', nextRetryAt: null };
    },
    { debounceMs: 10, minRetryDelayMs: 15 },
  );

  coordinator.setActiveUser('user-3');
  const first = await coordinator.trigger('user-3', 'initial_login');
  assert.equal(first?.status, 'partial');
  assert.equal(attempts, 1);

  await sleep(220);
  coordinator.dispose();

  assert.equal(attempts, 2, 'Should fire exactly one scheduled backoff retry and stop once synced');
});

test('SyncCoordinator cancels in-flight epoch and clears timers on logout or account switch', async () => {
  let cancelledObserved = false;
  let secondUserRuns = 0;

  const coordinator = new SyncCoordinator<SyncCoordinatorRunOutcome>(
    async (ctx) => {
      if (ctx.userId === 'user-a') {
        await sleep(35);
        cancelledObserved = ctx.isCancelled();
        return { status: 'partial', nextRetryAt: new Date(Date.now() + 20).toISOString() };
      }
      secondUserRuns += 1;
      return { status: 'synced', nextRetryAt: null };
    },
    { debounceMs: 20, minRetryDelayMs: 15 },
  );

  coordinator.setActiveUser('user-a');
  const pending = coordinator.trigger('user-a', 'initial_login');
  coordinator.scheduleMutationSync('user-a');

  await sleep(10);
  // Switch to user-b while user-a is in-flight
  coordinator.setActiveUser('user-b');
  const resultA = await pending;
  assert.equal(resultA, null, 'Stale in-flight sync for old user must resolve null after epoch switch');
  assert.equal(cancelledObserved, true, 'isCancelled() must become true on account switch');

  await coordinator.trigger('user-b', 'initial_login');
  await sleep(60);
  coordinator.dispose();

  assert.equal(secondUserRuns, 1);
});
