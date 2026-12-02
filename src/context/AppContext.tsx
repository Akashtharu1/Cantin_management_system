import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import {
  User,
  UserRole,
  MenuItem,
  PickupSlot,
  Order,
  CartItem,
  RealtimeEventPayload,
  OrderStatus,
} from '../types';
import { ApiService } from '../services/api';
import { audioService } from '../utils/audio';

interface AppContextType {
  // Auth
  isAuthenticated: boolean;
  currentUser: User | null;
  login: (user: User) => void;
  logout: () => void;

  // Role
  activeRole: UserRole;

  // View Navigation
  currentView: 'home' | 'menu' | 'track' | 'kds' | 'public' | 'admin' | 'history';
  setCurrentView: (view: 'home' | 'menu' | 'track' | 'kds' | 'public' | 'admin' | 'history') => void;

  // Menu & Slots
  menuItems: MenuItem[];
  isLoadingMenu: boolean;
  refreshMenu: () => Promise<void>;
  pickupSlots: PickupSlot[];
  selectedSlot: PickupSlot | null;
  setSelectedSlot: (slot: PickupSlot | null) => void;
  refreshSlots: () => Promise<void>;

  // Cart
  cart: CartItem[];
  addToCart: (item: MenuItem) => void;
  removeFromCart: (itemId: string) => void;
  updateQuantity: (itemId: string, delta: number) => void;
  clearCart: () => void;
  cartSubtotal: number;
  cartTax: number;
  cartTotal: number;
  cartCount: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;

  // Orders & Real-time
  orders: Order[];
  myOrders: Order[];
  activeTrackedOrder: Order | null;
  setActiveTrackedOrder: (order: Order | null) => void;
  refreshOrders: () => Promise<void>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;

  // Settings
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  isDarkMode: boolean;
  toggleDarkMode: () => void;

  // Toast
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentView, setCurrentView] = useState<
    'home' | 'menu' | 'track' | 'kds' | 'public' | 'admin' | 'history'
  >('home');

  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [isLoadingMenu, setIsLoadingMenu] = useState<boolean>(false);
  const [pickupSlots, setPickupSlots] = useState<PickupSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<PickupSlot | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('bmsit_canteen_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [activeTrackedOrder, setActiveTrackedOrder] = useState<Order | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // ── Derived role ───────────────────────────────────────────────────────
  const activeRole: UserRole = currentUser?.role ?? 'STUDENT';

  // ── Persist cart ───────────────────────────────────────────────────────
  useEffect(() => {
    try {
      localStorage.setItem('bmsit_canteen_cart', JSON.stringify(cart));
    } catch {}
  }, [cart]);

  // ── Restore session from stored token on mount ─────────────────────────
  useEffect(() => {
    const token = ApiService.getToken();
    if (!token) return;
    ApiService.getMe()
      .then((user) => {
        setCurrentUser(user);
        setIsAuthenticated(true);
        // Route staff directly to their view
        if (user.role === 'KITCHEN') setCurrentView('kds');
        else if (user.role === 'ADMIN') setCurrentView('admin');
      })
      .catch(() => {
        // Token expired/invalid — clear it
        ApiService.clearToken();
      });
  }, []);

  // ── Load data once authenticated ───────────────────────────────────────
  useEffect(() => {
    if (!isAuthenticated) return;
    refreshMenu();
    refreshSlots();
    refreshOrders();
  }, [isAuthenticated]);

  // ── Auth actions ───────────────────────────────────────────────────────
  const login = (user: User) => {
    setCurrentUser(user);
    setIsAuthenticated(true);
    if (user.role === 'KITCHEN') setCurrentView('kds');
    else if (user.role === 'ADMIN') setCurrentView('admin');
    else setCurrentView('home');
  };

  const logout = () => {
    ApiService.logout();
    setCurrentUser(null);
    setIsAuthenticated(false);
    setOrders([]);
    setCart([]);
    setCurrentView('home');
  };

  // ── Data fetchers ──────────────────────────────────────────────────────
  const refreshMenu = async () => {
    try {
      setIsLoadingMenu(true);
      const items = await ApiService.getMenu();
      setMenuItems(items);
    } catch (err) {
      console.error('Failed to load menu:', err);
    } finally {
      setIsLoadingMenu(false);
    }
  };

  const refreshSlots = async () => {
    try {
      const slots = await ApiService.getSlots();
      setPickupSlots(slots);
      if (!selectedSlot && slots.length > 0) {
        const available = slots.find((s) => s.reservedCount < s.capacity) || slots[0];
        setSelectedSlot(available);
      }
    } catch (err) {
      console.error('Failed to load slots:', err);
    }
  };

  const refreshOrders = async () => {
    try {
      const role = currentUser?.role;
      // Staff get all orders; students/faculty get only their own
      const allOrders =
        role === 'KITCHEN' || role === 'ADMIN'
          ? await ApiService.getOrders()
          : await ApiService.getMyOrders();
      setOrders(allOrders);
      if (activeTrackedOrder) {
        const updated = allOrders.find((o) => o.id === activeTrackedOrder.id);
        if (updated) setActiveTrackedOrder(updated);
      }
    } catch (err) {
      console.error('Failed to load orders:', err);
    }
  };

  // ── SSE real-time events ───────────────────────────────────────────────
  useEffect(() => {
    if (!isAuthenticated) return;

    const unsubscribe = ApiService.subscribeToEvents((event: RealtimeEventPayload) => {
      if (event.type === 'order:created') {
        const newOrder: Order = event.data;
        // Staff see all new orders; students only see their own
        setOrders((prev) => {
          const isStaff = currentUser?.role === 'KITCHEN' || currentUser?.role === 'ADMIN';
          if (!isStaff && newOrder.userId !== currentUser?.id) return prev;
          return [newOrder, ...prev.filter((o) => o.id !== newOrder.id)];
        });
        if (soundEnabled) audioService.playNewOrderDing();
        showToast(`New Order ${newOrder.tokenNumber} placed!`);
      } else if (event.type === 'order:status_updated') {
        const { orderId, orderStatus, tokenNumber } = event.data;
        setOrders((prev) =>
          prev.map((o) =>
            o.id === orderId ? { ...o, orderStatus, updatedAt: event.timestamp } : o
          )
        );
        setActiveTrackedOrder((prev) => {
          if (prev && prev.id === orderId) {
            return { ...prev, orderStatus, updatedAt: event.timestamp };
          }
          return prev;
        });
        if (orderStatus === 'READY') {
          if (soundEnabled) audioService.playOrderReadyChime();
          showToast(`🔔 Token ${tokenNumber} is READY for pickup!`);
        } else if (orderStatus === 'PREPARING') {
          showToast(`👨‍🍳 Token ${tokenNumber} is now being prepared.`);
        }
      } else if (event.type === 'slot:updated') {
        const updatedSlot: PickupSlot = event.data;
        setPickupSlots((prev) => prev.map((s) => (s.id === updatedSlot.id ? updatedSlot : s)));
      } else if (event.type === 'menu:updated') {
        refreshMenu();
      }
    });

    return () => unsubscribe();
  }, [isAuthenticated, soundEnabled]);

  // ── Cart operations ────────────────────────────────────────────────────
  const addToCart = (item: MenuItem) => {
    if (!item.isAvailable || item.stockQuantity <= 0) {
      showToast(`${item.name} is currently out of stock`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.menuItem.id === item.id);
      if (existing) {
        return prev.map((i) =>
          i.menuItem.id === item.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { menuItem: item, quantity: 1 }];
    });
    showToast(`Added ${item.name} to cart`);
  };

  const removeFromCart = (itemId: string) => {
    setCart((prev) => prev.filter((i) => i.menuItem.id !== itemId));
  };

  const updateQuantity = (itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.menuItem.id === itemId) {
            const newQ = i.quantity + delta;
            return newQ > 0 ? { ...i, quantity: newQ } : null;
          }
          return i;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const clearCart = () => setCart([]);

  const cartSubtotal = cart.reduce((sum, item) => sum + item.menuItem.price * item.quantity, 0);
  const cartTax = Number((cartSubtotal * 0.05).toFixed(2));
  const cartTotal = Number((cartSubtotal + cartTax).toFixed(2));
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const myOrders =
    activeRole === 'KITCHEN' || activeRole === 'ADMIN'
      ? orders
      : orders.filter((o) => o.userId === currentUser?.id);

  const updateOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      const updated = await ApiService.updateOrderStatus(orderId, status);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
    } catch (err: any) {
      showToast(err.message || 'Failed to update order');
    }
  };

  const toggleDarkMode = () => {
    setIsDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      return next;
    });
  };

  return (
    <AppContext.Provider
      value={{
        isAuthenticated,
        currentUser,
        login,
        logout,
        activeRole,
        currentView,
        setCurrentView,
        menuItems,
        isLoadingMenu,
        refreshMenu,
        pickupSlots,
        selectedSlot,
        setSelectedSlot,
        refreshSlots,
        cart,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        cartSubtotal,
        cartTax,
        cartTotal,
        cartCount,
        isCartOpen,
        setIsCartOpen,
        orders,
        myOrders,
        activeTrackedOrder,
        setActiveTrackedOrder,
        refreshOrders,
        updateOrderStatus,
        soundEnabled,
        setSoundEnabled,
        isDarkMode,
        toggleDarkMode,
        toastMessage,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
};
