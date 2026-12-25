export function errorKey(status, code) {
  if (status === 0 || code === 'network') return 'err_network';
  if (status === 429) return 'err_busy';
  if (status === 503) return 'err_full';
  return 'err_generic';
}
export function verifyErrorKey(status) {
  if (status === 0) return 'err_network';
  if (status === 429) return 'err_busy';
  if (status >= 500) return 'err_generic';
  return 'verify_bad';
}
