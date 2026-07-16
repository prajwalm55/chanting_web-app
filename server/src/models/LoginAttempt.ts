import mongoose, { Schema, type InferSchemaType } from 'mongoose';

/** Tracks failed sign-in attempts for rate limiting. */
const loginAttemptSchema = new Schema(
  {
    usernameNormalized: { type: String, required: true, index: true },
    failedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: false }
);

loginAttemptSchema.index({ failedAt: 1 }, { expireAfterSeconds: 60 * 60 });
loginAttemptSchema.index({ usernameNormalized: 1, failedAt: -1 });

export type LoginAttemptDoc = InferSchemaType<typeof loginAttemptSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const LoginAttempt = mongoose.model('LoginAttempt', loginAttemptSchema);
