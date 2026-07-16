import { env } from '../config/env.js';
import { maskEmail } from '../utils/crypto.js';

/**
 * Transactional email. Production: set RESEND_API_KEY.
 * Development: OTP is logged to the console when LOG_OTP=true.
 */
export async function sendPasswordResetOtp(email: string, otp: string): Promise<void> {
  const subject = 'Your Ramakoti password reset code';
  const body = `Your Ramakoti password reset code is ${otp}. It expires in 10 minutes. If you did not request this, you can ignore this email.`;

  if (env.logOtp || env.nodeEnv !== 'production') {
    console.log(`[otp] Password reset for ${maskEmail(email)}: ${otp}`);
  }

  if (!env.resendApiKey) {
    return;
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.emailFrom,
      to: [email],
      subject,
      text: body,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    console.error('[email] Failed to send OTP email:', response.status, text);
  }
}
