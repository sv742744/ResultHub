export function emailToStudentRollNumber(email) {
  if (!email) return null;
  const [localPart] = String(email).trim().split('@');
  if (!localPart) return null;
  return localPart;
}

export function emailToStudentName(email) {
  if (!email) return 'Student';
  const localPart = String(email).trim().split('@')[0] || '';

  // If email local part looks like a pure roll number, we don't have a name.
  // Example: 23hr1a3039 -> not a name
  const maybeHasLetters = /[a-zA-Z]/.test(localPart);
  if (!maybeHasLetters) return 'Student';

  // Convert dots/underscores/hyphens to spaces and title-case
  const raw = localPart.replace(/[._-]+/g, ' ').trim();
  if (!raw) return 'Student';

  return raw
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 5)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

