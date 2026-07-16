import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const goalSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    clientId: { type: String, required: true },
    title: { type: String, required: true },
    targetCount: { type: Number, required: true },
    chantId: { type: String, default: null },
    period: {
      type: String,
      enum: ['daily', 'weekly', 'lifetime', 'custom'],
      default: 'lifetime',
    },
    progressCount: { type: Number, default: 0 },
    completed: { type: Boolean, default: false },
    deleted: { type: Boolean, default: false },
    updatedAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

goalSchema.index({ userId: 1, clientId: 1 }, { unique: true });

export type GoalDoc = InferSchemaType<typeof goalSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Goal = mongoose.model('Goal', goalSchema);
