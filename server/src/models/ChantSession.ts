import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const chantSessionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    clientId: { type: String, required: true },
    chantId: { type: String, required: true },
    chantName: { type: String, required: true },
    count: { type: Number, required: true, default: 0 },
    durationSeconds: { type: Number, default: 0 },
    startedAt: { type: Date, required: true },
    endedAt: { type: Date, default: null },
    deleted: { type: Boolean, default: false },
    updatedAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

chantSessionSchema.index({ userId: 1, clientId: 1 }, { unique: true });
chantSessionSchema.index({ userId: 1, updatedAt: -1 });

export type ChantSessionDoc = InferSchemaType<typeof chantSessionSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ChantSession = mongoose.model('ChantSession', chantSessionSchema);
