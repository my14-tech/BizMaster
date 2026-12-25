import { prisma } from '../config/prisma';
import type { UpdateBusinessSettingsInput } from '../validators/settings';

function httpError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

export async function getBusinessSettings(businessId: string) {
  const settings = await prisma.businessSettings.findUnique({ where: { businessId } });
  if (!settings) throw httpError('Business settings not found', 404);
  return settings;
}

export async function updateBusinessSettings(
  businessId: string,
  input: UpdateBusinessSettingsInput,
) {
  return prisma.businessSettings.upsert({
    where: { businessId },
    create: { businessId, ...input },
    update: input,
  });
}
