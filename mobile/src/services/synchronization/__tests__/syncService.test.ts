import { syncNow } from '../syncService';
import { apiRequest } from '@/services/api/client';
import { authService } from '@/services/api/authService';
import { reminderRepository } from '@/services/database/reminderRepository';
import { reconcileAllSchedules } from '@/services/notifications/notificationEngine';
import { useReminderStore } from '@/store/reminderStore';

jest.mock('@/services/api/client', () => ({
  apiRequest: jest.fn(),
}));

jest.mock('@/services/api/authService', () => ({
  authService: {
    isAuthenticated: jest.fn(async () => true),
    registerPushDevice: jest.fn(async () => undefined),
  },
}));

jest.mock('@/services/database/reminderRepository', () => ({
  reminderRepository: {
    getSyncQueue: jest.fn(),
    removeSyncQueueItem: jest.fn(async () => undefined),
    markRemindersSynced: jest.fn(async () => undefined),
    upsertReminder: jest.fn(async () => undefined),
    getAllReminders: jest.fn(async () => []),
    saveSetting: jest.fn(async () => undefined),
  },
}));

jest.mock('@/services/notifications/notificationEngine', () => ({
  reconcileAllSchedules: jest.fn(async () => undefined),
}));

describe('syncService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useReminderStore.setState({
      reminders: [
        {
          id: 'rem-1',
          userId: null,
          title: 'Local task',
          description: null,
          category: 'work',
          priority: 'medium',
          status: 'active',
          startAt: '2026-12-10T10:00:00.000Z',
          endAt: null,
          snoozedUntil: null,
          timezone: 'UTC',
          recurrenceEnabled: false,
          schedule: null,
          createdAt: '2026-12-09T10:00:00.000Z',
          updatedAt: '2026-12-09T10:00:00.000Z',
          completedAt: null,
          syncStatus: 'pending',
          version: 1,
        },
      ],
    });
  });

  it('pushes queued changes, clears queue, applies server changes, and reconciles notifications', async () => {
    (reminderRepository.getSyncQueue as jest.Mock).mockResolvedValueOnce([
      {
        id: 'q-1',
        entityType: 'reminder',
        entityId: 'rem-1',
        operation: 'create',
        payload: '{}',
        retryCount: 0,
        lastError: null,
        createdAt: '2026-12-09T10:00:00.000Z',
      },
    ]);

    (apiRequest as jest.Mock).mockResolvedValueOnce({
      server_time: '2026-12-09T10:05:00.000Z',
      applied_ids: ['rem-1'],
      conflicts: [],
      server_changes: [
        {
          id: 'rem-2',
          user_id: 'u1',
          title: 'Server task',
          description: null,
          category: 'personal',
          priority: 'high',
          status: 'active',
          start_at: '2026-12-11T09:00:00.000Z',
          end_at: null,
          snoozed_until: null,
          timezone: 'UTC',
          recurrence_enabled: false,
          version: 1,
          created_at: '2026-12-09T09:00:00.000Z',
          updated_at: '2026-12-09T09:00:00.000Z',
          completed_at: null,
          schedule: null,
        },
      ],
    });

    const result = await syncNow();
    expect(result.synced).toBe(true);
    expect(result.appliedCount).toBe(1);
    expect(result.pulledCount).toBe(1);
    expect(reminderRepository.removeSyncQueueItem).toHaveBeenCalledWith('q-1');
    expect(reminderRepository.markRemindersSynced).toHaveBeenCalledWith(['rem-1']);
    expect(reminderRepository.upsertReminder).toHaveBeenCalledTimes(1);
    expect(reconcileAllSchedules).toHaveBeenCalledTimes(1);
    expect(authService.registerPushDevice).toHaveBeenCalledTimes(1);
  });
});
