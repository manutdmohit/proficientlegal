'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useContactDetails } from '@/components/contact-details-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function ContactDetailsSettings() {
  const { contactDetails, refreshContactDetails } = useContactDetails();
  const [address, setAddress] = useState(contactDetails.address);
  const [phone, setPhone] = useState(contactDetails.phone);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setAddress(contactDetails.address);
    setPhone(contactDetails.phone);
  }, [contactDetails]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);

    try {
      const response = await fetch('/api/admin/settings/contact-details', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address, phone }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to update contact details');
      }

      await refreshContactDetails();
      toast.success('Contact details updated successfully');
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Failed to update contact details'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="contact-address">Sydney office address</Label>
        <Input
          id="contact-address"
          value={address}
          maxLength={200}
          onChange={(event) => setAddress(event.target.value)}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="contact-phone">Contact phone</Label>
        <Input
          id="contact-phone"
          type="tel"
          value={phone}
          maxLength={50}
          onChange={(event) => setPhone(event.target.value)}
          required
        />
      </div>
      <Button type="submit" disabled={loading}>
        {loading ? 'Updating...' : 'Update Contact Details'}
      </Button>
    </form>
  );
}
