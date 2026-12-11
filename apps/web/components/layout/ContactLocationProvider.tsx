'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import type { FooterContent } from '@vsmedu/contracts/footer';

export const contactLocationLabels = {
  andheri: 'Andheri – Campus',
  borivali: 'Borivali – Branch Office',
  ghatkopar: 'Ghatkopar – Branch Office',
} as const;

export type ContactLocationId = keyof typeof contactLocationLabels;
export type ContactPhone = { label: string; href: string };
export type ContactLocationOption = { id: ContactLocationId; label: string; address: string; mapLink: string; hours: string; phones: ContactPhone[] };

type BranchText = FooterContent['contactPage']['hours'];
const DEFAULT_CONTACT_HOURS: BranchText = { andheri: '', borivali: 'Wednesday / Friday, 2 PM – 6 PM', ghatkopar: 'Tuesday / Thursday, 2 PM – 6 PM' };
const DEFAULT_CONTACT_PHONES: BranchText = { andheri: '', borivali: '7304343460', ghatkopar: '7304343478' };

/** "7304343460 | 022 1234 5678" → dialable links; 10-digit mobiles read "73043 43460". */
export function parseContactPhones(value: string): ContactPhone[] {
  return value.split(/[|,\n]/).map((part) => part.trim()).filter(Boolean).map((part) => {
    const digits = part.replace(/\D/g, '');
    const local = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
    if (local.length === 10 && !/[a-z]/i.test(part)) return { label: `${local.slice(0, 5)} ${local.slice(5)}`, href: `tel:+91${local}` };
    return { label: part, href: `tel:${part.replace(/[^\d+]/g, '')}` };
  });
}

const DEFAULT_CONTACT_LOCATIONS: FooterContent['contactPage']['locations'] = {
  andheri: '5th Floor, Valia College Building, Cosmopolitan Education Society Road, Andheri & D. N. Nagar Metro Station, Andheri (West), Mumbai – 400 053.',
  borivali: '',
  ghatkopar: '',
};
const DEFAULT_CONTACT_MAP_LINKS: FooterContent['contactPage']['mapLinks'] = {
  andheri: '',
  borivali: '',
  ghatkopar: '',
};

type ContactLocationContextValue = {
  isContactPage: boolean;
  locations: ContactLocationOption[];
  selectedLocation: ContactLocationOption;
  setSelectedLocationId: (id: ContactLocationId) => void;
};

const ContactLocationContext = createContext<ContactLocationContextValue | null>(null);

export function ContactLocationProvider({ locations, mapLinks, hours, phones, children }: { locations?: FooterContent['contactPage']['locations'] | null; mapLinks?: FooterContent['contactPage']['mapLinks'] | null; hours?: BranchText | null; phones?: BranchText | null; children: ReactNode }) {
  const pathname = usePathname();
  const [selectedLocationId, setSelectedLocationId] = useState<ContactLocationId>('andheri');
  const configuredLocations = locations ?? DEFAULT_CONTACT_LOCATIONS;
  const configuredMapLinks = mapLinks ?? DEFAULT_CONTACT_MAP_LINKS;
  const options = (Object.keys(contactLocationLabels) as ContactLocationId[]).map((id) => ({
    id,
    label: contactLocationLabels[id],
    address: configuredLocations?.[id] ?? DEFAULT_CONTACT_LOCATIONS[id],
    mapLink: configuredMapLinks?.[id] ?? DEFAULT_CONTACT_MAP_LINKS[id],
    hours: (hours ?? DEFAULT_CONTACT_HOURS)[id] ?? DEFAULT_CONTACT_HOURS[id],
    phones: parseContactPhones((phones ?? DEFAULT_CONTACT_PHONES)[id] ?? DEFAULT_CONTACT_PHONES[id]),
  }));
  const selectedLocation = options.find((location) => location.id === selectedLocationId) ?? options[0]!;

  return (
    <ContactLocationContext.Provider value={{
      isContactPage: pathname === '/contact-us' || pathname === '/contact-us/',
      locations: options,
      selectedLocation,
      setSelectedLocationId,
    }}>
      {children}
    </ContactLocationContext.Provider>
  );
}

export function useContactLocation() {
  const context = useContext(ContactLocationContext);
  if (!context) throw new Error('useContactLocation must be used inside ContactLocationProvider');
  return context;
}
