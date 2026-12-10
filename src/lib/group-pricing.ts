export const MAX_TEACHERS_PER_GROUP = 15;

export function getGroupPricing(memberCount: number) {
  if (!Number.isInteger(memberCount) || memberCount < 1) {
    throw new Error("El nombre de docents ha de ser un enter positiu.");
  }
  if (memberCount > MAX_TEACHERS_PER_GROUP) {
    return { discountPercent: 0, requiresCentrePlan: true };
  }
  return {
    discountPercent: memberCount >= 6 ? 20 : memberCount >= 2 ? 10 : 0,
    requiresCentrePlan: false,
  };
}
