/**
 * Generic Base Repository supplying basic database operations.
 */
export class BaseRepository {
  /**
   * @param {import('mongoose').Model} model - The Mongoose model to bind
   */
  constructor(model) {
    if (!model) {
      throw new Error('BaseRepository requires a valid Mongoose model.');
    }
    this.model = model;
  }

  async create(data) {
    return await this.model.create(data);
  }

  async findById(id, populateOptions = null) {
    let query = this.model.findById(id);
    if (populateOptions) {
      query = query.populate(populateOptions);
    }
    return await query.exec();
  }

  async findOne(filter = {}, populateOptions = null) {
    let query = this.model.findOne(filter);
    if (populateOptions) {
      query = query.populate(populateOptions);
    }
    return await query.exec();
  }

  async find(filter = {}, options = {}) {
    const { skip = 0, limit = 100, sort = { createdAt: -1 }, populate = null } = options;
    let query = this.model.find(filter).sort(sort).skip(skip).limit(limit);
    if (populate) {
      query = query.populate(populate);
    }
    return await query.exec();
  }

  async update(id, data, options = { new: true, runValidators: true }) {
    return await this.model.findByIdAndUpdate(id, data, options).exec();
  }

  async delete(id) {
    return await this.model.findByIdAndDelete(id).exec();
  }

  async count(filter = {}) {
    return await this.model.countDocuments(filter).exec();
  }
}

export default BaseRepository;
