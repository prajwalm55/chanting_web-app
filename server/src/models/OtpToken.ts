import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const otpTokenSchema = new Schema(
  {
    email: { type: String, required: true, lowercase: true, index: true },
    otpHash: { type: String, required: true },
    purpose: { type: String, enum: ['password_reset'], required: true },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0 },
    consumedAt: { type: Date, default: null },
    lastSentAt: { type: Date, required: true },
  },
  { timestamps: true }
);

otpTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type OtpTokenDoc = InferSchemaType<typeof otpTokenSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const OtpToken = mongoose.model('OtpToken', otpTokenSchema);
