export const api = import.meta.env.VITE_API_ORIGIN ?? (import.meta.env.DEV ? 'http://localhost:3000' : 'https://api.hoopknowledge.com');
export type Player = { id: string; name: string };
export type Team = { id: string; abbr: string; name: string; slug: string };

export async function request<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(api + '/v2/' + path, {
    signal,
    ...(body === undefined ? {} : {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? 'The server could not complete the request.');
  return result;
}

export const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong.';
