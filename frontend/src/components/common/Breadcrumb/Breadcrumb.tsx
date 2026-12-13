import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import './breadcrumb.css';

interface BreadcrumbItem {
  label: string;
  path?: string;
}

interface BreadcrumbEntry {
  path: string;
  label: string;
}

interface BreadcrumbProps {
  items: BreadcrumbItem[];
}

interface BreadcrumbHistoryContextValue {
  entries: BreadcrumbEntry[];
  setCurrentLabel: (path: string, label: string) => void;
}

const STORAGE_KEY = 'urfucampusflow-breadcrumb-history-v2';
const BreadcrumbHistoryContext = createContext<BreadcrumbHistoryContextValue | null>(null);

const isTransientRoute = (pathname: string) =>
  pathname === '/login' || pathname === '/sso' || pathname === '/outlook/callback';

const getRouteLabel = (pathname: string): string => {
  if (pathname === '/') return 'Главная';
  if (pathname === '/cases') return 'Все кейсы';
  if (pathname === '/cases/create') return 'Создание кейса';
  if (/^\/cases\/[^/]+\/edit$/.test(pathname)) return 'Редактирование кейса';
  if (/^\/cases\/[^/]+\/comments$/.test(pathname)) return 'Комментарии';
  if (/^\/cases\/[^/]+\/history$/.test(pathname)) return 'История команд';
  if (/^\/cases\/[^/]+$/.test(pathname)) return 'Просмотр кейса';
  if (pathname === '/teams') return 'Все команды';
  if (pathname === '/teams/create') return 'Создание команды';
  if (/^\/teams\/[^/]+\/edit$/.test(pathname)) return 'Редактирование команды';
  if (/^\/teams\/[^/]+\/history$/.test(pathname)) return 'История кейсов';
  if (/^\/teams\/[^/]+\/meetings\/[^/]+\/edit$/.test(pathname)) return 'Редактирование встречи';
  if (/^\/teams\/[^/]+\/meetings\/[^/]+$/.test(pathname)) return 'Встреча';
  if (/^\/teams\/[^/]+$/.test(pathname)) return 'Просмотр команды';
  if (pathname === '/meetings') return 'Все встречи';
  if (pathname === '/report') return 'Отчёт';
  if (pathname === '/teamproject') return 'TeamProject';
  if (pathname === '/bot-management') return 'Управление ботом';
  return 'Страница';
};

const readStoredHistory = (): BreadcrumbEntry[] => {
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is BreadcrumbEntry =>
      !!item && typeof item.path === 'string' && typeof item.label === 'string'
    );
  } catch {
    return [];
  }
};

const saveHistory = (entries: BreadcrumbEntry[]) => {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Breadcrumbs continue to work for the current page if session storage is unavailable.
  }
};

export const BreadcrumbHistoryProvider = ({ children }: { children: ReactNode }) => {
  const location = useLocation();
  const [entries, setEntries] = useState<BreadcrumbEntry[]>(readStoredHistory);

  useEffect(() => {
    if (isTransientRoute(location.pathname)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setEntries([]);
      try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* ignore storage errors */ }
      return;
    }

    setEntries((current) => {
      if (location.pathname === '/') {
        const home: BreadcrumbEntry[] = [{ path: '/', label: 'Главная' }];
        saveHistory(home);
        return home;
      }

      const existingIndex = current.findIndex((entry) => entry.path === location.pathname);
      let next: BreadcrumbEntry[];

      if (existingIndex >= 0) {
        next = current.slice(0, existingIndex + 1);
      } else {
        next = [...current, { path: location.pathname, label: getRouteLabel(location.pathname) }];
      }

      saveHistory(next);
      return next;
    });
  }, [location.pathname]);

  const setCurrentLabel = useCallback((path: string, label: string) => {
    if (!label) return;
    setEntries((current) => {
      const index = current.findIndex((entry) => entry.path === path);
      if (index >= 0 && current[index].label === label) return current;
      const next = [...current];
      if (index >= 0) {
        next[index] = { ...next[index], label };
      } else {
        next.push({ path, label });
      }
      saveHistory(next);
      return next;
    });
  }, []);

  return (
    <BreadcrumbHistoryContext.Provider value={{ entries, setCurrentLabel }}>
      {children}
    </BreadcrumbHistoryContext.Provider>
  );
};

const Breadcrumb = ({ items }: BreadcrumbProps) => {
  const location = useLocation();
  const context = useContext(BreadcrumbHistoryContext);
  const currentItem = items[items.length - 1];
  const currentLabel = currentItem?.label || getRouteLabel(location.pathname);

  useEffect(() => {
    context?.setCurrentLabel(location.pathname, currentLabel);
  }, [context, location.pathname, currentLabel]);

  const entries = context?.entries ?? [];
  const visibleEntries = entries.map((entry) =>
    entry.path === location.pathname ? { ...entry, label: currentLabel } : entry
  );

  const hasCurrentPage = visibleEntries.some((entry) => entry.path === location.pathname);
  const displayEntries = hasCurrentPage
    ? visibleEntries
    : [...visibleEntries, { path: location.pathname, label: currentLabel }];

  if (displayEntries.length === 0) return null;

  return (
    <nav className="breadcrumb" aria-label="Хлебные крошки">
      <ol>
        {displayEntries.map((entry, index) => {
          const isCurrent = index === displayEntries.length - 1;
          return (
            <li key={`${entry.path}-${index}`}>
              {index > 0 && <span className="breadcrumb-separator" aria-hidden="true">/</span>}
              {isCurrent ? (
                <span className="breadcrumb-current" aria-current="page">{entry.label}</span>
              ) : (
                <Link to={entry.path}>{entry.label}</Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

export default Breadcrumb;