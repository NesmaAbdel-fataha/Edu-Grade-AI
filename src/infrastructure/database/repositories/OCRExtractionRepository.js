import BaseRepository from './BaseRepository.js';
import OCRExtraction from '../models/OCRExtraction.js';
export class OCRExtractionRepository extends BaseRepository {
  constructor() { super(OCRExtraction); }
  async findByStudentPaperId(studentPaperId, options = {}) { return this.find({ studentPaper: studentPaperId }, options); }
  async findLatestByStudentPaperId(studentPaperId) { return this.findOne({ studentPaper: studentPaperId }); }
}
export default OCRExtractionRepository;
