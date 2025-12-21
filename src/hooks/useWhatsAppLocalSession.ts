import { useState, useEffect, useCallback } from "react";

export interface LocalWhatsAppSession {
  id: string;
  name: string;
  phone?: string;
  isConnected: boolean;
  connectedAt?: string;
  lastActivityAt?: string;
  createdAt: string;
}

const STORAGE_KEY = "whatsapp_local_sessions";

export function useWhatsAppLocalSession(userId: string | undefined) {
  const [localSessions, setLocalSessions] = useState<LocalWhatsAppSession[]>([]);

  // Load sessions from localStorage
  useEffect(() => {
    if (!userId) return;
    
    try {
      const stored = localStorage.getItem(`${STORAGE_KEY}_${userId}`);
      if (stored) {
        const parsed = JSON.parse(stored);
        setLocalSessions(parsed);
      }
    } catch (err) {
      console.error("Erro ao carregar sessões locais:", err);
    }
  }, [userId]);

  // Save sessions to localStorage
  const saveSessions = useCallback((sessions: LocalWhatsAppSession[]) => {
    if (!userId) return;
    
    try {
      localStorage.setItem(`${STORAGE_KEY}_${userId}`, JSON.stringify(sessions));
      setLocalSessions(sessions);
    } catch (err) {
      console.error("Erro ao salvar sessões locais:", err);
    }
  }, [userId]);

  // Add or update a session
  const saveSession = useCallback((session: Omit<LocalWhatsAppSession, "id" | "createdAt"> & { id?: string }) => {
    const now = new Date().toISOString();
    const newSession: LocalWhatsAppSession = {
      id: session.id || crypto.randomUUID(),
      name: session.name,
      phone: session.phone,
      isConnected: session.isConnected,
      connectedAt: session.isConnected ? session.connectedAt || now : undefined,
      lastActivityAt: now,
      createdAt: now,
    };

    const existingIndex = localSessions.findIndex(s => s.id === newSession.id || s.name === newSession.name);
    
    if (existingIndex >= 0) {
      // Update existing
      const updated = [...localSessions];
      updated[existingIndex] = {
        ...updated[existingIndex],
        ...newSession,
        createdAt: updated[existingIndex].createdAt, // Keep original creation date
      };
      saveSessions(updated);
      return updated[existingIndex];
    } else {
      // Add new
      const updated = [...localSessions, newSession];
      saveSessions(updated);
      return newSession;
    }
  }, [localSessions, saveSessions]);

  // Mark session as connected
  const markConnected = useCallback((sessionId: string, phone?: string) => {
    const now = new Date().toISOString();
    const updated = localSessions.map(s => 
      s.id === sessionId 
        ? { ...s, isConnected: true, connectedAt: now, lastActivityAt: now, phone: phone || s.phone }
        : s
    );
    saveSessions(updated);
  }, [localSessions, saveSessions]);

  // Mark session as disconnected
  const markDisconnected = useCallback((sessionId: string) => {
    const now = new Date().toISOString();
    const updated = localSessions.map(s => 
      s.id === sessionId 
        ? { ...s, isConnected: false, lastActivityAt: now }
        : s
    );
    saveSessions(updated);
  }, [localSessions, saveSessions]);

  // Remove a session
  const removeSession = useCallback((sessionId: string) => {
    const updated = localSessions.filter(s => s.id !== sessionId);
    saveSessions(updated);
  }, [localSessions, saveSessions]);

  // Clear all sessions
  const clearAllSessions = useCallback(() => {
    saveSessions([]);
  }, [saveSessions]);

  // Update last activity
  const updateLastActivity = useCallback((sessionId: string) => {
    const now = new Date().toISOString();
    const updated = localSessions.map(s => 
      s.id === sessionId 
        ? { ...s, lastActivityAt: now }
        : s
    );
    saveSessions(updated);
  }, [localSessions, saveSessions]);

  return {
    localSessions,
    saveSession,
    markConnected,
    markDisconnected,
    removeSession,
    clearAllSessions,
    updateLastActivity,
  };
}
