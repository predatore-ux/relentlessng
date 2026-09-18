import React, { createContext, useContext, useState, useEffect } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';

export interface GlobalSettings {
  whatsappNumber: string;
  bankName?: string;
  accountNumber?: string;
  accountName?: string;
  messageTemplate?: string;
  faqs?: string;
  privacyPolicy?: string;
  termsOfService?: string;
  email?: string;
  address?: string;
  instagram?: string;
  twitter?: string;
  facebook?: string;
  instagramGallery?: string[];
  showInstagramSection?: boolean;
}

interface SettingsContextType {
  settings: GlobalSettings | null;
  loading: boolean;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

const DEFAULT_SETTINGS: GlobalSettings = {
  whatsappNumber: '2348147106292',
  email: 'relentless.ng25@gmail.com',
  address: 'Lagos, Nigeria',
  instagram: 'relentless.ng',
  showInstagramSection: true,
};

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<GlobalSettings | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const docRef = doc(db, 'settings', 'global');
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        setSettings(docSnap.data() as GlobalSettings);
      } else {
        setSettings(DEFAULT_SETTINGS);
      }
      setLoading(false);
    }, (error) => {
      console.error('Error listening to global store settings:', error);
      setSettings(DEFAULT_SETTINGS);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return (
    <SettingsContext.Provider value={{ settings, loading }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
}
