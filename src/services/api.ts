import {
  MenuItem,
  PickupSlot,
  Order,
  User,
  AnalyticsSummary,
  RealtimeEventPayload,
  OrderStatus,
} from '../types';

const TOKEN_STORAGE_KEY = 'bmsit_canteen_token';

export class ApiService {
  private static baseUrl = '/api';

  // ── Token management ────────────────────────────────────────────────────

  static getToken(): string | null {
    try {
      return localStorage.getItem(TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  }

  static setToken(token: string): void {
    try {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } catch {
      // ignore
    }
  }

  static clearToken(): void {
    try {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  /**
   * Builds fetch headers, attaching `Authorization: Bearer <token>` when a
   * token is stored.
   */
  private static headers(extra?: Record<string, string>): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...extra,
    };
    const token = ApiService.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }

  // ── Real-time SSE event subscription ────────────────────────────────────

  public static subscribeToEvents(onEvent: (payload: RealtimeEventPayload) => void): () => void {
    if (typeof window === 'undefined') return () => {};

    const eventSource = new EventSource(`${this.baseUrl}/events/stream`);

    eventSource.onmessage = (event) => {
      try {
        const payload: RealtimeEventPayload = JSON.parse(event.data);
        if (payload.type) {
          onEvent(payload);
        }
      } catch {
        // ping or parse failure — ignore
      }
    };

    // Named event types sent by eventsRouter
    const eventTypes: Array<RealtimeEventPayload['type']> = [
      'order:created',
      'order:status_updated',
      'order:cancelled',
      'slot:updated',
      'menu:updated',
      'token:generated',
    ];
    for (const type of eventTypes) {
      eventSource.addEventListener(type, (e: MessageEvent) => {
        try {
          const payload: RealtimeEventPayload = JSON.parse(e.data);
          onEvent(payload);
        } catch {
          // ignore
        }
      });
    }

    eventSource.onerror = () => {
      // Browser auto-reconnects; just log
      console.warn('[SSE] Connection interrupted — browser will auto-reconnect.');
    };

    return () => {
      eventSource.close();
    };
  }

  // ── AUTH ────────────────────────────────────────────────────────────────

  /** Fetch all demo personas (no auth required). */
  public static async getPersonas(): Promise<User[]> {
    const res = await fetch(`${this.baseUrl}/auth/personas`, {
      headers: this.headers(),
    });
    const data = await res.json();
    return data.data ?? [];
  }

  /** Demo login — email only, no password. Returns token + user. */
  public static async demoLogin(email: string): Promise<{ user: User; token: string }> {
    const res = await fetch(`${this.baseUrl}/auth/demo-login`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Demo login failed');
    const token = data.data.token;
    this.setToken(token);
    return { user: data.data.user, token };
  }

  /** Full login with email + password. */
  public static async login(email: string, password: string): Promise<{ user: User; token: string }> {
    const res = await fetch(`${this.baseUrl}/auth/login`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Login failed');
    const token = data.data.token;
    this.setToken(token);
    return { user: data.data.user, token };
  }

  /** Register a new user. */
  public static async register(userData: {
    fullName: string;
    email: string;
    password: string;
    role?: string;
    department?: string;
    phoneNumber?: string;
  }): Promise<{ user: User; token: string }> {
    const res = await fetch(`${this.baseUrl}/auth/register`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(userData),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Registration failed');
    const token = data.data.token;
    this.setToken(token);
    return { user: data.data.user, token };
  }

  /** Get current authenticated user. */
  public static async getMe(): Promise<User> {
    const res = await fetch(`${this.baseUrl}/auth/me`, {
      headers: this.headers(),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Not authenticated');
    return data.data;
  }

  /** Log out — clear stored token. */
  public static logout(): void {
    this.clearToken();
  }

  // ── MENU ────────────────────────────────────────────────────────────────

  public static async getMenu(params?: {
    category?: string;
    foodType?: string;
    search?: string;
  }): Promise<MenuItem[]> {
    const query = params ? `?${new URLSearchParams(params as any).toString()}` : '';
    const res = await fetch(`${this.baseUrl}/menu${query}`, {
      headers: this.headers(),
    });
    const data = await res.json();
    return data.data ?? [];
  }

  public static async toggleAvailability(id: string): Promise<MenuItem> {
    const res = await fetch(`${this.baseUrl}/menu/${id}/availability`, {
      method: 'PATCH',
      headers: this.headers(),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
    return data.data;
  }

  public static async updateMenuItem(id: string, updates: Partial<MenuItem>): Promise<MenuItem> {
    const res = await fetch(`${this.baseUrl}/menu/${id}`, {
      method: 'PUT',
      headers: this.headers(),
      body: JSON.stringify(updates),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
    return data.data;
  }

  public static async addMenuItem(item: Omit<MenuItem, 'id' | 'createdAt' | 'updatedAt'>): Promise<MenuItem> {
    const res = await fetch(`${this.baseUrl}/menu`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(item),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
    return data.data;
  }

  public static async deleteMenuItem(id: string): Promise<boolean> {
    const res = await fetch(`${this.baseUrl}/menu/${id}`, {
      method: 'DELETE',
      headers: this.headers(),
    });
    const data = await res.json();
    return data.success;
  }

  // ── SLOTS ────────────────────────────────────────────────────────────────

  public static async getSlots(): Promise<PickupSlot[]> {
    const res = await fetch(`${this.baseUrl}/slots/availability`, {
      headers: this.headers(),
    });
    const data = await res.json();
    return data.data ?? [];
  }

  // ── ORDERS ────────────────────────────────────────────────────────────────

  public static async getOrders(params?: { status?: string; userId?: string }): Promise<Order[]> {
    const query = params ? `?${new URLSearchParams(params as any).toString()}` : '';
    const res = await fetch(`${this.baseUrl}/orders${query}`, {
      headers: this.headers(),
    });
    const data = await res.json();
    return data.data ?? [];
  }

  public static async getMyOrders(): Promise<Order[]> {
    const res = await fetch(`${this.baseUrl}/orders/my-orders`, {
      headers: this.headers(),
    });
    const data = await res.json();
    return data.data ?? [];
  }

  public static async createOrder(orderPayload: {
    pickupSlotId: string;
    items: Array<{ menuItemId: string; quantity: number }>;
    customerNotes?: string;
    paymentMethod?: string;
  }): Promise<Order> {
    const res = await fetch(`${this.baseUrl}/orders`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(orderPayload),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to place order');
    return data.data;
  }

  public static async updateOrderStatus(orderId: string, status: OrderStatus): Promise<Order> {
    const res = await fetch(`${this.baseUrl}/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: this.headers(),
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to update order status');
    return data.data;
  }

  public static async cancelOrder(orderId: string, reason: string): Promise<Order> {
    const res = await fetch(`${this.baseUrl}/orders/${orderId}/cancel`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ reason }),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to cancel order');
    return data.data;
  }

  public static async getInvoice(orderId: string) {
    const res = await fetch(`${this.baseUrl}/orders/${orderId}/invoice`, {
      headers: this.headers(),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to fetch invoice');
    return data.data;
  }

  // ── PAYMENTS ────────────────────────────────────────────────────────────────

  public static async createUpiPayment(orderId: string, amount: number): Promise<{
    transactionId: string;
    upiUri: string;
    amount: number;
    merchantName: string;
    expiresInSeconds: number;
  }> {
    const res = await fetch(`${this.baseUrl}/payments/create`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ orderId, amount, paymentGateway: 'UPI_QR' }),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to create payment');
    return data.data;
  }

  public static async verifyPayment(transactionId: string, paymentReference?: string) {
    const res = await fetch(`${this.baseUrl}/payments/verify`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ transactionId, paymentReference }),
    });
    const data = await res.json();
    return data;
  }

  // ── ADMIN & INVENTORY ────────────────────────────────────────────────────

  public static async getAdminDashboard(range?: 'TODAY' | '7DAYS' | '30DAYS'): Promise<AnalyticsSummary> {
    const query = range ? `?range=${range}` : '';
    const res = await fetch(`${this.baseUrl}/admin/dashboard${query}`, {
      headers: this.headers(),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to load dashboard');
    return data.data;
  }

  public static async getInventoryData() {
    const res = await fetch(`${this.baseUrl}/admin/inventory`, {
      headers: this.headers(),
    });
    const data = await res.json();
    return data.data;
  }

  public static async restockItem(menuItemId: string, quantity: number) {
    const res = await fetch(`${this.baseUrl}/admin/inventory/restock`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ menuItemId, quantity }),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to restock item');
    return data.data;
  }

  public static async getUsers() {
    const res = await fetch(`${this.baseUrl}/admin/users`, {
      headers: this.headers(),
    });
    const data = await res.json();
    return data.data ?? [];
  }

  public static async updateUserRole(userId: string, role: string) {
    const res = await fetch(`${this.baseUrl}/admin/users/${userId}/role`, {
      method: 'PATCH',
      headers: this.headers(),
      body: JSON.stringify({ role }),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to update role');
    return data.data;
  }

  // ── PUSH NOTIFICATIONS ────────────────────────────────────────────────────

  public static async getVapidPublicKey(): Promise<string> {
    const res = await fetch(`${this.baseUrl}/notifications/vapid-key`);
    const data = await res.json();
    return data.data?.publicKey || '';
  }

  public static async subscribeToNotifications(subscription: PushSubscriptionJSON) {
    const res = await fetch(`${this.baseUrl}/notifications/subscribe`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(subscription),
    });
    const data = await res.json();
    return data;
  }

  public static async unsubscribeFromNotifications() {
    const res = await fetch(`${this.baseUrl}/notifications/unsubscribe`, {
      method: 'DELETE',
      headers: this.headers(),
    });
    const data = await res.json();
    return data;
  }
}
