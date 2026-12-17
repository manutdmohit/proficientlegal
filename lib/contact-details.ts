import { LOCATIONS_CONFIG } from '@/lib/config/locations';
import { ContactDetails } from '@/types/contact-details';

export const DEFAULT_CONTACT_DETAILS: ContactDetails = {
  address: LOCATIONS_CONFIG.locations.sydney.address,
  phone: LOCATIONS_CONFIG.contactInfo.phone,
};
