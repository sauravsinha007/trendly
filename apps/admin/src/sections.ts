import type { BrandFeature } from '@trendly/brand';
import type { AdminArea } from '@trendly/shared';

export interface Section {
  path: string;
  name: string;
  /** The part of the role table (packages/shared/src/staff.ts) that opens this page. */
  area: AdminArea;
  /** The brand's feature switch (B4) that must be on. */
  feature?: BrandFeature;
  /** Line drawing on a 24 by 24 grid. */
  icon: string;
  /** Set until the page is built: what it will do. */
  soon?: string;
}

/** The side menu, in order. To build a page, remove its `soon` and add its route in App.tsx. */
export const sections: Section[] = [
  {
    path: '/orders',
    name: 'Orders',
    area: 'orders',
    icon: 'M6 8h12l1 13H5L6 8z M9 10V7a3 3 0 0 1 6 0v3',
    soon: 'See new orders, pack and ship them, and handle returns.',
  },
  {
    path: '/products',
    name: 'Products',
    area: 'catalogue',
    icon: 'M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z M4 7.5l8 4.5 8-4.5 M12 12v9',
  },
  {
    path: '/categories',
    name: 'Categories',
    area: 'catalogue',
    icon: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
  },
  {
    path: '/users',
    name: 'Users',
    area: 'customers',
    icon: 'M5.5 8a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0 M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6 M16 4.8a3.5 3.5 0 0 1 0 6.4 M17.5 14.4c2.1.8 3.5 2.9 3.5 5.6',
    soon: 'See customers and their orders, and block an account.',
  },
  {
    path: '/coupons',
    name: 'Coupons',
    area: 'marketing',
    icon: 'M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4V6z M14 9v1 M14 14v1',
    feature: 'coupons',
  },
  {
    path: '/staff',
    name: 'Staff',
    area: 'settings',
    icon: 'M3 5h18v14H3z M6.5 10.5a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M5.5 16c.4-1.6 1.5-2.3 3-2.3s2.6.7 3 2.3 M15 10h3 M15 14h3',
  },
  {
    path: '/feedback',
    name: 'Feedback',
    area: 'marketing',
    icon: 'M4 5h16v11H10l-5 4v-4H4z M8 9h8 M8 12h5',
    soon: 'Approve, hide and reply to reviews, and answer contact messages.',
  },
  {
    path: '/settings',
    name: 'Settings',
    area: 'settings',
    icon: 'M4 7h9 M17 7h3 M13 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M4 17h3 M11 17h9 M7 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
    soon: 'Change delivery charges, the return window, support contacts and policy text.',
  },
  {
    path: '/payments',
    name: 'Payments',
    area: 'orders',
    icon: 'M3 6h18v12H3z M3 10h18 M7 15h4',
    soon: 'See payments from Razorpay and send refunds.',
  },
  {
    path: '/activity',
    name: 'Activity',
    area: 'settings',
    icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18 M12 7v5l3 2',
  },
];
