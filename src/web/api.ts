import type { PlanInput, UpdateInput } from '../contracts/schemas';
import type { Lane } from '../contracts/types/evaluation';
import type { Reason } from '../contracts/types/evaluation';
import type { NoteResult } from '../contracts/types/note';
import type { WorkspaceView } from '../contracts/types/workspace';

/** A response the server refused, with its stable code. A network failure is any other error. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.code ?? 'UNKNOWN',
      data?.message ?? response.statusText,
      data?.details,
    );
  }
  return data as T;
}

export const getWorkspace = () => call<WorkspaceView>('/api/workspace');

/** Every page reads the workspace through this one query, so they share its cache. */
export const workspaceQuery = { queryKey: ['workspace'], queryFn: getWorkspace };

export const resetWorkspace = (sampleDay: string) =>
  call<WorkspaceView>('/api/reset', 'POST', { sampleDay });

type BeforeAfter = Record<'before' | 'after', { lane: Lane | null; position: number | null }>;

/** Saves one update. The answer holds the lane and queue position before and after it. */
export const saveUpdate = (id: string, input: UpdateInput) =>
  call<BeforeAfter>(`/api/prospects/${id}/updates`, 'POST', input);

/** What saving would change. The server evaluates the rules and writes nothing. */
export const previewUpdate = (id: string, input: UpdateInput) =>
  call<BeforeAfter>(`/api/prospects/${id}/preview`, 'POST', input);

export const compareProspects = (ids: string[]) =>
  call<{ steps: { ahead: string; behind: string; reason: Reason }[] }>(
    `/api/compare?ids=${ids.map(encodeURIComponent).join(',')}`,
  );

export const readNote = (id: string, note: string) =>
  call<NoteResult>(`/api/prospects/${id}/note`, 'POST', { note });

/** Records the manager's choice. A revision older than the stored one is refused with a 409. */
export const confirmPlan = (input: PlanInput) => call<unknown>('/api/plan', 'PUT', input);
