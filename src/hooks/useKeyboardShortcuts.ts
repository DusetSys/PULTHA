import { useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

interface ShortcutConfig {
  key: string;
  ctrl?: boolean;
  alt?: boolean;
  shift?: boolean;
  action: () => void;
  description: string;
}

export function useKeyboardShortcuts() {
  const navigate = useNavigate();

  const shortcuts: ShortcutConfig[] = [
    { key: 'd', alt: true, action: () => navigate('/dashboard'), description: 'Dashboard' },
    { key: 'c', alt: true, action: () => navigate('/contacts'), description: 'Contatos' },
    { key: 'f', alt: true, action: () => navigate('/formatting'), description: 'Formatação' },
    { key: 'l', alt: true, action: () => navigate('/lists'), description: 'Listas' },
    { key: 'a', alt: true, action: () => navigate('/analytics'), description: 'Analytics' },
    { key: 'm', alt: true, action: () => navigate('/campaigns'), description: 'Campanhas' },
    { key: 's', alt: true, action: () => navigate('/scraping'), description: 'Scraping' },
    { key: 'p', alt: true, action: () => navigate('/proxies'), description: 'Proxies' },
    { key: 'n', alt: true, action: () => navigate('/notifications'), description: 'Notificações' },
    { key: 'o', alt: true, action: () => navigate('/settings'), description: 'Configurações' },
    { key: '?', shift: true, action: () => showShortcutsHelp(), description: 'Ajuda de atalhos' },
  ];

  const showShortcutsHelp = useCallback(() => {
    const shortcutsList = shortcuts
      .map(s => {
        const keys = [];
        if (s.ctrl) keys.push('Ctrl');
        if (s.alt) keys.push('Alt');
        if (s.shift) keys.push('Shift');
        keys.push(s.key.toUpperCase());
        return `${keys.join('+')} → ${s.description}`;
      })
      .join('\n');
    
    toast.info('Atalhos de Teclado', {
      description: shortcutsList,
      duration: 5000,
    });
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Don't trigger shortcuts when typing in inputs
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLSelectElement
      ) {
        return;
      }

      for (const shortcut of shortcuts) {
        const keyMatch = event.key.toLowerCase() === shortcut.key.toLowerCase();
        const ctrlMatch = shortcut.ctrl ? event.ctrlKey : !event.ctrlKey;
        const altMatch = shortcut.alt ? event.altKey : !event.altKey;
        const shiftMatch = shortcut.shift ? event.shiftKey : !event.shiftKey;

        if (keyMatch && ctrlMatch && altMatch && shiftMatch) {
          event.preventDefault();
          shortcut.action();
          return;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate]);

  return { shortcuts, showShortcutsHelp };
}
