import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const preferencesSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    theme: { type: String, enum: ['light', 'dark', 'spiritual'], default: 'spiritual' },
    selectedChantId: { type: String, default: 'rama' },
    reminderEnabled: { type: Boolean, default: false },
    reminderTime: { type: String, default: null },
    autosaveEveryCounts: { type: Number, default: 27 },
    updatedAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export type PreferencesDoc = InferSchemaType<typeof preferencesSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Preferences = mongoose.model('Preferences', preferencesSchema);
