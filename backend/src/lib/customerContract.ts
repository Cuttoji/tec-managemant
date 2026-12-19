import { db } from '@/lib/db';
import { ApiError } from '@/lib/apiAuth';

/** Resolve and validate an optional customer/contract pair for an asset. */
export async function resolveCustomerContract(
  customerId: number | null | undefined,
  contractId: number | null | undefined,
): Promise<{ customerId: number | null; contractId: number | null }> {
  let resolvedCustomerId = customerId ?? null;
  const resolvedContractId = contractId ?? null;

  if (resolvedContractId !== null) {
    const contract = await db.contract.findUnique({
      where: { id: resolvedContractId },
      select: { customerId: true },
    });
    if (!contract) throw new ApiError(404, 'Contract not found');
    if (resolvedCustomerId !== null && resolvedCustomerId !== contract.customerId) {
      throw new ApiError(400, 'contractId must belong to customerId');
    }
    resolvedCustomerId = contract.customerId;
  } else if (resolvedCustomerId !== null) {
    const customer = await db.customer.findUnique({
      where: { id: resolvedCustomerId },
      select: { id: true },
    });
    if (!customer) throw new ApiError(404, 'Customer not found');
  }

  return { customerId: resolvedCustomerId, contractId: resolvedContractId };
}

/** Ensure an optional location belongs to the resolved customer (when both are set). */
export async function assertLocationCustomer(
  locationId: number | null | undefined,
  customerId: number | null,
): Promise<void> {
  if (locationId == null) return;

  const location = await db.location.findUnique({
    where: { id: locationId },
    select: { customerId: true },
  });
  if (!location) throw new ApiError(404, 'Location not found');
  if (location.customerId != null && customerId != null && location.customerId !== customerId) {
    throw new ApiError(400, 'locationId must belong to customerId');
  }
}
