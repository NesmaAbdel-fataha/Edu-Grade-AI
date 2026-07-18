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
    let query = this.model.findOne({ _id: id, isDeleted: { $ne: true } });
    if (populateOptions) {
      query = query.populate(populateOptions);
    }
    return await query.exec();
  }

  async findOne(filter = {}, populateOptions = null) {
    const finalFilter = { ...filter, isDeleted: { $ne: true } };
    let query = this.model.findOne(finalFilter);
    if (populateOptions) {
      query = query.populate(populateOptions);
    }
    return await query.exec();
  }

  async find(filter = {}, options = {}) {
    const { skip = 0, limit = 100, sort = { createdAt: -1 }, populate = null } = options;
    const finalFilter = { ...filter, isDeleted: { $ne: true } };
    let query = this.model.find(finalFilter).sort(sort).skip(skip).limit(limit);
    if (populate) {
      query = query.populate(populate);
    }
    return await query.exec();
  }

  async update(id, data, options = { new: true, runValidators: true }) {
    return await this.model.findOneAndUpdate(
      { _id: id, isDeleted: { $ne: true } },
      data,
      options
    ).exec();
  }

  async delete(id) {
    // Hard delete
    return await this.model.findByIdAndDelete(id).exec();
  }

  async softDelete(id) {
    return await this.model.findOneAndUpdate(
      { _id: id, isDeleted: { $ne: true } },
      { isDeleted: true, deletedAt: new Date() },
      { new: true }
    ).exec();
  }

  async count(filter = {}) {
    const finalFilter = { ...filter, isDeleted: { $ne: true } };
    return await this.model.countDocuments(finalFilter).exec();
  }

  /**
   * Centralized finder with pagination, sorting, and filtering.
   * @param {object} filter - Query filter criteria
   * @param {object} options - Pagination/sorting parameters (page, limit, sortBy, populate)
   * @returns {Promise<object>} Docs list, pagination stats
   */
  async findAndPaginate(filter = {}, options = {}) {
    const page = Math.max(1, parseInt(options.page, 10) || 1);
    const limit = Math.max(1, parseInt(options.limit, 10) || 10);
    const skip = (page - 1) * limit;

    // Setup sorting: e.g. "name:asc" or "createdAt:desc"
    let sortObj = { createdAt: -1 };
    if (options.sortBy) {
      const parts = options.sortBy.split(':');
      sortObj = { [parts[0]]: parts[1] === 'desc' ? -1 : 1 };
    }

    const finalFilter = { ...filter, isDeleted: { $ne: true } };
    const totalDocs = await this.model.countDocuments(finalFilter);
    
    let query = this.model.find(finalFilter)
      .sort(sortObj)
      .skip(skip)
      .limit(limit);

    if (options.populate) {
      query = query.populate(options.populate);
    }

    const docs = await query.exec();
    const totalPages = Math.ceil(totalDocs / limit);

    return {
      docs,
      totalDocs,
      limit,
      page,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    };
  }
}

export default BaseRepository;
