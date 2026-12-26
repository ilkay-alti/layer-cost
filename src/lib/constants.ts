export const CURRENCY_CODES = ['TRY', 'USD', 'EUR', 'GBP'] as const;

export const FILAMENT_MATERIALS = [
  'PLA',
  'PETG',
  'ABS',
  'ASA',
  'TPU',
  'PA',
  'PC',
  'PVA',
  'HIPS',
  'OTHER',
] as const;

export const SPOOL_STATUSES = ['ACTIVE', 'LOW', 'EMPTY', 'ARCHIVED'] as const;

export const SUPPLY_CATEGORIES = ['HARDWARE', 'PACKAGING', 'CONSUMABLE', 'SHIPPING'] as const;

export const SLICER_FILE_TYPES = ['THREE_MF', 'GCODE', 'MANUAL'] as const;

export const PRINT_JOB_STATUSES = [
  'QUEUED',
  'PRINTING',
  'COMPLETED',
  'FAILED',
  'CANCELLED',
] as const;

export const PRODUCT_STOCK_TX_TYPES = [
  'PRINT_COMPLETED',
  'PRINT_REVERT',
  'MANUAL_ADJUSTMENT',
  'DIRECT_SALE',
  'PARTNER_DELIVERY',
  'PARTNER_RETURN',
] as const;

export const PARTNER_TYPES = ['CONSIGNMENT', 'WHOLESALE', 'ONLINE'] as const;

export const PAYMENT_METHODS = ['CASH', 'BANK_TRANSFER', 'POS_CARD', 'OTHER'] as const;

export const DELIVERY_STATUSES = ['PREPARING', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED'] as const;
