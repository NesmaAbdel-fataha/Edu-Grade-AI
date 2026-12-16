import path from 'node:path';
import studentPaperService from '../../../services/StudentPaperService.js';
import storageService from '../../../services/storage/StorageService.js';
import { validateImageFileMetadata, validateImageFileSignature } from '../../../utils/examPaperFile.js';
import { BadRequestError } from '../../../core/errors/AppError.js';

export async function resolvePaperImageUrls(paper, req) {
  if (!paper) return paper;
  const paperObj = paper.toObject ? paper.toObject() : { ...paper };
  if (!Array.isArray(paperObj.uploadedImages) || paperObj.uploadedImages.length === 0) {
    return paperObj;
  }

  const resolved = await Promise.all(
    paperObj.uploadedImages.map(async (imgKey) => {
      if (!imgKey || typeof imgKey !== 'string') return imgKey;
      if (/^https?:\/\//i.test(imgKey)) {
        return imgKey;
      }
      if (storageService.isCloud) {
        try {
          return await storageService.getSignedUrl(imgKey, null, 3600);
        } catch {
          return imgKey;
        }
      }
      const basename = path.basename(imgKey);
      if (req) {
        return `${req.protocol}://${req.get('host')}/uploads/papers/${basename}`;
      }
      return `/uploads/papers/${basename}`;
    })
  );

  paperObj.uploadedImages = resolved;
  return paperObj;
}

export class StudentPaperController {
  /**
   * Create student paper / upload exam submission.
   */
  async create(req, res, next) {
    try {
      let uploadedImages = [];
      if (req.files && req.files.length > 0) {
        uploadedImages = req.files.map((file) => file.storageKey || `student-papers/${file.filename}`);
      } else if (Array.isArray(req.body.uploadedImages) && req.body.uploadedImages.length > 0) {
        uploadedImages = req.body.uploadedImages;
      }

      const paperData = {
        student: req.body.student,
        assessment: req.body.assessment,
        uploadedImages,
      };

      const paper = await studentPaperService.createPaper(req.user, paperData);
      const resolved = await resolvePaperImageUrls(paper, req);

      res.status(201).json({
        status: 'success',
        data: { paper: resolved },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Retrieve student paper by ID.
   */
  async getById(req, res, next) {
    try {
      const paper = await studentPaperService.getPaperById(req.params.id, req.user);
      const resolved = await resolvePaperImageUrls(paper, req);
      res.status(200).json({
        status: 'success',
        data: { paper: resolved },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Retrieve papers belonging to a specific assessment.
   */
  async getByAssessment(req, res, next) {
    try {
      const papers = await studentPaperService.getPapersByAssessment(req.params.assessmentId, req.user);
      const resolved = await Promise.all(papers.map((p) => resolvePaperImageUrls(p, req)));
      res.status(200).json({
        status: 'success',
        data: { papers: resolved },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Retrieve papers belonging to a specific student.
   */
  async getByStudent(req, res, next) {
    try {
      const papers = await studentPaperService.getPapersByStudent(req.params.studentId, req.user);
      const resolved = await Promise.all(papers.map((p) => resolvePaperImageUrls(p, req)));
      res.status(200).json({
        status: 'success',
        data: { papers: resolved },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Authenticated stream endpoint for viewing student paper images.
   */
  async streamImage(req, res, next) {
    try {
      const fileInfo = await studentPaperService.getImageFile(req.params.id, req.params.index, req.user);
      res.setHeader('Content-Type', fileInfo.mimeType);
      res.setHeader('Content-Disposition', 'inline');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.send(fileInfo.buffer);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Obtain signed upload URLs for direct client-to-storage uploads.
   */
  async getDirectUploadUrls(req, res, next) {
    try {
      const { student, assessment, files } = req.body;
      if (!Array.isArray(files) || files.length === 0 || files.length > 5) {
        throw new BadRequestError('Must provide between 1 and 5 files for upload.');
      }

      await studentPaperService.validateSubmissionContext(req.user, student, assessment);

      if (!storageService.isCloud) {
        return res.status(200).json({
          status: 'success',
          data: { directUpload: false },
        });
      }

      const uploadUrls = [];
      for (const file of files) {
        const ext = (file.filename.match(/\.[0-9a-z]+$/i)?.[0] || '.png').toLowerCase();
        const uniqueSuffix = `${Date.now()}_${Math.round(Math.random() * 1e9)}`;
        const fileName = `paper_${uniqueSuffix}${ext}`;

        const signed = await storageService.createSignedUploadUrl({
          folder: 'student-papers',
          fileName,
          mimeType: file.mimeType || 'image/png',
          expiresIn: 900,
        });

        uploadUrls.push({
          ...signed,
          originalName: file.filename,
        });
      }

      res.status(200).json({
        status: 'success',
        data: {
          directUpload: true,
          uploadUrls,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Finalize and confirm a direct upload for student paper submission.
   */
  async confirmDirectUpload(req, res, next) {
    try {
      const { student, assessment, uploadedFiles } = req.body;
      if (!Array.isArray(uploadedFiles) || uploadedFiles.length === 0 || uploadedFiles.length > 5) {
        throw new BadRequestError('Must provide between 1 and 5 uploaded files.');
      }

      await studentPaperService.validateSubmissionContext(req.user, student, assessment);

      const uploadedImages = [];
      for (const item of uploadedFiles) {
        const fileName = path.basename(item.fileName || '');
        if (!/^paper_\d+_\d+\.(?:jpe?g|png|webp)$/i.test(fileName)) {
          throw new BadRequestError(`Invalid student paper image filename: ${fileName}`);
        }

        // Verify file in storage and validate signature
        const key = `student-papers/${fileName}`;
        const buffer = await storageService.read(key);
        if (!buffer || buffer.length === 0) {
          throw new BadRequestError(`Uploaded image ${fileName} is empty or missing.`);
        }
        const ext = path.extname(fileName).toLowerCase();
        const expectedMime = ext === '.jpg' || ext === '.jpeg'
          ? 'image/jpeg'
          : ext === '.webp'
            ? 'image/webp'
            : 'image/png';
        const mimeType = item.mimeType || expectedMime;
        validateImageFileMetadata({ originalname: fileName, mimetype: mimeType, size: buffer.length });
        await validateImageFileSignature(buffer, mimeType);
        uploadedImages.push(key);
      }

      const paper = await studentPaperService.createPaper(req.user, {
        student,
        assessment,
        uploadedImages,
      });

      const resolved = await resolvePaperImageUrls(paper, req);
      res.status(201).json({
        status: 'success',
        data: { paper: resolved },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Soft delete a student paper.
   */
  async delete(req, res, next) {
    try {
      await studentPaperService.deletePaper(req.params.id, req.user);
      res.status(200).json({
        status: 'success',
        message: 'Student paper deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update workflow status parameters (OCR, Correction, Review).
   */
  async updateWorkflow(req, res, next) {
    try {
      const paper = await studentPaperService.updateWorkflowStatus(
        req.params.id,
        req.user,
        req.body
      );
      const resolved = await resolvePaperImageUrls(paper, req);
      res.status(200).json({
        status: 'success',
        data: { paper: resolved },
      });
    } catch (error) {
      next(error);
    }
  }
}

const studentPaperController = new StudentPaperController();
export default studentPaperController;
