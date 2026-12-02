import { Router, Request, Response } from 'express';
import type { RealtimeEventPayload } from '../../types/index.js';

const eventsRouter = Router();

export type SSEClient = (event: RealtimeEventPayload) => void;

export const sseClients: Set<SSEClient> = new Set();

/**
 * Broadcast an event to all connected SSE clients.
 */
export function broadcast(type: RealtimeEventPayload['type'], data: any): void {
  const payload: RealtimeEventPayload = {
    type,
    data,
    timestamp: new Date().toISOString(),
  };
  for (const client of sseClients) {
    try {
      client(payload);
    } catch (err) {
      console.error('Error dispatching SSE event:', err);
    }
  }
}

/**
 * GET /stream — Server-Sent Events endpoint.
 * Clients connect here and receive real-time updates.
 */
eventsRouter.get('/stream', (req: Request, res: Response) => {
  // Set SSE headers
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  // Send initial connection event
  res.write(`data: ${JSON.stringify({ type: 'connected', timestamp: new Date().toISOString() })}\n\n`);

  // Register client callback
  const clientCallback: SSEClient = (event: RealtimeEventPayload) => {
    res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
  };
  sseClients.add(clientCallback);

  // Keep-alive every 20 seconds
  const keepAlive = setInterval(() => {
    res.write(`: keep-alive\n\n`);
  }, 20_000);

  // Clean up on close
  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(clientCallback);
  });
});

export { eventsRouter };
