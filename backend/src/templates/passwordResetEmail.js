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
  const languageLinks = '<div style="margin:18px 0"><a href="#reset-en" style="display:inline-block;margin-right:8px;border:1px solid #dce5d9;border-radius:20px;padding:8px 14px;color:#287a3d;text-decoration:none">English</a><a href="#reset-hi" style="display:inline-block;border:1px solid #dce5d9;border-radius:20px;padding:8px 14px;color:#287a3d;text-decoration:none">हिन्दी</a></div>';
  return {
    subject: 'Reset your Dharti Agri Rental password | पासवर्ड रीसेट करें',
    text: `Choose language / भाषा चुनें: English or हिन्दी\n\n--- ENGLISH ---\nHello ${name || 'there'},\n\nWe received a request to reset your password. This link expires in one hour and can only be used once:\n${resetUrl}\n\nReset your password: ${resetUrl}\nIf you did not request this, you can ignore this email.\n\n--- हिन्दी ---\nनमस्ते ${name || ''},\n\nहमें आपका पासवर्ड रीसेट करने का अनुरोध मिला है। यह लिंक एक घंटे तक मान्य है और इसका उपयोग केवल एक बार किया जा सकता है:\n${resetUrl}\n\nपासवर्ड रीसेट करें: ${resetUrl}\nयदि आपने यह अनुरोध नहीं किया है, तो इस ईमेल को अनदेखा करें।`,
    html: `<div style="font-family:Arial,sans-serif;color:#17221a;max-width:600px;margin:auto;padding:24px"><h2 style="color:#287a3d">Dharti Agri Rental</h2><p>Choose language / भाषा चुनें:</p>${languageLinks}<section id="reset-en" lang="en" style="padding:16px 0;border-top:1px solid #e3e9e1"><h3>Reset your password</h3><p>Hello ${greetingName},</p><p>We received a request to reset your password. This link expires in one hour and can only be used once.</p><p><a href="${safeUrl}" style="display:inline-block;background:#287a3d;color:white;padding:12px 18px;border-radius:6px;text-decoration:none">Reset password</a></p><p>If you did not request this, you can ignore this email.</p></section><section id="reset-hi" lang="hi" style="padding:16px 0;border-top:1px solid #e3e9e1"><h3>पासवर्ड रीसेट करें</h3><p>नमस्ते ${greetingName},</p><p>हमें आपका पासवर्ड रीसेट करने का अनुरोध मिला है। यह लिंक एक घंटे तक मान्य है और इसका उपयोग केवल एक बार किया जा सकता है।</p><p><a href="${safeUrl}" style="display:inline-block;background:#287a3d;color:white;padding:12px 18px;border-radius:6px;text-decoration:none">पासवर्ड रीसेट करें</a></p><p>यदि आपने यह अनुरोध नहीं किया है, तो इस ईमेल को अनदेखा करें।</p></section></div>`,
  };
}
