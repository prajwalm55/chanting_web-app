import {
  AUTH_LIMITS,
  forgotPasswordSchema,
  resetPasswordApiSchema,
  signinSchema,
  signupApiSchema,
  verifyOtpSchema,
} from '@ramakoti/shared';
import { LoginAttempt } from '../models/LoginAttempt.js';
import { OtpToken } from '../models/OtpToken.js';
import { User } from '../models/User.js';
import { sendPasswordResetOtp } from './email.js';
import { issueSession, revokeAllUserSessions, revokeRefreshToken, rotateRefreshToken } from './session.js';
import {
  generateOtp,
  hashOtp,
  hashPassword,
  maskEmail,
  normalizeUsername,
  otpExpiryDate,
  verifyPassword,
} from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';

const GENERIC_OTP_SENT =
  'If an account exists for that email, a 6-digit code has been sent.';

export async function signup(input: unknown, deviceInfo = '') {
  const data = signupApiSchema.parse(input);
  const usernameNormalized = normalizeUsername(data.username);

  const existing = await User.findOne({
    $or: [{ usernameNormalized }, { email: data.email }],
  });

  if (existing) {
    if (existing.usernameNormalized === usernameNormalized) {
      throw new AppError('That username is already taken.', 409, 'USERNAME_TAKEN');
    }
    throw new AppError('An account with that email already exists.', 409, 'EMAIL_TAKEN');
  }

  const passwordHash = await hashPassword(data.password);
  const user = await User.create({
    username: data.username.trim(),
    usernameNormalized,
    email: data.email,
    passwordHash,
    emailVerified: false,
  });

  const tokens = await issueSession(user._id.toString(), user.username, deviceInfo);

  return {
    user: publicUser(user),
    ...tokens,
  };
}

export async function signin(input: unknown, deviceInfo = '') {
  const data = signinSchema.parse(input);
  const usernameNormalized = normalizeUsername(data.username);

  const windowStart = new Date(Date.now() - AUTH_LIMITS.signInWindowMinutes * 60_000);
  const recentFailures = await LoginAttempt.countDocuments({
    usernameNormalized,
    failedAt: { $gte: windowStart },
  });

  if (recentFailures >= AUTH_LIMITS.signInMaxFailures) {
    throw new AppError(
      'Too many failed sign-in attempts. Please try again in a few minutes.',
      429,
      'RATE_LIMITED'
    );
  }

  const user = await User.findOne({ usernameNormalized });
  const ok = user ? await verifyPassword(data.password, user.passwordHash) : false;

  if (!user || !ok) {
    await LoginAttempt.create({ usernameNormalized });
    throw new AppError('Username or password is incorrect.', 401, 'INVALID_CREDENTIALS');
  }

  await LoginAttempt.deleteMany({ usernameNormalized });
  const tokens = await issueSession(user._id.toString(), user.username, deviceInfo);

  return {
    user: publicUser(user),
    ...tokens,
  };
}

export async function logout(refreshToken: string | undefined) {
  if (refreshToken) {
    await revokeRefreshToken(refreshToken);
  }
}

export async function forgotPassword(input: unknown) {
  const { email } = forgotPasswordSchema.parse(input);
  const user = await User.findOne({ email });

  // Always return the same message (no email enumeration).
  if (!user) {
    return { message: GENERIC_OTP_SENT };
  }

  const existing = await OtpToken.findOne({
    email,
    purpose: 'password_reset',
    consumedAt: null,
  }).sort({ createdAt: -1 });

  if (existing) {
    const elapsedMs = Date.now() - existing.lastSentAt.getTime();
    const cooldownMs = AUTH_LIMITS.otpResendCooldownSeconds * 1000;
    if (elapsedMs < cooldownMs) {
      const retryAfter = Math.ceil((cooldownMs - elapsedMs) / 1000);
      throw new AppError(
        `Please wait ${retryAfter} seconds before requesting another code.`,
        429,
        'OTP_COOLDOWN'
      );
    }
  }

  const otp = generateOtp();
  await OtpToken.deleteMany({ email, purpose: 'password_reset', consumedAt: null });
  await OtpToken.create({
    email,
    otpHash: hashOtp(otp),
    purpose: 'password_reset',
    expiresAt: otpExpiryDate(),
    attempts: 0,
    lastSentAt: new Date(),
  });

  await sendPasswordResetOtp(email, otp);

  return {
    message: GENERIC_OTP_SENT,
    maskedEmail: maskEmail(email),
  };
}

export async function verifyOtp(input: unknown) {
  const data = verifyOtpSchema.parse(input);
  await assertValidOtp(data.email, data.otp);

  return {
    message: 'Code verified. You may set a new password.',
    maskedEmail: maskEmail(data.email),
  };
}

export async function resetPassword(input: unknown) {
  const data = resetPasswordApiSchema.parse(input);
  const otpDoc = await assertValidOtp(data.email, data.otp);

  const user = await User.findOne({ email: data.email });
  if (!user) {
    throw new AppError('Unable to reset password. Please request a new code.', 400);
  }

  user.passwordHash = await hashPassword(data.newPassword);
  await user.save();

  otpDoc.consumedAt = new Date();
  await otpDoc.save();

  await revokeAllUserSessions(user._id.toString());

  return {
    message: 'Password updated. Please sign in.',
  };
}

export async function refresh(refreshToken: string | undefined, deviceInfo = '') {
  if (!refreshToken) {
    throw new AppError('Refresh token required.', 401, 'NO_REFRESH');
  }

  const rotated = await rotateRefreshToken(refreshToken, deviceInfo);
  if (!rotated) {
    throw new AppError('Session expired. Please sign in again.', 401, 'INVALID_REFRESH');
  }

  const user = await User.findById(rotated.userId);
  if (!user) {
    throw new AppError('User not found.', 401);
  }

  return {
    user: publicUser(user),
    accessToken: rotated.accessToken,
    refreshToken: rotated.refreshToken,
  };
}

export async function getMe(userId: string) {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found.', 404);
  }
  return publicUser(user);
}

async function assertValidOtp(email: string, otp: string) {
  const otpDoc = await OtpToken.findOne({
    email,
    purpose: 'password_reset',
    consumedAt: null,
  }).sort({ createdAt: -1 });

  if (!otpDoc || otpDoc.expiresAt.getTime() < Date.now()) {
    throw new AppError('This code is invalid or has expired. Please request a new one.', 400, 'OTP_INVALID');
  }

  if (otpDoc.attempts >= AUTH_LIMITS.otpMaxAttempts) {
    throw new AppError(
      'Too many incorrect attempts. Please request a new code.',
      429,
      'OTP_LOCKED'
    );
  }

  const match = otpDoc.otpHash === hashOtp(otp);
  if (!match) {
    otpDoc.attempts += 1;
    await otpDoc.save();
    const remaining = AUTH_LIMITS.otpMaxAttempts - otpDoc.attempts;
    throw new AppError(
      remaining > 0
        ? `Incorrect code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
        : 'Too many incorrect attempts. Please request a new code.',
      400,
      'OTP_WRONG'
    );
  }

  return otpDoc;
}

function publicUser(user: {
  _id: { toString(): string };
  username: string;
  email: string;
  emailVerified?: boolean;
  createdAt?: Date;
}) {
  return {
    id: user._id.toString(),
    username: user.username,
    email: user.email,
    emailVerified: Boolean(user.emailVerified),
    createdAt: user.createdAt ?? undefined,
  };
}
