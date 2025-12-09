# DynamoDB Single Table Design for Uptime Kuma

## Table Structure
**Table Name**: `uptime-kuma`

**Primary Key**:
- Partition Key (PK): String
- Sort Key (SK): String

**Global Secondary Indexes (GSI)**:
1. **GSI1** - PK: `GSI1PK`, SK: `GSI1SK` (for inverse lookups)
2. **GSI2** - PK: `GSI2PK`, SK: `GSI2SK` (for time-based queries)

---

## Entity Access Patterns

### 1. **USER**
#### Access Patterns:
- Get user by ID
- Get user by username
- List all users

#### Keys:
```
PK: USER#<userId>
SK: PROFILE
GSI1PK: USERNAME#<username>
GSI1SK: USER#<userId>

Attributes:
- userId: string
- username: string
- password: string (hashed)
- active: boolean
- twoFactorAuth: boolean
- createdAt: timestamp
- updatedAt: timestamp
```

---

### 2. **MONITOR**
#### Access Patterns:
- Get monitor by ID
- List all monitors for a user
- List monitors by type
- Get monitors by parent group

#### Keys:
```
PK: USER#<userId>
SK: MONITOR#<monitorId>
GSI1PK: MONITOR#<monitorId>
GSI1SK: TYPE#<monitorType>
GSI2PK: USER#<userId>
GSI2SK: CREATED#<timestamp>

Attributes:
- monitorId: string
- userId: string
- name: string
- type: string (http, ping, tcp, etc)
- url: string
- interval: number
- retryInterval: number
- maxRetries: number
- active: boolean
- parent: string (for groups)
- tags: string[] (tag IDs)
- notificationIdList: string[]
- createdAt: timestamp
- updatedAt: timestamp
... (all monitor-specific fields)
```

---

### 3. **HEARTBEAT**
#### Access Patterns:
- Get heartbeats for a monitor (time range)
- Get latest heartbeat for a monitor
- Query heartbeats by status
- Time-series queries for uptime calculation

#### Keys:
```
PK: MONITOR#<monitorId>
SK: HEARTBEAT#<timestamp>#<heartbeatId>
GSI1PK: MONITOR#<monitorId>
GSI1SK: STATUS#<status>#<timestamp>
GSI2PK: DATE#<YYYY-MM-DD>#MONITOR#<monitorId>
GSI2SK: HEARTBEAT#<timestamp>

Attributes:
- heartbeatId: string
- monitorId: string
- status: number (0=down, 1=up, 2=pending)
- time: timestamp
- msg: string
- ping: number (response time)
- important: boolean
- duration: number
- createdAt: timestamp
```

---

### 4. **STATUS_PAGE**
#### Access Patterns:
- Get status page by slug
- List all status pages for a user
- Get public status pages

#### Keys:
```
PK: USER#<userId>
SK: STATUS_PAGE#<statusPageId>
GSI1PK: SLUG#<slug>
GSI1SK: STATUS_PAGE#<statusPageId>

Attributes:
- statusPageId: string
- userId: string
- slug: string
- title: string
- description: string
- theme: string
- published: boolean
- showTags: boolean
- domainNameList: string[]
- monitorList: array (monitor IDs and settings)
- createdAt: timestamp
- updatedAt: timestamp
```

---

### 5. **NOTIFICATION**
#### Access Patterns:
- Get notification by ID
- List all notifications for a user
- Get notifications by type

#### Keys:
```
PK: USER#<userId>
SK: NOTIFICATION#<notificationId>
GSI1PK: NOTIFICATION#<notificationId>
GSI1SK: TYPE#<type>

Attributes:
- notificationId: string
- userId: string
- name: string
- type: string (discord, slack, telegram, etc)
- config: object (type-specific settings)
- isDefault: boolean
- active: boolean
- createdAt: timestamp
- updatedAt: timestamp
```

---

### 6. **MAINTENANCE**
#### Access Patterns:
- Get maintenance window by ID
- List maintenances for a user
- Query active maintenances
- Query maintenances by time range

#### Keys:
```
PK: USER#<userId>
SK: MAINTENANCE#<maintenanceId>
GSI1PK: MAINTENANCE#<maintenanceId>
GSI1SK: STATUS#<active>
GSI2PK: TIMERANGE#<startDate>
GSI2SK: MAINTENANCE#<maintenanceId>

Attributes:
- maintenanceId: string
- userId: string
- title: string
- description: string
- strategy: string (single, recurring)
- active: boolean
- intervalDay: number
- dateRange: array
- timeRange: array
- weekdays: number[]
- daysOfMonth: number[]
- monitorList: string[]
- createdAt: timestamp
- updatedAt: timestamp
```

---

### 7. **API_KEY**
#### Access Patterns:
- Get API key by ID
- Get API key by key value
- List all API keys for a user

#### Keys:
```
PK: USER#<userId>
SK: API_KEY#<apiKeyId>
GSI1PK: KEY#<keyValue>
GSI1SK: API_KEY#<apiKeyId>

Attributes:
- apiKeyId: string
- userId: string
- name: string
- key: string (the actual key)
- active: boolean
- expires: timestamp
- createdAt: timestamp
```

---

### 8. **TAG**
#### Access Patterns:
- Get tag by ID
- List all tags
- Get tag by name

#### Keys:
```
PK: TAG#<tagId>
SK: METADATA
GSI1PK: TAG_NAME#<name>
GSI1SK: TAG#<tagId>

Attributes:
- tagId: string
- name: string
- color: string
- createdAt: timestamp
```

---

### 9. **MONITOR_TAG** (Many-to-Many Relationship)
#### Access Patterns:
- Get all tags for a monitor
- Get all monitors for a tag

#### Keys:
```
PK: MONITOR#<monitorId>
SK: TAG#<tagId>
GSI1PK: TAG#<tagId>
GSI1SK: MONITOR#<monitorId>

Attributes:
- monitorId: string
- tagId: string
- value: string (optional tag value)
```

---

### 10. **PROXY**
#### Access Patterns:
- Get proxy by ID
- List all proxies for a user
- Get proxy by host

#### Keys:
```
PK: USER#<userId>
SK: PROXY#<proxyId>
GSI1PK: PROXY#<proxyId>
GSI1SK: HOST#<host>

Attributes:
- proxyId: string
- userId: string
- protocol: string
- host: string
- port: number
- auth: boolean
- username: string
- password: string
- active: boolean
- default: boolean
- createdAt: timestamp
```

---

### 11. **DOCKER_HOST**
#### Keys:
```
PK: USER#<userId>
SK: DOCKER_HOST#<dockerHostId>

Attributes:
- dockerHostId: string
- userId: string
- name: string
- dockerType: string
- dockerDaemon: string
- createdAt: timestamp
```

---

### 12. **REMOTE_BROWSER**
#### Keys:
```
PK: USER#<userId>
SK: REMOTE_BROWSER#<remoteBrowserId>

Attributes:
- remoteBrowserId: string
- userId: string
- name: string
- url: string
- createdAt: timestamp
```

---

### 13. **INCIDENT**
#### Keys:
```
PK: STATUS_PAGE#<statusPageId>
SK: INCIDENT#<timestamp>#<incidentId>
GSI1PK: INCIDENT#<incidentId>
GSI1SK: STATUS#<style>#<timestamp>

Attributes:
- incidentId: string
- statusPageId: string
- title: string
- content: string
- style: string (primary, warning, danger, info)
- createdAt: timestamp
- lastUpdatedAt: timestamp
- pin: boolean
```

---

### 14. **SETTINGS** (Key-Value Store)
#### Keys:
```
PK: SETTINGS
SK: KEY#<settingKey>

Attributes:
- key: string
- value: string (JSON)
- type: string
- updatedAt: timestamp
```

---

## Query Examples

### Get all monitors for a user:
```
Query:
  PK = USER#123
  SK begins_with MONITOR#
```

### Get monitor by ID:
```
Query GSI1:
  GSI1PK = MONITOR#456
```

### Get heartbeats for monitor in time range:
```
Query:
  PK = MONITOR#456
  SK between HEARTBEAT#<startTime> and HEARTBEAT#<endTime>
```

### Get user by username:
```
Query GSI1:
  GSI1PK = USERNAME#john
```

### Get all active monitors:
```
Scan with filter:
  attribute_exists(active) AND active = true
  (Or denormalize into a separate access pattern if needed)
```

---

## DynamoDB Configuration

### Table Settings:
- **Billing Mode**: PAY_PER_REQUEST (On-Demand)
- **Encryption**: AWS Managed Keys
- **TTL**: Optional on heartbeat records for automatic cleanup

### Capacity Planning:
- Read Capacity Units (RCU): Auto-scaled
- Write Capacity Units (WCU): Auto-scaled

### Backup:
- Point-in-time recovery: Enabled
- On-demand backups: Scheduled

---

## Migration Strategy

1. Create DynamoDB table with schema
2. Migrate existing SQLite data to DynamoDB
3. Update server models to use DynamoDB SDK
4. Test all access patterns
5. Deploy and monitor

---

## Notes

- All timestamps are stored as ISO 8601 strings or Unix timestamps
- All IDs are UUIDs (nanoid or similar)
- Use batch operations for efficiency where possible
- Consider implementing DynamoDB Streams for audit logging
- Use conditional writes to prevent race conditions
