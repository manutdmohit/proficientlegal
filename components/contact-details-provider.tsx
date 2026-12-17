'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { DEFAULT_CONTACT_DETAILS } from '@/lib/contact-details';
import type { ContactDetails } from '@/types/contact-details';

interface ContactDetailsContextValue {
  contactDetails: ContactDetails;
  refreshContactDetails: () => Promise<void>;
}

const ContactDetailsContext =
  createContext<ContactDetailsContextValue | null>(null);

export function ContactDetailsProvider({ children }: { children: ReactNode }) {
  const [contactDetails, setContactDetails] = useState(DEFAULT_CONTACT_DETAILS);

  const refreshContactDetails = useCallback(async () => {
    const response = await fetch('/api/contact-details', { cache: 'no-store' });
    if (!response.ok) {
      throw new Error('Failed to load contact details');
    }

    const data: ContactDetails = await response.json();
    setContactDetails(data);
  }, []);

  useEffect(() => {
    refreshContactDetails().catch((error: unknown) => {
      console.error('Unable to load public contact details:', error);
    });
  }, [refreshContactDetails]);

  return (
    <ContactDetailsContext.Provider
      value={{ contactDetails, refreshContactDetails }}
    >
      {children}
    </ContactDetailsContext.Provider>
  );
}

export function useContactDetails() {
  const context = useContext(ContactDetailsContext);
  if (!context) {
    throw new Error(
      'useContactDetails must be used within a ContactDetailsProvider'
    );
  }
  return context;
}
