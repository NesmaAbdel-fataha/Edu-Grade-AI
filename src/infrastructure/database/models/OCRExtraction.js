import { Schema, model } from 'mongoose';

const pageSchema = new Schema({ page: { type: Number, required: true, min: 1 }, text: { type: String, required: true }, confidence: { type: Number, min: 0, max: 1 } }, { _id: false });
const ocrExtractionSchema = new Schema({
  studentPaper: { type: Schema.Types.ObjectId, ref: 'StudentPaper', required: true },
  provider: { type: String, required: true, trim: true },
  status: { type: String, enum: ['Processing', 'Completed', 'Failed'], required: true },
  pages: { type: [pageSchema], default: [] },
  extractedText: { type: String, default: '' },
  confidence: { type: Number, min: 0, max: 1 },
  processingMetadata: { type: Schema.Types.Mixed },
  error: { type: String, trim: true },
  startedAt: Date, completedAt: Date, failedAt: Date,
  isDeleted: { type: Boolean, default: false, required: true }, deletedAt: Date,
}, { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } });
ocrExtractionSchema.index({ studentPaper: 1, createdAt: -1 });
ocrExtractionSchema.index({ status: 1 });
ocrExtractionSchema.index({ isDeleted: 1 });
export const OCRExtraction = model('OCRExtraction', ocrExtractionSchema);
export default OCRExtraction;
