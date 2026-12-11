import Incident from '../models/Incident.js';
import Service from '../models/Service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { escapeRegex } from '../utils/escapeRegex.js';

export const listServices = asyncHandler(async (req, res) => {
  const [services, counts] = await Promise.all([
    Service.find().sort({ name: 1 }),
    Incident.aggregate([
      { $match: { status: { $ne: 'resolved' } } },
      { $group: { _id: '$service', openIncidents: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(counts.map((item) => [String(item._id), item.openIncidents]));
  const data = services.map((service) => ({
    ...service.toObject(),
    openIncidents: countMap.get(String(service._id)) || 0,
  }));

  res.json({ data });
});

export const createService = asyncHandler(async (req, res) => {
  const { name } = req.body;
  const existing = await Service.findOne({ name: new RegExp(`^${escapeRegex(name)}$`, 'i') });
  if (existing) {
    throw new AppError('A service with that name already exists', 409);
  }

  const service = await Service.create(req.body);
  res.status(201).json({ service: { ...service.toObject(), openIncidents: 0 } });
});

export const updateService = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) {
    throw new AppError('Service not found', 404);
  }

  if (req.body.name && req.body.name !== service.name) {
    const duplicate = await Service.findOne({
      _id: { $ne: service._id },
      name: new RegExp(`^${escapeRegex(req.body.name)}$`, 'i'),
    });
    if (duplicate) {
      throw new AppError('A service with that name already exists', 409);
    }
    await Incident.updateMany({ service: service._id }, { $set: { serviceName: req.body.name } });
  }

  Object.assign(service, req.body);
  await service.save();
  res.json({ service: service.toObject() });
});

export const deleteService = asyncHandler(async (req, res) => {
  if (req.user.role !== 'admin') {
    throw new AppError('Only admins can delete services', 403);
  }

  const service = await Service.findById(req.params.id);
  if (!service) {
    throw new AppError('Service not found', 404);
  }

  const incidentCount = await Incident.countDocuments({ service: service._id });
  if (incidentCount > 0) {
    throw new AppError('This service has incidents attached and cannot be deleted', 409);
  }

  await service.deleteOne();
  res.status(204).send();
});
