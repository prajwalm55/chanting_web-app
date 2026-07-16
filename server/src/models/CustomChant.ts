import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const customChantSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    clientId: { type: String, required: true },
    name: { type: String, required: true },
    phrases: { type: [String], required: true },
    deleted: { type: Boolean, default: false },
    updatedAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

customChantSchema.index({ userId: 1, clientId: 1 }, { unique: true });

export type CustomChantDoc = InferSchemaType<typeof customChantSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const CustomChant = mongoose.model('CustomChant', customChantSchema);
