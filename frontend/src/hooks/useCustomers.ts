'use client';

import useSWR from 'swr';
import { api } from '@/lib/api';
import type { Contract, ContractRate, Customer, CustomerWithCounts } from '@/lib/types';
import type { ContractInput, ContractRateInput, CustomerInput } from '@/lib/validators';

export function useCustomers(options: { activeOnly?: boolean } = {}) {
  const query = options.activeOnly ? '?activeOnly=true' : '';
  return useSWR<CustomerWithCounts[]>(`/api/customers${query}`, (url: string) =>
    api.get<{ items: CustomerWithCounts[] }>(url).then((response) => response.items),
  );
}

export function useContracts(customerId?: number | string | null) {
  const query = customerId == null ? '' : `?customerId=${encodeURIComponent(customerId)}`;
  return useSWR<Contract[]>(`/api/contracts${query}`, (url: string) =>
    api.get<{ items: Contract[] }>(url).then((response) => response.items),
  );
}

export function createCustomer(input: CustomerInput): Promise<Customer> {
  return api.post<Customer>('/api/customers', input);
}

export function updateCustomer(id: number, input: Partial<CustomerInput>): Promise<Customer> {
  return api.patch<Customer>(`/api/customers/${id}`, input);
}

export function deleteCustomer(id: number): Promise<{ deleted: boolean }> {
  return api.delete<{ deleted: boolean }>(`/api/customers/${id}`);
}

export function createContract(input: ContractInput): Promise<Contract> {
  return api.post<Contract>('/api/contracts', input);
}

export function updateContract(id: number, input: Partial<ContractInput>): Promise<Contract> {
  return api.patch<Contract>(`/api/contracts/${id}`, input);
}

export function deleteContract(id: number): Promise<{ deleted: boolean }> {
  return api.delete<{ deleted: boolean }>(`/api/contracts/${id}`);
}

// ─── Contract Rates — ราคาต่อแผ่นของสัญญา ─────────────────────────────────────

/** GET /api/contracts/[id]/rates → คืน items */
export function useContractRates(contractId: number | null) {
  const key = contractId == null ? null : `/api/contracts/${contractId}/rates`;
  return useSWR<ContractRate[]>(key, (url: string) =>
    api.get<{ items: ContractRate[] }>(url).then((response) => response.items),
  );
}

/** POST /api/contracts/[id]/rates (permission: customer:manage) */
export function createContractRate(
  contractId: number,
  input: ContractRateInput,
): Promise<ContractRate> {
  return api.post<ContractRate>(`/api/contracts/${contractId}/rates`, input);
}

/** PATCH /api/contracts/[id]/rates/[rateId] (permission: customer:manage) */
export function updateContractRate(
  contractId: number,
  rateId: number,
  input: ContractRateInput,
): Promise<ContractRate> {
  return api.patch<ContractRate>(`/api/contracts/${contractId}/rates/${rateId}`, input);
}

/** DELETE /api/contracts/[id]/rates/[rateId] (permission: customer:manage) */
export function deleteContractRate(
  contractId: number,
  rateId: number,
): Promise<{ deleted: boolean }> {
  return api.delete<{ deleted: boolean }>(`/api/contracts/${contractId}/rates/${rateId}`);
}
