import ocrService from '../../../services/OCRService.js';
export class OCRController { async process(req,res,next) { try { const extraction = await ocrService.processPaper(req.params.id, req.user); res.status(201).json({ status:'success', data:{ extraction } }); } catch (error) { next(error); } } async getExtractions(req,res,next) { try { const extractions = await ocrService.getExtractions(req.params.id, req.user); res.status(200).json({ status:'success', data:{ extractions } }); } catch (error) { next(error); } } }
export default new OCRController();
