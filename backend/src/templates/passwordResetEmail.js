function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

export function passwordResetEmail({ name, resetUrl }) {
  const greetingName = escapeHtml(name || 'there');
  const safeUrl = escapeHtml(resetUrl);
  return {
    subject: 'Reset your Dharti Agri Rental password',
    text: `Hello ${name || 'there'},\n\nUse this link to reset your password. It expires in one hour and can only be used once:\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
    html: `<p>Hello ${greetingName},</p><p>We received a request to reset your password. This link expires in one hour and can only be used once.</p><p><a href="${safeUrl}">Reset your password</a></p><p>If you did not request this, you can ignore this email.</p>`,
  };
}
