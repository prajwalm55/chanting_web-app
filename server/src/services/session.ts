import { RefreshToken } from '../models/RefreshToken.js';
import { User } from '../models/User.js';
import {
  createRefreshTokenValue,
  hashToken,
  refreshExpiryDate,
  signAccessToken,
} from '../utils/crypto.js';

export async function issueSession(
  userId: string,
  username: string,
  deviceInfo = ''
): Promise<{ accessToken: string; refreshToken: string }> {
  const accessToken = signAccessToken(userId, username);
  const refreshToken = createRefreshTokenValue();

  await RefreshToken.create({
    userId,
    tokenHash: hashToken(refreshToken),
    deviceInfo,
    expiresAt: refreshExpiryDate(),
  });

  return { accessToken, refreshToken };
}

export async function revokeRefreshToken(rawToken: string): Promise<void> {
  const tokenHash = hashToken(rawToken);
  await RefreshToken.updateOne(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await RefreshToken.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

export async function rotateRefreshToken(
  rawToken: string,
  deviceInfo = ''
): Promise<{ accessToken: string; refreshToken: string; userId: string; username: string } | null> {
  const tokenHash = hashToken(rawToken);
  const existing = await RefreshToken.findOne({ tokenHash, revokedAt: null });

  if (!existing || existing.expiresAt.getTime() < Date.now()) {
    return null;
  }

  const user = await User.findById(existing.userId);
  if (!user) {
    return null;
  }

  existing.revokedAt = new Date();
  await existing.save();

  const session = await issueSession(user._id.toString(), user.username, deviceInfo);
  return {
    ...session,
    userId: user._id.toString(),
    username: user.username,
  };
}
