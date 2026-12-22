// Theme color tokens derived from Askari Solar Energy UI/UX Design (Final v3)
export const COLORS = {
  darkGreen: '#0B3D2E',
  emerald: '#10B981',
  sunshineYellow: '#FFC93C',
  white: '#FFFFFF',
  background: '#F4F8F5',
  textDark: '#12221B',
  textMuted: '#6B7C74',
  error: '#DC2626',
  warning: '#F59E0B',
  borderLight: '#DCE7E0',
  surfaceSoft: '#EAF2ED',
} as const;

export const PAYMENT_CONFIG = {
  supportedMethods: ['cod'] as const,
  defaultMethod: 'cod' as const,
  freeDeliveryThresholdPkr: 50000,
  standardDeliveryFeePkr: 1500,
} as const;

