import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import User from './models/User.js';
import Service from './models/Service.js';
import Incident from './models/Incident.js';

const DEMO_PASSWORD = 'opslog-demo-123';

const services = [
  { name: 'api-gateway', description: 'Public edge router and rate limiter', ownerTeam: 'Platform', tier: 'tier-1' },
  { name: 'redis-cache', description: 'Shared cache cluster for session and rate-limit data', ownerTeam: 'Infrastructure', tier: 'tier-1' },
  { name: 'payments-api', description: 'Card authorization and capture service', ownerTeam: 'Payments', tier: 'tier-1' },
  { name: 'webhook-dispatcher', description: 'Outbound webhook delivery workers', ownerTeam: 'Integrations', tier: 'tier-2' },
  { name: 'auth-service', description: 'OIDC issuer, sessions, and token refresh', ownerTeam: 'Identity', tier: 'tier-1' },
  { name: 'postgres-primary', description: 'Primary relational database (us-east-1)', ownerTeam: 'Data', tier: 'tier-1' },
  { name: 'dashboard-frontend', description: 'Customer-facing analytics dashboard', ownerTeam: 'Web', tier: 'tier-2' },
  { name: 'notification-worker', description: 'Email and push fan-out queue consumer', ownerTeam: 'Messaging', tier: 'tier-3' },
];

const incidentSeeds = [
  {
    slug: 'redis-cache',
    title: 'Redis cache latency spike on us-east-1',
    description:
      'P99 cache reads jumped from 4ms to 380ms after the node group scaled. Upstream services are timing out on session lookups and retrying aggressively.',
    severity: 'P1',
    status: 'investigating',
    ageHours: 2,
    timeline: [
      { status: 'investigating', message: 'PagerDuty alerted on cache P99 latency crossing 250ms. On-call is looking at slowlog output.' },
    ],
  },
  {
    slug: 'webhook-dispatcher',
    title: 'Webhook delivery delays for EU customers',
    description:
      'Delivery queue depth is climbing above 40k messages. EU delivery attempts are taking longer than 15 minutes, triggering customer retries against our API.',
    severity: 'P2',
    status: 'identified',
    ageHours: 6,
    timeline: [
      { status: 'investigating', message: 'Support reported duplicate webhook deliveries. Queue depth confirmed in Grafana.' },
      { status: 'identified', message: 'A single noisy tenant is sending malformed payloads that retry forever. Added a temporary cap on attempts.' },
    ],
  },
  {
    slug: 'payments-api',
    title: 'Elevated 5xx rate on card authorization',
    description:
      'Authorization success rate dropped from 99.94% to 97.1% for Visa traffic. Errors originate from the processor timeout path after 8 seconds.',
    severity: 'P1',
    status: 'monitoring',
    ageHours: 11,
    timeline: [
      { status: 'investigating', message: 'Synthetic checks failing in us-east-1. Processor status page shows no incident.' },
      { status: 'identified', message: 'Connection pool exhaustion caused by a leaked transaction client in the retry handler.' },
      { status: 'monitoring', message: 'Hotfix deployed to 25% of pods. Error rate down to 0.4% and holding.' },
    ],
  },
  {
    slug: 'api-gateway',
    title: 'SSL certificate renewal warning for edge',
    description:
      'The wildcard edge certificate expires in 13 days and the ACME renewal job has failed three nights in a row with a DNS-01 challenge error.',
    severity: 'P3',
    status: 'investigating',
    ageHours: 26,
    timeline: [
      { status: 'investigating', message: 'Renewal job logs show a stale TXT record. Infra is validating the DNS provider credentials.' },
    ],
  },
  {
    slug: 'auth-service',
    title: 'Token refresh failures for mobile clients',
    description:
      'Mobile clients on iOS 17 were receiving invalid_grant on refresh. Two Redis shards were evicting refresh tokens before TTL expiry.',
    severity: 'P2',
    status: 'resolved',
    ageHours: 74,
    resolveAfterHours: 5,
    timeline: [
      { status: 'investigating', message: 'Error budget burn alert fired for the identity SLO. Support tickets rising from iOS users.' },
      { status: 'identified', message: 'Token keys were written to shards that are under memory pressure and evicting early.' },
      { status: 'monitoring', message: 'Increased maxmemory and pinned the token keyspace. Refresh failure rate below 0.1%.' },
      { status: 'resolved', message: 'Stable for 90 minutes. Postmortem scheduled for Thursday.' },
    ],
  },
  {
    slug: 'dashboard-frontend',
    title: 'Chart tooltips misaligned after CSS release',
    description:
      'Tooltips render 24px above the cursor on the revenue chart in Safari. Chrome and Firefox are unaffected.',
    severity: 'P4',
    status: 'resolved',
    ageHours: 150,
    resolveAfterHours: 20,
    timeline: [
      { status: 'investigating', message: 'Reproduced on Safari 17.4. Suspect the recent transform-based layout change.' },
      { status: 'resolved', message: 'Reverted the transform rule in the chart container and shipped a patch.' },
    ],
  },
  {
    slug: 'notification-worker',
    title: 'Notification backlog draining slowly',
    description:
      'Email fan-out lag reached 42 minutes during the marketing send. Worker concurrency was capped at 4 after last week’s incident.',
    severity: 'P3',
    status: 'resolved',
    ageHours: 30,
    resolveAfterHours: 8,
    timeline: [
      { status: 'investigating', message: 'Queue lag alert fired. Consumers are healthy but throughput is below the send rate.' },
      { status: 'identified', message: 'Concurrency cap is the bottleneck; provider rate limits allow more parallel sends.' },
      { status: 'monitoring', message: 'Raised concurrency to 12 and scaled to 6 workers. Lag down to 3 minutes.' },
      { status: 'resolved', message: 'Backlog fully drained and provider errors remain flat.' },
    ],
  },
  {
    slug: 'postgres-primary',
    title: 'Primary database failover completed',
    description:
      'The us-east-1 primary lost its availability zone. RDS promoted the standby automatically and writers reconnected in 38 seconds.',
    severity: 'P1',
    status: 'resolved',
    ageHours: 52,
    resolveAfterHours: 1,
    timeline: [
      { status: 'investigating', message: 'Connectivity alarms for the primary and the AZ health dashboard both went critical.' },
      { status: 'identified', message: 'Managed failover is in progress. Connection poolers are routing to the new primary.' },
      { status: 'monitoring', message: 'Write traffic restored. Replica lag is catching up at roughly 2k WAL files per minute.' },
      { status: 'resolved', message: 'Replica lag under 1 second and error rates back to baseline.' },
    ],
  },
  {
    slug: 'api-gateway',
    title: 'Search requests timing out at the edge',
    description:
      'A burst of long-running catalog search requests is saturating the edge worker pool. Upstream search is returning partial results after 10 seconds.',
    severity: 'P2',
    status: 'identified',
    ageHours: 4,
    timeline: [
      { status: 'investigating', message: 'Edge 504s climbing. Request sampling shows a small set of expensive queries.' },
      { status: 'identified', message: 'A product filter change removed the query timeout. Rolling back the deploy while throttling the tenant.' },
    ],
  },
];

export const seed = async () => {
  await connectDB(env.mongoUri);

  await Promise.all([
    User.deleteMany({}),
    Service.deleteMany({}),
    Incident.deleteMany({}),
  ]);

  const [admin, responder] = await User.create([
    { name: 'Maya Chen', email: 'admin@opslog.dev', passwordHash: DEMO_PASSWORD, role: 'admin' },
    { name: 'Dev Patel', email: 'responder@opslog.dev', passwordHash: DEMO_PASSWORD, role: 'responder' },
  ]);

  const createdServices = await Service.insertMany(services);
  const serviceByName = new Map(createdServices.map((service) => [service.name, service]));

  for (const seedIncident of incidentSeeds) {
    const service = serviceByName.get(seedIncident.slug);
    const createdAt = new Date(Date.now() - seedIncident.ageHours * 60 * 60 * 1000);
    const resolvedAt =
      seedIncident.status === 'resolved'
        ? new Date(createdAt.getTime() + (seedIncident.resolveAfterHours || 2) * 60 * 60 * 1000)
        : null;

    const incident = await Incident.create({
      title: seedIncident.title,
      description: seedIncident.description,
      service: service._id,
      serviceName: service.name,
      severity: seedIncident.severity,
      status: seedIncident.status,
      createdBy: seedIncident.severity === 'P1' ? admin._id : responder._id,
      resolvedAt,
      timeline: seedIncident.timeline.map((entry, index) => ({
        message: entry.message,
        status: entry.status,
        updatedBy: index % 2 === 0 ? responder._id : admin._id,
      })),
    });

    // Backdate records so dashboard ordering, MTTR, and the timeline look like real history.
    const endedAt = resolvedAt || new Date();
    const span = endedAt.getTime() - createdAt.getTime();
    const timeline = incident.timeline.map((entry, index) => {
      const at = new Date(createdAt.getTime() + (span * index) / Math.max(incident.timeline.length - 1, 1));
      return { ...entry.toObject(), createdAt: at, updatedAt: at };
    });

    await Incident.collection.updateOne(
      { _id: incident._id },
      { $set: { createdAt, updatedAt: endedAt, timeline } }
    );
  }

  const counts = await Promise.all([
    User.countDocuments(),
    Service.countDocuments(),
    Incident.countDocuments(),
  ]);

  console.log(`Seeded ${counts[0]} users, ${counts[1]} services, ${counts[2]} incidents`);
  console.log(`Demo login: admin@opslog.dev / ${DEMO_PASSWORD}`);
  console.log(`Secondary:  responder@opslog.dev / ${DEMO_PASSWORD}`);

  await disconnectDB();
};

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  seed().catch(async (err) => {
    console.error('Seed failed:', err);
    await mongoose.disconnect();
    process.exit(1);
  });
}
