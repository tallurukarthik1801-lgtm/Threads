import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from 'react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const recentMessages = useRef(new Map());

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = 'info', duration = 3500) => {
      const normalized = `${type}:${String(message).trim()}`;
      const now = Date.now();

      const previous = recentMessages.current.get(normalized);

      if (previous && now - previous < 2500) {
        return null;
      }

      recentMessages.current.set(normalized, now);

      for (const [key, timestamp] of recentMessages.current.entries()) {
        if (now - timestamp > 10000) {
          recentMessages.current.delete(key);
        }
      }

      const id = `${now}-${Math.random().toString(36).slice(2, 7)}`;

      setToasts((prev) => [...prev, { id, message, type }]);

      if (duration > 0) {
        setTimeout(() => removeToast(id), duration);
      }

      return id;
    },
    [removeToast]
  );

  const toast = {
    info: (message, duration) =>
      showToast(message, 'info', duration),

    success: (message, duration) =>
      showToast(message, 'success', duration),

    error: (message, duration) =>
      showToast(message, 'error', duration),
  };

  return (
    <ToastContext.Provider value={{ toasts, toast, removeToast }}>
      {children}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error('useToast must be used within ToastProvider');
  }

  return context;
}