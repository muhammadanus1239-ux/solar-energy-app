export type UserRole = 'customer' | 'admin';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentStatus = 'pending' | 'collected';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  photoUrl: string | null;
  isActive: boolean;
  createdAt: any;
}

export interface UserAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  city: string;
  area: string;
  street: string;
  isDefault: boolean;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  order: number;
  isActive: boolean;
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  categoryId: string;
  description: string;
  price: number;
  oldPrice?: number;
  discountPercent: number;
  images: string[];
  specs: Record<string, string>;
  features: string[];
  warranty: string;
  stock: number;
  inStock: boolean;
  isActive: boolean;
  isFeatured: boolean;
  ratingAvg: number;
  ratingCount: number;
  searchKeywords: string[];
  createdAt: any;
  updatedAt: any;
}

export interface PriceHistoryEntry {
  id: string;
  oldPrice: number;
  newPrice: number;
  changedBy: string;
  changedAt: any;
}

export interface Banner {
  id: string;
  imageUrl: string;
  title: string;
  subtitle?: string;
  link: string; // productId or categoryId
  order: number;
  isActive: boolean;
}

export interface CartItem {
  productId: string;
  qty: number;
}

export interface OrderItemSnapshot {
  productId: string;
  name: string;
  image: string;
  price: number;
  qty: number;
}

export interface OrderStatusHistoryItem {
  status: OrderStatus;
  at: any;
  by: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customer: {
    name: string;
    phone: string;
    email: string;
  };
  address: {
    city: string;
    area: string;
    street: string;
  };
  items: OrderItemSnapshot[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  payment: {
    method: 'cod';
    status: PaymentStatus;
  };
  status: OrderStatus;
  statusHistory: OrderStatusHistoryItem[];
  notes: string;
  stockDeducted: boolean;
  createdAt: any;
  updatedAt: any;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  userName: string;
  orderId: string;
  rating: number;
  comment: string;
  createdAt: any;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  orderId: string;
  read: boolean;
  createdAt: any;
}
