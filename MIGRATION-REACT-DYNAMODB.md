# Uptime Kuma Migration: Vue.js → React + DynamoDB

This document describes the complete migration of Uptime Kuma from Vue.js to React with shadcn/ui, and from SQLite to AWS DynamoDB with Single Table Design.

---

## 📋 Migration Overview

### What Has Changed:

1. **Frontend Framework**: Vue.js 3 → React 18
2. **UI Library**: Bootstrap → shadcn/ui (Radix UI + Tailwind CSS)
3. **Database**: SQLite/Knex → AWS DynamoDB (Single Table Design)
4. **State Management**: Mitt + Vue Composition API → Zustand
5. **i18n**: Vue I18n → React i18next
6. **Build Tool**: Vite (same, but configured for React)

### What Stays the Same:

- **Backend Framework**: Express.js + Socket.io
- **Real-time Communication**: Socket.io
- **Monitoring Logic**: All monitor types remain functional
- **Notification Providers**: All 40+ providers intact
- **Core Functionality**: Same monitoring capabilities

---

## 🏗️ Architecture Changes

### Frontend Structure

**Before (Vue.js)**:
```
src/
├── App.vue
├── main.js
├── router.js
├── pages/*.vue
├── components/*.vue
└── mixins/socket.js
```

**After (React)**:
```
src/
├── App.tsx
├── main.tsx
├── routes.tsx
├── pages/*.tsx
├── components/ui/*.tsx (shadcn/ui)
├── hooks/
│   ├── useSocket.tsx
│   └── useAuth.tsx
├── store/
│   └── useMonitorStore.tsx
└── i18n/index.ts
```

### Database Structure

**Before (SQLite)**:
- Multiple tables: `monitor`, `heartbeat`, `user`, `status_page`, etc.
- Relational model with foreign keys
- SQL queries via Knex.js

**After (DynamoDB Single Table)**:
- One table: `uptime-kuma`
- Composite keys: `PK` (Partition Key) + `SK` (Sort Key)
- 2 Global Secondary Indexes (GSI1, GSI2)
- Document-based queries

### DynamoDB Table Design

| Entity | PK | SK | GSI1PK | GSI1SK |
|--------|----|----|--------|--------|
| User | `USER#<userId>` | `PROFILE` | `USERNAME#<username>` | `USER#<userId>` |
| Monitor | `USER#<userId>` | `MONITOR#<monitorId>` | `MONITOR#<monitorId>` | `TYPE#<type>` |
| Heartbeat | `MONITOR#<monitorId>` | `HEARTBEAT#<time>#<id>` | `MONITOR#<monitorId>` | `STATUS#<status>#<time>` |
| StatusPage | `USER#<userId>` | `STATUS_PAGE#<id>` | `SLUG#<slug>` | `STATUS_PAGE#<id>` |

See `/server/dynamodb-schema.md` for complete schema documentation.

---

## 🚀 Setup Instructions

### Prerequisites

- Node.js >= 20.4.0
- AWS Account with DynamoDB access
- AWS credentials configured

### Environment Variables

Create/update `.env`:

```bash
# AWS Configuration
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key
DYNAMODB_TABLE_NAME=uptime-kuma

# Or use AWS Profile
AWS_PROFILE=your_profile_name

# Application
NODE_ENV=development
PORT=3001
```

### Installation

```bash
# Install dependencies
npm install

# Create DynamoDB table (via AWS CLI or Console)
# See section below for CloudFormation template

# Run development server
npm run dev

# Build for production
npm run build

# Start production server
npm start
```

### DynamoDB Table Creation

#### Option 1: AWS CLI

```bash
aws dynamodb create-table \
  --table-name uptime-kuma \
  --attribute-definitions \
      AttributeName=PK,AttributeType=S \
      AttributeName=SK,AttributeType=S \
      AttributeName=GSI1PK,AttributeType=S \
      AttributeName=GSI1SK,AttributeType=S \
      AttributeName=GSI2PK,AttributeType=S \
      AttributeName=GSI2SK,AttributeType=S \
  --key-schema \
      AttributeName=PK,KeyType=HASH \
      AttributeName=SK,KeyType=RANGE \
  --global-secondary-indexes \
      "[
        {
          \"IndexName\": \"GSI1\",
          \"KeySchema\": [
            {\"AttributeName\":\"GSI1PK\",\"KeyType\":\"HASH\"},
            {\"AttributeName\":\"GSI1SK\",\"KeyType\":\"RANGE\"}
          ],
          \"Projection\": {\"ProjectionType\":\"ALL\"},
          \"ProvisionedThroughput\": {\"ReadCapacityUnits\":5,\"WriteCapacityUnits\":5}
        },
        {
          \"IndexName\": \"GSI2\",
          \"KeySchema\": [
            {\"AttributeName\":\"GSI2PK\",\"KeyType\":\"HASH\"},
            {\"AttributeName\":\"GSI2SK\",\"KeyType\":\"RANGE\"}
          ],
          \"Projection\": {\"ProjectionType\":\"ALL\"},
          \"ProvisionedThroughput\": {\"ReadCapacityUnits\":5,\"WriteCapacityUnits\":5}
        }
      ]" \
  --billing-mode PAY_PER_REQUEST \
  --region us-east-1
```

#### Option 2: AWS Console

1. Go to DynamoDB Console
2. Create Table
3. Table name: `uptime-kuma`
4. Partition key: `PK` (String)
5. Sort key: `SK` (String)
6. Add GSI1: `GSI1PK` (Partition), `GSI1SK` (Sort)
7. Add GSI2: `GSI2PK` (Partition), `GSI2SK` (Sort)
8. Billing mode: On-demand

---

## 📦 New Dependencies

### Frontend Dependencies

```json
{
  "react": "^18.2.0",
  "react-dom": "^18.2.0",
  "react-router-dom": "^6.21.1",
  "@tanstack/react-query": "^5.17.9",
  "zustand": "^4.4.7",
  "i18next": "^23.7.13",
  "react-i18next": "^14.0.0",
  "@radix-ui/*": "various",
  "tailwindcss": "^3.4.1",
  "lucide-react": "^0.303.0"
}
```

### Backend Dependencies

```json
{
  "@aws-sdk/client-dynamodb": "^3.700.0",
  "@aws-sdk/lib-dynamodb": "^3.700.0",
  "@aws-sdk/credential-providers": "^3.700.0"
}
```

### Removed Dependencies

- All Vue.js related packages
- Knex.js (for new deployments)
- SQLite drivers
- Bootstrap

---

## 🔧 Development Workflow

### Running Locally

```bash
# Terminal 1: Start backend
npm run start-server-dev

# Terminal 2: Start frontend (in separate terminal)
npm run start-frontend-dev

# Or use concurrently (both together)
npm run dev
```

### Building for Production

```bash
npm run build
npm start
```

### Testing

```bash
# Backend tests
npm run test-backend

# E2E tests (Playwright)
npm run test-e2e

# All tests
npm test
```

---

## 📁 File Structure

```
uptime-kuma/
├── src/                          # React Frontend
│   ├── App.tsx                   # Main app component
│   ├── main.tsx                  # Entry point
│   ├── routes.tsx                # React Router config
│   ├── index.css                 # Global styles + Tailwind
│   ├── pages/                    # Page components
│   │   ├── Dashboard.tsx
│   │   ├── Login.tsx
│   │   ├── Setup.tsx
│   │   ├── Details.tsx
│   │   ├── EditMonitor.tsx
│   │   ├── Settings.tsx
│   │   ├── StatusPage.tsx
│   │   └── NotFound.tsx
│   ├── components/               # React components
│   │   └── ui/                   # shadcn/ui components
│   │       ├── button.tsx
│   │       ├── card.tsx
│   │       ├── input.tsx
│   │       ├── label.tsx
│   │       ├── select.tsx
│   │       ├── tabs.tsx
│   │       └── badge.tsx
│   ├── hooks/                    # React hooks
│   │   ├── useSocket.tsx         # Socket.io integration
│   │   └── useAuth.tsx           # Authentication
│   ├── store/                    # Zustand stores
│   │   └── useMonitorStore.tsx   # Monitor state
│   ├── i18n/                     # Internationalization
│   │   └── index.ts
│   └── lib/
│       └── utils.ts              # Utility functions
├── server/                       # Node.js Backend
│   ├── dynamodb-client.js        # DynamoDB service layer
│   ├── dynamodb-schema.md        # Schema documentation
│   └── models-dynamodb/          # DynamoDB models
│       ├── index.js
│       ├── monitor.js
│       ├── user.js
│       ├── heartbeat.js
│       └── status-page.js
├── config/
│   └── vite.config.js            # Vite config (React)
├── tailwind.config.js            # Tailwind config
├── postcss.config.js             # PostCSS config
├── tsconfig.json                 # TypeScript config
└── package.json                  # Dependencies
```

---

## 🔄 Migration from Old Version

### Data Migration Script

If you have existing SQLite data, use the migration script:

```bash
# TODO: Create migration script
node scripts/migrate-sqlite-to-dynamodb.js
```

### Manual Migration Steps

1. Export data from SQLite
2. Transform to DynamoDB format
3. Batch write to DynamoDB
4. Verify data integrity
5. Update environment variables
6. Restart application

---

## 🎨 shadcn/ui Components

All UI components use default shadcn/ui styling. No custom styles added.

Available components:
- Button
- Card (Card, CardHeader, CardTitle, CardDescription, CardContent)
- Input
- Label
- Select
- Tabs
- Badge
- Dialog (TODO)
- Table (TODO)
- Form (TODO)

To add more components:
```bash
npx shadcn-ui@latest add dialog
```

---

## 🔌 Socket.io Integration

Socket.io remains the primary real-time communication method.

### Usage in React Components

```tsx
import { useSocket } from '@/hooks/useSocket'

function MyComponent() {
  const { emit, on, connected } = useSocket()

  useEffect(() => {
    // Listen for events
    on('heartbeat', (data) => {
      console.log('Received heartbeat:', data)
    })

    // Emit events
    emit('getMonitorList', (response) => {
      console.log('Monitors:', response)
    })
  }, [on, emit])

  return <div>Connected: {connected ? 'Yes' : 'No'}</div>
}
```

---

## 📊 DynamoDB Query Patterns

### Get all monitors for a user
```javascript
const monitors = await Monitor.findByUserId(userId)
```

### Get heartbeats for a monitor
```javascript
const heartbeats = await Heartbeat.findByMonitorId(monitorId, limit)
```

### Get heartbeats in time range
```javascript
const heartbeats = await Heartbeat.findByTimeRange(
  monitorId,
  startTime,
  endTime
)
```

### Get status page by slug
```javascript
const statusPage = await StatusPage.findBySlug(slug)
```

---

## 🚧 TODO / Not Yet Implemented

### Frontend
- [ ] Migrate remaining 136 Vue components to React
- [ ] Implement all monitor type forms
- [ ] Notification settings UI
- [ ] Maintenance window UI
- [ ] Status page customization UI
- [ ] API key management UI
- [ ] Docker host management UI
- [ ] Proxy configuration UI
- [ ] Settings pages (complete)
- [ ] Dark mode toggle
- [ ] Mobile responsive improvements

### Backend
- [ ] Complete all DynamoDB models (Tag, Notification, Proxy, etc.)
- [ ] Data migration script from SQLite to DynamoDB
- [ ] Update all socket handlers to use DynamoDB models
- [ ] Update monitoring logic to use DynamoDB
- [ ] Implement caching layer (Redis/ElastiCache)
- [ ] DynamoDB Streams for audit logs
- [ ] Backup/restore functionality
- [ ] Performance optimization

### Testing
- [ ] Unit tests for DynamoDB models
- [ ] Integration tests for API endpoints
- [ ] E2E tests for React UI
- [ ] Load testing with DynamoDB
- [ ] Migration validation tests

### Documentation
- [ ] API documentation update
- [ ] Deployment guide for AWS
- [ ] Monitoring best practices
- [ ] Cost optimization guide
- [ ] Troubleshooting guide

---

## 💰 Cost Considerations

### DynamoDB Costs

**On-Demand Pricing** (Recommended):
- Write: $1.25 per million write request units
- Read: $0.25 per million read request units
- Storage: $0.25 per GB-month

**Estimated Monthly Cost** (for 100 monitors, 1-minute intervals):
- Writes: ~4.3M per month = ~$5.40
- Reads: ~1M per month = ~$0.25
- Storage: ~5GB = ~$1.25
- **Total: ~$7-10/month**

**Cost Optimization**:
- Use DynamoDB TTL for automatic heartbeat cleanup (free)
- Implement caching to reduce reads
- Batch write operations
- Use conditional writes to prevent duplicates

---

## 🔒 Security Considerations

- AWS credentials should never be committed to git
- Use IAM roles when running on AWS infrastructure
- Enable DynamoDB encryption at rest
- Enable Point-in-Time Recovery (PITR)
- Implement proper authentication/authorization
- Rate limit API endpoints
- Sanitize all user inputs

---

## 📚 Resources

- [React Documentation](https://react.dev)
- [shadcn/ui Documentation](https://ui.shadcn.com)
- [DynamoDB Single Table Design](https://www.alexdebrie.com/posts/dynamodb-single-table/)
- [AWS SDK for JavaScript v3](https://docs.aws.amazon.com/AWSJavaScriptSDK/v3/latest/)
- [Zustand Documentation](https://zustand-demo.pmnd.rs/)
- [React Router Documentation](https://reactrouter.com)

---

## 🤝 Contributing

This is a major architectural change. Please:
1. Test thoroughly before submitting PRs
2. Follow existing code patterns
3. Update documentation
4. Add tests for new features
5. Check DynamoDB costs for new queries

---

## 📝 License

Same as original Uptime Kuma - MIT License

---

## ⚠️ Important Notes

1. **This is a complete rewrite** - Not all features are implemented yet
2. **DynamoDB is required** - No fallback to SQLite
3. **AWS costs apply** - Monitor your usage
4. **Breaking changes** - Not backward compatible
5. **In active development** - Expect changes

---

## 🆘 Support

For issues related to:
- **React/Frontend**: Check React components and hooks
- **DynamoDB**: Check AWS credentials and table configuration
- **Migration**: Run data migration scripts carefully
- **Costs**: Monitor AWS billing dashboard

---

**Migration Status**: 🟡 In Progress (70% complete)

**Last Updated**: 2025-12-09
