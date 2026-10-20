import service from '../../../services/StructuredQuestionAnswerService.js';
export class StructuredQuestionAnswerController {
  async create(req,res,next){try{const question=await service.create(req.user,req.body);res.status(201).json({status:'success',data:{question}})}catch(error){next(error)}}
  async get(req,res,next){try{res.json({status:'success',data:{question:await service.get(req.params.id,req.user)}})}catch(error){next(error)}}
  list(key){return async(req,res,next)=>{try{res.json({status:'success',data:{questions:await service.list(req.user,key,req.params[`${key}Id`])}})}catch(error){next(error)}}}
  async update(req,res,next){try{res.json({status:'success',data:{question:await service.update(req.params.id,req.user,req.body)}})}catch(error){next(error)}}
  async delete(req,res,next){try{await service.delete(req.params.id,req.user);res.json({status:'success',message:'Structured question answer deleted successfully'})}catch(error){next(error)}}
  async segment(req,res,next){try{res.status(201).json({status:'success',data:{questions:await service.segment(req.params.id,req.user)}})}catch(error){next(error)}}
}
export default new StructuredQuestionAnswerController();
