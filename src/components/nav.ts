import {
  House, UtensilsCrossed, BookOpen, Camera, ShoppingBasket, PartyPopper, Dumbbell, Droplet, Flame, Timer, ChartColumn, ClipboardList,
  Trophy, Bot, Route, Pill, Bell, Plug, Settings, UserRound,
} from 'lucide-react';

export type NavItem = { href: string; label: string; icon: typeof House; desc?: string };

export const NAV_GROUPS: { title: string | null; items: NavItem[] }[] = [
  { title: null, items: [{ href: '/dashboard', label: 'Home', icon: House }] },
  {
    title: 'Nutrition',
    items: [
      { href: '/meals', label: 'My Meals', icon: UtensilsCrossed, desc: 'Daily & weekly meal planner' },
      { href: '/journal', label: 'Food Journal', icon: BookOpen, desc: 'Log meals & quick-add favourites' },
      { href: '/scanner', label: 'Food Scanner', icon: Camera, desc: 'Analyse a meal photo with AI' },
      { href: '/grocery', label: 'Grocery Lists', icon: ShoppingBasket, desc: 'Built from your meal plan' },
      { href: '/events', label: 'Special Events', icon: PartyPopper, desc: 'Parties, holidays, eating out' },
    ],
  },
  {
    title: 'Activity',
    items: [
      { href: '/activity', label: 'Workouts', icon: Dumbbell, desc: 'Weekly plan, logging & history' },
      { href: '/hydration', label: 'Hydration', icon: Droplet, desc: 'Water goal & history' },
      { href: '/habits', label: 'Habits & Streaks', icon: Flame, desc: 'Daily check-ins' },
      { href: '/fasting', label: 'Fasting', icon: Timer, desc: 'Information & tracker (adults)' },
    ],
  },
  {
    title: 'Insights',
    items: [
      { href: '/stats', label: 'Statistics', icon: ChartColumn, desc: 'Trends & charts' },
      { href: '/reports', label: 'Weekly Review', icon: ClipboardList, desc: 'Your Sunday summary' },
      { href: '/challenges', label: 'Challenges', icon: Trophy, desc: 'Challenges & badges' },
    ],
  },
  {
    title: 'Assistant',
    items: [
      { href: '/assistant', label: 'AI Assistant', icon: Bot, desc: 'Ask anything about food' },
      { href: '/routine', label: 'My Daily Routine', icon: Route, desc: 'Your day at a glance' },
      { href: '/learn', label: 'Supplement Guide', icon: Pill, desc: 'Nutrition education' },
    ],
  },
  {
    title: 'Account',
    items: [
      { href: '/notifications', label: 'Notifications', icon: Bell, desc: 'Reminders & alerts' },
      { href: '/integrations', label: 'Connected Apps', icon: Plug, desc: 'Fitbit & manual activity' },
      { href: '/settings', label: 'Settings', icon: Settings, desc: 'Profile, privacy & account' },
    ],
  },
];

/** Short desktop sidebar; everything else lives under "More" (/me). */
export const SIDEBAR: NavItem[] = [
  { href: '/dashboard', label: 'Home', icon: House },
  { href: '/meals', label: 'Meals', icon: UtensilsCrossed },
  { href: '/scanner', label: 'Scan food', icon: Camera },
  { href: '/journal', label: 'Food log', icon: BookOpen },
  { href: '/activity', label: 'Workouts', icon: Dumbbell },
  { href: '/stats', label: 'Progress', icon: ChartColumn },
  { href: '/me', label: 'More', icon: UserRound },
];

/** Phone: icon-only pill (Scan, food, exercise and water live behind the round + button). */
export const BOTTOM_NAV: NavItem[] = [
  { href: '/dashboard', label: 'Home', icon: House },
  { href: '/meals', label: 'Meals', icon: UtensilsCrossed },
  { href: '/stats', label: 'Progress', icon: ChartColumn },
  { href: '/me', label: 'Profile', icon: UserRound },
];

export const QUICK_ADD: NavItem[] = [
  { href: '/scanner', label: 'Scan food', icon: Camera },
  { href: '/journal?add=1', label: 'Log food', icon: BookOpen },
  { href: '/activity?log=1', label: 'Log exercise', icon: Dumbbell },
  { href: '/hydration', label: 'Water', icon: Droplet },
];
