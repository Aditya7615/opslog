import Incident from '../models/Incident.js';
import Service from '../models/Service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { canTransition } from '../utils/transitions.js';

const SORT_MAP = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  severity: { severity: 1, createdAt: -1 },
};

const populateIncident = (query) =>
  query
    .populate('createdBy', 'name role')
    .populate('service', 'name tier ownerTeam')
    .populate('timeline.updatedBy', 'name role');

export const createIncident = asyncHandler(async (req, res) => {
  const { title, description, service: serviceId, severity } = req.body;

  const service = await Service.findById(serviceId);
  if (!service) {
    throw new AppError('Service not found', 404);
  }

  const incident = await Incident.create({
    title,
    description,
    service: service._id,
    serviceName: service.name,
    severity,
    createdBy: req.user._id,
    timeline: [
      {
        message: `Incident opened as ${severity}.`,
        status: 'investigating',
        updatedBy: req.user._id,
      },
    ],
  });

  const populated = await populateIncident(Incident.findById(incident._id));
  res.status(201).json({ incident: populated });
});

export const listIncidents = asyncHandler(async (req, res) => {
  const { status, severity, service, search, page, limit, sort } = req.validatedQuery;

  const filter = {};
  if (status) filter.status = status;
  if (severity) filter.severity = severity;
  if (service) filter.service = service;

  if (search) {
    // Escape user input so a crafted term cannot run expensive regex patterns (ReDoS).
    const pattern = escapeRegex(search);
    filter.$or = [
      { title: { $regex: pattern, $options: 'i' } },
      { serviceName: { $regex: pattern, $options: 'i' } },
    ];
  }

  const skip = (page - 1) * limit;

  const [data, total] = await Promise.all([
    Incident.find(filter)
      .select('-timeline')
      .populate('createdBy', 'name role')
      .populate('service', 'name tier')
      .sort(SORT_MAP[sort])
      .skip(skip)
      .limit(limit),
    Incident.countDocuments(filter),
  ]);

  res.json({
    data,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  });
});

export const getIncident = asyncHandler(async (req, res) => {
  const incident = await populateIncident(Incident.findById(req.params.id));
  if (!incident) {
    throw new AppError('Incident not found', 404);
  }
  res.json({ incident });
});

export const updateIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found', 404);
  }

  if (incident.status === 'resolved') {
    throw new AppError('Resolved incidents are locked and cannot be edited', 409);
  }

  const { title, description, severity, service: serviceId } = req.body;

  if (title !== undefined) incident.title = title;
  if (description !== undefined) incident.description = description;

  if (serviceId !== undefined && String(serviceId) !== String(incident.service)) {
    const service = await Service.findById(serviceId);
    if (!service) {
      throw new AppError('Service not found', 404);
    }
    incident.service = service._id;
    incident.serviceName = service.name;
  }

  if (severity !== undefined && severity !== incident.severity) {
    incident.timeline.push({
      message: `Severity changed from ${incident.severity} to ${severity}.`,
      status: incident.status,
      updatedBy: req.user._id,
    });
    incident.severity = severity;
  }

  await incident.save();
  const populated = await populateIncident(Incident.findById(incident._id));
  res.json({ incident: populated });
});

export const addTimelineEntry = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found', 404);
  }

  if (incident.status === 'resolved') {
    throw new AppError('Resolved incidents are locked. Reopen is not supported.', 409);
  }

  const { message, status } = req.body;
  if (!canTransition(incident.status, status)) {
    throw new AppError(`Cannot move an incident from ${incident.status} back to ${status}`, 409);
  }

  incident.status = status;
  if (status === 'resolved') {
    incident.resolvedAt = new Date();
  }

  incident.timeline.push({ message, status, updatedBy: req.user._id });
  await incident.save();

  const populated = await populateIncident(Incident.findById(incident._id));
  res.status(201).json({ incident: populated });
});

export const resolveIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found', 404);
  }

  if (incident.status === 'resolved') {
    throw new AppError('Incident is already resolved', 409);
  }

  incident.status = 'resolved';
  incident.resolvedAt = new Date();
  incident.timeline.push({
    message: req.body.message || 'Incident resolved.',
    status: 'resolved',
    updatedBy: req.user._id,
  });

  await incident.save();
  const populated = await populateIncident(Incident.findById(incident._id));
  res.json({ incident: populated });
});

export const deleteIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found', 404);
  }

  const isOwner = String(incident.createdBy) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new AppError('Only the reporter or an admin can delete this incident', 403);
  }

  await incident.deleteOne();
  res.status(204).send();
});

export const getStats = asyncHandler(async (req, res) => {
  const weekStart = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [open, p1Active, resolvedThisWeek, total, mttrResult, severityGroups, statusGroups] =
    await Promise.all([
      Incident.countDocuments({ status: { $ne: 'resolved' } }),
      Incident.countDocuments({ status: { $ne: 'resolved' }, severity: 'P1' }),
      Incident.countDocuments({ status: 'resolved', resolvedAt: { $gte: weekStart } }),
      Incident.countDocuments({}),
      Incident.aggregate([
        { $match: { status: 'resolved', resolvedAt: { $ne: null } } },
        {
          $project: {
            durationHours: { $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 3600000] },
          },
        },
        { $group: { _id: null, avgHours: { $avg: '$durationHours' } } },
      ]),
      Incident.aggregate([
        { $match: { status: { $ne: 'resolved' } } },
        { $group: { _id: '$severity', count: { $sum: 1 } } },
      ]),
      Incident.aggregate([
        { $match: { status: { $ne: 'resolved' } } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

  const activeBySeverity = { P1: 0, P2: 0, P3: 0, P4: 0 };
  severityGroups.forEach((group) => {
    activeBySeverity[group._id] = group.count;
  });

  const activeByStatus = { investigating: 0, identified: 0, monitoring: 0 };
  statusGroups.forEach((group) => {
    activeByStatus[group._id] = group.count;
  });

  const mttrHours = mttrResult[0]?.avgHours ? Number(mttrResult[0].avgHours.toFixed(1)) : 0;

  res.json({
    open,
    p1Active,
    mttrHours,
    resolvedThisWeek,
    total,
    activeBySeverity,
    activeByStatus,
  });
});
