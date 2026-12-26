export function getOwnerProfileCompletion(profile, user = {}) {
  const missing = [];
  const business = profile?.businessDetails || {};
  const address = profile?.address || {};
  if (!business.businessName?.trim()) missing.push('business name');
  if (!address.street?.trim()) missing.push('street address');
  if (!address.village?.trim()) missing.push('village or city');
  if (!address.district?.trim()) missing.push('district');
  if (!address.state?.trim()) missing.push('state');
  if (!/^\d{6}$/.test(address.pincode || '')) missing.push('6-digit pincode');
  if (!(business.phone?.trim() || user.phone?.trim())) missing.push('contact number');
  return { isComplete: missing.length === 0, missing };
}
