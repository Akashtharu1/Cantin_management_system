// =====================================================
// BMSIT Campus Canteen Pre-Order System — Type Definitions
// =====================================================

// --- User & Auth ---
export type UserRole = 'STUDENT' | 'FACULTY' | 'KITCHEN' | 'ADMIN';

export interface User {
  id: string;
  fullName: string;
  email: string;
  phoneNumber?: string;
  role: UserRole;
  department?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  role?: UserRole;
  department?: string;
  phoneNumber?: string;
}

// --- Menu ---
export type FoodType = 'VEG' | 'NON_VEG';

export type FoodCategory = 'Breakfast' | 'Lunch' | 'Snacks' | 'Beverages' | 'Specials';

export type AllergenTag = 'NUTS' | 'DAIRY' | 'GLUTEN' | 'EGGS' | 'SOY' | 'VEGAN' | 'JAIN';

export type MealWindow = 'BREAKFAST' | 'LUNCH' | 'EVENING' | 'ALL_DAY';

export interface MenuCustomization {
  id: string;
  label: string;        // e.g. "Extra sambar", "Less spicy"
  priceAddon: number;   // 0 for free mods, >0 for paid add-ons
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  category: FoodCategory;
  foodType: FoodType;
  preparationTime: number; // in minutes
  stockQuantity: number;
  isAvailable: boolean;
  isFeatured?: boolean;
  rating?: number;
  allergens?: AllergenTag[];
  mealWindow?: MealWindow;
  customizations?: MenuCustomization[];
  createdAt?: string;
  updatedAt?: string;
}

// --- Pickup Slots ---
export interface PickupSlot {
  id: string;
  date?: string;        // ISO date string (YYYY-MM-DD), undefined means recurring slot
  startTime: string;
  endTime: string;
  displayLabel: string;
  capacity: number;
  reservedCount: number;
  isActive: boolean;
  availableCapacity?: number;
  isFull?: boolean;
}

// --- Orders ---
export type OrderStatus = 'RECEIVED' | 'PREPARING' | 'READY' | 'DELIVERED' | 'CANCELLED';

export type PaymentStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';

export interface OrderItemCustomization {
  label: string;
  priceAddon: number;
}

export interface OrderItem {
  id: string;
  orderId?: string;
  menuItemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  foodType: FoodType;
  imageUrl?: string;
  customizations?: OrderItemCustomization[];
}

export interface Order {
  id: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  tokenNumber: string;
  pickupSlotId: string;
  pickupSlotLabel: string;
  subtotal: number;
  tax: number;
  totalAmount: number;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  items: OrderItem[];
  customerNotes?: string;
  paymentMethod: string;
  transactionId?: string;
  pickupOTP?: string;        // 4-digit OTP for counter verification
  cancelledAt?: string;
  cancelReason?: string;
  createdAt: string;
  updatedAt: string;
}

// --- Payments ---
export interface Payment {
  id: string;
  orderId: string;
  paymentGateway: 'UPI_QR' | 'RAZORPAY_SANDBOX' | 'CAMPUS_WALLET';
  transactionId: string;
  amount: number;
  paymentStatus: PaymentStatus;
  paymentReference?: string;
  webhookVerified?: boolean;
  createdAt: string;
}

export interface PaymentCreateResponse {
  transactionId: string;
  upiUri: string;
  razorpayOrderId?: string;
  amount: number;
  merchantName: string;
  expiresInSeconds: number;
}

// --- Inventory ---
export interface InventoryLog {
  id: string;
  menuItemId: string;
  menuItemName: string;
  changeType: 'RESTOCK' | 'DEDUCTION' | 'ADJUSTMENT' | 'CANCELLATION_RESTORE';
  quantityChanged: number;
  reason: string;
  createdAt: string;
}

// --- Cart ---
export interface CartItem {
  menuItem: MenuItem;
  quantity: number;
  selectedCustomizations?: OrderItemCustomization[];
}

// --- Analytics ---
export interface AnalyticsSummary {
  totalOrders: number;
  revenue: number;        // total revenue for the queried range
  todayRevenue: number;   // alias for revenue when range is TODAY
  monthlyRevenue: number; // alias for revenue when range is 30DAYS
  pendingOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  avgPrepTime: number;
  hourlyTrends: { hour: string; count: number; revenue: number }[];
  categoryBreakdown: { category: string; value: number; count: number }[];
  topDishes: { name: string; orders: number; revenue: number; category: string }[];
  dailyRevenue: { date: string; revenue: number; orders: number }[];
}

// --- Real-time Events ---
export interface RealtimeEventPayload {
  type:
    | 'order:created'
    | 'order:status_updated'
    | 'order:cancelled'
    | 'slot:updated'
    | 'menu:updated'
    | 'token:generated'
    | 'notification:push';
  data: any;
  timestamp: string;
}

// --- Push Notifications ---
export interface PushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

// --- Invoice ---
export interface Invoice {
  orderId: string;
  tokenNumber: string;
  customerName: string;
  customerEmail: string;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  gstBreakdown: { cgst: number; sgst: number };
  totalAmount: number;
  paymentMethod: string;
  transactionId: string;
  fssaiLicense: string;
  issuedAt: string;
  pickupSlot: string;
}

// --- API Response wrapper ---
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}
