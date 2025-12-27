export interface ShippingAddress {
  firstName: string;
  lastName: string;
  phone: string;
  street: string;
  numberExterior?: string;
  numberInterior?: string;
  colony?: string;
  city: string;
  state: string;
  postalCode: string;
  references?: string;
}

export interface CustomerAddress {
  id: string;
  customerId: string;
  label: string;
  firstName: string;
  lastName: string;
  phone?: string;
  street: string;
  numberExterior?: string;
  numberInterior?: string;
  colony?: string;
  city: string;
  state: string;
  postalCode: string;
  references?: string;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateAddressRequest {
  label: string;
  firstName: string;
  lastName: string;
  phone?: string;
  street: string;
  numberExterior?: string;
  numberInterior?: string;
  colony?: string;
  city: string;
  state: string;
  postalCode: string;
  references?: string;
  isDefault?: boolean;
}

export interface UpdateAddressRequest extends Partial<CreateAddressRequest> {
  id: string;
}

